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
import { bx, fl, snowCap, glassPane, STEEL, DARK, WHITE, OFFWHITE, type Parts } from './props'
import { kitOf, cupola, clockFace, flatRoof, type EstateStyle } from './style'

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

/** a camera on its tripod, the lens to -z (no operator: no characters, owner 6 Dec) */
function camera(P: Parts, g: THREE.Group, x: number, y: number, z: number, crew: string) {
  const dark = P.mat('#22262b')
  for (const sx of [-0.25, 0.25]) g.add(bx(0.05, 1.1, 0.05, dark, x + sx, y, z))
  g.add(bx(0.4, 0.42, 0.9, P.mat('#d9d6cf'), x, y + 1.1, z), bx(0.28, 0.28, 0.6, dark, x, y + 1.17, z - 0.7))
  void crew
}

/** THE TV GANTRY on the front of a stand roof (6 Dec: it read as a dark box): a steel
 *  deck cantilevered out over the edge on a lattice truss you can see through, yellow
 *  safety rails, the cameras on their tripods with their operators looking down the
 *  halfway line, and behind them a white commentary cabin with its glass lit and a band
 *  in the club colour. w along x. */
export function tvGantry(P: Parts, w: number, seat: string): THREE.Group {
  const g = new THREE.Group()
  const steel = P.mat('#8d949b'), rail = P.mat('#e3c13a'), cab = P.mat('#f0eee8')
  // the deck, and the truss under its front edge: top and bottom chords, diagonals between
  g.add(bx(w, 0.18, 2.8, P.mat('#a7adb3'), 0, 0, -0.7))
  g.add(bx(w, 0.14, 0.14, steel, 0, -1.3, -2.0), bx(w, 0.14, 0.14, steel, 0, -0.1, -2.0))
  const n = Math.max(4, Math.round(w / 1.6))
  for (let i = 0; i <= n; i++) {
    const x = -w / 2 + (i / n) * w
    g.add(bx(0.1, 1.2, 0.1, steel, x, -1.3, -2.0))
    if (i < n) { const d = bx(0.08, Math.hypot(w / n, 1.2), 0.08, steel, x + w / n / 2, -1.3, -2.0); d.position.y = -0.7; d.rotation.z = (i % 2 ? 1 : -1) * Math.atan2(w / n, 1.2); g.add(d) }
  }
  // the hi-vis rail round the front of the deck
  g.add(bx(w, 0.08, 0.08, rail, 0, 1.05, -2.05), bx(w, 0.06, 0.06, rail, 0, 0.6, -2.05))
  for (let x = -w / 2; x <= w / 2 + 0.01; x += w / Math.round(w / 2)) g.add(bx(0.07, 1.05, 0.07, rail, x, 0.15, -2.05))
  for (const s of [-1, 1]) g.add(bx(0.07, 0.07, 2.6, rail, s * w / 2, 1.05, -0.8))
  // the commentary cabin: white, its glass to the pitch, the club's band along the top
  g.add(bx(w, 2.4, 1.7, cab, 0, 0.18, 1.3), bx(w + 0.3, 0.18, 2.1, P.mat('#d5d8db'), 0, 2.58, 1.25))
  g.add(glassPane(P, w - 0.6, 1.0, 0, 1.45, 0.44), bx(w + 0.02, 0.36, 0.05, P.mat(seat), 0, 2.15, 0.43))
  const cams = w >= 12 ? 4 : w >= 9 ? 3 : 2
  for (let i = 0; i < cams; i++) camera(P, g, (i - (cams - 1) / 2) * (w / cams), 0.18, -1.2, i % 2 ? '#2c3440' : '#5a4a3a')
  g.add(snowCap(P, w + 0.2, 1.9, 0, 2.76, 1.25, 0.16))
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

// (6 Dec: the old browns sat on the autumn ground's own orange-brown and vanished. These are
// the colours a lawn of fallen leaves really shows against bare earth: butter yellow and
// gold from the limes and birches, a few crimson and deep wine from the maples, and the
// odd dark one, so there is light against dark as well as colour against colour)
const LEAVES = ['#e8c13a', '#f0d35a', '#d9a521', '#c8b13c', '#b5262a', '#7a1f2a', '#e0b030', '#4a2a1c']
/** autumn: fallen leaves round the foot of a tree, r across, as flat flakes on the grass.
 *  Tagged userData.leaves; the ground keeps them hidden but in the autumn look. */
export function leafLitter(P: Parts, x: number, z: number, r: number, rnd: () => number, n = 14): THREE.Mesh[] {
  const out: THREE.Mesh[] = []
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2, d = rnd() * r
    const s = 0.45 + rnd() * 0.5
    const m = fl(s, s * (0.6 + rnd() * 0.5), P.mat(LEAVES[Math.floor(rnd() * LEAVES.length)]), x + Math.cos(a) * d, z + Math.sin(a) * d, 0.02 + rnd() * 0.01)
    m.rotation.y = rnd() * Math.PI; m.userData.leaves = true; m.castShadow = false
    out.push(m)
  }
  return out
}

// ---------------------------------------------------------------------------
// THE CLUB GROUNDS AT PHONE SIZE (owner, 6 Dec: "Build out the detail in the
// grounds" and "think premium game always"). From the camera seat a metre is
// two or three pixels at a village ground, so a small prop is a speck. What
// reads is scale, grouping and colour: a clubhouse big enough to be a place,
// its veranda open to the sky so the people on it show, a flag that is a flag,
// a scoreboard with numbers you can see, cars in a row, people in knots.

const TIMBERDECK = '#9c7650', BRICK = '#8e5644', CREAM = '#ebe2ce', SLATE = '#535b66'

/** where the clubhouse puts people and its door, in its own frame (front -z) */
export interface ClubhouseOut {
  group: THREE.Group
  /** feet on the veranda deck and the balcony (x, y, z triples, local) */
  people: number[]
  /** the door the players come out of, and a point on the lawn in front of the steps (local x, z) */
  door: [number, number]; steps: [number, number]
}

/** THE CLUBHOUSE (6 Dec, second detail pass): the club's front room, 30 m along. A
 *  long hall in cream boarding on a brick base under a slate roof, the bar's lit
 *  windows along the front, a two-storey wing at one end with the committee room's
 *  balcony, and a deep veranda deck along the pitch side with only a narrow striped
 *  awning at the wall, so the people stood on it are seen from the stand. Hanging
 *  baskets along the awning, picnic tables on the deck, the club's name on a board
 *  along the roof (sign: the board's material, or none). Built facing -z. */
export function clubhouse(P: Parts, seat: string, trim: string, lit: THREE.Material, sign: THREE.Material | null, rnd: () => number, style?: EstateStyle): ClubhouseOut {
  const g = new THREE.Group()
  // IN THE CLUB'S STYLE (style.ts): the same building, the same deck and door, in brick
  // with a clock on the ridge, in black boarding under dark tin, or in concrete under
  // flat roofs. Standard is the cream boarding on its brick base, as built
  const k = kitOf(style)
  const flatTop = !!k && !k.pitched
  const brick = P.mat(k ? k.base : BRICK), cream = P.mat(k ? k.wall : CREAM), white = P.mat(k ? k.trim : WHITE), deck = P.mat(TIMBERDECK)
  const slate = P.roofOf(k ? k.roof : SLATE), dark = P.mat(k?.id === 'brick' ? k.trim : k?.id === 'timber' ? k.trim : k ? k.frame : '#2b2f33')
  // the wing's ground floor: the brick base the standard and brick halls share; timber and concrete their own
  const wingLow = k?.id === 'brick' ? P.mat(k.wall) : brick
  // the bargeboards: white, oak on the black barn's gables in black, none under a flat roof
  const barge = P.mat(k?.id === 'timber' ? k.fascia : k ? k.trim : WHITE)
  const people: number[] = []
  // THE HALL: x -13 to 6, z -3 to 6
  g.add(bx(19.2, 1.1, 9.2, brick, -3.5, 0, 1.5), bx(19, 3.4, 9, cream, -3.5, 1.1, 1.5))
  if (flatTop) { const r = flatRoof(P, k, 19.2, 9.2, 4.5); r.position.set(-3.5, 0, 1.5); g.add(r) }
  else {
    g.add(PR_gable(19.8, 10.2, 3.4, slate, 4.5, -3.5, 1.5))
    g.add(bx(19.9, 0.22, 0.25, barge, -3.5, 4.3, -3.55), bx(19.9, 0.22, 0.25, barge, -3.5, 4.3, 6.55))   // the bargeboards
  }
  if (k?.id === 'brick') {
    // a stone string course along the hall, and the clock on its ridge, the time to the pitch
    g.add(bx(19.3, 0.18, 9.3, P.mat(k.lines), -3.5, 4.0, 1.5, false))
    g.add(cupola(P, k, 1.7, -7.2, 7.72, 1.5), clockFace(P, 0.56, -7.2, 9.0, 1.5 - 0.92))
  }
  if (k?.id === 'timber') {
    // black weatherboarding: the boards' edges along the hall's front and the wing's, behind the glass
    const edge = P.mat(k.lines)
    for (let y = 1.4; y < 4.45; y += 0.34) g.add(bx(19, 0.07, 0.012, edge, -3.5, y, -3.006, false))
    for (let y = 0.6; y < 7.15; y += 0.34) g.add(bx(7.2, 0.07, 0.012, edge, 9.5, y, y < 3.6 ? -5.006 : -4.906, false))
  }
  // THE WING: two storeys, x 6 to 13, its gable to the pitch
  g.add(bx(7.4, 3.6, 11.2, k?.id === 'timber' || k?.id === 'concrete' ? cream : wingLow, 9.5, 0, 0.6), bx(7.2, 3.6, 11, cream, 9.5, 3.6, 0.6))
  if (k && k.id !== 'brick') g.add(bx(7.6, 0.45, 11.4, brick, 9.5, 0, 0.6))
  if (flatTop) {
    const r = flatRoof(P, k, 7.4, 11.2, 7.2); r.position.set(9.5, 0, 0.6); g.add(r)
    // the club's crest on the wing's face, under the fascia
    g.add(bx(1.2, 1.2, 0.2, P.mat(seat), 9.5, 5.85, -5.08), bx(0.8, 0.8, 0.24, P.mat(trim), 9.5, 6.05, -5.1))
  } else {
    const wr = PR_gable(11.8, 8.2, 3.2, slate, 7.2, 0, 0); wr.rotation.y = Math.PI / 2; wr.position.set(9.5, 7.2, 0.6); g.add(wr)
    // the club's crest in the gable's apex
    g.add(bx(1.7, 1.7, 0.2, P.mat(seat), 9.5, 7.5, -4.95), bx(1.1, 1.1, 0.24, P.mat(trim), 9.5, 7.8, -4.98))
  }
  // the committee room: lit windows, a door out to the balcony, the balcony on brackets
  for (const x of [7.6, 11.4]) g.add(litPane(lit, 1.5, 1.7, x, 4.9, -4.92))
  g.add(litPane(lit, 1.2, 2.3, 9.5, 4.6, -4.92))
  g.add(bx(7.6, 0.25, 2.4, deck, 9.5, 3.55, -6.1))
  g.add(bx(7.6, 0.08, 0.08, white, 9.5, 4.75, -7.25), bx(0.08, 1.1, 2.4, white, 5.75, 3.8, -6.1), bx(0.08, 1.1, 2.4, white, 13.25, 3.8, -6.1))
  for (let x = 6; x <= 13.1; x += 1.4) g.add(bx(0.07, 0.95, 0.07, white, x, 3.8, -7.25))
  for (const x of [6.3, 12.7]) g.add(bx(0.25, 3.55, 0.25, white, x, 0, -7.1))
  for (let i = 0; i < 3 + Math.floor(rnd() * 2); i++) people.push(7 + i * 1.5 + rnd() * 0.4, 3.8, -6.6 + rnd() * 0.6)
  // the wing's ground floor: the changing rooms' door, where the players come out
  g.add(bx(1.4, 2.4, 0.12, P.mat('#3d4a40'), 9.5, 0, -5.0))
  for (const x of [7.4, 11.6]) g.add(bx(1.2, 0.9, 0.1, P.mat('#cfd6da'), x, 2.0, -5.0))   // frosted
  // THE BAR: a long run of lit windows along the hall's front, mullioned, and the glazed doors
  g.add(litPane(lit, 9.4, 1.9, -7.6, 2.4, -3.02))
  for (let x = -12.3; x <= -2.8; x += 1.57) g.add(bx(0.12, 2.0, 0.12, dark, x, 1.38, -3.06))
  g.add(bx(9.6, 0.14, 0.18, white, -7.6, 1.3, -3.1), bx(9.6, 0.14, 0.18, white, -7.6, 3.36, -3.1))
  g.add(litPane(lit, 2.4, 2.4, 0.4, 2.1, -3.02), bx(0.12, 2.6, 0.14, dark, 0.4, 0.9, -3.06), bx(2.8, 0.16, 0.18, white, 0.4, 3.35, -3.1))
  g.add(litPane(lit, 1.6, 1.4, 4.0, 2.4, -3.02))
  // THE VERANDA: a deep deck on the pitch side, open to the sky
  g.add(bx(19, 0.7, 5.0, deck, -3.5, 0, -5.5))
  g.add(bx(19, 0.09, 0.1, white, -3.5, 1.65, -8.0), bx(19, 0.07, 0.07, white, -3.5, 1.15, -8.0))
  for (let x = -13; x <= 6.01; x += 1.9) if (Math.abs(x + 1.6) > 1.2) g.add(bx(0.12, 1.0, 0.12, white, x, 0.7, -8.0))
  g.add(bx(0.1, 1.0, 5, white, -13, 0.7, -5.5))
  // the steps down to the lawn
  g.add(bx(2.6, 0.45, 0.8, deck, -1.6, 0, -8.4), bx(2.6, 0.22, 0.6, deck, -1.6, 0, -9.0))
  // the awning at the wall: club stripes, a scalloped edge in white
  // (narrow and high, so the bar's windows show under it from the stand)
  for (let i = 0; i < 16; i++) {
    const a = bx(1.19, 0.07, 1.4, P.mat(i % 2 ? WHITE : seat), -12.4 + i * 1.19, 3.95, -3.65, false); a.rotation.x = -0.32; g.add(a)
  }
  // hanging baskets from the awning's edge, and tubs by the steps
  const blooms = ['#d9437a', '#f2c94c', '#e86a3a', '#f4f1ea', '#b04ad0']
  for (let x = -11.8; x <= 5; x += 3.4) {
    g.add(bx(0.04, 0.6, 0.04, dark, x, 3.3, -4.3), bx(0.75, 0.5, 0.75, P.mat('#4b6b2f'), x, 2.85, -4.3))
    for (let k = 0; k < 3; k++) g.add(bx(0.32, 0.28, 0.32, P.mat(blooms[(((Math.floor(x * 7) + k) % blooms.length) + blooms.length) % blooms.length]), x - 0.25 + k * 0.25, 3.2, -4.3 + (k - 1) * 0.2, false))
  }
  for (const x of [-3.4, 0.2]) g.add(bx(0.8, 0.6, 0.8, P.mat('#7d5a42'), x, 0, -9.4), bx(0.9, 0.35, 0.9, P.mat('#d9437a'), x, 0.6, -9.4, false))
  // picnic tables on the deck and people stood about on it, at the rail
  for (const x of [-11, -6.5]) { const t = PR_picnic(P); t.position.set(x, 0.7, -5.4); g.add(t) }
  for (let i = 0; i < 16; i++) {
    const x = -12.4 + rnd() * 17.6
    if (Math.abs(x + 1.6) < 1.5) continue
    people.push(x, 0.7, -7.4 + rnd() * 1.3)
  }
  for (let i = 0; i < 4; i++) people.push(-11.8 + rnd() * 7, 0.7, -4.2 + rnd() * 0.5)
  // the chimney and the flue (a steel flue through a flat roof)
  if (flatTop) g.add(bx(0.4, 1.8, 0.4, P.mat(STEEL), -10.5, 5.3, 3.2))
  else g.add(bx(1.2, 3.6, 1.2, k?.id === 'brick' ? P.mat(k.wall) : brick, -10.5, 5.6, 3.2), bx(0.5, 0.5, 0.5, P.mat('#6b4436'), -10.5, 9.2, 3.2))
  // the club's name along the front of the roof, on a board in the club's colour
  if (sign && flatTop) {
    // on a flat roof, the board stands on the fascia, leant back to the stand
    const b = new THREE.Mesh(new THREE.PlaneGeometry(14, 2.4), sign)
    b.rotation.order = 'YXZ'; b.rotation.set(-0.32, Math.PI, 0)
    b.position.set(-4.5, 5.35 + 1.2, -3.05 + 0.38)
    b.userData.keep = true; b.receiveShadow = true
    g.add(b)
    for (const x of [-10, 1]) g.add(bx(0.16, 2.2, 0.16, P.mat(STEEL), x, 5.3, -2.3, false))
  } else if (sign) {
    const b = new THREE.Mesh(new THREE.PlaneGeometry(14, 2.4), sign)
    // laid on the front roof slope (rise 3.4 over 5.1), reading up the slope from the pitch
    const a = Math.atan2(5.1, 3.4), k = 0.44
    b.rotation.order = 'YXZ'; b.rotation.set(-a, Math.PI, 0)
    b.position.set(-4.5, 4.5 + 3.4 * k + Math.sin(a) * 0.07, -3.6 + 5.1 * k - Math.cos(a) * 0.07)
    b.userData.keep = true; b.receiveShadow = true
    g.add(b)
  }
  // snow on the deck rail and the balcony
  g.add(snowCap(P, 19, 4.8, -3.5, 0.72, -5.5, 0.12), snowCap(P, 7.4, 2.2, 9.5, 3.82, -6.1, 0.1))
  return { group: g, people, door: [9.5, -5.6], steps: [-1.6, -9.8] }
}

/** a lit window, the clubhouse's own warm glass (the light turns it up at dusk) */
function litPane(lit: THREE.Material, w: number, h: number, x: number, y: number, z: number): THREE.Mesh {
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lit)
  p.position.set(x, y, z); p.rotation.y = Math.PI; p.userData.window = true
  return p
}
/** a gable roof w along x by d with its overhang, base at y */
function PR_gable(w: number, d: number, rise: number, m: THREE.Material, y: number, x = 0, z = 0): THREE.Mesh {
  const s = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, rise)])
  const geo = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }).translate(0, 0, -w / 2).rotateY(Math.PI / 2)
  const o = new THREE.Mesh(geo, m)
  o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true
  return o
}
function PR_picnic(P: Parts): THREE.Group {
  const g = new THREE.Group(), wood = P.mat('#8a6a4a')
  g.add(bx(1.8, 0.07, 0.8, wood, 0, 0.72, 0))
  for (const z of [-0.65, 0.65]) g.add(bx(1.8, 0.06, 0.28, wood, 0, 0.42, z))
  for (const x of [-0.7, 0.7]) g.add(bx(0.08, 0.72, 1.4, wood, x, 0, 0))
  return g
}

/** THE CLUB FLAG on its own tall pole: a white mast with a gold finial and a flag big
 *  enough to read, in the club's colours (a band of the second colour through it).
 *  The flag waves (userData.flag); its hoist is at the pole. */
export function clubFlag(P: Parts, seat: string, trim: string, h = 12, w = 4.2): THREE.Group {
  const g = new THREE.Group()
  g.add(bx(0.9, 0.4, 0.9, P.mat('#a39b8e')), cyl(P.mat(WHITE), 0.1, h, 0, 0.4, 0, CYL8T))
  g.add(bx(0.32, 0.32, 0.32, P.mat('#c9a24a'), 0, h + 0.4, 0))
  const fh = w * 0.6
  const geo = new THREE.PlaneGeometry(w, fh, 1, 3).translate(w / 2, 0, 0)
  const cols: number[] = [], a = new THREE.Color(seat), b = new THREE.Color(trim)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) / fh + 0.5
    const c = y > 0.36 && y < 0.64 ? b : a
    cols.push(c.r, c.g, c.b)
  }
  // the band is a stripe: give the middle strip's vertices the second colour (flat per face)
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3))
  const flag = new THREE.Mesh(geo.toNonIndexed(), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, flatShading: true }))
  // flat stripes: colour each triangle from its own middle height
  {
    const p2 = flag.geometry.attributes.position, c2 = new Float32Array(p2.count * 3)
    for (let t = 0; t < p2.count; t += 3) {
      const y = (p2.getY(t) + p2.getY(t + 1) + p2.getY(t + 2)) / 3 / fh + 0.5
      const c = y > 0.34 && y < 0.66 ? b : a
      for (let k = 0; k < 3; k++) c2.set([c.r, c.g, c.b], (t + k) * 3)
    }
    flag.geometry.setAttribute('color', new THREE.BufferAttribute(c2, 3))
  }
  flag.position.set(0.1, h + 0.1 - fh / 2, 0); flag.castShadow = true; flag.userData.flag = true
  g.add(flag)
  return g
}

/** A FIVE-BAR GATE, shut, between two heavy posts: five rails, the diagonal brace, the
 *  heel and the latch stiles. Along x, w wide. */
export function fiveBarGate(P: Parts, w = 3.8): THREE.Group {
  const g = new THREE.Group()
  const wood = P.mat('#c9bea6'), post = P.mat('#7a6a52')
  for (const x of [-w / 2 - 0.15, w / 2 + 0.15]) g.add(bx(0.3, 1.7, 0.3, post, x, 0, 0))
  for (let i = 0; i < 5; i++) g.add(bx(w, 0.11, 0.08, wood, 0, 0.25 + i * 0.27, 0))
  g.add(bx(0.13, 1.35, 0.09, wood, -w / 2 + 0.07, 0.18, 0), bx(0.13, 1.35, 0.09, wood, w / 2 - 0.07, 0.18, 0), bx(0.13, 1.35, 0.09, wood, -w / 2 + 1.1, 0.18, 0))
  const d = bx(0.11, Math.hypot(w - 1.2, 1.1), 0.08, wood, 0, 0, 0)
  d.position.set(0.55, 0.85, 0.02); d.rotation.z = Math.atan2(w - 1.2, 1.1); g.add(d)
  g.add(snowCap(P, w, 0.12, 0, 1.36, 0, 0.08))
  return g
}

/** A COVERED STANDING SHED (level 2): the corrugated tin roof over a few concrete steps
 *  behind the posts, open at the front, a club-coloured fascia board along its edge.
 *  The roof's sheets show as ribs of two greys. Built facing -z, len along x; returns
 *  the feet of the people stood on its steps (x, y, z, local) for the ground's crowd. */
export function standingShed(P: Parts, len: number, seat: string, trim: string, fill: number, rnd: () => number, wall?: [string, string]): { group: THREE.Group; people: number[] } {
  const g = new THREE.Group(), people: number[] = []
  const conc = P.mat('#a39b8e'), concD = P.mat('#8f897c'), steel = P.mat('#3e4650')
  const steps = 3, tread = 1.0, rise = 0.32, D = steps * tread + 1.6
  for (let i = 0; i < steps; i++) g.add(bx(len, rise * (i + 1), tread, i % 2 ? conc : concD, 0, 0, -D / 2 + 1.2 + i * tread + tread / 2))
  // the back wall in profiled sheet: ribs in two greens, the club's colour along the top
  // (in the club's style, wall: the style's own back wall and its ribs)
  const wallA = P.mat(wall?.[0] ?? '#3f5a46'), wallB = P.mat(wall?.[1] ?? '#4a6852')
  for (let x = -len / 2; x < len / 2 - 0.01; x += 1.2) g.add(bx(1.2, 3.4, 0.14, Math.round(x / 1.2) % 2 ? wallA : wallB, x + 0.6, 0, D / 2))
  for (const s of [-1, 1]) g.add(bx(0.14, 3.4, D, wallA, s * len / 2, 0, 0))
  // the roof: corrugated sheets, two tones of galvanised grey, falling to the back
  const tinA = P.roofOf('#9aa3a8'), tinB = P.roofOf('#7d868c')
  const roof = new THREE.Group()
  for (let x = -len / 2; x < len / 2 - 0.01; x += 0.9) roof.add(bx(0.9, 0.12, D + 0.9, Math.round(x / 0.9) % 2 ? tinA : tinB, x + 0.45, 0, 0))
  roof.position.set(0, 3.95, -0.2); roof.rotation.x = -0.13
  g.add(roof)
  // the fascia along the front edge in the club colour, a trim line under it, the columns
  g.add(bx(len + 0.3, 0.55, 0.12, P.mat(seat), 0, 3.6, -D / 2 - 0.62), bx(len + 0.3, 0.12, 0.13, P.mat(trim), 0, 3.48, -D / 2 - 0.62))
  for (let x = -len / 2; x <= len / 2 + 0.01; x += len / Math.max(2, Math.round(len / 7))) g.add(bx(0.22, 3.6, 0.22, steel, x, 0, -D / 2 - 0.5))
  // crush barriers along the steps
  g.add(bx(len - 1, 0.08, 0.08, steel, 0, 1.05 + rise, -D / 2 + 1.2 + tread), bx(len - 1, 0.08, 0.08, steel, 0, 1.05 + rise * 3, -D / 2 + 1.2 + tread * 2.5))
  g.add(snowCap(P, len, D + 0.6, 0, 4.25, -0.2, 0.18))
  // the people stood on the steps, thicker at the front
  for (let r = 0; r < steps + 1; r++) for (let x = -len / 2 + 0.6; x < len / 2 - 0.4; x += 0.75) {
    if (rnd() > fill * (r === 0 ? 0.95 : 0.85 - r * 0.12)) continue
    const z = r === 0 ? -D / 2 + 0.5 : -D / 2 + 1.2 + (r - 1) * tread + tread * 0.55
    people.push(x + (rnd() - 0.5) * 0.3, r === 0 ? 0 : rise * r, z + (rnd() - 0.5) * 0.2)
  }
  return { group: g, people }
}

/** an umbrella over someone's head on a wet day: an eight-panel canopy on a short
 *  shaft, at y. Tagged userData.umbrella: the ground shows them only in the rain. */
const UMB = new THREE.CylinderGeometry(0.06, 0.66, 0.3, 8, 1).translate(0, 0.15, 0)
export function umbrella(P: Parts, colour: string, x: number, y: number, z: number, tilt: number): THREE.Mesh[] {
  const c = new THREE.Mesh(UMB, P.mat(colour))
  c.position.set(x, y, z); c.rotation.set(tilt * 0.6, 0, tilt)
  const s = bx(0.04, 0.42, 0.04, P.mat('#2b2f33'), x, y - 0.38, z, false)
  for (const o of [c, s]) { o.userData.umbrella = true; o.castShadow = false }
  return [c, s]
}

/** THE PRESS BOX on the main stand's roof beside the TV gantry: a long white cabin,
 *  its front all glass (lit, the writers at their laptops behind it), a band in the
 *  club's colour along the top and a stair up the back. Built facing -z, w along x. */
export function pressBox(P: Parts, w: number, seat: string): THREE.Group {
  const g = new THREE.Group()
  const white = P.mat('#ecebe6'), frame = P.mat('#6d737a')
  g.add(bx(w + 0.4, 0.25, 3.6, P.mat('#8f939a'), 0, 0, 0.6))
  g.add(bx(w, 2.6, 3.0, white, 0, 0.25, 0.9))
  g.add(glassPane(P, w - 0.6, 1.5, 0, 1.6, -0.62))
  for (let x = -w / 2 + 0.3; x <= w / 2 - 0.29; x += 1.8) g.add(bx(0.1, 1.6, 0.1, frame, x, 0.85, -0.66))
  g.add(bx(w + 0.06, 0.45, 0.08, P.mat(seat), 0, 2.4, -0.62))
  g.add(bx(w + 0.5, 0.2, 3.5, P.mat('#c9cdd1'), 0, 2.85, 0.85))
  // the writers' heads and screens, in the glass
  for (let x = -w / 2 + 0.9; x < w / 2 - 0.5; x += 1.25) g.add(bx(0.36, 0.34, 0.3, P.mat(x % 2.5 > 1.2 ? '#3a3330' : '#6b4b3a'), x, 1.15, -0.2, false))
  g.add(snowCap(P, w + 0.3, 3.3, 0, 3.05, 0.85, 0.16))
  return g
}

/** a row of cars parked nose in, along x from x0 to x1, each turned to face -z (the rail);
 *  a gap where `skip` says. Returns the cars' spots, for people stood by an open boot */
export function carRow(P: Parts, x0: number, x1: number, z: number, step: number, rnd: () => number, skip: (x: number) => boolean = () => false): { group: THREE.Group; boots: [number, number][] } {
  const g = new THREE.Group(), boots: [number, number][] = []
  for (let x = x0; x <= x1; x += step) {
    if (skip(x)) continue
    if (rnd() < 0.08) continue
    const c = carBody(P, rnd)
    c.position.set(x + (rnd() - 0.5) * 0.35, 0, z + (rnd() - 0.5) * 0.6)
    c.rotation.y = Math.PI / 2 + (rnd() - 0.5) * 0.08
    g.add(c)
    if (rnd() < 0.3) boots.push([c.position.x, z + 2.6])
  }
  return { group: g, boots }
}
const CAR_PAINTS = ['#b8c4cc', '#2f3b47', '#8c2f2f', '#e6e2d8', '#3e5c46', '#5a6470', '#c9a24a', '#1f2a36', '#f4f1ea', '#6d2a2a', '#2f5a8c']
/** a car along x, bonnet to -x: body, a glasshouse set back, lights; snow and frost like props.car */
function carBody(P: Parts, rnd: () => number): THREE.Group {
  const g = new THREE.Group()
  const paint = P.mat(CAR_PAINTS[Math.floor(rnd() * CAR_PAINTS.length)])
  const estate = rnd() < 0.4
  g.add(bx(4.3, 0.75, 1.82, paint, 0, 0.28, 0), bx(4.32, 0.22, 1.84, P.mat('#2b2f33'), 0, 0.12, 0))
  g.add(bx(estate ? 2.9 : 2.2, 0.62, 1.62, paint, estate ? 0.45 : 0.15, 1.03, 0))
  g.add(bx(0.05, 0.5, 1.5, P.mat('#3a4652'), estate ? -1.02 : -0.97, 1.08, 0, false))
  g.add(bx(estate ? 2.92 : 2.22, 0.36, 1.64, P.mat('#3a4652'), estate ? 0.45 : 0.15, 1.12, 0, false))
  g.add(snowCap(P, estate ? 2.8 : 2.1, 1.5, estate ? 0.45 : 0.15, 1.67, 0, 0.14))
  const fr = bx(estate ? 2.85 : 2.15, 0.03, 1.55, P.mat('#dfe7ee'), estate ? 0.45 : 0.15, 1.64, 0, false); fr.userData.frost = true; g.add(fr)
  return g
}
