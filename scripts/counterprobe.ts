/**
 * ---- THE COUNTER-PICK, PRICED AND READ (release2 counterCost, oppcoach.ts) ----
 *
 * The overnight test (17 Dec): picking the report's counter every week won
 * titles because switching plan cost nothing and the analysts read only
 * habits. Holds, with the switch on:
 *   1. a plan new this week costs a little (a full counter switch 1.5 to 3
 *      per cent of attack, defence and breakdown), the same plan again
 *      nothing, a new season nothing, and never more than 3 per cent
 *   2. a counter-pick is recorded on the manager's tape
 *   3. a sharp dugout (analyst or reactive) reads a manager who has
 *      counter-picked in two of his last five matches, and only when this
 *      week's dials are the counter to its own side; a stubborn coach never
 *      does, one counter-pick is not a habit, and the pull is bounded
 *   4. with the switch off every price is 1 and no read happens
 * Measured for the notes, not asserted (seasons are noisy), 16 paired
 * Harlequins seasons, the counter every week against a fixed plan with the
 * same weekly preparation: switch off +0.5 +/- 3.7 league points, on -0.8 +/-
 * 3.4. With no preparation for the fixed plan the counter read +5.0 (off)
 * and +3.8 (on): most of the old edge was the week's preparation.
 *
 * Run: VITE_RELEASE2=step3 npx vite-node scripts/counterprobe.ts
 */
import { newGame } from '../src/game/newgame'
import { archetypeOf, counterPicks, counterRead, newPlanCost } from '../src/game/oppcoach'
import { COUNTER, philosophyOf } from '../src/game/philosophy'
import { isCounterPick, patternOfDials, recordTendency } from '../src/game/tendency'
import { setRelease2 } from '../src/game/release2'
import type { GameState } from '../src/game/model'
import { ok, done } from './lib/probe'

setRelease2({ counterCost: true })
const g = newGame('harlequins', 'Counter', 5151)
const tac = g.clubs[g.userClubId].tactic
const entry = (d: { style: number; tempo: number; kicking: number; aggression: number }, ctr = false) =>
  ({ season: g.season, week: g.week, ...d, defLine: 50, defWidth: 50, ...(ctr ? { ctr: true } : {}) })
const base = { style: 50, tempo: 50, kicking: 50, aggression: 50 }

console.log('--- 1. a new plan is rough the first time')
g.tendency = [entry(base)]
ok(newPlanCost(g, base) === 1, 'the same plan again costs nothing')
const tweak = newPlanCost(g, { ...base, tempo: 58 })
ok(tweak > 0.995, `a tweak (8 points of tempo) costs next to nothing (${tweak.toFixed(4)})`)
g.tendency = [entry(COUNTER.squeeze.dials)]
const full = newPlanCost(g, COUNTER.pack.dials)
ok(full >= 0.97 && full <= 0.985, `a full switch from one counter to another costs 1.5 to 3% (${((1 - full) * 100).toFixed(1)}%)`)
g.tendency = [entry(base)]
const half = newPlanCost(g, COUNTER.pack.dials)
ok(half > full && half < 1, `from the middle of the dials, less (${((1 - half) * 100).toFixed(1)}%)`)
ok(newPlanCost(g, { style: 0, tempo: 100, kicking: 0, aggression: 100 }) >= 0.97, 'never more than 3%')
g.tendency = [{ ...entry(base), season: g.season - 1 }]
ok(newPlanCost(g, COUNTER.pack.dials) === 1, 'a new season starts clean')

console.log('--- 2. the tape')
const fx = g.fixtures.find(f => (f.homeId === g.userClubId || f.awayId === g.userClubId) && g.clubs[f.homeId] && g.clubs[f.awayId] && philosophyOf(g.clubs[f.homeId === g.userClubId ? f.awayId : f.homeId]))!
const oppId = fx.homeId === g.userClubId ? fx.awayId : fx.homeId
const ctr = COUNTER[philosophyOf(g.clubs[oppId])!.id]
Object.assign(tac, ctr.dials)
ok(isCounterPick(g, tac, fx), `the report's counter to ${oppId} reads as a counter-pick`)
g.tendency = []
recordTendency(g, fx)
ok(g.tendency!.at(-1)?.ctr === true, 'and is recorded on the tape')

console.log('--- 3. the sharp dugout reads it')
// a counter close to the middle of every dial shows no habit to read (patternOfDials null): nothing to plan against
const readable = (id: string) => !!patternOfDials({ ...COUNTER[philosophyOf(g.clubs[id])!.id].dials, defLine: 50 })
const sharp = Object.keys(g.clubs).filter(id => id !== g.userClubId && philosophyOf(g.clubs[id]) && readable(id) && archetypeOf(id, g.clubs[id].rep ?? 78) !== 'stubborn')
const blunt = Object.keys(g.clubs).filter(id => id !== g.userClubId && philosophyOf(g.clubs[id]) && archetypeOf(id, g.clubs[id].rep ?? 78) === 'stubborn')
const theirs = (id: string) => COUNTER[philosophyOf(g.clubs[id])!.id].dials
const withPicks = (st: GameState, n: number) => { st.tendency = Array.from({ length: 5 }, (_, i) => entry(base, i < n)) }
let readAt2 = 0, readAt1 = 0, offDials = 0, maxPull = 0
for (const id of sharp) {
  withPicks(g, 2); const r = counterRead(g, id, theirs(id)); if (r) { readAt2++; maxPull = Math.max(maxPull, r.pull) }
  withPicks(g, 5); const r5 = counterRead(g, id, theirs(id)); if (r5) maxPull = Math.max(maxPull, r5.pull)
  if (counterRead(g, id, { style: 90, tempo: 90, kicking: 10, aggression: 90 })) offDials++
  withPicks(g, 1); if (counterRead(g, id, theirs(id))) readAt1++
}
ok(sharp.length > 5 && readAt2 === sharp.length, `every analyst and reactive coach reads a two-time counter-picker whose counter has a shape (${readAt2} of ${sharp.length})`)
ok(readAt1 === 0, `one counter-pick is not a habit (${readAt1})`)
ok(offDials === 0, `nobody reads a plan that is not the counter to his own side (${offDials})`)
ok(maxPull > 0.1 && maxPull <= 0.45, `the pull is real and bounded (largest ${maxPull.toFixed(2)}, ceiling 0.45)`)
withPicks(g, 5)
ok(blunt.length > 0 && blunt.every(id => !counterRead(g, id, theirs(id))), `a stubborn coach never does homework (${blunt.length} of them)`)
ok(counterPicks(g) === 5, 'the picks are counted from the tape')

console.log('--- 4. off')
setRelease2({ counterCost: false })
g.tendency = [entry(base, true), entry(base, true), entry(base, true)]
ok(newPlanCost(g, COUNTER.pack.dials) === 1 && sharp.every(id => !counterRead(g, id, theirs(id))), 'with the switch off nothing is priced and nothing read')
done('COUNTER PROBE', 'a counter costs a little the first time and a sharp coach sees a counter-picker coming')
