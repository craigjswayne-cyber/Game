// Straight carries (2.0.0, Craig, 20 Dec 2026: "still sideways running"): in a
// highlight a carrier runs at the line, not along it. The share of each clip
// style's carrying time spent mostly across the pitch (moving more than 1.5x
// as far across as forward) was 30% for phase play before the receiver was
// lined up with his carry (bake.ts carryTo); it is held under 20% here.
import { ok, done } from './lib/probe'
import { newGame } from '../src/game/newgame'
import { beginMatch, playHalf } from '../src/game/matchEngine'
import { mulberry32 } from '../src/game/rng'
import { buildClip, momentAt } from '../src/ui/highlight/build'
import { clipLength, frameAt } from '../src/ui/highlight/bake'
const by = new Map<string, { n: number; side: number; run: number }>()
for (let seed = 1; seed <= 4; seed++) {
  const g = newGame('leicester', 'X', 400 + seed)
  const fxs = g.fixtures.filter(f => g.clubs[f.homeId] && g.clubs[f.awayId]).slice(0, 8)
  for (const [i, fx] of fxs.entries()) {
    const ctx = beginMatch(g, fx, mulberry32(seed * 31 + i), true, null)
    playHalf(g, ctx); playHalf(g, ctx)
    ctx.events.forEach((e, m) => {
      const kind = momentAt(ctx.events, m, fx.homeId, 'extended'); if (!kind) return
      const c = buildClip(ctx.events, m, kind, fx.homeId, () => 11, { home: ['#c00', '#fff'], away: ['#00c', '#fff'] }, {} as any, () => 'x'); if (!c) return
      const L = clipLength(c); const key = c.style + (c.move ? ':move' : '')
      const r = by.get(key) ?? { n: 0, side: 0, run: 0 }; r.n++
      let prev = frameAt(c, 0)
      for (let t = 0.2; t < L; t += 0.2) {
        const f = frameAt(c, t)
        const k = f.carrying.findIndex(x => x > 0)
        if (k >= 0) { const a = k < 15 ? f.att[k] : f.def[k - 15], b = k < 15 ? prev.att[k] : prev.def[k - 15]
          const dx = Math.abs(a.x - b.x), dy = Math.abs(a.y - b.y)
          if (dx + dy > 0.6) { r.run++; if (dy > 1.5 * dx) r.side++ } }
        prev = f
      }
      by.set(key, r)
    })
  }
}
const pct = (k: string) => { const v = by.get(k); return v ? 100 * v.side / Math.max(1, v.run) : 0 }
console.log(JSON.stringify([...by].map(([k, v]) => [k, v.n, pct(k).toFixed(1) + '%'])))
ok(pct('phases') < 20, `phase play: carriers run at the line (${pct('phases').toFixed(1)}% of carrying time across it)`)
ok(pct('overlap') < 10, `an overlap: the carry is up the pitch (${pct('overlap').toFixed(1)}% across)`)
ok(pct('break') < 10 && pct('intercept') < 10, `a breakaway and an intercept are runs for the line (${pct('break').toFixed(1)}%, ${pct('intercept').toFixed(1)}%)`)
done('STRAIGHT CARRY PROBE', 'carriers run at the line')
