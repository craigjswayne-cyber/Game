import { newGame } from '../../src/game/newgame'
import { beginMatch, playHalf, paperOverall } from '../../src/game/matchEngine'
import { mulberry32 } from '../../src/game/rng'
import { possShare } from '../../src/game/match/stats'
const [gender, club, lg] = process.argv.slice(2)
let n = 0, under25 = 0, under30 = 0
const rows: [number, number][] = []
for (const seed of [11, 12, 13]) {
  const g = newGame(club, 'P', seed, undefined, 'coach', gender as any)
  const fxs = g.fixtures.filter(f => f.compId === (lg || g.clubs[g.userClubId].leagueId) && g.clubs[f.homeId] && g.clubs[f.awayId]).slice(0, 60)
  for (const fx of fxs) {
    const ctx = beginMatch(g, fx, mulberry32(fx.id * 31 + seed), false)
    playHalf(g, ctx); playHalf(g, ctx)
    const h = possShare(ctx, ctx.home)
    const gap = paperOverall(g, ctx.home.teamId, ctx.home.lineup) / paperOverall(g, ctx.away.teamId, ctx.away.lineup)
    rows.push([h, gap]); n++
    if (Math.min(h, 1 - h) < 0.25) under25++
    if (Math.min(h, 1 - h) < 0.30) under30++
  }
}
rows.sort((a, b) => Math.abs(b[1] - 1) - Math.abs(a[1] - 1))
const gaps = rows.map(r => Math.abs(r[1] - 1)).sort((a, b) => a - b)
console.log(gender, club, 'n', n, 'under25', under25, `(${(100 * under25 / n).toFixed(0)}%)`, 'under30', under30, 'median paper gap', gaps[n >> 1].toFixed(3), 'p90 gap', gaps[Math.floor(n * 0.9)].toFixed(3))
const corr = (() => { const x = rows.map(r => Math.log(r[1])), y = rows.map(r => r[0] - 0.5); const mx = x.reduce((a, b) => a + b) / n, my = y.reduce((a, b) => a + b) / n; let sxy = 0, sxx = 0; for (let i = 0; i < n; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2 } return sxy / sxx })()
console.log('possession share per log paper ratio (slope)', corr.toFixed(3))
