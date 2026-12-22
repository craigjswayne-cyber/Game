// ---- THE TIGHT FINISH (Craig, 21 Dec 2026; src/world/match/finale.ts) ----
//
// "If a game is tight in the last 10 minutes then the game, even on Fast, slows
//  down... try-saving tackles, turnovers won, knock-ons and such build the
//  excitement, drop goal attempts. 2.0.0 seemed to not have that?"
//
// Plays the same seeded matches with every release2 switch off (1.9.22) and
// with the build's switches (2.0.0: VITE_RELEASE2=step3), and holds 2.0 to at
// least 1.9.22 in a tight finish (within seven at 70 minutes):
//
//   1. as many tight finishes, within the noise of the sample (the share of
//      games within seven at 70', less two standard errors)
//   2. as many late moments a tight finish, from the engine's own lines: the
//      defence's moments (try-saving tackles, turnovers won, interceptions,
//      held up, knock-ons in the 22: game/defmoments.ts), the goal-line
//      stands' endings, drop goals over and missed (and, told only, every
//      knock-on line)
//   3. as many of them shown on the pitch at Key (highlight/build.ts momentAt)
//      and stopped on by the Key Moments ticker (highlights.ts isHighlight),
//      and in 2.0 at least nine in ten of them shown at Key
//   4. the pace: on every speed the finish is told no quicker than Normal, so
//      Fast slows down, and its moments run no quicker than 1.9.21's on Fast
//      (Clip.tsx speed 0.8, 1.25 times real time); Skip stops where the finish
//      starts (finale.ts)
//
// Run: VITE_RELEASE2=step3 npx vite-node scripts/finishprobe.ts   (N=300 matches a side by default)
import { ALL_OFF, RELEASE2_DEFAULTS, setRelease2, type Release2 } from '../src/game/release2'
import { newGame } from '../src/game/newgame'
import { beginMatch, playHalf } from '../src/game/matchEngine'
import { mulberry32 } from '../src/game/rng'
import { lateAndClose, momentAt } from '../src/ui/highlight/build'
import { isHighlight } from '../src/game/highlights'
import { defMomentAt, siegeMomentAt } from '../src/game/defmoments'
import { finalePace, FINALE_LINE, FINALE_PACE, momentHold, skipStop } from '../src/world/match/finale'
import type { MatchEvent } from '../src/game/model'
import { ok, done } from './lib/probe'

const N = Number(process.env.N ?? 300)
/** every line that says a side knocked on, anywhere (told, not asserted: one in
 *  midfield is a scrum, not a moment; the ones that cost a chance are defmoments') */
const KNOCK = /^comm\.(flavWet2|scrum8|useItLost1|topLost2|howler1|moveMisfire3|siegeKnock\d|cyn_knockDown)$/
const DROP = (e: MatchEvent) => e.type === 'DG' || /^comm\.dropMiss\d/.test(e.k ?? '')

interface Tally { games: number; tight: number; moments: number; clipKey: number; keyLine: number; knocks: number; byKind: Record<string, number> }
function play(sw: Release2): Tally {
  setRelease2(sw)
  const out: Tally = { games: 0, tight: 0, moments: 0, clipKey: 0, keyLine: 0, knocks: 0, byKind: {} }
  for (let s = 1; s <= N; s++) {
    const g = newGame(['leicester', 'bath', 'sale', 'exeter'][s % 4], 'Finish', 9100 + s)
    const fxs = g.fixtures.filter(f => g.clubs[f.homeId] && g.clubs[f.awayId])
    const fx = fxs[(s * 7) % Math.min(fxs.length, 60)]
    const ctx = beginMatch(g, fx, mulberry32(4400 + s), true)
    playHalf(g, ctx); playHalf(g, ctx)
    const ev: MatchEvent[] = ctx.events
    out.games++
    const i70 = ev.findIndex(e => e.min >= 70)
    if (i70 < 0) continue
    const b = ev[Math.max(0, i70 - 1)]
    if (Math.abs(b.homeScore - b.awayScore) > 7) continue
    out.tight++
    const ft = ev.findIndex(e => e.type === 'FT')
    for (let i = i70; i < (ft < 0 ? ev.length : ft); i++) {
      const e = ev[i]
      if (KNOCK.test(e.k ?? '')) out.knocks++
      const dm = defMomentAt(ev, i, fx.homeId), sm = siegeMomentAt(ev, i, fx.homeId)
      const kind = dm ? dm.kind : sm && sm.out !== 'try' ? 'stand' : DROP(e) ? 'drop' : null
      // (while it is still within seven: a finish blown open is not a tight one)
      if (!kind || !lateAndClose(ev, i)) continue
      out.moments++
      out.byKind[kind] = (out.byKind[kind] ?? 0) + 1
      if (momentAt(ev, i, fx.homeId, 'key')) out.clipKey++
      if (isHighlight(ev, i, fx.homeId, 'key')) out.keyLine++
    }
  }
  return out
}
const per = (t: Tally, n: number) => n / Math.max(1, t.tight)
const show = (label: string, t: Tally) => console.log(`${label}: ${t.games} games, ${t.tight} within seven at 70' (${(100 * t.tight / t.games).toFixed(1)}%); `
  + `late moments a tight finish ${per(t, t.moments).toFixed(2)} (${Object.entries(t.byKind).map(([k, v]) => `${k} ${per(t, v).toFixed(2)}`).join(', ')}); `
  + `on the pitch at Key ${per(t, t.clipKey).toFixed(2)} (${(100 * t.clipKey / Math.max(1, t.moments)).toFixed(0)}%), stopped on at Key ${per(t, t.keyLine).toFixed(2)} (${(100 * t.keyLine / Math.max(1, t.moments)).toFixed(0)}%); knock-on lines anywhere ${per(t, t.knocks).toFixed(2)}`)

const v20 = { ...RELEASE2_DEFAULTS }
console.log('--- 1 to 3. the same seeded matches, 1.9.22 and 2.0')
const old = play(ALL_OFF)
show('1.9.22', old)
const now = play(v20)
show('2.0   ', now)
setRelease2(v20)
{
  const p = old.tight / old.games, se = Math.sqrt(p * (1 - p) / old.games)
  ok(now.tight / now.games >= p - 2 * se, `as many tight finishes as 1.9.22 within the sample's noise (${(100 * now.tight / now.games).toFixed(1)}% against ${(100 * p).toFixed(1)}%, less two errors ${(200 * se).toFixed(1)})`)
}
ok(per(now, now.moments) >= per(old, old.moments), `as many late moments a tight finish as 1.9.22 (${per(now, now.moments).toFixed(2)} against ${per(old, old.moments).toFixed(2)})`)
ok(per(now, now.clipKey) >= per(old, old.clipKey), `as many of them on the pitch at Key (${per(now, now.clipKey).toFixed(2)} against ${per(old, old.clipKey).toFixed(2)})`)
ok(per(now, now.keyLine) >= per(old, old.keyLine), `as many of them stopped on by the Key Moments ticker (${per(now, now.keyLine).toFixed(2)} against ${per(old, old.keyLine).toFixed(2)})`)
if (v20.defHighlights) {
  ok(now.clipKey >= 0.9 * now.moments, `nine in ten of 2.0's late moments come on at Key (${now.clipKey} of ${now.moments})`)
  ok(now.keyLine >= 0.9 * now.moments, `and the Key Moments ticker stops on nine in ten (${now.keyLine} of ${now.moments})`)
}

console.log('\n--- 4. the pace of the finish (finale.ts)')
const PACE = [0.7, 1, 1.6]   // Live3D PACE: Slow, Normal, Fast
for (const p of PACE) ok(finalePace(p, true) <= Math.min(p, FINALE_PACE) && finalePace(p, false) === p, `pace ${p}: the finish at ${finalePace(p, true)}, the rest at ${finalePace(p, false)}`)
const fastClip = finalePace(1.6, true) / 0.9
ok(fastClip <= 1.25, `a moment in the finish on Fast runs at ${fastClip.toFixed(2)} times real time, no quicker than 1.9.21's 1.25 (it was ${(1.6 / 0.9).toFixed(2)})`)
const fastLine = 0.64 / finalePace(1.6, true) * FINALE_LINE
ok(fastLine >= 0.4 * 1.45, `a short line in the finish on Fast holds ${fastLine.toFixed(2)} s against ${(0.64 / 1.6).toFixed(2)} s before it`)
ok(momentHold(true) > momentHold(false), `each moment in the finish holds ${momentHold(true)} s after it, not ${momentHold(false)} s`)
{
  const tense = (i: number) => i >= 10
  ok(skipStop(3, 20, tense) === 10, 'Skip from before the finish stops where it starts')
  ok(skipStop(12, 20, tense) === 20, 'and from inside it goes on (after the second tap)')
  ok(skipStop(3, 8, tense) === 8, 'and with no finish ahead goes to the break')
}
done('FINISH PROBE', '2.0 tells a tight finish at least as fully as 1.9.22, and slower on every speed')
