import { newGame } from '../../src/game/newgame'
import { worldDay } from '../../src/world/season'
import { matchConditions } from '../../src/game/conditions'
import { seasonStart } from '../../src/game/model'
const g = newGame('bath', 'W', 1)
for (const id of ['sharks', 'stormers', 'bulls', 'blues', 'crusaders']) {
  const fxs = g.fixtures.filter(f => f.homeId === id)
  console.log(id, fxs.slice(0, 40).filter((_, i) => i % 3 === 0).map(f => new Date(seasonStart(g.season) + (f.week - 1) * 7 * 864e5).toISOString().slice(5, 10) + ' ' + worldDay(g, f, matchConditions(g, f)).words).join(' | '))
}
