import type { ReactNode } from 'react'
import { useStore } from '../../store'
import type { Screen } from '../../store/types'
import { windowOpen } from '../../game/ai'
import { isDeadlineWeek, nextWeek } from '../../game/window'
import { dayAbbr, fixtureDayOff, fmtMoney, fxDate, injuryDesc, newsByline, newsSubject, unbeatenRun, type GameState, type Player } from '../../game/model'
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
import { Help, Notes, Section, Sheet, Timeline } from '../kit/index'
import { KindWord } from './Inbox'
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
 * 2.0 MENUS, THE APPROVED LOOK (8 Dec 2026, the boards' Week mock-up and the
 * declutter pattern, class `ln`). No boxes, six type sizes:
 *
 *   the lead    the day in sentence case over its theme and date, the week's
 *               line, the one "?" of the screen
 *   the day's   Monday's result, Thursday's XV (a list, as the team sheet is),
 *   picture     Friday's fixture: one row each, the door to what deals with it
 *   the rows    a line icon, the business in bold over one quiet line, the
 *               figure that matters at the right, a chevron; the men a row
 *               names sit under it, name over fact, the disc at the right
 *   the papers  the day's stories, headline over kind and source
 *   Notes       every sentence the old cards printed
 *
 * Status is a coloured word (out in red, tired in gold), never a box. The page
 * has no Continue of its own: the masthead's is the one Continue.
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
  // the day's one picture, under the timeline: the result, the XV, the fixture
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
      <Sheet className="wk-sheet ln">
        <Section className="wk-lead">
          <div className="wk-lead-top">
            <span className="wk-lead-t">
              <span className="wk-day">{dayName(day)}</span>
              <span className="wk-lead-sub">{dayTheme(day)} · {t('dayroom.headDate', { date: dayDate(game.season, game.week, day), week: game.week })}</span>
            </span>
            <Help id="week.days" />
          </div>
          {/* the week as a line: today is the ring, the match is the gold mark */}
          <Timeline label={t('titles.day')} now={day / 5}
            points={([0, 1, 2, 3, 4, 5] as DayIndex[]).map(d => ({
              at: d / 5, label: dayAbbr((d + 1) % 7), show: true,
              tone: d === md ? 'gold' as const : undefined, big: d === md,
            }))} />
        </Section>

        {hero}

        <Section className="wk-rows">{rows}</Section>

        {others.length > 0 && (
          <Section title={t('dayroom.elsewhere')} className="wk-list ln-group">
            {others.map(f => (
              <div key={f.id} className="wk-fxr">
                <span className="wk-fxr-s">{teamShort(game, f.homeId)}</span>
                <CrestT g={game} teamId={f.homeId} size={20} mr={0} />
                <span className="wk-fxr-v">{t('common.v')}</span>
                <CrestT g={game} teamId={f.awayId} size={20} mr={0} />
                <span className="wk-fxr-s r">{teamShort(game, f.awayId)}</span>
              </div>
            ))}
          </Section>
        )}

        {stories.length > 0 && (
          <Section className="wk-list ln-group"
            title={t(day === 0 ? 'dayroom.papersMon' : day === 4 ? 'dayroom.papersFri' : 'dayroom.papersWire')}
            right={<b className="k-n">{stories.length}</b>}>
            {stories.map(n => {
              const by = newsByline(n)
              return (
                <button key={n.id} type="button" className="wk-story" onClick={() => openWire(stories.map(s => s.id), n.id)}>
                  <span className="wk-ico">{newsGlyph(n.type)}</span>
                  <span className="wk-body">
                    <span className="wk-name">{newsSubject(n)}</span>
                    <span className="wk-sub"><KindWord n={n} />{by ? <> · <span className="byline">{by}</span></> : null}</span>
                  </span>
                  <Chev />
                </button>
              )
            })}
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

/** the door's chevron, drawn as a line */
const Chev = () => (
  <svg className="wk-go" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M6 3l5 5-5 5" /></svg>
)

type Tint = 'pos' | 'gold' | 'danger' | 'info'
/** a coloured word: status is a word in its colour, never a box */
const W = ({ tone, children }: { tone?: Tint; children: ReactNode }) => <span className={`wk-w${tone ? ' ' + tone : ''}`}>{children}</span>
/** a label run into a line after a figure: its first letter small ("7 out") */
const low = (s: string) => s.charAt(0).toLowerCase() + s.slice(1)
/** a run of facts, a quiet dot between them; empty ones drop out */
const Facts = ({ items }: { items: ReactNode[] }) => {
  const shown = items.filter(x => x != null && x !== false && x !== '')
  return <>{shown.map((x, i) => <span key={i}>{i > 0 && ' · '}{x}</span>)}</>
}

/** One piece of the day's business: a line icon, the business in bold over
 *  one quiet line, the figure that matters at the right (a value over its
 *  label), and the men it names under it. When it leads somewhere the whole
 *  row is the door. */
function Row({ icon, mark, name, sub, value, label, tone, vtone, onGo, door, className, children }: {
  icon?: string
  /** a crest in place of the icon */
  mark?: ReactNode
  name: ReactNode
  sub?: ReactNode
  /** the figure at the right, and its label under it */
  value?: ReactNode
  label?: ReactNode
  /** the row's colour role: gold for the thing to answer, danger for a problem */
  tone?: 'gold' | 'danger'
  /** the figure's own colour, when the row as a whole has none */
  vtone?: 'gold' | 'danger'
  onGo?: () => void
  /** the name of the screen the row opens, read aloud and shown on a long press */
  door?: string
  className?: string
  children?: ReactNode
}) {
  const cls = `wk-row${tone ? ' ' + tone : ''}${mark ? ' has-mark' : ''}${className ? ' ' + className : ''}`
  const inner = (
    <>
      <span className="wk-ico">{mark ?? (icon ? <Glyph name={icon} /> : null)}</span>
      <span className="wk-body">
        <span className="wk-name">{name}</span>
        {sub != null && <span className="wk-sub">{sub}</span>}
      </span>
      {value != null
        ? <span className={`wk-val${(vtone ?? tone) ? ' ' + (vtone ?? tone) : ''}`}><b className="k-n">{value}</b>{label != null && <small>{label}</small>}</span>
        : <span />}
      {onGo ? <Chev /> : <span />}
      {children != null && <span className="wk-men">{children}</span>}
      {onGo && door && <span className="sr-only">{door}</span>}
    </>
  )
  return onGo
    ? <button type="button" className={cls} onClick={onGo} title={door}>{inner}</button>
    : <div className={cls}>{inner}</div>
}

/** One man on a line: his name in bold over a small fact, a figure or a
 *  coloured word, and his disc (club colours, position) at the right. */
function Man({ game, p, sub, right, tone }: { game: GameState; p: Player; sub?: ReactNode; right?: ReactNode; tone?: Tint }) {
  return (
    <span className="wk-man">
      <span className="wk-man-n"><b>{p.name}</b>{sub != null && <small>{sub}</small>}</span>
      {right != null && <span className={`wk-man-r${tone ? ' ' + tone : ''}`}>{right}</span>}
      <Disc colors={p.clubId ? game.clubs[p.clubId]?.colors : undefined} num={p.pos} size={28} label={posName(p.pos)} />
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
    <Row key="draw" className="day-draw" tone="gold" icon="trophy" onGo={() => go('draw')}
      name={t('dayroom.drawTitle', { comp: compLabel(comp?.short) ?? t('dayroom.drawCup'), stage: stageName })}
      sub={watched ? t('dayroom.fSeen') : undefined}
      value={draw.ties.length} label={t('dayroom.fTies')} />
  )
}

function betweenJobs({ go, note }: Ctx): ReactNode {
  note(t('dayroom.betweenJobsBody'))
  return <Row key="jobs" icon="jobs" name={t('dayroom.betweenJobs')} onGo={() => go('jobs')} door={t('titles.jobs')} />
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
    const oppId = home ? mine.awayId : mine.homeId
    // Saturday as the result says it: the other side's crest, the word in its
    // colour and our score first, then where. The door is the full round-up
    // and the table.
    lead(
      <Section className="wk-hero ln-group" title={t('dayroom.satReviewed')}>
        <Row className={`wk-fix ${res}`} mark={<CrestT g={game} teamId={oppId} size={40} mr={0} />}
          onGo={leagueId ? () => go('results', `${mine.compId}:${lastWeek}`) : undefined} door={t('dayroom.roundUp')}
          name={<><W tone={res === 'won' ? 'pos' : res === 'lost' ? 'danger' : 'gold'}>{t(`dayroom.${res}`)}</W> <span className="k-n">{us}-{them}</span></>}
          sub={t(home ? 'dayroom.homeTo' : 'dayroom.awayAt', { club: teamShort(game, oppId) })} />
      </Section>,
    )
  } else if (leagueId) {
    note(t('dayroom.blankWeekendBody'))
    out.push(<Row key="blank" icon="fixtures" name={t('dayroom.blankWeekend')} />)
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
        <Row key="totw" icon="dreamteam" name={t('dayroom.totw')} onGo={() => go('dreamteam')} door={t('dayroom.totwBtn')}
          value={mineIn > 0 ? mineIn : undefined} label={t('dayroom.fYours')} vtone="gold">
          {top.map(p => <Man key={p.id} game={game} p={p} sub={teamShort(game, p.clubId!)} right={(p.lastR ?? 0).toFixed(1)} />)}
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
        <Row key="med" icon="medical" name={t('dayroom.treatmentRoom')} onGo={() => go('medical')} door={t('dayroom.medicalCentre')}>
          {hurt.map(p => <Man key={p.id} game={game} p={p} sub={injuryDesc(p.injury!)} tone="danger"
            right={t('common.weeksOut', { n: p.injury!.until - game.week })} />)}
          {back.map(p => <Man key={p.id} game={game} p={p} sub={t('dayroom.fBack')} right={`${Math.round(p.sharp)}%`} />)}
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
      <Row key="press" tone="gold" icon="press" name={t('dayroom.pressWaiting')} onGo={() => go('press')} door={t('dayroom.faceCameras')}
        value={waiting} label={t('dayroom.fQuestions')} />,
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
      <Row key="board" className={`wk-board c-${conf > 70 ? 'pos' : conf > 45 ? 'calm' : conf > 25 ? 'gold' : 'danger'}`}
        icon="board" name={t('dayroom.boardroom')} onGo={() => go('finances')} door={t('dayroom.financesObjectives')}
        sub={<Facts items={[`${t('dayroom.fBalance')} ${fmtMoney(club.balance)}`, `${t('dayroom.fBudget')} ${fmtMoney(club.budget)}`]} />}
        value={`${conf}%`} label={t('dayroom.fConfidence')} />,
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
    <Row key="market" tone={shuts ? 'gold' : undefined} icon="transfers" name={t('dayroom.market')}
      onGo={() => go('transfers')} door={t('dayroom.transferCentre')}
      sub={<Facts items={[
        <W tone={open ? 'pos' : undefined}>{t(open ? 'dayroom.fOpen' : 'dayroom.fShut')}</W>,
        shuts && <W tone="gold">{t(shuts === 'this' ? 'dayroom.fShutsThis' : 'dayroom.fShutsNext')}</W>,
        `${t('dayroom.fBudget')} ${fmtMoney(club?.budget ?? 0)}`,
      ]} />}
      value={offers > 0 ? offers : undefined} label={t('dayroom.fBids')} />,
  )
  // the agency's fresh rankings, the week they land (v1.1.3): the scout
  // review the owner asked the week to show
  const at = game.agency?.at
  if (at && at.season === game.season && game.week - at.week >= 0 && game.week - at.week <= 1) {
    const topSenior = game.agency?.seniors?.[0] != null ? game.players[game.agency.seniors[0]] : null
    const topKid = game.agency?.kids?.[0] != null ? game.players[game.agency.kids[0]] : null
    if (topSenior || topKid) {
      out.push(
        <Row key="agency" icon="agency" name={t('dayroom.fRankings')} onGo={() => go('agency')} door={t('dayroom.agencyBtn')}>
          {topSenior && <Man game={game} p={topSenior} tone="gold" right={t('dayroom.fTopSenior')}
            sub={<Facts items={[posName(topSenior.pos), topSenior.clubId ? teamShort(game, topSenior.clubId) : undefined]} />} />}
          {topKid && <Man game={game} p={topKid} tone="info" right={t('dayroom.fTopKid')}
            sub={<Facts items={[posName(topKid.pos), topKid.clubId ? teamShort(game, topKid.clubId) : undefined]} />} />}
        </Row>,
      )
    }
  }
  if (expiring > 0) {
    note(t('dayroom.paperworkBody', { n: expiring }))
    out.push(
      <Row key="paper" icon="contract" name={t('dayroom.paperwork')} onGo={() => go('squad')} door={t('dayroom.contracts')}
        value={expiring} label={t('dayroom.fDeals')} />,
    )
  }
  return out
}

/** the unit a shirt belongs to, for the colour down the row's edge (as the
 *  team sheet list has it): front five, back row, halves, backs */
const unitOf = (shirt: number) => shirt <= 5 ? 'f5' : shirt <= 8 ? 'br' : shirt <= 10 ? 'hv' : 'bk'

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
    <Row key="train" icon="training" name={t('dayroom.trainingGround')} onGo={() => go('training')} door={t('dayroom.trainingStaff')}
      sub={<Facts items={[
        out > 0 && <W tone="danger">{out} {low(t('dayroom.fOut'))}</W>,
        tired > 0 && <W tone="gold">{tired} {low(t('dayroom.fTired'))}</W>,
        `${t('dayroom.fEmphasis')}: ${game.matchPrep ? prepLabel(game.matchPrep) : t('dayroom.nothingSet')}`,
      ]} />}
      value={<>{squad.length - out}<small>/{squad.length}</small></>} label={t('dayroom.fAvailable')} />,
  )
  // THE XV AS IT IS PICKED, as the team sheet has it: a list (Craig, 8 Dec:
  // the team sheet stays a list). The pack beside the backs, each shirt's
  // unit down its edge, the man in bold over his position, and the reason he
  // cannot play, or that he is tired, as a coloured word in its place.
  const xv = club.tactic.lineup.slice(0, 15).map(id => (id != null ? game.players[id] : null))
  const outXv = xv.filter((p): p is Player => !!p && away(p))
  const why = (p: Player): { w: string; tone: Tint } | null =>
    p.injury ? { w: t('selection.stInjured', { n: Math.max(1, p.injury.until - game.week) }), tone: 'danger' }
      : p.bans > 0 ? { w: t('selection.stBanned', { n: p.bans }), tone: 'danger' }
      : p.natSquad ? { w: t('dayroom.selAway'), tone: 'danger' }
      : p.onLoan ? { w: t('dayroom.selOnLoan'), tone: 'danger' }
      : p.cond < 72 ? { w: t('selection.stTired'), tone: 'gold' }
      : null
  const shirt = (p: Player | null, i: number) => {
    const st = p ? why(p) : null
    return (
      <li key={i} className={`wk-xvr u-${unitOf(i + 1)}`}>
        <span className="wk-xvr-n k-n">{i + 1}</span>
        <span className="wk-man-n">
          <b className={p ? undefined : 'none'}>{p?.name ?? '-'}</b>
          <small>{st ? <W tone={st.tone}>{st.w}</W> : p ? posName(p.pos) : ''}</small>
        </span>
      </li>
    )
  }
  lead(
    <Section className="wk-hero wk-xv ln-group" title={t('matchday.yourXV')}
      more={{ label: t('preplan.change'), onClick: () => go('squad') }}>
      <div className="wk-xv-cols">
        <ul aria-label={t('preplan.s_forwards')}>{xv.slice(0, 8).map((p, i) => shirt(p, i))}</ul>
        <ul aria-label={t('preplan.s_backs')}>{xv.slice(8).map((p, i) => shirt(p, i + 8))}</ul>
      </div>
    </Section>,
  )
  // THE PROBLEM IN THE XV, named (v1.1.3). This is the row the Thursday stop
  // exists for: when a picked man cannot play, the day says who (the XV above
  // names them with the reason), so the stop is a decision and not a notice.
  // Mirrors the predicate in days.ts dayHasSomething - if one changes, change both.
  const tiredXv = xv.filter(p => p && p.cond < 72).length
  if (outXv.length || tiredXv >= 4) {
    rows.push(
      <Row key="sel" tone="danger" icon="warning" name={t('dayroom.selection')} onGo={() => go('squad')} door={t('dayroom.pickBtn')}
        sub={tiredXv >= 4 ? <W tone="gold">{tiredXv} {low(t('dayroom.fXvTired'))}</W> : undefined}
        value={outXv.length > 0 ? outXv.length : undefined} label={t('dayroom.fOut')} />,
    )
  }
  if (flat > 0) {
    note(t('dayroom.dressingBody', { n: flat }))
    rows.push(
      <Row key="room" icon="heart" name={t('dayroom.dressingRoom')} onGo={() => go('club', club.id)} door={t('dayroom.dressingRoomBtn')}
        value={flat} label={t('dayroom.fFlat')} />,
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
  const oppName = opp?.name ?? teamShort(game, oppId)
  // the fixture, as the mock-up sets it: their crest, who and where in bold,
  // when and in what under it, their form at the right; the door is the team
  // sheet and the game plan
  lead(
    <Section className="wk-hero ln-group" title={teamShort(game, fx.homeId) + ` ${t('common.v')} ` + teamShort(game, fx.awayId)}>
      <Row className="wk-fix wk-match" mark={<CrestT g={game} teamId={oppId} size={40} mr={0} />}
        onGo={() => go('tactics')} door={t('dayroom.teamSheet')}
        name={<span className="wk-cap">{t(home ? 'dayroom.homeTo' : 'dayroom.awayAt', { club: oppName })}</span>}
        sub={<Facts items={[
          // "Tomorrow" only when it is: a Sunday kick-off is named by its date (1.8.15)
          <W tone="gold">{fixtureDayOff(fx.id) === 1 && !fx.midweek ? fxDate(game.season, fx) : t('dayroom.tomorrow')}</W>,
          compLabel(game.comps[fx.compId]?.name) ?? t('dayroom.friendly'),
          fx.venue ? t('dayroom.venueLine', { name: fx.venue.name, city: fx.venue.city })
            : home ? `${club?.stadium}` : `${opp?.stadium ?? t('dayroom.away')}`,
        ]} />}
        value={last5.length > 0
          // the class stays W/L/D, it is what colours the letter, while the letter follows the language
          ? <span className="wk-form" title={t('dayroom.formLabel')}>{last5.map((r, i) => <i key={i} className={r}>{t(r === 'W' ? 'common.w' : r === 'L' ? 'common.l' : 'common.d')}</i>)}</span>
          : undefined}
        label={pos > 0 ? `${ord(pos)} · ${lg!.short}` : undefined} />
      {(final || run >= 8 || read || stakes) && (
        <div className="wk-more">
          {(final || run >= 8 || read) && (
            <span className="wk-sub">
              <Facts items={[
                final && <W tone="gold">{t('dayroom.fFinal')}</W>,
                run >= 8 && <W tone="gold">{t('dayroom.fUnbeaten', { n: run })}</W>,
                read && <>{t('analyst.theAnalyst')}: <b>{unitLabel(read.unit)}</b></>,
              ]} />
            </span>
          )}
          {stakes && <span className="wk-voice"><b>{t('dayroom.billing')}</b> {stakes}</span>}
        </div>
      )}
    </Section>,
  )
  return null
}

/** the rest of the round, for Friday */
function elsewhere(game: GameState) {
  const leagueId = game.clubs[game.userClubId]?.leagueId
  return leagueId
    ? game.fixtures.filter(f => f.compId === leagueId && f.week === game.week && !f.played
        && f.homeId !== game.userClubId && f.awayId !== game.userClubId).slice(0, 6)
    : []
}
