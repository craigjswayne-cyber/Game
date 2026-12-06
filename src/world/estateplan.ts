/**
 * THE ESTATE PLAN (Infrastructure screen, owner 6 Dec 2026: "the stadium at the
 * centre with every facility building ringed round it on paths").
 *
 * For the overhead view only: the ground stands in the middle, and every facility
 * has its own plot on a ring round it, in the same place at every club, so a
 * player learns where things are. Seen from above, the far end of the ground is
 * the top of the picture and the main stand's side is the left:
 *
 *     performance      training        kicking
 *     building         pitches         area
 *
 *     academy          THE GROUND      clubhouse and
 *     and its pitch                    function room
 *
 *     club shop        the main gate   car park
 *
 * The plan is drawn in its own units round a hole the ground fits into, then
 * scaled as one so the ground fills the hole: every club's ring is the same size
 * in the picture, whatever the size of its ground. Each facility is built at a
 * size of its own on its plot, the same at every club, so a bigger building is a
 * higher level. A facility at nought is a marked plot: a mown pad with a white
 * dashed line round it and pegs at the corners, where it will go. The builders'
 * site stands on the plot while the board's money is being spent on it.
 *
 * The buildings are the estate's own (facilities.ts), turned so their fronts face
 * the camera at the bottom of the picture. Nothing here draws from the ground's
 * random stream.
 */
import * as THREE from 'three'
import * as PR from './props'
import { bx, fl, type Parts } from './props'
import type { FacilityId } from '../game/model'
import {
  performanceCentre, performanceSize, academyHouse, practicePitch, kickingArea, shopFor, lounge,
  buildingSite, styledTurnstiles, type FacLevels, type Plot, type SiteId,
} from './facilities'
import { kitOf, type EstateStyle } from './style'

/** how far the whole plan reaches, and the ground in the middle of it, in ground metres */
export interface PlanOut {
  x0: number; x1: number; z0: number; z1: number
  stadium: { x0: number; x1: number; z0: number; z1: number }
}

export interface PlanKit {
  tree: (x: number, z: number, scale: number) => THREE.Object3D
  flat: (w: number, d: number, colour: string, x: number, z: number, y?: number) => THREE.Object3D
  clubhouse: () => THREE.Object3D
  rnd: () => number
}

// THE PLAN'S SHAPE, in plan units (u across the picture, v down it). The hole is
// what the ground is scaled into; G the green and the path between the hole and
// the plots; CU the width of a side plot, RV the depth of a top or bottom one; M
// the margin round the outside with its path and its trees.
const HU = 100, HV = 120, G = 12, CU = 66, RV = 52, M = 12
const CU0 = HU / 2 + G, CU1 = CU0 + CU, RV0 = HV / 2 + G, RV1 = RV0 + RV
/** [u0, u1, v0, v1] for each plot */
type Cell = [number, number, number, number]
export const PLAN_CELLS: Record<'tl' | 'tc' | 'tr' | 'ml' | 'mr' | 'bl' | 'bc' | 'br', Cell> = {
  tl: [-CU1, -CU0, -RV1, -RV0], tc: [-HU / 2, HU / 2, -RV1, -RV0], tr: [CU0, CU1, -RV1, -RV0],
  ml: [-CU1, -CU0, -HV / 2, HV / 2], mr: [CU0, CU1, -HV / 2, HV / 2],
  bl: [-CU1, -CU0, RV0, RV1], bc: [-HU / 2, HU / 2, RV0, RV1], br: [CU0, CU1, RV0, RV1],
}
/** the turn that puts a builder's front (-z) towards the camera, at the bottom of the picture */
const FACE = -Math.PI / 2
const PATH = '#b5ada0', LAWN = '#6f9442', PAD = '#7d9c4a'

export function estatePlan(P: Parts, F: FacLevels, seat: string, trim: string, building: SiteId | null, style: EstateStyle | undefined,
  ground: { x0: number; x1: number; z0: number; z1: number }, kit: PlanKit): { group: THREE.Group; plots: Plot[]; extent: PlanOut } {
  const group = new THREE.Group()
  const plots: Plot[] = []
  // the ground in the middle of the hole, scaled to fill it
  const cx = (ground.x0 + ground.x1) / 2, cz = (ground.z0 + ground.z1) / 2
  const k = Math.max((ground.z1 - ground.z0) / HU, (ground.x1 - ground.x0) / HV, 0.6)
  /** plan units to ground metres: down the picture is +x, across it is -z */
  const X = (v: number) => cx + v * k, Z = (u: number) => cz - u * k
  const place = (o: THREE.Object3D, u: number, v: number, ry = FACE, s = 1) => {
    o.position.set(X(v), 0, Z(u)); o.rotation.y = ry; o.scale.setScalar(s * k); return o
  }
  const pad = (u0: number, u1: number, v0: number, v1: number, colour: string, y = 0.006) =>
    group.add(kit.flat((v1 - v0) * k, (u1 - u0) * k, colour, X((v0 + v1) / 2), Z((u0 + u1) / 2), y))
  const plotOf = (id: SiteId, [u0, u1, v0, v1]: Cell, built: boolean): Plot =>
    ({ id, x: X((v0 + v1) / 2), z: Z((u0 + u1) / 2), w: (v1 - v0) * k, d: (u1 - u0) * k, built })
  const mid = (c: Cell): [number, number] => [(c[0] + c[1]) / 2, (c[2] + c[3]) / 2]
  /** a facility's own group, tagged for the reveal */
  const holder = (id: FacilityId) => { const h = new THREE.Group(); h.userData.fac = id; group.add(h); return h }
  const site = (id: FacilityId) => building === id || (id === 'gym' && building === 'briefing')

  /** A PLOT MARKED OUT where a facility will go: a mown pad, a white dashed line round it
   *  and a peg at each corner, wu across and dv down, in plan units */
  const marked = (u: number, v: number, wu: number, dv: number) => {
    const g = new THREE.Group(), line = P.mat('#eeeae0'), peg = P.mat('#d9822b')
    g.add(fl(dv, wu, P.mat(PAD), 0, 0, 0.008))
    const dash = 3, gap = 2, t = 0.7
    const run = (len: number, along: 'x' | 'z', at: number) => {
      for (let s = -len / 2; s < len / 2 - 0.5; s += dash + gap) {
        const l = Math.min(dash, len / 2 - s), c = s + l / 2
        g.add(along === 'x' ? fl(l, t, line, c, at, 0.016) : fl(t, l, line, at, c, 0.016))
      }
    }
    run(dv, 'x', -wu / 2); run(dv, 'x', wu / 2); run(wu, 'z', -dv / 2); run(wu, 'z', dv / 2)
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(bx(0.7, 1.6, 0.7, peg, sx * dv / 2, 0, sz * wu / 2))
    return place(g, u, v, 0)
  }
  /** the builders on a plot, wu across and dv down, in plan units */
  const works = (u: number, v: number, wu: number, dv: number, crane = true) => {
    // built facing -z and turned to the camera: its width runs across the picture
    const s = 1.4
    return place(buildingSite(P, wu / s, dv / s, seat, crane), u, v, FACE, s)
  }

  // THE GREEN under the whole plan, and the paths: a cross of paths either side of the
  // ground and between the rows of plots, one round the outside, the avenue from the gate
  const UE = CU1 + M, VE = RV1 + M
  // (well under everything, so nothing flickers against it; the land under the plan is lower still)
  pad(-UE, UE, -VE, VE, LAWN, -0.25)
  const pw = 4
  for (const u of [-(HU / 2 + G / 2), HU / 2 + G / 2]) pad(u - pw / 2, u + pw / 2, -(RV1 + 5), RV1 + 5, PATH, 0.011)
  for (const v of [-(HV / 2 + G / 2), HV / 2 + G / 2]) pad(-(CU1 + 5), CU1 + 5, v - pw / 2, v + pw / 2, PATH, 0.011)
  for (const u of [-(CU1 + 5), CU1 + 5]) pad(u - pw / 2, u + pw / 2, -(RV1 + 5) - pw / 2, RV1 + 5 + pw / 2, PATH, 0.011)
  for (const v of [-(RV1 + 5), RV1 + 5]) pad(-(CU1 + 5), CU1 + 5, v - pw / 2, v + pw / 2, PATH, 0.011)
  // a path in to each plot from the cross, across the green
  for (const c of [PLAN_CELLS.tl, PLAN_CELLS.tr, PLAN_CELLS.bl, PLAN_CELLS.br]) {
    const [u] = mid(c), top = c[2] < 0
    pad(u - pw / 2, u + pw / 2, top ? c[3] - 4 : HV / 2 + G / 2, top ? -(HV / 2 + G / 2) : c[2] + 4, PATH, 0.012)
  }
  for (const c of [PLAN_CELLS.ml, PLAN_CELLS.mr]) {
    const [, v] = mid(c), left = c[0] < 0
    pad(left ? c[1] - 4 : HU / 2 + G / 2, left ? -(HU / 2 + G / 2) : c[0] + 4, v - pw / 2, v + pw / 2, PATH, 0.012)
  }
  pad(-pw / 2, pw / 2, PLAN_CELLS.tc[3] - 4, -(HV / 2 + G / 2), PATH, 0.012)
  // the avenue from the main gate up to the ground, paved, wider than the paths
  pad(-6, 6, HV / 2 + G / 2, RV1 + M, '#c4bba9', 0.013)

  // THE TREES: a line round the outside, and a few in the corners by the ground
  for (let u = -UE + 4; u <= UE - 4; u += 9 + kit.rnd() * 3) {
    for (const v of [-VE + 3.5, VE - 3.5]) if (v < 0 || Math.abs(u) > 12) group.add(kit.tree(X(v + (kit.rnd() - 0.5) * 2), Z(u), (1.25 + kit.rnd() * 0.35) * k))
  }
  for (let v = -VE + 13; v <= VE - 13; v += 9 + kit.rnd() * 3) {
    for (const u of [-UE + 3.5, UE - 3.5]) group.add(kit.tree(X(v), Z(u + (kit.rnd() - 0.5) * 2), (1.25 + kit.rnd() * 0.35) * k))
  }
  // the avenue lined with trees from the gate to the ground
  for (let v = RV0 + 6; v <= RV1 - 4; v += 8) for (const u of [-11, 11]) group.add(kit.tree(X(v), Z(u), 1.05 * k))
  for (const su of [-1, 1]) for (const sv of [-1, 1]) {
    const u = su * (HU / 2 + 3.5), v = sv * (HV / 2 + 3.5)
    group.add(kit.tree(X(v), Z(u), 1.2 * k), kit.tree(X(v - sv * 7), Z(u + su * 0.5), 1.0 * k))
  }

  // TOP LEFT: THE PERFORMANCE BUILDING. The gym in the main block, recovery the wing on
  // its left; the briefing room is inside. The join between them is at the same place at
  // every level, so the gym's plot and recovery's are always where they were
  {
    const c = PLAN_CELLS.tl, [, v] = mid(c), m = 1.4
    const uj = c[0] + 0.38 * CU
    const G0 = site('gym') ? 0 : F.gym, R0 = site('recovery') ? 0 : F.recovery
    const [W] = performanceSize(G0, R0)
    const main = G0 ? [0, 14, 18, 24, 26, 30][G0] : 0
    const gymH = holder('gym'), recH = holder('recovery')
    if (W) {
      // the builder's join (its local x) put on uj: local +x is the left of the picture
      const join = -W / 2 + main + (main && R0 ? 0.5 : 0)
      const b = place(performanceCentre(P, G0, R0, seat, trim, style), uj + join * m, v + 1, FACE, m)
      ;(G0 ? gymH : recH).add(b)
    }
    if (site('gym')) gymH.add(works((uj + c[1]) / 2, v, c[1] - uj - 8, 30))
    else if (!F.gym) gymH.add(marked((uj + c[1]) / 2 + 1, v, c[1] - uj - 12, 24))
    if (site('recovery')) recH.add(works((c[0] + uj) / 2, v, uj - c[0] - 4, 26, false))
    else if (!F.recovery) recH.add(marked((c[0] + uj) / 2, v, uj - c[0] - 8, 20))
    plots.push(plotOf('gym', [uj, c[1], c[2], c[3]], F.gym > 0), plotOf('recovery', [c[0], uj, c[2], c[3]], F.recovery > 0))
  }

  // TOP MIDDLE: THE TRAINING PITCHES, beyond the far end as they always were
  {
    const c = PLAN_CELLS.tc, [u, v] = mid(c), m = 0.9, p = F.paddock
    const h = holder('paddock')
    if (site('paddock')) h.add(works(u, v, 70, 40, false))
    else if (p) {
      const pitches = new THREE.Group()
      const a = practicePitch(P, 50, 30, { posts: p >= 2, sled: p >= 2, lights: p >= 4 })
      a.position.set(p >= 3 ? 26 : 0, 0, 0); pitches.add(a)
      if (p >= 3) {
        const b2 = practicePitch(P, 44, 28, { posts: true, art: p >= 5, fence: p >= 5, lights: p >= 5 })
        b2.position.set(-28, 0, 0); pitches.add(b2)
      }
      h.add(place(pitches, u, v, FACE, m))
    } else h.add(marked(u, v, 70, 36))
    plots.push(plotOf('paddock', c, p > 0))
  }

  // TOP RIGHT: THE KICKING AREA, the posts at the top and the tees towards the camera
  {
    const c = PLAN_CELLS.tr, [u, v] = mid(c), h = holder('kicking')
    if (site('kicking')) h.add(works(u, v, 40, 40, false))
    else if (F.kicking) h.add(place(kickingArea(P, F.kicking, style), u, v - 1, FACE, 2.3))
    else h.add(marked(u, v, 30, 38))
    plots.push(plotOf('kicking', c, F.kicking > 0))
  }

  // MIDDLE LEFT: THE ACADEMY, its building at the top and its junior pitch below it
  {
    const c = PLAN_CELLS.ml, [u] = mid(c), A = F.academy, h = holder('academy')
    const top = c[2] + 18
    if (site('academy')) h.add(works(u, top + 4, 44, 28))
    else if (A) h.add(place(academyHouse(P, A, seat, trim, style), u, top, FACE, 2.1))
    else h.add(marked(u, top, 40, 22))
    if (A >= 2 && !site('academy')) {
      // the junior pitch, its length down the plot
      h.add(place(practicePitch(P, 30, 18, { posts: A >= 3, lights: A >= 5, sled: false }), u, c[2] + 78, 0, 1.75))
    }
    plots.push(plotOf('academy', c, A > 0))
  }

  // MIDDLE RIGHT: THE CLUBHOUSE, every club's, with its function room below it
  // (hospitality): the room grows with the level, a terrace and a second floor
  {
    const c = PLAN_CELLS.mr, [u] = mid(c), H = F.hospitality, h = holder('hospitality')
    group.add(place(kit.clubhouse(), u + 2, c[2] + 27, FACE, 1.5))
    const at = c[2] + 84
    if (site('hospitality')) h.add(works(u, at, 40, 30))
    else if (H) h.add(place(lounge(P, H, seat, trim, style), u, at, FACE, 2.7))
    else h.add(marked(u, at, 32, 20))
    plots.push(plotOf('hospitality', c, H > 0))
  }

  // BOTTOM LEFT: THE CLUB SHOP, by the avenue from the main gate
  {
    const c = PLAN_CELLS.bl, [u, v] = mid(c), h = holder('shop')
    if (site('shop')) h.add(works(u, v, 44, 32))
    else if (F.shop) h.add(place(shopFor(P, F.shop, seat, trim, style), u, v, FACE, 3.0))
    else h.add(marked(u, v, 34, 22))
    plots.push(plotOf('shop', c, F.shop > 0))
  }

  // BOTTOM MIDDLE: THE MAIN GATE, turnstiles across the avenue and the club's flags by it
  {
    const c = PLAN_CELLS.bc, gv = c[3] + 2
    const sk = kitOf(style)
    group.add(place(sk ? styledTurnstiles(P, sk, 4, seat) : PR.turnstiles(P, 4, seat), 0, gv, FACE, 1.5))
    for (const [i, u] of [-14, -9, 9, 14].entries()) group.add(place(PR.flagPole(P, i % 2 ? trim : seat, 9, i % 2 ? seat : trim), u, gv - 4, FACE, 1.3))
  }

  // BOTTOM RIGHT: THE CAR PARK (no facility: where the players and the staff leave their cars)
  {
    const c = PLAN_CELLS.br, [u, v] = mid(c)
    group.add(place(PR.carPark(P, 46, 34, 0.55, kit.rnd), u, v, FACE, 1))
  }

  return {
    group, plots,
    extent: { x0: X(-VE), x1: X(VE), z0: Z(UE), z1: Z(-UE), stadium: { ...ground } },
  }
}
