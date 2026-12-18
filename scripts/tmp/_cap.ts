import { newGame } from '../../src/game/newgame'
import { processWeekAndAdvance } from '../../src/game/season'
import { capPosition } from '../../src/game/cap'
import { tIn } from '../../src/game/i18n'
const g = newGame('bath', 'Cap', 3)
while (g.week < 39) { g.clubs[g.userClubId].boardConfidence = 60; processWeekAndAdvance(g) }
const c = g.clubs[g.userClubId]
const pos = capPosition(g, c.id)
const p = g.players[c.players[0]]
p.wage += Math.max(0, pos.cap! - pos.bill) + 20000
console.log('over', capPosition(g, c.id).over, 'week', g.week)
while (g.week < 46) { processWeekAndAdvance(g) }
for (const n of g.news.filter(n => n.k?.startsWith('news.capWarn'))) console.log(n.week, tIn('en', n.k + 'Subj', n.v), '|', tIn('en', n.k, n.v))
