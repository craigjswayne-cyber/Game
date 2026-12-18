import { newGame } from '../../src/game/newgame'
import { autoSelect, availablePlayers } from '../../src/game/matchEngine'
import { splitFor } from '../../src/game/bench'
import { processWeekAndAdvance, userFixtureThisWeek } from '../../src/game/season'
import { respondToOffer } from '../../src/game/ai'
import { setRelease2 } from '../../src/game/release2'
const [on, club, ...seeds] = process.argv.slice(2)
setRelease2({ fringePrices: on === 'on' })
const res: number[][] = []
for (const sd of seeds.map(Number)) {
  const g = newGame(club, 'Sell', sd)
  const c = g.clubs[g.userClubId]
  const bal0 = c.balance
  let sold = 0, fees = 0
  while (g.week < 40) {
    const best = new Set(autoSelect(g, availablePlayers(g, c.players, false), splitFor(c)))
    for (const id of c.players) { const p = g.players[id]; if (p && !best.has(id) && !p.acad) p.transferListed = true }
    for (const o of g.offers.filter(o => o.forUser && o.status === 'pending')) { const f = o.fee; if (process.env.DUMP && sd === 601) { const p = g.players[o.playerId]; const cas = g.clubs[o.fromClubId].players.map(id => g.players[id]).filter(x => x && !x.acad).map(x => x.ca).sort((a, b) => b - a); console.log('  bid', p.ca, p.pa, p.age, (f / 1e6).toFixed(2), 'buyer23', cas[22], 'buyer15', cas[14], 'value', (p.value / 1e6).toFixed(2)) } respondToOffer(g, o.id, true); if (o.status === 'accepted' || o.status === 'agreed') { sold++; fees += f } }
    if (userFixtureThisWeek(g)) { c.tactic.lineup = autoSelect(g, availablePlayers(g, c.players, false), splitFor(c)); c.tactic.userPicked = true }
    processWeekAndAdvance(g)
  }
  res.push([sold, fees / 1e6, (c.balance - bal0) / 1e6])
  console.log(on, club, sd, 'sold', sold, 'fees £m', (fees / 1e6).toFixed(1), 'balance change £m', ((c.balance - bal0) / 1e6).toFixed(1))
}
const m = (i: number) => (res.reduce((a, x) => a + x[i], 0) / res.length).toFixed(1)
console.log(on, club, 'mean sold', m(0), 'fees £m', m(1), 'balance £m', m(2))
