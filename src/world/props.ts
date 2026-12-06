/**
 * THE THINGS ROUND A GROUND (owner, 5 Dec 2026: "everything around the
 * stadiums needs finishing - the detail").
 *
 * Small low-poly props in the same flat-shaded style as the stands: lamp
 * posts, bins, benches, bike racks, flags, turnstiles, the club shop, burger
 * vans and a bar, coaches, TV trucks and dishes, terraced streets, city
 * blocks, roads with their markings, car parks with bays, a training pitch,
 * a church. Every one is built from a few shared unit shapes, scaled, and the
 * ground folds them into one draw per colour afterwards (bake.ts), so a busy
 * street costs triangles, never draws.
 *
 * SNOW: anything that would carry snow adds its own cap or drift, tagged
 * userData.snow. The ground lifts every tagged piece out into one hidden
 * layer that the snowy look shows (Ground.setSnow).
 *
 * Every builder makes its prop facing -z (the side the camera and the pitch
 * usually see) and centred on the origin; the caller places and turns it.
 */
import * as THREE from 'three'

/** the ground's shared materials, so a prop costs no new draws */
export interface Parts {
  mat: (c: string) => THREE.MeshLambertMaterial
  leaf: (c: string) => THREE.MeshLambertMaterial
  roofOf: (c: string) => THREE.MeshLambertMaterial
  glass: THREE.Material
  lamp: THREE.Material
  snow: THREE.Material
  /** the grass outside the pitch (its colour follows the weather and the snow) */
  grass: THREE.Material
}

// ---------------------------------------------------------------------------
// SHARED UNIT SHAPES (scaled per use; bake copies them out, so sharing is safe)

const BOX = new THREE.BoxGeometry(1, 1, 1)
/** a flat unit square on the ground, face up */
const FLAT = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
/** a gable roof, ridge along x, 1 x 1 x 1: base on y 0, apex at y 1 */
const GABLE = (() => {
  const s = new THREE.Shape([new THREE.Vector2(-0.5, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(0, 1)])
  return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5).rotateY(Math.PI / 2)
})()
/** a four-sided pyramid with a square base 1 x 1, apex at y 1 */
const PYR = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4).translate(0, 0.5, 0)
/** a low dome, for snow heaps */
const DOME = new THREE.SphereGeometry(1, 7, 2, 0, Math.PI * 2, 0, Math.PI / 2)
/** a dish, rim up */
const DISH = new THREE.CylinderGeometry(1, 0.3, 0.4, 9, 1).translate(0, 0.2, 0)
const CYL = new THREE.CylinderGeometry(0.5, 0.5, 1, 6).translate(0, 0.5, 0)

export const STEEL = '#5d6369', DARK = '#2b3138', OFFWHITE = '#e8e4da', WHITE = '#f4f1ea', CONC = '#8f897c', TIMBER = '#7d5a42'

/** a box w x h x d standing on y (its base), centred on x, z */
export function bx(w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0, shadow = true): THREE.Mesh {
  const o = new THREE.Mesh(BOX, m)
  o.scale.set(w, h, d); o.position.set(x, y + h / 2, z)
  o.castShadow = shadow; o.receiveShadow = true
  return o
}
/** a flat patch of ground (paving, tarmac, a line) */
export function fl(w: number, d: number, m: THREE.Material, x = 0, z = 0, y = 0.012): THREE.Mesh {
  const o = new THREE.Mesh(FLAT, m)
  o.scale.set(w, 1, d); o.position.set(x, y, z); o.receiveShadow = true
  return o
}
/** a gable roof w (along x) by d, rising `rise` */
export function gableRoof(w: number, d: number, rise: number, m: THREE.Material, y: number, x = 0, z = 0): THREE.Mesh {
  const o = new THREE.Mesh(GABLE, m)
  o.scale.set(w, rise, d); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true
  return o
}
export function pyramid(w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const o = new THREE.Mesh(PYR, m)
  o.scale.set(w, h, d); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true
  return o
}
/** lit glass on the -z face (with ry, any face); the light reaches it with the other windows */
export function glassPane(P: Parts, w: number, h: number, x: number, y: number, z: number, ry = Math.PI): THREE.Mesh {
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), P.glass)
  p.position.set(x, y, z); p.rotation.y = ry; p.userData.window = true
  return p
}

// ---- snow pieces: hidden until the snowy look shows them ----
const tagSnow = (o: THREE.Mesh) => { o.userData.snow = true; o.castShadow = false; return o }
/** a layer of snow lying on top of something at height y */
export function snowCap(P: Parts, w: number, d: number, x: number, y: number, z: number, t = 0.16): THREE.Mesh {
  return tagSnow(bx(w, t, d, P.snow, x, y - 0.02, z, false))
}
/** a heap of snow, rx by rz across, h high */
export function snowHeap(P: Parts, rx: number, h: number, rz: number, x: number, z: number, y = 0, ry = 0): THREE.Mesh {
  const o = new THREE.Mesh(DOME, P.snow)
  o.scale.set(rx, h, rz); o.position.set(x, y, z); o.rotation.y = ry; o.receiveShadow = true
  return tagSnow(o)
}
/** a drift: a long low ridge from (x1, z1) to (x2, z2), w wide, h high */
export function snowDrift(P: Parts, x1: number, z1: number, x2: number, z2: number, w: number, h: number, y = 0): THREE.Mesh {
  const o = new THREE.Mesh(GABLE, P.snow)
  const len = Math.hypot(x2 - x1, z2 - z1)
  o.scale.set(len, h, w); o.position.set((x1 + x2) / 2, y, (z1 + z2) / 2); o.rotation.y = -Math.atan2(z2 - z1, x2 - x1)
  o.receiveShadow = true
  return tagSnow(o)
}

// ---------------------------------------------------------------------------
// STREET FURNITURE

export function lampPost(P: Parts, h = 6): THREE.Group {
  const g = new THREE.Group()
  const steel = P.mat(STEEL)
  g.add(bx(0.18, h, 0.18, steel), bx(0.1, 0.1, 1.3, steel, 0, h - 0.15, -0.6), bx(0.45, 0.16, 0.7, P.lamp, 0, h - 0.3, -1.15, false))
  return g
}

export function bin(P: Parts, colour = '#2f4a38'): THREE.Group {
  const g = new THREE.Group()
  g.add(bx(0.6, 0.95, 0.6, P.mat(colour)), bx(0.68, 0.08, 0.68, P.mat(DARK), 0, 0.95, 0), snowCap(P, 0.62, 0.62, 0, 1.05, 0, 0.12))
  return g
}

export function bench(P: Parts): THREE.Group {
  const g = new THREE.Group()
  const wood = P.mat(TIMBER), steel = P.mat(STEEL)
  g.add(bx(1.8, 0.08, 0.45, wood, 0, 0.42, 0), bx(1.8, 0.4, 0.06, wood, 0, 0.55, 0.22))
  for (const x of [-0.75, 0.75]) g.add(bx(0.07, 0.42, 0.45, steel, x, 0, 0))
  g.add(snowCap(P, 1.7, 0.4, 0, 0.52, 0, 0.1))
  return g
}

/** a bike rack with a few bikes in it, along x */
export function bikeRack(P: Parts, n: number, rnd: () => number): THREE.Group {
  const g = new THREE.Group()
  const steel = P.mat(STEEL), paints = ['#8c2f2f', '#2f3b47', '#3e5c46', '#c9a24a', DARK]
  g.add(bx(n * 0.9, 0.06, 0.06, steel, 0, 0, 0))
  for (let i = 0; i < n; i++) {
    const x = -n * 0.45 + 0.45 + i * 0.9
    g.add(bx(0.06, 0.8, 0.6, steel, x, 0, 0))
    if (rnd() < 0.7) g.add(bx(0.06, 0.62, 1.7, P.mat(paints[Math.floor(rnd() * paints.length)]), x + 0.12, 0.08, -0.2))
  }
  return g
}

/** a flag on a pole: the flag flies along -z from the top, with a kink so it reads as cloth */
export function flagPole(P: Parts, colour: string, h = 9, colour2?: string): THREE.Group {
  const g = new THREE.Group()
  g.add(bx(0.12, h, 0.12, P.mat(WHITE)), bx(0.2, 0.2, 0.2, P.mat('#c9a24a'), 0, h, 0))
  const a = bx(0.05, 1.3, 1.1, P.mat(colour), 0, h - 1.45, -0.6)
  const b = bx(0.05, 1.3, 1.0, P.mat(colour2 ?? colour), 0.18, h - 1.5, -1.55); b.rotation.y = 0.35
  g.add(a, b)
  return g
}

/** a picnic bench, for the clubhouse lawn and the fan zone */
export function picnicTable(P: Parts): THREE.Group {
  const g = new THREE.Group()
  const wood = P.mat(TIMBER)
  g.add(bx(1.8, 0.07, 0.8, wood, 0, 0.72, 0))
  for (const z of [-0.65, 0.65]) g.add(bx(1.8, 0.06, 0.28, wood, 0, 0.42, z))
  for (const x of [-0.7, 0.7]) g.add(bx(0.08, 0.72, 1.4, wood, x, 0, 0))
  g.add(snowCap(P, 1.7, 0.75, 0, 0.8, 0, 0.1))
  return g
}

/** a run of palisade fencing along x, the site boundary of a bigger ground */
export function palisade(P: Parts, len: number, colour = '#2f4a38'): THREE.Group {
  const g = new THREE.Group()
  const m = P.mat(colour)
  g.add(bx(len, 1.9, 0.06, m, 0, 0.05, 0))
  for (let x = -len / 2; x <= len / 2 + 0.01; x += 3) g.add(bx(0.12, 2.1, 0.12, m, x, 0, 0))
  g.add(snowDrift(P, -len / 2, -0.4, len / 2, -0.4, 1.0, 0.35))
  return g
}

/** a field gate between two posts, w wide, one leaf swung open */
export function fieldGate(P: Parts, w = 4): THREE.Group {
  const g = new THREE.Group()
  const wood = P.mat('#8a7a62')
  for (const x of [-w / 2, w / 2]) g.add(bx(0.25, 1.5, 0.25, wood, x, 0, 0))
  const leaf = new THREE.Group()
  for (const y of [0.3, 0.7, 1.1]) leaf.add(bx(w - 0.3, 0.1, 0.06, wood, (w - 0.3) / 2, y, 0))
  leaf.add(bx(0.1, 1.1, 0.06, wood, w - 0.4, 0.2, 0))
  leaf.position.x = -w / 2 + 0.15; leaf.rotation.y = 1.1
  g.add(leaf)
  return g
}

// ---------------------------------------------------------------------------
// THE WAY IN: turnstiles, the shop and ticket office, food and drink

/** a turnstile block: a row of doors under a band in the club colour, a queue rail at each */
export function turnstiles(P: Parts, doors: number, seat: string): THREE.Group {
  const g = new THREE.Group()
  const w = doors * 1.8 + 1.2
  g.add(bx(w, 3.2, 4, P.mat('#b9b2a6')), bx(w + 0.2, 0.7, 4.2, P.mat(seat), 0, 3.2, 0), bx(w + 0.5, 0.2, 4.6, P.roofOf('#6d6f72'), 0, 3.9, 0))
  const dark = P.mat(DARK), rail = P.mat(STEEL), white = P.mat(WHITE)
  for (let i = 0; i < doors; i++) {
    const x = -w / 2 + 1.5 + i * 1.8
    g.add(bx(1.0, 2.2, 0.1, dark, x, 0, -2.02), bx(0.8, 0.28, 0.06, white, x, 2.45, -2.05))
    g.add(bx(0.06, 1.0, 3, rail, x - 0.7, 0, -3.6))
  }
  g.add(snowCap(P, w + 0.4, 4.4, 0, 4.12, 0, 0.18))
  return g
}

/** the club shop and ticket office: a shopfront in the club colours, a ticket window at the end */
export function clubShop(P: Parts, w: number, seat: string, trim: string): THREE.Group {
  const g = new THREE.Group()
  g.add(bx(w, 4.2, 7, P.mat(OFFWHITE)), bx(w + 0.4, 0.25, 7.4, P.roofOf('#6d6f72'), 0, 4.2, 0))
  g.add(bx(w + 0.1, 1.0, 0.2, P.mat(seat), 0, 3.0, -3.55))
  g.add(glassPane(P, w - 4.2, 2.2, -1.2, 1.5, -3.52), bx(1.3, 2.4, 0.08, P.mat(DARK), w / 2 - 2.4, 0, -3.54))
  // the ticket window with its own little canopy, and the awning over the shop
  g.add(glassPane(P, 1.2, 0.9, w / 2 - 0.9, 1.6, -3.52))
  const aw = bx(w - 3.6, 0.08, 1.5, P.mat(trim), -1.2, 2.7, -4.2); aw.rotation.x = -0.3; g.add(aw)
  g.add(snowCap(P, w + 0.3, 7.3, 0, 4.45, 0, 0.18))
  return g
}

/** a burger van: a trailer with its hatch open, a striped awning and a board on top */
export function burgerVan(P: Parts, colour: string): THREE.Group {
  const g = new THREE.Group()
  const body = P.mat(colour)
  g.add(bx(5, 0.5, 2.1, P.mat(DARK)), bx(5.4, 2.6, 2.3, body, 0, 0.5, 0), bx(5.5, 0.15, 2.4, P.mat(OFFWHITE), 0, 3.1, 0))
  g.add(bx(3, 1.1, 0.06, P.mat(DARK), 0.3, 1.6, -1.17), bx(3.2, 0.08, 0.5, P.mat(OFFWHITE), 0.3, 1.55, -1.4))
  const aw = bx(3.4, 0.06, 1.2, P.mat('#e0b43a'), 0.3, 2.85, -1.75); aw.rotation.x = -0.35; g.add(aw)
  g.add(bx(3, 0.7, 0.12, P.mat(WHITE), 0, 3.25, 0), bx(1.2, 0.08, 0.08, P.mat(STEEL), -3.2, 0.5, 0))
  g.add(snowCap(P, 5.3, 2.3, 0, 3.27, 0.0, 0.16))
  return g
}

/** the bar: a peaked marquee with a counter along its open front and tall tables outside */
export function barTent(P: Parts, w: number, d: number, seat: string): THREE.Group {
  const g = new THREE.Group()
  g.add(bx(w, 2.6, d, P.mat(WHITE)), pyramid(w + 0.4, 2.4, d + 0.4, P.roofOf('#ece8df'), 0, 2.6, 0))
  g.add(bx(w - 1, 1.1, 0.8, P.mat(seat), 0, 0, -d / 2 - 0.4), bx(w - 0.6, 0.6, 0.1, P.mat(DARK), 0, 1.9, -d / 2 - 0.02))
  for (let i = 0; i < 4; i++) g.add(bx(0.6, 1.1, 0.6, P.mat(STEEL), -w / 2 + 1.5 + i * (w - 3) / 3, 0, -d / 2 - 4))
  g.add(snowHeap(P, w * 0.5, 0.6, d * 0.5, 0, 0, 2.7))
  return g
}

// ---------------------------------------------------------------------------
// VEHICLES

const PAINTS = ['#b8c4cc', '#2f3b47', '#8c2f2f', '#e6e2d8', '#3e5c46', '#5a6470', '#c9a24a']
/** a car along x, with its snow on the roof and the bonnet */
export function car(P: Parts, rnd: () => number): THREE.Group {
  const g = new THREE.Group()
  g.add(bx(4.2, 0.8, 1.8, P.mat(PAINTS[Math.floor(rnd() * PAINTS.length)]), 0, 0.25, 0))
  g.add(bx(2.3, 0.6, 1.6, P.mat('#3a4652'), -0.2, 1.05, 0))
  g.add(snowCap(P, 2.2, 1.5, -0.2, 1.68, 0, 0.14), snowCap(P, 1.2, 1.6, 1.4, 1.08, 0, 0.1))
  // FROST on the roof and the windscreen on a winter dusk (shown by the ground's setLook)
  g.add(frostOn(P, 2.25, 1.55, -0.2, 1.65), frostOn(P, 1.3, 1.7, 1.45, 1.05))
  return g
}
const frostOn = (P: Parts, w: number, d: number, x: number, y: number) => {
  const o = bx(w, 0.03, d, P.mat('#dfe7ee'), x, y, 0, false); o.userData.frost = true; return o
}

/** a team coach along x, the front at -x */
export function coach(P: Parts, colour: string, stripe = WHITE): THREE.Group {
  const g = new THREE.Group()
  g.add(bx(11, 0.5, 2.3, P.mat(DARK)), bx(12, 3.0, 2.5, P.mat(colour), 0, 0.45, 0))
  g.add(bx(11.4, 0.9, 2.56, P.mat('#3a4652'), 0.2, 2.05, 0), bx(0.06, 1.7, 2.2, P.mat('#3a4652'), -6.02, 1.3, 0))
  g.add(bx(12.02, 0.32, 2.52, P.mat(stripe), 0, 1.35, 0))
  g.add(snowCap(P, 11.8, 2.4, 0, 3.47, 0, 0.18))
  return g
}

/** an outside broadcast truck along x: cab at -x, a long white trailer with a band, a dish on top */
export function obTruck(P: Parts, band = '#1f2a36'): THREE.Group {
  const g = new THREE.Group()
  const white = P.mat(WHITE)
  g.add(bx(2.3, 2.8, 2.4, white, -6.6, 0.4, 0), bx(0.06, 1.0, 2.1, P.mat('#3a4652'), -7.77, 1.9, 0))
  g.add(bx(12, 0.6, 2.2, P.mat(DARK), 0.6, 0, 0), bx(11.2, 3.3, 2.5, white, 0.8, 0.6, 0))
  g.add(bx(11.22, 0.6, 2.52, P.mat(band), 0.8, 2.6, 0))
  const d = dish(P, 0.9); d.position.set(3.5, 3.9, 0); g.add(d)
  g.add(snowCap(P, 11, 2.4, 0.8, 4.06, 0, 0.16))
  return g
}

/** a satellite dish on a stand, aimed up and to the south */
export function dish(P: Parts, r = 1.6): THREE.Group {
  const g = new THREE.Group()
  g.add(bx(0.22, r * 0.9, 0.22, P.mat(STEEL)))
  const d = new THREE.Mesh(DISH, P.mat(OFFWHITE)); d.scale.setScalar(r); d.position.y = r * 0.8; d.rotation.x = -0.8
  d.castShadow = true; d.receiveShadow = true; g.add(d)
  return g
}

// ---------------------------------------------------------------------------
// BUILDINGS

const BRICKS = ['#b5654a', '#a85a44', '#c27a5a', '#9c5440', '#d9c7a8', '#c9bfae', '#b98b6a']
const DOORS = ['#2f3b47', '#8c2f2f', '#3e5c46', '#1f2a36', '#c9a24a']
/** a terraced street: n narrow houses in one row along x, fronts to -z, a slate roof
 *  over the lot, chimney stacks on the party walls, little front gardens. */
export function terracedRow(P: Parts, n: number, rnd: () => number): THREE.Group {
  const g = new THREE.Group()
  const W = 5.2, D = 8, H = 6
  const len = n * W
  for (let i = 0; i < n; i++) {
    const x = -len / 2 + W / 2 + i * W
    g.add(bx(W, H, D, P.mat(BRICKS[Math.floor(rnd() * BRICKS.length)]), x, 0, 0))
    g.add(bx(1.0, 2.1, 0.08, P.mat(DOORS[Math.floor(rnd() * DOORS.length)]), x - 1.4, 0, -D / 2 - 0.03))
    g.add(glassPane(P, 1.7, 1.2, x + 0.9, 1.5, -D / 2 - 0.03), glassPane(P, 1.3, 1.1, x - 1.2, 4.3, -D / 2 - 0.03), glassPane(P, 1.3, 1.1, x + 1.2, 4.3, -D / 2 - 0.03))
    // the garden wall and a bit of hedge or a bin behind it
    g.add(bx(W, 0.6, 0.2, P.mat('#8f8578'), x, 0, -D / 2 - 2.6), snowCap(P, W, 0.3, x, 0.62, -D / 2 - 2.6, 0.1))
    if (rnd() < 0.5) g.add(bx(1.8, 0.9, 1.2, P.leaf('#4a6a2e'), x + 1.3, 0, -D / 2 - 1.5))
    if (i % 2 === 0 && i > 0) g.add(bx(0.9, 1.8, 1.4, P.mat('#8a5a46'), x - W / 2, H + 1.4, 0.6), snowCap(P, 0.9, 1.4, x - W / 2, H + 3.2, 0.6, 0.12))
  }
  g.add(gableRoof(len + 0.4, D + 1, 2.6, P.roofOf('#5a4e4a'), H))
  // the back yards' walls
  g.add(bx(len, 1.8, 0.2, P.mat('#8f8578'), 0, 0, D / 2 + 5))
  for (let i = 0; i <= n; i++) g.add(bx(0.2, 1.8, 5, P.mat('#8f8578'), -len / 2 + i * W, 0, D / 2 + 2.5))
  return g
}

const WALLS = ['#b9b2a6', '#9aa0a6', '#c9bfae', '#8d8478', '#a8a196', '#c7b9a2', '#7f8a92']
/** a city block with some character: a base, maybe a setback top, window bands on the two faces the camera sees, plant on the roof */
export function cityBlock(P: Parts, rnd: () => number, hMin = 10, hMax = 40): THREE.Group {
  const g = new THREE.Group()
  const w = 14 + rnd() * 14, d = 12 + rnd() * 10
  const h = hMin + Math.pow(rnd(), 1.6) * (hMax - hMin)
  const wall = P.mat(WALLS[Math.floor(rnd() * WALLS.length)])
  g.add(bx(w, h, d, wall))
  // a shopfront band at street level
  g.add(bx(w + 0.1, 0.8, d + 0.1, P.mat(['#2f3b47', '#8c2f2f', '#3e5c46', '#c9a24a'][Math.floor(rnd() * 4)]), 0, 3.2, 0))
  for (let y = 5.5; y < h - 1.5; y += 3.3) {
    g.add(glassPane(P, w - 2, 1.1, 0, y, -d / 2 - 0.03))
    g.add(glassPane(P, d - 2, 1.1, w / 2 + 0.03, y, 0, Math.PI / 2))
  }
  let top = h
  if (h > 22 && rnd() < 0.7) {
    // a setback storey or two on top
    const tw = w * (0.5 + rnd() * 0.3), td = d * (0.5 + rnd() * 0.3), th = 3 + rnd() * 6
    g.add(bx(tw, th, td, wall, (rnd() - 0.5) * (w - tw), h, (rnd() - 0.5) * (d - td)))
    top = h + th
  }
  g.add(bx(w + 0.4, 0.5, d + 0.4, P.roofOf('#6d6f72'), 0, h, 0))
  // plant on the roof: a box or two and a water tank
  g.add(bx(2.5, 1.4, 2, P.mat('#8f897c'), w * 0.25, h + 0.5, d * 0.2), bx(1.6, 1.8, 1.6, P.mat(STEEL), -w * 0.3, h + 0.5, -d * 0.25))
  g.userData.top = top
  return g
}

/** a stair tower on the back of a stand: a tall box with a slot of glass and a flat roof */
export function stairTower(P: Parts, w: number, d: number, h: number, colour: string): THREE.Group {
  const g = new THREE.Group()
  g.add(bx(w, h, d, P.mat(colour)), bx(w + 0.4, 0.3, d + 0.4, P.roofOf('#6d6f72'), 0, h, 0))
  g.add(glassPane(P, 0.9, h - 3, 0, h / 2 + 0.5, -d / 2 - 0.03))
  g.add(snowCap(P, w + 0.3, d + 0.3, 0, h + 0.38, 0, 0.18))
  return g
}

/** the village church, tower and spire, nave running along z */
export function church(P: Parts): THREE.Group {
  const g = new THREE.Group()
  const stone = P.mat('#c9bfae')
  const nave = new THREE.Group()
  nave.add(bx(16, 6, 8, stone), gableRoof(16.4, 8.6, 4, P.roofOf('#5a4e4a'), 6))
  nave.rotation.y = Math.PI / 2; nave.position.z = 9; g.add(nave)
  g.add(bx(5, 13, 5, stone), pyramid(4.6, 8, 4.6, P.roofOf('#5a4e4a'), 0, 13, 0))
  g.add(glassPane(P, 1.2, 2.4, 0, 8, -2.53))
  return g
}

/** the groundsman's shed with the roller parked beside it */
export function shed(P: Parts): THREE.Group {
  const g = new THREE.Group()
  g.add(bx(5, 2.6, 4, P.mat('#5e6e4a')), gableRoof(5.4, 4.4, 1.3, P.roofOf('#5e4034'), 2.6))
  g.add(bx(2.2, 2.0, 0.08, P.mat(DARK), 0, 0, -2.03))
  const roller = new THREE.Mesh(CYL, P.mat('#3e5c46')); roller.scale.set(1.0, 1.8, 1.0); roller.rotation.z = Math.PI / 2
  roller.position.set(3.9, 0.5, -1); roller.castShadow = true; g.add(roller)
  g.add(bx(0.08, 0.08, 1.6, P.mat(STEEL), 3.9 - 0.9, 0.8, -1.9))
  return g
}

// ---------------------------------------------------------------------------
// ROADS, CAR PARKS, PITCHES

/** a road along x: tarmac, kerbs and pavements, and its markings. lanes 1 a lane (no markings),
 *  2 a street (a dashed middle), 4 a dual carriageway (a double line, dashed lanes) */
export function road(P: Parts, len: number, w: number, lanes: 1 | 2 | 4, pavement = 2.5): THREE.Group {
  const g = new THREE.Group()
  g.add(fl(len, w, P.mat('#5d5f61'), 0, 0, 0.011))
  if (pavement > 0) for (const s of [-1, 1]) {
    g.add(fl(len, pavement, P.mat('#b5ada0'), 0, s * (w / 2 + pavement / 2), 0.013))
    g.add(fl(len, 0.25, P.mat(OFFWHITE), 0, s * (w / 2 + 0.1), 0.016))
  }
  const paint = P.mat('#eeeae0')
  if (lanes === 2) for (let x = -len / 2 + 2; x < len / 2; x += 9) g.add(fl(4, 0.18, paint, x + 2, 0, 0.018))
  if (lanes === 4) {
    for (const z of [-0.2, 0.2]) g.add(fl(len, 0.15, paint, 0, z, 0.018))
    for (const z of [-w / 4, w / 4]) for (let x = -len / 2 + 2; x < len / 2; x += 9) g.add(fl(4, 0.15, paint, x + 2, z, 0.018))
    for (const z of [-w / 2 + 0.6, w / 2 - 0.6]) g.add(fl(len, 0.15, paint, 0, z, 0.018))
  }
  return g
}

/** a car park w along x by d: rows of bays back to back with aisles, white lines, cars in about `full` of the bays */
export function carPark(P: Parts, w: number, d: number, full: number, rnd: () => number, surface = '#6b6b69'): THREE.Group {
  const g = new THREE.Group()
  g.add(fl(w, d, P.mat(surface), 0, 0, 0.01))
  const paint = P.mat('#eeeae0')
  const BAY = 2.6, DEEP = 5, AISLE = 6.5
  // pairs of rows (back to back) with an aisle between each pair
  const pair = DEEP * 2 + AISLE
  const pairs = Math.max(1, Math.floor((d - AISLE) / pair))
  const n = Math.floor((w - 2) / BAY)
  for (let p = 0; p < pairs; p++) {
    const zc = -d / 2 + AISLE + DEEP + p * pair
    for (const side of [-1, 1]) {
      const z = zc + side * DEEP / 2
      for (let i = 0; i <= n; i++) g.add(fl(0.12, DEEP, paint, -n * BAY / 2 + i * BAY, z, 0.016))
      for (let i = 0; i < n; i++) {
        if (rnd() > full) continue
        const c = car(P, rnd)
        c.position.set(-n * BAY / 2 + BAY / 2 + i * BAY, 0, z); c.rotation.y = Math.PI / 2 + (rnd() - 0.5) * 0.08
        g.add(c)
      }
    }
    g.add(fl(n * BAY, 0.12, paint, 0, zc, 0.016))
  }
  return g
}

/** a training pitch, w along x by d: lines, little posts, cones and a scrum machine */
export function trainingPitch(P: Parts, w: number, d: number, rnd: () => number): THREE.Group {
  const g = new THREE.Group()
  g.add(fl(w + 6, d + 6, P.grass, 0, 0, 0.006))
  const paint = P.mat('#eeeae0')
  for (const z of [-d / 2, d / 2]) g.add(fl(w, 0.22, paint, 0, z, 0.014))
  for (const x of [-w / 2, -w / 4, 0, w / 4, w / 2]) g.add(fl(0.22, d, paint, x, 0, 0.014))
  const white = P.mat(WHITE)
  for (const sx of [-1, 1]) {
    for (const z of [-2.2, 2.2]) g.add(bx(0.14, 7, 0.14, white, sx * w / 2, 0, z))
    g.add(bx(0.12, 0.12, 4.4, white, sx * w / 2, 2.4, 0))
  }
  const cone = P.mat('#e07a2a')
  for (let i = 0; i < 10; i++) g.add(bx(0.3, 0.35, 0.3, cone, -w / 4 + (i % 5) * 3, 0, -6 + Math.floor(i / 5) * 8 + (rnd() - 0.5)))
  // the scrum machine: a sled with five pads
  const sled = new THREE.Group()
  sled.add(bx(4.2, 0.2, 2.2, P.mat(STEEL)), bx(4, 0.9, 0.5, P.mat('#1f2a36'), 0, 0.6, -0.8))
  sled.position.set(w / 4 + 4, 0, d / 4); sled.rotation.y = 0.4; g.add(sled)
  return g
}

/** people walking from a to b, n of them spread `spread` wide: feet positions into spots */
export function walkers(spots: number[], x1: number, z1: number, x2: number, z2: number, n: number, spread: number, rnd: () => number) {
  for (let i = 0; i < n; i++) {
    const t = rnd()
    spots.push(x1 + (x2 - x1) * t + (rnd() - 0.5) * spread, 0, z1 + (z2 - z1) * t + (rnd() - 0.5) * spread)
  }
}
/** a queue of people in front of (x, z), stretching out along (dx, dz) */
export function queue(spots: number[], x: number, z: number, dx: number, dz: number, n: number, rnd: () => number) {
  for (let i = 0; i < n; i++) spots.push(x + dx * (i * 0.8 + 0.6) + (rnd() - 0.5) * 0.35, 0, z + dz * (i * 0.8 + 0.6) + (rnd() - 0.5) * 0.35)
}
/** a loose gathering round (x, z), r across */
export function gathering(spots: number[], x: number, z: number, rx: number, rz: number, n: number, rnd: () => number) {
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd())
    spots.push(x + Math.cos(a) * rx * r, 0, z + Math.sin(a) * rz * r)
  }
}
