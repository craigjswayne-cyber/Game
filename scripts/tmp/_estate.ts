import { newGame } from '../../src/game/newgame'
import { processWeekAndAdvance } from '../../src/game/season'
import { FACILITY_INFO, facilityCost, operatingCost } from '../../src/game/model'
import type { GameState } from '../../src/game/model'
const CLUB = process.env.CLUB ?? 'leicester'
function season(fac: string | null, lvl: number) {
  const g: GameState = newGame(CLUB, 'E', 4242)
  if (fac) (g.clubs[CLUB].facilities as any)[fac] = lvl
  const up0 = operatingCost(g)
  const s0 = g.season
  let n = 0
  while (g.season === s0 && n++ < 60 && !g.unemployed) processWeekAndAdvance(g)
  const b = (g as any).booksPrev ?? g.books
  return { lines: b.lines, up0, fan: g.fanMood }
}
for (const fac of ['shop', 'hospitality']) {
  const runs = [0, 1, 2, 3, 4, 5].map(l => season(fac, l))
  for (let l = 1; l <= 5; l++) {
    const a = runs[l - 1].lines, b = runs[l].lines
    const earn = (b.shop ?? 0) - (a.shop ?? 0) + (b.gate ?? 0) - (a.gate ?? 0)
    const up = (b.upkeep ?? 0) - (a.upkeep ?? 0)
    const net = earn + up, cost = facilityCost(FACILITY_INFO[fac as 'shop'], l - 1)
    console.log(`  ${fac} step to L${l}: earns ${Math.round(earn / 1000)}k, upkeep ${Math.round(up / 1000)}k, net ${Math.round(net / 1000)}k; costs ${Math.round(cost / 1000)}k; repays in ${net > 0 ? (cost / net).toFixed(1) + ' seasons' : 'never'}`)
  }
}
