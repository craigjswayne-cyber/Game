import { newGame } from '../../src/game/newgame'
import { processWeekAndAdvance } from '../../src/game/season'
import { operatingCost } from '../../src/game/model'
for (const lvl of [4, 5]) {
  const g = newGame('leicester', 'E', 4242)
  ;(g.clubs.leicester.facilities as any).shop = lvl
  const up0 = operatingCost(g)
  const s0 = g.season; let n = 0
  while (g.season === s0 && n++ < 60) processWeekAndAdvance(g)
  const b = (g as any).booksPrev
  console.log(lvl, 'weekly upkeep at start', up0, 'facilities', JSON.stringify(g.clubs.leicester.facilities), 'cap', g.clubs.leicester.capacity, JSON.stringify(b.lines))
}
