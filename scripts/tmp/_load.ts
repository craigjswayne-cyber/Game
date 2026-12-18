import { newGame } from '../../src/game/newgame'
import { autoSelect, availablePlayers } from '../../src/game/matchEngine'
import { splitFor } from '../../src/game/bench'
import { processWeekAndAdvance, userFixtureThisWeek } from '../../src/game/season'
import { setRelease2 } from '../../src/game/release2'
if (process.env.R2SW) setRelease2(JSON.parse(process.env.R2SW))
const [club, ...seeds] = process.argv.slice(2)
const season = (sd: number, load: 'light' | 'normal' | 'hard') => {
  const g = newGame(club, 'Load', sd)
  const c = g.clubs[g.userClubId]
  g.trainLoad = load
  let inj = 0
  while (g.week < 36) {
    if (userFixtureThisWeek(g)) { c.tactic.lineup = autoSelect(g, availablePlayers(g, c.players, false), splitFor(c)); c.tactic.userPicked = true }
    processWeekAndAdvance(g)
    inj += c.players.filter(id => g.players[id]?.injury).length
  }
  let pts = 0
  for (const f of g.fixtures) {
    if (!f.played || g.comps[f.compId]?.type !== 'league' || (f.homeId !== g.userClubId && f.awayId !== g.userClubId)) continue
    const h = f.homeId === g.userClubId, a = h ? f.homeScore : f.awayScore, b = h ? f.awayScore : f.homeScore
    pts += a > b ? 4 : a === b ? 2 : 0
  }
  const ca = c.players.map(id => g.players[id]).filter(p => p && !p.acad).map(p => p.ca).sort((a, b) => b - a).slice(0, 23)
  return { pts, inj, ca: ca.reduce((a, x) => a + x, 0) / ca.length }
}
const r: Record<string, number[][]> = { light: [], normal: [], hard: [] }
for (const sd of seeds.map(Number)) for (const L of ['light', 'normal', 'hard'] as const) { const x = season(sd, L); r[L].push([x.pts, x.inj, x.ca]) }
const n = r.normal.length
for (const L of ['light', 'hard'] as const) {
  const d = r[L].map((x, i) => x[0] - r.normal[i][0]), m = d.reduce((a, x) => a + x, 0) / n
  const se = Math.sqrt(d.reduce((a, x) => a + (x - m) ** 2, 0) / (n - 1) / n)
  console.log(`${L} vs normal: ${m.toFixed(1)} +/- ${se.toFixed(1)} pts, injured-man-weeks ${(r[L].reduce((a, x) => a + x[1], 0) / n).toFixed(0)} (normal ${(r.normal.reduce((a, x) => a + x[1], 0) / n).toFixed(0)}), top-23 CA ${(r[L].reduce((a, x) => a + x[2], 0) / n).toFixed(2)} (normal ${(r.normal.reduce((a, x) => a + x[2], 0) / n).toFixed(2)})`)
}
