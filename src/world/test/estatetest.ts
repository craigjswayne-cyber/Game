/**
 * THE ESTATE VIEW ON THE TEST PAGE (2.0, The Estate in your club's style):
 * the Infrastructure screen's 3D ground (estate.ts) on its own, for checking
 * a style at every level and in every light. Open /world-test.html?scene=estate
 *
 *   ?club=leicester   the club (its colours, its name on the clubhouse)
 *   ?cap=N            the seats (the ground's level); ?fac=0..5 every facility
 *   ?style=brick      standard, brick, timber or concrete
 *   ?look=sun         any of the eight light looks
 *   ?h=420            the card's height in CSS pixels (the width is the page's)
 *   ?over=1           the estate from above, as Infrastructure shows it (the plan)
 */
import { newGame } from '../../game/newgame'
import { groundFor } from '../fromgame'
import { createEstateView } from '../estate'
import { FAC_IDS } from '../facilities'
import type { LightLook } from '../light'
import type { GroundSpec } from '../ground'

const q = new URLSearchParams(location.search)
const CLUB = q.get('club') ?? 'leicester'
const g = newGame(CLUB, 'Estate Test', 2026, undefined, 'coach', 'm')
const spec = groundFor(g, CLUB)
if (Number(q.get('cap')) > 0) spec.capacity = Number(q.get('cap'))
if (q.get('fac') && spec.facilities) for (const id of FAC_IDS) spec.facilities[id] = Math.max(0, Math.min(5, Number(q.get('fac')) || 0))
if (q.get('style')) spec.style = q.get('style') as GroundSpec['style']
const look = (q.get('look') ?? 'sun') as LightLook

document.body.style.margin = '0'
document.body.style.background = '#101413'
const root = document.getElementById('root')!
const box = document.createElement('div')
box.style.cssText = `position:relative;width:100vw;height:${Number(q.get('h')) || 420}px;overflow:hidden`
root.appendChild(box)
const v = createEstateView({ lite: q.get('lite') === '1', motion: false, overhead: q.get('over') === '1' })
v.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%'
box.appendChild(v.canvas)
v.rebuild(spec, look)
const r = box.getBoundingClientRect()
v.resize(r.width, r.height)
box.style.background = v.backdrop()
;(window as unknown as { __estate?: unknown; __ready?: boolean }).__estate = v
;(window as unknown as { __ready?: boolean }).__ready = true

// ?probe=1: THE STYLE PROBE. Every style at every ground level and four estate levels is
// built, and checked against the standard build of the same ground: the same plots (taps
// and the reveal rely on them), each facility's footprint within half a metre or so of the
// standard one (a style never makes a building bigger), and the triangles it costs.
if (q.get('probe')) {
  void import('../ground').then(({ buildGround }) => import('three').then(THREE => {
    const out: string[] = []
    let fails = 0
    const foot = (gr: ReturnType<typeof buildGround>) => {
      const m: Record<string, number[]> = {}
      gr.root.updateMatrixWorld(true)
      for (const r of gr.reveals) {
        if (r.id === 'pitch' || r.id === 'stadium') continue
        const b = new THREE.Box3().setFromObject(r.obj)
        if (!b.isEmpty()) m[r.id] = [b.max.x - b.min.x, b.max.z - b.min.z, b.max.y]
      }
      let tris = 0
      gr.root.traverse(o => { const me = o as import('three').Mesh; if (me.isMesh && me.geometry) tris += (me.geometry.index ? me.geometry.index.count : me.geometry.attributes.position.count) / 3 })
      return { m, tris, plots: JSON.stringify(gr.plots.map(p => [p.id, p.x, p.z, p.w, p.d])) }
    }
    for (const cap of [1500, 4000, 7000, 14000, 30000, 50000]) for (const lv of [0, 1, 3, 5]) {
      const base: GroundSpec = { ...groundFor(g, CLUB), capacity: cap, reveal: [...FAC_IDS] }
      base.facilities = Object.fromEntries(FAC_IDS.map(id => [id, lv]))
      const std = foot(buildGround({ ...base, style: 'standard' }))
      for (const st of ['brick', 'timber', 'concrete'] as const) {
        const s = foot(buildGround({ ...base, style: st }))
        const bad: string[] = []
        if (s.plots !== std.plots) bad.push('plots differ')
        for (const [id, [w, d]] of Object.entries(s.m)) {
          const o = std.m[id]
          if (!o) { bad.push(`${id} drawn only in ${st}`); continue }
          if (w > o[0] + 1.6 || d > o[1] + 1.6) bad.push(`${id} ${w.toFixed(1)}x${d.toFixed(1)} vs ${o[0].toFixed(1)}x${o[1].toFixed(1)}`)
        }
        if (bad.length) fails++
        out.push(`cap ${cap} fac ${lv} ${st}: tris ${Math.round(s.tris)} (standard ${Math.round(std.tris)})${bad.length ? '  FAIL ' + bad.join('; ') : ''}`)
      }
    }
    out.push(fails ? `STYLE PROBE FAILED (${fails})` : 'STYLE PROBE PASSED: every style at every level keeps the plots and the footprints')
    ;(window as unknown as { __probe?: string[] }).__probe = out
  }))
}
