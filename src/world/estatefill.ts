/**
 * THE ESTATE, FILLED UP (Craig, 16 Dec 2026 00:11: "Make sure it's fully filled up").
 *
 * Everything that turns the open lawn of the estate plan into a place, in the
 * spirit of 1.9.21's painted map (never traced): the town on both sides (terraces
 * along winding side streets, a church with a spire, a pub, a parade of shops, a
 * second roundabout), the amenities between the ring road and the river
 * (allotments, a play area, picnic tables, tennis courts, a five-a-side cage, a car
 * park, the club's maintenance yard), fields over the river, sidings, a signal box
 * and warehouses past the railway, a bus corner with its buses, a cycle path round
 * the ring, tree lines along the paths, and each plot landscaped round its building
 * (paths to the doors, shrubs, flower beds, planters, benches, bins, bike racks).
 * Parked cars line the streets and a few drive round the ring.
 *
 * Plan units on the plan's layer, as estateland.ts. Cheap: the painted pieces fold
 * into one draw (bake.ts), the shrubs are one instanced draw, the small clutter
 * casts no shadow, and lighter graphics leaves the clutter out altogether (no
 * shrubs, beds, benches, traffic, chimneys or garden fences), keeping the town,
 * the courts, the roads and the trees.
 */
import * as THREE from 'three'
import * as PR from './props'
import { gableRoof, type Parts } from './props'

export type Rect = [number, number, number, number]

/** how far past the plan's edge the river, the railway, the rows along them and the roads out
 *  run, so at any card size they leave the picture on both sides (Craig 16 Dec 07:11) */
export const EDGE = 150

export interface FillKit {
  P: Parts; L: THREE.Group; rnd: () => number; lite: boolean
  R: (u0: number, u1: number, v0: number, v1: number, c: string | THREE.Material, y: number) => void
  B: (u0: number, u1: number, v0: number, v1: number, h: number, c: string | THREE.Material, y?: number, shadow?: boolean) => void
  at: (obj: THREE.Object3D, u: number, v: number, ry?: number, s?: number) => THREE.Object3D
  disc: (u: number, v: number, r: number, c: string, y: number, segs?: number) => void
  ring: (u: number, v: number, r0: number, r1: number, c: string, y: number, segs?: number) => void
  roadAcross: (v: number, u0: number, u1: number) => void
  /** trees to plant: [u, v, scale, crowns at most] */
  spots: [number, number, number, number?][]
  /** what is built on: the woods keep out */
  taken: Rect[]
}

export interface FillLayout {
  RU: number; RV: number; hw: number; UE: number; VT: number; VB: number
  /** the river's centre line and its half width; the towpath's line */
  river: (u: number) => number; RHW: number; tow: (u: number) => number
  /** the roads out of the ring: [side, v] */
  exits: [number, number][]
  /** the hedged plots and what stands on them */
  hedged: Rect[]; blocked: Rect[]
  /** the paths inside the ring: u of those down the picture, v of those across */
  pathU: number[]; pathV: number[]
  /** the hole the ground stands in */
  hole: Rect
}

const ASPHALT = '#55585a', KERB = '#cfc8b8', LINE = '#efece4', PAVE = '#bdb5a3', CYCLE = '#a0584a', GRAVEL = '#b9ab8c'
const WALLS = ['#a86a52', '#b9785a', '#d8cfc0', '#c9b38f', '#9a5f4a', '#e2ddd2', '#b58b6a']
const ROOFS = ['#8a5a48', '#6b6460', '#9a6a52', '#5a4a44', '#7a6a5e']
const GARDENS = ['#6f9a42', '#78a24a', '#66903d']
const SHRUB = ['#3f6a2e', '#4e7a34', '#5d8a3a', '#c86a8a', '#8a6ab0', '#d9c24a', '#e8e4da', '#b84a3a']

/** a flat strip along a line of points [u, v], half width hw */
function strip(pts: [number, number][], hw: number, y: number, mat: THREE.Material): THREE.Mesh {
  const pos: number[] = [], idx: number[] = []
  pts.forEach(([u, v], i) => {
    const [pu, pv] = pts[Math.max(0, i - 1)], [nu, nv] = pts[Math.min(pts.length - 1, i + 1)]
    const du = nu - pu, dv = nv - pv, n = Math.hypot(du, dv) || 1
    const ou = -dv / n * hw, ov = du / n * hw
    pos.push(v - ov, y, -(u - ou), v + ov, y, -(u + ou))
    if (i < pts.length - 1) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3) }
  })
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setIndex(idx); geo.computeVertexNormals()
  if (geo.attributes.normal.getY(0) < 0) {
    const r: number[] = []
    for (let i = 0; i < idx.length; i += 3) r.push(idx[i], idx[i + 2], idx[i + 1])
    geo.setIndex(r); geo.computeVertexNormals()
  }
  const m = new THREE.Mesh(geo, mat); m.receiveShadow = true
  return m
}

export function fillEstate(K: FillKit, o: FillLayout): void {
  const { P, L, rnd, lite, R, B, at } = K
  const { RU, RV, hw, UE, VT, VB } = o
  const paint = (c: string) => P.mat(c)
  const pick = <T>(a: readonly T[]) => a[Math.floor(rnd() * a.length)]
  const take = (r: Rect) => K.taken.push(r)
  const shrubs: [number, number, number, number][] = []
  const inRect = (u: number, v: number, [a, b, c, d]: Rect, m = 0) => u > a - m && u < b + m && v > c - m && v < d + m
  /** a box that stands for clutter: no shadow, and left out in lighter graphics */
  const bit = (u0: number, u1: number, v0: number, v1: number, h: number, c: string | THREE.Material, y = 0) => { if (!lite) B(u0, u1, v0, v1, h, c, y, false) }
  /** a house: walls, a gable roof with its ridge down the picture (front on the street side) */
  const house = (u0: number, u1: number, v0: number, v1: number, h: number, wall: string, roof: string) => {
    B(u0, u1, v0, v1, h, wall)
    const r = gableRoof(v1 - v0 + 0.3, u1 - u0 + 0.6, 2.2, P.roofOf(roof), h, (v0 + v1) / 2, -(u0 + u1) / 2)
    L.add(r)
    if (!lite) { const cu = u0 + (u1 - u0) * 0.3; B(cu - 0.4, cu + 0.4, v0 + 0.5, v0 + 1.3, h + 2.6, '#7a5a4a', 0, false) }
  }
  const car = (u: number, v: number, ry: number) => { if (!lite) { const c = PR.car(P, rnd); c.traverse(m => { m.castShadow = false }); at(c, u, v, ry, 1) } }

  // ---- THE CYCLE PATH round the outside of the ring road, top and sides ----
  const cy = RV + hw + 2.6, cu = RU + hw + 2.6
  R(-cu - 1, cu + 1, -cy - 1, -cy + 1, CYCLE, 0.05)
  for (const s of [-1, 1]) R(s * cu - 1, s * cu + 1, -cy - 1, RV + hw, CYCLE, 0.05)
  for (let u = -cu + 6; u < cu; u += 14) R(u, u + 2.4, -cy - 0.08, -cy + 0.08, LINE, 0.08)
  take([-cu - 2, cu + 2, -cy - 2, -cy + 2])

  // ---- THE TOWN ON BOTH SIDES: a winding side street with terraces along it ----
  const SU = RU + 17
  for (const s of [-1, 1]) {
    const ph = s < 0 ? 0.4 : 2.1
    const g = (v: number) => s * (SU + 2.4 * Math.sin(v / 31 + ph))
    const sv0 = -cy - 14, sv1 = RV + 24
    const pts: [number, number][] = []
    for (let v = sv0; v <= sv1; v += 4) pts.push([g(v), v])
    // pavements, the road, its kerbs and the dashed line
    L.add(strip(pts, 5.4, 0.04, paint(PAVE)))
    L.add(strip(pts, 3.6, 0.06, paint(ASPHALT)))
    for (let v = sv0 + 3; v < sv1 - 3; v += 7) { const u = g(v + 1.7); R(u - 0.15, u + 0.15, v, v + 3.4, LINE, 0.09) }
    take([Math.min(s * (SU - 6), s * (SU + 34)), Math.max(s * (SU - 6), s * (SU + 34)), sv0 - 6, sv1 + 6])
    // a turning circle at each end
    for (const v of [sv0, sv1]) K.disc(g(v), v, 6.2, ASPHALT, 0.065, 18)
    // the junction with the road out of the ring: a crossroads, or the second roundabout
    const ex = o.exits.find(([side]) => side === s)
    const jv = ex ? ex[1] : 1e9
    if (ex && s > 0) {
      K.disc(g(jv), jv, 8.5, ASPHALT, 0.07); K.ring(g(jv), jv, 8.5, 9.2, KERB, 0.068)
      K.disc(g(jv), jv, 4.2, '#7aa04a', 0.11); K.ring(g(jv), jv, 4.2, 4.8, KERB, 0.12)
      for (let a = 0; a < Math.PI * 2; a += Math.PI / 6) R(g(jv) + Math.cos(a) * 6.4 - 0.2, g(jv) + Math.cos(a) * 6.4 + 0.2, jv + Math.sin(a) * 6.4 - 0.7, jv + Math.sin(a) * 6.4 + 0.7, LINE, 0.1)
      if (!lite) for (let i = 0; i < 5; i++) shrubs.push([g(jv) + (rnd() - 0.5) * 5, jv + (rnd() - 0.5) * 5, 0.8, 3 + Math.floor(rnd() * 5)])
    } else if (ex) {
      // crossroads: give-way lines and a zebra across the side street
      for (const dv of [-hw - 1.2, hw + 1.2]) R(g(jv) - 3.4, g(jv) + 3.4, jv + dv - 0.2, jv + dv + 0.2, LINE, 0.1)
    }
    // the inner verge: a line of trees and street lamps between the cycle path and the street
    for (let v = sv0 + 6; v < sv1 - 4; v += 9) {
      if (Math.abs(v - jv) < 12) continue
      const u = (Math.abs(g(v)) - 7.6) * s
      if (Math.abs(u) - (RU + hw + 4.5) < 1.2) continue
      K.spots.push([u, v, 0.8 + rnd() * 0.25, 2])
    }
    for (let v = sv0 + 10; v < sv1; v += 26) if (Math.abs(v - jv) > 12) at(PR.lampPost(P, 6), g(v) - s * 4.6, v, s < 0 ? 0 : Math.PI, 1.4)
    // THE ROWS on the outer side: front gardens, terraces in blocks with alleys between, back
    // gardens with fences and sheds. A church, a pub, a parade of shops where the town gathers
    const special = s < 0
      ? [{ kind: 'church', v0: -116, v1: -84 }, { kind: 'pub', v0: 20, v1: 36 }]
      : [{ kind: 'shops', v0: -78, v1: -52 }, { kind: 'shops', v0: -28, v1: -6 }]
    let v = sv0 + 8
    while (v < sv1 - 6) {
      if (Math.abs(v - jv) < 9) { v = jv + 9; continue }
      const sp = special.find(x => v >= x.v0 - 1 && v < x.v1)
      const front = Math.abs(g(v)) + 7.4
      const uIn = s * front, uOut = s * (front + 8)
      const [a0, a1] = s < 0 ? [uOut, uIn] : [uIn, uOut]
      if (sp) {
        if (sp.kind === 'church') {
          // the churchyard, the nave down the picture, the tower and its spire by the street
          R(Math.min(a0, a1) - 8, Math.max(a0, a1) + 6, sp.v0, sp.v1, '#6f9442', 0.03)
          const n0 = s < 0 ? a0 - 2 : a0 + 2, n1 = s < 0 ? a1 - 2 : a1 + 2
          B(Math.min(n0, n1) + 1, Math.max(n0, n1) - 1, sp.v0 + 7, sp.v1 - 3, 6, '#a39a88')
          L.add(gableRoof(sp.v1 - sp.v0 - 10 + 0.4, Math.abs(n1 - n0) - 1.4, 3.2, P.roofOf('#4a525c'), 6, (sp.v0 + 7 + sp.v1 - 3) / 2, -(n0 + n1) / 2))
          const tu = (n0 + n1) / 2
          B(tu - 2.4, tu + 2.4, sp.v0 + 2, sp.v0 + 7, 12, '#a39a88')
          L.add(PR.pyramid(4.6, 11, 4.6, P.roofOf('#4a525c'), sp.v0 + 4.5, 12, -tu))
          if (!lite) for (let i = 0; i < 14; i++) bit(tu - 7 + (i % 7) * 2, tu - 6.4 + (i % 7) * 2, sp.v1 - 1.6 - Math.floor(i / 7) * 2, sp.v1 - 1.2 - Math.floor(i / 7) * 2, 0.6, '#c9c4b8')
          for (let i = 0; i < 4; i++) K.spots.push([tu + s * (7 + rnd() * 3), sp.v0 + 4 + i * 8, 0.9, 2])
        } else if (sp.kind === 'pub') {
          house(a0, a1, sp.v0, sp.v0 + 11, 5, '#e8e1d2', '#3f3a36')
          B(s < 0 ? a1 - 0.2 : a0 - 0.4, s < 0 ? a1 + 0.4 : a0 + 0.2, sp.v0 + 2, sp.v0 + 9, 0.9, '#2f4a38', 3.2, false)
          // the beer garden behind, its tables and parasols
          R(Math.min(a0, a1), Math.max(a0, a1), sp.v0 + 11.5, sp.v1, '#c9bfa8', 0.04)
          if (!lite) for (let i = 0; i < 4; i++) {
            const tu = Math.min(a0, a1) + 2 + (i % 2) * 4, tv = sp.v0 + 13 + Math.floor(i / 2) * 4
            at(PR.picnicTable(P), tu, tv, 0, 1.3)
            K.disc(tu, tv, 1.4, i % 2 ? '#b84a3a' : '#e8e4da', 2.6, 8)
          }
          at(PR.flagPole(P, '#7a2f2f', 4), s < 0 ? a1 + 1 : a0 - 1, sp.v0 + 1, 0, 1.2)
        } else {
          // a parade of shops: flat roofs, coloured awnings on the street side
          for (let w = sp.v0; w < sp.v1 - 3; w += 5.4) {
            B(a0, a1, w, w + 5, 4.6, pick(['#d8cfc0', '#c9b38f', '#e2ddd2', '#b9785a']))
            B(a0, a1, w + 0.1, w + 4.9, 0.4, '#5d6369', 4.6, false)
            const awn = pick(['#2f6a8a', '#b84a3a', '#2f4a38', '#d9a23a', '#7a2f6a'])
            B(s < 0 ? a1 - 0.1 : a0 - 1.6, s < 0 ? a1 + 1.6 : a0 + 0.1, w + 0.4, w + 4.6, 0.3, awn, 2.6, false)
          }
          R(Math.min(a0, a1) - (s < 0 ? 4 : 0), Math.max(a0, a1) + (s > 0 ? 4 : 0), sp.v0, sp.v1, '#9d9a92', 0.03)
          for (let w = sp.v0 + 2; w < sp.v1 - 2; w += 5) car(s < 0 ? Math.min(a0, a1) - 2.4 : Math.max(a0, a1) + 2.4, w + 1.5, 0)
        }
        v = sp.v1 + 3
        continue
      }
      // a terrace of three to six houses, a front garden each, then an alley
      const n = 3 + Math.floor(rnd() * 4), w = 4.4
      const wall = pick(WALLS), roof = pick(ROOFS)
      for (let i = 0; i < n && v + w < sv1 - 6; i++) {
        if (Math.abs(v + w / 2 - jv) < 9 || special.some(x => v + w > x.v0 - 1 && v < x.v1)) break
        const fu = Math.abs(g(v + w / 2)) + 7.4
        const h0 = s * fu, h1 = s * (fu + 7.5)
        house(Math.min(h0, h1), Math.max(h0, h1), v, v + w - 0.1, 4.2 + (n > 4 ? 0.8 : 0), wall, roof)
        // front garden and its path, the back garden to the fence, a shed now and then
        const gF0 = s * (fu - 2.3), gB1 = s * (fu + 19)
        R(Math.min(gF0, h0), Math.max(gF0, h0), v + 0.2, v + w - 0.3, pick(GARDENS), 0.03)
        R(Math.min(h1, gB1), Math.max(h1, gB1), v + 0.2, v + w - 0.3, pick(GARDENS), 0.03)
        bit(Math.min(h1, gB1), Math.max(h1, gB1), v + w - 0.35, v + w - 0.15, 1, '#7d5a42')
        if (rnd() < 0.3) bit(s * (fu + 16) - 1, s * (fu + 16) + 1, v + 1, v + 3, 1.6, '#6b5a48')
        if (!lite && rnd() < 0.4) shrubs.push([s * (fu - 1.2), v + w / 2, 0.7, Math.floor(rnd() * SHRUB.length)])
        if (!lite && rnd() < 0.35) K.spots.push([s * (fu + 13 + rnd() * 4), v + w / 2, 0.75, 2])
        // a car parked at the kerb outside
        if (rnd() < 0.45) car(g(v + w / 2) + s * 2.2, v + w / 2, 0)
        v += w
      }
      v += 3
    }
    // past the gardens, a fringe of trees to the edge of the picture
    for (let vv = sv0 - 10; vv < sv1 + 14; vv += lite ? 9 : 6) for (let k = 0; k < (lite ? 1 : 2); k++) K.spots.push([s * (Math.abs(g(vv)) + 29 + k * 6 + rnd() * 3), vv + rnd() * 3, 1.1 + rnd() * 0.4, 2])
  }

  // ---- THE ROADS OUT, carried on from the side streets to the edge ----
  for (const [s, v] of o.exits) {
    const u0 = s < 0 ? -UE - EDGE : SU, u1 = s < 0 ? -SU : UE + EDGE
    K.roadAcross(v, u0, u1)
    take([u0, u1, v - hw - 2, v + hw + 2])
  }

  // ---- THE STRIP BETWEEN THE RING ROAD AND THE RIVER: allotments, play, picnics, courts ----
  {
    const t0 = -cy - 2.4, bankAt = (u: number) => o.river(u) + o.RHW + 3.2
    const t1 = Math.max(...Array.from({ length: 30 }, (_, i) => bankAt(-UE + i * UE / 15)))
    const v0 = t1 + 0.6, v1 = t0 - 0.6
    take([-cu, cu, v0, v1])
    // allotments: rows of beds, sheds and water butts, a path through
    {
      const a0 = -138, a1 = -112
      R(a0, a1, v0, v1, '#7c6a4c', 0.03)
      for (let u = a0 + 1; u < a1 - 2; u += 4.2) for (let vv = v0 + 1; vv < v1 - 1.5; vv += 3.2) R(u, u + 3.4, vv, vv + 2.4, pick(['#5d8a3a', '#6a5038', '#7aa04a', '#8a6a40', '#4f7a34']), 0.05)
      for (const u of [a0 + 3, a1 - 5]) B(u, u + 2.4, v0 + 0.8, v0 + 2.6, 2, pick(['#6b5a48', '#3e5c46', '#7d5a42']))
      bit(a0 + 12, a0 + 13, v1 - 2, v1 - 1, 1.1, '#2f4a38')
    }
    // the play area: soft surface, swings, a slide, a little roundabout
    {
      const a0 = -108, a1 = -94
      R(a0, a1, v0, v1, '#b8794a', 0.04)
      B(a0 + 1, a0 + 1.2, v0 + 2, v0 + 2.2, 3, '#c9a24a'); B(a0 + 6, a0 + 6.2, v0 + 2, v0 + 2.2, 3, '#c9a24a'); B(a0 + 1, a0 + 6.2, v0 + 2, v0 + 2.2, 0.2, '#c9a24a', 3)
      B(a1 - 4, a1 - 1, v1 - 5, v1 - 4, 2.4, '#2f6a8a'); B(a1 - 4, a1 - 1, v1 - 4, v1 - 1, 0.4, '#d9c24a', 1)
      K.disc(a0 + 4, v1 - 3, 1.6, '#b84a3a', 0.3, 10)
      for (const u of [a0 - 1, a1 + 1]) bit(u - 0.1, u + 0.1, v0, v1, 1, '#2f4a38')
    }
    // the picnic area under the trees
    {
      const a0 = -90, a1 = -70
      R(a0, a1, v0, v1, '#7fa64c', 0.03)
      for (let i = 0; i < 4; i++) at(PR.picnicTable(P), a0 + 3 + i * 4.6, (v0 + v1) / 2 + (i % 2 ? 2 : -2), 0, 1.4)
      for (const u of [a0 + 1, a1 - 1]) K.spots.push([u, v0 + 2, 0.85, 3], [u, v1 - 2, 0.85, 3])
    }
    // two tennis courts, fenced
    {
      for (const a0 of [-58, -41]) {
        const a1 = a0 + 16
        R(a0, a1, v0, v1, '#3f6e8a', 0.04)
        R(a0 + 1.6, a1 - 1.6, v0 + 1.6, v1 - 1.6, '#5a8fae', 0.05)
        for (const vv of [v0 + 1.6, v1 - 1.6]) R(a0 + 1.6, a1 - 1.6, vv - 0.08, vv + 0.08, LINE, 0.06)
        for (const uu of [a0 + 1.6, a1 - 1.6, (a0 + a1) / 2]) R(uu - 0.08, uu + 0.08, v0 + 1.6, v1 - 1.6, LINE, 0.06)
        B((a0 + a1) / 2 - 0.1, (a0 + a1) / 2 + 0.1, v0 + 1, v1 - 1, 0.9, '#e8e4da', 0, false)
        for (const vv of [v0, v1]) bit(a0, a1, vv - 0.06, vv + 0.06, 2.4, '#2f4a38')
      }
    }
    // the five-a-side cage: artificial grass, white lines, goals and its fence
    {
      const a0 = -22, a1 = 2
      R(a0, a1, v0, v1, '#3f7a4c', 0.04)
      R((a0 + a1) / 2 - 0.08, (a0 + a1) / 2 + 0.08, v0 + 1, v1 - 1, LINE, 0.06)
      for (const uu of [a0 + 0.8, a1 - 1.4]) B(uu, uu + 0.6, (v0 + v1) / 2 - 1.6, (v0 + v1) / 2 + 1.6, 1.2, '#e8e4da', 0, false)
      for (const vv of [v0, v1]) B(a0, a1, vv - 0.06, vv + 0.06, 2.8, '#2f3a36', 0, false)
      for (const uu of [a0, a1]) B(uu - 0.06, uu + 0.06, v0, v1, 2.8, '#2f3a36', 0, false)
    }
    // the amenities car park
    {
      const a0 = 6, a1 = 52
      R(a0 - 0.6, a1 + 0.6, v0, v1, KERB, 0.02)
      at(PR.carPark(P, a1 - a0, Math.max(10, v1 - v0), lite ? 0 : 0.6, rnd, '#5f6264'), (a0 + a1) / 2, (v0 + v1) / 2, -Math.PI / 2, 1)
    }
    // THE CLUB'S MAINTENANCE YARD: a concrete yard behind a fence, sheds, the kit stacked up
    {
      const a0 = 64, a1 = 106
      R(a0, a1, v0, v1, '#9d9a92', 0.03)
      B(a0 + 1, a0 + 13, v0 + 0.8, v1 - 0.8, 3.6, '#5d7060'); B(a0 + 0.6, a0 + 13.4, v0 + 0.4, v1 - 0.4, 0.3, '#4a525c', 3.6)
      B(a0 + 15, a0 + 23, v0 + 0.8, v0 + 6, 3, '#7d5a42')
      // stacks: tackle bags, post protectors, flags, pallets of seed and line paint
      const kit = ['#1f2a36', '#b84a3a', '#2f6a8a', '#d9c24a', '#e8e4da', '#3e5c46']
      for (let i = 0; i < 10; i++) {
        const u = a0 + 26 + (i % 5) * 3, vv = v0 + 1.5 + Math.floor(i / 5) * 4
        B(u, u + 2.2, vv, vv + 2.2, 0.6 + (i % 3) * 0.4, kit[i % kit.length], 0, false)
      }
      // the tractor and the big mower
      B(a0 + 16, a0 + 19, v1 - 3.6, v1 - 1.4, 1.6, '#3e7a3a'); B(a0 + 16.4, a0 + 17.8, v1 - 3.4, v1 - 1.6, 1, '#3a4652', 1.6)
      B(a0 + 20.5, a0 + 23.5, v1 - 3.4, v1 - 1.6, 0.9, '#c98a2b')
      for (const vv of [v0, v1]) bit(a0, a1, vv - 0.06, vv + 0.06, 1.8, '#3a3f44')
      bit(a1 - 0.06, a1 + 0.06, v0, v1, 1.8, '#3a3f44')
    }
    // a community garden at the far end: beds of flowers round a lawn
    {
      const a0 = 110, a1 = 138
      R(a0, a1, v0, v1, '#7fa64c', 0.03)
      for (let i = 0; i < 6; i++) R(a0 + 1 + i * 4.5, a0 + 4.5 + i * 4.5, v0 + 1, v0 + 3, pick(['#c86a8a', '#d9c24a', '#8a6ab0', '#e8e4da', '#b84a3a']), 0.05)
      for (let i = 0; i < 6; i++) R(a0 + 1 + i * 4.5, a0 + 4.5 + i * 4.5, v1 - 3, v1 - 1, pick(['#c86a8a', '#d9c24a', '#8a6ab0', '#e8e4da', '#b84a3a']), 0.05)
      at(PR.bench(P), a0 + 10, (v0 + v1) / 2, Math.PI / 2, 1.4); at(PR.bench(P), a0 + 18, (v0 + v1) / 2, Math.PI / 2, 1.4)
    }
  }

  // ---- OVER THE RIVER: trees along the towpath, fields and hedgerows, a farm, the woods ----
  {
    for (let u = -UE - 70; u < UE + 70; u += 7 + rnd() * 3) {
      if ([-64, 58].some(b => Math.abs(u - b) < 5)) continue
      K.spots.push([u, o.tow(u) - 3.2, 0.95 + rnd() * 0.3, 2])
      K.spots.push([u + 3, o.river(u + 3) + o.RHW + 4.2, 0.8 + rnd() * 0.3, 2])
    }
    const f0 = Math.min(...Array.from({ length: 30 }, (_, i) => o.tow(-UE + i * UE / 15))) - 6.5
    const f1 = VT - 4
    const crops = [['#c9b66a', '#bba85c'], ['#8a6a4a', '#7a5c3e'], ['#86a94e', '#7a9c46'], ['#d9c84a', '#cbb93e'], ['#9cb25a', '#8fa64e']]
    let u = -UE - EDGE
    while (u < UE + EDGE) {
      const w = 34 + rnd() * 26, [c1, c2] = pick(crops)
      R(u, u + w, f1, f0, c1, 0.03)
      if (!lite) for (let x = u + 1.5; x < u + w - 1; x += 3) R(x, x + 1.3, f1 + 0.5, f0 - 0.5, c2, 0.04)
      // the hedgerow between this field and the next, with a tree now and then
      B(u + w - 0.7, u + w + 0.7, f1, f0, 1.4, P.leaf('#3c5d2a'))
      if (rnd() < 0.8) K.spots.push([u + w, f1 + (f0 - f1) * (0.3 + rnd() * 0.4), 1.1, 3])
      u += w + 1.4
    }
    B(-UE - EDGE, UE + EDGE, f0 - 0.7, f0 + 0.7, 1.4, P.leaf('#3c5d2a'))
    // a farmhouse and its barn off a track
    { const fu = 96, fv = (f0 + f1) / 2; R(fu - 1.4, fu + 1.4, fv, f0, GRAVEL, 0.05); house(fu - 6, fu + 6, fv - 8, fv - 1, 4.4, '#e2ddd2', '#5a4a44'); B(fu + 8, fu + 20, fv - 9, fv, 5.5, '#8a3a2e'); L.add(gableRoof(9.4, 12.6, 2.6, P.roofOf('#5d6369'), 5.5, fv - 4.5, -(fu + 14))) }
    take([-UE - EDGE, UE + EDGE, VT - 60, f0 + 1])
    // the woods along the very top: a fringe, no more
    for (let uu = -UE - 70; uu < UE + 70; uu += lite ? 10 : 5) for (let vv = f1 - 1; vv > VT - 26; vv -= lite ? 10 : 5) K.spots.push([uu + rnd() * 3, vv - rnd() * 3, 1.2 + rnd() * 0.5, 2])
  }

  // ---- PAST THE RAILWAY: sidings, the signal box, warehouses, a goods yard ----
  {
    const s0 = 185, s1 = 194
    R(-UE - EDGE, UE + EDGE, s0, s1, '#7d776c', 0.04)
    for (const tv of [187.5, 191.5]) for (const d of [-0.75, 0.75]) B(-UE - EDGE, UE + EDGE, tv + d - 0.12, tv + d + 0.12, 0.26, '#9aa0a6', 0.12, false)
    // wagons on the sidings
    const wag = ['#6a3a2e', '#3a4a5a', '#5a5a4a', '#2f4a38', '#8a6a3a']
    for (let i = 0; i < 9; i++) { const a = 10 + i * 13.5; B(a, a + 12.5, 186.2, 188.8, 2.6, wag[i % wag.length], 0.4) }
    for (let i = 0; i < 5; i++) { const a = -150 + i * 13.5; B(a, a + 12.5, 190.2, 192.8, 2.4, '#9aa0a6', 0.4) }
    // the signal box: a brick base, a glazed cab, a hipped roof, by the platform end
    { const su = -112, sv = 183.4; B(su - 3, su + 3, sv - 1.6, sv + 1.6, 3.2, '#9a5f4a'); B(su - 3, su + 3, sv - 1.6, sv + 1.6, 2, P.glass, 3.2); L.add(PR.pyramid(7.2, 1.8, 4, P.roofOf('#4a525c'), sv, 5.2, -su)); bit(su + 3, su + 5, sv - 0.5, sv + 0.5, 2.8, '#7d5a42') }
    // warehouses with their yards and lorries
    const w0 = 197, w1 = 214
    R(-UE - EDGE, UE + EDGE, w0 - 1.5, w1 + 4, '#8f8b82', 0.03)
    const sheds: [number, number, string][] = []
    for (let a = 14, i = 0; a > -UE - 70; i++) { const w = 38 + (i % 3) * 6; sheds.push([a - w, a, ['#a8a49a', '#7a8a7c', '#c4bba9', '#8fa0a8'][i % 4]]); a -= w + 6 }
    for (const [a0, a1, c] of sheds) {
      B(a0, a1, w0 + 4, w1, 7, c)
      L.add(gableRoof(w1 - w0 - 4 + 0.6, a1 - a0 + 0.6, 1.6, P.roofOf('#5d6369'), 7, (w0 + 4 + w1) / 2, -(a0 + a1) / 2))
      for (let x = a0 + 4; x < a1 - 4; x += 8) B(x, x + 4, w0 + 3.9, w0 + 4, 4, '#4a525c', 0, false)
      if (!lite) for (let x = a0 + 4; x < a1 - 10; x += 16) { B(x, x + 9, w0 - 0.6, w0 + 2.2, 2.8, '#e8e4da', 0.6); B(x + 9, x + 11.5, w0 - 0.4, w0 + 2, 2.4, pick(['#2f6a8a', '#b84a3a', '#2f4a38']), 0.4) }
    }
    // a goods yard of containers on the right
    const cont = ['#b84a3a', '#2f6a8a', '#d9a23a', '#3e7a3a', '#7a2f6a', '#8a8f95']
    const cols = Math.ceil((UE + 70 - 24) / 13)
    for (let i = 0; i < cols * 3; i++) {
      const cu0 = 24 + (i % cols) * 13, cv0 = w0 + Math.floor(i / cols) * 5.2
      B(cu0, cu0 + 12, cv0, cv0 + 4.4, 2.6 * (i % 3 === 0 ? 2 : 1), cont[(i * 7) % cont.length])
    }
    take([-UE - EDGE, UE + EDGE, s0 - 1, w1 + 5])
    for (let uu = -UE - 70; uu < UE + 70; uu += lite ? 10 : 5) for (let vv = w1 + 6; vv < VB + 26; vv += lite ? 10 : 5) K.spots.push([uu + rnd() * 3, vv + rnd() * 3, 1.2 + rnd() * 0.5, 2])
  }

  // ---- THE BUS CORNER by the station car park: a stand, a shelter, buses waiting ----
  {
    const a0 = 124, a1 = SU - 7, b0 = RV + hw + 1.4, b1 = 159
    R(a0, a1, b0, b1, ASPHALT, 0.05)
    for (let vv = b0 + 2; vv < b1 - 2; vv += 6.4) R(a0 + 1, a0 + 1.3, vv, vv + 5, LINE, 0.08)
    const bus = (u: number, v: number, c: string) => {
      B(u - 6.5, u + 6.5, v - 1.4, v + 1.4, 3.2, c, 0.3)
      B(u - 6, u + 6, v - 1.45, v + 1.45, 0.8, '#2a3440', 1.9, false)
      B(u - 6.3, u + 6.3, v - 1.2, v + 1.2, 0.2, '#e8e4da', 3.5)
    }
    bus((a0 + a1) / 2, b0 + 4, '#b84a3a'); bus((a0 + a1) / 2, b0 + 10.5, '#2f6a8a'); bus((a0 + a1) / 2 + 2, b0 + 17, '#b84a3a')
    take([a0 - 2, a1 + 2, b0 - 1, b1 + 1])
  }

  // ---- INSIDE THE RING: trees and lamps along every path ----
  {
    const [h0, h1, hv0, hv1] = o.hole
    const nearPath = (u: number, v: number) => o.pathU.some(p => Math.abs(u - p) < 3.6) || o.pathV.some(p => Math.abs(v - p) < 3.6)
      || (Math.abs(u) < 9 && v > hv1) || (Math.abs(u) < 3.5 && v < hv0)
    const ok = (u: number, v: number) => !nearPath(u, v) && !o.hedged.some(r => inRect(u, v, r, 0.6)) && !inRect(u, v, [h0, h1, hv0, hv1], 1)
    for (const pu of o.pathU) for (const d of [-4.3, 4.3]) for (let v = -RV + hw + 4; v < RV - hw - 2; v += lite ? 15 : 7.5) {
      const u = pu + d
      if (ok(u, v)) K.spots.push([u, v, 0.72 + rnd() * 0.15, 2])
    }
    for (const pv of o.pathV) for (const d of [-4.3, 4.3]) for (let u = -RU + hw + 4; u < RU - hw - 2; u += lite ? 15 : 7.5) {
      const v = pv + d
      if (ok(u, v)) K.spots.push([u, v, 0.72 + rnd() * 0.15, 2])
    }
    for (const pu of o.pathU) for (let v = -RV + 20; v < RV - 10; v += 22) at(PR.lampPost(P, 6), pu + 2.6, v, Math.PI, 1.2)
    for (const pv of o.pathV) for (let u = -RU + 20; u < RU - 10; u += 22) if (!o.pathU.some(p => Math.abs(u - p) < 4)) at(PR.lampPost(P, 6), u, pv - 2.6, -Math.PI / 2, 1.2)
  }

  // ---- EACH PLOT LANDSCAPED round what stands on it: paths to the door, shrubs, beds,
  // planters, benches and bins, bike racks, a mown strip round the building ----
  for (const cell of o.hedged) {
    const [u0, u1, v0, v1] = cell
    const um = (u0 + u1) / 2, vm = (v0 + v1) / 2
    const here = o.blocked.filter(b => b[0] < u1 && b[1] > u0 && b[2] < v1 && b[3] > v0)
    const lanes: Rect[] = []
    // a path in from each gate in the hedge towards the middle, stopping at the first building
    const gates: [number, number, number, number][] = [[um, v1 - 1, 0, -1], [um, v0 + 1, 0, 1], [u0 + 1, vm, 1, 0], [u1 - 1, vm, -1, 0]]
    for (const [gu, gv, du, dv] of gates) {
      let u = gu, v = gv, len = 0
      while (len < 40 && !here.some(b => inRect(u, v, b, 1.2)) && inRect(u, v, cell, -0.5)) { u += du; v += dv; len++ }
      if (len < 3 || len >= 40) continue
      const r: Rect = du ? [Math.min(gu, u), Math.max(gu, u), gv - 1.2, gv + 1.2] : [gu - 1.2, gu + 1.2, Math.min(gv, v), Math.max(gv, v)]
      R(r[0], r[1], r[2], r[3], '#c9bfa8', 0.03); lanes.push(r)
      // a bike rack and a bin by the door
      if (!lite && here.length) { at(PR.bikeRack(P, 3, rnd), u - du * 3 + (dv ? 3 : 0), v - dv * 3 + (du ? 3 : 0), du ? 0 : Math.PI / 2, 1.2); at(PR.bin(P), u - du * 2 + (dv ? -2.6 : 0), v - dv * 2 + (du ? -2.6 : 0), 0, 1.3) }
    }
    if (lite) continue
    const step = 4.2
    for (let u = u0 + 3.4; u < u1 - 3; u += step) for (let v = v0 + 3.4; v < v1 - 3; v += step) {
      const x = u + (rnd() - 0.5) * 1.6, y = v + (rnd() - 0.5) * 1.6
      if (here.some(b => inRect(x, y, b, 2.2)) || lanes.some(r => inRect(x, y, r, 1.4))) continue
      // the badge sits on the plot's lower edge: keep the middle of it clear and quiet
      if (Math.abs(x - um) < 11 && y > v1 - 7) continue
      const r = rnd()
      if (r < 0.4) { for (let i = 0; i < 2 + Math.floor(rnd() * 2); i++) shrubs.push([x + (rnd() - 0.5) * 2.4, y + (rnd() - 0.5) * 2.4, 0.6 + rnd() * 0.4, Math.floor(rnd() * SHRUB.length)]) }
      else if (r < 0.6) { const c = pick(['#c86a8a', '#d9c24a', '#8a6ab0', '#e8e4da', '#b84a3a']); R(x - 1.6, x + 1.6, y - 1, y + 1, '#6a5038', 0.035); R(x - 1.3, x + 1.3, y - 0.7, y + 0.7, c, 0.045) }
      else if (r < 0.66) { bit(x - 0.8, x + 0.8, y - 0.8, y + 0.8, 0.7, '#8f897c'); shrubs.push([x, y, 0.55, Math.floor(rnd() * 3)]); shrubs[shrubs.length - 1][2] = 0.55 }
      else if (r < 0.7) at(PR.bench(P), x, y, rnd() < 0.5 ? 0 : Math.PI / 2, 1.3)
      else if (r < 0.92) K.spots.push([x, y, 0.55 + rnd() * 0.2, 2])
    }
  }

  // ---- TRAFFIC round the ring road ----
  if (!lite) {
    for (let i = 0; i < 26; i++) {
      const side = i % 4, t = rnd()
      const lane = (rnd() < 0.5 ? -1 : 1) * hw / 2
      if (side < 2) {
        const u = -RU + 12 + t * (RU * 2 - 24), v = (side ? RV : -RV) + lane
        if (Math.abs(u) < 14 && side) continue
        car(u, v, Math.PI / 2 * (lane > 0 ? 1 : -1))
      } else {
        const v = -RV + 12 + t * (RV * 2 - 24), u = (side === 2 ? -RU : RU) + lane
        car(u, v, lane > 0 ? Math.PI : 0)
      }
    }
  }

  // ---- THE SHRUBS: one instanced draw, each tinted its own colour ----
  if (shrubs.length) {
    const im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: '#ffffff', flatShading: true }), shrubs.length)
    const m = new THREE.Matrix4(), c = new THREE.Color()
    shrubs.forEach(([u, v, s, ci], i) => {
      m.makeScale(s * 1.2, s, s * 1.2); m.setPosition(v, s * 0.7, -u); im.setMatrixAt(i, m)
      im.setColorAt(i, c.set(SHRUB[ci % SHRUB.length]))
    })
    im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true
    im.receiveShadow = true; im.computeBoundingSphere()
    L.add(im)
  }
}

