import { newGame } from '../../src/game/newgame'
import { autoSelect, availablePlayers, beginMatch, paperOverall, rosterOf, talkListen } from '../../src/game/matchEngine'
import { mulberry32 } from '../../src/game/rng'
const g = newGame('newcastle', 'R', 9090)
const fx = g.fixtures.find(f => f.id === 1000004)!
const opp = fx.homeId === g.userClubId ? fx.awayId : fx.homeId
const tac = g.clubs[g.userClubId].tactic
const oppL = autoSelect(g, availablePlayers(g, rosterOf(g, opp)))
console.log('preview', paperOverall(g, g.userClubId, tac.lineup), paperOverall(g, opp, oppL), talkListen(g))
const ctx = beginMatch(g, fx, mulberry32(fx.id), true)
const mine = ctx.home.teamId === ctx.userSideId ? ctx.home : ctx.away, o = mine === ctx.home ? ctx.away : ctx.home
console.log('engine', paperOverall(g, mine.teamId, mine.lineup), paperOverall(g, o.teamId, o.lineup), talkListen(g), ctx.derby, fx.compId)
console.log(JSON.stringify(tac.lineup) === JSON.stringify(mine.lineup), JSON.stringify(oppL) === JSON.stringify(o.lineup))
const g2 = newGame('newcastle', 'R', 9090)
const before = structuredClone(g2.players)
beginMatch(g2, fx, mulberry32(fx.id), true)
let n = 0
for (const id in g2.players) { const a: any = before[id as any], b: any = g2.players[id as any]; for (const k of Object.keys(b)) if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) { if (n++ < 12) console.log(id, b.clubId, k, JSON.stringify(a[k]).slice(0,60), JSON.stringify(b[k]).slice(0,60)) } }
console.log('changed fields', n)
const g3 = newGame('newcastle', 'R', 9090)
const s0 = structuredClone(g3)
beginMatch(g3, fx, mulberry32(fx.id), true)
for (const k of Object.keys(g3) as any[]) { if (JSON.stringify((s0 as any)[k]) !== JSON.stringify((g3 as any)[k])) console.log('state.'+k, JSON.stringify((s0 as any)[k])?.slice(0,100), '=>', JSON.stringify((g3 as any)[k])?.slice(0,100)) }
