import { newGame } from '../../src/game/newgame'
import { beginMatch, playHalf, autoSelect, availablePlayers, rosterOf } from '../../src/game/matchEngine'
import { mulberry32 } from '../../src/game/rng'
import { setRelease2 } from '../../src/game/release2'
const mode = process.argv[2] // rules on/off
setRelease2({ matchRules: mode === 'on' })
const base = newGame('northampton', 'S', 2024)
const fxs = base.fixtures.filter(f => (f.homeId === base.userClubId || f.awayId === base.userClubId) && base.comps[f.compId]?.type === 'league').slice(0, 18)
const variants: Record<string, (g: any) => void> = {
  fresh: () => {},
  tired: (g) => { for (const id of g.clubs[g.userClubId].tactic.lineup.slice(0, 15)) if (id != null) g.players[id].cond = 68 },
  lowform: (g) => { for (const id of g.clubs[g.userClubId].tactic.lineup.slice(0, 15)) if (id != null) { g.players[id].form = 4.5; g.players[id].morale = 4.5 } },
  weakxv: (g) => { const c = g.clubs[g.userClubId]; const pool = availablePlayers(g, rosterOf(g, g.userClubId)); const best = autoSelect(g, pool); const xv = new Set(best.slice(0, 15)); const rest = pool.filter((p: any) => !xv.has(p.id)); const alt = autoSelect(g, rest); c.tactic.lineup = [...alt.slice(0, 15), ...best.slice(0, 8)] },
}
const res: Record<string, number[]> = {}
for (const [k, f] of Object.entries(variants)) {
  let m = 0, w = 0, n = 0
  for (const fx of fxs) for (let d = 0; d < 12; d++) {
    const g = structuredClone(base)
    f(g)
    const ctx = beginMatch(g, fx, mulberry32(d * 7919 + fx.id), false)
    ctx.assistantSubs = true
    playHalf(g, ctx); playHalf(g, ctx)
    const mine = ctx.home.teamId === g.userClubId ? ctx.home : ctx.away, opp = mine === ctx.home ? ctx.away : ctx.home
    m += mine.score - opp.score; w += mine.score > opp.score ? 1 : 0; n++
  }
  res[k] = [m / n, w / n]
}
for (const [k, [m, w]] of Object.entries(res)) console.log(mode, k.padEnd(8), 'margin', m.toFixed(2), 'win', (100 * w).toFixed(1))
