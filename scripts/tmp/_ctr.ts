import { newGame } from '../../src/game/newgame'
import { autoSelect, availablePlayers } from '../../src/game/matchEngine'
import { splitFor } from '../../src/game/bench'
import { processWeekAndAdvance, userFixtureThisWeek } from '../../src/game/season'
import { planOptions, applyPlan } from '../../src/game/oppreport'
import { setRelease2 } from '../../src/game/release2'
const [club, sw, ...seeds] = process.argv.slice(2)
if (sw) setRelease2(JSON.parse(sw))
const season = (sd: number, policy: string) => {
  const g = newGame(club, 'Ctr', sd)
  const c = g.clubs[g.userClubId]
  let used = 0
  while (g.week < 36) {
    const fx = userFixtureThisWeek(g)
    if (fx) {
      c.tactic.lineup = autoSelect(g, availablePlayers(g, c.players, false), splitFor(c)); c.tactic.userPicked = true
      const o = planOptions(g, fx).find(x => x.id === 'counter')
      if (policy === 'counter' && o) { applyPlan(g, fx, o); used++ }
      if (policy === 'fixed' && o && process.env.PREP) g.matchPrep = o.levers.prep as any
    }
    processWeekAndAdvance(g)
  }
  let pts = 0
  for (const f of g.fixtures) {
    if (!f.played || g.comps[f.compId]?.type !== 'league' || (f.homeId !== g.userClubId && f.awayId !== g.userClubId)) continue
    const h = f.homeId === g.userClubId, a = h ? f.homeScore : f.awayScore, b = h ? f.awayScore : f.homeScore
    pts += a > b ? 4 : a === b ? 2 : 0
  }
  return { pts, used }
}
const d: number[] = []
for (const sd of seeds.map(Number)) { const a = season(sd, 'counter'), b = season(sd, 'fixed'); d.push(a.pts - b.pts); console.log(sd, 'counter', a.pts, 'used', a.used, 'fixed', b.pts) }
const m = d.reduce((a, x) => a + x, 0) / d.length, se = Math.sqrt(d.reduce((a, x) => a + (x - m) ** 2, 0) / (d.length - 1) / d.length)
console.log(`counter-pick edge ${m.toFixed(1)} +/- ${se.toFixed(1)} league points a season (${club}, ${d.length})`)
