// The opposing coach (four pillars, pillar 2): the anti-exploit engine.
//
// Until now every AI dugout played its philosophy every week, forever. That
// is the exploit: find the one plan that beats a static league and run it
// until May. This module gives some of those dugouts eyes.
//
// Three archetypes, assigned deterministically from the club id, so a given
// save always faces the same characters:
//   STUBBORN (~45%)  reads nothing. Plays its philosophy. The control group,
//                    and the reason varied play is a choice rather than a tax.
//   ANALYST  (~35%)  reads your last three to five matches and shifts its
//                    STARTING plan toward the counter to your habit.
//   REACTIVE (~20%)  reads the match in front of it and changes the picture
//                    from the touchline, at most twice.
//
// STREAM DISCIPLINE, the rule everything here obeys: not one rng draw. Every
// adjustment is a deterministic multiplier layered onto unit ratings via the
// same layer() the referee and the team talks use. In a fresh world the
// tendency window is empty and every dial sits at 50, so nothing here fires
// and the fingerprint reads the exact game it was calibrated on - the
// analyst only wakes when a real manager leans on the dials.
import { mgrReputation, type GameState } from './model'
import { lineupFor, teamUnits } from './match/selection'
import { hashString, mulberry32 } from './rng'
import { tendencyProfile, type TendencyProfile } from './tendency'
import { COUNTER } from './philosophy'
import { DEF_PRESET, DEF_STYLES, MATCHUP, PH_STYLES, stylesOf, type AtkStyle, type DefStyle } from './styles'

export type Archetype = 'stubborn' | 'analyst' | 'reactive'

/**
 * How likely a dugout is to be each archetype, as a function of club stature.
 *
 * Design review, wave 2: "the best dugouts read you fastest" - the counter-
 * adaptation pillar already existed but every club drew from the same urn, so
 * a National One minnow was exactly as likely to field an analyst as Toulouse.
 * Tying the mix to reputation makes the climb up the leagues a climb into
 * sharper opposition, which is the difficulty curve the design review asked
 * for and the one this game never had: not bigger numbers, smarter minds.
 *
 * A straight line in rep between the two ends of the real club pool (measured
 * 38..93 across every league), clamped past either end. The endpoints are
 * chosen so they still sum to 1 with no renormalising:
 *   rep 38 (the weakest club in the game): 85% stubborn, 10% analyst, 5% reactive
 *   rep 93 (the strongest):                 8% stubborn, 46% analyst, 46% reactive
 * A rep-86 Premier Division giant sits at roughly 18/41/41 - the "almost
 * exclusively" a sharp dugout the review called for, without a discontinuity
 * anywhere the manager could feel as a cliff-edge.
 */
function archetypeWeights(rep: number): { stubborn: number; analyst: number; reactive: number } {
  const t = Math.max(0, Math.min(1, (rep - 38) / (93 - 38)))
  const lerp = (a: number, b: number) => a + (b - a) * t
  return { stubborn: lerp(0.85, 0.08), analyst: lerp(0.10, 0.46), reactive: lerp(0.05, 0.46) }
}

/** Which kind of coach lives in this dugout. Hash of the club id: different
 *  across clubs, no rng consumed, and stable while the club's standing holds.
 *  Not for the whole save: `rep` weights the odds (archetypeWeights), so a
 *  club that climbs or falls far enough can find a different kind of coach in
 *  its dugout, which is what a club that has changed does. Pass the club's
 *  actual reputation; callers
 *  with no club record (a Test dugout) fall back to a strong-club default,
 *  because international rugby is the pinnacle and should be read sharply. */
export function archetypeOf(clubId: string, rep = 78): Archetype {
  const r = mulberry32(hashString(`${clubId}:dugout`))()
  const w = archetypeWeights(rep)
  return r < w.stubborn ? 'stubborn' : r < w.stubborn + w.analyst ? 'analyst' : 'reactive'
}

/** The dial-to-unit coefficient table. MUST MATCH applyModifiers in
 *  matchEngine.ts term for term - the analyst's shift is "move the dials
 *  toward the counter", expressed as the ratio between the shifted and the
 *  unshifted dial factor so it can be layered without touching the club's
 *  saved tactic. If applyModifiers gains or changes a term, change it here
 *  in the same commit. */
const f = (v: number) => (Number.isFinite(v) ? Math.max(0, Math.min(100, v)) - 50 : 0) / 50
function dialFactor(unit: 'attack' | 'scrum' | 'breakdown' | 'kicking' | 'defence' | 'tempo',
  d: { style: number; tempo: number; kicking: number; aggression: number }): number {
  switch (unit) {
    case 'attack': return 1 + f(d.style) * 0.06 + f(d.tempo) * 0.05 - f(d.kicking) * 0.035
    case 'scrum': return 1 - f(d.style) * 0.05
    case 'breakdown': return 1 + f(d.aggression) * 0.06 - f(d.style) * 0.03 - f(d.kicking) * 0.02
    case 'kicking': return 1 + f(d.kicking) * 0.1
    case 'defence': return 1 - f(d.tempo) * 0.03
    case 'tempo': return 1 + f(d.tempo) * 0.22
  }
}

interface AnalystShift {
  /** multiplier per unit, ready for layer() */
  layers: Partial<Record<'attack' | 'scrum' | 'breakdown' | 'kicking' | 'defence' | 'tempo', number>>
  /** how far toward the counter the plan moved, 0..0.45 */
  pull: number
  pattern: NonNullable<TendencyProfile['pattern']>
}

/** The analyst's homework: shift the AI side's starting plan toward the
 *  counter to the user's habit. Three things bound it, and all three matter:
 *  predictability (varied play is genuinely unreadable), the club's own
 *  analysis department (a National 1 dugout is not Toulouse's), and a hard
 *  ceiling - it can never fully mirror you. */
export function analystShift(state: GameState, clubId: string): AnalystShift | null {
  if (archetypeOf(clubId, state.clubs[clubId]?.rep ?? 78) !== 'analyst') return null
  const prof = tendencyProfile(state)
  if (!prof || !prof.pattern) return null
  const counter = COUNTER[prof.pattern]
  if (!counter) return null
  const club = state.clubs[clubId]
  if (!club) return null
  const skill = Math.max(0.5, Math.min(0.95, club.rep / 100))
  const pull = prof.predictability * skill * 0.45
  if (pull < 0.05) return null
  const own = club.tactic
  const shifted = {
    style: own.style + (counter.dials.style - own.style) * pull,
    tempo: own.tempo + (counter.dials.tempo - own.tempo) * pull,
    kicking: own.kicking + (counter.dials.kicking - own.kicking) * pull,
    aggression: own.aggression + (counter.dials.aggression - own.aggression) * pull,
  }
  const layers: AnalystShift['layers'] = {}
  for (const u of ['attack', 'scrum', 'breakdown', 'kicking', 'defence', 'tempo'] as const) {
    const ratio = dialFactor(u, shifted) / dialFactor(u, own)
    if (Math.abs(ratio - 1) > 0.0005) layers[u] = ratio
  }
  return Object.keys(layers).length ? { layers, pull, pattern: prof.pattern } : null
}

/** The user's loudest current habit, for the reactive coach's live read. */
export function loudestDial(t: { style: number; tempo: number; kicking: number; aggression: number }): { dial: 'style' | 'tempo' | 'kicking' | 'aggression'; v: number } | null {
  const list = (['style', 'tempo', 'kicking', 'aggression'] as const)
    .map(dial => ({ dial, v: t[dial] }))
    .sort((a, b) => Math.abs(b.v - 50) - Math.abs(a.v - 50))
  return Math.abs(list[0].v - 50) >= 20 ? list[0] : null
}

/** Repetition fatigue (pillar 2's physical half): a high-intensity habit -
 *  tempo, physicality or a rush defence held past 75 match after match -
 *  costs three per cent extra petrol per consecutive match beyond the first,
 *  capped at twelve. Two matches of variety walk it back (the streaks decay
 *  in tendency.ts). User side only: an AI philosophy is a fixed identity,
 *  not a weekly choice, and taxing it would just shift the world's balance. */
export function repetitionFatigue(state: GameState): number {
  const s = state.dialStreak ?? {}
  const worst = Math.max(0,
    (s.tempo ?? 0) - 1, (s.aggression ?? 0) - 1, (s.defLine ?? 0) - 1)
  return 1 + Math.min(0.12, worst * 0.03)
}

/**
 * ---- THEY RESPECT YOU NOW (1.8.0, E9) ----
 *
 * From the PDF the owner pulled this from: a promoted side's second season
 * should feel harder, and for a reason the manager can see. Until now an AI
 * dugout set up the same way against a title favourite as against the side
 * bottom of the table; the analyst and the reactive coach read the manager,
 * but both read his HABITS, never his standing.
 *
 * Now a coach who looks at the manager and sees a bigger name than his own
 * club changes his plan for that one match, through his dials like any other
 * tactic choice (the engine reads club.tactic as always, and the analyst's
 * shift is layered on top of it):
 *   CAUTION. A respectful underdog does not trade punches: it slows the game,
 *   keeps it tight, kicks for territory and spoils, with a line that comes up
 *   hard and a contest at every breakdown.
 *   HIS WEAK SPOT. It goes after the unit where the manager's side is weakest
 *   against its own: a poor scrum gets a tight game, a poor lineout a kick-to-
 *   touch game, a soft breakdown a contest, a shaky back three the high ball.
 * The plan is written the week of the match and taken off the week after, so
 * no other fixture ever sees it, and the pre-match report says so in words.
 *
 * STANDING is the average of his club's reputation and his own, plus what
 * last season's finish says: a top-four side in this league is marked, a top-
 * six one a little. So a promoted side is a curiosity its first season and a
 * known quantity the next, if it did well. RESPECT is how far that standing
 * sits above the opposing club's reputation, 0 at level and 1 at 15 clear.
 */
function userStanding(state: GameState): number {
  const club = state.clubs[state.userClubId]
  if (!club) return 0
  let s = (club.rep + mgrReputation(state)) / 2
  const last = [...(state.mgr?.finishes ?? [])].reverse().find(f => f.clubId === club.id)
  if (last && last.season === state.season - 1 && last.leagueId === club.leagueId) {
    s += last.pos <= 4 ? 6 : last.pos <= 6 ? 3 : 0
  }
  return s
}

export function respectFor(state: GameState, clubId: string): number {
  const opp = state.clubs[clubId]
  if (!opp || clubId === state.userClubId) return 0
  return Math.max(0, Math.min(1, (userStanding(state) - opp.rep) / 15))
}

/**
 * THE EXTRA YARD, FOR THE ENGINE TO READ (lead's call, not wired here).
 * The dials alone are a shade (see setUpForUser). A side that has decided you
 * are the big game of its season also tackles and competes a little harder,
 * which is an effort term, not a tactic, so it can only live in the engine:
 * layered like analystShift, in beginMatch's analyst loop, on the AI side
 * facing the manager. 4% defence and 3% breakdown at full respect. Returns
 * null on every week without a plan, so a fresh world and every calibrated
 * harness are untouched.
 */
export function respectLayers(state: GameState, clubId: string): Partial<Record<'defence' | 'breakdown', number>> | null {
  const v = state.clubs[clubId]?.vsUser
  if (!v || (!v.r && !v.def)) return null
  // and a side that has drilled a defence all week to stop the manager's
  // attack (counterStyle, 1.9.21) knows its job a little better on the day
  const drilled = v.def ? 1 + COUNTER_DRILL * Math.min(1, v.k ?? 1) : 1
  return { defence: (1 + 0.04 * v.r) * drilled, breakdown: 1 + 0.03 * v.r }
}

/** below this a coach does not change a thing */
export const RESPECT_MIN = 0.15

/**
 * ---- THEY HAVE WORKED YOU OUT (1.9.21, feedback 8 Dec) ----
 *
 * A French player, on Discord: "once you find the right tactic you go on a
 * long win streak". He was right, and the code said why. The analyst above
 * reads the manager's DIALS and moves the opposition's dials a shade, which
 * measured as nothing a player could feel, and no AI coach ever changed his
 * DEFENCE. The styles' matchup (styles.ts MATCHUP) is where a habit pays:
 * width into a choke tackle is two steps up, and the French league plays the
 * choke and man-to-man most weeks. So a manager who found width in France
 * found it against nearly every side, every week, for a season.
 *
 * Now the league learns him, and each coach works it out from what he could
 * actually know (owner, 11 Dec: "it should be worked out"). habitRead is his
 * reading of the manager's attack, 0 to 1, the product of four things:
 *   CLARITY. The attack he played last time is the habit to read, and it is
 *     only a habit if it is most of his season: nothing at READ_SHARE of his
 *     club matches or less, all of it at every match. It must also be his
 *     attack two matches running (two thirds of the read) or three (all of
 *     it). A manager who varies gives nothing to read, and one who changes
 *     attack clears it at once.
 *   EVIDENCE. How often it has been seen this season (state.atkSeason): every
 *     club match is on the league's tape, and a coach who faced it saw it up
 *     close, OWN_MEETING more matches' worth. 1 - e^(-seen/READ_SCALE): a
 *     coach who has seen little reads little.
 *   SUCCESS. How well it has worked: half from the win rate (nothing at 40%,
 *     all of it at 80%) and half from the average margin (all of it at 12
 *     points). A habit he is losing with is not worth a week's homework.
 *   THE COACH. An analyst reads fully, a reactive coach most of the way, a
 *     stubborn one a little under half; the club's analysis suite
 *     (facilities.briefing, 0 to 5) takes it from 60% to all of it.
 * The read decides HOW OFTEN and HOW HARD: whether this week's coach sets his
 * defence against it is a coin of the world, the club and the week (no rng
 * drawn) that comes up with that chance, and a countering side's defence is
 * COUNTER_DRILL sharper times the read. The attack itself loses STALE_MAX of
 * its edge times the read, against whoever has read it (styleStaleness),
 * since the moves are on that coach's laptop. An analyst or reactive coach
 * picks the defence that meets the attack best of all five; a stubborn one
 * stays inside his own game (the two defences his philosophy plays).
 *   IT DOES NOT PILE UP. The tape is this season's: a new season starts
 *     every count at nothing (tendency.ts), so a manager who cruised one
 *     season is not a marked man the next.
 *   WHAT IT AIMS AT. The habit, not this week's sheet: a manager who changes
 *     his attack for the match has stepped round the plan, which is the
 *     reward for reading the report.
 * The pre-match report and the preview say how well they have read him and
 * the defence picked, in words (oppreport.readLight, readWell, readFull and
 * counterDef), so nothing happens that the manager could not have seen.
 * The ceiling, the clearest habit at the sharpest dugout, is about the old
 * fixed rule's effect late in a season (4 to 7 points of win rate for a
 * dominant one-tactic club); most coaches read less (scripts/adaptprobe.ts).
 */
/** a countering side's defence, drilled for the week, at a full read (respectLayers) */
export const COUNTER_DRILL = 0.03
/** off switches for the probes that measure both halves (scripts/adaptprobe.ts) */
export const adaptSwitch = { counter: true, stale: true }
/** a share of his season at or under this is no habit */
export const READ_SHARE = 0.4
/** the matches of tape that take a coach to 63% of a full reading */
export const READ_SCALE = 10
/** a meeting with him counts as this many more matches of tape */
export const OWN_MEETING = 2
const READ_BY: Record<Archetype, number> = { analyst: 1, reactive: 0.85, stubborn: 0.45 }

/** What the league can see of the manager's current attack this season, or
 *  null when there is no habit to read. Pure. */
export function habitTape(state: GameState): { atk: AtkStyle; clarity: number; n: number; success: number; vs: string[] } | null {
  const run = state.atkRun, tape = state.atkSeason
  // this season's tape only: a habit never carries over the summer
  if (!run || run.season !== state.season || !tape || tape.season !== state.season) return null
  const rec = tape.by[run.s]
  if (!rec || rec.n <= 0) return null
  const total = Object.values(tape.by).reduce((t, r) => t + r.n, 0)
  const share = rec.n / Math.max(1, total)
  // a habit is an attack played at least twice running: one match after a
  // change of attack shows nothing new, so a change clears the read at once
  const clarity = run.n < 2 ? 0 : Math.max(0, Math.min(1, (share - READ_SHARE) / (1 - READ_SHARE))) * Math.min(1, run.n / 3)
  const wr = rec.w / rec.n, margin = rec.pd / rec.n
  const success = Math.max(0, Math.min(1, 0.5 * Math.max(0, (wr - 0.4) / 0.4) + 0.5 * Math.max(0, margin / 12)))
  if (clarity <= 0 || success <= 0) return null
  return { atk: run.s as AtkStyle, clarity, n: rec.n, success, vs: rec.vs }
}

/** How well this club's coach has read the manager's attack (0 nothing, 1 a
 *  dominant habit, fully seen, at the sharpest dugout), or null. Pure. */
export function habitRead(state: GameState, clubId: string): { atk: AtkStyle; read: number } | null {
  const club = state.clubs[clubId]
  if (!club || clubId === state.userClubId || (!adaptSwitch.counter && !adaptSwitch.stale)) return null
  const tape = habitTape(state)
  if (!tape) return null
  const met = tape.vs.reduce((t, id) => t + (id === clubId ? 1 : 0), 0)
  const seen = tape.n + OWN_MEETING * met
  const evidence = 1 - Math.exp(-seen / READ_SCALE)
  const suite = Math.max(0, Math.min(5, club.facilities?.briefing ?? 0))
  const coach = READ_BY[archetypeOf(clubId, club.rep)] * (0.6 + 0.08 * suite)
  const read = Math.round(tape.clarity * evidence * tape.success * coach * 1000) / 1000
  return read > 0 ? { atk: tape.atk, read } : null
}

/** The defence this club's coach picks to stop the manager's habit, or null
 *  when he keeps his own. Pure: no rng, nothing written. */
export function counterStyle(state: GameState, clubId: string): { def: DefStyle; vs: AtkStyle; read: number } | null {
  const club = state.clubs[clubId]
  if (!club || clubId === state.userClubId || !club.philosophy || !PH_STYLES[club.philosophy]) return null
  const habit = adaptSwitch.counter ? habitRead(state, clubId) : null
  if (!habit) return null
  const vs = habit.atk
  const own = stylesOf(state, { ...club, vsUser: undefined })
  if (!own) return null
  const arch = archetypeOf(clubId, club.rep)
  const u = mulberry32(hashString(`${state.seed}|${clubId}|${state.season}|${state.week}|ctr`))()
  if (u >= habit.read) return null
  const options: DefStyle[] = arch === 'stubborn' ? [...PH_STYLES[club.philosophy].def] : DEF_STYLES
  let best: DefStyle = own.def
  for (const d of options) if (MATCHUP[vs][d] < MATCHUP[vs][best]) best = d
  return best === own.def ? null : { def: best, vs, read: habit.read }
}

/**
 * ---- THE SAME TRICK EVERY WEEK (1.9.21) ----
 * An attack the opposition has read loses some of its edge: STALE_MAX of the
 * attack at a full read (habitRead, written into this week's plan as
 * vsUser.k), nothing when he plays another attack than the one they read.
 * The manager's side only, like repetitionFatigue: an AI philosophy is an
 * identity, not a weekly choice. Returns the multiplier for the attack unit.
 */
export const STALE_MAX = 0.03

/** The words for a coach's reading of the manager's attack (vsUser.k), for
 *  the pre-match report and the preview: a little tape, a good look, or
 *  known inside out. */
export function readBand(k: number): 'readLight' | 'readWell' | 'readFull' {
  return k >= 0.45 ? 'readFull' : k >= 0.2 ? 'readWell' : 'readLight'
}
export function styleStaleness(state: GameState, oppId?: string): number {
  const club = state.clubs[state.userClubId]
  const now = club ? stylesOf(state, club)?.atk : undefined
  const v = oppId ? state.clubs[oppId]?.vsUser : undefined
  if (!adaptSwitch.stale || !now || !v?.k || v.vs !== now) return 1
  return 1 - STALE_MAX * Math.min(1, v.k)
}

type Weak = 'scrum' | 'lineout' | 'breakdown' | 'kicking' | 'defence'

/** The manager's weakest unit, measured against the side he is about to play. */
function userWeakness(state: GameState, oppId: string): Weak | null {
  // his sheet as it stands, read and never written: lineupFor would tidy a
  // stale sheet on the way, a week before the match does
  const sheet = state.clubs[state.userClubId]?.tactic.lineup ?? []
  if (sheet.slice(0, 15).filter(id => id != null && state.players[id]).length < 15) return null
  const mine = teamUnits(state, sheet)
  const theirs = teamUnits(state, lineupFor(state, oppId))
  let worst: Weak | null = null, lo = Infinity
  for (const u of ['scrum', 'lineout', 'breakdown', 'kicking', 'defence'] as const) {
    const r = mine[u] / Math.max(1e-6, theirs[u])
    if (r < lo) { lo = r; worst = u }
  }
  return worst
}

const clampDial = (v: number) => Math.round(Math.max(0, Math.min(100, v)))

/** Put back any plan written for the manager. Every club, not just last
 *  week's opponent, so a sacking or a new job can never strand one. A club
 *  whose coach changed in the meantime keeps the new man's dials. */
export function restoreOpposition(state: GameState): void {
  for (const club of Object.values(state.clubs)) {
    const v = club.vsUser
    if (!v) continue
    if (club.philosophy === v.ph) Object.assign(club.tactic, v.base)
    delete club.vsUser
  }
}

/** The week's plan for the manager's opponent (season.ts calls this as the
 *  week turns, after last week's has been put back). `fx` is the manager's
 *  club fixture this week, if any. */
export function setUpForUser(state: GameState, fx: { homeId: string; awayId: string } | undefined): void {
  restoreOpposition(state)
  if (!fx || state.unemployed) return
  const oppId = fx.homeId === state.userClubId ? fx.awayId : fx.awayId === state.userClubId ? fx.homeId : null
  const club = oppId ? state.clubs[oppId] : null
  // an AI club with a coach's idea of the game; a Test side has no club record
  if (!club || !oppId || !club.philosophy) return
  const r = respectFor(state, oppId)
  const ctr = counterStyle(state, oppId)
  // how well he has read the manager's attack, said in the report and paid
  // for in the attack's edge (styleStaleness) whether or not he moves his
  // defence; below a few hundredths it is not worth writing down
  const read = habitRead(state, oppId)
  const k = read && read.read >= 0.02 ? read.read : 0
  if (r < RESPECT_MIN && !ctr && !k) return
  const tac = club.tactic
  const unit = r >= RESPECT_MIN ? userWeakness(state, oppId) ?? undefined : undefined
  club.vsUser = {
    ph: club.philosophy, r: r >= RESPECT_MIN ? Math.round(r * 100) / 100 : 0, unit,
    base: {
      style: tac.style, tempo: tac.tempo, kicking: tac.kicking, aggression: tac.aggression,
      defLine: tac.defLine, defWidth: tac.defWidth, kickStyle: tac.kickStyle, ruckContest: tac.ruckContest,
    },
    ...(k && read ? { vs: read.atk, k } : {}),
    ...(ctr ? { def: ctr.def, vs: ctr.vs } : {}),
  }
  // the counter first: the defence's own levers, as a coach picking it would
  // set them (styles.ts applyDefStyle), and the respect plan on top of them
  if (ctr) Object.assign(tac, DEF_PRESET[ctr.def])
  if (r < RESPECT_MIN) return
  // caution: slower and tighter, kicking for territory, and a game played
  // without the ball - a line that comes up hard and a contest at every
  // breakdown. MEASURED, not assumed (scripts/respectprobe.ts, and the dial
  // sweep behind it): the first cut was the textbook "sit off and kick" plan,
  // and against the same user fixtures it cost him nothing at all (47.5% wins
  // against 47.8%). Spoiling is what costs a better side, and even that is a
  // shade, not a wall, because every dial is neutral by design (philosophy.ts):
  // on one world it took 2.8 points off the manager's win rate, on another it
  // was lost in the noise, and pooled over two runs it sat within a point
  // either way. The measurable cost is the extra yard (respectLayers above),
  // which only the engine can apply: with it, 4.2 points of wins.
  let style = tac.style - 10 * r
  let aggression = tac.aggression + 5 * r, ruckContest = (tac.ruckContest ?? 50) + 14 * r
  const tempo = tac.tempo - 12 * r, defLine = (tac.defLine ?? 50) + 10 * r
  let kickStyle = r >= 0.4 ? 'territory' as const : tac.kickStyle
  // and his weak spot
  if (unit === 'scrum') style -= 6 * r
  // (touch-finding, not more kicking: a bigger kicking dial measured as a
  // gift to the manager, 47.8% wins against 46.0%)
  else if (unit === 'lineout') kickStyle = 'territory'
  else if (unit === 'breakdown') { aggression += 4 * r; ruckContest += 8 * r }
  else if (unit === 'kicking') { if (r >= 0.4) kickStyle = 'contest' }
  else if (unit === 'defence') style += 16 * r
  tac.style = clampDial(style)
  tac.tempo = clampDial(tempo)
  tac.aggression = clampDial(aggression)
  tac.defLine = clampDial(defLine)
  tac.ruckContest = clampDial(ruckContest)
  tac.kickStyle = kickStyle
}
