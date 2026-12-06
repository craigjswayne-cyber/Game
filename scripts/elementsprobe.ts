/**
 * ---- THE ELEMENTS, MEASURED (2.0, match/elements.ts + match/sky.ts) ----
 *
 * What the changing day actually does across a world, and the promises it
 * has to keep:
 *
 *   1. the same match replays the same (the timeline is hashed, not drawn)
 *   2. the share of wet minutes stays close to the 1.9.20 share of wet days,
 *      so the weather moves WHEN it rains, not how much
 *   3. no lightning (taken out, owner 6 Dec 2026): every match runs its eighty minutes
 *   4. the wind is a real edge in the half you have it
 *   5. the low sun goes down behind one end of each ground, the same end at
 *      every match there, and whichever side attacks that end has it in their
 *      eyes: home and away both (review M-1)
 *
 * Run: npx tsx scripts/elementsprobe.ts
 */
import { newGame } from '../src/game/newgame'
import { beginMatch, playHalf } from '../src/game/matchEngine'
import { mulberry32 } from '../src/game/rng'
import { inTheSun } from '../src/game/match/sky'
import { ok, failures } from './lib/probe'

let dewN = 0
let n = 0, wetStart = 0, wetMin = 0, changed = 0, short = 0, dusk = 0, frozen = 0, fog = 0, sun = 0
let windHalfPts = 0, againstHalfPts = 0, windN = 0
const kos: Record<string, number> = {}
// the low sun: whose eyes it was in (weighted by how low), and each ground's end
let sunHome = 0, sunAway = 0, sunBoth = 0, sunH1Home = 0, sunH2Home = 0
const groundEnd = new Map<string, Set<number>>()
for (const [club, seed] of [['leicester', 1], ['munster', 2], ['toulouse', 3], ['crusaders', 4]] as const) {
  const g = newGame(club, 'Elements', seed)
  for (const fx of g.fixtures) {
    if (!g.clubs[fx.homeId] || !g.clubs[fx.awayId]) continue
    const ctx = beginMatch(g, fx, mulberry32(fx.id + seed * 1000), true, null)
    const plan = ctx.sky!
    playHalf(g, ctx)
    const ht: [number, number] = [ctx.home.score, ctx.away.score]
    playHalf(g, ctx)
    n++
    kos[String(plan.ko)] = (kos[String(plan.ko)] ?? 0) + 1
    if (fx.weather === 'Rain' || fx.weather === 'Snow') wetStart++
    const wetTicks = plan.ticks.filter(s => s.snow || s.rain >= 0.55).length
    wetMin += wetTicks / 20
    const words = new Set(plan.ticks.map(s => (s.snow || s.rain >= 0.55 ? 'w' : s.rain >= 0.2 ? 'd' : 'x')))
    if (words.size > 1) changed++
    if (plan.ticks.length !== 20 || ctx.seg !== 3 || ctx.tick !== 20) short++
    if (plan.ticks.some(s => s.vis < 0.7)) dusk++
    if (plan.frozen) frozen++
    if (plan.ticks.some(s => (s.dew ?? 0) >= 0.4)) dewN++
    if (plan.ticks.some(s => s.fog > 0.3)) fog++
    if (plan.ticks.some(s => s.sunLow > 0.3)) sun++
    const gk = `${g.seed}|${fx.venue?.name ?? fx.homeId}`
    ;(groundEnd.get(gk) ?? groundEnd.set(gk, new Set()).get(gk)!).add(plan.sunEnd)
    plan.ticks.forEach((s, t) => {
      if (s.sunLow <= 0) return
      const home = inTheSun(plan, true, t >= 10)
      if (inTheSun(plan, false, t >= 10) === home) sunBoth++ // exactly one side faces it
      if (home) { sunHome += s.sunLow; if (t >= 10) sunH2Home += s.sunLow; else sunH1Home += s.sunLow }
      else sunAway += s.sunLow
    })
    // the wind: points in each half by the side with it, on the windy days
    const w = plan.ticks[0].wind * plan.windAlong
    if (w > 0.45) {
      const homeFirst = plan.windDir === 1
      const h1 = ht[0], a1 = ht[1], h2 = ctx.home.score - ht[0], a2 = ctx.away.score - ht[1]
      windHalfPts += homeFirst ? h1 + a2 : a1 + h2
      againstHalfPts += homeFirst ? a1 + h2 : h1 + a2
      windN++
    }
  }
}
console.log(`  ${n} matches`)
console.log(`  wet at kick-off ${(wetStart / n * 100).toFixed(1)}%   wet minutes ${(wetMin / n * 100).toFixed(1)}%   the sky changed mid-match ${(changed / n * 100).toFixed(1)}%`)
console.log(`  dusk ${(dusk / n * 100).toFixed(1)}%   frozen ${(frozen / n * 100).toFixed(1)}%   fog ${(fog / n * 100).toFixed(1)}%   low sun ${(sun / n * 100).toFixed(1)}%   dew ${(dewN / n * 100).toFixed(1)}%`)
console.log(`  kick-offs ${Object.entries(kos).sort().map(([k, v]) => `${k}: ${(v / n * 100).toFixed(0)}%`).join('  ')}`)
console.log(`  windy days ${windN}: with the wind ${(windHalfPts / Math.max(1, windN)).toFixed(1)} pts a half, against ${(againstHalfPts / Math.max(1, windN)).toFixed(1)}`)

// 1. the same match twice
{
  const g1 = newGame('leicester', 'Elements', 77), g2 = newGame('leicester', 'Elements', 77)
  const fx1 = g1.fixtures.find(f => g1.clubs[f.homeId] && g1.clubs[f.awayId])!
  const fx2 = g2.fixtures.find(f => f.id === fx1.id)!
  const c1 = beginMatch(g1, fx1, mulberry32(9), true, null); playHalf(g1, c1); playHalf(g1, c1)
  const c2 = beginMatch(g2, fx2, mulberry32(9), true, null); playHalf(g2, c2); playHalf(g2, c2)
  ok(c1.home.score === c2.home.score && c1.away.score === c2.away.score && c1.events.length === c2.events.length, 'the same match replays the same, sky and all')
}
ok(Math.abs(wetMin / n - wetStart / n) < 0.05, `wet minutes stay near the wet days (${(wetMin / n * 100).toFixed(1)}% v ${(wetStart / n * 100).toFixed(1)}%)`)
ok(short === 0, `no lightning: every match runs its twenty ticks to full time (${short} cut short)`)
ok(changed / n > 0.08, `the sky changes during a fair share of matches (${(changed / n * 100).toFixed(1)}%)`)
ok(windN < 30 || windHalfPts > againstHalfPts, 'the side with the wind scores more in that half')
const sunAll = sunHome + sunAway
console.log(`  low sun in the home side's eyes ${(sunHome / Math.max(1, sunAll) * 100).toFixed(0)}% (first half ${sunH1Home.toFixed(0)}, second ${sunH2Home.toFixed(0)}), the away side's ${(sunAway / Math.max(1, sunAll) * 100).toFixed(0)}%`)
ok([...groundEnd.values()].every(e => e.size === 1), `the sun sets behind the same end at every match at a ground (${groundEnd.size} grounds)`)
ok(sunBoth === 0, 'exactly one side faces the low sun at a time')
ok(sunAll > 0 && sunHome / sunAll > 0.3 && sunAway / sunAll > 0.3, 'the low sun falls on home and away sides alike')
ok(sunH1Home > 0 && sunH2Home > 0, 'and on the home side in either half, as the toss sends them')
if (failures()) process.exit(1)
console.log('\nELEMENTS PROBE PASSED')
