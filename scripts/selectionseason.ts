/**
 * ---- DOES PICKING THE TEAM STILL MATTER? (2.0.0 balance pass, item 3) ----
 *
 * The overnight test (17 Dec) read never touching the team sheet as costing
 * 0.3 +/- 3.7 league points a season in 2.0 against 11.7 +/- 3.8 in 1.9.22,
 * and pointed at the conditions engine. Per match the rules do not weaken
 * selection (a tired XV costs about 13 points of margin with them on or off),
 * so this measures the season: Northampton, the same seed both ways, a
 * manager who picks the best fit XV every week against one who never opens
 * the sheet (the game's own sheet, which the assistant tidies only when a
 * shirt goes stale or a man cannot play), league points over the season.
 *
 * 17 Dec, 30 seeds (201-230) each: 2.0.0 (step3) costs 6.1 +/- 2.2 points a
 * season, 1.9.22 (every switch off) 3.6 +/- 1.8. Selection still matters, at
 * least as much as it did; the overnight reading was the noise of its sample.
 *
 * Run: VITE_RELEASE2=step3 npx vite-node scripts/selectionseason.ts [on|off] [seeds...]
 */
import { newGame } from '../src/game/newgame'
import { autoSelect, availablePlayers } from '../src/game/matchEngine'
import { splitFor } from '../src/game/bench'
import { processWeekAndAdvance, userFixtureThisWeek } from '../src/game/season'
import { ALL_OFF, setRelease2 } from '../src/game/release2'

const [mode = 'on', ...rest] = process.argv.slice(2)
if (mode === 'off') setRelease2(ALL_OFF)
const seeds = rest.length ? rest.map(Number) : Array.from({ length: 12 }, (_, i) => 201 + i)
const season = (sd: number, pick: boolean): number => {
  const g = newGame('northampton', 'Sel', sd)
  const c = g.clubs[g.userClubId]
  while (g.week < 36) {
    if (pick && userFixtureThisWeek(g)) { c.tactic.lineup = autoSelect(g, availablePlayers(g, c.players, false), splitFor(c)); c.tactic.userPicked = true }
    processWeekAndAdvance(g)
  }
  let pts = 0
  for (const f of g.fixtures) {
    if (!f.played || g.comps[f.compId]?.type !== 'league' || (f.homeId !== g.userClubId && f.awayId !== g.userClubId)) continue
    const h = f.homeId === g.userClubId, a = h ? f.homeScore : f.awayScore, b = h ? f.awayScore : f.homeScore
    pts += a > b ? 4 : a === b ? 2 : 0
  }
  return pts
}
const d = seeds.map(sd => season(sd, true) - season(sd, false))
const m = d.reduce((a, x) => a + x, 0) / d.length
const se = Math.sqrt(d.reduce((a, x) => a + (x - m) ** 2, 0) / Math.max(1, d.length - 1) / d.length)
console.log(`${mode === 'off' ? '1.9.22' : '2.0.0'}: never touching the sheet costs ${m.toFixed(1)} +/- ${se.toFixed(1)} league points a season (${d.length} paired seasons)`)
