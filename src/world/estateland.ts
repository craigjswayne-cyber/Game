/**
 * THE LAND ROUND THE ESTATE (Infrastructure, Craig 15 Dec 2026: "the map should
 * be more finished ... more detail, more going on, a train station, trees,
 * detailing").
 *
 * Everything round the club's ring of plots (estateplan.ts) that is not a
 * facility: the ring road with its markings, zebra crossings and a roundabout
 * at the main gate, the river along the top with two footbridges and a towpath,
 * the railway along the bottom with its station, platforms, footbridge and a
 * train in, the station car park, a pond, street lamps, a bus shelter, the
 * hedges round each plot and the woods that fill every gap.
 *
 * Drawn in PLAN UNITS on a layer the plan hands in (x down the picture is v,
 * z is -u), the same units as the plots. Cheap on a phone:
 *  - every painted thing (roads, kerbs, lines, platforms, the station) uses the
 *    ground's paint materials, so bake.ts folds it all into one draw
 *  - the trees are instanced: one draw per green, one for the trunks, one for
 *    the soft shade under them, however many trees there are
 *  - the sleepers are one instanced draw; the water and the lawn one each
 *  - lighter graphics (device.ts liteOn) plants about half the trees and
 *    leaves the soft shade out
 * No people. Nothing here draws from the ground's own random stream.
 */
import * as THREE from 'three'
import * as PR from './props'
import { bx, fl, gableRoof, glassPane, type Parts } from './props'

/** the turn that puts a builder's front (-z) towards the camera, at the bottom of the picture */
export const FACE = -Math.PI / 2

export interface LandLayout {
  /** the ring road's centre lines: u = ±RU across, v = ±RV down */
  RU: number; RV: number; RW: number
  /** how far the land reaches: u ±UE, v from VT (top, negative) to VB (bottom) */
  UE: number; VT: number; VB: number
  /** the inside of the ring where the plots are (no woods planted there) */
  inner: [number, number, number, number]
  /** the paths that meet the ring road: u for the ones down the picture, v for the ones across */
  crossU: number[]; crossV: number[]
  /** extra trees the plan wants inside the ring: [u, v, scale] */
  extraTrees: [number, number, number][]
  /** the hedged plots: [u0, u1, v0, v1] */
  hedged: [number, number, number, number][]
  /** what stands on the plots, [u0, u1, v0, v1]: the trees planted inside each hedge keep clear */
  blocked?: [number, number, number, number][]
}

const ASPHALT = '#55585a', KERB = '#cfc8b8', LINE = '#efece4', PAVING = '#c2b9a6', GRAVEL = '#b9ab8c'
const BANK = '#a89c80', BRICK = '#9a5f4a', SLATE = '#4a525c', BALLAST = '#7d776c', RAIL = '#9aa0a6', SLEEPER = '#5b4a3c'

/** a soft round shade, for under the trees */
function blobTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = 64
  const x = c.getContext('2d')!
  const g = x.createRadialGradient(32, 32, 2, 32, 32, 31)
  g.addColorStop(0, 'rgba(0,0,0,0.85)'); g.addColorStop(0.55, 'rgba(0,0,0,0.45)'); g.addColorStop(1, 'rgba(0,0,0,0)')
  x.fillStyle = g; x.fillRect(0, 0, 64, 64)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  return t
}

/** the lawn: a mown green with soft patches in it, tiled */
export function lawnTexture(rnd: () => number): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = 256
  const x = c.getContext('2d')!
  x.fillStyle = '#6f9442'; x.fillRect(0, 0, 256, 256)
  const tones = ['#7ea24c', '#64893b', '#86a955', '#5d8338', '#73994a']
  for (let i = 0; i < 140; i++) {
    const r = 6 + rnd() * 26, px = rnd() * 256, py = rnd() * 256
    x.globalAlpha = 0.08 + rnd() * 0.1; x.fillStyle = tones[i % tones.length]
    // drawn wrapped, so the tile joins without a seam
    for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) { x.beginPath(); x.arc(px + ox, py + oy, r, 0, Math.PI * 2); x.fill() }
  }
  x.globalAlpha = 0.16
  for (let i = 0; i < 900; i++) { x.fillStyle = rnd() < 0.5 ? '#557a32' : '#8db05c'; x.fillRect(rnd() * 256, rnd() * 256, 1.5, 1.5) }
  x.globalAlpha = 1
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace
  return t
}

function waterTexture(rnd: () => number): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64
  const x = c.getContext('2d')!
  const g = x.createLinearGradient(0, 0, 0, 64)
  g.addColorStop(0, '#2f6f86'); g.addColorStop(0.5, '#3d86a0'); g.addColorStop(1, '#2f6f86')
  x.fillStyle = g; x.fillRect(0, 0, 256, 64)
  x.strokeStyle = 'rgba(210,235,240,0.35)'; x.lineWidth = 1
  for (let i = 0; i < 40; i++) {
    const px = rnd() * 256, py = 6 + rnd() * 52, l = 8 + rnd() * 22
    x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + l / 2, py - 1.5, px + l, py); x.stroke()
  }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace
  return t
}

/** a strip following a curve v = f(u), half width hw, as a flat mesh in the layer's space, face up */
function ribbon(f: (u: number) => number, hw: number, u0: number, u1: number, segs: number, y: number, mat: THREE.Material, uvScale = 0): THREE.Mesh {
  const pos: number[] = [], uv: number[] = [], idx: number[] = []
  for (let i = 0; i <= segs; i++) {
    const u = u0 + (u1 - u0) * i / segs, v = f(u)
    // across the strip, square to the curve
    const du = 1, dv = f(u + 0.5) - f(u - 0.5), n = Math.hypot(du, dv)
    const nu = -dv / n, nv = du / n
    for (const s of [-1, 1]) {
      const pu = u + nu * hw * s, pv = v + nv * hw * s
      pos.push(pv, y, -pu); uv.push(uvScale ? pu / uvScale : 0, s < 0 ? 0 : 1)
    }
    if (i < segs) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3) }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geo.setIndex(idx); geo.computeVertexNormals()
  // face up whichever way the strip was wound
  if (geo.attributes.normal.getY(0) < 0) {
    const r: number[] = []
    for (let i = 0; i < idx.length; i += 3) r.push(idx[i], idx[i + 2], idx[i + 1])
    geo.setIndex(r); geo.computeVertexNormals()
  }
  const m = new THREE.Mesh(geo, mat); m.receiveShadow = true
  return m
}

/** THE TREES: one instanced draw per green, one for the trunks, one for the shade under them */
export function forest(P: Parts, spots: [number, number, number, number?][], rnd: () => number, lite: boolean): THREE.Object3D[] {
  const greens = ['#3f5f2a', '#4b6b2f', '#35552a', '#5a7634', '#2f4d26', '#6a8a3c']
  const ROUND = new THREE.IcosahedronGeometry(1, 0)
  const CONE = new THREE.ConeGeometry(1, 2.4, 6, 1).translate(0, 1.2, 0)
  const TRUNK = new THREE.CylinderGeometry(0.16, 0.24, 1, 4, 1, true).translate(0, 0.5, 0)
  type Inst = { m: THREE.Matrix4 }
  const crowns: Inst[][] = greens.map(() => []), cones: Inst[][] = greens.map(() => []), trunks: Inst[] = [], blobs: Inst[] = []
  const q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(), at = new THREE.Vector3()
  const put = (list: Inst[], x: number, y: number, z: number, sx: number, sy: number, sz: number, ry = 0) => {
    q.setFromEuler(e.set(0, ry, 0)); at.set(x, y, z); one.set(sx, sy, sz)
    list.push({ m: new THREE.Matrix4().compose(at, q, one) })
  }
  for (const [u, v, s, most = 3] of spots) {
    const x = v, z = -u, col = Math.floor(rnd() * greens.length)
    if (rnd() < 0.18) {
      // a conifer: dark, tall and narrow
      const r = (1.5 + rnd() * 0.7) * s, h = (2.2 + rnd() * 1.2) * s
      put(trunks, x, 0, z, s, 1.4 * s, s)
      put(cones[rnd() < 0.6 ? 4 : 2], x, 1.2 * s, z, r, h / 2.4, r, rnd() * 3)
    } else {
      const n = 1 + Math.floor(rnd() * most), base = (1.7 + rnd() * 1.1) * s
      put(trunks, x, 0, z, s, 2.6 * s, s)
      for (let i = 0; i < n; i++) {
        const r = base * (1 - i * 0.18)
        put(crowns[(col + (i && rnd() < 0.4 ? 1 : 0)) % greens.length], x + (rnd() - 0.5) * base * 0.8, 2.6 * s + r * 0.7 + i * 0.5 * s, z + (rnd() - 0.5) * base * 0.8, r, r * 0.85, r, rnd() * 3)
      }
    }
    if (!lite) put(blobs, x + 0.6 * s, 0, z - 0.4 * s, 6.2 * s, 1, 6.2 * s)
  }
  const out: THREE.Object3D[] = []
  const inst = (geo: THREE.BufferGeometry, mat: THREE.Material, list: Inst[], shadow: boolean) => {
    if (!list.length) return
    const im = new THREE.InstancedMesh(geo, mat, list.length)
    list.forEach((it, i) => im.setMatrixAt(i, it.m))
    im.instanceMatrix.needsUpdate = true
    im.castShadow = shadow; im.receiveShadow = true
    im.computeBoundingSphere()
    out.push(im)
  }
  greens.forEach((g, i) => {
    const m = P.leaf(g)
    // no shadow pass for the woods: the soft shade under each tree does that job for a
    // fraction of the cost (lighter graphics keeps the real shadows off the trees too)
    inst(ROUND, m, crowns[i], false)
    inst(CONE, m, cones[i], false)
  })
  inst(TRUNK, P.mat('#5a3f2b'), trunks, false)
  if (blobs.length) {
    const bm = new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, opacity: 0.32, depthWrite: false, color: '#000000' })
    const BLOB = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0.05, 0)
    inst(BLOB, bm, blobs, false)
    out[out.length - 1].renderOrder = 1
  }
  return out
}

/** the land round the plots, onto the plan's layer L */
export function estateLand(P: Parts, L: THREE.Group, o: LandLayout, rnd: () => number, lite: boolean): void {
  const { RU, RV, RW, UE, VT, VB } = o
  const paint = (c: string) => P.mat(c)
  /** a flat rectangle in plan units */
  const R = (u0: number, u1: number, v0: number, v1: number, c: string | THREE.Material, y: number) =>
    L.add(fl(v1 - v0, u1 - u0, typeof c === 'string' ? paint(c) : c, (v0 + v1) / 2, -(u0 + u1) / 2, y))
  /** a box in plan units, standing on y */
  const B = (u0: number, u1: number, v0: number, v1: number, h: number, c: string | THREE.Material, y = 0, shadow = true) =>
    L.add(bx(v1 - v0, h, u1 - u0, typeof c === 'string' ? paint(c) : c, (v0 + v1) / 2, y, -(u0 + u1) / 2, shadow))
  /** a gable roof with its ridge across the picture */
  const ridgeU = (u0: number, u1: number, v0: number, v1: number, rise: number, c: THREE.Material, y: number) => {
    const r = gableRoof(u1 - u0, v1 - v0, rise, c, y); r.rotation.y = Math.PI / 2
    r.position.x = (v0 + v1) / 2; r.position.z = -(u0 + u1) / 2; L.add(r)
  }
  /** a prop built facing -z, its front towards the camera */
  const at = (obj: THREE.Object3D, u: number, v: number, ry = FACE, s = 1) => { obj.position.set(v, 0, -u); obj.rotation.y = ry; obj.scale.setScalar(s); L.add(obj); return obj }
  const disc = (u: number, v: number, r: number, c: string, y: number, segs = 28) => {
    const m = new THREE.Mesh(new THREE.CircleGeometry(r, segs).rotateX(-Math.PI / 2), paint(c))
    m.position.set(v, y, -u); m.receiveShadow = true; L.add(m)
  }
  const ring = (u: number, v: number, r0: number, r1: number, c: string, y: number, segs = 28) => {
    const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, segs).rotateX(-Math.PI / 2), paint(c))
    m.position.set(v, y, -u); m.receiveShadow = true; L.add(m)
  }

  // ---- THE RING ROAD: tarmac, a kerb each side, a dashed centre line ----
  const hw = RW / 2, Y = 0.06
  const roadAcross = (v: number, u0: number, u1: number) => {
    R(u0, u1, v - hw - 0.7, v + hw + 0.7, KERB, Y - 0.02)
    R(u0, u1, v - hw, v + hw, ASPHALT, Y)
    for (let u = u0 + 3; u < u1 - 3; u += 7) R(u, u + 3.5, v - 0.18, v + 0.18, LINE, Y + 0.03)
  }
  const roadDown = (u: number, v0: number, v1: number) => {
    R(u - hw - 0.7, u + hw + 0.7, v0, v1, KERB, Y - 0.02)
    R(u - hw, u + hw, v0, v1, ASPHALT, Y)
    for (let v = v0 + 3; v < v1 - 3; v += 7) R(u - 0.18, u + 0.18, v, v + 3.5, LINE, Y + 0.03)
  }
  for (const v of [-RV, RV]) roadAcross(v, -RU - hw, RU + hw)
  for (const u of [-RU, RU]) roadDown(u, -RV + hw, RV - hw)
  // the corners squared off with a patch of tarmac
  for (const su of [-1, 1]) for (const sv of [-1, 1]) R(su * RU - hw, su * RU + hw, sv * RV - hw, sv * RV + hw, ASPHALT, Y + 0.005)
  // the roads out to the town, off each side of the picture, and their junctions
  const exits: [number, number][] = [[-1, 8], [1, -40]]
  for (const [su, v] of exits) {
    const u0 = su < 0 ? -UE - 40 : RU + hw, u1 = su < 0 ? -RU - hw : UE + 40
    roadAcross(v, u0, u1)
    // the give-way lines across the end where it meets the ring road
    const ue = su < 0 ? -RU - hw - 1 : RU + hw + 1
    for (let s = -hw + 0.3; s < 0; s += 1.2) R(ue - 0.2, ue + 0.2, v + s, v + s + 0.6, LINE, Y + 0.04)
  }
  // ZEBRA CROSSINGS where the paths meet the road, with the white stripes across it
  const zebraAcross = (u: number, v: number) => { for (let s = -hw + 0.6; s < hw - 0.4; s += 1.4) R(u - 2.2, u + 2.2, v + s, v + s + 0.7, LINE, Y + 0.04) }
  const zebraDown = (u: number, v: number) => { for (let s = -hw + 0.6; s < hw - 0.4; s += 1.4) R(u + s, u + s + 0.7, v - 2.2, v + 2.2, LINE, Y + 0.04) }
  for (const u of o.crossU) { zebraAcross(u, -RV); zebraAcross(u, RV) }
  for (const v of o.crossV) { zebraDown(-RU, v); zebraDown(RU, v) }

  // ---- THE ROUNDABOUT at the main gate, and the road down to the station ----
  disc(0, RV, hw + 6, ASPHALT, Y + 0.01)
  ring(0, RV, hw + 6, hw + 6.8, KERB, Y + 0.005)
  disc(0, RV, 4.6, '#7aa04a', Y + 0.05)
  ring(0, RV, 4.6, 5.2, KERB, Y + 0.06)
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 8) R(-0.2 + Math.cos(a) * 7.6, 0.2 + Math.cos(a) * 7.6, RV + Math.sin(a) * 7.6 - 0.9, RV + Math.sin(a) * 7.6 + 0.9, LINE, Y + 0.04)
  at(PR.flagPole(P, '#e8e4da', 7), 0, RV, FACE, 1.3)
  const spurV1 = 160
  roadDown(0, RV + hw + 4, spurV1)
  zebraDown(0, RV + hw + 7)

  // ---- STREET LAMPS along the ring road, every so often, on the inside ----
  for (let u = -RU + 14; u < RU - 10; u += 30) for (const sv of [-1, 1]) at(PR.lampPost(P, 6), u, sv * (RV - hw - 1.8), sv < 0 ? FACE + Math.PI : FACE, 1.5)
  for (let v = -RV + 20; v < RV - 10; v += 30) for (const su of [-1, 1]) at(PR.lampPost(P, 6), su * (RU - hw - 1.8), v, su < 0 ? 0 : Math.PI, 1.5)

  // ---- THE HEDGES round each plot, with a gap in each side for its gate ----
  const leafA = P.leaf('#3c5d2a'), leafB = P.leaf('#466a30')
  for (const [u0, u1, v0, v1] of o.hedged) {
    const t = 1.5, h = 1.5, gap = 9, i = 0.6
    const a0 = u0 + i, a1 = u1 - i, b0 = v0 + i, b1 = v1 - i
    const um = (a0 + a1) / 2, vm = (b0 + b1) / 2
    for (const [p0, p1] of [[a0, um - gap / 2], [um + gap / 2, a1]]) { B(p0, p1, b0, b0 + t, h, leafA); B(p0, p1, b1 - t, b1, h, leafB) }
    for (const [q0, q1] of [[b0, vm - gap / 2], [vm + gap / 2, b1]]) { B(a0, a0 + t, q0, q1, h, leafB); B(a1 - t, a1, q0, q1, h, leafA) }
  }

  // ---- THE RIVER along the top, a towpath on the far bank, two footbridges ----
  const RC = (VT + (-RV - hw)) / 2 + 1
  const river = (u: number) => RC + 3.2 * Math.sin(u / 34 + 0.6) + 1.4 * Math.sin(u / 13)
  const RHW = 6.5
  L.add(ribbon(river, RHW + 2.2, -UE - 6, UE + 6, 96, 0.02, paint(BANK)))
  {
    const wm = new THREE.MeshLambertMaterial({ map: waterTexture(rnd), color: '#ffffff' })
    wm.map!.repeat.set(1, 1)
    L.add(ribbon(river, RHW, -UE - 6, UE + 6, 96, 0.07, wm, 40))
  }
  const tow = (u: number) => river(u) - RHW - 6.5
  L.add(ribbon(tow, 1.3, -UE - 6, UE + 6, 64, 0.05, paint(GRAVEL)))
  for (const bu of [-64, 58]) {
    const rv = river(bu)
    // the path from the road to the bank, and on the far side up to the towpath
    R(bu - 1.4, bu + 1.4, rv + RHW + 1, -RV - hw - 0.7, GRAVEL, 0.05)
    // the bridge: a timber deck on two piers, rails either side
    const d0 = rv - RHW - 3.5, d1 = rv + RHW + 3.5
    B(bu - 1.8, bu + 1.8, d0, d1, 0.35, '#8a6a4c', 1.3)
    for (const s of [-1, 1]) {
      B(bu + s * 1.7 - 0.12, bu + s * 1.7 + 0.12, d0, d1, 0.12, '#e8e4da', 2.5)
      for (let v = d0; v <= d1 + 0.01; v += (d1 - d0) / 5) B(bu + s * 1.7 - 0.12, bu + s * 1.7 + 0.12, v - 0.12, v + 0.12, 1.2, '#e8e4da', 1.4)
    }
    for (const v of [rv - RHW + 0.5, rv + RHW - 0.5]) B(bu - 1.2, bu + 1.2, v - 0.6, v + 0.6, 1.3, '#8f897c')
    // the ramps up to the deck, either end
    B(bu - 1.8, bu + 1.8, d0 - 2.5, d0, 0.8, GRAVEL, 0.4); B(bu - 1.8, bu + 1.8, d1, d1 + 2.5, 0.8, GRAVEL, 0.4)
    R(bu - 1.4, bu + 1.4, tow(bu) + 1, d0 - 2.5, GRAVEL, 0.05)
  }
  // a couple of boats moored on the far bank
  for (const bu of [-110, 18, 104]) {
    const rv = river(bu) - RHW + 1.6
    B(bu - 5, bu + 5, rv - 1.1, rv + 1.1, 1, bu > 0 ? '#2f4a6a' : '#7a2f2f', 0.15)
    B(bu - 2.5, bu + 2.5, rv - 0.9, rv + 0.9, 1, '#e8e4da', 1.15)
  }

  // ---- THE RAILWAY along the bottom: the station, its car park and the line ----
  const fy = 0.05
  // the station forecourt by the road, paved, with a bus shelter and bike racks
  const fc: [number, number, number, number] = [-74, -6, RV + hw + 1, 150]
  R(fc[0], fc[1], fc[2], fc[3], PAVING, fy)
  for (let u = fc[0] + 4; u < fc[1] - 2; u += 6) R(u, u + 0.25, fc[2], fc[3], '#b3aa96', fy + 0.02)
  // a drop-off lay-by on the forecourt with two taxis waiting
  R(-60, -20, RV + hw + 1, RV + hw + 6, ASPHALT, fy + 0.01)
  for (const u of [-50, -40]) {
    const cab = PR.car(P, () => 0.0); at(cab, u, RV + hw + 3.5, 0, 1)
  }
  {
    const shelter = new THREE.Group()
    shelter.add(bx(5, 2.6, 0.12, P.glass, 0, 0, 0.9), bx(0.12, 2.6, 1.8, P.glass, -2.5, 0, 0), bx(0.12, 2.6, 1.8, P.glass, 2.5, 0, 0))
    shelter.add(bx(5.4, 0.18, 2.2, paint('#2f4a38'), 0, 2.6, 0), bx(3, 0.1, 0.5, paint('#7d5a42'), 0, 0.45, 0.6))
    at(shelter, -14, RV + hw + 3.2, FACE + Math.PI, 1.4)
  }
  at(PR.bikeRack(P, 5, rnd), -68, 147, FACE, 1.4)
  for (const u of [-34, -22]) at(PR.bench(P), u, 147.5, FACE, 1.5)
  // the station building: brick, a slate roof, a clock turret, windows on the forecourt side
  {
    const u0 = -64, u1 = -24, v0 = 150, v1 = 159
    B(u0, u1, v0, v1, 5.5, BRICK)
    ridgeU(u0 - 0.6, u1 + 0.6, v0 - 0.6, v1 + 0.6, 3, P.roofOf(SLATE), 5.5)
    B(-46.5, -41.5, v0 - 1.2, v0 + 3, 9.5, BRICK)
    L.add(PR.pyramid(5.4, 2.6, 4.6, P.roofOf(SLATE), v0 + 0.9, 9.5, 44))
    B(-45, -43, v0 - 1.3, v0 - 1.25, 1.8, '#f4f1ea', 6.8, false)
    for (let u = u0 + 3; u < u1 - 2; u += 5) {
      L.add(glassPane(P, 2.2, 2.4, v0 - 0.06, 2.4, -(u + 1.1), -Math.PI / 2), glassPane(P, 2.2, 2.4, v1 + 0.06, 2.4, -(u + 1.1), Math.PI / 2))
    }
    // the entrance canopy over the door
    B(-49, -39, v0 - 3, v0, 0.25, '#2f4a38', 3.4)
  }
  // the platforms either side of the two tracks, a canopy and a shelter, the footbridge
  const p1: [number, number] = [159, 164], ball: [number, number] = [164, 176], p2: [number, number] = [176, 180]
  const pu0 = -100, pu1 = 46
  B(pu0, pu1, p1[0], p1[1], 0.9, '#a39d90')
  R(pu0, pu1, p1[1] - 0.6, p1[1] - 0.3, '#d9b43a', 0.95)
  B(pu0, pu1, p2[0], p2[1], 0.9, '#a39d90')
  R(pu0, pu1, p2[0] + 0.3, p2[0] + 0.6, '#d9b43a', 0.95)
  // the canopy over platform one, on posts
  for (let u = -92; u <= -8; u += 12) B(u - 0.2, u + 0.2, 161.3, 161.7, 4, '#2f4a38', 0.9)
  B(-96, -4, p1[0] + 0.4, p1[1] - 0.4, 0.3, paint('#c7d0d6'), 4.9)
  B(-96, -4, p1[0] + 0.3, p1[0] + 0.6, 0.6, '#2f4a38', 4.6)
  // a shelter on platform two
  B(-60, -44, 177.8, 179.6, 2.6, P.glass, 0.9); B(-61, -43, 177.4, 180, 0.25, '#2f4a38', 3.5)
  // the ballast, the rails and the sleepers, right across the picture
  R(-UE - 8, UE + 8, ball[0] - 1, ball[1] + 1, BALLAST, 0.04)
  const tracks = [167, 172.5]
  for (const tv of tracks) for (const s of [-0.75, 0.75]) B(-UE - 8, UE + 8, tv + s - 0.12, tv + s + 0.12, 0.28, RAIL, 0.18, false)
  {
    const SL = new THREE.BoxGeometry(0.6, 0.18, 1).translate(0, 0.09, 0)
    const step = lite ? 2.4 : 1.6, n = Math.ceil((UE + 8) * 2 / step) * tracks.length
    const im = new THREE.InstancedMesh(SL, paint(SLEEPER), n)
    const m = new THREE.Matrix4()
    let i = 0
    for (const tv of tracks) for (let u = -UE - 8; u < UE + 8 && i < n; u += step) { m.makeScale(1, 1, 2.6); m.setPosition(tv, 0.06, -u); im.setMatrixAt(i++, m) }
    im.count = i; im.receiveShadow = true; im.computeBoundingSphere()
    L.add(im)
  }
  // a low fence along the far side of the line
  B(-UE - 8, UE + 8, 181.5, 181.7, 1.1, '#3a3f44', 0, false)
  // the footbridge over the line: stairs at each end, a covered deck across
  {
    const bu = -82, d0 = p1[0] + 1.5, d1 = p2[1] - 1.5, H = 6.5
    B(bu - 2, bu + 2, d0, d1, 0.4, '#5d6369', H)
    B(bu - 2.1, bu + 2.1, d0, d1, 0.25, '#2f4a38', H + 2.6)
    for (const s of [-1, 1]) B(bu + s * 2 - 0.12, bu + s * 2 + 0.12, d0, d1, 2.6, P.glass, H + 0.4)
    for (const v of [d0, d1]) B(bu - 2.4, bu + 2.4, v - 2, v + 2, H + 3, '#8a8f95', 0.9)
  }
  // a train in at platform two: three carriages in a plain livery
  {
    const tv = tracks[1], cu0 = -30
    for (let c = 0; c < 3; c++) {
      const a = cu0 + c * 23.5, b = a + 22.5
      B(a, b, tv - 1.5, tv + 1.5, 3, '#e8e8e4', 0.5)
      B(a, b, tv - 1.52, tv + 1.52, 0.7, '#2b5d8a', 1.1, false)
      B(a + 1, b - 1, tv - 1.53, tv + 1.53, 0.7, '#2a3440', 2.2, false)
      B(a + 0.4, b - 0.4, tv - 1.3, tv + 1.3, 0.3, '#2b5d8a', 3.5)
    }
    B(cu0 - 1.2, cu0, tv - 1.4, tv + 1.4, 2.6, '#d9b43a', 0.5)
  }
  // THE STATION CAR PARK by the spur road: marked bays, most of them taken
  {
    const cu0 = 8, cu1 = 120, cv0 = RV + hw + 1.2, cv1 = 158.5
    R(cu0 - 1, cu1 + 1, cv0 - 1, cv1 + 1, KERB, -0.12)
    // carPark is built w along x, d down z, facing -z: turned, x runs across the picture
    at(PR.carPark(P, cu1 - cu0, cv1 - cv0, 0.7, rnd, '#5f6264'), (cu0 + cu1) / 2, (cv0 + cv1) / 2, FACE, 1)
    // the way in from the spur road
    R(4, cu0, 148, 154, ASPHALT, Y)
    for (let u = cu0 + 10; u < cu1; u += 26) at(PR.lampPost(P, 6), u, cv1 - 0.8, FACE, 1.5)
  }

  // ---- A POND by the station, reeds round it ----
  {
    const pu = -124, pv = 151, rx = 17, rz = 8.5
    const sh = new THREE.Shape()
    for (let i = 0; i <= 32; i++) {
      const a = i / 32 * Math.PI * 2, w = 1 + 0.12 * Math.sin(a * 3 + 1) + 0.07 * Math.cos(a * 5)
      // shape x is down the picture (v), shape y is across (u)
      const x = Math.sin(a) * rz * w, y = Math.cos(a) * rx * w
      if (i === 0) sh.moveTo(x, y); else sh.lineTo(x, y)
    }
    const bank = new THREE.Mesh(new THREE.ShapeGeometry(sh).scale(1.2, 1.12, 1).rotateX(-Math.PI / 2), paint(BANK))
    bank.position.set(pv, 0.03, -pu); bank.receiveShadow = true; L.add(bank)
    const wm = new THREE.MeshLambertMaterial({ map: waterTexture(rnd), color: '#ffffff' })
    const water = new THREE.Mesh(new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2), wm)
    water.position.set(pv, 0.08, -pu); water.receiveShadow = true; L.add(water)
    const reed = P.leaf('#7f8f3e')
    for (let i = 0; i < 14; i++) {
      const a = rnd() * Math.PI * 2
      B(pu + Math.cos(a) * rx * 1.02 - 0.5, pu + Math.cos(a) * rx * 1.02 + 0.5, pv + Math.sin(a) * rz * 1.02 - 0.5, pv + Math.sin(a) * rz * 1.02 + 0.5, 1.2, reed)
    }
    // a bench looking over it, and the path to it from the road
    at(PR.bench(P), pu + 4, pv - rz - 2.4, FACE + Math.PI, 1.5)
    R(pu + 2, pu + 5, RV + hw + 0.7, pv - rz - 1, GRAVEL, 0.05)
  }

  // ---- THE WOODS: every gap filled, in clumps, varied in size and green ----
  const keepOut: [number, number, number, number][] = [
    [-RU - hw - 2.5, RU + hw + 2.5, -RV - hw - 2.5, RV + hw + 2.5],      // the ring and all inside it
    [fc[0] - 2, fc[1] + 2, RV, 160],                                     // the forecourt and the station
    [pu0 - 2, pu1 + 2, 158, 182], [-UE - 20, UE + 20, ball[0] - 2, 182.5], // the platforms and the line
    [6, 122, RV, 160.5], [-3, 6, RV, spurV1 + 1],                        // the car park and the spur
    [-145, -99, 138, 164],                                               // the pond
    ...exits.map(([su, v]) => [su < 0 ? -UE - 60 : RU, su < 0 ? -RU : UE + 60, v - hw - 3, v + hw + 3] as [number, number, number, number]),
  ]
  const bad = (u: number, v: number) => keepOut.some(([a, b, c, d]) => u > a && u < b && v > c && v < d)
    || Math.abs(v - river(u)) < RHW + 3.4 || Math.abs(v - tow(u)) < 2.4
    || [-64, 58].some(bu => Math.abs(u - bu) < 3.5 && v < -RV && v > tow(bu))
  const ph = [rnd() * 6, rnd() * 6, rnd() * 6]
  const clump = (u: number, v: number) => 0.55 + 0.3 * Math.sin(u * 0.07 + ph[0]) * Math.cos(v * 0.09 + ph[1]) + 0.25 * Math.sin((u + v) * 0.16 + ph[2])
  const spots: [number, number, number, number?][] = []
  const step = lite ? 6.4 : 5
  for (let v = VT - 18; v < VB + 22; v += step) for (let u = -UE - 26; u < UE + 26; u += step) {
    const x = u + (rnd() - 0.5) * step * 0.9, y = v + (rnd() - 0.5) * step * 0.9
    if (bad(x, y)) continue
    // the bands at the very top and bottom are woodland; elsewhere trees stand in clumps
    const deep = y < tow(x) - 3 || y > 183 || Math.abs(x) > RU + hw + 6
    if (!deep && clump(x, y) < 0.42) continue
    // deep in the woods one or two crowns a tree is enough: only the tops are seen
    spots.push([x, y, 1.2 + rnd() * 0.7, deep ? 2 : 3])
  }
  // the ones the plan asks for, and trees inside each hedge wherever the plot is clear
  for (const t of o.extraTrees) spots.push(t)
  const busy = o.blocked ?? []
  for (const [u0, u1, v0, v1] of o.hedged) {
    const um = (u0 + u1) / 2, vm = (v0 + v1) / 2, inset = 4.6, gs = lite ? 9 : 6.5
    const try_ = (u: number, v: number) => {
      if (Math.abs(u - um) < 8 && (Math.abs(v - v0) < 8 || Math.abs(v - v1) < 8)) return
      if (Math.abs(v - vm) < 8 && (Math.abs(u - u0) < 8 || Math.abs(u - u1) < 8)) return
      if (busy.some(([a, b, c, d]) => u > a - 3 && u < b + 3 && v > c - 3 && v < d + 3)) return
      if (rnd() < 0.75) spots.push([u + (rnd() - 0.5) * 1.5, v + (rnd() - 0.5) * 1.5, 0.75 + rnd() * 0.35])
    }
    for (let u = u0 + inset; u <= u1 - inset + 0.01; u += gs) { try_(u, v0 + inset); try_(u, v1 - inset) }
    for (let v = v0 + inset + gs; v < v1 - inset - 0.01; v += gs) { try_(u0 + inset, v); try_(u1 - inset, v) }
  }
  for (const obj of forest(P, spots, rnd, lite)) L.add(obj)
}
