import { absWeek, POS_ORDER, type GameState, type Player, type Pos, type TrainLoad } from './model'
import { attrWeight } from './attrtemplates'
import { effAt } from './attributes'
import { devHash } from './devproject'
import { tIn } from './i18n'
import { clamp } from './rng'
import { planCap } from './season/training'
import { R2 } from './release2'

/**
 * ---- LEARNING A NEW SHIRT ----
 *
 * Owner (1.9.9): "players can ask to retrain in positions occasionally or the
 * manager can advise this. But it isn't always successful. Forwards / backs
 * should rarely train in the opposite positions."
 *
 * Until now nothing in the game added a position to a man: the office knock
 * offered "work on it in training first" and that answer did nothing. A
 * retrain is a programme of so many weeks in one of the personal-plan places
 * (season/training.ts planCap), so it costs the department a man's plan, and
 * at the end it lands or it does not:
 *   near  his own family of positions (attributes.effAt's neighbours):
 *         likely, 8 weeks
 *   unit  further, but still a forward among forwards or a back among backs:
 *         about a third, 12 weeks
 *   cross a forward learning a back's shirt or the other way: rare, 16 weeks,
 *         and never better than one in eight whatever else is true
 * (the figures are BASE and CAP below)
 * moved by his age, how his attributes suit the shirt (the target's weights
 * against his own), the assistant's badge, and whether he asked. A success
 * puts the shirt in his list, where he plays at 92% (effAt); a failure costs
 * a little morale and that shirt cannot be tried again this season.
 *
 * The roll is a hash of the seed, the man and the week he started, not the
 * season's rng: the world's stream, and so every match, is the same with or
 * without a retrain running (scripts/fingerprint.ts).
 */

export const FORWARDS: ReadonlySet<Pos> = new Set<Pos>(['LP', 'HK', 'TP', 'LK', 'FL', 'N8'])
const SALT_RETRAIN = 71

export type Reach = 'near' | 'unit' | 'cross'

export function reachOf(p: Player, to: Pos): Reach {
  if (effAt(p, to) >= p.ca * 0.8) return 'near'
  return FORWARDS.has(p.pos) === FORWARDS.has(to) ? 'unit' : 'cross'
}

/**
 * ---- HOW FAR THE MOVE IS, BY THE POSITIONS (release2 retrainMix, 2.0.0) ----
 *
 * Owner (21 Dec 2026): "It should be more minor than a prop retraining to be a
 * fly half... backs and forwards should rarely retrain to swap apart from the
 * odd flanker." reachOf reads the distance off effAt's fallbacks, so every
 * forward could try every back's shirt at one in eight. With retrainMix the
 * positions themselves say how far it is:
 *   near     the shirt next door: a prop to the other side or to hooker, the
 *            locks and back row among themselves, nine to ten, ten to
 *            twelve or fifteen, the back three and the centres
 *   unit     the same unit but a real change: a hooker to the back row and
 *            back, a nine or a ten out wide
 *   far      the same unit, a different body: a prop at lock or in the back
 *            row, a lock at hooker. Rare, slow
 *   cross    the odd back-rower out to centre or wing, or a centre or wing
 *            into the back row. Rarer still
 *   blocked  everything else across the units: a prop at fly-half, a lock at
 *            scrum-half, a wing at prop. Not offered, with a reason
 */
export type Move = 'near' | 'unit' | 'far' | 'cross' | 'blocked'
const NEAR: Record<Pos, Pos[]> = {
  LP: ['TP', 'HK'], TP: ['LP', 'HK'], HK: ['LP', 'TP'],
  LK: ['FL', 'N8'], FL: ['LK', 'N8'], N8: ['FL', 'LK'],
  SH: ['FH'], FH: ['SH', 'CE', 'FB'], CE: ['FH', 'WG', 'FB'], WG: ['CE', 'FB'], FB: ['WG', 'CE', 'FH'],
}
const UNIT: Partial<Record<Pos, Pos[]>> = {
  HK: ['FL'], FL: ['HK'],
  SH: ['CE', 'WG', 'FB'], FH: ['WG'], CE: ['SH'], WG: ['SH', 'FH'], FB: ['SH'],
}
const CROSS: Partial<Record<Pos, Pos[]>> = { FL: ['CE', 'WG'], N8: ['CE'], CE: ['FL', 'N8'], WG: ['FL'] }

export function moveOf(from: Pos, to: Pos): Move {
  if (NEAR[from].includes(to)) return 'near'
  if (UNIT[from]?.includes(to)) return 'unit'
  if (FORWARDS.has(from) === FORWARDS.has(to)) return 'far'
  return CROSS[from]?.includes(to) ? 'cross' : 'blocked'
}

const BASE2: Record<Move, number> = { near: 0.6, unit: 0.3, far: 0.12, cross: 0.06, blocked: 0 }
const CAP2: Record<Move, number> = { near: 0.85, unit: 0.55, far: 0.25, cross: 0.12, blocked: 0 }
const WEEKS2: Record<Move, number> = { near: 8, unit: 12, far: 16, cross: 16, blocked: 16 }
/** Of the men it will not take for, the share who find it so hard they ask to
 *  stop part-way; the rest grind on to the end and are told no. */
const QUIT: Record<Move, number> = { near: 0.4, unit: 0.5, far: 0.6, cross: 0.65, blocked: 1 }
/** a man who has asked and been ignored this long walks away himself */
const ASK_WAIT = 2
/** a man pushed on after asking to stop turns it round this often */
const TURNAROUND = 0.2
const SALT_SPEED = 74, SALT_WHEN = 75, SALT_LATE = 76

// tuned against a real squad (1.9.10): a 26-year-old who asked, with a
// one-badge assistant, reads about 0.6 / 0.3 / 0.05; young, keen and well
// coached is the best case, near 0.75 at a neighbour
const BASE: Record<Reach, number> = { near: 0.55, unit: 0.25, cross: 0.04 }
const CAP: Record<Reach, number> = { near: 0.85, unit: 0.6, cross: 0.12 }
const WEEKS: Record<Reach, number> = { near: 8, unit: 12, cross: 16 }

/** His attributes read with a position's weights, on the 1-20 scale. */
function fitAt(p: Player, pos: Pos): number {
  let num = 0, den = 0
  for (const k of Object.keys(p.a) as (keyof Player['a'])[]) {
    const w = attrWeight(pos, k)
    num += w * p.a[k]; den += w
  }
  return den ? num / den : 0
}

/** The chance a retrain to `to` lands, 0.02 to 0.9. */
export function retrainOdds(state: GameState, p: Player, to: Pos, asked: boolean): number {
  const move = R2.retrainMix ? moveOf(p.pos, to) : null
  if (move === 'blocked') return 0
  const reach = reachOf(p, to)
  const age = p.age <= 23 ? 0.08 : p.age >= 30 ? -0.12 : 0
  // the positions' weights overlap a great deal, so the gap is small: one
  // attribute point worse suited to the new shirt than to his own is about
  // an eighth off (a flanker at prop is a point down, a wing at prop nearly two)
  const fit = clamp((fitAt(p, to) - fitAt(p, p.pos)) * 0.12, -0.25, 0.1)
  const lift = age + fit + (state.staff?.assistant ?? 0) * 0.03 + (asked ? 0.05 : 0)
  if (move) return clamp(BASE2[move] + lift, 0.02, CAP2[move])
  return clamp(BASE[reach] + lift, 0.02, CAP[reach])
}

export function retrainWeeks(p: Player, to: Pos): number {
  return R2.retrainMix ? WEEKS2[moveOf(p.pos, to)] : WEEKS[reachOf(p, to)]
}

/** The word for odds, for the screens: never the bare percentage, which reads
 *  as a promise. */
export function oddsWord(odds: number): string {
  if (odds <= 0) return 'training.retrainOddsNo'
  return odds >= 0.6 ? 'training.retrainOddsLikely' : odds >= 0.35 ? 'training.retrainOddsEven' : odds >= 0.15 ? 'training.retrainOddsUnlikely' : 'training.retrainOddsLongShot'
}

// AT THE CLUB, AND HERE (1.9.17). A man out on loan is still the club's player
// on paper, so he went on holding a development-focus place and a personal
// plan all season while he trained somewhere else (a French player's report,
// 22 Nov 2026). He trains where he is; the place is free for a man who is here.
const mine = (state: GameState, id: number) => state.players[id]?.clubId === state.userClubId && !state.players[id]?.onLoan

/** The retrains that count: men still at the club. */
export function activeRetrains(state: GameState): NonNullable<GameState['retrains']> {
  return (state.retrains ?? []).filter(r => mine(state, r.id))
}

export function retrainOf(state: GameState, id: number): NonNullable<GameState['retrains']>[number] | null {
  return activeRetrains(state).find(r => r.id === id) ?? null
}

/** Places the department has free: planCap less the plans and retrains it runs. */
export function freePlaces(state: GameState): number {
  const plans = (state.plans ?? []).filter(x => mine(state, x.id)).length
  return planCap(state) - plans - activeRetrains(state).length
}

/** The shirts he could start learning: not his own, not ones he already plays. */
export function retrainTargets(p: Player): Pos[] {
  return POS_ORDER.filter(pos => pos !== p.pos && !p.alt.includes(pos))
}

/** Why he cannot start learning `to` now, as a locale key, or null. */
export function retrainBlock(state: GameState, p: Player, to: Pos): string | null {
  if (!mine(state, p.id) || p.acad) return 'training.retrainWhyNotSenior'
  if (to === p.pos || p.alt.includes(to)) return 'training.retrainWhyKnown'
  if (retrainOf(state, p.id)) return 'training.retrainWhyBusy'
  if (R2.retrainMix && moveOf(p.pos, to) === 'blocked') return 'training.retrainWhyTooFar'
  if ((state.retrainFails ?? []).some(f => f.id === p.id && f.to === to && f.season === state.season)) return 'training.retrainWhyFailed'
  // a man on a plan gives that place up for the retrain, so he needs none spare
  const onPlan = (state.plans ?? []).some(x => x.id === p.id)
  if (!onPlan && freePlaces(state) <= 0) return 'training.retrainWhyFull'
  return null
}

/** Start him on it. A man told to rather than asking takes it a little badly.
 *  His personal plan, if he had one, is what the retrain replaces. */
export function startRetrain(state: GameState, id: number, to: Pos, asked: boolean): boolean {
  const p = state.players[id]
  if (!p || retrainBlock(state, p, to)) return false
  state.plans = (state.plans ?? []).filter(x => x.id !== id)
  state.retrains = [...activeRetrains(state), {
    id, to, start: absWeek(state.season, state.week), weeks: retrainWeeks(p, to),
    odds: retrainOdds(state, p, to, asked), asked,
  }]
  if (!asked) p.morale = clamp(p.morale - 0.5, 1, 10)
  return true
}

export function stopRetrain(state: GameState, id: number): boolean {
  const r = retrainOf(state, id)
  state.retrains = activeRetrains(state).filter(x => x.id !== id)
  // he asked to stop and was let go (retrainMix): relieved, and the shirt is
  // done with for the season, as if it had failed at the end
  if (r?.ask != null) {
    const p = state.players[id]
    if (p) p.morale = clamp(p.morale + 0.2, 1, 10)
    failed(state, r)
  }
  return !!r
}

/** He asked to stop, and the manager says no (retrainMix): he carries on,
 *  unhappy about it, and every so often it comes good after all. */
export function pushOnRetrain(state: GameState, id: number): boolean {
  const r = retrainOf(state, id)
  const p = state.players[id]
  if (!r || r.ask == null || !p) return false
  r.ask = undefined
  r.pushed = true
  p.morale = clamp(p.morale - 0.5, 1, 10)
  return true
}

/** Has he asked to stop, and is he waiting on the manager? */
export function askedToStop(r: NonNullable<GameState['retrains']>[number]): boolean {
  return r.ask != null
}

function failed(state: GameState, r: { id: number; to: Pos }): void {
  state.retrainFails = [...(state.retrainFails ?? []).filter(f => f.season === state.season), { id: r.id, to: r.to, season: state.season }]
}

function tell(state: GameState, k: string, v: Record<string, string>): void {
  state.news.push({
    id: state.nextId++, week: state.week, season: state.season, type: 'general', read: false,
    subject: tIn('en', k + 'Subj', v), body: tIn('en', k, v), k, v,
  })
}

/** Weeks done and weeks in all, for the progress line. */
export function retrainProgress(state: GameState, r: NonNullable<GameState['retrains']>[number]): { done: number; of: number } {
  return { done: clamp(absWeek(state.season, state.week) - r.start, 0, r.weeks), of: r.weeks }
}

/** Once a week, after training: a retrain whose weeks are up lands or fails,
 *  and the manager is told either way. */
export function settleRetrains(state: GameState): void {
  if (R2.retrainMix) { settleMixed(state); return }
  const now = absWeek(state.season, state.week)
  const keep: NonNullable<GameState['retrains']> = []
  for (const r of activeRetrains(state)) {
    const p = state.players[r.id]
    if (!p) continue
    if (now - r.start < r.weeks) { keep.push(r); continue }
    const v = { player: p.name, pos_k: `pos.${r.to}` }
    if (devHash(state.seed, r.id, SALT_RETRAIN, r.start) < r.odds) {
      if (!p.alt.includes(r.to) && p.pos !== r.to) p.alt = [...p.alt, r.to]
      p.morale = clamp(p.morale + 0.3, 1, 10)
      state.news.push({
        id: state.nextId++, week: state.week, season: state.season, type: 'general', read: false,
        subject: tIn('en', 'news.retrainDoneSubj', v), body: tIn('en', 'news.retrainDone', v), k: 'news.retrainDone', v,
      })
    } else {
      p.morale = clamp(p.morale - 0.4, 1, 10)
      state.retrainFails = [...(state.retrainFails ?? []).filter(f => f.season === state.season), { id: r.id, to: r.to, season: state.season }]
      state.news.push({
        id: state.nextId++, week: state.week, season: state.season, type: 'general', read: false,
        subject: tIn('en', 'news.retrainFailSubj', v), body: tIn('en', 'news.retrainFail', v), k: 'news.retrainFail', v,
      })
    }
  }
  state.retrains = keep
}

/**
 * THE MIXED WEEK (release2 retrainMix). Whether it lands is the same roll as
 * 1.9.22's, a hash of the seed, the man and his first week, so it is fixed
 * the day he starts. How it goes on the way there is read off three more
 * hashes:
 *   it will land   three in ten pick it up early (at three fifths of the
 *                  weeks), one in five need four weeks more (told at the end
 *                  of the planned weeks), the rest land on time
 *   it will not    QUIT of them (more the further the move) find it so hard
 *                  they ask to stop, a third to three fifths of the way in.
 *                  The manager lets him go (stopRetrain) or pushes him on
 *                  (pushOnRetrain); left unanswered ASK_WAIT weeks, he walks
 *                  away himself. Pushed on, TURNAROUND of them make it at the
 *                  end after all. The rest are told no at the end, as before.
 */
function settleMixed(state: GameState): void {
  const now = absWeek(state.season, state.week)
  const keep: NonNullable<GameState['retrains']> = []
  for (const r of activeRetrains(state)) {
    const p = state.players[r.id]
    if (!p) continue
    const v = { player: p.name, pos_k: `pos.${r.to}` }
    const done = now - r.start
    const speed = devHash(state.seed, r.id, SALT_SPEED, r.start)
    const land = (k: string, lift: number) => {
      if (!p.alt.includes(r.to) && p.pos !== r.to) p.alt = [...p.alt, r.to]
      p.morale = clamp(p.morale + lift, 1, 10)
      tell(state, k, v)
    }
    if (devHash(state.seed, r.id, SALT_RETRAIN, r.start) < r.odds) {
      if (speed < 0.3 && !r.slow && done >= Math.max(3, Math.round(r.weeks * 0.6))) land('news.retrainQuick', 0.5)
      else if (done < r.weeks) keep.push(r)
      else if (speed >= 0.8 && !r.slow) {
        keep.push({ ...r, weeks: r.weeks + 4, slow: true })
        tell(state, 'news.retrainSlow', v)
      } else land('news.retrainDone', 0.3)
      continue
    }
    const move = moveOf(p.pos, r.to)
    if (r.ask != null) {
      if (now - r.ask < ASK_WAIT) { keep.push(r); continue }
      p.morale = clamp(p.morale - 0.3, 1, 10)
      failed(state, r)
      tell(state, 'news.retrainQuit', v)
      continue
    }
    const quitAt = Math.max(2, Math.round(r.weeks * (0.35 + 0.25 * devHash(state.seed, r.id, SALT_WHEN, r.start))))
    if (!r.pushed && speed < QUIT[move] && done >= quitAt && done < r.weeks) {
      p.morale = clamp(p.morale - 0.4, 1, 10)
      keep.push({ ...r, ask: now })
      tell(state, 'news.retrainAsk', v)
      continue
    }
    if (done < r.weeks) { keep.push(r); continue }
    if (r.pushed && devHash(state.seed, r.id, SALT_LATE, r.start) < TURNAROUND) { land('news.retrainLate', 0.6); continue }
    p.morale = clamp(p.morale - (r.pushed ? 0.6 : 0.4), 1, 10)
    failed(state, r)
    tell(state, 'news.retrainFail', v)
  }
  state.retrains = keep
}

/**
 * ---- THE TRAINING LOAD ----
 *
 * Owner (1.9.9): build on the training. The weekly focus was a free choice:
 * the same week whatever it cost. The load is the trade. Hard work lands more
 * attribute points and costs legs and the odd hamstring; a light week gives
 * the legs back and lands less. The manager's club only, and normal is the
 * week every save has always had, so the world and the AI clubs are as they
 * were. Each lever scales a roll that already happens (no new rng draw).
 *   grow  the squad session's and the personal plans' weekly chance
 *   inj   the training-ground injury roll
 *   rec   condition points back on top of the week's recovery
 *
 * Measured (8 seasons each at Northampton and Bath, the Attack focus, the
 * game picking the side): the first cut of hard (x1.6 injuries, -4 recovery)
 * cost 5 and 9 league points a season against normal, a trap for anyone who
 * chose it expecting it to pay. At x1.35 and -2 the three loads finish within
 * the noise of each other in their own season (light 50.8, normal 53.0, hard
 * 51.0 points), and hard's extra growth is carried into the next.
 */
export const LOAD: Record<TrainLoad, { grow: number; inj: number; rec: number }> = {
  light: { grow: 0.5, inj: 0.6, rec: 4 },
  normal: { grow: 1, inj: 1, rec: 0 },
  hard: { grow: 1.6, inj: 1.35, rec: -2 },
}

/**
 * THE WEEK'S INTENSITY IN THE NEXT MATCH (release2 trainBalance, 2.0.0). The
 * overnight test measured Light as the best load everywhere and Hard as
 * worse than Normal, and the reason is above: the extra learning is paid for
 * attribute by attribute, so a hard week bought no ability, and a light one's
 * extra recovery was free. Measured again (20 paired seasons each at
 * Northampton and Bath, the best fit XV every week): Light +2.1 league points
 * a season against Normal at both, Hard -0.2 and -2.6, top-23 ability the same
 * to the hundredth. Now the week's work is also in the side's edge on the day:
 * the contact, the reps and the speed of a hard week make it a touch sharper
 * in attack, defence and at the breakdown, and a light week a touch rustier.
 * Each multiplier is worth about two league points a season, so Light buys
 * fresh legs and fewer knocks for its edge, and Hard an edge for its legs and
 * knocks: a choice that turns on how tired the squad is and how many games
 * are coming, which is what the physio's recommendation already reads.
 */
export const LOAD_EDGE: Record<TrainLoad, number> = { light: 0.993, normal: 1, hard: 1.012 }

export function loadOf(state: GameState): TrainLoad {
  return state.trainLoad ?? 'normal'
}

/** A save from an older build has none of this; a damaged or hostile one may
 *  have anything (save.ts migrate, scripts/savefuzz.ts). Keep only entries
 *  the week loop can read, and a load it knows. */
export function healRetrains(s: GameState): void {
  const okPos = (x: unknown): x is Pos => typeof x === 'string' && (POS_ORDER as string[]).includes(x)
  const num = (x: unknown) => typeof x === 'number' && Number.isFinite(x)
  if (s.retrains !== undefined) {
    s.retrains = Array.isArray(s.retrains)
      ? s.retrains.filter(r => r && typeof r === 'object' && num(r.id) && okPos(r.to) && num(r.start) && num(r.weeks) && num(r.odds))
        .map(r => ({
          id: r.id, to: r.to, start: r.start, weeks: clamp(Math.round(r.weeks), 1, 52), odds: clamp(r.odds, 0, 1), asked: !!r.asked,
          // retrainMix (2.0.0): his request to stop, a push past it, a slow learner's extra weeks
          ...(num(r.ask) ? { ask: r.ask } : {}), ...(r.pushed === true ? { pushed: true } : {}), ...(r.slow === true ? { slow: true } : {}),
        }))
      : []
  }
  if (s.retrainFails !== undefined) {
    s.retrainFails = Array.isArray(s.retrainFails)
      ? s.retrainFails.filter(f => f && typeof f === 'object' && num(f.id) && okPos(f.to) && num(f.season))
      : []
  }
  if (s.trainLoad !== undefined && !(['light', 'normal', 'hard'] as unknown[]).includes(s.trainLoad)) s.trainLoad = undefined
  // unit sessions (1.9.18): two known focuses or nothing
  {
    const okFocus = (f: unknown) => (['balanced', 'scrum', 'lineout', 'attack', 'defence', 'fitness', 'kicking'] as unknown[]).includes(f)
    const u = s.unitFocus as unknown
    if (u !== undefined && (!u || typeof u !== 'object' || !okFocus((u as { fwd?: unknown }).fwd) || !okFocus((u as { bck?: unknown }).bck))) s.unitFocus = undefined
  }
  if (s.trainLog !== undefined && (!s.trainLog || typeof s.trainLog !== 'object' || !num(s.trainLog.pts) || !num(s.trainLog.inj)
    || !(['light', 'normal', 'hard'] as unknown[]).includes(s.trainLog.load))) s.trainLog = undefined
}
