import { newGame } from '../../src/game/newgame'
import { autoSelect, availablePlayers, assistantJudgement } from '../../src/game/matchEngine'
import { splitFor } from '../../src/game/bench'
import { processWeekAndAdvance, userFixtureThisWeek } from '../../src/game/season'
import { setRelease2 } from '../../src/game/release2'
const [rules, policy, ...seeds] = process.argv.slice(2)
import { ALL_OFF } from '../../src/game/release2'
if (rules === 'off') setRelease2(ALL_OFF)
else if (rules === 'rulesoff') setRelease2({ matchRules: false, weatherTune: false })
for (const sd of seeds.map(Number)) {
  const g = newGame('northampton', 'Sel', sd)
  const c = g.clubs[g.userClubId]
  if (policy !== 'unclaimed') c.tactic.userPicked = true
  let condSum = 0, condN = 0, injWeeks = 0
  while (g.week < 36) {
    const fx = userFixtureThisWeek(g)
    if (fx && policy === 'auto') { c.tactic.lineup = autoSelect(g, availablePlayers(g, c.players, false), splitFor(c)); c.tactic.userPicked = true }
    if (fx) for (const id of c.tactic.lineup.slice(0, 15)) { const p = id != null ? g.players[id] : null; if (p) { condSum += p.cond; condN++; if (p.injury) injWeeks++ } }
    processWeekAndAdvance(g)
  }
  const lg = g.fixtures.filter(f => f.played && g.comps[f.compId]?.type === 'league' && (f.homeId === g.userClubId || f.awayId === g.userClubId))
  let pts = 0, diff = 0
  for (const f of lg) { const h = f.homeId === g.userClubId; const a = h ? f.homeScore : f.awayScore, b = h ? f.awayScore : f.homeScore; diff += a - b; pts += a > b ? 4 : a === b ? 2 : 0 }
  console.log(rules, policy, sd, 'games', lg.length, 'pts', pts, 'diff', diff, 'xvcond', (condSum / condN).toFixed(1), 'injuredNamed', injWeeks)
}
