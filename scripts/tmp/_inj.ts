import { newGame } from '../../src/game/newgame'
import { autoSelect, availablePlayers } from '../../src/game/matchEngine'
import { splitFor } from '../../src/game/bench'
import { processWeekAndAdvance, userFixtureThisWeek } from '../../src/game/season'
import { applyInjection } from '../../src/game/grants'
const [mode, ...seeds] = process.argv.slice(2)
const season = (sd: number, inj: boolean) => {
  const g = newGame('northampton', 'Inj', sd)
  const c = g.clubs[g.userClubId]
  if (inj) {
    applyInjection(g, 'xl')
    if (mode === 'nowage') g.wageBoost = 0
    if (mode === 'nobal') { c.balance -= 130_000_000 }
    if (mode === 'nobudget') { c.budget -= 130_000_000 }
  }
  let margin = 0, n = 0, mor = 0, mn = 0
  while (g.week < 36) {
    if (userFixtureThisWeek(g)) { c.tactic.lineup = autoSelect(g, availablePlayers(g, c.players, false), splitFor(c)); c.tactic.userPicked = true }
    processWeekAndAdvance(g)
    for (const id of c.players) { const p = g.players[id]; if (p) { mor += p.morale; mn++ } }
  }
  for (const f of g.fixtures) {
    if (!f.played || g.comps[f.compId]?.type !== 'league' || (f.homeId !== g.userClubId && f.awayId !== g.userClubId)) continue
    const h = f.homeId === g.userClubId; margin += (h ? f.homeScore - f.awayScore : f.awayScore - f.homeScore); n++
  }
  return { m: margin / n, mor: mor / mn, players: c.players.length }
}
const d: number[] = [], dm: number[] = []
for (const sd of seeds.map(Number)) { const a = season(sd, true), b = season(sd, false); d.push(a.m - b.m); dm.push(a.mor - b.mor); console.log(sd, a.m.toFixed(1), b.m.toFixed(1), 'morale', a.mor.toFixed(2), b.mor.toFixed(2), 'squad', a.players, b.players) }
const mean = (x: number[]) => x.reduce((a, y) => a + y, 0) / x.length
console.log(mode, 'injection edge', mean(d).toFixed(2), 'margin a match; morale', mean(dm).toFixed(2))
