import { newGame } from '../../src/game/newgame'
import { processWeekAndAdvance } from '../../src/game/season'
import { squadDepth } from '../../src/game/chairman'
import { sortTable } from '../../src/game/schedule'
import { setRelease2, ALL_OFF } from '../../src/game/release2'
if (process.env.OFF) setRelease2(ALL_OFF)
const spear = (a: number[], b: number[]) => { const n = a.length; const rk = (x: number[]) => { const o = x.map((v, i) => [v, i]).sort((p, q) => p[0] - q[0]); const r = new Array(n); o.forEach((p, i) => r[p[1]] = i); return r }; const ra = rk(a), rb = rk(b); let d = 0; for (let i = 0; i < n; i++) d += (ra[i] - rb[i]) ** 2; return 1 - 6 * d / (n * (n * n - 1)) }
const out: Record<string, number[][]> = { pos: [], sq: [], posSq: [], move: [] }
for (const seed of [3, 7, 11, 19]) {
  const g = newGame('bath', 'Sw', seed)
  const lgs = ['prem', 'top14']
  const snap = () => Object.fromEntries(lgs.map(l => { const c = g.comps[l]; const ids = [...(c?.teamIds ?? [])]; return [l, { ids, depth: ids.map(id => squadDepth(g, id)) }] }))
  let prevPos: Record<string, Record<string, number>> = {}, prevDepth: Record<string, Record<string, number>> = {}
  let season = g.season, start = snap(), guard = 0
  let last: Record<string, string[]> = {}
  while (g.season < season + 4 && guard++ < 300) {
    for (const l of lgs) { const t = g.comps[l]?.table; if (t?.some((r: any) => r.p > 0)) last[l] = sortTable(t).map((r: any) => r.teamId) }
    processWeekAndAdvance(g)
    if (g.annual) (g as any).annual = null
    if (g.season !== season) {
      for (const l of lgs) {
        const fin: Record<string, number> = Object.fromEntries((last[l] ?? []).map((id: string, i: number) => [id, i + 1]))
        const ids = start[l].ids.filter(id => fin[id] != null)
        if (!ids.length) continue
        const dep = Object.fromEntries(start[l].ids.map((id, i) => [id, start[l].depth[i]]))
        out.posSq.push([spear(ids.map(i => fin[i]), ids.map(i => -dep[i]))])
        if (prevPos[l]) { const both = ids.filter(i => prevPos[l][i] != null); out.pos.push([spear(both.map(i => fin[i]), both.map(i => prevPos[l][i]))]); out.sq.push([spear(both.map(i => dep[i]), both.map(i => prevDepth[l][i]))]); out.move.push([both.reduce((a, i) => a + Math.abs(fin[i] - prevPos[l][i]), 0) / both.length]) }
        prevPos[l] = fin; prevDepth[l] = dep
      }
      season = g.season; start = snap()
    }
  }
}
const m = (k: string) => (out[k].reduce((a, x) => a + x[0], 0) / Math.max(1, out[k].length)).toFixed(2)
console.log(process.env.OFF ? '1.9.22' : 'step3', 'finish vs last finish', m('pos'), '| squad vs last squad', m('sq'), '| finish vs squad at start', m('posSq'), '| mean places moved', m('move'), 'n', out.pos.length, out.posSq.length)
