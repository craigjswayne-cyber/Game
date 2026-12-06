/**
 * SET DRESSING (owner, 5 Dec 2026: "Build out the detail in the grounds ...
 * avoid the obvious routes ... think premium game always").
 *
 * The pieces a rugby broadcast shows without anyone noticing them, the ones
 * that make a ground read as a real place on a real matchday: the fourteen
 * flags along the touchlines, floodlight pylons built the way each size of
 * club builds them (a galvanised pole at a village club, a head frame with a
 * caged ladder and a service platform at a stadium), the TV gantry on the
 * front of the main stand roof, a scaffold camera tower, the groundsman's
 * line marker, dogs on leads at the rail, police vans in their Battenburg
 * squares, mounted police, programme sellers, and the litter of leaves under
 * the trees in autumn.
 *
 * Every builder uses the ground's shared materials (props.ts Parts), so the
 * bake folds it into the draws the ground already has. Each is built facing
 * -z and centred on the origin, as the props are; the caller places it.
 */
import * as THREE from 'three'
import { bx, fl, snowCap, STEEL, DARK, WHITE, OFFWHITE, type Parts } from './props'

const CYL6 = new THREE.CylinderGeometry(0.5, 0.5, 1, 6).translate(0, 0.5, 0)
const CYL8T = new THREE.CylinderGeometry(0.31, 0.5, 1, 8).translate(0, 0.5, 0)   // tapered, for masts

function cyl(m: THREE.Material, r: number, h: number, x = 0, y = 0, z = 0, geo = CYL6): THREE.Mesh {
  const o = new THREE.Mesh(geo, m)
  o.scale.set(r * 2, h, r * 2); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true
  return o
}

// ---------------------------------------------------------------------------
// THE PITCH ITSELF

/** THE FOURTEEN FLAGS (Law 1): a flag post at each end of the try lines and the
 *  dead-ball lines, and one in line with each 22 and halfway, just outside the
 *  touchline. Posts at least 1.2 m high, padded at the foot. At a village club
 *  white posts and plain red flags; at a ground with its own colours, the
 *  club's. `skip` leaves out the posts at those x on the far side (the tunnel). */
export function touchFlags(P: Parts, halfL: number, halfW: number, inGoal: number, flag: string, skip: number[] = []): THREE.Group {
  const g = new THREE.Group()
  const post = P.mat(WHITE), cloth = P.mat(flag), foot = P.mat('#2b3138')
  const xs = [-halfL - inGoal, -halfL, -halfL + 22, 0, halfL - 22, halfL, halfL + inGoal]
  for (const sz of [-1, 1]) for (const x of xs) {
    if (sz > 0 && skip.some(s => Math.abs(s - x) < 6)) continue
    const z = sz * (halfW + 1.1)
    // a little taller than the law's minimum, so it reads from the stand
    g.add(bx(0.09, 1.55, 0.09, post, x, 0, z), bx(0.26, 0.32, 0.26, foot, x, 0, z))
    // the flag hangs off the post on the side away from the pitch, kinked so it reads as cloth
    const f = bx(0.04, 0.42, 0.55, cloth, x, 1.08, z + sz * 0.3); f.rotation.y = 0.25 * sz
    g.add(f)
  }
  return g
}

// ---------------------------------------------------------------------------
// FLOODLIGHTS, AS EACH SIZE OF CLUB BUILDS THEM

/** a floodlight pylon h tall. Its front (the lamps) faces +z: the ground turns it
 *  to the pitch with lookAt. `level` sets how it is built:
 *   1 a galvanised pole with two lamps on a cross-arm, for training nights
 *   2 a taller pole, a head of six lamps, a hinged base
 *   3+ a tapered mast, a caged ladder up the back, a service platform under a
 *      head frame of lamps tilted down at the pitch (more rows the bigger it is)
 *  An unseen marker at the head's middle carries userData.lamp (where the light puts the beam). */
export function floodMast(P: Parts, h: number, level: number, lit: THREE.Material): THREE.Group {
  const g = new THREE.Group()
  const galv = P.mat('#9aa0a5'), steel = P.mat(STEEL), housing = P.mat('#3b4046')
  const rows = level <= 1 ? 1 : level === 2 ? 2 : level === 3 ? 3 : 4
  const cols = level <= 1 ? 2 : level === 2 ? 3 : level === 3 ? 4 : 5
  const lw = level <= 2 ? 0.75 : 0.95             // one lamp's housing, across
  const r = level <= 2 ? 0.13 + h * 0.004 : 0.2 + h * 0.008
  // the mast, and its base: a concrete plinth, a bolted plate, a cabinet for the gear
  g.add(bx(r * 4.4, 0.5, r * 4.4, P.mat('#a39b8e')))
  g.add(cyl(level <= 2 ? galv : P.mat('#8a8f95'), r, h - 0.5, 0, 0.5, 0, level <= 2 ? CYL6 : CYL8T))
  g.add(bx(0.7, 1.2, 0.45, P.mat('#56606a'), 0, 0.5, -r - 0.35))
  // the head: a frame of lamp housings tilted down at the pitch
  const head = new THREE.Group()
  head.position.set(0, h, r + 0.2); head.rotation.x = level <= 1 ? 0.5 : 0.38
  const W = cols * lw + 0.3, H = rows * lw + 0.3
  head.add(bx(W, 0.12, 0.18, steel, 0, -H / 2, -0.05), bx(W, 0.12, 0.18, steel, 0, H / 2 - 0.12, -0.05))
  for (const sx of [-1, 1]) head.add(bx(0.12, H, 0.18, steel, sx * (W / 2 - 0.06), -H / 2, -0.05))
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    const x = (j - (cols - 1) / 2) * lw, y = (i - (rows - 1) / 2) * lw - 0.05
    head.add(bx(lw - 0.12, lw - 0.12, 0.42, housing, x, y - (lw - 0.12) / 2, 0.15))
    const face = new THREE.Mesh(new THREE.PlaneGeometry(lw - 0.24, lw - 0.24), lit)
    face.position.set(x, y, 0.37)
    head.add(face)
  }
  // the beam's marker: where the light puts this pylon's share of the floodlighting. Never
  // drawn itself (the faces are, folded together), so a pylon costs no draw of its own
  const marker = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.1), lit)
  marker.position.set(0, 0, 0.4); marker.userData.lamp = true; marker.visible = false
  head.add(marker)
  g.add(head)
  if (level <= 1) {
    // the cross-arm the two lamps hang from
    g.add(bx(W + 0.4, 0.1, 0.1, galv, 0, h - 0.2, r + 0.05))
    return g
  }
  if (level === 2) {
    // a raise-and-lower column: the hinge and the winch box at the foot
    g.add(bx(r * 3, 0.5, r * 3, steel, 0, 2.2, 0), bx(0.4, 0.5, 0.3, P.mat('#c9a24a'), r + 0.3, 1.0, 0))
    return g
  }
  // the service platform under the head, railed, and the ladder up the back in its cage
  const py = h - H / 2 - 1.3
  g.add(bx(W + 0.6, 0.14, 2.0, P.mat('#6d737a'), 0, py, 0.35))
  g.add(bx(W + 0.6, 0.08, 0.06, steel, 0, py + 1.0, 1.32), bx(0.06, 1.0, 0.06, steel, -W / 2 - 0.27, py, 1.32), bx(0.06, 1.0, 0.06, steel, W / 2 + 0.27, py, 1.32))
  const back = -r - 0.32
  for (const sx of [-0.22, 0.22]) g.add(bx(0.05, py - 2.4, 0.05, steel, sx, 2.4, back))
  for (let y = 4.5; y < py - 0.5; y += 2.2) {
    g.add(bx(0.6, 0.05, 0.05, steel, 0, y, back - 0.38))
    for (const sx of [-0.3, 0.3]) g.add(bx(0.05, 0.05, 0.4, steel, sx, y, back - 0.18))
  }
  return g
}

// ---------------------------------------------------------------------------
// THE BROADCAST

/** a camera on its tripod with its operator, the lens to -z */
function camera(P: Parts, g: THREE.Group, x: number, y: number, z: number, crew: string) {
  const dark = P.mat('#22262b')
  for (const sx of [-0.25, 0.25]) g.add(bx(0.05, 1.1, 0.05, dark, x + sx, y, z))
  g.add(bx(0.4, 0.42, 0.9, P.mat('#d9d6cf'), x, y + 1.1, z), bx(0.28, 0.28, 0.6, dark, x, y + 1.17, z - 0.7))
  g.add(bx(0.48, 1.65, 0.36, P.mat(crew), x + 0.15, y, z + 0.85), bx(0.3, 0.26, 0.3, P.mat('#c99a7a'), x + 0.15, y + 1.65, z + 0.85))
}

/** THE TV GANTRY on the front of a stand roof: a deck cantilevered out over the
 *  edge, a glazed commentary cabin behind with a band in the club colour, and
 *  the cameras on the deck looking down the halfway line. w along x. */
export function tvGantry(P: Parts, w: number, seat: string): THREE.Group {
  const g = new THREE.Group()
  const steel = P.mat(STEEL), cab = P.mat('#d8d4cc')
  g.add(bx(w, 0.22, 2.6, P.mat('#6d737a'), 0, 0, -0.6))
  g.add(bx(w, 2.3, 1.6, cab, 0, 0.22, 1.2), bx(w + 0.3, 0.18, 2.0, P.roofOf('#6d6f72'), 0, 2.52, 1.15))
  g.add(bx(w - 0.4, 0.75, 0.04, P.mat('#2a323a'), 0, 1.2, 0.38), bx(w + 0.02, 0.32, 0.04, P.mat(seat), 0, 2.1, 0.38))
  // the rail along the front of the deck, and the struts down to the roof
  g.add(bx(w, 0.06, 0.06, steel, 0, 1.1, -1.88))
  for (let x = -w / 2 + 0.1; x <= w / 2; x += w / 4) g.add(bx(0.06, 1.1, 0.06, steel, x, 0.2, -1.88))
  const n = w >= 9 ? 3 : 2
  for (let i = 0; i < n; i++) camera(P, g, (i - (n - 1) / 2) * (w / n), 0.22, -1.1, i % 2 ? '#2c3440' : '#5a4a3a')
  g.add(snowCap(P, w + 0.2, 1.9, 0, 2.7, 1.15, 0.16))
  return g
}

/** a scaffold camera tower: tube and fittings, a boarded platform with a toe board, a
 *  camera and its operator on top, a ladder up one side. Lens to -z. */
export function scaffoldTower(P: Parts, h: number): THREE.Group {
  const g = new THREE.Group()
  const tube = P.mat('#a8adb2'), board = P.mat('#b79a6a')
  const W = 2.6, D = 2.6
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(bx(0.07, h + 1.1, 0.07, tube, sx * W / 2, 0, sz * D / 2))
  for (let y = 0.15; y <= h + 0.01; y += h / 3) {
    for (const sz of [-1, 1]) g.add(bx(W, 0.06, 0.06, tube, 0, y, sz * D / 2))
    for (const sx of [-1, 1]) g.add(bx(0.06, 0.06, D, tube, sx * W / 2, y, 0))
  }
  // the bracing, one diagonal a face
  for (const sx of [-1, 1]) {
    const d = bx(0.05, Math.hypot(h, D), 0.05, tube, sx * W / 2, 0, 0); d.position.y = h / 2; d.rotation.x = Math.atan2(D, h); g.add(d)
  }
  g.add(bx(W + 0.2, 0.08, D + 0.2, board, 0, h, 0), bx(W + 0.2, 0.25, 0.04, board, 0, h + 0.08, -D / 2 - 0.08))
  g.add(bx(W + 0.2, 0.06, 0.06, tube, 0, h + 1.05, -D / 2), bx(0.06, 0.06, D, tube, -W / 2, h + 1.05, 0), bx(0.06, 0.06, D, tube, W / 2, h + 1.05, 0))
  camera(P, g, 0, h + 0.08, -0.3, '#2c3440')
  // the ladder up the back
  for (const sx of [-0.25, 0.25]) g.add(bx(0.05, h + 1, 0.05, P.mat(STEEL), sx, 0, D / 2 + 0.25))
  g.add(snowCap(P, W, D, 0, h + 0.1, 0, 0.1))
  return g
}

// ---------------------------------------------------------------------------
// THE CLUB'S OWN

/** the groundsman's line-marking trolley: a little white wheeled tank with a handle, along x */
export function lineMarker(P: Parts): THREE.Group {
  const g = new THREE.Group()
  g.add(bx(0.9, 0.45, 0.55, P.mat(WHITE), 0, 0.18, 0), bx(0.5, 0.3, 0.45, P.mat('#c9a24a'), -0.1, 0.63, 0))
  for (const sz of [-0.32, 0.32]) g.add(bx(0.32, 0.32, 0.08, P.mat(DARK), 0.25, 0, sz), bx(0.32, 0.32, 0.08, P.mat(DARK), -0.3, 0, sz))
  const h = bx(0.06, 0.06, 0.9, P.mat(STEEL), 0.85, 0.9, 0); h.rotation.z = 0.7; g.add(h)
  g.add(bx(0.06, 0.06, 0.5, P.mat(STEEL), 1.15, 1.2, 0))
  return g
}

/** a pile of tackle bags and a kit hamper outside the changing rooms */
export function kitPile(P: Parts, trim: string): THREE.Group {
  const g = new THREE.Group()
  const pad = P.mat('#2b3138'), pad2 = P.mat(trim)
  for (let i = 0; i < 3; i++) { const b = bx(0.55, 0.55, 1.4, i === 1 ? pad2 : pad, i * 0.6, 0, 0); b.rotation.z = Math.PI / 2; b.position.y = 0.28; g.add(b) }
  g.add(bx(0.9, 0.7, 0.6, P.mat('#7d6a52'), 2.1, 0, 0.1), bx(0.4, 0.4, 0.4, P.mat('#e07a2a'), 2.2, 0.7, 0.1))
  return g
}

const COATS = ['#5a3d2b', '#1f1b18', '#c8a46a', '#e8e4da', '#7d6a52']
/** a dog, along x, head at -x: a body, a head, ears, legs, a tail. A spaniel, a lab, a collie */
export function dog(P: Parts, rnd: () => number): THREE.Group {
  const g = new THREE.Group()
  const c = P.mat(COATS[Math.floor(rnd() * COATS.length)])
  const s = 0.8 + rnd() * 0.4
  g.add(bx(0.75 * s, 0.32 * s, 0.26 * s, c, 0, 0.32 * s, 0))
  g.add(bx(0.26 * s, 0.26 * s, 0.22 * s, c, -0.44 * s, 0.52 * s, 0), bx(0.16 * s, 0.12 * s, 0.14 * s, c, -0.62 * s, 0.54 * s, 0))
  for (const x of [-0.28, 0.28]) for (const z of [-0.09, 0.09]) g.add(bx(0.08 * s, 0.33 * s, 0.08 * s, c, x * s, 0, z * s))
  const t = bx(0.3 * s, 0.06 * s, 0.06 * s, c, 0.48 * s, 0.56 * s, 0); t.rotation.z = 0.6; g.add(t)
  return g
}

// ---------------------------------------------------------------------------
// MATCHDAY AT A BIG GROUND

/** a police van in its Battenburg squares: a high-roof van along x, the cab at -x,
 *  a light bar on the roof, the side in yellow and blue blocks */
export function policeVan(P: Parts): THREE.Group {
  const g = new THREE.Group()
  const white = P.mat(WHITE), yel = P.mat('#e8c53a'), blue = P.mat('#2f4f8c'), glass = P.mat('#3a4652')
  g.add(bx(5.6, 0.45, 2.0, P.mat(DARK), 0, 0.15, 0), bx(5.8, 2.1, 2.1, white, 0, 0.5, 0), bx(1.2, 1.2, 2.05, white, -3.3, 0.5, 0))
  g.add(bx(0.05, 0.75, 1.8, glass, -3.9, 1.0, 0), bx(1.0, 0.6, 2.12, glass, -2.8, 1.75, 0))
  for (let i = 0; i < 6; i++) for (const sz of [-1, 1]) g.add(bx(0.8, 0.5, 0.02, i % 2 ? yel : blue, -1.75 + i * 0.8, 0.85, sz * 1.06))
  for (let i = 0; i < 6; i++) for (const sz of [-1, 1]) g.add(bx(0.8, 0.5, 0.02, i % 2 ? blue : yel, -1.75 + i * 0.8, 1.35, sz * 1.06))
  g.add(bx(1.2, 0.16, 0.4, P.mat('#3c6bd6'), -2.2, 2.6, 0))
  g.add(snowCap(P, 5.6, 2.0, 0, 2.62, 0, 0.16))
  return g
}

/** a police horse, along x, head at -x: a dark bay with a rider (the rider's hi-vis is added as a person) */
export function policeHorse(P: Parts): THREE.Group {
  const g = new THREE.Group()
  const bay = P.mat('#4a3020'), dark = P.mat('#1c1512')
  g.add(bx(1.9, 0.75, 0.6, bay, 0, 1.0, 0))
  const neck = bx(0.45, 0.9, 0.42, bay, -0.95, 1.4, 0); neck.rotation.z = -0.6; g.add(neck)
  g.add(bx(0.62, 0.28, 0.3, bay, -1.42, 2.0, 0))
  for (const x of [-0.72, 0.72]) for (const z of [-0.2, 0.2]) g.add(bx(0.16, 1.0, 0.16, x < 0 ? bay : dark, x, 0, z))
  const tail = bx(0.12, 0.7, 0.12, dark, 1.0, 0.95, 0); tail.rotation.z = 0.35; g.add(tail)
  g.add(bx(0.7, 0.08, 0.66, P.mat('#e8e4da'), 0, 1.75, 0))   // the white saddle cloth
  return g
}

/** a programme seller's stand: a little kiosk in the club colour, the programmes on the counter */
export function programmeStand(P: Parts, seat: string): THREE.Group {
  const g = new THREE.Group()
  g.add(bx(1.6, 1.1, 0.8, P.mat(seat)), bx(1.7, 0.08, 0.9, P.mat(WHITE), 0, 1.1, 0))
  for (let i = 0; i < 3; i++) g.add(bx(0.3, 0.06, 0.42, P.mat(i % 2 ? OFFWHITE : '#c9a24a'), -0.5 + i * 0.5, 1.18, -0.1))
  g.add(bx(0.08, 1.2, 0.08, P.mat(STEEL), -0.7, 1.1, 0.3), bx(0.8, 0.5, 0.05, P.mat(seat), -0.3, 1.9, 0.3))
  return g
}

/** a food kiosk on a concourse: a box with a lit hatch and a menu board, under a canopy
 *  striped in the club's colours (the camera sees kiosks from above, so the canopy is the sign) */
export function kiosk(P: Parts, colour: string, stripe: string): THREE.Group {
  const g = new THREE.Group()
  g.add(bx(3.4, 2.6, 2.4, P.mat('#d8d2c6')), bx(3.42, 0.5, 2.42, P.mat(colour), 0, 2.1, 0))
  for (let i = 0; i < 4; i++) g.add(bx(0.95, 0.14, 3.2, P.mat(i % 2 ? stripe : colour), -1.43 + i * 0.95, 2.62, -0.3))
  g.add(bx(2.4, 0.9, 0.04, P.mat('#ffd58a'), 0, 1.1, -1.22), bx(2.6, 0.08, 0.4, P.mat(OFFWHITE), 0, 1.0, -1.4))
  g.add(snowCap(P, 3.7, 3.1, 0, 2.78, -0.3, 0.14))
  return g
}

// ---------------------------------------------------------------------------
// THE SEASON ON THE GROUND

const LEAVES = ['#9a4a26', '#7d4a22', '#a8602e', '#6e3f22', '#8f5a2a', '#a35a30']
/** autumn: fallen leaves round the foot of a tree, r across, as flat flakes on the grass.
 *  Tagged userData.leaves; the ground keeps them hidden but in the autumn look. */
export function leafLitter(P: Parts, x: number, z: number, r: number, rnd: () => number, n = 14): THREE.Mesh[] {
  const out: THREE.Mesh[] = []
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2, d = rnd() * r
    const s = 0.3 + rnd() * 0.4
    const m = fl(s, s * (0.6 + rnd() * 0.5), P.mat(LEAVES[Math.floor(rnd() * LEAVES.length)]), x + Math.cos(a) * d, z + Math.sin(a) * d, 0.02 + rnd() * 0.01)
    m.rotation.y = rnd() * Math.PI; m.userData.leaves = true; m.castShadow = false
    out.push(m)
  }
  return out
}
