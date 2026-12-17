import { AdSlot } from '../AdSlot'
import { TwoStep } from '../components'
import { NewsBody, NewsGo, plainNews } from '../NewsBody'
import { useEffect, useRef, useState } from 'react'
import { useStore } from '../../store'
import { newsBody, newsSubject, type NewsItem } from '../../game/model'
import { Byline, RuckMark } from '../Byline'
import { RECALL_DAYS, dayDate, dayOfStory, inInbox, markRead } from '../../game/days'
import { t } from '../../game/i18n'
import { answerRequest, canAnswerRequest } from '../../game/chats'
import { openBidFor } from '../../game/ai'
import { ContextCard, ResponseNeeded } from '../ContextCard'
import { newsGlyph } from '../glyphs'
import { acc, accLine } from '../accent'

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
  if (msg) return <div className="meta sheet-log" style={{ marginTop: 8, ...accLine('var(--gold)'), paddingLeft: 8 }}>{msg}</div>
  if (!canAnswerRequest(game, p)) return null
  return (
    <div className="card" style={{ ...acc('var(--text-negative)'), marginTop: 8 }}>
      <div className="fact-label">{t('player.requestAnswerTitle')}</div>
      <div className="meta">{t('player.requestAnswerSub')}</div>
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
            <b>{p.name}</b>
            <span>{p.pos}{club ? ` · ${club.short}` : t('inbox.freeAgent')}</span>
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
          <div className="when">{newsGlyph(n.type)} <Byline n={n} sep />{dayDate(n.season, n.week, dayOfStory(n))}</div>
          <div className="subj">{newsSubject(n)}</div>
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
        <div className="muted" style={{ padding: 14 }}>
          {t('inbox.emptyReader', { days: RECALL_DAYS })}
        </div>
        <AdSlot place="news-foot" />
      </>
    )
  }

  return (
    <>
      <div className="reader-bar">
        {/* older is BACK in time, which is further down a newest-first list */}
        <button className="btn ghost tiny" disabled={i >= window20.length - 1}
          title={t('inbox.olderMessage')} aria-label={t('inbox.olderMessage')}
          onClick={() => inboxStep(-1)}>◀</button>
        {/* NEXT UNREAD BETWEEN THE ARROWS (Craig, 15 Dec 23:08: "Next unread should be
            between the arrows where 6 of 10 is. Gives us more space below"): with mail
            left to read the middle of the bar is the button, the count on it; with none
            left it is the position as before, so it never points nowhere */}
        {unread > 0
          ? <button className="btn gold tiny reader-next" data-next-unread
              aria-label={`${t('inbox.nextUnread')}${t('inbox.someUnread', { n: unread })}`}
              onClick={() => openInbox()}>{t('inbox.nextUnread')} ({unread})</button>
          /* CLEAR READ BETWEEN THE ARROWS TOO (Craig, 2.0.0: "clear read needs to be in
             the middle ... like it is during other parts of the inbox"): with nothing
             left to read the middle of the bar is the one thing left to do, and the
             "1 of 5 · all read" row it replaces is said in its label */
          : <button className="btn ghost tiny reader-next" data-clear-read
              aria-label={`${t('inbox.clearRead')}: ${i >= 0 ? t('inbox.position', { i: i + 1, n: window20.length }) : t('inbox.backlog')}${t('inbox.allRead')}`}
              onClick={() => clearRead()}>{t('inbox.clearRead')}</button>}
        <button className="btn ghost tiny" disabled={i <= 0}
          title={t('inbox.newerMessage')} aria-label={t('inbox.newerMessage')}
          onClick={() => inboxStep(1)}>▶</button>
        {/* the two actions keep together and drop to their own row when the
            bar is too narrow, rather than squeezing the position to "B..."
            and cutting "Response needed" off at 360px (1.8.4 Phase 7). The
            unread count is said once, in the position line. */}
        <span className="reader-acts">
          <ResponseNeeded />
        </span>
      </div>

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
            <span className="when">{newsGlyph(x.type)} <Byline n={x} sep />{dayDate(x.season, x.week, dayOfStory(x))}</span>
            <span className="subj">{newsSubject(x)}</span>
          </button>
        ))}
      </nav>
      <div className="news-split">
      <article className="reader">
        {/* the source first, then the date: "RUCK.CO.UK · 22 AUG 2026" (1.8.7) */}
        <div className="when">{newsGlyph(n.type)} <Byline n={n} sep />{dayDate(n.season, n.week, dayOfStory(n))}</div>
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
      {/* the floor under the story carries a banner (owner, 1.8.3) */}
      <AdSlot place="news-foot" />
      <div className="spacer" />
    </>
  )
}
