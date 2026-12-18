import { newGame } from '../../src/game/newgame'
import { processWeekAndAdvance, userFixtureThisWeek } from '../../src/game/season'
import { planOptions, applyPlan } from '../../src/game/oppreport'
import { counterPicks, counterRead, newPlanCost, archetypeOf } from '../../src/game/oppcoach'
const g = newGame('harlequins', 'Ctr', 301)
const c = g.clubs[g.userClubId]
let n = 0, reads = 0, costs: number[] = [], noOpt = 0
while (g.week < 36) {
  const fx = userFixtureThisWeek(g)
  if (fx) {
    const o = planOptions(g, fx).find(x => x.id === 'counter')
    if (o) applyPlan(g, fx, o); else noOpt++
    const opp = fx.homeId === g.userClubId ? fx.awayId : fx.homeId
    const r = counterRead(g, opp, c.tactic)
    costs.push(newPlanCost(g, c.tactic))
    if (r) reads++
    n++
    if (n < 8) console.log('wk', g.week, g.comps[fx.compId]?.type, opp, archetypeOf(opp, g.clubs[opp]?.rep), 'picks', counterPicks(g), 'read', !!r, 'cost', newPlanCost(g, c.tactic).toFixed(3), 'tend', (g.tendency ?? []).length, JSON.stringify((g.tendency ?? []).map(e => e.ctr ? 1 : 0)))
  }
  processWeekAndAdvance(g)
}
console.log({ n, reads, noOpt, avgCost: costs.reduce((a, x) => a + x, 0) / costs.length })
