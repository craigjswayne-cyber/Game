import { newGame } from '../../src/game/newgame'
import { beginMatch, autoSelect, availablePlayers, rosterOf, paperOverall } from '../../src/game/matchEngine'
import { mulberry32 } from '../../src/game/rng'
const g = newGame('northampton', 'S', 2024)
const c = g.clubs[g.userClubId]
const pool = availablePlayers(g, rosterOf(g, g.userClubId)); const best = autoSelect(g, pool); const xv = new Set(best.slice(0, 15))
const alt = autoSelect(g, pool.filter(p => !xv.has(p.id)))
c.tactic.lineup = [...alt.slice(0, 15), ...best.slice(0, 8)]
console.log('paper best', paperOverall(g, g.userClubId, best).toFixed(2), 'alt', paperOverall(g, g.userClubId, c.tactic.lineup).toFixed(2))
const fx = g.fixtures.find(f => (f.homeId === g.userClubId || f.awayId === g.userClubId) && g.comps[f.compId]?.type === 'league')!
const ctx = beginMatch(g, fx, mulberry32(1), false)
const mine = ctx.home.teamId === g.userClubId ? ctx.home : ctx.away
console.log('used == sheet', JSON.stringify(mine.lineup.slice(0, 15)) === JSON.stringify(c.tactic.lineup.slice(0, 15)), 'overlap with best', mine.lineup.slice(0, 15).filter(x => xv.has(x as number)).length)
console.log('units', JSON.stringify(mine.units).slice(0, 200))
