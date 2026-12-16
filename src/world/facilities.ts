/**
 * THE CLUB'S FACILITIES IN THE GROUND (2.0 stage 5, owner 5 Dec 2026: "Lets
 * get this fixed and built in").
 *
 * The estate is nine facilities, each 0 to 5, bought one rung at a time
 * through the board. Until now the ground only knew its seats. These are the
 * buildings the rest of the estate becomes, in the same low-poly, flat-shaded
 * kit as the stands and the props, so every level of every facility can be
 * seen from the camera:
 *
 *   gym and recovery  one performance building: a steel shed at the bottom,
 *                     a glazed two-storey centre at the top; recovery is the
 *                     wing beside it, from ice tubs on a deck to a pool hall
 *   paddock           the training pitches: lines, then posts, then a second
 *                     pitch, then floodlights, then an artificial pitch
 *   academy           a cabin, then its own building and its own junior pitch
 *   kicking           a net, then posts, then a netted practice run, then a
 *                     covered kicking shed
 *   shop              a kiosk, the shop, then the megastore
 *   hospitality       a function room on the clubhouse, boxes in the main
 *                     stand, more of a big stand's box band glazed
 *   pitch             the grass itself (ground.ts pitchTexture)
 *
 * The briefing room is inside the building and is not drawn.
 *
 * Every builder makes its piece facing -z and centred on the origin, as in
 * props.ts. Nothing here draws from the ground's random stream: a building is
 * the same at the same level every time, so buying a rung changes only that
 * building and never reshuffles the trees.
 */
import * as THREE from 'three'
import type { FacilityId } from '../game/model'
import { bx, fl, gableRoof, glassPane, snowCap, STEEL, DARK, OFFWHITE, WHITE, CONC, TIMBER, type Parts } from './props'
import { kitOf, hall, framedWindow, backWindow, styledDoor, pitchedRoof, flatRoof, pier, type EstateStyle, type StyleKit } from './style'

/** a facility's levels as the ground reads them, every one present */
export type FacLevels = Record<FacilityId, number>
export const FAC_IDS: FacilityId[] = ['pitch', 'gym', 'recovery', 'paddock', 'kicking', 'briefing', 'academy', 'shop', 'hospitality']
export const noFacilities = (): FacLevels => ({ pitch: 0, gym: 0, recovery: 0, paddock: 0, kicking: 0, briefing: 0, academy: 0, shop: 0, hospitality: 0 })

/** what the builders can be on: a facility, or the ground itself ('stadium', more seats) */
export type SiteId = FacilityId | 'stadium'

/** where a facility stands in the ground, in ground metres, for a tap and for the builders */
export interface Plot { id: SiteId; x: number; z: number; w: number; d: number; /** something stands there (level 1 up, or the builders) */ built?: boolean }

const WATER = '#3f8fb0', CLADDING = '#c3c6c4', BRICK = '#9a6a52', TURF = '#5d8a3a'
const clamp5 = (n: number) => Math.max(0, Math.min(5, Math.round(n || 0)))

// ---------------------------------------------------------------------------
// THE PERFORMANCE BUILDING: gym in the main block, recovery in the wing (+x)

/** how wide and deep the performance building is at these levels (for the layout and the plot) */
export function performanceSize(gym: number, rec: number): [number, number] {
  const g = clamp5(gym), r = clamp5(rec)
  if (!g && !r) return [0, 0]
  const main = g ? [0, 14, 18, 24, 26, 30][g] : 0
  const wing = r ? [0, 9, 11, 14, 16, 18][r] : 0
  return [main + wing + (main && wing ? 1 : 0), g >= 4 ? 17 : 14]
}

export function performanceCentre(P: Parts, gym: number, rec: number, seat: string, trim: string, style?: EstateStyle): THREE.Group {
  const sk = kitOf(style)
  if (sk) return styledPerformance(P, sk, gym, rec, seat, trim)
  const g = new THREE.Group()
  const G = clamp5(gym), R = clamp5(rec)
  const [W] = performanceSize(G, R)
  if (!W) return g
  const main = G ? [0, 14, 18, 24, 26, 30][G] : 0
  const x0 = -W / 2
  const steel = P.mat(STEEL), dark = P.mat(DARK)
  if (G) {
    const cx = x0 + main / 2
    const d = G >= 4 ? 16 : 12
    if (G <= 2) {
      // a portal-frame shed: profiled cladding, a roller door, a strip of glazing
      const h = G === 1 ? 5 : 6
      g.add(bx(main, h, d, P.mat(CLADDING), cx, 0, 0), gableRoof(main + 0.6, d + 0.6, 1.4, P.roofOf('#6f757c'), h, cx, 0))
      for (let x = -main / 2 + 1; x < main / 2; x += 1.6) g.add(bx(0.12, h - 0.3, 0.1, P.mat('#aeb2b1'), cx + x, 0.15, -d / 2 - 0.05, false))
      g.add(bx(4.2, 3.8, 0.1, dark, cx - main / 2 + 3.6, 0, -d / 2 - 0.08))
      g.add(bx(main * 0.98, 0.5, 0.12, P.mat(seat), cx, h - 0.9, -d / 2 - 0.1))
      if (G === 2) g.add(glassPane(P, main - 9, 1.2, cx + 2.5, h - 2.2, -d / 2 - 0.12))
      g.add(snowCap(P, main + 0.4, d + 0.4, cx, h + 0.7, 0, 0.2))
    } else {
      // the glazed centre: dark cladding on a pale plinth, a full-height glass front, the
      // club colour along the top, a flat roof with rooflights; two storeys from level four,
      // the upper floor cantilevered over the entrance at five
      const h1 = 5, storeys = G >= 4 ? 2 : 1, H = h1 * storeys
      g.add(bx(main, 0.5, d, P.mat('#b9b2a6'), cx, 0, 0))
      g.add(bx(main, H, d - 1, P.mat('#3b4148'), cx, 0.5, 0.5))
      g.add(bx(main + 0.06, 0.6, d - 0.94, P.mat(seat), cx, 0.5 + H - 0.6, 0.5))
      g.add(glassPane(P, main - 2, h1 - 1.2, cx, 0.5 + h1 / 2 + 0.1, -d / 2 + 0.02))
      for (let x = -main / 2 + 3; x < main / 2 - 1; x += 3.4) g.add(bx(0.22, h1 - 0.4, 0.22, P.mat(trim), cx + x, 0.5, -d / 2 - 0.08))
      if (storeys === 2) {
        const over = G === 5 ? 2.2 : 0
        g.add(bx(main + over, 0.5, d + over, P.mat('#d9d4ca'), cx + over / 2, 0.5 + h1, -over / 2))
        g.add(glassPane(P, main - 1 + over, h1 - 1.4, cx + over / 2, 0.5 + h1 * 1.5 + 0.2, -d / 2 - over + 0.02))
        if (over) g.add(bx(main + over, h1, 0.3, P.mat('#3b4148'), cx + over / 2, 0.5 + h1, d / 2 - 0.5))
      }
      g.add(bx(main + 0.4, 0.35, d + 0.4, P.roofOf('#5c6268'), cx, 0.5 + H, 0))
      for (let x = -main / 2 + 3; x < main / 2 - 2; x += 5) g.add(bx(2.4, 0.18, d * 0.5, P.roofOf('#c4ccd2'), cx + x + 1.2, 0.85 + H, 0, false))
      if (G === 5) g.add(bx(5, 1.6, 3.4, steel, cx + main / 2 - 5, 0.85 + H, d / 4))   // roof plant
      g.add(bx(1.8, 2.6, 0.1, dark, cx - main / 2 + 2.2, 0.5, -d / 2 - 0.06))
      g.add(snowCap(P, main + 0.3, d + 0.3, cx, 0.9 + H, 0, 0.2))
    }
  }
  if (R) {
    const wing = W - main - (main ? 1 : 0)
    const cx = W / 2 - wing / 2
    // the deck and the cold tubs out front: blue water in dark rims
    const deckD = R >= 3 ? 5 : 7
    g.add(bx(wing, 0.3, deckD, P.mat(TIMBER), cx, 0, -7 + deckD / 2 - 0.5))
    const tubs = R >= 4 ? 4 : 3
    for (let i = 0; i < tubs; i++) {
      const tx = cx - wing / 2 + 2 + i * ((wing - 4) / Math.max(1, tubs - 1))
      const tz = -7 + 1.8
      g.add(bx(1.8, 0.9, 1.8, P.mat('#3a4048'), tx, 0.3, tz), fl(1.5, 1.5, P.mat(WATER), tx, tz, 1.22))
    }
    if (R <= 2) {
      // the sauna: a timber cabin with a stove pipe
      const sw = R === 1 ? 0 : 5
      if (sw) {
        g.add(bx(sw, 2.8, 4, P.mat('#8a6446'), cx + wing / 2 - sw / 2 - 0.5, 0, 2), gableRoof(sw + 0.5, 4.5, 1.2, P.roofOf('#4a3a30'), 2.8, cx + wing / 2 - sw / 2 - 0.5, 2))
        g.add(bx(0.3, 1.6, 0.3, steel, cx + wing / 2 - 1.6, 3.2, 2.8))
      }
      g.add(bx(Math.max(4, wing - sw - 2), 2.6, 3, P.mat(CLADDING), cx - (sw ? sw / 2 : 0), 0, 3))
    } else {
      // the pool hall: low, glazed down its front, a glass roof band showing the line of the pool
      const ph = 4.2, pd = 11
      g.add(bx(wing, ph, pd, P.mat('#d8dcdc'), cx, 0, 1.5))
      g.add(glassPane(P, wing - 1.4, ph - 1.2, cx, ph / 2 + 0.2, 1.5 - pd / 2 - 0.02))
      g.add(bx(wing + 0.3, 0.3, pd + 0.3, P.roofOf('#7b8087'), cx, ph, 1.5))
      g.add(bx(wing - 3, 0.12, pd - 4, P.roofOf('#c4ccd2'), cx, ph + 0.3, 1.5, false))
      if (R >= 4) {
        // the outdoor hydro pool on the deck, the club colour round its edge
        g.add(bx(6, 0.5, 3.2, P.mat(seat), cx - wing / 2 + 4, 0.3, -5.2), fl(5.2, 2.5, P.mat(WATER), cx - wing / 2 + 4, -5.2, 0.82))
      }
      if (R === 5) {
        // the cryotherapy pod: a white drum on the deck
        const pod = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 2.6, 8), P.mat(WHITE))
        pod.position.set(cx + wing / 2 - 2, 1.6, -5); pod.castShadow = true; pod.receiveShadow = true; g.add(pod)
      }
      g.add(snowCap(P, wing, pd, cx, ph + 0.3, 1.5, 0.2))
    }
  }
  return g
}

// ---------------------------------------------------------------------------
// THE TRAINING PITCHES (paddock) and THE ACADEMY

/** a training pitch, w along x by d along z: grass, lines, optional posts and lights */
export function practicePitch(P: Parts, w: number, d: number, o: { posts?: boolean; lights?: boolean; art?: boolean; fence?: boolean; lines?: boolean; sled?: boolean; turf?: string; stripes?: string }): THREE.Group {
  const g = new THREE.Group()
  // a mown rectangle a shade darker than the grass round it (or the artificial pitch's bluer green)
  g.add(fl(w + 6, d + 6, o.art ? P.mat('#3f7a4c') : P.mat(o.turf ?? TURF), 0, 0, 0.006))
  // the mowing: bands across the length in a second green
  if (o.stripes) for (let x = -w / 2 + w / 16; x < w / 2; x += w / 4) g.add(fl(w / 8, d + 6, P.mat(o.stripes), x, 0, 0.009))
  if (o.lines !== false) {
    const paint = P.mat('#eeeae0')
    // lines a touch heavier than real ones, so they hold at the estate camera's distance
    for (const z of [-d / 2, d / 2]) g.add(fl(w, 0.45, paint, 0, z, 0.014))
    for (const x of [-w / 2, -w / 2 + w * 0.22, 0, w / 2 - w * 0.22, w / 2]) g.add(fl(0.45, d, paint, x, 0, 0.014))
  }
  if (o.posts) {
    const white = P.mat(WHITE)
    for (const sx of [-1, 1]) {
      for (const z of [-2.8, 2.8]) g.add(bx(0.16, 8, 0.16, white, sx * w / 2, 0, z))
      g.add(bx(0.14, 0.14, 5.6, white, sx * w / 2, 3, 0))
    }
  }
  if (o.sled) {
    // the scrum machine: a sled with its pads, parked off the touchline
    g.add(bx(4.2, 0.2, 2.2, P.mat(STEEL), -w / 4, 0, d / 2 + 2.2), bx(4, 0.9, 0.5, P.mat('#1f2a36'), -w / 4, 0.6, d / 2 + 1.4))
  }
  if (o.fence) {
    // the cage round an artificial pitch: dark posts, a low rebound board
    const dark = P.mat('#2f3a36')
    for (const z of [-d / 2 - 3, d / 2 + 3]) {
      g.add(bx(w + 6, 1.1, 0.08, dark, 0, 0, z))
      for (let x = -w / 2 - 3; x <= w / 2 + 3.01; x += 4) g.add(bx(0.12, 3.6, 0.12, dark, x, 0, z))
    }
    for (const x of [-w / 2 - 3, w / 2 + 3]) {
      g.add(bx(0.08, 1.1, d + 6, dark, x, 0, 0))
      for (let z = -d / 2 - 3; z <= d / 2 + 3.01; z += 4) g.add(bx(0.12, 3.6, 0.12, dark, x, 0, z))
    }
  }
  if (o.lights) {
    // four short masts with their heads turned in
    const steel = P.mat('#8a8f95')
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const x = sx * (w / 2 + 2), z = sz * (d / 2 + 4)
      g.add(bx(0.3, 12, 0.3, steel, x, 0, z), bx(2.2, 1.1, 0.4, steel, x, 11.4, z - sz * 0.3))
      g.add(bx(1.9, 0.8, 0.06, P.lamp, x, 11.55, z - sz * 0.55, false))
    }
  }
  return g
}

/** a portacabin with a band in the club colour, its door and windows on -z */
function cabin(P: Parts, w: number, seat: string): THREE.Group {
  const g = new THREE.Group()
  g.add(bx(w, 0.4, 3.2, P.mat('#6d675e')), bx(w, 2.6, 3.2, P.mat('#c9c4ae'), 0, 0.4, 0), bx(w + 0.3, 0.22, 3.5, P.roofOf('#8d9088'), 0, 3.0, 0))
  g.add(bx(w + 0.05, 0.35, 3.25, P.mat(seat), 0, 2.5, 0))
  for (let x = -w / 2 + 1.6; x < w / 2 - 1; x += 2.6) g.add(glassPane(P, 1.4, 0.8, x, 1.75, -1.62))
  g.add(bx(1, 2.0, 0.08, P.mat('#4a5560'), w / 2 - 1.4, 0.4, -1.62))
  g.add(snowCap(P, w + 0.2, 3.4, 0, 3.24, 0, 0.16))
  return g
}

export function academySize(a: number): [number, number] {
  const A = clamp5(a)
  return A ? [[0, 10, 14, 18, 20, 24][A], A >= 3 ? 12 : 5] : [0, 0]
}

/** the academy's own building (its pitch is laid by the campus) */
export function academyHouse(P: Parts, a: number, seat: string, trim: string, style?: EstateStyle): THREE.Group {
  const sk = kitOf(style)
  if (sk) return styledAcademy(P, sk, a, seat, trim)
  const g = new THREE.Group()
  const A = clamp5(a)
  if (!A) return g
  if (A === 1) { g.add(cabin(P, 10, seat)); return g }
  if (A === 2) {
    const c1 = cabin(P, 7, seat), c2 = cabin(P, 7, seat)
    c1.position.x = -3.5; c2.position.x = 3.5; c2.position.z = 0.4
    g.add(c1, c2)
    return g
  }
  // a brick building with a glazed front, two storeys from level four, its name band in the club colour
  const [w] = academySize(A), d = 11, storeys = A >= 4 ? 2 : 1, H = 4 * storeys
  g.add(bx(w, H, d, P.mat(BRICK)), bx(w + 0.4, 0.3, d + 0.4, P.roofOf('#6d6f72'), 0, H, 0))
  for (let s = 0; s < storeys; s++) g.add(glassPane(P, w - 3, 2.4, 0.6, s * 4 + 2.1, -d / 2 - 0.02))
  g.add(bx(w + 0.05, 0.7, 0.14, P.mat(seat), 0, H - 0.9, -d / 2 - 0.08))
  g.add(bx(0.3, H, 0.3, P.mat(trim), -w / 2 + 1.2, 0, -d / 2 - 0.1))
  g.add(bx(1.6, 2.5, 0.08, P.mat(DARK), -w / 2 + 2.8, 0, -d / 2 - 0.06))
  if (A === 5) g.add(bx(w * 0.4, 0.2, 2.4, P.mat(WHITE), w * 0.2, H + 0.3, -d / 2 + 1.4))   // a roof terrace rail
  g.add(snowCap(P, w + 0.3, d + 0.3, 0, H + 0.35, 0, 0.2))
  return g
}

// ---------------------------------------------------------------------------
// THE KICKING AREA

export function kickingArea(P: Parts, k: number, style?: EstateStyle): THREE.Group {
  const g = new THREE.Group()
  const K = clamp5(k)
  if (!K) return g
  const sk = kitOf(style)
  const net = P.mat('#30363b'), white = P.mat(WHITE), steel = P.mat(STEEL)
  /** a net on a frame, w wide and h high, along x at z: posts and a dark mesh of thin bars */
  const netAt = (w: number, h: number, z: number, x = 0) => {
    for (const sx of [-1, 1]) g.add(bx(0.18, h, 0.18, steel, x + sx * w / 2, 0, z))
    g.add(bx(w, 0.14, 0.14, steel, x, h - 0.14, z))
    for (let y = 0.6; y < h - 0.2; y += 0.7) g.add(bx(w, 0.05, 0.05, net, x, y, z, false))
    for (let xx = -w / 2 + 0.6; xx < w / 2; xx += 0.7) g.add(bx(0.05, h - 0.2, 0.05, net, x + xx, 0, z, false))
  }
  // the mown practice strip the kickers work from
  g.add(fl(16, 22, P.mat(TURF), 0, 0, 0.006))
  if (K === 1) { netAt(6, 5, 4); return g }
  // the posts at the far end of the strip
  for (const sx of [-2.8, 2.8]) g.add(bx(0.16, K >= 4 ? 11 : 9, 0.16, white, sx, 0, 6))
  g.add(bx(5.6, 0.14, 0.14, white, 0, 3, 6))
  if (K === 2) { netAt(6, 6, 9); return g }
  // tee marks across the strip at the usual angles
  const paint = P.mat('#eeeae0')
  for (const [x, z] of [[-5, -2], [0, -4], [5, -2], [-3, -8], [3, -8]]) g.add(fl(0.5, 0.5, paint, x, z, 0.016))
  netAt(K >= 4 ? 16 : 10, K >= 4 ? 10 : 7, 9.5)
  if (K >= 5 && sk) g.add(styledKickShed(P, sk))
  else if (K >= 5) {
    // the covered kicking shed over the tee end: a steel frame and a roof, open at the sides
    for (const sx of [-7, 7]) for (const z of [-10, -2]) g.add(bx(0.3, 6, 0.3, steel, sx, 0, z))
    g.add(bx(15, 0.3, 9, P.roofOf('#7b8087'), 0, 6, -6))
    g.add(bx(15, 0.6, 0.2, P.mat('#3a4048'), 0, 5.4, -1.5))
    g.add(snowCap(P, 14.8, 8.8, 0, 6.3, -6, 0.2))
  }
  return g
}

// ---------------------------------------------------------------------------
// THE SHOP

export function shopSize(s: number): [number, number] {
  const S = clamp5(s)
  return S ? [[0, 5, 10, 12, 15, 18][S], S === 1 ? 4 : S === 5 ? 10 : 8] : [0, 0]
}

export function shopFor(P: Parts, s: number, seat: string, trim: string, style?: EstateStyle): THREE.Group {
  const sk = kitOf(style)
  if (sk) return styledShop(P, sk, s, seat, trim)
  const g = new THREE.Group()
  const S = clamp5(s)
  if (!S) return g
  if (S === 1) {
    // a kiosk: a hatch under an awning in the club colour
    g.add(bx(4.6, 2.8, 3.4, P.mat(OFFWHITE)), bx(5, 0.22, 3.8, P.roofOf('#6d6f72'), 0, 2.8, 0))
    g.add(bx(2.6, 1.0, 0.08, P.mat(DARK), 0, 1.1, -1.72), bx(4.7, 0.5, 0.12, P.mat(seat), 0, 2.2, -1.76))
    const aw = bx(3.2, 0.06, 1.1, P.mat(trim), 0, 2.1, -2.2); aw.rotation.x = -0.3; g.add(aw)
    g.add(snowCap(P, 4.8, 3.6, 0, 3.05, 0, 0.16))
    return g
  }
  const [w, d] = shopSize(S)
  if (S <= 4) {
    g.add(bx(w, 4.2, 7, P.mat(OFFWHITE)), bx(w + 0.4, 0.25, 7.4, P.roofOf('#6d6f72'), 0, 4.2, 0))
    g.add(bx(w + 0.1, 1.0, 0.2, P.mat(seat), 0, 3.0, -3.55))
    g.add(glassPane(P, w - 4.2, 2.2, -1.2, 1.5, -3.52), bx(1.3, 2.4, 0.08, P.mat(DARK), w / 2 - 2.4, 0, -3.54))
    g.add(glassPane(P, 1.2, 0.9, w / 2 - 0.9, 1.6, -3.52))
    const aw = bx(w - 3.6, 0.08, 1.5, P.mat(trim), -1.2, 2.7, -4.2); aw.rotation.x = -0.3; g.add(aw)
    g.add(snowCap(P, w + 0.3, 7.3, 0, 4.45, 0, 0.18))
    return g
  }
  // the megastore: two storeys, glazed from the ground to the roof, a deep band in the club colour
  g.add(bx(w, 8, d, P.mat(OFFWHITE)), bx(w + 0.4, 0.3, d + 0.4, P.roofOf('#6d6f72'), 0, 8, 0))
  g.add(glassPane(P, w - 1.6, 5, 0, 3.0, -d / 2 - 0.02))
  g.add(bx(w + 0.1, 1.6, 0.3, P.mat(seat), 0, 6.2, -d / 2 - 0.12))
  g.add(bx(w + 0.12, 0.25, 0.32, P.mat(trim), 0, 6.0, -d / 2 - 0.14))
  g.add(bx(w - 2, 0.12, 2.2, P.mat(STEEL), 0, 3.2, -d / 2 - 1.1))   // the canopy over the doors
  g.add(snowCap(P, w + 0.3, d + 0.3, 0, 8.35, 0, 0.2))
  return g
}

// ---------------------------------------------------------------------------
// HOSPITALITY AT A CLUB GROUND: the function room on the clubhouse

export function loungeSize(h: number): number { const H = clamp5(h); return H ? [0, 6, 8, 10, 12, 14][H] : 0 }

/** a glass-fronted function room with a flat roof; from level three a terrace with
 *  parasols out front, from level four a second floor, at five a roof terrace */
export function lounge(P: Parts, h: number, seat: string, trim: string, style?: EstateStyle): THREE.Group {
  const sk = kitOf(style)
  if (sk) return styledLounge(P, sk, h, seat, trim)
  const g = new THREE.Group()
  const H = clamp5(h)
  if (!H) return g
  const w = loungeSize(H), d = 7, storeys = H >= 4 ? 2 : 1, ht = 3.6 * storeys
  g.add(bx(w, 0.4, d, P.mat(CONC)), bx(w, ht, d - 0.6, P.mat('#ddd6c8'), 0, 0.4, 0.3))
  for (let s = 0; s < storeys; s++) g.add(glassPane(P, w - 1, 2.6, 0, 0.4 + s * 3.6 + 1.6, -d / 2 + 0.28))
  g.add(bx(w + 0.4, 0.3, d + 0.4, P.roofOf('#6d6f72'), 0, 0.4 + ht, 0))
  g.add(bx(w + 0.05, 0.45, 0.1, P.mat(seat), 0, ht - 0.1, -d / 2 + 0.22))
  if (H >= 3) {
    g.add(bx(w + 2, 0.25, 4, P.mat(TIMBER), 0, 0, -d / 2 - 2))
    for (let i = 0; i < Math.min(4, H - 1); i++) {
      const x = -w / 2 + 2 + i * ((w - 2) / Math.max(1, Math.min(4, H - 1) - 1 || 1))
      g.add(bx(0.08, 2.4, 0.08, P.mat(STEEL), x, 0.25, -d / 2 - 2))
      g.add(bx(2.4, 0.1, 2.4, P.mat(i % 2 ? trim : OFFWHITE), x, 2.6, -d / 2 - 2))
    }
  }
  if (H === 5) g.add(bx(w, 0.9, 0.08, P.mat(WHITE), 0, 0.7 + ht, -d / 2 + 0.2))
  g.add(snowCap(P, w + 0.3, d + 0.3, 0, 0.75 + ht, 0, 0.2))
  return g
}

// ---------------------------------------------------------------------------
// THE BUILDERS ON SITE: a facility the board has paid for and is going up

/** hoarding round a w x d plot, a tower crane at one corner, a site cabin and a skip */
export function buildingSite(P: Parts, w: number, d: number, seat: string, crane = true): THREE.Group {
  const g = new THREE.Group()
  const ply = P.mat('#d9d3c6'), band = P.mat(seat)
  const W = Math.max(8, w + 3), D = Math.max(8, d + 3)
  for (const [x, z, len, rot] of [[0, -D / 2, W, 0], [0, D / 2, W, 0], [-W / 2, 0, D, 1], [W / 2, 0, D, 1]] as const) {
    const run = new THREE.Group()
    // a gap in the front for the gate
    if (z < 0) {
      run.add(bx(W / 2 - 3, 2.2, 0.1, ply, -W / 4 - 1.5, 0, 0), bx(W / 2 - 3, 2.2, 0.1, ply, W / 4 + 1.5, 0, 0))
      run.add(bx(W / 2 - 3, 0.35, 0.12, band, -W / 4 - 1.5, 1.6, 0), bx(W / 2 - 3, 0.35, 0.12, band, W / 4 + 1.5, 1.6, 0))
    } else {
      run.add(bx(len, 2.2, 0.1, ply, 0, 0, 0), bx(len, 0.35, 0.12, band, 0, 1.6, 0))
    }
    run.position.set(x, 0, z); run.rotation.y = rot ? Math.PI / 2 : 0
    g.add(run)
  }
  // the ground inside: dug and levelled, the slab poured, the first frame up
  g.add(fl(W - 0.4, D - 0.4, P.mat('#8c7b64'), 0, 0, 0.02))
  g.add(bx(w * 0.8, 0.35, d * 0.7, P.mat(CONC), 0, 0, 0))
  const steel = P.mat('#c98a2b')
  for (let x = -w * 0.35; x <= w * 0.35 + 0.01; x += Math.max(3, w * 0.175)) for (const z of [-d * 0.3, d * 0.3]) g.add(bx(0.25, 4.5, 0.25, steel, x, 0.35, z))
  g.add(bx(w * 0.72, 0.3, 0.3, steel, 0, 4.6, -d * 0.3), bx(w * 0.72, 0.3, 0.3, steel, 0, 4.6, d * 0.3))
  // the site cabin and a skip by the gate
  const cab = new THREE.Group()
  cab.add(bx(6, 2.6, 2.6, P.mat('#c9c4ae')), bx(6.2, 0.2, 2.8, P.roofOf('#8d9088'), 0, 2.6, 0), glassPane(P, 1.4, 0.8, -1.5, 1.6, -1.32))
  cab.position.set(-W / 2 + 4, 0, -D / 2 + 2.2); g.add(cab)
  g.add(bx(3.4, 1.2, 1.8, P.mat('#d4a21e'), W / 2 - 3, 0, -D / 2 + 2))
  if (crane) {
    const c = towerCrane(P, 22 + Math.min(10, w * 0.3), Math.max(18, W))
    c.position.set(W / 2 - 2, 0, D / 2 - 2); g.add(c)
  }
  return g
}

/** a tower crane: a lattice mast read as a slim box, the jib reaching `reach` out, its counterweight */
export function towerCrane(P: Parts, H: number, reach: number, turn = 0.55): THREE.Group {
  const g = new THREE.Group()
  const yellow = P.mat('#e0b12a')
  g.add(bx(1.6, 0.6, 1.6, P.mat(CONC)), bx(1.3, H, 1.3, yellow, 0, 0.6, 0), bx(2.2, 2.2, 2.2, P.mat('#3a4048'), 0, H + 0.6, 0))
  const jib = new THREE.Group()
  jib.add(bx(reach, 0.9, 0.9, yellow, -reach / 2 + 1, 0, 0), bx(8, 0.9, 0.9, yellow, 4, 0, 0), bx(3, 1.8, 1.4, P.mat(CONC), 6.5, -1, 0))
  // the hook hanging from the trolley part way out
  jib.add(bx(0.06, 8, 0.06, P.mat(DARK), -reach * 0.6, -8, 0, false), bx(0.6, 0.5, 0.6, P.mat('#c98a2b'), -reach * 0.6, -8.4, 0))
  jib.position.set(0, H + 2.2, 0); jib.rotation.y = turn
  g.add(jib)
  return g
}

// ---------------------------------------------------------------------------
// THE TRAINING CAMPUS: everything above laid out as one place beyond the far end

/** how far the campus reaches across (along the dead-ball line) and back from the ground */
export const CAMPUS_W = 112, CAMPUS_D = 72

export interface CampusOut {
  group: THREE.Group
  /** each facility's own group, tagged userData.fac, for the reveal */
  parts: Partial<Record<FacilityId, THREE.Object3D>>
  /** where each piece is in the campus's own frame (x across, z away from the ground) */
  local: { id: FacilityId; x: number; z: number; w: number; d: number; built: boolean }[]
}

/**
 * The campus in its own frame: x runs across (along the ground's end line),
 * -z is the side towards the ground. Along the front, facing the ground: the
 * kicking area, the academy and its pitch, the performance building. Behind:
 * the training pitches. A facility at level nought leaves its plot as grass.
 * `building` is the facility the builders are on: its plot is a site.
 */
export function campus(P: Parts, f: FacLevels, seat: string, trim: string, building: SiteId | null, style?: EstateStyle): CampusOut {
  const group = new THREE.Group()
  const parts: CampusOut['parts'] = {}
  const local: CampusOut['local'] = []
  const front = -CAMPUS_D / 2 + 12
  const put = (id: FacilityId, o: THREE.Object3D, x: number, z: number, w: number, d: number, built: boolean) => {
    const holder = new THREE.Group(); holder.userData.fac = id
    holder.position.set(x, 0, z); holder.add(o)
    if (building === id) {
      const s = buildingSite(P, Math.max(10, w), Math.max(8, d), seat, id !== 'paddock' && id !== 'kicking')
      holder.add(s)
    }
    group.add(holder); parts[id] = holder
    local.push({ id, x, z, w: Math.max(w, building === id ? 12 : 0), d: Math.max(d, building === id ? 10 : 0), built: built || building === id })
  }
  // a path along the front of the buildings, once there is anything to walk to
  const any = f.kicking + f.academy + f.gym + f.recovery + f.paddock > 0 || !!building
  if (any) group.add(fl(CAMPUS_W - 8, 3, P.mat('#b5ada0'), 0, front - 9.5, 0.012))

  // the kicking area, left (towards the near side)
  put('kicking', kickingArea(P, f.kicking, style), -44, front, 16, 22, f.kicking > 0)
  // the academy and, from level two, its junior pitch beside it
  const [aw] = academySize(f.academy)
  const acad = new THREE.Group()
  acad.add(academyHouse(P, f.academy, seat, trim, style))
  if (f.academy >= 2) {
    const jp = practicePitch(P, 30, 18, { posts: f.academy >= 3, lights: f.academy >= 5, sled: false })
    jp.position.set(aw / 2 + 20, 0, 2); acad.add(jp)
  }
  put('academy', acad, -22, front + 2, f.academy >= 2 ? aw + 40 : Math.max(aw, 10), f.academy >= 2 ? 24 : 12, f.academy > 0)
  // the performance building (gym and recovery), right (towards the far side)
  const [pw, pd] = performanceSize(f.gym, f.recovery)
  const perf = performanceCentre(P, f.gym, f.recovery, seat, trim, style)
  put('gym', perf, 36, front, Math.max(pw, 14), Math.max(pd, 12), f.gym > 0)
  // recovery shares the gym's building; its plot is the wing, for a tap
  if (f.recovery > 0 || building === 'recovery') {
    const holder = new THREE.Group(); holder.userData.fac = 'recovery'
    holder.position.set(36 + pw / 2 - 8, 0, front)
    if (building === 'recovery') holder.add(buildingSite(P, 12, 10, seat, false))
    group.add(holder); parts.recovery = holder
    local.push({ id: 'recovery', x: 36 + pw / 2 - 8, z: front, w: 16, d: 14, built: true })
  }
  // the training pitches behind
  const p = f.paddock
  const pitches = new THREE.Group()
  if (p >= 1) {
    const a = practicePitch(P, 50, 30, { posts: p >= 2, sled: p >= 2, lights: p >= 4 })
    a.position.set(p >= 3 ? 26 : 0, 0, 0); pitches.add(a)
  }
  if (p >= 3) {
    const b = practicePitch(P, 44, 28, { posts: true, art: p >= 5, fence: p >= 5, lights: p >= 5 })
    b.position.set(-28, 0, 0); pitches.add(b)
  }
  put('paddock', pitches, p >= 3 ? 0 : 26, 14, p >= 3 ? 110 : p >= 1 ? 56 : 30, p >= 1 ? 36 : 20, p > 0)
  return { group, parts, local }
}

// ---------------------------------------------------------------------------
// THE ESTATE IN YOUR CLUB'S STYLE (style.ts): the same buildings, the same
// footprints and the same heights by level, built in brick, timber or
// concrete. What a level adds is the same in every style: a bigger hall, a
// second storey, a glazed front, the pool hall, the megastore.

/** a sign board in the club colour on a front face at z, its top at y */
const clubBand = (P: Parts, w: number, seat: string, trim: string, x: number, y: number, z: number) => [
  bx(w, 0.6, 0.12, P.mat(seat), x, y - 0.6, z - 0.08, false),
  bx(w, 0.1, 0.14, P.mat(trim), x, y - 0.7, z - 0.09, false),
]

/** a block placed at (x, 0, z) */
const at = (o: THREE.Object3D, x: number, z: number) => { o.position.set(x, 0, z); return o }

function styledPerformance(P: Parts, k: StyleKit, gym: number, rec: number, seat: string, trim: string): THREE.Group {
  const g = new THREE.Group()
  const G = clamp5(gym), R = clamp5(rec)
  const [W] = performanceSize(G, R)
  if (!W) return g
  const main = G ? [0, 14, 18, 24, 26, 30][G] : 0
  const x0 = -W / 2
  if (G) {
    const cx = x0 + main / 2
    const d = G >= 4 ? 16 : 12, f = -d / 2
    const h = G === 1 ? 5 : G === 2 ? 6 : G === 3 ? 5.5 : 10.5
    g.add(at(hall(P, k, main, h, d).group, cx, 0))
    // windows down the back too, where the estate's camera looks: a strip on the shed, a floor's worth on the centre
    if (G <= 2) g.add(backWindow(P, k, main - 6, 1.0, cx, h - 2.0, d / 2, 1.6))
    else for (const y of G >= 4 ? [2.5, 7.4] : [2.6]) g.add(backWindow(P, k, main - 4, 2.2, cx, y, d / 2, 1.7))
    if (G <= 2) {
      // the gym hall: the big doors at one end, a strip of windows, the club's board
      const dx = cx - main / 2 + 3.4
      if (k.id === 'timber') {
        // sliding barn doors in oak on their top rail
        g.add(bx(4.6, 0.18, 0.16, P.mat(k.frame), dx, 4.0, f - 0.12, false))
        for (const sx of [-1, 1]) g.add(bx(2.1, 3.8, 0.12, P.mat(k.door), dx + sx * 1.08, 0.1, f - 0.1))
      } else g.add(styledDoor(P, k, 4.0, 3.8, dx, 0.1, f))
      const ww = G === 1 ? main - 10 : main - 9
      g.add(framedWindow(P, k, ww, G === 1 ? 1.1 : 1.4, cx + 2.6, h - 2.1, f, 1.6))
      g.add(...clubBand(P, Math.min(10, main * 0.5), seat, trim, cx + 2.6, h - 0.55 - (k.id === 'brick' ? 0.25 : 0), f))
    } else {
      // the performance centre: glazed along the ground floor, the club's band, from
      // level four a second storey of windows, at five an entrance bay out front
      g.add(framedWindow(P, k, main - 6, 3.0, cx + 1.4, 2.35, f, 1.7))
      g.add(styledDoor(P, k, 2.0, 2.7, cx - main / 2 + 2.0, 0.55, f))
      if (G >= 4) {
        g.add(framedWindow(P, k, main - 3, 2.6, cx, 7.3, f, 1.7))
        g.add(...clubBand(P, main * 0.6, seat, trim, cx, 5.4, f))
      } else g.add(...clubBand(P, main * 0.6, seat, trim, cx, h - 0.35 - (k.id === 'brick' ? 0.3 : 0), f))
      if (G === 5) {
        // the entrance bay, 2.2 m out from the front (the plot the cantilever had)
        const bw = 8, bz = f - 1.1
        if (k.pitched) {
          const b = hall(P, k, bw, 8.2, 2.2, { ridge: 'z', plinth: 0.55 })
          g.add(at(b.group, cx + main / 2 - 7, bz))
          g.add(framedWindow(P, k, bw - 2.4, 5.6, cx + main / 2 - 7, 4.3, bz - 1.1, 1.3))
        } else {
          // a glazed box on columns over the doors
          const bx0 = cx + main / 2 - 7
          for (const sx of [-1, 1]) g.add(bx(0.5, 5.3, 0.5, P.mat(k.wall), bx0 + sx * (bw / 2 - 0.4), 0, bz - 0.8))
          g.add(bx(bw + 0.4, 5.2, 2.6, P.mat(k.fascia), bx0, 5.3, bz + 0.2))
          g.add(framedWindow(P, k, bw - 0.6, 4.0, bx0, 7.9, bz - 1.12, 1.0))
          // fins over the upper floor: the concrete's brise-soleil
          for (let x = cx - main / 2 + 1; x < cx + main / 2 - 9; x += 1.2) g.add(bx(0.14, 3.0, 0.9, P.mat(k.fascia), x, 6.1, f - 0.45, false))
          g.add(bx(5, 1.6, 3.4, P.mat(STEEL), cx - main / 2 + 6, h + 0.8, d / 4))   // roof plant
        }
      }
    }
  }
  if (R) {
    const wing = W - main - (main ? 1 : 0)
    const cx = W / 2 - wing / 2
    // the deck and the cold tubs out front, as at every ground
    const deckD = R >= 3 ? 5 : 7
    g.add(bx(wing, 0.3, deckD, P.mat(TIMBER), cx, 0, -7 + deckD / 2 - 0.5))
    const tubs = R >= 4 ? 4 : 3
    for (let i = 0; i < tubs; i++) {
      const tx = cx - wing / 2 + 2 + i * ((wing - 4) / Math.max(1, tubs - 1))
      g.add(bx(1.8, 0.9, 1.8, P.mat('#3a4048'), tx, 0.3, -5.2), fl(1.5, 1.5, P.mat(WATER), tx, -5.2, 1.22))
    }
    if (R <= 2) {
      // the sauna (a timber cabin in any style) and the changing block in the club's style
      const sw = R === 1 ? 0 : 5
      if (sw) {
        g.add(bx(sw, 2.8, 4, P.mat('#8a6446'), cx + wing / 2 - sw / 2 - 0.5, 0, 2), gableRoof(sw + 0.5, 4.5, 1.2, P.roofOf('#4a3a30'), 2.8, cx + wing / 2 - sw / 2 - 0.5, 2))
        g.add(bx(0.3, 1.6, 0.3, P.mat(STEEL), cx + wing / 2 - 1.6, 3.2, 2.8))
      }
      const bw = Math.max(4, wing - sw - 2)
      g.add(at(hall(P, k, bw, 2.8, 3).group, cx - (sw ? sw / 2 : 0), 3))
      g.add(styledDoor(P, k, 1.0, 2.0, cx - (sw ? sw / 2 : 0) - bw / 2 + 1.2, 0.55, 1.5))
    } else {
      // the pool hall: glazed down its front
      const ph = 4.6, pd = 11
      g.add(at(hall(P, k, wing, ph, pd).group, cx, 1.5))
      g.add(framedWindow(P, k, wing - 2.4, 2.8, cx, 2.3, 1.5 - pd / 2, 1.5))
      g.add(backWindow(P, k, wing - 3, 1.6, cx, 2.6, 1.5 + pd / 2, 1.5))
      if (R >= 4) g.add(bx(6, 0.5, 3.2, P.mat(seat), cx - wing / 2 + 4, 0.3, -5.2), fl(5.2, 2.5, P.mat(WATER), cx - wing / 2 + 4, -5.2, 0.82))
      if (R === 5) {
        const pod = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 2.6, 8), P.mat(WHITE))
        pod.position.set(cx + wing / 2 - 2, 1.6, -5); pod.castShadow = true; pod.receiveShadow = true; g.add(pod)
      }
    }
  }
  return g
}

function styledAcademy(P: Parts, k: StyleKit, a: number, seat: string, trim: string): THREE.Group {
  const g = new THREE.Group()
  const A = clamp5(a)
  if (!A) return g
  /** the first academy: a pavilion hut, w along, its door and windows to the front */
  const hut = (w: number, x: number, z: number) => {
    const d = 3.6, f = z - d / 2
    g.add(at(hall(P, k, w, 3.0, d).group, x, z))
    g.add(styledDoor(P, k, 1.0, 2.1, x + w / 2 - 1.3, 0.55, f))
    for (let xx = -w / 2 + 1.6; xx < w / 2 - 2.4; xx += 2.6) g.add(framedWindow(P, k, 1.4, 0.9, x + xx, 1.75, f, 1.4))
    g.add(...clubBand(P, w * 0.7, seat, trim, x - 0.6, 3.0 - (k.id === 'brick' ? 0.55 : 0.1), f))
  }
  if (A === 1) { hut(10, 0, 0); return g }
  if (A === 2) { hut(7, -3.5, 0); hut(7, 3.5, 0.4); return g }
  const [w] = academySize(A), d = 11, storeys = A >= 4 ? 2 : 1, H = 4 * storeys + 0.4, f = -d / 2
  g.add(hall(P, k, w, H, d).group)
  for (let s = 0; s < storeys; s++) g.add(framedWindow(P, k, w - 4, 2.3, 0.9, s * 4 + 2.25, f, 1.5), backWindow(P, k, w - 5, 1.8, 0, s * 4 + 2.4, d / 2, 1.5))
  g.add(styledDoor(P, k, 1.6, 2.5, -w / 2 + 1.6, 0.55, f))
  g.add(...clubBand(P, w * 0.55, seat, trim, 0.9, H - 0.25 - (k.id === 'brick' ? 0.55 : 0), f))
  if (A === 5) {
    if (k.pitched) {
      // a gabled porch over the doors
      const p = hall(P, k, 4, 3.2, 2.0, { ridge: 'z' })
      g.add(at(p.group, -w / 2 + 2.4, f - 1.0))
    } else g.add(bx(w * 0.4, 0.9, 0.08, P.mat(k.frame), w * 0.2, H + 0.85, f + 1.4))   // a roof terrace rail
  }
  return g
}

/** the covered kicking shed (kicking 5) over the tee end, open at the sides */
function styledKickShed(P: Parts, k: StyleKit): THREE.Group {
  const g = new THREE.Group()
  for (const sx of [-7, 7]) for (const z of [-10, -2]) {
    if (k.id === 'brick') g.add(bx(0.7, 6, 0.7, P.mat(k.wall), sx, 0, z), bx(0.84, 0.16, 0.84, P.mat(k.lines), sx, 5.84, z))
    else if (k.id === 'timber') g.add(bx(0.36, 6, 0.36, P.mat(k.trim), sx, 0, z))
    else g.add(bx(0.55, 6, 0.55, P.mat(k.wall), sx, 0, z))
  }
  if (k.pitched) {
    // a beam along each side and the roof over it, low pitched
    for (const z of [-10, -2]) g.add(bx(15, 0.45, 0.4, P.mat(k.id === 'timber' ? k.trim : k.frame), 0, 5.8, z))
    const r = pitchedRoof(P, k, 15, 8.6, 6.2, { rise: 1.7, over: 0.4 })
    g.add(at(r, 0, -6))
  } else {
    const r = flatRoof(P, k, 15, 9, 6, 0.7)
    g.add(at(r, 0, -6))
  }
  return g
}

function styledShop(P: Parts, k: StyleKit, s: number, seat: string, trim: string): THREE.Group {
  const g = new THREE.Group()
  const S = clamp5(s)
  if (!S) return g
  if (S === 1) {
    // a kiosk: a hatch under an awning in the club colour
    g.add(hall(P, k, 4.6, 2.8, 3.4, { plinth: 0.4 }).group)
    g.add(bx(2.6, 1.0, 0.08, P.mat(DARK), 0, 1.1, -1.74), bx(3.0, 0.14, 0.14, P.mat(k.trim), 0, 2.1, -1.78, false))
    const aw = bx(3.2, 0.06, 1.1, P.mat(trim), 0, 2.25, -2.2); aw.rotation.x = -0.3; g.add(aw)
    return g
  }
  const [w, d] = shopSize(S)
  if (S <= 4) {
    const D = 7, f = -D / 2
    g.add(hall(P, k, w, 4.2, D).group)
    g.add(framedWindow(P, k, w - 4.2, 2.2, -1.2, 1.6, f, 1.3))
    g.add(styledDoor(P, k, 1.3, 2.4, w / 2 - 2.4, 0.4, f))
    g.add(...clubBand(P, w + 0.1, seat, trim, 0, 4.1 - (k.id === 'brick' ? 0.5 : 0), f))
    const aw = bx(w - 3.6, 0.08, 1.4, P.mat(trim), -1.2, 2.9, -4.15); aw.rotation.x = -0.3; g.add(aw)
    return g
  }
  // the megastore: two storeys, glazed from the ground nearly to the eaves, a deep band in the club colour
  const f = -d / 2
  g.add(hall(P, k, w, 8.4, d).group)
  g.add(framedWindow(P, k, w - 1.8, 4.8, 0, 3.1, f, 2.0))
  g.add(bx(w + 0.1, 1.5, 0.3, P.mat(seat), 0, 6.0, f - 0.15), bx(w + 0.12, 0.22, 0.32, P.mat(trim), 0, 5.8, f - 0.16))
  g.add(bx(w - 2, 0.14, 2.2, P.mat(k.frame), 0, 3.2, f - 1.1))   // the canopy over the doors
  return g
}

function styledLounge(P: Parts, k: StyleKit, h: number, seat: string, trim: string): THREE.Group {
  const g = new THREE.Group()
  const H = clamp5(h)
  if (!H) return g
  const w = loungeSize(H), d = 7, storeys = H >= 4 ? 2 : 1, ht = 3.6 * storeys + 0.4
  const body = new THREE.Group(); body.position.z = 0.3; g.add(body)
  body.add(hall(P, k, w, ht, d - 0.6).group)
  const f = -(d - 0.6) / 2
  for (let s = 0; s < storeys; s++) body.add(framedWindow(P, k, w - 1.6, 2.4, 0, 0.55 + s * 3.6 + 1.5, f, 1.2))
  body.add(...clubBand(P, w * 0.7, seat, trim, 0, ht - 0.15 - (k.id === 'brick' ? 0.5 : 0), f))
  if (H >= 3) {
    // the terrace out front, its parasols in the club's colours
    g.add(bx(w + 2, 0.25, 4, P.mat(TIMBER), 0, 0, -d / 2 - 2))
    const n = Math.min(4, H - 1)
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + 2 + i * ((w - 2) / Math.max(1, n - 1 || 1))
      g.add(bx(0.08, 2.4, 0.08, P.mat(STEEL), x, 0.25, -d / 2 - 2))
      g.add(bx(2.4, 0.1, 2.4, P.mat(i % 2 ? trim : OFFWHITE), x, 2.6, -d / 2 - 2))
    }
    // and a rail along its edge in the style's frame
    g.add(bx(w + 2, 0.08, 0.08, P.mat(k.frame), 0, 1.15, -d / 2 - 4))
    for (let x = -w / 2 - 1; x <= w / 2 + 1.01; x += 1.6) g.add(bx(0.07, 0.9, 0.07, P.mat(k.frame), x, 0.25, -d / 2 - 4, false))
  }
  return g
}

/** the gate in the rail at a club ground, in the style: two piers and the gate swung open */
export function styledRailGate(P: Parts, k: StyleKit, seat: string): THREE.Group {
  const g = new THREE.Group()
  for (const sx of [-1, 1]) g.add(pier(P, k, 1.8, sx * 2.25, 0))
  const m = P.mat(k.id === 'brick' ? '#22262a' : k.id === 'timber' ? k.trim : k.frame)
  const leaf = new THREE.Group(); leaf.position.set(1.9, 0, 0); leaf.rotation.y = -1.9
  leaf.add(bx(1.8, 0.09, 0.06, m, -0.95, 1.25, 0), bx(1.8, 0.09, 0.06, m, -0.95, 0.35, 0))
  for (let x = -1.8; x <= -0.1; x += 0.3) leaf.add(bx(0.05, 1.0, 0.05, m, x, 0.35, 0, false))
  g.add(leaf)
  // a plate in the club colour on the left pier
  g.add(bx(0.5, 0.35, 0.05, P.mat(seat), -2.25, 1.1, -0.4, false))
  return g
}

/** a turnstile block in the style: the doors under the club's band, a queue rail at each */
export function styledTurnstiles(P: Parts, k: StyleKit, doors: number, seat: string): THREE.Group {
  const g = new THREE.Group()
  const w = doors * 1.8 + 1.2
  g.add(hall(P, k, w, 3.6, 4, { plinth: 0.4 }).group)
  g.add(bx(w + 0.1, 0.6, 0.12, P.mat(seat), 0, 2.75, -2.08, false))
  const rail = P.mat(STEEL), white = P.mat(WHITE)
  for (let i = 0; i < doors; i++) {
    const x = -w / 2 + 1.5 + i * 1.8
    g.add(styledDoor(P, k, 1.0, 2.2, x, 0, -2.0), bx(0.8, 0.24, 0.06, white, x, 2.4, -2.1, false))
    g.add(bx(0.06, 1.0, 3, rail, x - 0.7, 0, -3.6))
  }
  return g
}

