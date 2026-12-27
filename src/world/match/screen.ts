/**
 * THE 2.0 MATCH SCREEN (stage 6 of the build plan, 6 Dec 2026).
 *
 * A real match, played by the untouched engine, shown in the new world: a
 * ground built in code from the home club's data, thirty discs in real kit
 * colours, the glass scoreboard, commentary cards, control bar and the bottom
 * ad. One screen for two hosts:
 *
 *   the test page   world-test.html (src/world/test/main.ts), which builds a
 *                   seeded match of its own and plays it with the engine
 *                   directly (runner.ts createRunner)
 *   the game        the match a manager watches (ui/screens/matchday/Live3D),
 *                   played through the same store actions the 1.9.20 screen
 *                   uses, so results, saves and resume are exactly as before
 *
 * Everything the screen asks of the match goes through a Runner (stepping the
 * engine, the stops) and the touchline's actions (the calls, the talks, the
 * changes), so the two hosts differ only in what they hand it.
 *
 * The test page's own options are read from `params` (empty in the game):
 *
 *   ?look=sun|flood|wet|golden   ?lite=1   ?speed=2   ?hud=1
 *   ?minute=NN    start the story from that minute (the assistant plays up to it)
 *   ?boards=ai    the boards an AI club would carry
 *   ?cap= ?pitch= ?fill= ?fac= ?build= ?week= ?weather=   other grounds and days
 *
 * THE DAY FOLLOWS THE MATCH (2.0 timeline): the light, the rain, the snow,
 * the fog, the floodlights and the mud all follow the engine's own plan for
 * the afternoon (elements.ts), minute by minute. Choosing a preview day,
 * week or weather in the test page's settings sheet keeps one fixed look.
 */
import { possShare } from '../../game/match/stats'
import { buildClip, lateAndClose, momentAt, frameAt, clipLength, clipTimeline, attacksRight, secondHalfAt, type ClipSpec } from '../../ui/HighlightClip'
import { statColours, matchKits, testColours } from '../kit'
import { createWorldView, type PitchFrame } from '../view'
import { crowdDrain } from '../crowd'
import { backdropCss, type LightLook, type SkyNow } from '../light'
import { type DayPlan, type Sky } from '../../game/match/elements'
import type { Fixture, GameState, MatchEvent, Weather, FacilityId } from '../../game/model'
import { eventText } from '../../game/model/text'
import { floodsOf } from '../../game/match/elements'
import { worldDay, pitchState } from '../season'
import { tierOf, TIER_WORD, type PitchState, type GroundSpec } from '../ground'
import { sponsorsFor } from '../sponsors'
import { groundFor } from '../fromgame'
import { FAC_IDS } from '../facilities'
import { seedDeals } from '../../game/commercial'
import { markup } from './markup'
import { IcoPause, IcoPlay, IcoFastForward, IcoPeople } from '../../ui/icons'
import { Crest } from '../../ui/crest'
import { nationNameIn } from '../../game/nations'
import { t as tr, getLang } from '../../game/i18n'
import { Glyph } from '../../ui/glyphs'
import { goalFlight, goalFlightTime, POST_HALF } from '../../ui/highlight/goalkick'
import { bakeOf } from '../../ui/highlight/bake'
import { hiddenSlots, offShirts } from '../../ui/highlight/build'
import { flowHtml, FLOW_CSS } from './flow'
import { createWalkout, previewIntl, pointsOf, type Walkout } from './walkout'
import { NAT_KIT_FALLBACK, NAT_KIT_FALLBACK_OPP, natKit } from '../../data/natcolours'
import type { LiveCtx } from '../../game/matchEngine'
import { snapAt, toldCtx, type Runner } from './runner'
import { createTouchline, type Touchline, type TouchActions } from './touchline'
import { isHighlight } from '../../game/highlights'
import { R2 } from '../../game/release2'
import { defMomentAt, siegeMomentAt } from '../../game/defmoments'
import { defLineFor, siegeLineFor } from '../../ui/highlight/defline'
import { refFor } from '../../game/match/referee'
import { isStoppage } from '../../game/stoppage'
import { finalePace, FINALE_LINE, momentHold, skipStop, SKIP_CONFIRM_MS } from './finale'

const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

// the same five icons as the 1.9.20 match screen, drawn once as markup
const ico = (c: () => unknown, props?: object) => markup(c, props)
/** A COG THAT READS AS ONE (Craig, 15 Dec 22:35: "the in game is missing the settings
 *  option"): the app's settings glyph is a ring of short rays, which on the ground's
 *  puck reads as a sun, so the puck gets a toothed cog of its own (eight teeth) */
const COG = (() => {
  const pt = (r: number, a: number) => `${(12 + r * Math.cos(a)).toFixed(2)} ${(12 + r * Math.sin(a)).toFixed(2)}`
  let d = ''
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2, w = Math.PI / 8
    d += `${k ? 'L' : 'M'}${pt(7.2, a - w * 0.62)}L${pt(9.8, a - w * 0.36)}L${pt(9.8, a + w * 0.36)}L${pt(7.2, a + w * 0.62)}`
  }
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="${d}Z"/><circle cx="12" cy="12" r="3"/></svg>`
})()
const ICONS = { play: ico(IcoPlay), pause: ico(IcoPause), skip: ico(IcoFastForward), squad: ico(IcoPeople),
  chart: ico(Glyph as never, { name: 'chart' }), settings: COG,
  warning: ico(Glyph as never, { name: 'warning' }) }

export interface MatchScreenOpts {
  /** where the screen is built (its .match goes in here) */
  root: HTMLElement
  /** what carries the page-wide flags: wide (a phone on its side) and still (motion off).
   *  The test page's <html>; in the game, the shadow host the screen lives in */
  flags: HTMLElement
  g: GameState
  ctx: LiveCtx
  /** the engine, stepped as the story needs it (runner.ts) */
  runner: Runner
  /** the touchline's answers; the engine's own calls when absent (the test page) */
  actions?: TouchActions
  /** the fixture that gives the day and the ground */
  fx: Fixture
  /** the fixture being played (the test page's ?intl plays a Test on a club's day) */
  mfx: Fixture
  /** the test page's options (empty in the game) */
  params?: URLSearchParams
  lite: boolean
  motion: boolean
  /** how fast the story is told, 1 the test page's pace; read every frame */
  speed?: () => number
  /** the 23 of each side as they started, for the bench */
  startLineups: { home: (number | null)[]; away: (number | null)[] }
  /** the line the ad row carries; null for no ad row at all */
  ad?: string | null
  /** the test page's extras: the speed check, the day picker and window.__world for probes */
  testPage?: boolean
  /** the settings and match-menu pucks (the game opens its own sheets) */
  onSettings?: () => void
  onMenu?: () => void
  /** the side has gone down the tunnel at full time (the test page goes round again) */
  onFullTime?: () => void
  /** the story has reached line i */
  onPassed?: (i: number) => void
  /** the weather as the afternoon started, before the engine moved the sky on */
  startWeather?: Weather
  /** the line the story starts from (a match already under way): no walk-out */
  from?: number
  /** window.__match3d for the game's probes: what the match waits on, and a jump to it */
  probe?: boolean
  /** MATCH SETTINGS (1.9.20 parity), read as the story is told: which moments bring
   *  the pitch up ('key' tries and the almosts, 'extended' kicks and breaks too; the
   *  test page shows every one), and whether the story stops on every line or only
   *  on the moments that matter (store matchMode, highlights.ts isHighlight) */
  level?: () => 'key' | 'extended'
  keyMoments?: () => boolean
  /** what the dressing room heard before kick-off (store liveMatch.preTalkMsg), shown
   *  with the room's reactions for the opening minutes */
  preTalkMsg?: string | null
  /** THE HOST DRAWS THE COMMENTARY (2.0.0 commentary1921, Craig 15 Dec): the band
   *  keeps its place in the layout (and the camera still frames the pitch above it),
   *  but the screen's own one-line card is told to a detached element, so the host's
   *  1.9.21 feed can live in the band. The probes' line notes are kept. */
  ownFeed?: boolean
  /** replacements asked for in play wait for the next stoppage (release2 subsAtStoppage) */
  subsAtStoppage?: boolean
}

export interface MatchScreen {
  /** hold or release play (a sheet of the host's is open) */
  pause: (p: boolean) => void
  paused: () => boolean
  /** the match as far as the story has told it (runner.ts toldCtx) */
  told: () => LiveCtx | null
  /** stop every loop and listener and let the world go */
  dispose: () => void
}

export function mountMatchScreen(o: MatchScreenOpts): MatchScreen {
const q = o.params ?? new URLSearchParams()
const { g, ctx, runner, fx, mfx } = o
const LITE = o.lite
const MOTION = o.motion
o.flags.classList.toggle('still', !MOTION)
const speedOf = o.speed ?? (() => Number(q.get('speed') ?? 1) || 1)
/** everything to undo on dispose: listeners, observers, timers */
const undo: (() => void)[] = []
let alive = true
const on = (target: EventTarget, type: string, fn: EventListener) => { target.addEventListener(type, fn); undo.push(() => target.removeEventListener(type, fn)) }
const later = (fn: () => void, ms: number) => { const id = window.setTimeout(() => { if (alive) fn() }, ms); undo.push(() => window.clearTimeout(id)) }
// A TEST: the two sides are nations, not clubs (a fixture between two sides
// that are not clubs, as the game's own Tests and the test page's ?intl are)
const INTL_CODES: [string, string] | null = !g.clubs[mfx.homeId] && !g.clubs[mfx.awayId] ? [mfx.homeId, mfx.awayId] : null
const INTL_PREVIEW = !!INTL_CODES
let LOOK = (q.get('look') ?? '') as LightLook
const TKL = runner.tkl
/** tackles each side had made by the time the story reaches event i */
const tickTo = (i: number) => snapAt(TKL, i)
const tacklesTo = (i: number) => { const t = tickTo(i); return [t.h, t.a] as const }
/** the stats sheet as it stood by the time the story reaches event i, never ahead of it */
const sheetTo = (i: number) => tickTo(i).st
/** each side's share of the ball by the time the story reaches event i (50/50 before a tick is played) */
// on the same curve as the stats panel (match/stats.ts possShare)
const possessionTo = (i: number) => { const t = tickTo(i), tot = t.ph + t.pa; if (!tot) return [50, 50] as const; const h = Math.round(possShare({ home: { poss: t.ph }, away: { poss: t.pa } } as never, { poss: t.ph }) * 100); return [h, 100 - h] as const }
const events: MatchEvent[] = ctx.events
const homeClub = g.clubs[fx.homeId], awayClub = g.clubs[fx.awayId]
/** the club whose ground it is (a Test's day on the test page is still a club's ground for its size) */
const capOf = homeClub?.capacity ?? 62_000
// THE DAY: the engine's own weather for this fixture and where it falls in the
// ground's year; ?week= and ?weather= try another day of the same match
const live = ctx as unknown as { weather: Weather; hot?: boolean }
// how the afternoon starts, before the match moves the sky on
const startWeather = o.startWeather ?? live.weather
const day = worldDay(g, { ...fx, week: Number(q.get('week')) || fx.week }, (q.get('weather') as Weather) || startWeather, live.hot)
// THE TIMELINE drives the world unless a preview asks for one fixed day
const plan = (ctx as unknown as { sky?: DayPlan }).sky
const TIMELINE = !!plan && !q.get('look') && !q.get('weather') && !q.get('week')
// on the timeline the season gives the look underneath (summer, autumn,
// winter dusk, snow) and the sky lays the rain and the light over it
if (!LOOK) LOOK = TIMELINE ? worldDay(g, fx, startWeather === 'Snow' ? 'Snow' : 'Dry', live.hot).look : day.look
// THE GROUND AND THE PITCH: the club's own, or ?cap= and ?pitch= to try others
const CAP = Number(q.get('cap')) || capOf
const PITCHES: Record<string, PitchState> = {
  pristine: { quality: 5, surface: 'hybrid', wear: 0.05, mud: 0 },
  good: { quality: 3, surface: 'grass', wear: 0.3, mud: 0 },
  worn: { quality: 1, surface: 'grass', wear: 0.85, mud: 0 },
  muddy: { quality: 1, surface: 'grass', wear: 0.9, mud: 0.9 },
  artificial: { quality: 4, surface: 'artificial', wear: 0, mud: 0 },
}
const PITCH_PREVIEW = PITCHES[q.get('pitch') ?? '']
// a Test: a national stadium's pitch, not the club's, and the day is the two
// nations', not the club's: no club crests, no club partners on the boards and
// not the club's ground name on the status line (review M-15)
const pitchDay = pitchState(g, { ...fx, week: Number(q.get('week')) || fx.week }, (q.get('weather') as Weather) || startWeather,
  { international: INTL_PREVIEW })
// on the timeline the mud is its own layer that follows the rain, so the pitch starts clean of it
const pitch = PITCH_PREVIEW ?? (TIMELINE ? { ...pitchDay, mud: 0 } : pitchDay)
// a Test is played in the two nations' kits, so the bars and the commentary are theirs too
const kits = INTL_CODES
  ? matchKits(natKit(INTL_CODES[0]) ?? NAT_KIT_FALLBACK, natKit(INTL_CODES[1]) ?? NAT_KIT_FALLBACK_OPP)
  : matchKits(g.clubs[mfx.homeId].colors, g.clubs[mfx.awayId].colors)
/** a Test's two colours a side (kit.ts testColours): the shirt as the fill, and an edge
 *  in its second colour where the shirt is too dark for the glass; null for a club match */
const TC = INTL_CODES ? testColours(kits) : null
/** each side's readable colour: the club rule (statColours), or a nation's edge */
const SC = TC ? { home: TC.home.edge, away: TC.away.edge } : statColours(kits)
/** a side's name on the page: the club's short name, or the nation's */
const sideName = (id: string) => g.clubs[id] ? (g.clubs[id].short ?? g.clubs[id].name) : nationNameIn(getLang(), id)
// THE BOARDS: the manager's own deals when the home side is his club (newGame seeds them;
// an older state without them gets the game's own inheritance), or an AI club's partners
if (!g.deals) seedDeals(g)
const SPONSORS = INTL_CODES
  // a Test: the national stadium's own partners (the same names for that host every season)
  ? sponsorsFor(g, `nation:${INTL_CODES[0]}`)
  : q.get('boards') === 'ai'
    ? sponsorsFor(g, Object.keys(g.clubs).find(id => id !== g.userClubId && id !== fx.awayId) ?? fx.awayId)
    : sponsorsFor(g, fx.homeId)

const shirtOf = (pid?: number) => {
  if (pid == null) return undefined
  for (const sd of [ctx.home, ctx.away]) { const i = sd.lineup.indexOf(pid); if (i >= 0 && i < 15) return i + 1 }
  return undefined
}
const labels = { try: tr('hl.try'), review: tr('hl.review'), notry: tr('hl.notry'), good: tr('hl.good'), wide: tr('hl.wide'),
  turnover: tr('hl.turnover'), saved: tr('hl.saved'), heldup: tr('hl.heldup'),
  intercept: tr('hl.intercept'), knockon: tr('hl.knockon'), defLine: defLineFor(tr, id => sideName(id)),
  touch: tr('hl.touch'), jackal: tr('hl.jackal'), siegePen: tr('hl.siegePen'), siegeLine: siegeLineFor(tr, id => sideName(id)) }
const clips: { at: number; spec: ClipSpec; len: number }[] = []
/** the line of the final whistle: anything after it (a knockout's extra time and
 *  kicks, store/live.ts settleKnockout) is told as commentary, never drawn */
const ftLine = () => { const i = events.findIndex(e => e.type === 'FT'); return i < 0 ? events.length : i }
/** the moments are drawn as the engine plays them: up to two lines short of the
 *  last (a moment reads the two lines after it), or all of them once the match
 *  is waiting on the manager or over */
let builtTo = 0
/** the highlight level in Match settings (the test page shows every moment) */
const levelNow = () => o.level?.() ?? 'extended'
function buildClips() {
  const end = Math.min(ftLine(), runner.stop() ? events.length : events.length - 2)
  for (; builtTo < end; builtTo++) {
  const i = builtTo
  const kind = momentAt(events, i, mfx.homeId, levelNow())
  if (!kind) continue
  const spec = buildClip(events, i, kind, mfx.homeId, shirtOf,
    { home: [kits.home.fill, kits.home.ring], away: [kits.away.fill, kits.away.ring] }, labels,
    pid => (pid != null ? g.players[pid]?.name : undefined),
    (home, shirt) => { const id = (home ? ctx.home : ctx.away).lineup[shirt - 1]; return id != null ? g.players[id]?.a.pac : undefined })
  // fourteen on the pitch while a man is in the bin (1.9.21, highlight/build.ts):
  // the men off at this line, each side, read off the lines as the scoreboard reads them
  const attTeam = spec.attackHome ? mfx.homeId : mfx.awayId
  spec.attOff = offShirts(events, i, attTeam, shirtOf)
  spec.defOff = offShirts(events, i, attTeam === mfx.homeId ? mfx.awayId : mfx.homeId, shirtOf)
  clips.push({ at: i, spec, len: clipLength(spec) })
  }
  readMoments()
}
/** play on until the story has n lines to tell (or the match stops), and draw its moments */
const playOn = (n: number) => { runner.fill(n); buildClips() }
/** the assistant plays the rest (a probe that seeks, ?auto=1): every moment is then known */
const whole = () => { if (runner.stop() !== 'FT') runner.finish(); buildClips() }
// ?minute=NN: the assistant has the match up to that minute
if (q.has('minute') && Number.isFinite(Number(q.get('minute')))) runner.finish(Number(q.get('minute')))

// ---- WHAT EACH MOMENT MEANS, read off the engine's own lines ----
/** the side that did not have the ball in a clip: the one that stopped it */
const sideIdOf = (home: boolean) => home ? mfx.homeId : mfx.awayId
/** A TRY STOPPED (owner, 6 Dec 2026: "highlight a last-man tackle or
 *  try-saving tackle"). Only what the engine says happened: held up over the
 *  line (its heldUp lines name the man underneath it; the maul's names the
 *  side), the clip builder's attack in the 22 that ended in the full-back's
 *  try-saving tackle (named when the defence's next line names the tackler),
 *  the ball won back on the line, or a try ruled out upstairs. `line` is the
 *  commentary line that says so, shown with the moment as a key line. */
interface Stop { word: string; name: string; home: boolean; line: number; kind: 'heldup' | 'notry' | 'tackle' | 'turnover' | 'intercept' | 'knockon' | 'touch' | 'jackal'
  /** the defence's moment in its own words (release2 defHighlights): the notice's line, and the commentary's */
  say?: string }
const STOP_TACKLE = /^comm\.(defHit\d|defSet\d+)$/
const STOP_TURN = /^comm\.(flav3|flav16|pbpRuck\d+|interceptCaught\d|howler[35])$/
/** an attack line that itself says the carrier was stopped at the line */
const STOPPED_SHORT = /^comm\.(pbpRed(2|4|6|8|10)|interceptCaught\d)$/
function stopOf(c: { at: number; spec: ClipSpec }): Stop | null {
  const e = events[c.at], defHome = !c.spec.attackHome, defId = sideIdOf(defHome)
  /** the defence's own line just after the attack, when it says how it was stopped */
  const told = (re: RegExp, anySide = false) => {
    for (let k = c.at + 1; k <= Math.min(events.length - 1, c.at + 3); k++) {
      const x = events[k]
      if (['TRY', 'PEN', 'CON', 'DG', 'HT', 'FT', 'BRK'].includes(x.type)) break
      if ((anySide || x.teamId === defId) && re.test(x.k ?? '')) return { name: x.teamId === defId ? x.playerName : undefined, line: k }
    }
    return null
  }
  // THE GOAL-LINE SIEGE (2.0.0, release2 goalSiege): how the defence ended it,
  // and its own line with the count of phases for the notice and the feed. A
  // penalty to the attack is not a stop: the kick or the corner follows.
  const sm = R2.goalSiege && c.spec.kind === 'attack' ? siegeMomentAt(events, c.at, mfx.homeId) : null
  if (sm) {
    if (sm.out === 'pen' || sm.out === 'try') return null
    const name = sm.out === 'knock' ? sm.player ?? sideName(sm.atkId) : sm.player ?? sideName(defId)
    const kind: Stop['kind'] = sm.out === 'heldup' ? 'heldup' : sm.out === 'knock' ? 'knockon' : sm.out === 'touch' ? 'touch' : sm.out === 'jackal' ? 'jackal' : 'turnover'
    const word = tr(kind === 'heldup' ? 'world.stopHeldUp' : kind === 'knockon' ? 'world.stopKnockOn' : kind === 'touch' ? 'world.stopTouch'
      : kind === 'jackal' ? 'world.stopJackal' : 'world.stopTurnover')
    return { word, name, home: defHome, line: c.at, kind, say: labels.siegeLine(sm) }
  }
  // THE DEFENCE'S MOMENTS (2.0.0, game/defmoments.ts): what the engine's line
  // says the defence did, with a line of its own for the notice and the feed
  const dm = R2.defHighlights && (c.spec.kind === 'attack' || c.spec.kind === 'heldup') ? defMomentAt(events, c.at, mfx.homeId) : null
  if (dm) {
    const say = labels.defLine(dm, c.at)
    // (a knock-on is the attack's: the man who dropped it, or his side)
    const name = dm.kind === 'knockon' ? dm.player ?? sideName(dm.atkId) : dm.player ?? sideName(defId)
    const kind: Stop['kind'] = dm.kind === 'trysaver' ? 'tackle' : dm.kind
    const word = tr(dm.kind === 'trysaver' ? 'world.stopTackle' : dm.kind === 'turnover' ? 'world.stopTurnover' : dm.kind === 'heldup' ? 'world.stopHeldUp'
      : dm.kind === 'intercept' ? 'world.stopIntercept' : 'world.stopKnockOn')
    return { word, name, home: defHome, line: c.at, kind, say }
  }
  if (c.spec.kind === 'heldup') return { word: tr('world.stopHeldUp'), name: e.playerName ?? sideName(defId), home: defHome, line: c.at, kind: 'heldup' }
  if (c.spec.kind === 'notry') return { word: tr('world.stopNoTry'), name: sideName(defId), home: defHome, line: c.at, kind: 'notry' }
  // an attack in the 22 that did not score is only called a stop when the
  // engine's lines say the defence stopped it: never on a penalty or a free kick
  if (c.spec.kind === 'attack' && (c.spec.ending === 'saved' || STOPPED_SHORT.test(e.k ?? ''))) {
    const who = told(STOP_TACKLE)
    if (!who && !STOPPED_SHORT.test(e.k ?? '')) return null
    return { word: tr('world.stopTackle'), name: who?.name ?? sideName(defId), home: defHome, line: who?.line ?? c.at, kind: 'tackle' }
  }
  if (c.spec.kind === 'attack' && c.spec.ending === 'turnover') {
    const who = told(STOP_TURN, true)
    if (!who) return null
    return { word: tr('world.stopTurnover'), name: who.name ?? sideName(defId), home: defHome, line: who.line, kind: 'turnover' }
  }
  return null
}
/** the score after line i */
function scoreTo(i: number): [number, number] {
  // after the final whistle of a knockout tie level at 80 minutes, extra time and the
  // kicks are lines the store wrote with the running score on them (settleKnockout)
  const ft = ftLine()
  if (i > ft) for (let k = Math.min(i, events.length - 1); k > ft; k--) if (typeof events[k].homeScore === 'number') return [events[k].homeScore, events[k].awayScore]
  let h = 0, a = 0
  for (let k = 0; k <= i && k <= ft && k < events.length; k++) {
    const e = events[k], p = pointsOf(e)
    if (e.teamId === mfx.homeId) h += p; else a += p
  }
  return [h, a]
}
/** CLOSE AND LATE (owner, 6 Dec 2026: a game within one score "was missing that
 *  tension"): the last ten minutes with seven points or fewer in it, the same
 *  test the clip builder uses to bring late kicks and attacks into Key Moments */
const tenseAt = (i: number) => {
  const e = events[i]
  if (!e || e.min < 70 || e.type === 'FT') return false
  const [h, a] = scoreTo(i)
  return Math.abs(h - a) <= 7
}
/** who leads after line i: 1 home, -1 away, 0 level */
const leadAt = (i: number) => Math.sign(scoreTo(i)[0] - scoreTo(i)[1])
/** a late score that changes who leads, or levels it (the hour on): the side now ahead, or 0 */
const leadChange = (i: number): number | null => {
  const e = events[i]
  if (!e || e.min < 60 || !pointsOf(e) || i === 0) return null
  const before = leadAt(i - 1), now = leadAt(i)
  return before !== now ? now : null
}
/** A TIGHT CALL: the TMO's look, a ruling of held up or no try, and a late
 *  penalty at goal from inside the 22 in a close game, when the engine has one */
const tightOf = (c: { at: number; spec: ClipSpec }) => {
  if (c.spec.reviewLine != null || c.spec.kind === 'heldup' || c.spec.kind === 'notry') return true
  const e = events[c.at]
  const pen = e.type === 'PEN' || /^comm\.(penWide|penWideNamed|penPost\d|penPostIn)$/.test(e.k ?? '')
  const line = attacksRight(c.spec) ? 100 : 0
  return c.spec.kind === 'kick' && pen && Math.abs(c.spec.finish.x - line) <= 22 && lateAndClose(events, c.at)
}
/** WHAT EACH MOMENT MEANS, AS THE MATCH GROWS (2.0 parity): the moments are drawn
 *  while the engine plays (buildClips), so their stops and tight calls are read as
 *  each one is drawn. A stop reads up to three lines after its moment; until those
 *  are played (or the match is over) it is read again on the next draw. */
const stops: (Stop | null)[] = [], tights: boolean[] = []
/** the lines that tell a try being stopped, called like a score (item 4, 6 Dec) */
const STOP_LINES = new Set<number>()
let readTo = 0
function readMoments() {
  const over = runner.stop() === 'FT'
  for (let j = readTo; j < clips.length; j++) {
    const c = clips[j]
    stops[j] = stopOf(c)
    tights[j] = tightOf(c)
    // settled once the lines a stop can read are all played
    if (j === readTo && (over || events.length > c.at + 3)) readTo = j + 1
  }
  STOP_LINES.clear()
  for (const x of stops) if (x) STOP_LINES.add(x.line)
}
// the opening lines only: the engine stays a few lines ahead of the story, as
// 1.9.20's stays one tick ahead of its ticker, so a change at kick-off counts from kick-off
playOn(4)

// ---- the screen ----
const root = o.root
root.innerHTML = `
<div class="match">
  <div class="sky"></div>
  <div class="world"></div>
  <div class="focus"></div>
  <div class="vignette"></div>
  <div class="shafts"></div>
  <div class="sun"></div>
  <canvas class="rain"></canvas><div class="mist"></div>
  <div class="snowfall"></div>
  <div class="grain"></div>
  <div class="scorebug glass">
    <div class="sb-row">
      <div class="sb-team home"><i class="sb-dot"></i><span></span></div>
      <div class="sb-score"><b class="h">0</b><i class="d"> – </i><b class="a">0</b></div>
      <div class="sb-team away"><span></span><i class="sb-dot"></i></div>
    </div>
    <div class="sb-mid" data-sb-cards><div class="sb-cards h"></div><div class="sb-clock"><b>0'</b><em class="sb-half"></em><span class="sb-close"></span></div><div class="sb-cards a"></div></div>
    <div class="sb-poss"><span class="sb-pen hp" title="${tr('matchday.pensTitle')}"><i aria-hidden="true">${ICONS.warning}</i><b>0</b></span><span class="h"></span><span class="sb-bar" title="${tr('matchday.momoTitleMatch')}"><i><b></b></i><u class="sb-needle" aria-hidden="true"></u><s class="sb-terr" aria-hidden="true"></s></span><span class="a"></span><span class="sb-pen ap" title="${tr('matchday.pensTitle')}"><b>0</b><i aria-hidden="true">${ICONS.warning}</i></span></div>
    <div class="sb-label">${tr('matchday.penPossMomoLabel')}</div>
  </div>
  <div class="flowbar" aria-hidden="true"></div>
  <div class="tmo" aria-live="polite"></div>
  <div class="spacer"></div>
  <div class="side">
  <div class="story glass" aria-live="polite">
    <div class="st-head"><span class="h"></span><b>${tr('world.matchStats')}</b><span class="a"></span></div>
    <div class="st-react" data-talk-reactions hidden></div>
    <div class="st-rows"></div>
    <div class="st-sub">${tr('world.commentary')}</div>
    <div class="st-feed"></div>
  </div>
  <div class="feed"></div>
  <div class="controls">
    <div class="status"><span class="subs"></span><span class="kick"></span></div>
    <div class="dock">
      <button class="puck" data-act="squad" aria-label="${tr('matchday.squadTitle')}">${ICONS.squad}<i class="badge"></i></button>
      <button class="puck" data-act="menu" aria-label="${tr('mpanel.open')}">${ICONS.chart}</button>
      <button class="puck play" data-act="pause" aria-label="${tr('matchday.pause')}">${ICONS.pause}</button>
      <button class="puck" data-act="speed" aria-label="${tr('matchday.skip')}">${ICONS.skip}</button>
      <button class="puck" data-act="settings" aria-label="${tr('matchday.settingsTitle')}">${ICONS.settings}</button>
    </div>
  </div>
  </div>
  <div class="tag glass"></div>
  ${o.ad === null ? '' : `<div class="ad">${o.ad ?? ''}</div>`}
  <div class="moment"></div>
  ${q.get('hud') ? '<div class="hud"></div>' : ''}
</div>`
const $ = <T extends HTMLElement>(s: string) => root.querySelector(s) as T
$('.sky').style.background = backdropCss(LOOK)
$('.match').classList.add(`look-${LOOK}`)
// a chosen Rain preview always rains; on the match's own day only a raining sky does
if (!day.rain && !q.get('look')) $('.match').classList.add('no-rain')
if (day.wind) $('.match').classList.add('windy')
if (TIMELINE) $('.match').classList.add('timeline')
if (LITE) $('.match').classList.add('lite')
if (o.ad === null) $('.match').classList.add('no-ad')
const [hName, aName] = [$('.sb-team.home span'), $('.sb-team.away span')]
root.insertAdjacentHTML('beforeend', `<style>${FLOW_CSS}</style>`)
const FLOW_WORDS = { try: tr('world.bandTry'), pen: tr('world.kickPen'), drop: tr('world.kickDrop'), yc: tr('world.cardYellow'), rc: tr('world.cardRed'), label: tr('world.flowLabel') }
/** the last line the flow strip has drawn (flow.ts: marks after it pop in) */
let flowAt = -1
hName.textContent = sideName(mfx.homeId); aName.textContent = sideName(mfx.awayId)
{
  // the replacements left and the badge are the touchline's (touchline.ts status)
  // owner, 5 Dec: "too much text down the bottom right for the plan": the ground's
  // name instead; the plan is one tap away in Tactics
  $('.status .kick').textContent = INTL_CODES ? tr('world.testAt', { nation: nationNameIn(getLang(), INTL_CODES[0]) }) : (fx.venue?.name ?? homeClub?.stadium ?? '')
  $('.st-head .h').textContent = sideName(mfx.homeId)
  $('.st-head .a').textContent = sideName(mfx.awayId)
}
const [hDot, aDot] = [$('.sb-team.home .sb-dot'), $('.sb-team.away .sb-dot')]
hDot.style.background = kits.home.fill; hDot.style.borderColor = kits.home.ring
aDot.style.background = kits.away.fill; aDot.style.borderColor = kits.away.ring
// THE CRESTS ON THE PAGE (owner, 5 Dec): the game's own club badges, in the scoreboard
const crestOf = (club: typeof homeClub | undefined, size: number) => club && !INTL_CODES ? ico(Crest as never, { club, size, mr: 0 }) : ''
for (const [dot, club] of [[hDot, homeClub], [aDot, awayClub]] as const) {
  const svg = crestOf(club, 30)
  if (svg) { const w = document.createElement('i'); w.className = 'sb-crest'; w.innerHTML = svg; dot.replaceWith(w) }
}

// the possession bar, in the two sides' own colours; story() fills it as the match is told,
// from the engine's own running sums, so it reads 50/50 at kick-off and the full-time
// figure (1.9.20 matchStats) at the end, not the final figure from the start (review M-15)
const showPossession = (upTo: number) => {
  const [hp, ap] = possessionTo(upTo)
  $('.sb-poss .h').textContent = `${hp}%`; $('.sb-poss .a').textContent = `${ap}%`
  $('.sb-bar b').style.width = `${hp}%`
  showDiscipline(upTo)
}
/** THE REFEREE'S PATIENCE AND THE MOMENTUM (1.9.20 parity, the classic screen's last10
 *  row): the penalties each side has conceded in a row either side of the bar, quiet
 *  until gold one short of the referee's limit and red at it, and the momentum needle
 *  over the bar. Both as they stood when the story reached line i (runner.ts Snap). */
const binAt = refFor(mfx.id).patience
function showDiscipline(upTo: number) {
  const s = tickTo(upTo)
  for (const [el, n] of [[$('.sb-pen.hp'), s.ch ?? 0], [$('.sb-pen.ap'), s.ca ?? 0]] as const) {
    el.querySelector('b')!.textContent = String(n)
    el.classList.toggle('warn', n === binAt - 1)
    el.classList.toggle('limit', n >= binAt)
  }
  // THE NEEDLE IS MOMENTUM, READ OFF THE LINES TOLD (1.9.21, feedback of 4 Dec
  // 2026): each line carries the needle where it moved (MatchEvent.mo), so it
  // follows the commentary and never runs ahead; a try, a turnover, an
  // interception or a line break puts it over at once (moSnap). A match begun
  // by an older build has no mo on its lines: the tick's own figure, as before.
  let moAt = Math.min(upTo, events.length - 1)
  while (moAt >= 0 && events[moAt].mo == null) moAt--
  const mo = moAt >= 0 ? events[moAt].mo! : (s.mo ?? 0)
  const needle = $('.sb-needle')
  needle.classList.toggle('snap', moAt >= 0 && !!events[moAt].moSnap && moAt >= upTo - 1)
  needle.style.left = `${(50 + mo * 44).toFixed(1)}%`
  // and a small white mark under the bar for where play is (the line's fld,
  // the home try line at the left), so nobody reads the needle as distance
  const fld = upTo >= 0 && upTo < ftLine() ? events[upTo]?.fld : undefined
  const terr = $('.sb-terr')
  terr.hidden = fld == null
  if (fld != null) terr.style.left = `${Math.max(2, Math.min(98, fld))}%`
}
/** CARDS ON THE SCOREBOARD (1.9.20 parity, 1.9.17's sb-cards): one tiny card for
 *  each man in the bin now or sent off. No name and no clock (owner, 2.0.3: the
 *  words squeezed the team names to "B..."; "yellow cards should just be a tiny
 *  yellow card"). Who and how long are in the commentary and the squad sheet. */
function showCards(upTo: number) {
  const min = events[upTo]?.min ?? 0
  const over = upTo >= ftLine()
  const cards = (teamId: string) => {
    const out: { id: number; red: boolean }[] = []
    for (let k = 0; k <= upTo && k < events.length; k++) {
      const e = events[k]
      if (e.teamId !== teamId || e.playerId == null || (e.type !== 'YC' && e.type !== 'RC')) continue
      const i = out.findIndex(c => c.id === e.playerId)
      if (i >= 0) out.splice(i, 1)
      if (e.type === 'RC') out.push({ id: e.playerId, red: true })
      else if (!over && e.min + 10 > min) out.push({ id: e.playerId, red: false })
    }
    return out.map(c => {
      const what = tr(c.red ? 'matchday.sentOff' : 'matchday.inTheBin')
      return `<span class="sb-card ${c.red ? 'rc' : 'yc'}" title="${what}"><i role="img" aria-label="${what}"></i></span>`
    }).join('')
  }
  const h = cards(mfx.homeId), a = cards(mfx.awayId)
  // in the team's own row, so a card never makes the scorebug taller
  // (the camera's band is measured from it)
  const box = $('.sb-mid')
  if (box.dataset.k === h + '|' + a) return
  box.dataset.k = h + '|' + a
  $('.sb-cards.h').innerHTML = h
  $('.sb-cards.a').innerHTML = a
  // the names are fitted to what the cards leave them
  namesAt = -1
  fitNames()
}
$('.sb-bar b').style.background = TC ? TC.home.fill : SC.home
$('.sb-bar i').style.background = TC ? TC.away.fill : SC.away
// a nation's shirt too dark for the glass is ringed in its second colour, as its dot is
if (TC) {
  if (TC.home.edge !== TC.home.fill) $('.sb-bar b').style.boxShadow = `inset 0 0 0 1px ${TC.home.edge}`
  if (TC.away.edge !== TC.away.fill) $('.sb-bar i').style.boxShadow = `inset 0 0 0 1px ${TC.away.edge}`
}
// THE GROUND FROM THE GAME (fromgame.ts), the same function the Infrastructure screen uses;
// ?cap= tries another size, ?fac=0..5 sets every facility, ?build=gym puts the builders on one
// ?intl=: a Test, so the ground is the host's national stadium with the two
// nations' supporters in it, as a real Test's is (fromgame.ts)
const GROUND = groundFor(g, fx.homeId, {
  fixture: fx, pitch, international: INTL_PREVIEW,
  nations: INTL_CODES ? { home: INTL_CODES[0], away: INTL_CODES[1] } : undefined,
  // the real attendance where the engine has one, against the ground's capacity
  fill: Math.min(1, Math.max(0.25, (fx.att ?? capOf * 0.7) / Math.max(1, capOf))),
})
if (q.get('cap')) GROUND.capacity = CAP
// ?fill=0.3 tries a thinner crowd (the seats show through it)
if (q.get('fill')) GROUND.fill = Math.max(0, Math.min(1, Number(q.get('fill'))))
GROUND.sponsors = SPONSORS
if (q.get('fac') && GROUND.facilities) for (const id of FAC_IDS) GROUND.facilities[id] = Math.max(0, Math.min(5, Number(q.get('fac')) || 0))
if (q.get('build')) GROUND.building = q.get('build') as FacilityId
// ?style=brick|timber|concrete: the ground in the club's style (style.ts)
if (q.get('style') && !INTL_PREVIEW && GROUND.facilities) GROUND.style = q.get('style') as GroundSpec['style']
const view = createWorldView(GROUND, kits, { lite: LITE, motion: MOTION })
undo.push(() => view.dispose())
view.setLook(LOOK)
view.setWind(day.wind ? 3 : 1)

// ---- THE DAY AS THE MATCH IS PLAYED (2.0 timeline) ----
// The engine's plan has one sky per four-minute tick; the world eases from
// one to the next, so dusk comes on slowly and the rain sets in rather than
// switching on. The mud is the engine's own, tick by tick (sky.ts keeps it).
const mudAt: number[] = (ctx as unknown as { mudAt?: number[] }).mudAt ?? []
// tick t is stamped minutes 4t+1 .. 4t+4 by the engine (tick.ts)
const tickOf = (min: number) => Math.max(0, Math.min(19, Math.floor((min - 1) / 4)))
/** THE SKY AS THE PICTURE SHOWS IT, SOFTENED (owner, 6 Dec: lighting "not random, and
 *  not changing randomly between moments of the same match"). The engine's plan can
 *  throw a four-minute squall out of a dry sky, and the light used to follow it: the
 *  shadows went, the sky greyed and the floodlights flickered up for one moment and
 *  back for the next. The picture takes each tick's rain and daylight as a weighted
 *  average with its neighbours, so a squall is a passing greyness and the day only
 *  darkens the way it really does. The engine's own sky is untouched. */
const SOFT = (() => {
  const tk = plan?.ticks ?? []
  const soft = (k: 'rain' | 'day') => tk.map((_, t) => {
    let sum = 0, w = 0
    for (let j = -2; j <= 2; j++) { const x = tk[t + j]; if (!x) continue; const wt = [0.12, 0.22, 0.32, 0.22, 0.12][j + 2]; sum += x[k] * wt; w += wt }
    return w ? sum / w : 0
  })
  return { rain: soft('rain'), day: soft('day') }
})()
/** the sky at a playing minute, eased between the two ticks either side of it */
function skyAtMinute(min: number): { now: SkyNow; mud: number; sky: Sky; tick: number } {
  const p = plan!
  const t0 = tickOf(min), t1 = Math.min(19, t0 + 1), f = Math.max(0, Math.min(1, (min - 1) / 4 - t0))
  const a = p.ticks[t0], b = p.ticks[t1]
  const mix = (x: number, y: number) => x + (y - x) * f
  const rain = mix(SOFT.rain[t0], SOFT.rain[t1])
  return {
    now: {
      dayLight: mix(SOFT.day[t0], SOFT.day[t1]),
      rain: a.snow ? rain * 0.45 : rain,
      snow: a.snow ? rain : 0,
      fog: mix(a.fog, b.fog),
      floods: q.get('cap') ? floodsOf(CAP) : p.floods,   // a previewed ground brings its own lights
      sunLow: mix(a.sunLow, b.sunLow),
    },
    mud: mix(mudAt[t0] ?? 0, mudAt[t1] ?? mudAt[t0] ?? 0),
    sky: a, tick: t0,
  }
}
let rainNow = 0   // how hard it is raining now, for the falling rain (painted below)
/** how warm and low the sun is now (driveSky), for its glare */
let sunWarm = { warm: 0, low: 0, rain: 0, fog: 0 }
let sunKey = ''
/** THE GLARE WHERE THE SUN REALLY IS (owner, 6 Dec: lighting "must feel authentic, not
 *  random"): the haze and the sun's glow used to sit in the top left whatever the time
 *  and wherever the sun was. Now both come from the sun's own place on the picture
 *  (view.ts sunOnScreen, from light.ts sunAt for the ground, the date and the clock):
 *  over the end of the ground it is setting behind, off the top of the frame when it
 *  is high, and none at all when it is behind the seat or down. */
function placeSun() {
  const p = view.sunOnScreen()
  const up = Math.max(0, Math.min(1, (p.alt * 180 / Math.PI + 1) / 4))
  const glare = p.front ? up : 0
  // from a seat looking down on the pitch the horizon is above the frame, so the sun is
  // always off the top: its glow comes in over the top edge, on the sun's own bearing
  const x = Math.max(-15, Math.min(115, p.x * 100)), y = -9
  const w = sunWarm
  const shafts = w.warm * (0.7 + 0.3 * w.low) * glare
  const sunO = Math.max(0, Math.min(1, w.warm * (0.55 + 0.45 * w.low) * (1 - w.rain * 1.2) * (1 - w.fog))) * glare * 0.8
  const key = `${x.toFixed(1)}|${y.toFixed(1)}|${shafts.toFixed(3)}|${sunO.toFixed(3)}`
  if (key === sunKey) return
  sunKey = key
  const m = $('.match')
  m.style.setProperty('--sx', `${x.toFixed(1)}%`); m.style.setProperty('--sy', `${y.toFixed(1)}%`)
  $('.shafts').style.opacity = shafts.toFixed(3)
  $('.sun').style.opacity = sunO.toFixed(3)
}
let skyCur: SkyNow | null = null, skyMud = -1, windShown = -1
let pinned: number | null = null
/** move the world to the day at this minute; `snap` jumps there, otherwise it eases (dt in real seconds) */
function driveSky(min: number, dt: number, snap = false) {
  if (!TIMELINE || !plan) return
  const at = skyAtMinute(pinned ?? min)
  view.setSun({ toSet: plan.sunset - at.sky.clock - ((pinned ?? min) - 1 - at.tick * 4) / 60, winter: day.winter, end: plan.sunEnd * (plan.homeFirst ?? 1) })
  const want = at.now
  const k = snap || !skyCur ? 1 : Math.min(1, dt * 2.2)
  let moved = false
  const next = { ...(skyCur ?? want) }
  for (const key of Object.keys(want) as (keyof SkyNow)[]) {
    const v = next[key] + (want[key] - next[key]) * k
    if (Math.abs(v - (skyCur?.[key] ?? -9)) > 0.0015) moved = true
    next[key] = Math.abs(want[key] - v) < 0.001 ? want[key] : v
  }
  if (moved) {
    skyCur = next
    view.setSky(next)
    const m = $('.match')
    $('.sky').style.background = view.backdrop()
    // rain streaks and snowflakes as heavy as the sky is
    const rainEl = $('.rain'), snowEl = $('.snowfall')
    const wet = next.snow > 0 ? 0 : next.rain
    rainEl.style.display = MOTION && wet > 0.08 ? 'block' : 'none'
    rainNow = wet
    view.setRain(wet)
    $('.mist').style.opacity = String(Math.min(0.85, wet * 0.9))
    snowEl.style.display = next.snow > 0.05 ? 'block' : 'none'
    snowEl.style.opacity = String(0.35 + 0.55 * next.snow)
    // the warm haze and the sun shafts go with the sun
    const warm = Math.max(0, Math.min(1, (next.dayLight - 0.2) / 0.6)) * (1 - next.rain)
    m.style.setProperty('--warm', warm.toFixed(3))
    m.style.setProperty('--night', (1 - Math.max(0, Math.min(1, next.dayLight / 0.6))).toFixed(3))
    sunWarm = { warm, low: next.sunLow, rain: next.rain, fog: next.fog }
  }
  placeSun()
  if (Math.abs(at.mud - skyMud) > 0.004) { skyMud = at.mud; view.setMud(at.mud) }
  const wind = Math.round(at.sky.wind * 10) / 10
  if (wind !== windShown) {
    windShown = wind
    view.setWind(1 + wind * 2.5)
    $('.match').classList.toggle('windy', at.sky.wind >= 0.62)
  }
}
/** the playing minute on screen: the moment's own minute, or where the story has got to */
const minuteNow = () => {
  const i = mode === 'clip' ? clips[Math.min(ci, clips.length - 1)]?.at ?? 0 : Math.min(storyAt, events.length - 1)
  return events[Math.max(0, i)]?.min ?? 0
}
const host = $('.world'); host.appendChild(view.canvas)
/** A PHONE ON ITS SIDE (owner, 6 Dec: "when switching to horizontal it all went
 *  weird, zoomed out"). Turned, the page is laid out for it (test.css, html.wide):
 *  the scorebug small in the top left, stats, commentary and the controls in a
 *  column on the right, and the pitch turned to run across the screen in the
 *  room left of that column, both sets of posts in view.
 *
 *  THE FRAMING FOLLOWS WHAT IS ON SCREEN (owner, 6 Dec 09:55: "I switched to
 *  write notes and then came back and it had zoomed out", and "it also zoomed out
 *  just on its own"). Three things moved the camera that should not have: the
 *  speed check's verdict (taller than its "Checking" line, and taller still with
 *  its lite button) pushed the bottom of the pitch's band up whenever it arrived,
 *  so the pitch shrank a few seconds in, or as the page came back from another
 *  app; a page squeezed for a moment (a keyboard, the viewer's own bars, a
 *  notification) went over to the sideways layout and framed the pitch in what
 *  was left beside the column; and a measure taken while hidden or at no size at
 *  all could stand. Now: the sideways layout is only for a phone that is itself
 *  turned (screen.orientation, not the page's shape); the band is measured from
 *  the status line, so the chip sits over the near grass without moving the
 *  camera; sizes under 200 px and hidden pages are not measured; and the framing
 *  is taken again, settled, whenever the page is shown or changes size. */
function turned(): boolean | null {
  const t = screen.orientation?.type
  if (t) return t.startsWith('landscape')
  const o = (window as unknown as { orientation?: number }).orientation
  return typeof o === 'number' ? Math.abs(o) === 90 : null
}
const wideFor = (w: number, h: number) => w > h && (turned() ?? true)
let wideNow = wideFor(innerWidth, innerHeight)
o.flags.classList.toggle('wide', wideNow)
const LAND_YAW = q.has('lyaw') ? Number(q.get('lyaw')) : 0   // square to the screen from above (it was 0.12 for the old raised angle)
/** the camera's angle on a tablet turned on its side: from above (?ltilt= to try others) */
const LAND_TILT = Number(q.get('ltilt')) || 1.5
/** the smallest page worth framing for: anything less is a page on its way somewhere */
const MIN_FIT = 200
let fitKey = ''
const fit = () => {
  if (document.visibilityState === 'hidden') return
  const box = host.getBoundingClientRect()
  const w = Math.round(box.width), h = Math.round(box.height)
  if (w < MIN_FIT || h < MIN_FIT) return
  const wide = wideFor(w, h)
  if (wide !== wideNow) { wideNow = wide; o.flags.classList.toggle('wide', wide); flowAt = -1; later(() => showFlow(shownTo), 0) }
  fitNames()
  const sb = $('.scorebug').getBoundingClientRect()
  const top = Math.round(sb.bottom - box.top + 6)
  // the boxes above are drawn pixels; a CSS length under a zoom is the page's own.
  // Unscaled, large text pushed the low banner up over the team names
  const match = $('.match'), z = match.offsetHeight > 0 ? match.getBoundingClientRect().height / match.offsetHeight : 1
  let band: [number, number, number, number]
  if (wide) {
    // THE WHOLE PITCH FROM ABOVE (2.0.0, Craig, 21 Dec 2026, tablet landscape: "Only
    // focus on the pitch", "This angle"): the camera looks down on the field and the
    // pitch fills the screen above the ad; the scorebug, the commentary caption and
    // the controls float over its edges, and the squad and stats are pop-ups
    // (no ad row at all for a supporter or a probe: the pitch runs to the foot of the screen)
    const adTop = root.querySelector('.ad')?.getBoundingClientRect().top ?? box.bottom - 6
    band = [Math.round(sb.bottom - box.top + 4), Math.round(box.bottom - adTop + 4), 0, 0]
  } else {
    // THE PITCH ENDS WHERE THE COMMENTARY BAND BEGINS (owner, 6 Dec: "the action happened
    // underneath the commentary notes"): the band is one line of fixed height under the
    // pitch (screen.css .feed), so the camera frames the whole pitch above its top edge
    const feedTop = $('.feed').getBoundingClientRect().top - box.top
    band = [top, Math.round(h - feedTop + 4), 0, 0]
    // never so high that the banner (about 96 tall) climbs into the scorebug
    match.style.setProperty('--pitch-foot', `${Math.round(Math.min((h - feedTop + 6) / z, (h - top) / z - 96))}px`)
  }
  match.style.setProperty('--pitch-top', `${Math.round(top / z)}px`)
  const key = `${w}x${h} ${wide} ${band.join(',')}`
  if (key === fitKey) return
  fitKey = key
  view.resize(w, h)
  view.setYaw(wide ? LAND_YAW : undefined)
  view.setTilt(wide ? LAND_TILT : undefined)
  view.setBand(...band)
  if (TIMELINE) placeSun()
}
/** framed again once the page has settled: a burst of size changes is one change */
let fitTimer = 0
const fitSoon = () => { window.clearTimeout(fitTimer); fitTimer = window.setTimeout(() => requestAnimationFrame(() => { if (alive) fit() }), 90) }
undo.push(() => window.clearTimeout(fitTimer))
// LONG NAMES (review M-16): "NEW ZEALAND" or a long French or Afrikaans name used to be cut
// to "NEW ZEA..." at 390 px; each name steps its type down until it fits, the ellipsis only
// a last resort below 0.75rem. Measured again whenever the scorebug changes shape.
// THE SCORE TAKES ITS ROOM TOO (stage 6): "34 – 10" between NORTHAMPTON and CONNACHT
// left each name 68 px at 384, so the names are fitted again whenever the score's width
// changes, and a name still too long at 0.75rem closes its letter-spacing and steps on
// to 0.66rem before the ellipsis.
/** THE SCORE, ONE ROW PER SIDE (owner, 19 Dec, option C: "TV style"): each side's
 *  points sit at the end of its own row; the dash between them stays in the markup,
 *  hidden, so the scorebug still reads "7 – 7" to a screen reader and to the checks */
function setScore(h: number, a: number) {
  $('.sb-score .h').textContent = String(h); $('.sb-score .a').textContent = String(a)
}
let namesAt: number | string = -1
function fitNames() {
  const key = `${$('.scorebug').clientWidth}|${$('.sb-score').textContent?.length ?? 0}`
  if (key === namesAt) return
  namesAt = key
  for (const el of [$('.sb-team.home span'), $('.sb-team.away span')]) {
    el.style.fontSize = ''; el.style.letterSpacing = ''
    for (let rem = 1.1; el.scrollWidth > el.clientWidth && rem > 0.75; rem -= 0.05) el.style.fontSize = `${rem.toFixed(2)}rem`
    if (el.scrollWidth > el.clientWidth) el.style.letterSpacing = '0'
    for (let rem = 0.75; el.scrollWidth > el.clientWidth && rem > 0.66; rem -= 0.03) el.style.fontSize = `${rem.toFixed(2)}rem`
  }
  // ONE SIZE FOR BOTH (Craig, 2.0.0: "northampton small / bordeaux big"): each name was
  // fitted on its own, so a long one shrank beside a short one at full size. Both now
  // wear the smaller of the two fits, and the tighter spacing if either needed it.
  const els = [$('.sb-team.home span'), $('.sb-team.away span')]
  const rems = els.map(el => parseFloat(el.style.fontSize) || 1.1)
  const tight = els.some(el => el.style.letterSpacing === '0')
  const min = Math.min(...rems)
  for (const el of els) {
    el.style.fontSize = min < 1.1 ? `${min.toFixed(2)}rem` : ''
    el.style.letterSpacing = tight ? '0' : ''
  }
}
// and again once the faces have arrived: measured in the fallback face, a long name
// fitted and then overflowed when Barlow came in at its own width
if (document.fonts) {
  void document.fonts.ready.then(() => { if (alive) { namesAt = -1; fitNames() } })
  on(document.fonts, 'loadingdone', () => { namesAt = -1; fitNames() })
}
// any change of size or turn, the viewer's bars coming and going, and the page
// coming back from another app (some phones report the turn before the new size)
{
  const ro = new ResizeObserver(fitSoon); ro.observe(host); ro.observe($('.controls')); ro.observe($('.scorebug'))
  // the advert's row grows when the banner arrives: the pitch is framed again
  const adRow = root.querySelector('.ad'); if (adRow) ro.observe(adRow)
  undo.push(() => ro.disconnect())
  on(window, 'resize', fitSoon)
  if (visualViewport) on(visualViewport, 'resize', fitSoon)
  if (screen.orientation) on(screen.orientation, 'change', fitSoon)
  on(window, 'orientationchange', fitSoon)
  // shown again: framed at once from what is there now, and again once it has settled
  const back = () => { if (document.visibilityState !== 'hidden') { fitKey = ''; fit(); fitSoon() } }
  on(document, 'visibilitychange', back)
  on(window, 'pageshow', back)
  on(window, 'focus', back)
}
fit()

// ---- score and commentary, read off the events up to the clock ----
let shownTo = -1
// EVERY LINE IN ITS TEAM'S COLOURS (owner, 5 Dec: "the commentary should be the
// team colours like Football Manager"): a line about one side carries that
// side's colour; a neutral line (the referee, the weather) stays plain glass
const teamTint = (e: MatchEvent) => (e.teamId === mfx.homeId || e.teamId === mfx.awayId ? ' team' : '')
// a Test tints the line in the shirt and edges it in the readable colour (kit.ts testColours)
const tcOf = (side: 'home' | 'away') => TC ? `--tc:${TC[side].fill};--te:${TC[side].edge}` : `--tc:${SC[side]}`
const teamVar = (e: MatchEvent) => e.teamId === mfx.homeId ? tcOf('home') : e.teamId === mfx.awayId ? tcOf('away') : ''
/** THE FEED AS 1.9.20 HAS IT (owner, 5 Dec: "commentary is a bit jarring - needs
 *  to be more like how 1.9.20 is"): oldest at the top, the new line arrives at the
 *  foot, and the rows already there glide up by its height instead of the whole
 *  list being redrawn. Rows are keyed by the event's index, so a line that stays
 *  is never rebuilt. Same easing and time as feedGlide.ts. */
/** WHAT THE SCREEN SAID AND WHEN (scripts/commprobe3d.mjs): every line put in the band,
 *  every moment called, every band and notice, with what was on the pitch at the time,
 *  so a probe can hold each line against the moment it was shown with. Kept only for
 *  the test page and the game's probes. */
const feedLog: Record<string, unknown>[] = []
function note(what: string, x: Record<string, unknown>) {
  if (!o.testPage && !o.probe) return
  const c = mode === 'clip' ? clips[ci] : undefined
  feedLog.push({ what, mode, ci: c ? ci : -1, at: c?.at ?? -1, kind: c?.spec.kind ?? '', attackHome: c?.spec.attackHome, right: c ? attacksRight(c.spec) : undefined,
    secondHalf: c?.spec.secondHalf ?? false, t: Math.round(t * 100) / 100, given: c ? Math.round(givenOf(ci) * 100) / 100 : -1, storyAt,
    score: $('.sb-score').textContent, ...x })
  if (feedLog.length > 5000) feedLog.splice(0, 1000)
}
function feedTo(el: HTMLElement, rows: { k: number; html: string }[]) {
  // ONE LINE AT A TIME (owner, 6 Dec 2026: "one message at a time in that space,
  // replaced by the next, moving fast. No stacked list in game"): the newest line
  // takes the band; the whole list is in the match notes at full time
  const r = rows[rows.length - 1]
  if (!r) { if (el.childElementCount) el.innerHTML = ''; return }
  const cur = el.firstElementChild as HTMLElement | null
  if (cur && cur.dataset.k === String(r.k) && cur.dataset.h === String(r.html.length)) return
  el.innerHTML = r.html
  const c = el.firstElementChild as HTMLElement
  c.dataset.h = String(r.html.length)
  note('line', { k: r.k, team: c.classList.contains('team') ? (c.getAttribute('style') ?? '') : '', text: c.lastElementChild?.textContent ?? '' })
  if (MOTION && cur) c.classList.add('arrive')
  // a line too long for three lines at the band's size is set a step smaller
  const text = c.lastElementChild as HTMLElement | null
  if (text && text.scrollHeight > text.clientHeight + 1) c.classList.add('long')
}
/** the card's word in bold before the line, unless the line already opens with it
 *  ("Yellow card for Dan Kelly" read "Yellow card Yellow card for Dan Kelly") */
const cardWord = (e: MatchEvent) => {
  const w = tr(e.type === 'YC' ? 'world.cardYellow' : 'world.cardRed')
  return eventText(e).toLowerCase().startsWith(w.toLowerCase()) ? '' : `<b class="card-word">${w}</b> `
}
const lineRow = (e: MatchEvent, k: number, cls: string) =>
  ({ k, html: `<div data-k="${k}" class="${cls}${['TRY', 'PEN', 'CON', 'DG', 'YC', 'RC'].includes(e.type) || STOP_LINES.has(k) ? ' key' : ''}${tenseAt(k) ? ' late' : ''}${e.type === 'YC' ? ' yc' : e.type === 'RC' ? ' rc' : ''}${teamTint(e)}" style="${teamVar(e)}"><span class="min">${e.min}'</span><span>${e.type === 'YC' || e.type === 'RC' ? `<i class="card-chip" aria-hidden="true"></i>${cardWord(e)}` : ''}${eventText(e)}</span></div>` })
/** THE LINE TELLS THE MOMENT ON THE PITCH (owner, 6 Dec 2026: "every line must
 *  describe the action being shown at that moment"). Between moments the band carries
 *  the newest line of the story. While a moment is on the pitch it carries that
 *  moment and nothing else: before it is decided, the engine's own line for the same
 *  passage of play (the same minute or the one before, never a score, a card, the
 *  bench or a line from before the last moment), else a line saying whose ball and
 *  what is coming; a kick at goal always says who is kicking. Once it is decided, the
 *  line that says how it ended. */
const BENCH_LINE = /^comm\.(sub[A-Z]|coach|shirtSwap)/
const NOT_BUILD = new Set(['TRY', 'PEN', 'CON', 'DG', 'YC', 'RC', 'HT', 'FT', 'INJ'])
function lineNow(upTo: number): { k: number; html: string }[] {
  const shown = (k: number) => !!events[k]?.text
  if (mode !== 'clip' || !clips[ci]) {
    for (let k = Math.min(upTo, events.length - 1); k >= Math.max(0, upTo - 3); k--) if (shown(k)) return [lineRow(events[k], k, 'card glass')]
    return []
  }
  const c = clips[ci], at = c.at, e = events[at]
  if (upTo >= at) {
    for (let k = Math.min(upTo, events.length - 1); k >= at; k--) if (shown(k) && !BENCH_LINE.test(events[k].k ?? '')) return [lineRow(events[k], k, 'card glass')]
    return [buildUpRow(ci)]
  }
  if (c.spec.kind !== 'kick') {
    const from = ci > 0 ? clips[ci - 1].at + 1 : 0
    for (let k = Math.min(upTo, at - 1); k >= from; k--) {
      const x = events[k]
      if (x.min < (e?.min ?? 0) - 1) break
      if (shown(k) && !NOT_BUILD.has(x.type) && !BENCH_LINE.test(x.k ?? '')) return [lineRow(x, k, 'card glass')]
    }
  }
  return [buildUpRow(ci)]
}
/** the card that opens a moment with no build-up line: whose ball and what kind of moment */
function buildUpRow(j: number): { k: number; html: string } {
  const c = clips[j], e = events[c.at]
  const sideId = sideIdOf(c.spec.attackHome), team = sideName(sideId)
  const kicker = e?.teamId === sideId ? e.playerName ?? undefined : undefined
  const drop = e?.type === 'DG' || /^comm\.(dg|drop)/i.test(e?.k ?? '')
  const text = c.spec.kind !== 'kick' ? tr('world.buildAttack', { team })
    : kicker ? tr(drop ? 'world.buildDrop' : 'world.buildKick', { player: kicker }) : tr('world.buildKickTeam', { team })
  const fake = { min: e?.min ?? 0, type: 'BUILD', teamId: sideId, text } as unknown as MatchEvent
  // keyed below every real line, so the real ones take its place as they arrive
  return lineRow(fake, -1 - j, 'card glass build')
}
let walk: Walkout | undefined = undefined   // set once the clips are ready below; the walk-out, full time and the bench (walkout.ts)
const feed = o.ownFeed ? document.createElement('div') : $('.feed')
/** the story has got as far as line i: the bench, the touchline's stops and the host hear of it */
function passTo(upTo: number) {
  walk?.passed(upTo)
  touch?.passed(upTo)
  o.onPassed?.(upTo)
}
function showLines(upTo: number) {
  if (upTo <= shownTo) return
  // a card as it is told, on a tablet: its own band (the phone has the line alone)
  if (wideNow && shownTo >= 0 && upTo - shownTo <= 6) for (let k = shownTo + 1; k <= upTo; k++) if (events[k]?.type === 'YC' || events[k]?.type === 'RC') cardBand(events[k])
  shownTo = upTo
  passTo(upTo)
  const [h, a] = scoreTo(upTo)
  setScore(h, a)
  fitNames()
  $('.sb-clock b').textContent = `${events[upTo]?.min ?? 0}'`
  $('.sb-half').textContent = tr(restarted ? 'world.sbSecondHalf' : 'world.sbFirstHalf')
  // the line with the score it belongs to (the score first, so they change together)
  feedTo(feed, lineNow(upTo))
  showClose(upTo)
  showCards(upTo)
  showDiscipline(upTo)
  showFlow(upTo)
  // the ground's screens say exactly what the scorebug says
  view.setScore(hName.textContent ?? '', aName.textContent ?? '', h, a, events[upTo]?.min ?? 0)
  // a hiding: the losing side's supporters drift home from the hour (crowd.ts)
  view.setCrowdDrain(crowdDrain(h, a, events[upTo]?.min ?? 0))
}

/** THE MATCH FLOW UNDER THE TOP BAR (2.0.0, tablet on its side; flow.ts): who has had
 *  the upper hand so far, and every score and card where it happened. Drawn only
 *  when wide: a phone upright never has it (screen.css keeps it hidden there). */
const flowSides = () => [{ id: mfx.homeId, colour: SC.home, name: hName.textContent ?? '' }, { id: mfx.awayId, colour: SC.away, name: aName.textContent ?? '' }] as const
function showFlow(upTo: number) {
  if (!wideNow || upTo < 0) return
  const [h, a] = flowSides()
  $('.flowbar').innerHTML = flowHtml(events, upTo, h, a, FLOW_WORDS, false, flowAt)
  flowAt = upTo
}
/** the flow as a panel for the touchline sheets: the strip with its minutes and the sides,
 *  and possession and the stats sheet as they stand (touchline.ts, half time and the hour) */
function flowPanel(): string {
  const upTo = Math.max(0, shownTo)
  const [h, a] = flowSides()
  const [ph, pa] = possessionTo(upTo), seen = events.slice(0, upTo + 1)
  const row = (label: string, { v: [x, y], text }: StatCell) => {
    const w = x + y ? (x / (x + y)) * 100 : 50
    return `<div class="fp-row"><b>${text?.[0] ?? x}</b><span>${esc(label)}</span><b>${text?.[1] ?? y}</b><i style="--h:${h.colour};--a:${a.colour};--w:${w.toFixed(1)}%"></i></div>`
  }
  return `<div class="fp">${flowHtml(events, upTo, h, a, FLOW_WORDS, true)}<div class="fp-rows">${row(tr('matchday.stPossession'), { v: [ph, pa], text: [`${ph}%`, `${pa}%`] })}${sheetRows.map(([label, count]) => row(label, count(seen, upTo))).join('')}</div></div>`
}
/** THE CLOSE FINISH ON THE SCOREBUG: "3 points in it" (or all square) beside a
 *  bigger clock, and the crowd up on its feet, in the last ten minutes of a
 *  game within seven points; gone when it is not (or after full time) */
let roarBurst = 0
/** the tight finish has been called this time round (finale.ts) */
let finaleCalled = false
function showClose(upTo: number) {
  const on = tenseAt(upTo)
  $('.scorebug').classList.toggle('tense', on)
  const [h, a] = scoreTo(upTo), m = Math.abs(h - a)
  $('.sb-close').textContent = !on ? '' : m === 0 ? tr('world.closeLevel') : m === 1 ? tr('world.closeOne') : tr('world.closePoints', { n: m })
  view.setRoar(on ? 0.45 : 0)
  // THE FINISH IS CALLED AS IT STARTS (Craig, 21 Dec: "both teams trying to win
  // it"): once, with the minutes left, and the crowd gets up
  if (on && !finaleCalled && mode === 'story') {
    finaleCalled = true
    const min = events[upTo]?.min ?? 70
    showTag(tr('world.finaleOn', { n: Math.max(1, 80 - min) }), min)
    roarBurst = Math.max(roarBurst, 1.6)
    note('finale', { line: upTo })
  }
}

// ---- the moment: big type, confetti, a floating gain ----
const moment = $('.moment')
/** a side's badge for the band: the club's crest, or for a Test the nation's
 *  two colours as a disc (no crest is drawn for a nation) */
const badgeOf = (home: boolean, size = 44) => {
  const crest = crestOf(home ? homeClub : awayClub, size)
  if (crest) return crest
  const k = home ? kits.home : kits.away
  return `<i class="ndot" style="background:${k.fill};border-color:${k.ring}"></i>`
}
/** THE BAND, CALLED LIKE A BROADCAST (owner, 5 Dec: the confetti "feels a
 *  little cheesy and too AI"; 6 Dec: no points figure and no stripe). A glass
 *  band with a single sheen of light: the side's badge, the word, and who did
 *  it with the minute. Ours is bigger; theirs quieter. `note` is a small line
 *  over the word (a late lead change); `kind` styles a stopped try or a kick. */
function celebrate(word: string, ours = true, who?: { name?: string; min?: number; home: boolean; note?: string; kind?: 'stop' | 'kick'; lead?: boolean }) {
  moment.innerHTML = `<div class="sting ${ours ? 'ours' : 'theirs'}${who?.kind ? ` ${who.kind}` : ''}${who?.lead ? ' lead' : ''}">
    ${who ? `<i class="crest">${badgeOf(who.home, ours ? 44 : 36)}</i>` : ''}<div class="txt">${who?.note ? `<small>${who.note}</small>` : ''}<b>${word}</b>${who?.name ? `<span>${who.name}${who.min != null ? ` · ${who.min}'` : ''}</span>` : ''}</div>
    <i class="sheen"></i>
  </div>`
  const sting = moment.querySelector('.sting')!
  note('band', { word, kind: who?.kind ?? 'try', home: who?.home })
  tag.classList.remove('in')
  // with motion off the band simply shows and goes, and the score does not lift
  if (!MOTION) { later(() => { if (moment.contains(sting)) moment.innerHTML = '' }, 2200); return }
  const sb = $('.sb-score')
  sb.classList.remove('pulse', 'pulse-lead'); void sb.offsetWidth; sb.classList.add(who?.lead ? 'pulse-lead' : 'pulse')
  // it clears itself when its own exit ends (not on a wall-clock timer)
  sting.addEventListener('animationend', e => { if ((e as AnimationEvent).animationName === 'stingOut') moment.innerHTML = '' })
}
/** A CARD ON A TABLET (2.0.0): the band in the card's colour, the man and the minute;
 *  never over a try's or a kick's band still up */
function cardBand(e: MatchEvent) {
  if (moment.firstElementChild) return
  const home = e.teamId === mfx.homeId
  const ours = ctx.userSideId ? e.teamId === ctx.userSideId : home === (fx.homeId === g.userClubId)
  moment.innerHTML = `<div class="sting cardband ${e.type === 'YC' ? 'yc' : 'rc'} ${ours ? 'ours' : 'theirs'}"><i class="crest"><i class="card-big" aria-hidden="true"></i></i><div class="txt"><b>${esc(tr(e.type === 'YC' ? 'world.cardYellow' : 'world.cardRed'))}</b>${e.playerName ? `<span>${esc(e.playerName)} · ${e.min}'</span>` : ''}</div><i class="sheen"></i></div>`
  bigMoment(e.type === 'YC' ? 'yc' : 'rc', home)
  const sting = moment.firstElementChild!
  if (!MOTION) { later(() => { if (moment.contains(sting)) moment.innerHTML = '' }, 2200); return }
  sting.addEventListener('animationend', ev => { if ((ev as AnimationEvent).animationName === 'stingOut') moment.innerHTML = '' })
}
/** A TRY STOPPED IS NOT A TRY (owner, 6 Dec 2026: "try-saving tackle must not come up
 *  like a try"): no band, no score lift, no sheen. A short notice up by the scoreboard,
 *  marked in the defending side's kit colour: "No try", then how and who, as the
 *  1.9.20 screen would say it. A turnover won in the 22 says just that. */
function stopNotice(st: Stop, min: number) {
  const own = st.kind === 'turnover' || st.kind === 'intercept' || st.kind === 'knockon'
  const head = own ? st.word : tr('world.stopNoTry')
  const how = own || st.kind === 'notry' ? '' : `${st.word} · `
  // the side's readable colour on the glass (kit.ts statColours; a Test's shirt with its edge)
  const side = TC ? TC[st.home ? 'home' : 'away'] : null
  note('notice', { kind: st.kind, home: st.home, name: st.name })
  const html = `<div class="notice" style="--nc:${side ? side.fill : SC[st.home ? 'home' : 'away']};--ne:${side ? side.edge : 'transparent'}"><i></i><b>${esc(head)}</b><span>${esc(how + st.name)} · ${min}'</span></div>`
  tag.classList.remove('in')
  // WITH THE STATS UP, THE NOTICE TAKES THE PANEL'S OWN HEADING ROW (owner,
  // 19 Dec: "No try, held up" sat on top of the stats heading, text on text).
  // It stands in for "Match stats" and its two names while it shows, inside the
  // panel, and the heading comes back when it goes. Over the ground it is the
  // floating notice under the scoreboard, as before.
  clearNotice()
  let box: Element
  if ($('.match').classList.contains('story-on')) {
    $('.st-head').insertAdjacentHTML('afterend', html)
    box = $('.st-head').nextElementSibling!
    $('.story').classList.add('noted')
  } else {
    moment.innerHTML = html
    box = moment.firstElementChild!
  }
  const gone = () => { if (box.isConnected) { box.remove(); $('.story').classList.remove('noted') } }
  if (!MOTION) { later(gone, 2200); return }
  box.addEventListener('animationend', ev => { if ((ev as AnimationEvent).animationName === 'noticeOut') gone() })
}
/** a notice still up in the stats panel (a reset, a seek, the next notice) */
function clearNotice() {
  const s = $('.story'); s.classList.remove('noted')
  for (const n of [...s.querySelectorAll(':scope > .notice')]) n.remove()
}
/** what the band says for a lead changing late: "Saracens lead", or level */
const leadNote = (side: number) => side === 0 ? tr('world.leadLevel') : tr('world.leadNow', { team: side > 0 ? hName.textContent ?? '' : aName.textContent ?? '' })

// ---- playback. THE PITCH ONLY COMES UP FOR A MOMENT (owner, 5 Dec: "when
// pitch isn't showing it should be stats and commentary"). Between moments the
// match is told the 1.9.20 way, line by line, over the stats as they stand at
// that minute; the ground fades in for each highlight and out again after. ----
let ci = 0, t = 0, paused = false, hold = 0
/** the host has a sheet of its own open (the match menu, the settings) */
let held = false
let mode: 'story' | 'clip' = 'story', storyAt = 0, acc = 0
/** the second-half kick-off has been played this time round */
let restarted = false
let lastNow = performance.now()
// ?minute=NN: start the story at that minute, with the next moment after it queued
{
  const want = Number(q.get('minute'))
  if (q.has('minute') && Number.isFinite(want)) {
    const at = events.findIndex(e => e.min >= want)
    storyAt = at < 0 ? events.length - 1 : at
    restarted = want > 40
    const c = clips.findIndex(c => c.at >= storyAt)
    ci = c < 0 ? clips.length : c
  } else if (o.from && events.length) {
    // the game's screen opened on a match already under way (switched to from the
    // classic screen): the story carries on from the line he had read
    storyAt = Math.min(o.from, events.length - 1)
    restarted = secondHalfAt(events[Math.max(0, storyAt - 1)].min)
    const c = clips.findIndex(c => c.at >= storyAt)
    ci = c < 0 ? clips.length : c
  }
}
const STEP = 0.64                      // seconds a short line of commentary stays on its own (1.9.21's Normal beat)
/** ONE LINE AT A TIME, MOVING FAST (owner, 6 Dec 2026): each line holds the band about
 *  as long as it takes to read. IN TUNE WITH 1.9.21 (Craig, 12 Dec, G7): 1.9.21's ticker
 *  moves a line every 640 ms at Normal; this held 0.7 to 1.3 s, so a match on the ground
 *  ran half as long again. Now a short line is 1.9.21's beat and the longest 1.1 s. */
const lineHold = (i: number) => Math.max(STEP, Math.min(1.1, 0.3 + (events[i]?.text?.length ?? 0) * 0.007))
/** THE MOMENT AT 1.9.21's PACE (G5): its clips run at 1/0.9 of real time at Normal
 *  (Clip.tsx, speed 0.9), the ground's ran at 1, so every try came a tenth later */
const CLIP_RATE = 1 / 0.9
/** NO SLOW REVEALS (owner, 6 Dec 2026: "when a kick goes over, the outcome is shown far
 *  too slowly"): a moment is given the instant it is decided, a kick at goal as the ball
 *  crosses the line of the posts (goalkick.ts, the same flight the picture draws), a try
 *  as it is grounded; and the pitch stays up only a breath after that, not for the rest
 *  of the recording */
function givenOf(i: number): number {
  const c = clips[i]
  if (c.spec.kind === 'kick') return Math.min(c.len, 0.9 + goalFlightTime(c.spec.finish, attacksRight(c.spec), c.spec.kickEnd ?? (c.spec.kickGood ? 'good' : 'wide'), c.spec.endLine, POST_HALF))
  if (c.spec.kind === 'try' || stops[i]) return clipTimeline(c.spec).banner
  return c.len
}
/** where the pitch hands back: a breath after the moment is given */
const endOf = (i: number) => { const c = clips[i]; return c.spec.kind === 'attack' && !stops[i] ? c.len : Math.min(c.len, givenOf(i) + (c.spec.kind === 'kick' ? 0.75 : 1.6)) }
/** the pause on the last frame before the story carries on (1.9.21 has none):
 *  0.3 s, longer in a tight finish (finale.ts momentHold) */
const keyNow = () => !!o.keyMoments?.()
/** how many times key moments has passed over quiet lines (for the probes) */
let keySkips = 0
/** line i opens the second half (the half-time hold comes before it) */
const halfAhead = (i: number) => !restarted && i > 0 && i < events.length && secondHalfAt(events[i].min) && !secondHalfAt(events[i - 1].min)
/** the next line from i worth stopping on before `end` (highlights.ts, as 1.9.20's ticker
 *  reads it), never past the half-time whistle; `end` when there is none */
function nextKey(i: number, end: number): number {
  for (let k = i; k < end; k++) {
    if (halfAhead(k)) return k
    if (isHighlight(events, k, mfx.homeId, levelNow())) return k
  }
  return end
}
const tag = $('.tag')
let tagTimer = 0
/** a word on the tag under the scoreboard: the finish called, Skip asking (finale.ts) */
function showTag(text: string, min: number) {
  tag.innerHTML = `<b>${min}'</b><span>${esc(text)}</span>`
  tag.classList.add('is-tight')
  tag.classList.remove('in'); void tag.offsetWidth; tag.classList.add('in')
  if (!MOTION) { window.clearTimeout(tagTimer); tagTimer = window.setTimeout(() => tag.classList.remove('in'), 2600) }
}
const KIND_WORD: Record<string, string> = { TRY: 'world.mAttack', CON: 'world.kickCon', PEN: 'world.mPenKick', DG: 'world.kickDrop' }
/** the first line the story had not told when moment i came up (its build-up is told
 *  in step with the picture from there, G5) */
let clipFrom = 0
/** WHERE THE PITCH TAKES OVER (Craig, 12 Dec, G5: "after a try it took a few seconds to
 *  show the try"). The story used to tell a try's build-up line by line and only then
 *  bring the pitch up, which played the same build-up again before the ball was down:
 *  up to three lines told twice. 1.9.21's ticker brings the clip on at the first line
 *  of its build-up and tells those lines in step with the picture; so does this now.
 *  A line in between that must be told on its own (a card, an injury, the half-time
 *  whistle) keeps the old order: the story tells up to the moment itself. */
function entryOf(i: number, from: number): number {
  const c = clips[i]
  const first = c.spec.beats.find(b => b.line >= 0)?.line ?? c.at
  const start = Math.min(c.at, Math.max(from, first))
  for (let k = start; k < c.at; k++) {
    const e = events[k]
    if (!e || halfAhead(k) || ['YC', 'RC', 'INJ', 'HT'].includes(e.type)) return c.at
  }
  return start
}
/** the last build-up line the picture has reached at clip time `time` (clipTimeline reveals) */
function revealTo(i: number, time: number): number {
  const c = clips[i]
  let k = clipFrom - 1
  for (const r of clipTimeline(c.spec).reveals) if (r.t <= time && r.line < c.at && r.line > k) k = r.line
  return Math.max(0, k)
}
function enterClip(i: number, from = clips[i].at) {
  mode = 'clip'; ci = i; t = 0; hold = 0; clipFrom = Math.min(from, clips[i].at)
  // the match has moved on: the room's reactions have had their moment
  preSeen = true
  // A MOMENT STARTS CLEAN (owner, 5 Dec: "it cuts to a moment on pitch and the
  // commentary from a previous moment is still on screen"): the old lines go as
  // the pitch comes up, and this moment's own lines arrive when it happens
  feed.innerHTML = ''
  $('.match').classList.remove('story-on'); view.setActive(true)
  // and its own card goes up with it: the build-up, never an older line
  shownTo = -1; showLines(Math.max(0, clipFrom - 1))
  const e = events[clips[i].at]
  // (the side with the ball: a held-up line is the defence's, the moment the attack's)
  const side = sideName(clips[i].spec.kind === 'heldup' || ((R2.defHighlights || R2.goalSiege) && clips[i].spec.kind === 'attack') ? sideIdOf(clips[i].spec.attackHome) : e?.teamId === mfx.homeId ? mfx.homeId : mfx.awayId)
  // NEVER OVER THE END THAT IS BEING ATTACKED (owner, 2.0.3: "when a try or a key
  // moment shows and the team are attacking up, you can't see what happens"). The
  // upright camera sees x = 100 at the foot of the screen and x = 0 at the head, so
  // a side going left is going up: its band, notice and tag go to the foot.
  $('.match').classList.toggle('moment-low', !wideNow && !attacksRight(clips[i].spec))
  // every moment says what it is, so two kicks in a row never look like one kick twice;
  // a goal-line siege says so, with its count of phases (release2 goalSiege)
  const sgm = R2.goalSiege && (clips[i].spec.kind === 'attack' || clips[i].spec.kind === 'try') ? siegeMomentAt(events, clips[i].at, mfx.homeId) : null
  const what = sgm ? tr('hlsiege.tag', { n: sgm.n }) : tr(KIND_WORD[e?.type ?? ''] ?? (clips[i].spec.kind === 'kick' ? 'world.mKickGoal' : 'world.mAttack'))
  tag.innerHTML = `<b>${e?.min ?? 0}'</b><span>${side} · ${what}</span>${tights[i] ? `<i class="tight">${tr('world.tightCall')}</i>` : ''}`
  tag.classList.toggle('is-tight', tights[i])
  tag.classList.remove('in'); void tag.offsetWidth; tag.classList.add('in')
  // with motion off the tag has no animation to fade it, so a timer does
  if (!MOTION) { window.clearTimeout(tagTimer); tagTimer = window.setTimeout(() => tag.classList.remove('in'), 2600) }
}
function enterStory() {
  showTmo(false)
  mode = 'story'; acc = STEP
  // THE BAND OR THE NOTICE FINISHES OVER THE GROUND FIRST (owner, 19 Dec: "No
  // try, held up" and the try band were drawn on top of the stats heading,
  // text on text). Both are called as the moment ends; the stats come up when
  // they have gone, so nothing is ever written over the panel.
  const up = () => {
    if (mode !== 'story') return
    if (moment.childElementCount) { later(up, 120); return }
    $('.match').classList.add('story-on')
    later(() => { if (mode === 'story') view.setActive(false) }, 600)   // no 3D drawn while it is hidden
  }
  up()
}
// counted from the events, or read off the engine's own counts as they stood at that line.
// A row is what each side's bar is drawn from, and how each reads when that is not the number
type StatCell = { v: readonly [number, number]; text?: readonly [string, string] }
type StatRow = [string, (seen: MatchEvent[], upTo: number) => StatCell]
const byType = (test: (e: MatchEvent) => boolean) => (seen: MatchEvent[]): StatCell =>
  ({ v: [seen.filter(e => test(e) && e.teamId === mfx.homeId).length, seen.filter(e => test(e) && e.teamId !== mfx.homeId).length] })
const counted = (k: 'metres' | 'turnoversWon' | 'penaltiesConceded') => (_s: MatchEvent[], upTo: number): StatCell =>
  ({ v: sheetTo(upTo)?.[k] ?? [0, 0] })
/** won/total on its own throw or feed, the bar the rate (as the classic screen, Stats.tsx) */
const setPiece = (won: 'scrumsWon' | 'lineoutsWon', lost: 'scrumsLost' | 'lineoutsLost') => (_s: MatchEvent[], upTo: number): StatCell => {
  const sheet = sheetTo(upTo)
  const w = sheet?.[won] ?? [0, 0], l = sheet?.[lost] ?? [0, 0]
  const tot = [w[0] + l[0], w[1] + l[1]]
  return { v: [tot[0] ? w[0] / tot[0] : 0, tot[1] ? w[1] / tot[1] : 0], text: [`${w[0]}/${tot[0]}`, `${w[1]}/${tot[1]}`] }
}
/** the rows the story panel and the tablet's sheets share */
const sheetRows: StatRow[] = [
  [tr('matchday.stMetres'), counted('metres')],
  [tr('matchday.stTackles'), (_s, upTo) => ({ v: tacklesTo(upTo) })],
  [tr('matchday.stScrums'), setPiece('scrumsWon', 'scrumsLost')],
  [tr('matchday.stLineouts'), setPiece('lineoutsWon', 'lineoutsLost')],
  [tr('matchday.stTurnovers'), counted('turnoversWon')],
  [tr('matchday.stPenalties'), counted('penaltiesConceded')],
]
const statRows: StatRow[] = [
  // a try the TMO ruled out is not a try (the classic screen's own test)
  [tr('matchday.stTries'), byType(e => e.type === 'TRY' && e.fx !== 'TMO' && e.fx !== 'NOTRY')],
  [tr('world.stCons'), byType(e => e.type === 'CON')],
  [tr('world.stPens'), byType(e => e.type === 'PEN')],
  [tr('world.stDrops'), byType(e => e.type === 'DG')],
  ...sheetRows,
]
/** HOW THE ROOM TOOK THE PRE-MATCH TALK (1.9.20 parity, TalkReactions.tsx): in the
 *  stats' place for the opening twenty minutes, until he waves it away or the first
 *  moment comes up on the pitch */
let preSeen = false
const preReads = ctx.preReads ?? []
/** ONE LINE, NOT THE ROOM (Craig, 12 Dec, G2: "after the intro chat the player list stays
 *  on screen", untidy). The talk's verdict is one row over the stats (how many lifted,
 *  steady, rattled) with Got it, for the opening ten minutes or until the first moment;
 *  each man's reaction is in the match menu's room panel, a tap away. */
const REACT_UNTIL = 10
function showReactions(upTo: number) {
  const on = !preSeen && preReads.length > 0 && (events[upTo]?.min ?? 0) < REACT_UNTIL && upTo < ftLine()
  const box = $('.st-react')
  if (!on) { if (!box.hidden) { box.hidden = true; box.innerHTML = '' } return }
  if (!box.hidden) return
  const up = preReads.filter(r => r.dir > 0).length, down = preReads.filter(r => r.dir < 0).length
  box.innerHTML = `<div class="sr-head"><div><b>${esc(tr('tt.reactions'))}</b><span>${esc(tr('tt.summary', { up, flat: preReads.length - up - down, down }))}</span></div>`
    + `<button type="button" data-act="pre-seen">${esc(tr('tt.gotIt'))}</button></div>`
  box.hidden = false
}
function story(upTo: number) {
  showReactions(upTo)
  const seen = events.slice(0, upTo + 1)
  $('.st-rows').innerHTML = statRows.map(([label, count]) => {
    const { v: [h, a], text } = count(seen, upTo)
    const share = h + a ? (h / (h + a)) * 100 : 50
    // each side's own colour for the bars (kit.ts statColours, or a Test's shirts with their edges)
    const bar = TC ? `class="edged" style="--h:${share}%;--hc:${TC.home.fill};--ac:${TC.away.fill};--he:${TC.home.edge};--ae:${TC.away.edge}"`
      : `style="--h:${share}%;--hc:${SC.home};--ac:${SC.away}"`
    return `<div class="st-row"><b>${text?.[0] ?? h}</b><span>${label}<i ${bar}></i></span><b>${text?.[1] ?? a}</b></div>`
  }).join('')
  showPossession(upTo)
  shownTo = -1; showLines(upTo)
}
/** SMOOTH RUNNING (owner, 5 Dec: "check how the discs move"). The recorded
 *  highlight steers in snaps: measured over every clip of the test match, about
 *  one sample in ten turned or braked harder than a man can (50-300 m/s² against
 *  a real sprinter's 5-10). In 1.9.20's flat view that read as busy; on a 3D
 *  pitch it reads as twitching. Each man (and the ball with him) is drawn at the
 *  weighted average of where the recording has him across a short window centred
 *  on now, so turns become curves and stops ease, with no lag behind the ball.
 *  Only the picture changes: the clip and the match are untouched. */
const SMOOTH = Math.max(0, Number(q.get('smooth') ?? 0.14))
const KERNEL = [-1, -0.66, -0.33, 0, 0.33, 0.66, 1].map(u => ({ u, w: Math.exp(-u * u * 2.2) }))
function smoothAt(spec: ClipSpec, time: number) {
  const f = frameAt(spec, time)
  if (!SMOOTH) return f
  const len = clipLength(spec)
  const att = f.att.map(() => ({ x: 0, y: 0 })), def = f.def.map(() => ({ x: 0, y: 0 })), ball = { x: 0, y: 0 }
  let W = 0
  for (const { u, w } of KERNEL) {
    const g = u === 0 ? f : frameAt(spec, Math.max(0, Math.min(len, time + u * SMOOTH)))
    W += w
    g.att.forEach((p, i) => { att[i].x += p.x * w; att[i].y += p.y * w })
    g.def.forEach((p, i) => { def[i].x += p.x * w; def[i].y += p.y * w })
    ball.x += g.ball.x * w; ball.y += g.ball.y * w
  }
  for (const p of [...att, ...def, ball]) { p.x /= W; p.y /= W }
  // the ball in the air is drawn exactly as recorded (a pass, a kick): smoothing would bend its line
  return { ...f, att, def, ball: f.lift > 0.3 ? f.ball : ball }
}
/** the discs left off for men in the bin or sent off (1.9.21), as 0-29 (home
 *  0-14, away 15-29), worked out once a clip (highlight/build.ts hiddenSlots) */
const offCache = new WeakMap<ClipSpec, number[]>()
function offOf(spec: ClipSpec): number[] {
  let out = offCache.get(spec)
  if (!out) {
    out = []
    if (spec.attOff?.length || spec.defOff?.length) {
      const b = bakeOf(spec)
      const att = hiddenSlots(spec.attOff, b.carry, b.n, 0), def = hiddenSlots(spec.defOff, b.carry, b.n, 15)
      for (const i of att) out.push(spec.attackHome ? i : 15 + i)
      for (const i of def) out.push(spec.attackHome ? 15 + i : i)
    }
    offCache.set(spec, out)
  }
  return out
}
function toFrame(spec: ClipSpec, time: number): PitchFrame {
  const f = smoothAt(spec, time)
  const homeAtt = spec.attackHome
  const carrierIdx = f.carrying.findIndex(c => c > 0.5)
  const air = spec.kind === 'kick' ? kickFlight(spec, time) : null
  return {
    ball: air ? air.ball : f.ball, lift: air ? air.lift : f.lift, ref: f.ref, trail: air?.trail,
    home: homeAtt ? f.att : f.def, away: homeAtt ? f.def : f.att,
    carrier: carrierIdx < 0 ? -1 : homeAtt ? carrierIdx : (carrierIdx + 15) % 30,
    down: homeAtt ? f.down : [...f.down.slice(15), ...f.down.slice(0, 15)],
    aloft: homeAtt ? f.aloft : [...f.aloft.slice(15), ...f.aloft.slice(0, 15)],
    off: offOf(spec),
  }
}
/** A KICK AT GOAL IN 3D (owner, 6 Dec 2026: "a successful kick must visibly
 *  go over the crossbar AND between the posts"). The flight is the clip's own
 *  (goalkick.ts goalFlight), measured against this ground's posts: uprights
 *  5.6 m apart and a bar 3 m up (ground.ts posts). A good kick crosses the line
 *  inside the uprights a metre and more over the bar; a miss passes outside an
 *  upright, dips under the bar, or comes off a post, as the engine's line says.
 *  Only the picture changes, never the result. */
function kickFlight(spec: ClipSpec, time: number): { ball: { x: number; y: number }; lift: number; trail: { x: number; y: number; lift: number }[] } | null {
  const STRIKE = 0.9                            // the bake's strike time
  if (time < STRIKE) return null
  const end = spec.kickEnd ?? (spec.kickGood ? 'good' : 'wide'), right = attacksRight(spec)
  const at = (s: number) => goalFlight(spec.finish, right, end, spec.endLine, s, POST_HALF)
  const f = at(time - STRIKE)
  // the last second of its flight, as a trace behind it, gone once it is down
  const s0 = Math.max(0, time - STRIKE - 0.9), s1 = time - STRIKE
  const trail = f.lift > 0.05 ? Array.from({ length: 24 }, (_, k) => at(s0 + (s1 - s0) * k / 23)) : []
  return { ball: { x: f.x, y: f.y }, lift: f.lift, trail }
}

/** HALF TIME: how long the stats are held, in match seconds */
const HT_HOLD = 3
let htHold = 0
/** the hold is the manager's: it lasts until he starts the second half (touchline.ts) */
let htWait = false
/** HALF TIME, BOTH WAYS (2.0 parity with the 6 Dec cut): the story holds on the stats
 *  headed Half time. When the manager is watching, the engine has stopped for him
 *  and the touchline's half-time panel (talks, tactics, replacements) opens over the
 *  held stats; the cut to the second-half kick-off comes when he starts it. A match
 *  the assistant plays (?auto=1, a Test) holds for a few seconds and cuts. */
function halfTime() {
  htHold = HT_HOLD
  htWait = runner.stop() === 'HT' && !!touch?.atStop('HT')
  // nobody to ask: the engine plays on, the hold is timed
  if (!htWait && runner.stop() === 'HT') { runner.resume(); buildClips() }
  mode = 'story'
  tag.classList.remove('in'); moment.innerHTML = ''; clearNotice()
  $('.match').classList.add('story-on', 'halftime')
  $('.st-head b').textContent = tr('world.halfTime')
  $('.sb-clock b').textContent = tr('world.halfTimeShort'); $('.sb-half').textContent = ''
  later(() => { if (htHold > 0) view.setActive(false) }, 600)
}
/** the half-time hold is over (or dropped by a seek): the stats are headed as usual again */
function clearHalfTime() {
  htHold = 0; htWait = false
  $('.match').classList.remove('halftime')
  $('.st-head b').textContent = tr('world.matchStats')
}
function endHalfTime() {
  clearHalfTime()
  walk?.secondHalf()
}
/** THE TMO'S LOOK, ON A TABLET (2.0.0): while the officials check a grounding the
 *  top of the pitch says so, a broadcast plate with a pulse, from the moment the
 *  ball is down until the call. The call itself is the band, as ever. */
let tmoClip = -1, tmoAt = 0, tmoOn = false
const tmoFrom = (i: number) => { if (tmoClip !== i) { tmoClip = i; tmoAt = clipTimeline(clips[i].spec).land } return tmoAt }
function showTmo(on: boolean) {
  if (on === tmoOn) return
  tmoOn = on
  const el = $('.tmo')
  el.innerHTML = on ? `<div class="tmo-plate"><i class="tmo-dot"></i><b>${esc(labels.review)}</b><span class="tmo-bars"><i></i><i></i><i></i></span></div>` : ''
}
/** A BIG MOMENT ON A TABLET (2.0.0): the top bar lights in the scoring side's colour
 *  and the light runs across under it; a card does the same in yellow or red. The
 *  band itself is the phone's; this is only the frame round it. */
function bigMoment(kind: 'try' | 'kick' | 'yc' | 'rc', home: boolean) {
  if (!wideNow || !MOTION) return
  const m = $('.match')
  m.style.setProperty('--bm', kind === 'yc' ? '#f2c94c' : kind === 'rc' ? '#e5484d' : SC[home ? 'home' : 'away'])
  m.classList.remove('bm', 'bm-try', 'bm-kick', 'bm-card'); void m.offsetWidth
  m.classList.add('bm', kind === 'try' ? 'bm-try' : kind === 'kick' ? 'bm-kick' : 'bm-card')
  later(() => m.classList.remove('bm', 'bm-try', 'bm-kick', 'bm-card'), 2600)
}
let celebrated = -1
/** the moment is given: its lines, its score and its band */
function callMoment(i: number) {
  const c = clips[i], e = events[c.at], st = stops[i]
  note('call', { stop: st?.kind ?? null, stopLine: st?.line ?? null })
  showLines(Math.max(c.at, st?.line ?? -1))
  const ourHome = ctx.userSideId ? ctx.userSideId === mfx.homeId : fx.homeId === g.userClubId
  const lead = leadChange(c.at)
  if (c.spec.kind === 'try') {
    showTmo(false); bigMoment('try', c.spec.attackHome)
    celebrate(tr('world.bandTry').toLocaleUpperCase(), c.spec.attackHome === ourHome, { name: e?.playerName ?? undefined, min: e?.min, home: c.spec.attackHome,
      note: lead != null ? leadNote(lead) : undefined, lead: lead != null })
  } else if (st) {
    showTmo(false)
    stopNotice(st, e?.min ?? 0)
    // and the commentary reacts to it: a tackle that saved a try says so (the engine's
    // own line for it is a plain tackle, or none at all)
    if (st.kind === 'tackle' || st.say) {
      const named = st.name !== sideName(sideIdOf(st.home))
      const text = st.say ?? (named ? tr('world.saveTackle', { player: st.name }) : tr('world.saveTackleTeam', { team: st.name }))
      const fake = { min: e?.min ?? 0, type: 'SAVE', teamId: sideIdOf(st.home), text } as unknown as MatchEvent
      feedTo(feed, [lineRow(fake, -1000 - i, 'card glass key')])
    }
  } else if (c.spec.kind === 'kick' && lead != null && pointsOf(e)) {
    // a late kick that changes who leads gets its band too
    celebrate(tr(e.type === 'DG' ? 'world.kickDrop' : e.type === 'CON' ? 'world.kickCon' : 'world.kickPen'), c.spec.attackHome === ourHome,
      { name: e?.playerName ?? undefined, min: e?.min, home: c.spec.attackHome, note: leadNote(lead), kind: 'kick', lead: true })
    bigMoment('kick', c.spec.attackHome)
  }
  else if (c.spec.kind === 'kick' && pointsOf(e) && MOTION) {
    // a kick that goes over: the score lifts as the ball crosses, the line says who
    const sb = $('.sb-score')
    sb.classList.remove('pulse', 'pulse-lead'); void sb.offsetWidth; sb.classList.add('pulse')
  }
  // the crowd: a roar for a score or a stop when it is close and late, and up on
  // its feet for every other moment of a tight finish (a kick missed, a knock-on)
  if (tenseAt(c.at)) roarBurst = lead != null ? 3.2 : pointsOf(e) || st ? 2.2 : 1.4
}
function tick(now: number) {
  // a frame asked for before the screen was let go (the match switched to the classic
  // screen, or left) runs after dispose has emptied the root: it has nothing to draw
  if (!alive) return
  const realDt = Math.min(0.1, (now - lastNow) / 1000)
  // A TIGHT FINISH IS TOLD NO QUICKER THAN NORMAL, Fast too (finale.ts)
  const dt = realDt * finalePace(speedOf(), mode === 'clip' ? tenseAt(clips[ci]?.at ?? -1) : tenseAt(storyAt)); lastNow = now
  driveSky(minuteNow(), realDt)
  if (roarBurst > 0) { roarBurst -= dt; view.setRoar(roarBurst > 0 ? 1 : tenseAt(Math.max(0, shownTo)) ? 0.45 : 0) }
  if (!held) askAtStop()
  if (!paused && !held && !walk?.tick(dt)) {
    if (htHold > 0) {
      // HALF TIME (owner, 6 Dec 2026): the stats held on screen, then a cut to
      // the second-half kick-off with the sides already at their new ends; while
      // the manager has the half-time panel open the hold waits for him
      if (htWait) { if (runner.stop() !== 'HT') endHalfTime() }
      else { htHold -= dt; if (htHold <= 0) endHalfTime() }
    } else if (mode === 'story') {
      acc += dt
      // the closing minutes of a close game are told a little slower, each line given its moment
      if (acc >= lineHold(storyAt - 1) * (tenseAt(storyAt) ? FINALE_LINE : 1)) {
        acc = 0
        // the engine plays on as far as the story needs (runner.ts)
        // (six lines ahead: a try's build-up is up to three lines before it, and its moment
        // is only drawn once the two lines after it are played, so the pitch can come up
        // on the first line of the build-up, G5)
        // (not once an asked-for replacement has its stoppage: the story catches up, askAtStop)
        if (!askStopped()) playOn(storyAt + 6)
        const target = ci < clips.length ? entryOf(ci, storyAt) : events.length
        // THE ENDS CHANGE (owner, 6 Dec 2026): the first line of the second
        // half, told or played, waits for the second-half kick-off at the
        // other end (walkout.ts); the clips turn round with it (attacksRight)
        const next = storyAt < target ? storyAt : target
        if (!restarted && next > 0 && next < events.length && secondHalfAt(events[next].min) && !secondHalfAt(events[next - 1].min)) {
          restarted = true
          halfTime()
        } else if (storyAt < target) {
          // KEY MOMENTS (Match settings, 1.9.20's Highlights ticker): straight on to the
          // next line worth stopping on, or to the moment itself. The lines between are
          // still passed, so an injury among them stops the match as it would have
          const k = keyNow() ? nextKey(storyAt, target) : storyAt
          if (k > storyAt) {
            keySkips++
            // the stats, the score and the scoreboard as they stand at the last line passed over
            story(k - 1)
            storyAt = k
            // a sheet opened for a line passed over (an injury): the story waits on it
            if (touch?.busy()) { acc = 0 }
            else if (k < target && !halfAhead(k)) story(storyAt++)
            else acc = STEP
          } else story(storyAt++)
        } else if (ci < clips.length) enterClip(ci, storyAt)
        // the first half is told and the engine waits at half time: the hold, and the panel over it
        else if (!restarted && runner.stop() === 'HT') { restarted = true; halfTime() }
        // everything played has been told: the match waits on the manager (touchline.ts)
        else if (touch?.atStop(runner.stop())) { /* paused until he answers */ }
        else if (runner.stop() === 'FT') walk?.fullTime()   // full time: off to the tunnel, then round again
      }
    } else {
      const c = clips[ci]
      if (hold > 0) {
        hold -= dt
        if (hold <= 0) {
          storyAt = c.at + 1; ci++
          // straight on to the next moment when nothing happens in between (a try, then its kick)
          if (ci < clips.length && clips[ci].at <= storyAt) enterClip(ci)
          else enterStory()
        }
      } else {
        t += dt * CLIP_RATE
        // THE TRY IS GIVEN WHEN IT IS GROUNDED (owner, 5 Dec: "tries are scored
        // and it takes a while for the referee to confirm"): the call, the score
        // and the line go up as the ball is put down, or after the TMO's look
        // where there is one (the clip's banner time), not when the clip ends
        const given = givenOf(ci), end = endOf(ci)
        showTmo(wideNow && c.spec.reviewLine != null && t >= tmoFrom(ci) && t < given)
        if (t >= given && celebrated !== ci) {
          celebrated = ci
          callMoment(ci)
        }
        if (t >= end) {
          t = end; hold = momentHold(tenseAt(c.at))
          showLines(c.at)
        } else if (t > 0.05 && t < given) showLines(revealTo(ci, t))
        // (a stop's own line arrives with its band, not before)
      }
      if (mode === 'clip') view.setFrame(toFrame(clips[Math.min(ci, clips.length - 1)].spec, t))
    }
  }
  const hud = root.querySelector<HTMLElement>('.hud')
  if (hud && Math.floor(now / 500) !== Math.floor((now - 16) / 500)) {
    const ft = (window as unknown as { __ft?: number[] }).__ft ?? []
    ft.push(...view.takeFrameTimes()); (window as unknown as { __ft?: number[] }).__ft = ft.slice(-240)
    const s = [...ft].sort((a, b) => a - b), p = (x: number) => s[Math.floor(s.length * x)] ?? 0
    hud.textContent = `frame ${p(0.5).toFixed(1)} ms · p95 ${p(0.95).toFixed(1)} ms · clips ${clips.length}`
  }
  if (alive) requestAnimationFrame(tick)
}
requestAnimationFrame(tick)

// ---- THE SPEED CHECK: ten seconds of real frames on this phone, then a plain
// verdict Craig can screenshot. 60 frames a second is smooth; under 40 the
// lighter mode is offered. ----
if (o.testPage) {
  const chip = document.createElement('div')
  chip.className = 'speed glass'
  chip.textContent = 'Checking speed on this phone…'
  // over the ad row, so the commentary band and the pitch above it never move for it
  $('.match').appendChild(chip)
  const gpu = (() => {
    try {
      const gl = view.canvas.getContext('webgl2')
      const ext = gl?.getExtension('WEBGL_debug_renderer_info')
      return ext && gl ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : 'graphics unknown'
    } catch { return 'graphics unknown' }
  })()
  // measured over the pitch only, from the first moment it is up. ONLY REAL FRAMES
  // (owner's phone, 6 Dec 09:46: "Struggling: 0 fps" straight after load, 120 fps on
  // the next): a page that is hidden draws nothing, so ten seconds of wall clock could
  // hold no frames at all. The time while hidden is thrown away, a gap of half a second
  // or more is not a frame, and the verdict waits for ten seconds of frames actually drawn.
  const WANT_MS = 10000, MIN_FRAMES = 120
  const begin = () => later(() => {
    view.takeFrameTimes()
    const ft: number[] = []
    let drawn = 0
    const poll = window.setInterval(() => {
      const got = view.takeFrameTimes()
      if (document.visibilityState === 'hidden') return
      for (const x of got) if (x > 0 && x < 500) { ft.push(x); drawn += x }
      if (drawn < WANT_MS || ft.length < MIN_FRAMES) return
      window.clearInterval(poll)
      const s = [...ft].sort((a, b) => a - b)
      const med = s[Math.floor(s.length / 2)] ?? 0, p95 = s[Math.floor(s.length * 0.95)] ?? 0
      const fps = med ? Math.round(1000 / med) : 0
      const slow = ft.filter(x => x > 33.4).length / Math.max(1, ft.length)
      const verdict = fps >= 55 && slow < 0.05 ? 'Smooth' : fps >= 40 ? 'Fine' : 'Struggling'
      chip.innerHTML = `<b>${verdict}: ${fps} fps</b><span>${Math.round(slow * 100)}% slow frames · p95 ${p95.toFixed(0)} ms${LITE ? ' · lite' : ''}</span><span>${screen.width}×${screen.height} @${devicePixelRatio} · ${gpu}</span>` +
        (verdict === 'Struggling' && !LITE ? '<button type="button">Try lite mode</button>' : '') + '<button type="button" class="x" aria-label="Close">×</button>'
      chip.querySelector('button:not(.x)')?.addEventListener('click', () => { q.set('lite', '1'); location.search = q.toString() })
      chip.querySelector('.x')!.addEventListener('click', () => chip.remove())
    }, 500)
    undo.push(() => window.clearInterval(poll))
  }, 1500)
  // skip straight to the first moment, so the check is not waiting on the commentary
  later(() => { if (mode === 'story' && !walk?.busy() && !touch?.busy() && htHold <= 0) while (ci >= clips.length && !runner.stop()) playOn(events.length + 20)
    if (mode === 'story' && ci < clips.length && !walk?.busy() && !touch?.busy() && htHold <= 0) { storyAt = clips[ci].at; story(storyAt - 1); enterClip(ci) } begin() }, 2500)
}

// THE SETTINGS PUCK: the game's match settings, or for the test page every day on the same match
if (o.onSettings) { const f = o.onSettings; $('[data-act=settings]').addEventListener('click', () => f()) }
else if (o.testPage) {
  const DAYS: [LightLook, string][] = [['', 'This match'], ['summer', 'Summer'], ['autumn', 'Autumn'], ['sun', 'Spring evening'], ['frost', 'Winter dusk'], ['snow', 'Snow'], ['wet', 'Rain'], ['flood', 'Night']] as never
  const sheet = document.createElement('div'); sheet.className = 'sheet glass'
  const GROUNDS: [string, string][] = [['', `This club (${TIER_WORD[tierOf(homeClub.capacity)]})`], ['1500', TIER_WORD[1]], ['4000', TIER_WORD[2]], ['7000', TIER_WORD[3]], ['12000', TIER_WORD[4]], ['20000', TIER_WORD[5]], ['62000', TIER_WORD[6]]]
  const PITCH_W: [string, string][] = [['', 'On the day'], ['pristine', 'Pristine'], ['good', 'Good'], ['worn', 'Worn'], ['muddy', 'Muddy'], ['artificial', 'Artificial']]
  const opt = (key: string, list: [string, string][]) => list.map(([k, w]) => `<button data-k="${key}" data-v="${k}" class="${(q.get(key) ?? '') === k ? 'on' : ''}">${w}</button>`).join('')
  sheet.innerHTML = `<b>Match day</b><span>The game picks all three from the club, the week and the weather. Try others:</span>` +
    `<em>Day</em><div class="days">${opt('look', DAYS)}</div><em>Ground</em><div class="days">${opt('cap', GROUNDS)}</div><em>Pitch</em><div class="days">${opt('pitch', PITCH_W)}</div>`
  root.querySelector('.match')!.appendChild(sheet)
  $('[data-act=settings]').addEventListener('click', () => sheet.classList.toggle('open'))
  sheet.querySelectorAll<HTMLButtonElement>('[data-k]').forEach(b => b.addEventListener('click', () => {
    const k = b.dataset.k!, v = b.dataset.v!
    if (v) q.set(k, v); else q.delete(k)
    location.search = q.toString()
  }))
}
const playBtn = $('[data-act=pause]')
const setPaused = (p: boolean) => { paused = p; playBtn.innerHTML = p ? ICONS.play : ICONS.pause; playBtn.classList.toggle('stopped', p); playBtn.setAttribute('aria-label', p ? 'Play' : 'Pause') }
// Play answers the touchline first: at half time it restarts the match, and a
// call that is the manager's to make stays on screen (touchline.ts onPlay)
playBtn.addEventListener('click', () => { if (touch?.onPlay()) return; setPaused(!paused) })
// SKIP GOES TO THE NEXT BREAK (Craig, 21 Dec 2026: "it should fast forward to
// half time, 60 and then full time", as 1.9's match screen did, store
// skipToBreak). Kickable penalties on the way are the assistant's (posts), as
// they were there; his own man going down still stops it, as that pick is his.
// A timed half-time hold cuts to the second-half kick-off.
// NOT PAST A TIGHT FINISH UNLESS HE MEANS IT (Craig, 21 Dec, finale.ts): Skip
// stops where the last ten minutes within seven start, the kicks at goal in
// them left to the manager, and inside the finish a first tap asks and a second
// within a few seconds goes on to full time.
let skipArmed = -Infinity
root.querySelector('[data-act=speed]')!.addEventListener('click', () => {
  if (walk?.skip() || touch?.busy()) return
  if (htHold > 0) { if (!htWait) endHalfTime(); return }
  if (mode !== 'story' && mode !== 'clip') return
  const from = mode === 'clip' ? Math.min(storyAt, clips[ci]?.at ?? storyAt) : storyAt
  const inFinale = from > 0 && tenseAt(from - 1)
  if (inFinale && performance.now() - skipArmed > SKIP_CONFIRM_MS) {
    skipArmed = performance.now()
    showTag(tr('world.skipFinale'), events[from - 1]?.min ?? 0)
    note('skipArm', { line: from })
    return
  }
  skipArmed = -Infinity
  const ahead = () => !inFinale && skipStop(from, events.length, tenseAt) < events.length
  for (let guard = 0; guard < 4000 && !ahead(); guard++) {
    const s = runner.stop()
    if (s === 'decision') { runner.decide('posts'); continue }
    if (s) break
    playOn(events.length + 1)
  }
  buildClips()
  if (mode === 'clip') enterStory()
  const to = inFinale ? events.length : skipStop(from, events.length, tenseAt)
  storyAt = to
  const c = clips.findIndex(x => x.at >= to)
  ci = to >= events.length || c < 0 ? clips.length : c
  restarted = restarted || secondHalfAt(events[storyAt - 1]?.min ?? 0)
  story(storyAt - 1)
})
// THE TOUCHLINE (touchline.ts): the penalty call, half time, the hour, the squad
let touch: Touchline | undefined = undefined
/** a replacement asked for in play, waiting on the next stoppage (below) */
let subAsk = false
let toldOver = false
function fullTimeTold() { return $('.match').classList.contains('fulltime') || storyAt > ftLine() }
touch = createTouchline({ g, runner, actions: o.actions, match: $('.match'), pause: setPaused, changed: () => { buildClips(); touch?.status() }, waiting: () => subAsk, over: () => fullTimeTold(), askSquad: () => squadTap(true), flow: flowPanel })
// the match menu: the game's own (line-ups, the room, who did what)
/** PLAY ON TO THE STOPPAGE (1.9.21, store toStoppage; feedback of 8 Dec 2026:
 *  "if you make a change before, you already know who gets the yellow"). The
 *  engine plays a tick at a time and stays a few lines ahead of the story, and
 *  the squad sheet and the match menu read the engine: a card not yet told was
 *  already on the sheet. Opening either tells the rest of what has been played
 *  first, as a referee plays on to the next stoppage, so every change is made
 *  with the engine and the story at the same minute (and the dice are stirred
 *  from there, match/day.ts stirDice). One of his men going down stops it
 *  there, so the injury sheet opens as it always has; the half-time whistle
 *  stops it too. A moment on the pitch passed over is not drawn, as 1.9.21's
 *  ticker drops its clip; a moment already playing is left to finish. */
function toStoppage() {
  if (mode !== 'story' || htHold > 0 || walk?.busy() || touch?.busy()) return
  let to = events.length
  for (let i = storyAt; i < events.length; i++) {
    if (halfAhead(i)) { to = i; break }
    const e = events[i]
    if (e.type === 'INJ' && e.teamId === ctx.userSideId) { to = i + 1; break }
  }
  if (to <= storyAt) return
  storyAt = to
  story(storyAt - 1)
  while (ci < clips.length && clips[ci].at < storyAt) ci++
}
if (o.onMenu) { const f = o.onMenu; $('[data-act=menu]').addEventListener('click', () => { toStoppage(); f() }) }
/** REPLACEMENTS AT A STOPPAGE (Craig, 15 Dec 22:35: "Substitutions should wait for a
 *  stoppage in play. You shouldn't be able to make a sub while the pitch is shown";
 *  release2 subsAtStoppage). The ball is dead when the story rests on a line that
 *  stops the game (game/stoppage.ts) with no moment on the pitch, at half time and
 *  whenever a sheet is up: there the bench opens at once, as in 1.9.21. Anywhere else
 *  a tap on Squad is an ask: the status line says the changes come at the next
 *  stoppage and the match plays on (a paused one starts again). Once a line that stops
 *  the game has been told, the engine plays no further and the story tells what has
 *  already been played, so no line is skipped and nothing is known early, and the
 *  bench opens there with the match held (the sheet holds it, touchline.ts show).
 *  A second tap takes the ask back. (subAsk is declared with the touchline, which
 *  reads it as it is made.) */
let askAt = -1
const deadBall = () => mode === 'story' && !walk?.busy() && (storyAt <= 0 || isStoppage(events[storyAt - 1]))
/** a line that stops the game has been told since the ask */
const askStopped = () => { if (!subAsk) return false; for (let i = Math.max(0, askAt); i < Math.min(storyAt, events.length); i++) if (isStoppage(events[i])) return true; return false }
function showAsk() {
  const puck = $('[data-act=squad]')
  puck.classList.toggle('asked', subAsk)
  puck.setAttribute('aria-label', tr(subAsk ? 'mstatus.subsWaitAria' : 'matchday.squadTitle'))
  touch?.status()
}
function openBench() { toStoppage(); touch?.openSquad() }
/** a tap on Squad, or on the assistant's note about a tiring man (`keep`: the note
 *  only ever asks, it never takes an ask back). Every way in to the bench in play
 *  comes through here (QA E3: the note used to open it at once, mid-phase). */
function squadTap(keep = false) {
  if (o.subsAtStoppage && !touch?.busy() && htHold <= 0 && !deadBall()) {
    if (keep && subAsk) return
    subAsk = !subAsk
    askAt = storyAt
    if (subAsk && paused) setPaused(false)
    showAsk()
    return
  }
  if (subAsk) { subAsk = false; showAsk() }
  openBench()
}
$('[data-act=squad]').addEventListener('click', () => squadTap())
/** each frame: an ask waiting on the ball going dead (a sheet of the match's own, half
 *  time or an injury, answers it: each has the replacements in it) */
function askAtStop() {
  const over = fullTimeTold()
  if (over !== toldOver) { toldOver = over; if (over && subAsk) { subAsk = false; showAsk() } touch?.status() }
  if (!subAsk) return
  if (touch?.busy() || htHold > 0) { subAsk = false; showAsk(); return }
  if (mode !== 'story' || walk?.busy() || !askStopped() || storyAt < events.length) return
  subAsk = false; showAsk()
  openBench()   // the sheet holds the match until it is closed (touchline.ts show)
}
$('.st-react').addEventListener('click', ev => {
  if (!(ev.target as HTMLElement).closest('[data-act=pre-seen]')) return
  preSeen = true; showReactions(storyAt)
})
story(storyAt); enterStory()
// A TEST gets the anthems and any challenge: a fixture between two nations, or ?intl=NZL-ENG to preview one
const intl = previewIntl(q.get('intl'), view, [hName, aName], [hDot, aDot])
  ?? (!g.clubs[mfx.homeId] && !g.clubs[mfx.awayId] ? { home: mfx.homeId, away: mfx.awayId } : null)
// and the stats panel names the two nations too, not the clubs underneath
if (INTL_CODES) { $('.st-head .h').textContent = hName.textContent; $('.st-head .a').textContent = aName.textContent }
// the names are the nations' now: fit them again (fitNames, above)
namesAt = -1; fitNames()
walk = createWalkout({
  match: $('.match'), view, events, homeId: mfx.homeId, intl, gender: q.has('women') || g.gender === 'w' ? 'w' : 'm',
  names: { home: hName.textContent ?? '', away: aName.textContent ?? '' }, colours: TC ? SC : intl?.colours ?? { home: SC.home, away: SC.away },
  bands: TC ? { home: TC.home.fill, away: TC.away.fill } : undefined,
  // the kick-off line-up is drawn over a frame; before the first moment is played there is no
  // clip to borrow one from, so a still one: the ball on the halfway spot, nobody down
  kickoff: () => clips.length ? toFrame(clips[Math.min(ci, clips.length - 1)].spec, 0)
    : { ball: { x: 47, y: 35 }, lift: 0, ref: { x: 52, y: 44 }, home: [], away: [], carrier: -1, down: new Array<number>(30).fill(0), aloft: new Array<number>(30).fill(0) },
  lineups: o.startLineups, finals: { home: ctx.home.lineup, away: ctx.away.lineup },
  // read as the match is played: the engine makes each map at the side's first change
  onAt: { get home() { return ctx.home.onAt }, get away() { return ctx.away.onAt } },
  enterStory, onLoop: () => { clearHalfTime(); ci = 0; storyAt = 0; shownTo = -1; restarted = false; finaleCalled = false },
  onFullTime: o.onFullTime,
})
if (!q.has('minute') && !o.from) walk.start()
driveSky(minuteNow(), 0, true)

// THE RAIN, FALLING (owner, 5 Dec: "rain is just lines, research how to make
// this feel more damp"). Drops in three depths: far ones short, faint and slow,
// near ones long, soft and quick, all slanted by the wind and thinned out at
// the top of the screen where the sky is. With the mist low over the ground,
// the sheen on the grass and the rings where drops land (view.ts setRain), the
// wet is in the air and on the pitch, not a pattern laid over the picture.
{
  const cv = $('.rain') as unknown as HTMLCanvasElement
  const c2 = cv.getContext('2d')!
  type Drop = { x: number; y: number; z: number }
  const drops: Drop[] = Array.from({ length: 320 }, () => ({ x: Math.random(), y: Math.random(), z: Math.random() }))
  // THREE DEPTHS, ONE STROKE EACH (review M-7): far, middle and near drops are
  // each gathered into one path with one colour and one width, so a downpour
  // is three draw calls a frame, not one per drop
  const BANDS = 3
  let last = performance.now()
  const paint = (now: number) => {
    if (!alive) return
    requestAnimationFrame(paint)
    const dt = Math.min(0.05, (now - last) / 1000); last = now
    if (cv.style.display === 'none' || rainNow <= 0.05) return
    const W = cv.clientWidth, H = cv.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1)
    if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr) }
    c2.setTransform(dpr, 0, 0, dpr, 0, 0)
    c2.clearRect(0, 0, W, H)
    const slant = 0.18 + 0.35 * (windShown > 0 ? windShown : 0)
    const n = Math.round(drops.length * Math.min(1, 0.25 + rainNow))
    c2.lineCap = 'round'
    for (let band = 0; band < BANDS; band++) {
      const z = (band + 0.5) / BANDS
      c2.strokeStyle = `rgba(214,226,234,${((0.08 + 0.22 * z) * Math.min(1, 0.4 + rainNow)).toFixed(3)})`
      c2.lineWidth = 0.6 + z * 1.1
      c2.beginPath()
      for (let i = 0; i < n; i++) {
        const d = drops[i]
        if (Math.min(BANDS - 1, Math.floor(d.z * BANDS)) !== band) continue
        const sp = 0.9 + d.z * 1.6                 // screens a second
        d.y += sp * dt; d.x += sp * dt * slant * 0.3
        if (d.y > 1.05) { d.y = -0.05; d.x = Math.random() }
        if (d.x > 1.05) d.x -= 1.1
        const len = 10 + d.z * 26, x = d.x * W, y = d.y * H
        c2.moveTo(x, y); c2.lineTo(x - len * slant, y - len)
      }
      c2.stroke()
    }
  }
  requestAnimationFrame(paint)
  // a chosen Rain preview rains from the start
  if (q.get('look') === 'wet') { rainNow = 0.75; view.setRain(0.75); $('.mist').style.opacity = '0.6' }
}

// for the speed check and screenshots
if (o.testPage) Object.assign(window, {
  __world: {
    // what a probe reads about the whole match has the assistant play the rest first (whole)
    view, get clips() { whole(); return clips.length }, get events() { whole(); return events.length }, kits,
    /** the first line of the second half */
    get firstSecond() { whole(); return events.findIndex(e => secondHalfAt(e.min)) },
    get kinds() { whole(); return clips.map(c => c.spec.kind) }, get lens() { whole(); return clips.map(c => c.len) }, get ats() { whole(); return clips.map(c => c.at) },
    /** whose moment each clip is, and which way it runs on the picture (the ends change at half time) */
    get homeAtt() { whole(); return clips.map(c => c.spec.attackHome) }, get right() { whole(); return clips.map(c => attacksRight(c.spec)) },
    frameOf: (i: number, time: number) => { whole(); return toFrame(clips[i].spec, time) },
    /** a kick at goal: the time the ball reaches the goal line, and how it ends */
    kickCross: (i: number) => { whole(); const s = clips[i].spec; return s.kind !== 'kick' ? null : { t: 0.9 + goalFlightTime(s.finish, attacksRight(s), s.kickEnd ?? (s.kickGood ? 'good' : 'wide'), s.endLine, POST_HALF), end: s.kickEnd, from: s.finish } },
    showLines: (i: number) => { shownTo = -1; showLines(i) },
    seek: (i: number, time: number) => {
      whole()
      walk?.cancel(); clearHalfTime()
      enterClip(i % clips.length); t = time; tag.classList.remove('in'); view.setFrame(toFrame(clips[ci].spec, t)); driveSky(minuteNow(), 0, true)
      // the scorebug and the screens as they stand at that point of the moment
      const c = clips[ci], given = givenOf(ci)
      if (t >= given) { shownTo = -1; showLines(c.at) }   // before that the feed stays clear, as in play
    },
    sponsors: SPONSORS,
    story: (i: number) => { whole(); walk?.cancel(); clearHalfTime(); mode = 'story'; storyAt = i
      // the next moment and the half as they stand at that line, so play carries on from there
      { const c = clips.findIndex(x => x.at >= i); ci = c < 0 ? clips.length : c; restarted = secondHalfAt(events[Math.min(i, events.length - 1)].min) } story(i); $('.match').classList.add('story-on'); driveSky(minuteNow(), 0, true) },
    /** hold the sky at a playing minute whatever is on screen (null lets it follow the match again) */
    minute: (m: number | null) => { pinned = m; driveSky(minuteNow(), 0, true) },
    plan, mudAt, timeline: TIMELINE, get minutes() { whole(); return clips.map(c => events[c.at]?.min ?? 0) },
    pause: (p: boolean) => setPaused(p),
    look: (l: LightLook) => { view.setLook(l); $('.sky').style.background = backdropCss(l); const m = $('.match'); m.className = `match look-${l}` },
    day,
    celebrate, crest: (home: boolean, size = 44) => crestOf(home ? homeClub : awayClub, size),
    /** pose the walk-out or full time at t seconds (pause first) */
    // each posed as play reaches it: the scorebug, the possession and the ground's screens
    // nil-nil at the walk-out and at the last line of the match at full time, then the
    // scene itself (which puts Kick-off or FT on the clock)
    walkout: (t: number) => {
      setScore(0, 0); showPossession(-1)
      view.setScore(hName.textContent ?? '', aName.textContent ?? '', 0, 0, 0); walk?.at('walkout', t)
    },
    fulltime: (t: number) => { whole(); const last = events.length - 1; shownTo = -1; showLines(last); showPossession(last); walk?.at('fulltime', t) },
    /** pose the second-half kick-off at t seconds (pause first): from the last
     *  first-half moment's last frame, the score as it stood at half time */
    restart: (t: number) => {
      whole()
      let ht = events.length - 1
      while (ht > 0 && secondHalfAt(events[ht].min)) ht--
      shownTo = -1; showLines(ht); showPossession(ht); restarted = true; clearHalfTime()
      if (!walk?.busy()) {
        const last = [...clips].reverse().find(c => c.at <= ht)
        if (last) view.setFrame(toFrame(last.spec, last.len))
      }
      walk?.at('restart', t)
    },
    subs: () => walk?.subs(),
    /** THE TOUCHLINE FOR PROBES (2.0 parity): what the match is waiting on, the
     *  call answered as a tap would answer it, and the lines told from i on */
    touch: {
      stop: () => runner.stop(),
      busy: () => !!touch?.busy(),
      at: () => storyAt,
      decide: (c: 'posts' | 'corner' | 'tap') => document.querySelector<HTMLButtonElement>(`[data-pen="${c}"]`)?.click(),
      lines: (from: number) => events.slice(from).map(e => ({ min: e.min, type: e.type, team: e.teamId, text: e.text, k: e.k })),
      length: () => events.length,
      /** the story jumps to the end of what is played (the next call comes up at once) */
      toStop: () => { walk?.cancel(); while (!runner.stop()) playOn(events.length + 20); mode = 'story'; storyAt = events.length; ci = clips.length; restarted = restarted || secondHalfAt(events[storyAt - 1]?.min ?? 0); story(storyAt - 1); $('.match').classList.add('story-on') },
      energy: () => { const mine = ctx.home.teamId === ctx.userSideId ? ctx.home : ctx.away; return [...mine.onPitch].map(id => ({ id, e: Math.round(mine.energy.get(id) ?? 0) })) },
      subsUsed: () => ctx.subsUsed,
    },
    /** hold the half-time stats (pause first): the story at the last first-half line */
    halftime: () => {
      whole(); walk?.cancel()
      let ht = events.length - 1
      while (ht > 0 && secondHalfAt(events[ht].min)) ht--
      storyAt = ht + 1; story(ht); restarted = true; halfTime()
    },
    /** the moment's band as play gives it (pause and seek first) */
    callMoment: (i: number) => callMoment(i),
    /** when the moment is given (its band and its lines), in clip seconds */
    givenAt: (i: number) => { whole(); return givenOf(i) },
    /** where the pitch hands back to the story, in clip seconds */
    endAt: (i: number) => { whole(); return endOf(i) },
    /** what the screen said and when (note) */
    feedLog: () => feedLog.splice(0),
    /** each line's minute, type, side, text and key, and each moment's own facts, for the probe */
    facts: () => ({ events: events.map(e => ({ min: e.min, type: e.type, team: e.teamId, text: e.text, k: e.k, pts: pointsOf(e) })), homeId: mfx.homeId, awayId: mfx.awayId,
      tc: { home: tcOf('home'), away: tcOf('away') },
      clips: clips.map((c, i) => ({ at: c.at, kind: c.spec.kind, attackHome: c.spec.attackHome, secondHalf: !!c.spec.secondHalf, right: attacksRight(c.spec), stop: stops[i]?.kind ?? null, stopLine: stops[i]?.line ?? null, given: givenOf(i), end: endOf(i), kickEnd: c.spec.kickEnd ?? (c.spec.kind === 'kick' ? (c.spec.kickGood ? 'good' : 'wide') : null) })) }),
    get stops() { whole(); return stops.map(x => x && { ...x }) }, get tights() { whole(); return [...tights] },
    /** line indexes where the game is close and late */
    get tense() { whole(); return events.map((_, i) => tenseAt(i)) },
    roar: (r: number) => view.setRoar(r),
  },
})

// THE GAME'S PROBES (scripts/live3dprobe.mjs): what the match is waiting on, how far
// the story has got, and the story jumped to the next stop (the next call comes up at once)
if (o.probe) {
  const w = window as unknown as { __match3d?: unknown }
  w.__match3d = {
    stop: () => runner.stop(),
    at: () => storyAt,
    length: () => events.length,
    mode: () => mode,
    /** the ball is dead now (the Squad puck opens the bench at once), and line i stops the game (scripts/subsstopprobe.mjs) */
    dead: () => deadBall(),
    stopLine: (i: number) => isStoppage(events[i]),
    busy: () => !!touch?.busy() || !!walk?.busy(),
    half: () => htHold > 0,
    toStop: () => { walk?.cancel(); while (!runner.stop()) playOn(events.length + 20); clearHalfTime(); mode = 'story'; storyAt = events.length; ci = clips.length; restarted = restarted || secondHalfAt(events[storyAt - 1]?.min ?? 0); story(storyAt - 1); $('.match').classList.add('story-on') },
    clips: () => clips.length,
    keySkips: () => keySkips,
    /** the kinds of moment drawn so far (the highlight level decides them) */
    kinds: () => clips.map(c => c.spec.kind),
    feedLog: () => feedLog.splice(0),
    facts: () => ({ events: events.map(e => ({ min: e.min, type: e.type, team: e.teamId, text: e.text, k: e.k, pts: pointsOf(e) })), homeId: mfx.homeId, awayId: mfx.awayId,
      tc: { home: tcOf('home'), away: tcOf('away') },
      clips: clips.map((c, i) => ({ at: c.at, kind: c.spec.kind, attackHome: c.spec.attackHome, secondHalf: !!c.spec.secondHalf, right: attacksRight(c.spec), stop: stops[i]?.kind ?? null, stopLine: stops[i]?.line ?? null, given: givenOf(i), end: endOf(i), kickEnd: c.spec.kickEnd ?? (c.spec.kind === 'kick' ? (c.spec.kickGood ? 'good' : 'wide') : null) })) }),
  }
  undo.push(() => { delete w.__match3d })
}

return {
  pause: (p: boolean) => { held = p },
  paused: () => paused || held || !!touch?.busy(),
  told: () => toldCtx(TKL, ctx, shownTo),
  dispose: () => {
    if (!alive) return
    alive = false
    for (const f of undo.splice(0)) { try { f() } catch { /* already gone */ } }
    root.innerHTML = ''
  },
}
}
