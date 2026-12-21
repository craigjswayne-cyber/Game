// Probe: WHERE TRIES COME FROM (owner, 21 Dec: "tries can be from anywhere as
// well as the planned move ... charge-downs happen but tries from them lower").
//
// Over a few hundred matches of the real engine, every try is sorted by how
// it was scored (the line that called it) and by how far from the line the
// move that made it began (the event's fld, for the scoring side), and the
// per-match rates are printed against the owner's picture of a season:
//   a charge-down try about one match in twelve;
//   tries from a long way out (40m and more) a real but occasional sight,
//   more from the back three than the front row;
//   intercepts from anywhere on the field, not one distance;
//   penalty tries, first-phase tries and tries off the set piece present.
// Scoring is bandcheck's to hold (48-53 on its own pool); printed here only.
//
// Run: VITE_RELEASE2=step3 npx vite-node scripts/trymixprobe.ts
import { newGame } from '../src/game/newgame'
import { beginMatch, playHalf } from '../src/game/matchEngine'
import { mulberry32 } from '../src/game/rng'
import { ok, done } from './lib/probe'

const SEEDS = Number(process.env.SEEDS ?? (process.env.PROBE_QUICK ? 30 : 60))
let matches = 0, pts = 0, tries = 0
const by = new Map<string, number>()
const dist = [0, 0, 0, 0, 0]   // 0-9m, 10-21, 22-39, 40-59, 60+
const longPos = new Map<string, number>(), breakPos = new Map<string, number>()
const breakM: number[] = []
const intDist = [0, 0, 0, 0, 0]
const kind = (k: string): string =>
  k.startsWith('comm.tryCharge') ? 'charge-down'
  : k.startsWith('comm.tryIntercept') || k === 'comm.try13' ? 'intercept'
  : k.startsWith('comm.penTry') ? 'penalty try'
  : k.startsWith('comm.tryBreak') ? 'breakaway'
  : k.startsWith('comm.tryStrike') ? 'first phase'
  : k.startsWith('comm.trySiege') || k.startsWith('comm.siege') ? 'siege'
  : k.startsWith('comm.tryPeel') || k === 'comm.try4' || k.startsWith('comm.tryMaul') || k === 'comm.tryPackDrive' ? 'maul'
  : 'open play'
const band = (m: number) => m < 10 ? 0 : m < 22 ? 1 : m < 40 ? 2 : m < 60 ? 3 : 4
for (let seed = 1; seed <= SEEDS; seed++) {
  const g = newGame(['leicester', 'toulouse', 'leinster', 'crusaders', 'northampton'][seed % 5], 'Try Mix', 9100 + seed)
  const fxs = g.fixtures.filter(f => g.clubs[f.homeId] && g.clubs[f.awayId]).slice(0, 10)
  for (const [i, fx] of fxs.entries()) {
    const ctx = beginMatch(g, fx, mulberry32(seed * 7919 + i), true, null)
    playHalf(g, ctx); playHalf(g, ctx)
    matches++; pts += ctx.home.score + ctx.away.score
    for (const e of ctx.events) {
      if (e.type !== 'TRY' || !e.k) continue
      tries++
      const kd = kind(e.k); by.set(kd, (by.get(kd) ?? 0) + 1)
      // metres from the line the scorers were attacking, where the play began
      const f = e.fld ?? 95
      const m = e.teamId === fx.homeId ? 100 - f : f
      dist[band(m)]++
      if (kd === 'intercept') intDist[band(m)]++
      if (kd === 'breakaway' && e.playerId != null) { const p = g.players[e.playerId]; if (p) breakPos.set(p.pos, (breakPos.get(p.pos) ?? 0) + 1); breakM.push(Number(e.v?.m ?? 0)) }
      if (m >= 40 && e.playerId != null) { const p = g.players[e.playerId]; if (p) longPos.set(p.pos, (longPos.get(p.pos) ?? 0) + 1) }
    }
  }
}
const per = (n: number) => (n / matches).toFixed(3)
console.log(`${matches} matches: ${(pts / matches).toFixed(1)} points, ${(tries / matches).toFixed(2)} tries a match`)
for (const [k, n] of [...by].sort((a, b) => b[1] - a[1])) console.log(`  ${k.padEnd(12)} ${per(n)} a match (${(100 * n / tries).toFixed(1)}% of tries)`)
console.log(`  from 0-9m ${per(dist[0])}, 10-21m ${per(dist[1])}, 22-39m ${per(dist[2])}, 40-59m ${per(dist[3])}, 60m+ ${per(dist[4])}`)
console.log(`  intercepts by distance: ${intDist.join(' / ')}`)
console.log(`  breakaway scorers: ${[...breakPos].sort((a, b) => b[1] - a[1]).map(([p, n]) => `${p} ${n}`).join(', ')}`)
console.log(`  long-range scorers by position: ${[...longPos].sort((a, b) => b[1] - a[1]).map(([p, n]) => `${p} ${n}`).join(', ')}`)
const r = (k: string) => (by.get(k) ?? 0) / matches
if (!process.env.MEASURE) {
  ok(r('charge-down') >= 1 / 16 && r('charge-down') <= 1 / 8, `a charge-down try about one match in twelve (one in ${(1 / Math.max(r('charge-down'), 1e-9)).toFixed(1)})`)
  ok(r('breakaway') >= 0.15 && r('breakaway') <= 0.45, `a breakaway from deep, run in, now and then (${per(by.get('breakaway') ?? 0)} a match)`)
  const back3 = ['WG', 'FB'].reduce((s, p) => s + (breakPos.get(p) ?? 0), 0), props = ['LP', 'TP'].reduce((s, p) => s + (breakPos.get(p) ?? 0), 0)
  ok(back3 > 15 * Math.max(1, props), `the breakaways are the back three's, a prop's almost never (back three ${back3}, props ${props})`)
  ok(breakM.length > 0 && Math.min(...breakM) < 50 && Math.max(...breakM) > 70, `breakaways from the middle and from deep (${Math.min(...breakM)}m to ${Math.max(...breakM)}m)`)
  ok(r('intercept') > 0.1, `intercept tries happen (${per(by.get('intercept') ?? 0)} a match)`)
  ok(r('penalty try') > 0.05, `penalty tries happen (${per(by.get('penalty try') ?? 0)} a match)`)
}
done('TRY MIX PROBE', 'tries from anywhere')
