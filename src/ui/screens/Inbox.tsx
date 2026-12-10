import { AdPlaceMark } from '../FloorAd'
import { CrestT, TwoStep } from '../components'
import { Band, Section, Sheet, Tag, type TagTone } from '../kit/index'
import { teamShort } from '../../game/matchEngine'
import { NewsBody, NewsGo, plainNews } from '../NewsBody'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useStore } from '../../store'
import { newsBody, newsSubject, type GameState, type NewsItem } from '../../game/model'
import { Byline, RuckMark } from '../Byline'
import { dayDate, dayOfStory, inInbox, markRead } from '../../game/days'
import { posName, t } from '../../game/i18n'
import { answerRequest, canAnswerRequest } from '../../game/chats'
import { openBidFor } from '../../game/ai'
import { ContextCard, ResponseNeeded } from '../ContextCard'
import '../styles/s9-inbox.css'

/** The inbox: one message at a time, with a recall window.
 *
 *  It was a scrolling list of sixty collapsed stories, which is a filing cabinet
 *  rather than an inbox: the thing you had just been sent was one of sixty
 *  identical grey bars and you had to hunt for it. The user asked for the shape
 *  every mail client has: "tap the mail symbol it should open the unread message,
 *  tap again and it opens the next unread ... you should be able to recall the
 *  last 20 with a back symbol or to go forward".
 *
 *  So the rail's mail icon is the queue: each tap serves the oldest thing you have
 *  not read, front to back, and the message fills the screen. When the queue is
 *  empty the arrows walk back through the last twenty, and Clear files the lot.
 *  Nothing is deleted - the Wire, the season review and the club history all read
 *  the same list - stories are only marked filed.
 *
 *  The recall window is five days (user: "when you've read them they should be
 *  viewable to look back but only for 5 days maximum"). An unread story never
 *  ages out; days.inInbox is the one predicate that decides, and the store's
 *  queue and step arrows read the same one. */


/* ---- 2.0 MENUS: WHAT A STORY IS, SEEN BEFORE IT IS READ --------------------
 * A story used to open on a glyph and a date. It now opens on what it is
 * about, in the match's own marks: the player's disc or the club's crest, the
 * kind of story as a tag, and, for a result, the band the match itself would
 * show: crest, the word, the score. Shared by the inbox and the week's
 * reading flow (Wire.tsx), which read the same stories. Views only. */

const KIND_TONE: Partial<Record<NewsItem['type'], TagTone>> = { transfer: 'info', contract: 'info', injury: 'danger', board: 'gold', award: 'gold' }

/** the kind of story, in a word */
export function KindTag({ n }: { n: NewsItem }) {
  return <Tag tone={KIND_TONE[n.type]}>{t(`inbox.kind_${n.type}`)}</Tag>
}

/** the kind of story as a coloured word, for the approved look (`ln`):
 *  status is a word in its colour, never a box */
export function KindWord({ n }: { n: NewsItem }) {
  const tone = KIND_TONE[n.type]
  return <span className={`st-kind${tone ? ' ' + tone : ''}`}>{t(`inbox.kind_${n.type}`)}</span>
}

/** The disc or crest a story is about: its player, else the club it names,
 *  else nothing (the kind tag stands alone). */
export function StoryMark({ n, size = 40 }: { n: NewsItem; size?: number }) {
  const game = useStore(s => s.game)!
  // a player's story carries his club's crest: the kit-colour disc stays in
  // the match, not the menus (Craig, 8 Dec 23:00)
  const p = n.playerId != null ? game.players[n.playerId] : undefined
  if (p) return p.clubId ? <CrestT g={game} teamId={p.clubId} size={size} mr={0} /> : null
  const named = Object.values(n.v ?? {}).filter((x): x is string => typeof x === 'string')
  const about = named.length ? Object.values(game.clubs).find(c => named.includes(c.name) || named.includes(c.short)) : undefined
  const club = about ?? (game.unemployed ? undefined : game.clubs[game.userClubId])
  return club ? <CrestT g={game} teamId={club.id} size={size} mr={0} /> : null
}

/** the match a story reports: the one it names, or the manager's own that week */
function storyFixture(game: GameState, n: NewsItem) {
  if (n.season !== game.season) return undefined
  if (n.fixtureId != null) return game.fixtures.find(f => f.id === n.fixtureId && f.played)
  if (n.k !== 'news.matchReport') return undefined
  return game.fixtures.find(f => f.week === n.week && f.played && (f.homeId === game.userClubId || f.awayId === game.userClubId))
}

/** A result opens with the band: the other side's crest, the word and the
 *  score. Silent on every story that is not a result. */
export function ResultBand({ n }: { n: NewsItem }) {
  const game = useStore(s => s.game)!
  const f = storyFixture(game, n)
  if (!f) return null
  const mine = f.homeId === game.userClubId || f.awayId === game.userClubId
  if (!mine) {
    return <Band crest={<CrestT g={game} teamId={f.homeId} size={40} mr={0} />} word={`${f.homeScore}-${f.awayScore}`}
      line={`${teamShort(game, f.homeId)} ${t('common.v')} ${teamShort(game, f.awayId)}`} />
  }
  const home = f.homeId === game.userClubId
  const us = home ? f.homeScore : f.awayScore, them = home ? f.awayScore : f.homeScore
  const oppId = home ? f.awayId : f.homeId
  return <Band crest={<CrestT g={game} teamId={oppId} size={40} mr={0} />} tone={us < them ? 'danger' : us === them ? 'gold' : undefined}
    word={`${t(us > them ? 'dayroom.won' : us < them ? 'dayroom.lost' : 'dayroom.drew')} ${us}-${them}`}
    line={t(home ? 'dayroom.homeTo' : 'dayroom.awayAt', { club: teamShort(game, oppId) })} />
}

/** The head of a story: its mark at the left, its kind over who filed it
 *  and when in the middle, centred, and where in the run it is at the right
 *  (Craig, 8 Dec 22:58: the position beside the crest, the kind and the date
 *  centred together). Mark and position share one width, so the middle is
 *  the page's true centre. */
export function StoryHead({ n, when, right }: { n: NewsItem; when: string; right?: ReactNode }) {
  return (
    <div className="st-head">
      <span className="st-head-m"><StoryMark n={n} /></span>
      <span className="st-head-t">
        <KindWord n={n} />
        <span className="when"><Byline n={n} sep />{when}</span>
      </span>
      <span className="st-head-r">{right}</span>
    </div>
  )
}

/** Everyone this story is about, as tappable chips.
 *
 *  User: "any people like players/coaches who are mentioned in news should have a
 *  clickable box so you can see their profile." A story already knows who it is
 *  about - playerId for one man, playerIds for a list - it just never offered
 *  them. Coaches are named in the prose rather than linked, so the chip row
 *  covers the players and the coach's own club screen carries him. */
/**
 * ANSWER THE LETTER WHERE THE LETTER IS.
 *
 * A transfer request arrives as a story - "Maud Muir hands in a transfer
 * request" - and the only way to answer it was to leave the reader, find her in
 * the squad and scroll her profile. The owner read one and reasonably expected
 * to be able to say yes or no to the thing in his hand.
 *
 * It calls chats.answerRequest, the same door the player screen uses, so the
 * morale fallout on both sides and the twelve-week lockout are not a second
 * implementation that can drift from the first. Rendered by both readers - the
 * inbox and the wire - because the same story appears in both.
 *
 * Silent on every other story, and silent once the request has been answered
 * anywhere, which is what canAnswerRequest already decides.
 */
const REQUEST_STORIES = ['news.transferRequest', 'news.bidBlockedRequest', 'news.bidBlockedRequestRoom']

export function RequestAnswer({ n }: { n: NewsItem }) {
  const game = useStore(s => s.game)
  const touch = useStore.getState().touch
  const [msg, setMsg] = useState<string | null>(null)
  if (!game || !REQUEST_STORIES.includes(n.k ?? '') || n.playerId == null) return null
  const p = game.players[n.playerId]
  if (!p) return null
  // the reply stays on screen after the buttons have gone, so the answer is
  // visibly the answer to THIS letter rather than a toast somewhere else
  if (msg) return <div className="meta sheet-log st-reply">{msg}</div>
  if (!canAnswerRequest(game, p)) return null
  // the approved look (8 Dec): no box in the page; a quiet label, one line,
  // and the two answers
  return (
    <div className="st-ask">
      <div className="st-ask-l">{t('player.requestAnswerTitle')}</div>
      <div className="st-ask-s">{t('player.requestAnswerSub')}</div>
      <div className="btn-row" style={{ margin: '10px 0 0' }}>
        <TwoStep className="btn ghost" label={t('player.requestGrant')} confirm={t('player.requestGrant')}
          onConfirm={() => { setMsg(answerRequest(game, p, true)); touch() }} />
        <TwoStep className="btn" label={t('player.requestRefuse')} confirm={t('player.requestRefuse')}
          onConfirm={() => { setMsg(answerRequest(game, p, false)); touch() }} />
      </div>
    </div>
  )
}

/**
 * A BID ON THE DESK, ANSWERED FROM THE STORY THAT BRINGS IT (1.8.18).
 *
 * Owner, with a screenshot of "Bath bid £13m for Tommy Freeman": the story
 * that asks the question needs a way to answer it. The bid stories carried a
 * quiet link to the Offers screen, and the circling club's own bid (living.ts)
 * carried nothing but the player's card. Each now carries one plain button to
 * the desk with this bid on top, for as long as the bid is open: answered,
 * lapsed or gone, and the button goes with it.
 *
 * Which bid, and whether it is still open, is ai.openBidFor.
 */
export function OfferAnswer({ n }: { n: NewsItem }) {
  const game = useStore(s => s.game)
  const go = useStore(s => s.go)
  const o = game ? openBidFor(game, n) : undefined
  if (!o) return null
  return (
    <button className="btn gold block offer-answer" onClick={() => go('offers', o.id)}>
      {t('inbox.respondToOffer')} <span aria-hidden>›</span>
    </button>
  )
}

export function PeopleChips({ n }: { n: NewsItem }) {
  const game = useStore(s => s.game)!
  const go = useStore(s => s.go)
  // ONE TAP PER MAN (owner, round 2): the ContextCard beside the story already
  // carries n.playerId with his crest, so a chip for him here was the same
  // player twice. The chips only name the others the story mentions.
  const carded = n.playerId != null && game.players[n.playerId] ? n.playerId : null
  const ids = [...new Set(n.playerIds ?? [])]
    .filter(id => game.players[id] && id !== carded)
  if (!ids.length) return null
  return (
    <div className="who-row">
      {ids.slice(0, 8).map(id => {
        const p = game.players[id]
        const club = p.clubId ? game.clubs[p.clubId] : null
        return (
          <button key={id} className="who-chip" onClick={e => { e.stopPropagation(); go('player', id) }}>
            <span className="who-t"><b>{p.name}</b>
              <span>{posName(p.pos)}{club ? ` · ${club.short}` : t('inbox.freeAgent')}</span></span>
            <span className="who-go" aria-hidden>›</span>
          </button>
        )
      })}
    </div>
  )
}

/** The list form, kept for the unemployed Home state: with no club there is no
 *  summary to separate the messages from, so they sit inline. */
export function InboxList({ compact }: { compact?: boolean }) {
  const game = useStore(s => s.game)!
  const touch = useStore(s => s.touch)
  const news = [...game.news].filter(n => inInbox(game, n)).sort((a, b) => b.id - a.id)
  if (news.length === 0) {
    return <div className="muted" style={{ padding: 14 }}>{t('inbox.nothingYet')}</div>
  }
  return (
    <>
      {news.slice(0, compact ? 12 : 30).map(n => (
        <button key={n.id} className={`news-item${n.read ? '' : ' unread'}`}
          onClick={() => { markRead(game, n); touch() }}>
          <div className="st-row">
            <StoryMark n={n} size={30} />
            <div className="st-row-t">
              <div className="when"><KindTag n={n} /> <Byline n={n} sep />{dayDate(n.season, n.week, dayOfStory(n))}</div>
              <div className="subj">{newsSubject(n)}</div>
            </div>
          </div>
          <div className="body">{plainNews(newsBody(n))}</div>
        </button>
      ))}
    </>
  )
}

export default function Inbox() {
  const game = useStore(s => s.game)!
  useStore(s => s.tick)
  const inboxId = useStore(s => s.inboxId)
  const { openInbox, inboxStep, clearRead } = useStore.getState()

  const live = [...game.news].filter(n => inInbox(game, n)).sort((a, b) => b.id - a.id)
  const window20 = live.slice(0, 20)
  const unread = live.filter(n => !n.read).length

  // Arriving on the screen by any route - the rail, a Back, a deep link - should
  // open something. A reader with nothing in it is a bug, not a state.
  //
  // THE LOOP BREAKER. This rescue once chain-reacted with the shelf bug that
  // expired a story the moment it was marked read: serve, vanish, notice the
  // open story is gone, serve the next, vanish... until React killed the page
  // with error #185 (maximum update depth) on a phone with a 9+ backlog. The
  // shelf is fixed (days.markRead / readAt), and this counter makes the whole
  // class of bug survivable: if rescuing ever stops making progress, the
  // reader settles for its empty state instead of taking the app down.
  const rescues = useRef(0)
  useEffect(() => {
    if (inboxId != null && live.some(n => n.id === inboxId)) { rescues.current = 0; return }
    if (rescues.current++ < 25) openInbox()
  }, [inboxId, live.length])

  // EVERY NEW STORY OPENS AT ITS HEADLINE (owner, 1.8.11, on Android: "When I
  // tap the news button i should always be able to skip through the news to
  // see the next unread mail"). The News button did serve the next unread
  // story, but the page kept its scroll position, so after reading to the foot
  // of a long story the next one appeared already scrolled down, under the
  // fold, and the tap looked as if it had done nothing.
  useEffect(() => {
    try { document.querySelector('main.content')?.scrollTo({ top: 0 }) } catch { /* old engines */ }
  }, [inboxId])

  // THE 34-UNREAD LOOP (round 25, from a screenshot reading "0 of 20 · 34
  // unread"). The unread queue serves oldest first, but with more than 20
  // stories pending the oldest sits outside the 20-story browse window - and
  // the fallback here rendered window20[0], the SAME newest story, on every
  // tap of Next unread while the count dutifully fell. The story being READ
  // comes from the full recall list; the 20-window is only for ◀ ▶ browsing.
  const i = window20.findIndex(n => n.id === inboxId)
  const n = live.find(x => x.id === inboxId) ?? window20[0]

  if (!n) {
    // an empty News page had no banner at all (owner, 1.9.17): the floor is
    // the same floor whether or not there is a story on it
    return (
      <>
        {/* the five-day shelf is a rule, so it sits behind the "?" (it was
            three sentences on an empty page) */}
        <Sheet className="st-empty ln">
          <Section title={t('inbox.upToDate')} help="news.shelf" />
        </Sheet>
        <AdPlaceMark place="news-foot" />
      </>
    )
  }

  return (
    <>
    <div className="ln st-ln">
      {/* THE BAR (Craig, 8 Dec 22:58): back, the one action, forward. The
          action sits between the arrows; where in the run this story is now
          sits beside its crest. */}
      <div className="reader-bar i9-bar">
        {/* older is BACK in time, which is further down a newest-first list */}
        <button className="btn ghost tiny st-step" disabled={i >= window20.length - 1}
          title={t('inbox.olderMessage')} aria-label={t('inbox.olderMessage')}
          onClick={() => inboxStep(-1)}><Arrow back /></button>
        {unread > 0
          ? <button className="btn gold st-act" onClick={() => openInbox()}>{t('inbox.nextUnread')}</button>
          : <button className="btn ghost st-act" onClick={() => clearRead()}>{t('inbox.clearRead')}</button>}
        <button className="btn ghost tiny st-step" disabled={i <= 0}
          title={t('inbox.newerMessage')} aria-label={t('inbox.newerMessage')}
          onClick={() => inboxStep(1)}><Arrow /></button>
      </div>
      {/* press waiting: its own line under the bar, only when it is */}
      <div className="st-resp"><ResponseNeeded /></div>

      <div className="inbox-panes">
      {/* THE LIST BESIDE THE LETTER, ON A TABLET ONLY (1.8.0). A phone reads
          one story and its arrows (the owner cut the table of contents in
          19D); a tablet has the width for the mail client everyone knows, so
          the twenty stories the arrows walk sit down the left and a tap opens
          one. Hidden by CSS everywhere but .app.tablet. */}
      <nav className="inbox-list" aria-label={t('inbox.listLabel')}>
        {window20.map(x => (
          <button key={x.id} className={`inbox-li${x.id === n.id ? ' on' : ''}${x.read ? '' : ' unread'}`}
            aria-current={x.id === n.id}
            onClick={() => { markRead(game, x); useStore.setState(s => ({ inboxId: x.id, tick: s.tick + 1 })); void useStore.getState().persist() }}>
            {/* the kind as a tag; no crest here: this list is hidden on a
                phone, and a crest's clip path defined in a hidden list would
                leave the same club's crest in the story unclipped */}
            <span className="when"><KindTag n={x} /> <Byline n={x} sep />{dayDate(x.season, x.week, dayOfStory(x))}</span>
            <span className="subj">{newsSubject(x)}</span>
          </button>
        ))}
      </nav>
      <div className="news-split">
      {/* a result opens with the band the match would show */}
      <ResultBand n={n} />
      <article className="reader i9-reader">
        {/* the mark and the kind, then the source and the date: "RUCK.CO.UK · 22 AUG 2026" (1.8.7) */}
        <StoryHead n={n} when={dayDate(n.season, n.week, dayOfStory(n))} right={<>
          {/* a story older than the browse window has no position in it, and
              says nothing there (Craig, 10 Dec: "don't say backlog either");
              the line stays, empty, so the unread count under it always sits
              on the date's line */}
          <b className="k-n">{i >= 0 ? t('inbox.position', { i: i + 1, n: window20.length }) : '\u00a0'}</b>
          <small>{unread > 0 ? t('inbox.someUnread', { n: unread }).replace(/^\s*·\s*/, '') : t('inbox.allRead').replace(/^\s*·\s*/, '')}</small>
        </>} />
        <h2>{newsSubject(n)}</h2>
        {/* Real paragraphs, no spacer divs. A blank line in the source used to
            render an empty 6px div, so the spacing between paragraphs depended on
            how the engine happened to punctuate the story: some had 6px, some had
            12, and the result read as a wall with random gaps in it (user: "news
            graphics seem so messy, tidy them up. use paragraphs"). */}
        {/* **name** renders bold (the loan postcards), and a story that carries
            data lays it out as rows and lists rather than prose (NewsBody). */}
        <NewsBody body={newsBody(n)} />
        <RuckMark n={n} />
        <RequestAnswer n={n} />
        <OfferAnswer n={n} />
        <PeopleChips n={n} />
        <NewsGo n={n} />
      </article>
      {/* the reader carries its own gutter; the card needs the page's */}
      <div className="ctx-gutter"><ContextCard n={n} /></div>
      </div>
      </div>

      {/* The "Also In The Inbox" table of contents lived here for one round
          (the 10D one-at-a-time reader made a heavy morning invisible), and
          was cut at the user's request in 19D: "remove also in your inbox
          too". The reader is one story and its arrows again; the cue still
          serves the unread queue in order. */}
    </div>
      {/* the floor under the story carries a banner (owner, 1.8.3) */}
      <AdPlaceMark place="news-foot" />
      <div className="spacer" />
    </>
  )
}

/** a step through the stories, drawn as a line (older is back in time) */
export const Arrow = ({ back }: { back?: boolean }) => (
  <svg className="st-arrow" viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" focusable="false">
    <path d={back ? 'M12.5 4 6.5 10l6 6' : 'M7.5 4l6 6-6 6'} />
  </svg>
)
