import type { ReactNode } from 'react'
import { useStore } from '../../store'
import type { Screen } from '../../store/types'
import { windowOpen } from '../../game/ai'
import { isDeadlineWeek, nextWeek } from '../../game/window'
import { dayAbbr, fixtureDayOff, fmtMoney, fxDate, injuryDesc, newsSubject, unbeatenRun, type GameState, type Player } from '../../game/model'
import { Byline } from '../Byline'
import { teamShort } from '../../game/matchEngine'
import {
  dayDate, dayName, daySub, dayTheme, matchDayIndex, pressWaiting, storiesForDay, today, type DayIndex,
} from '../../game/days'
import { userFixtureThisWeek } from '../../game/season'
import { leaguePos } from '../../game/schedule'
import { lastLeagueWeek, roundXV } from '../../game/dreamxv'
import { matchStakes } from '../../game/stakes'
import { analystClaim, analystRead, prepLabel, unitLabel } from '../../game/analyst'
import { CrestT } from '../components'
import { Disc } from '../Disc'
import { ord, posName, t, compLabel } from '../../game/i18n'
import { Glyph, newsGlyph } from '../glyphs'
import { AdPlaceMark } from '../FloorAd'
import { DiscRow, Figure, FigureRow, Help, Notes, Ring, Section, Sheet, Tag, Timeline, type Tone } from '../kit/index'
import '../styles/s9-week.css'

/**
 * ---- ONE DAY OF THE WEEK ----
 *
 * The page Continue lands on between matches. Each day carries the part of the
 * week that belongs to it - Monday the weekend's fallout and the treatment room,
 * Tuesday the cameras, midweek the market, Thursday the squad, Friday the
 * opposition.
 *
 * Everything here is a view over state that already existed. The point is not
 * new information, it is that the week arrives at the pace a week arrives.
 *
 * 2.0 MENUS (6 Dec 2026). It was up to fifteen titled cards, each with a
 * sentence and a button, and two Continue buttons. It is now one sheet of
 * glass:
 *
 *   the lead    the day on the week's timeline, with the one "?" of the screen
 *   the rows    each piece of business is one row: a crest, a disc or a mark,
 *               the figure that matters, and the whole row is the door to the
 *               screen that deals with it
 *   the papers  the day's stories, one line each
 *   Notes       the kit's closed section: every sentence the cards used to print
 *
 * Nothing was dropped: where each 1.9.20 line went is listed in the commit
 * that made this change. The page's own Continue went: the masthead's is
 * the one Continue, and it is the one that says why the week is waiting.
 */

type Go = (screen: Screen, param?: string | number) => void
interface Ctx { game: GameState; go: Go; note: (n: ReactNode) => void; lead: (n: ReactNode) => void }

export default function DayRoom() {
  const game = useStore(s => s.game)!
  const openWire = useStore(s => s.openWire)
  const go = useStore(s => s.go) as Go
  const day = today(game)
  const stories = storiesForDay(game, day)
  const md = matchDayIndex(game)

  // every sentence the cards used to print, kept for the Notes at the foot
  const notes: ReactNode[] = [daySub(day)]
  // the day's one picture, under the timeline: a scoreboard, the XV, the fixture
  let hero: ReactNode = null
  const ctx: Ctx = { game, go, note: n => { notes.push(n) }, lead: n => { hero = n } }

  // A draw waiting to be watched comes before anything else in the week: it
  // is the one thing on the page that changes what the season looks like
  // (F19). The between-jobs week keeps the day room but not the desk: the
  // physio's list, the press queue and Saturday reviewed all belong to a
  // club (round 25). The papers stay, they are about the world.
  const rows = [
    drawRow(ctx),
    game.unemployed ? betweenJobs(ctx)
      : day === 0 ? monday(ctx)
      : day === 1 ? tuesday(ctx)
      : day === 2 ? wednesday(ctx)
      : day === 3 ? thursday(ctx)
      : day === 4 ? friday(ctx)
      : null,
  ]
  const others = !game.unemployed && day === 4 ? elsewhere(game) : []

  return (
    <>
      <Sheet className="wk-sheet">
        <Section className="day-head wk-lead">
          <div className="wk-lead-top">
            <div className="dh-day">{dayName(day)}</div>
            <Help id="week.days" />
          </div>
          <div className="wk-lead-sub">
            <span className="dh-theme">{dayTheme(day)}</span>
            <span className="dh-date">{t('dayroom.headDate', { date: dayDate(game.season, game.week, day), week: game.week })}</span>
          </div>
          {/* the week as a line: today is the ring, the match is the gold mark */}
          <Timeline label={t('titles.day')} now={day / 5}
            points={([0, 1, 2, 3, 4, 5] as DayIndex[]).map(d => ({
              at: d / 5, label: dayAbbr((d + 1) % 7), show: true,
              tone: d === md ? 'gold' as const : undefined, big: d === md,
            }))} />
          {hero}
        </Section>

        <Section className="wk-rows">{rows}</Section>

        {others.length > 0 && (
          <Section title={t('dayroom.elsewhere')} className="wk-list">
            {others.map(f => (
              <div key={f.id} className="day-fx">
                <span className="dfx-side">{teamShort(game, f.homeId)}</span>
                <CrestT g={game} teamId={f.homeId} size={20} mr={0} />
                <span className="dfx-v">{t('common.v')}</span>
                <CrestT g={game} teamId={f.awayId} size={20} mr={0} />
                <span className="dfx-side right">{teamShort(game, f.awayId)}</span>
              </div>
            ))}
          </Section>
        )}

        {stories.length > 0 && (
          <Section className="wk-list"
            title={t(day === 0 ? 'dayroom.papersMon' : day === 4 ? 'dayroom.papersFri' : 'dayroom.papersWire')}
            right={<b className="k-n">{stories.length}</b>}>
            {stories.map(n => (
              <button key={n.id} type="button" className="day-story" onClick={() => openWire(stories.map(s => s.id), n.id)}>
                <span className="ds-ico">{newsGlyph(n.type)}</span>
                <span className="ds-subj"><Byline n={n} />{newsSubject(n)}</span>
                <span className="ds-go" aria-hidden>›</span>
              </button>
            ))}
          </Section>
        )}

        {/* every sentence the cards used to print, closed until asked for */}
        <Notes>{notes.map((l, i) => <p key={i}>{l}</p>)}</Notes>
      </Sheet>
      {/* the floor under the week carries a banner (owner, 1.8.7) */}
      <AdPlaceMark place="week-foot" />
      <div className="spacer" />
    </>
  )
}

/* ---- the parts a row is made of ------------------------------------------- */

/** One piece of the day's business: a mark, a small label, what it holds, and
 *  (when it leads somewhere) the whole row is the door. */
function Row({ mark, label, right, tone, onGo, door, className, children }: {
  mark: ReactNode
  label: ReactNode
  /** a short reading at the right of the label */
  right?: ReactNode
  /** the row's colour role: gold for the thing to answer, danger for a problem */
  tone?: Tone
  onGo?: () => void
  /** the name of the screen the row opens, read aloud and shown on a long press */
  door?: string
  className?: string
  children?: ReactNode
}) {
  const cls = `wk-row${tone ? ' ' + tone : ''}${className ? ' ' + className : ''}`
  const inner = (
    <>
      <span className="wk-mark">{mark}</span>
      <span className="wk-body">
        <span className="wk-label"><span>{label}</span>{right != null && <span className="wk-label-r">{right}</span>}</span>
        {children}
      </span>
      {onGo && <span className="wk-go" aria-hidden>›</span>}
      {onGo && door && <span className="sr-only">{door}</span>}
    </>
  )
  return onGo
    ? <button type="button" className={cls} onClick={onGo} title={door}>{inner}</button>
    : <div className={cls}>{inner}</div>
}

/** a mark for a row with no crest or disc of its own: one glyph in a ring */
const Ico = ({ name }: { name: string }) => <span className="wk-ico"><Glyph name={name} /></span>

/** One man on a line: his disc (club colours, position), his name with a
 *  small fact under it, and a figure or a tag at the right. */
function Man({ game, p, sub, right, tone }: { game: GameState; p: Player; sub?: ReactNode; right?: ReactNode; tone?: 'gold' | 'danger' }) {
  return (
    <span className="wk-man">
      <Disc colors={p.clubId ? game.clubs[p.clubId]?.colors : undefined} num={p.pos} size={28} label={posName(p.pos)} />
      <span className="wk-man-n"><b>{p.name}</b>{sub != null && <small>{sub}</small>}</span>
      {right != null && <span className={`wk-man-r${tone ? ' ' + tone : ''}`}>{right}</span>}
    </span>
  )
}

/* ---- the days --------------------------------------------------------------- */

/** The cup draw, held back until the manager has watched it (F19). */
function drawRow({ game, go, note }: Ctx): ReactNode {
  const draw = game.draw
  if (!draw || !draw.ties.length) return null
  const comp = game.comps[draw.compId]
  // the stage code IS the key suffix - dayroom.stageR16, stageQF and so on -
  // and an unknown code falls back to the code rather than to a missing key
  const known = ['R16', 'QF', 'SF', 'F', 'BAR'].includes(draw.stage)
  const stageName = known ? t(`dayroom.stage${draw.stage}`) : draw.stage
  const watched = draw.revealed >= draw.ties.length
  note(watched ? t('dayroom.drawWatched') : t('dayroom.drawTies', { n: draw.ties.length }))
  return (
    <Row key="draw" className="day-draw" tone="gold" mark={<Ico name="trophy" />} onGo={() => go('draw')}
      label={t('dayroom.drawTitle', { comp: compLabel(comp?.short) ?? t('dayroom.drawCup'), stage: stageName })}>
      <span className="wk-line">
        <Figure size="sm" still value={draw.ties.length} label={t('dayroom.fTies')} tone="gold" />
        {watched && <Tag>{t('dayroom.fSeen')}</Tag>}
      </span>
    </Row>
  )
}

function betweenJobs({ go, note }: Ctx): ReactNode {
  note(t('dayroom.betweenJobsBody'))
  return <Row key="jobs" mark={<Ico name="jobs" />} label={t('dayroom.betweenJobs')} onGo={() => go('jobs')} door={t('titles.jobs')} />
}

function monday({ game, go, note, lead }: Ctx): ReactNode {
  const club = game.clubs[game.userClubId]
  // the week just gone: processWeekAndAdvance has already moved the counter on,
  // so last week's round is week - 1
  const lastWeek = game.week - 1
  const mine = game.fixtures.find(f =>
    f.week === lastWeek && f.played && (f.homeId === game.userClubId || f.awayId === game.userClubId))
  const leagueId = club?.leagueId
  const out: ReactNode[] = []

  if (mine) {
    const home = mine.homeId === game.userClubId
    const us = home ? mine.homeScore : mine.awayScore
    const them = home ? mine.awayScore : mine.homeScore
    const res = us > them ? 'won' : us < them ? 'lost' : 'drew'
    const body = (
      <>
        <Scoreboard game={game} homeId={mine.homeId} awayId={mine.awayId} mid={<><b>{mine.homeScore}</b><i>-</i><b>{mine.awayScore}</b></>} />
        <span className="wk-hero-foot">
          {res === 'won' ? <span className="k-tag wk-pos">{t('dayroom.won')}</span> : <Tag tone={res === 'lost' ? 'danger' : 'gold'}>{t(`dayroom.${res}`)}</Tag>}
          <span className="wk-label">{t('dayroom.satReviewed')}</span>
          {leagueId && <span className="wk-go" aria-hidden>›</span>}
        </span>
      </>
    )
    // Saturday on the scoreboard, home side first as the match shows it; the
    // door is the full round-up and the table
    lead(leagueId
      ? <button type="button" className={`wk-hero ${res}`} title={t('dayroom.roundUp')} onClick={() => go('results', `${mine.compId}:${lastWeek}`)}>{body}<span className="sr-only">{t('dayroom.roundUp')}</span></button>
      : <div className={`wk-hero ${res}`}>{body}</div>)
  } else if (leagueId) {
    note(t('dayroom.blankWeekendBody'))
    out.push(<Row key="blank" mark={<Ico name="fixtures" />} label={t('dayroom.blankWeekend')} />)
  }

  // THE WEEK'S BEST XV, glanced at on the way past (owner, v1.1.3). Three
  // names, your own men counted, the full XV a tap away: a read of lastWk and
  // lastR, exactly what the Dream Team screen reads. The XV the screen shows,
  // not the top fifteen ratings (owner: "it said 6 ... but it was more").
  if (leagueId) {
    const wk = lastLeagueWeek(game, leagueId)
    const xv = wk ? roundXV(game, leagueId, wk).flatMap(x => x.p ? [x.p] : []) : []
    if (xv.length >= 3) {
      const top = [...xv].sort((a, b) => (b.lastR ?? 0) - (a.lastR ?? 0)).slice(0, 3)
      const mineIn = xv.filter(p => p.clubId === game.userClubId).length
      out.push(
        <Row key="totw" mark={<Ico name="dreamteam" />} label={t('dayroom.totw')} onGo={() => go('dreamteam')} door={t('dayroom.totwBtn')}
          right={mineIn > 0 ? <><b className="k-n">{mineIn}</b> {t('dayroom.fYours')}</> : undefined}>
          <span className="wk-men">
            {top.map(p => <Man key={p.id} game={game} p={p} sub={teamShort(game, p.clubId!)} right={(p.lastR ?? 0).toFixed(1)} />)}
          </span>
        </Row>,
      )
    }
  }

  // THE TREATMENT ROOM. The same men days.medicalNews names (the stop on a
  // Monday reads that list): out with a date, or back from something and not
  // yet sharp (rust, not merely unpicked: 1.8.4 RC). If one changes, change both.
  if (club) {
    const squad = club.players.map(id => game.players[id]).filter(p => p && !p.acad)
    const hurt = squad.filter(p => p.injury && p.injury.until - game.week > 0).slice(0, 6)
    const back = squad.filter(p => !p.injury && (p.rust ?? 0) > 0 && p.sharp < 70).slice(0, 4)
    if (hurt.length || back.length) {
      out.push(
        <Row key="med" mark={<Ico name="medical" />} label={t('dayroom.treatmentRoom')} onGo={() => go('medical')} door={t('dayroom.medicalCentre')}>
          <span className="wk-men">
            {hurt.map(p => <Man key={p.id} game={game} p={p} sub={injuryDesc(p.injury!)} tone="danger"
              right={t('common.weeksOut', { n: p.injury!.until - game.week })} />)}
            {back.map(p => <Man key={p.id} game={game} p={p} sub={t('dayroom.fBack')} right={`${Math.round(p.sharp)}%`} />)}
          </span>
        </Row>,
      )
    }
  }
  return out
}

function tuesday({ game, go, note }: Ctx): ReactNode {
  const club = game.clubs[game.userClubId]
  const waiting = pressWaiting(game)
  const out: ReactNode[] = []
  if (waiting > 0) {
    note(t('dayroom.pressWaitingBody', { n: waiting }))
    out.push(
      <Row key="press" tone="gold" mark={<Ico name="press" />} label={t('dayroom.pressWaiting')} onGo={() => go('press')} door={t('dayroom.faceCameras')}>
        <span className="wk-line"><Figure size="sm" still value={waiting} label={t('dayroom.fQuestions')} tone="gold" /></span>
      </Row>,
    )
  }
  if (club) {
    const conf = Math.round(club.boardConfidence)
    const mood = club.boardConfidence > 70 ? 'dayroom.moodEnjoying'
      : club.boardConfidence > 45 ? 'dayroom.moodSatisfied'
      : club.boardConfidence > 25 ? 'dayroom.moodSoon'
      : 'dayroom.moodOut'
    note(<>{t('dayroom.confidenceIn')}{conf}%{t(mood)}</>)
    out.push(
      <Row key="board" className="wk-board" label={t('dayroom.boardroom')} onGo={() => go('finances')} door={t('dayroom.financesObjectives')}
        mark={<Ring pct={conf / 100} centre={conf} label={t('dayroom.fConfidence')} size={48}
          tone={conf > 70 ? 'action' : conf > 45 ? undefined : conf > 25 ? 'gold' : 'danger'} />}>
        <FigureRow>
          <Figure size="sm" value={club.balance} format={fmtMoney} memo="wk-balance" label={t('dayroom.fBalance')} />
          <Figure size="sm" value={club.budget} format={fmtMoney} memo="wk-budget" label={t('dayroom.fBudget')} />
        </FigureRow>
      </Row>,
    )
  }
  return out
}

function wednesday({ game, go, note }: Ctx): ReactNode {
  const club = game.clubs[game.userClubId]
  const offers = game.offers.filter(o => o.status === 'pending' && o.forUser).length
  const open = windowOpen(game.week)
  const expiring = club
    ? club.players.map(id => game.players[id]).filter(p => p && (p.contractEnds <= game.season || (p.wantsDeal ?? 0) > 0)).length
    : 0
  // deadline week gets said out loud, not implied by a date
  const shuts = isDeadlineWeek(game.week) ? 'this' : isDeadlineWeek(nextWeek(game.week)) ? 'next' : null
  const out: ReactNode[] = []
  if (!open) note(t('dayroom.windowShut'))
  if (shuts) note(t(shuts === 'this' ? 'dayroom.deadlineBody' : 'dayroom.deadlineSoonBody'))
  out.push(
    <Row key="market" tone={shuts ? 'gold' : undefined} mark={<Ico name="transfers" />} label={t('dayroom.market')}
      onGo={() => go('transfers')} door={t('dayroom.transferCentre')}>
      <span className="wk-tags">
        <Tag>{t(open ? 'dayroom.fOpen' : 'dayroom.fShut')}</Tag>
        {shuts && <Tag tone="gold">{t(shuts === 'this' ? 'dayroom.fShutsThis' : 'dayroom.fShutsNext')}</Tag>}
      </span>
      <FigureRow>
        <Figure size="sm" value={club?.budget ?? 0} format={fmtMoney} memo="wk-budget" label={t('dayroom.fBudget')} />
        {offers > 0 && <Figure size="sm" still value={offers} label={t('dayroom.fBids')} className="wk-info" />}
      </FigureRow>
    </Row>,
  )
  // the agency's fresh rankings, the week they land (v1.1.3): the scout
  // review the owner asked the week to show
  const at = game.agency?.at
  if (at && at.season === game.season && game.week - at.week >= 0 && game.week - at.week <= 1) {
    const topSenior = game.agency?.seniors?.[0] != null ? game.players[game.agency.seniors[0]] : null
    const topKid = game.agency?.kids?.[0] != null ? game.players[game.agency.kids[0]] : null
    if (topSenior || topKid) {
      out.push(
        <Row key="agency" mark={<Ico name="agency" />} label={t('dayroom.fRankings')} onGo={() => go('agency')} door={t('dayroom.agencyBtn')}>
          <span className="wk-men">
            {topSenior && <Man game={game} p={topSenior} sub={topSenior.clubId ? teamShort(game, topSenior.clubId) : undefined}
              right={<Tag tone="gold">{t('dayroom.fTopSenior')}</Tag>} />}
            {topKid && <Man game={game} p={topKid} sub={topKid.clubId ? teamShort(game, topKid.clubId) : undefined}
              right={<Tag tone="info">{t('dayroom.fTopKid')}</Tag>} />}
          </span>
        </Row>,
      )
    }
  }
  if (expiring > 0) {
    note(t('dayroom.paperworkBody', { n: expiring }))
    out.push(
      <Row key="paper" mark={<Ico name="contract" />} label={t('dayroom.paperwork')} onGo={() => go('squad')} door={t('dayroom.contracts')}>
        <span className="wk-line"><Figure size="sm" still value={expiring} label={t('dayroom.fDeals')} /></span>
      </Row>,
    )
  }
  return out
}

function thursday({ game, go, note, lead }: Ctx): ReactNode {
  const club = game.clubs[game.userClubId]
  if (!club) return null
  const squad = club.players.map(id => game.players[id]).filter(p => p && !p.acad)
  const away = (p: Player) => !!(p.injury || p.bans > 0 || p.natSquad || p.onLoan)
  const out = squad.filter(away).length
  const flat = squad.filter(p => p.morale <= 4.5).length
  const tired = squad.filter(p => p.cond < 75).length
  const rows: ReactNode[] = []
  rows.push(
    <Row key="train" mark={<Ico name="training" />} label={t('dayroom.trainingGround')} onGo={() => go('training')} door={t('dayroom.trainingStaff')}>
      <FigureRow>
        <Figure size="sm" still value={<>{squad.length - out}<small>/{squad.length}</small></>} label={t('dayroom.fAvailable')} />
        <Figure size="sm" still value={out} label={t('dayroom.fOut')} tone={out ? 'danger' : undefined} />
        <Figure size="sm" still value={tired} label={t('dayroom.fTired')} tone={tired ? 'gold' : undefined} />
      </FigureRow>
      <span className="wk-tags">
        <Tag>{t('dayroom.fEmphasis')} · {game.matchPrep ? prepLabel(game.matchPrep) : t('dayroom.nothingSet')}</Tag>
      </span>
    </Row>,
  )
  // THE PROBLEM IN THE XV, named (v1.1.3). This is the row the Thursday stop
  // exists for: when a picked man cannot play, the day says who, so the stop
  // is a decision and not a notice. Mirrors the predicate in days.ts
  // dayHasSomething - if one changes, change both.
  const xv = club.tactic.lineup.slice(0, 15).map(id => (id != null ? game.players[id] : null))
  const outXv = xv.filter((p): p is Player => !!p && away(p))
  // THE XV AS IT IS PICKED: fifteen discs, the pack over the backs. A man who
  // cannot play carries the mark of why under his disc; a tired one a dot.
  const disc = (p: Player | null, i: number) => ({
    id: i, num: i + 1, club, name: p?.name ?? '',
    caption: !p ? undefined
      : away(p) ? <i className="wk-x"><Glyph name={p.injury ? 'medical' : p.bans > 0 ? 'card' : p.natSquad ? 'intl' : 'handshake'} /></i>
      : p.cond < 72 ? <i className="wk-dot" /> : undefined,
  })
  lead(
    <div className="wk-hero wk-xv">
      <DiscRow size={30} items={xv.slice(0, 8).map(disc)} />
      <DiscRow size={30} items={xv.slice(8).map((p, i) => disc(p, i + 8))} />
    </div>,
  )
  const tiredXv = xv.filter(p => p && p.cond < 72).length
  if (outXv.length || tiredXv >= 4) {
    rows.push(
      <Row key="sel" tone="danger" mark={<Ico name="warning" />} label={t('dayroom.selection')} onGo={() => go('squad')} door={t('dayroom.pickBtn')}>
        {outXv.length > 0 && (
          <span className="wk-men">
            {outXv.slice(0, 3).map(p => <Man key={p.id} game={game} p={p} sub={posName(p.pos)} tone="danger"
              right={<Tag tone="danger">{t(p.injury ? 'dayroom.selInjured' : p.bans > 0 ? 'dayroom.selBanned' : p.natSquad ? 'dayroom.selAway' : 'dayroom.selOnLoan')}</Tag>} />)}
          </span>
        )}
        {(outXv.length > 3 || tiredXv >= 4) && (
          <FigureRow>
            {outXv.length > 3 && <Figure size="sm" still value={`+${outXv.length - 3}`} label={t('dayroom.fOut')} tone="danger" />}
            {tiredXv >= 4 && <Figure size="sm" still value={tiredXv} label={t('dayroom.fXvTired')} tone="gold" />}
          </FigureRow>
        )}
      </Row>,
    )
  }
  if (flat > 0) {
    note(t('dayroom.dressingBody', { n: flat }))
    rows.push(
      <Row key="room" mark={<Ico name="heart" />} label={t('dayroom.dressingRoom')} onGo={() => go('club', club.id)} door={t('dayroom.dressingRoomBtn')}>
        <span className="wk-line"><Figure size="sm" still value={flat} label={t('dayroom.fFlat')} /></span>
      </Row>,
    )
  }
  return rows
}

function friday({ game, go, note, lead }: Ctx): ReactNode {
  const club = game.clubs[game.userClubId]
  const fx = userFixtureThisWeek(game)
  if (!fx) return null
  const home = fx.homeId === game.userClubId
  const oppId = home ? fx.awayId : fx.homeId
  const opp = game.clubs[oppId]
  const read = analystRead(game, oppId)
  // WHO ARE THEY, RIGHT NOW (user: "it would be good to see A teams position
  // in the league if its not a cup game and their last 5 form guide so do they
  // have momentum"). League games only: a cup tie's table place is noise.
  const lg = opp ? game.comps[opp.leagueId] : null
  const league = !!opp && !!lg && fx.compId === opp.leagueId
  const pos = league ? leaguePos(lg!.table, oppId) : 0
  const last5 = league
    ? game.fixtures
      .filter(f => f.played && (f.homeId === oppId || f.awayId === oppId) && f.compId !== 'fr')
      .sort((a, b) => a.week - b.week).slice(-5)
      .map(f => {
        const us = f.homeId === oppId ? f.homeScore : f.awayScore
        const them = f.homeId === oppId ? f.awayScore : f.homeScore
        return us > them ? 'W' : us < them ? 'L' : 'D'
      })
    : []
  // the eve of a final: the one night the fixture is not just a fixture
  const final = fx.stage === 'F' && fx.compId !== 'fr'
  // the weight of the run, named on the eve (16C): once you are 8+ unbeaten
  // every opponent plays their cup final against you
  const run = fx.compId === 'fr' ? 0 : unbeatenRun(game, game.userClubId)
  // what the match is FOR (v1.1.3): the billing line the Home card carries
  const stakes = matchStakes(game, fx)
  if (final) note(<><b>{t('dayroom.theFinalB')}</b>{fx.venue ? t('dayroom.finalVenue', { n: fx.venue.capacity, venue: fx.venue.name }) : ''}{t('dayroom.finalRest')}</>)
  if (run >= 8) note(<><b>{t('dayroom.unbeatenB', { n: run })}</b>{t('dayroom.unbeatenRest')}</>)
  if (read) note(<><b>{unitLabel(read.unit)}.</b> {analystClaim(read)}</>)
  lead(
    <button type="button" className="wk-hero wk-match" title={t('dayroom.teamSheet')} onClick={() => go('tactics')}>
      <Scoreboard game={game} homeId={fx.homeId} awayId={fx.awayId} full mid={<i>{t('common.v')}</i>} />
      <span className="wk-hero-foot">
        {/* "Tomorrow" only when it is: a Sunday kick-off is named by its date (1.8.15) */}
        <Tag tone="gold">{fixtureDayOff(fx.id) === 1 && !fx.midweek ? fxDate(game.season, fx) : t('dayroom.tomorrow')}</Tag>
        <span className="wk-sub">
          {compLabel(game.comps[fx.compId]?.name) ?? t('dayroom.friendly')} · {fx.venue
            ? t('dayroom.venueLine', { name: fx.venue.name, city: fx.venue.city })
            : home ? `${club?.stadium}` : `${opp?.stadium ?? t('dayroom.away')}`}
        </span>
        <span className="wk-go" aria-hidden>›</span>
      </span>
      <span className="sr-only">{t('dayroom.teamSheet')}</span>
    </button>,
  )
  if (!(pos > 0 || last5.length > 0 || final || run >= 8 || read || stakes)) return null
  return (
    <Row key="match" className="wk-them" mark={<CrestT g={game} teamId={oppId} size={36} mr={0} />} label={opp?.name ?? teamShort(game, oppId)}>
      {(pos > 0 || last5.length > 0) && (
        <FigureRow>
          {pos > 0 && <Figure size="sm" still value={ord(pos)} label={lg!.short} />}
          {last5.length > 0 && (
            <div className="k-fig sm">
              {/* the class stays W/L/D, it is what colours the chip, while the letter follows the language */}
              <span className="wk-form">{last5.map((r, i) => <i key={i} className={r}>{t(r === 'W' ? 'common.w' : r === 'L' ? 'common.l' : 'common.d')}</i>)}</span>
              <span className="k-fig-l">{t('dayroom.formLabel')}</span>
            </div>
          )}
        </FigureRow>
      )}
      {(final || run >= 8 || read) && (
        <span className="wk-tags">
          {final && <Tag tone="gold">{t('dayroom.fFinal')}</Tag>}
          {run >= 8 && <Tag tone="gold">{t('dayroom.fUnbeaten', { n: run })}</Tag>}
          {read && <Tag>{t('analyst.theAnalyst')} · {unitLabel(read.unit)}</Tag>}
        </span>
      )}
      {stakes && <span className="wk-voice"><b>{t('dayroom.billing')}</b> {stakes}</span>}
    </Row>
  )
}

/** Two sides as the match's scoreboard shows them: crest, short name, and
 *  between them the score or a "v". */
function Scoreboard({ game, homeId, awayId, mid, full }: { game: GameState; homeId: string; awayId: string; mid: ReactNode; full?: boolean }) {
  const name = (id: string) => full ? game.clubs[id]?.name ?? teamShort(game, id) : teamShort(game, id)
  return (
    <span className="wk-sb">
      <span className="wk-sb-side"><CrestT g={game} teamId={homeId} size={48} mr={0} /><small>{name(homeId)}</small></span>
      <span className="wk-sb-mid k-n">{mid}</span>
      <span className="wk-sb-side"><CrestT g={game} teamId={awayId} size={48} mr={0} /><small>{name(awayId)}</small></span>
    </span>
  )
}

/** the rest of the round, for Friday */
function elsewhere(game: GameState) {
  const leagueId = game.clubs[game.userClubId]?.leagueId
  return leagueId
    ? game.fixtures.filter(f => f.compId === leagueId && f.week === game.week && !f.played
        && f.homeId !== game.userClubId && f.awayId !== game.userClubId).slice(0, 6)
    : []
}
