/**
 * THE CLUB GROUND, BUILT IN CODE (2.0 technical test).
 *
 * Art direction: the Gemini working concept (5 Dec 2026). A real club ground
 * in simple low-poly shapes, flat-shaded, seen from high up at an angle:
 * clubhouse, terraces, a covered stand, floodlights, fences, telegraph poles
 * and trees, in warm light with long shadows.
 *
 * Everything here is generated from the club's own data (capacity, kit
 * colours, seed), so every club gets a ground that fits it without anyone
 * painting 171 pictures. World units are metres: x runs along the pitch
 * (0 at the home try line in the match feed, centred here), z across it, y up.
 */
import * as THREE from 'three'
import { K, profileOf, ringPath, straightPath, sweep, endCap, sweptCrowd, peopleAt, type PathPt, type TierSpec } from './tiers'
import { bake } from './bake'
import { makeBoardSet, makeScoreboard, type BoardFace, type BoardSet, type Scoreboard, type ScoreNow } from './boards'

export const FIELD_L = 100     // try line to try line
export const FIELD_W = 70
export const IN_GOAL = 8
export const RUN_OFF = 6       // grass between the dead-ball and touch lines and the fence

export interface GroundSpec {
  seed: number
  capacity: number
  seat: string          // home kit colour for seats and flags
  trim: string          // second kit colour
  /** how full the ground is, 0..1 (matchday crowd); 0 on a training day */
  fill?: number
  /** the state of the grass (pitchTexture) */
  pitch?: PitchState
  /** force the level of the ground (a final or a Test at a neutral venue is 6); otherwise from the capacity */
  level?: Level
  /** the names on the advertising boards (sponsors.ts sponsorsFor); none: the club's own colours */
  sponsors?: string[]
}

/** THE PITCH ON THE DAY (owner, 5 Dec: "pitches to be in different
 *  conditions"). From the game: the club's pitch facility (0 to 5), the real
 *  surface (conditions.ts), how far into the winter we are and the weather. */
export interface PitchState {
  quality: number                    // 0 a rough club field .. 5 a bowling green
  surface: 'grass' | 'hybrid' | 'artificial'
  wear: number                       // 0 fresh .. 1 worn bare in the high-traffic places
  mud: number                        // 0 dry .. 1 churned
}

/** HOW BIG THE GROUND IS (owner, 5 Dec: "we need to really work on the 6
 *  levels of stadiums. Stadium 1 should be a pitch with a border and a
 *  dugout, very local rugby with a clubhouse. Stadium 6 should be an elite
 *  international level stadium"). Six levels from the capacity, so a ground
 *  grows when the club extends it; the game's clubs run from about 1,500 to
 *  about 62,000. A final or a Test at a neutral venue can force level 6. */
export type Level = 1 | 2 | 3 | 4 | 5 | 6
/** kept for the callers that still say tier */
export type Tier = Level
export const tierOf = (capacity: number): Level =>
  capacity < 2500 ? 1 : capacity < 5000 ? 2 : capacity < 10000 ? 3 : capacity < 20000 ? 4 : capacity < 40000 ? 5 : 6
export const levelOf = (spec: Pick<GroundSpec, 'capacity' | 'level'>): Level => spec.level ?? tierOf(spec.capacity)
// the fixed camera sits off the +x end (bottom left on screen) and the -z touchline

export const TIER_WORD: Record<Level, string> = {
  1: 'Local club', 2: 'Small club', 3: 'Semi-pro ground', 4: 'Club stadium', 5: 'Large stadium', 6: 'International stadium',
}

function rngOf(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// plain colours are shared, so a ground has a few dozen materials, not hundreds
let MATS = new Map<string | number, THREE.MeshLambertMaterial>()
const mat = (color: string | number, extra?: Partial<THREE.MeshLambertMaterialParameters>) => {
  if (extra) return new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra })
  let m = MATS.get(color)
  if (!m) { m = new THREE.MeshLambertMaterial({ color, flatShading: true }); MATS.set(color, m) }
  return m
}
/** one lamp glass for the whole ground: the light turns every lamp on with the tagged few */
let LAMP = new THREE.MeshBasicMaterial({ color: '#fff6d8', side: THREE.DoubleSide })

// WHAT THE SEASON CHANGES (owner, 5 Dec: "different seasons ... snow? summer?
// winter?"): every leaf and every roof is drawn from these, so the light can
// turn the trees, hedges and roofs with the time of year without a rebuild.
let FOLIAGE: THREE.MeshLambertMaterial[] = [], ROOFS: THREE.MeshLambertMaterial[] = []
const leaf = (color: string) => { const m = mat(color); m.userData.base = color; FOLIAGE.push(m); return m }
const roofOf = (color: string) => { const m = mat(color); m.userData.base = color; ROOFS.push(m); return m }

function box(w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m)
  mesh.position.set(x, y + h / 2, z)
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

/** THE PITCH SURFACE: the grass as it is on the day, then every line in its
 *  real place. A good pitch is crisp, even, sharply striped; a poor one is
 *  patchy and faded; wear takes the grass off where the game is played
 *  (the middle, in front of the posts, the scrum spots on the 22s, the
 *  lineout channels); mud follows the wear; an artificial pitch never wears. */
function pitchTexture(st: PitchState): THREE.CanvasTexture {
  const PX = 16                                    // pixels a metre
  const L = FIELD_L + IN_GOAL * 2, W = FIELD_W
  const c = document.createElement('canvas')
  c.width = L * PX; c.height = W * PX
  const g = c.getContext('2d')!
  const rnd = rngOf(7 + Math.round(st.quality * 13))
  const q = Math.max(0, Math.min(5, st.quality)) / 5          // 0..1
  const art = st.surface === 'artificial'
  const wear = art ? 0 : st.wear, mud = art ? 0 : st.mud
  const X = (m: number) => (m + IN_GOAL) * PX       // field metre (0 = try line) to pixels
  const Y = (m: number) => m * PX

  // the grass and its mowing bands: a top pitch striped hard, a rough one barely
  // a well-kept pitch is a deep, watered green; a poorer one drier and yellower
  const base = art ? [78, 150, 64] : [Math.round(96 - q * 16), Math.round(146 + q * 6), Math.round(58 + q * 2)]
  const band = art ? 6 : 6 + q * 12
  for (let i = 0; i * 10 < L; i++) {
    const k = i % 2 ? -band / 2 : band / 2
    g.fillStyle = `rgb(${base[0] + k * 0.6},${base[1] + k},${base[2] + k * 0.4})`
    g.fillRect(i * 10 * PX, 0, 10 * PX + 1, W * PX)
  }
  // a poor pitch is uneven: broad patches of paler, yellower and darker grass
  const blotch = (x: number, y: number, r: number, col: string) => {
    const gr = g.createRadialGradient(x, y, 0, x, y, r)
    gr.addColorStop(0, col); gr.addColorStop(1, col.replace(/[\d.]+\)$/, '0)'))
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill()
  }
  if (!art) for (let i = 0; i < Math.round((1 - q) * 70); i++) {
    const r = (4 + rnd() * 10) * PX
    blotch(rnd() * c.width, rnd() * c.height, r, rnd() < 0.55 ? `rgba(190,180,90,${0.10 + (1 - q) * 0.12})` : `rgba(30,60,20,${0.08 + (1 - q) * 0.10})`)
  }
  // in-goals a touch darker
  g.fillStyle = 'rgba(20,40,10,0.12)'
  g.fillRect(0, 0, IN_GOAL * PX, W * PX); g.fillRect((L - IN_GOAL) * PX, 0, IN_GOAL * PX, W * PX)

  // WEAR, where the game is played. Each spot: field metres, size, how much it takes
  if (wear > 0.02) {
    const spots: [number, number, number, number][] = [
      [50, 35, 9, 1], [22, 35, 6, 0.7], [78, 35, 6, 0.7], [5, 35, 7, 0.9], [95, 35, 7, 0.9],
      [40, 30, 5, 0.6], [60, 40, 5, 0.6], [30, 22, 4, 0.4], [70, 48, 4, 0.4],
    ]
    for (let m = 8; m <= 92; m += 7) { spots.push([m, 8 + rnd() * 6, 2.4 + rnd() * 1.5, 0.55]); spots.push([m, W - 8 - rnd() * 6, 2.4 + rnd() * 1.5, 0.55]) }
    for (const [mx, my, r, k] of spots) {
      const a = wear * k
      if (a < 0.05) continue
      // the grass thins first (yellow), then goes (bare earth), and mud on top in the wet
      blotch(X(mx + (rnd() - 0.5) * 3), Y(my + (rnd() - 0.5) * 3), r * 1.6 * PX, `rgba(170,150,80,${Math.min(0.55, a * 0.6)})`)
      blotch(X(mx + (rnd() - 0.5) * 2), Y(my + (rnd() - 0.5) * 2), r * PX, `rgba(128,100,62,${Math.min(0.85, a * 0.95)})`)
      if (mud > 0.05) blotch(X(mx), Y(my), r * 1.2 * PX, `rgba(72,52,34,${Math.min(0.85, mud * k)})`)
    }
    // studs: short scuffs across the worn ground
    for (let i = 0; i < wear * 700; i++) {
      const mx = 50 + (rnd() - 0.5) * 100 * (0.3 + rnd() * 0.7), my = 35 + (rnd() - 0.5) * W * 0.8
      g.fillStyle = `rgba(110,86,52,${0.12 + wear * 0.2})`
      g.fillRect(X(mx), Y(my), (0.6 + rnd()) * PX, 0.18 * PX)
    }
  }
  // a wet pitch: a general darkening, standing water shining in the low spots
  if (mud > 0.05) {
    g.fillStyle = `rgba(40,50,25,${mud * 0.18})`; g.fillRect(0, 0, c.width, c.height)
    for (let i = 0; i < mud * 10; i++) blotch(rnd() * c.width, rnd() * c.height, (2 + rnd() * 4) * PX, `rgba(200,215,220,${0.10 * mud})`)
  }
  // grain: an artificial pitch has its fine rubber crumb, grass its texture
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = art ? (rnd() < 0.5 ? 'rgba(20,20,20,0.05)' : 'rgba(255,255,255,0.03)') : rnd() < 0.5 ? 'rgba(255,255,220,0.025)' : 'rgba(0,30,0,0.03)'
    g.fillRect(rnd() * c.width, rnd() * c.height, art ? 2 : 3, art ? 2 : 3)
  }

  // THE LINES: freshly painted on a good pitch, tired on a poor one, smeared in mud
  g.strokeStyle = `rgba(250,250,242,${Math.max(0.6, 0.98 - (1 - q) * 0.25 - mud * 0.2)})`
  g.lineWidth = 0.26 * PX
  const line = (x1: number, y1: number, x2: number, y2: number, dash?: number[]) => {
    g.setLineDash(dash ? dash.map(d => d * PX) : []); g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke()
  }
  // touch-in-goal and dead-ball box, touchlines
  g.strokeRect(g.lineWidth / 2, g.lineWidth / 2, c.width - g.lineWidth, c.height - g.lineWidth)
  // try lines, 22s, halfway: solid
  for (const m of [0, 22, 50, 78, 100]) line(X(m), 0, X(m), W * PX)
  // 10 m lines: dashed; 5 m from each try line: dashed
  for (const m of [40, 60]) line(X(m), 0, X(m), W * PX, [2.5, 2.5])
  for (const m of [5, 95]) line(X(m), 5 * PX, X(m), (W - 5) * PX, [2, 3])
  // 5 m and 15 m from touch: dashes along the length
  for (const yy of [5, 15, W - 15, W - 5]) {
    for (const m of [5, 22, 40, 50, 60, 78, 95]) line(X(m - 1.5), yy * PX, X(m + 1.5), yy * PX)
  }
  g.setLineDash([])
  // mud over the lines too, where the worst of it is
  if (mud > 0.3) for (const [mx, my] of [[50, 35], [5, 35], [95, 35]]) blotch(X(mx), Y(my), 4 * PX, `rgba(72,52,34,${(mud - 0.3) * 0.6})`)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

function posts(x: number): THREE.Group {
  const grp = new THREE.Group()
  // the sun sits behind the far stand, so the camera sees the shaded side of the posts;
  // they glow a little so they read white whatever the light (owner, 5 Dec)
  const white = mat('#f6f3ec', { emissive: '#e9e4d8', emissiveIntensity: 0.7 })
  const pad = mat('#3f8a50', { emissive: '#2f6e3e', emissiveIntensity: 0.45 })
  for (const z of [-2.8, 2.8]) {
    const up = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 13, 6), white)
    up.position.set(x, 6.5, z); up.castShadow = true; grp.add(up)
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 2, 6), pad)
    p.position.set(x, 1, z); p.castShadow = true; grp.add(p)
  }
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 5.6, 6), white)
  bar.rotation.x = Math.PI / 2; bar.position.set(x, 3, 0); bar.castShadow = true; grp.add(bar)
  return grp
}

function tree(rnd: () => number, x: number, z: number, scale = 1): THREE.Group {
  const grp = new THREE.Group()
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, 3, 5), mat('#5a3f2b'))
  trunk.position.y = 1.5; trunk.castShadow = true; grp.add(trunk)
  const greens = ['#3f5f2a', '#4b6b2f', '#35552a', '#566f34']
  const n = 2 + Math.floor(rnd() * 2)
  for (let i = 0; i < n; i++) {
    const r = 1.8 + rnd() * 1.4
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), leaf(greens[Math.floor(rnd() * greens.length)]))
    crown.position.set((rnd() - 0.5) * 1.6, 3.6 + i * 1.2 + rnd(), (rnd() - 0.5) * 1.6)
    crown.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3)
    crown.castShadow = true; crown.receiveShadow = true
    grp.add(crown)
  }
  grp.position.set(x, 0, z); grp.scale.setScalar(scale)
  return grp
}

/** THE CROWD: people as tiny blocks on each step, in club colours and coats,
 *  as one instanced mesh so a full stand costs one draw. fill is 0..1. */
function crowd(len: number, rows: number, stepH: number, stepD: number, fill: number, seat: string, rnd: () => number): THREE.InstancedMesh {
  const per = Math.floor(len / 0.75)
  const max = per * rows
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.42, 0.9, 0.36), new THREE.MeshLambertMaterial({ flatShading: true }), max)
  const coats = [seat, seat, '#2c3440', '#5a4a3a', '#7d8a94', '#e6e1d6', '#3d4f3a', '#8a3a2e']
  const m = new THREE.Matrix4(), c = new THREE.Color()
  let n = 0
  for (let r = 0; r < rows; r++) for (let i = 0; i < per; i++) {
    if (rnd() > fill) continue
    m.makeTranslation(-len / 2 + 0.4 + i * 0.75 + (rnd() - 0.5) * 0.2, stepH * (r + 1) + 0.45, r * stepD + 0.35)
    mesh.setMatrixAt(n, m); mesh.setColorAt(n, c.set(coats[Math.floor(rnd() * coats.length)])); n++
  }
  mesh.count = n
  mesh.castShadow = false; mesh.receiveShadow = true
  return mesh
}

/** a town block: a plain building with a flat roof, for the city round a big stadium */
function block(rnd: () => number): THREE.Group {
  const grp = new THREE.Group()
  const walls = ['#b9b2a6', '#9aa0a6', '#c9bfae', '#8d8478', '#a8a196']
  const w = 12 + rnd() * 14, d = 10 + rnd() * 10, h = 8 + rnd() * 18
  grp.add(box(w, h, d, mat(walls[Math.floor(rnd() * walls.length)]), 0, 0, 0))
  grp.add(box(w + 0.4, 0.5, d + 0.4, roofOf('#6d6f72'), 0, h, 0))
  // rows of windows on the two faces that show
  for (let y = 3; y < h - 1.5; y += 3.2) grp.add(pane(w - 2, 1.1, 0, y, -d / 2 - 0.02))
  return grp
}

/** stepped open terrace along one side, rows = how many steps */
function terrace(len: number, rows: number, colour: string, fill = 0, rnd: () => number = Math.random): THREE.Group {
  const grp = new THREE.Group()
  const conc = mat('#b8ab98'), crush = mat('#d9d2c4')
  for (let r = 0; r < rows; r++) {
    grp.add(box(len, 0.45 * (r + 1), 0.9, r % 2 ? conc : crush, 0, 0, r * 0.9))
  }
  // a back wall in the club colour, so the ground is theirs
  grp.add(box(len, 0.45 * rows + 1.2, 0.3, mat(colour), 0, 0, rows * 0.9 + 0.1))
  // crush barriers
  for (let i = -len / 2 + 3; i < len / 2; i += 6) grp.add(box(0.1, 1, 0.1, mat('#6f6a63'), i, 0.45 * 3, 2.7))
  if (fill > 0) grp.add(crowd(len, rows, 0.45, 0.9, fill, colour, rnd))
  return grp
}

/** covered seated stand: rows of seats in the club colour under a sloped roof.
 *  roof false: an open seated stand (the side nearer the camera); seats false:
 *  a covered terrace, people standing on bare steps. */
function coveredStand(len: number, rows: number, seat: string, trim: string, fill = 0, rnd: () => number = Math.random, lights = false,
  opts: { roof?: boolean; seats?: boolean } = {}): THREE.Group {
  const grp = new THREE.Group()
  const roofed = opts.roof !== false, seated = opts.seats !== false
  const seatM = mat(seat), stepM = mat(seated ? '#a39b8e' : '#b8ab98'), stepM2 = mat('#d9d2c4'), steel = mat('#4d5257')
  for (let r = 0; r < rows; r++) {
    grp.add(box(len, 0.5 * (r + 1), 0.9, seated || r % 2 ? stepM : stepM2, 0, 0, r * 0.9))
    if (seated) grp.add(box(len - 0.6, 0.35, 0.4, seatM, 0, 0.5 * (r + 1), r * 0.9 + 0.1))
  }
  const depth = rows * 0.9, h = 0.5 * rows
  grp.add(box(len, h + (roofed ? 4.5 : 1.2), 0.4, roofed ? mat('#cbc4b8') : mat(seat), 0, 0, depth + 0.2))
  // the side walls, so the stand reads as built, not as a slice
  for (const sx of [-1, 1]) grp.add(box(0.4, h + (roofed ? 4.5 : 1), depth + 0.6, mat('#b9b2a6'), sx * (len / 2 + 0.2), 0, depth / 2 - 0.1))
  if (roofed) {
    // roof: a thin slab, raised at the back, columns at the front
    const roof = new THREE.Mesh(new THREE.BoxGeometry(len + 1, 0.3, depth + 3), roofOf('#8e9399'))
    roof.position.set(0, h + 4.2, depth / 2 - 0.8); roof.rotation.x = -0.12
    roof.castShadow = true; roof.receiveShadow = true; grp.add(roof)
    grp.add(box(len + 1, 0.9, 0.2, mat(trim), 0, h + 3.4, -2.2))
    // the roof's ribs, so a big roof from above reads as built, not as a grey slab
    const rib = mat('#6f757c')
    for (let i = -len / 2 + 3; i < len / 2; i += 6) {
      const r = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.35, depth + 3), rib)
      r.position.set(i, h + 4.42, depth / 2 - 0.8); r.rotation.x = -0.12; grp.add(r)
    }
    for (let i = -len / 2; i <= len / 2 + 0.01; i += len / Math.max(2, Math.round(len / 16))) grp.add(box(0.25, h + 4, 0.25, steel, i, 0, -1.9))
  }
  if (fill > 0) grp.add(crowd(len - 0.6, rows, 0.5, 0.9, fill, seat, rnd))
  // a big ground lights the pitch from the roof: a strip of lamps along the front edge
  if (lights && roofed) {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(len - 4, 0.7), LAMP)
    strip.position.set(0, h + 3.2, -2.35); strip.rotation.x = -0.5; grp.add(strip)
    // two of them carry the real beams (each beam is a light the phone pays for)
    for (const sx of [-0.3, 0.3]) {
      const lamp = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.7), LAMP)
      lamp.position.set(sx * len, h + 3.25, -2.4); lamp.rotation.x = -0.5; lamp.userData.lamp = true; grp.add(lamp)
    }
  }
  return grp
}

/** a gable roof over a w x d footprint, ridge along x, its own overhang */
function gable(w: number, d: number, rise: number, m: THREE.Material): THREE.Mesh {
  const o = 0.6
  const shape = new THREE.Shape([new THREE.Vector2(-d / 2 - o, 0), new THREE.Vector2(d / 2 + o, 0), new THREE.Vector2(0, rise)])
  const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: w + o * 2, bevelEnabled: false }), m)
  roof.rotation.y = Math.PI / 2; roof.position.x = -w / 2 - o
  roof.castShadow = true; roof.receiveShadow = true
  return roof
}

/** THE CLUBHOUSE (5 Dec, after the concept): the club's front room. A long
 *  timber hall with a pitched roof, a cross wing, a covered veranda facing the
 *  pitch with lit windows and a door, a chimney and the club flag. Built
 *  facing -z: the pitch side. */
function clubhouse(seat: string): THREE.Group {
  const grp = new THREE.Group()
  const wall = mat('#cfa877'), trim = mat('#f0e6d2'), roofM = roofOf('#5e4034'), timber = mat('#7d5a42'), base = mat('#8f8578')
  const lit = new THREE.MeshLambertMaterial({ color: '#ffd58a', emissive: '#ffb347', emissiveIntensity: 0.35 })
  // the hall
  grp.add(box(18, 0.6, 10, base, 0, 0, 0))
  grp.add(box(18, 4.4, 9, wall, 0, 0.6, 0.3))
  const hall = gable(18, 9, 3.4, roofM); hall.position.y = 5; hall.position.z = 0.3; grp.add(hall)
  // the cross wing at one end, a touch taller
  grp.add(box(7, 5.6, 12, wall, 9.5, 0.6, 1.2))
  const wingRoof = new THREE.Group(); grp.add(wingRoof)
  {
    const o = 0.6, d = 7, w = 12, rise = 3.6
    const shape = new THREE.Shape([new THREE.Vector2(-d / 2 - o, 0), new THREE.Vector2(d / 2 + o, 0), new THREE.Vector2(0, rise)])
    const r = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: w + o * 2, bevelEnabled: false }), roofM)
    r.position.set(9.5, 6.2, 1.2 - w / 2 - o); r.castShadow = true; r.receiveShadow = true
    wingRoof.add(r)
  }
  // the veranda along the pitch side: deck, posts, a lean-to roof
  grp.add(box(16, 0.35, 3.4, timber, -1, 0.6, -5.6))
  for (const x of [-8.6, -4.6, -0.6, 3.4, 6.6]) grp.add(box(0.3, 3.3, 0.3, timber, x, 0.95, -7.1))
  const lean = new THREE.Mesh(new THREE.BoxGeometry(17, 0.25, 4.2), roofM)
  lean.position.set(-1, 4.35, -5.8); lean.rotation.x = 0.16; lean.castShadow = true; lean.receiveShadow = true
  grp.add(lean)
  grp.add(box(16, 0.8, 0.12, trim, -1, 1.0, -7.15))   // the veranda rail
  // lit windows and the door on the pitch side; windows on the wing too
  for (const x of [-7.2, -4.2, 0.8, 3.8]) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(2, 1.6), lit); w.position.set(x, 2.9, -4.21); w.rotation.y = Math.PI; w.userData.window = true; grp.add(w)
    grp.add(box(2.3, 0.18, 0.1, trim, x, 1.98, -4.25))
  }
  grp.add(box(1.6, 2.6, 0.12, mat('#5a3a2a'), -1.7, 0.6, -4.25))   // door
  for (const z of [-2.5, 1.5, 5]) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.4), lit); w.position.set(9.5 - 3.51, 3.2, z); w.rotation.y = -Math.PI / 2; w.userData.window = true; grp.add(w)
  }
  // chimney and the club flag
  grp.add(box(1.1, 3.4, 1.1, mat('#8a5a46'), -6, 6.5, 2))
  grp.add(box(0.12, 10, 0.12, trim, -10.5, 0, -6.8))
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.6), new THREE.MeshLambertMaterial({ color: seat, side: THREE.DoubleSide, flatShading: true }))
  flag.position.set(-9.2, 9.1, -6.8); flag.castShadow = true; flag.userData.flag = true
  grp.add(flag)
  return grp
}

function floodlight(h = 22): THREE.Group {
  const grp = new THREE.Group()
  const steel = mat('#8a8f95')
  const k = h / 22
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * k, 0.35 * k, h, 6), steel)
  mast.position.y = h / 2; mast.castShadow = true; grp.add(mast)
  const head = box(3.2 * k, 1.8 * k, 0.5, steel, 0, h - 0.5, 0)
  grp.add(head)
  const lamp = new THREE.Mesh(new THREE.PlaneGeometry(2.8 * k, 1.4 * k), new THREE.MeshBasicMaterial({ color: '#fff6d8' }))
  lamp.position.set(0, h + 0.4 * k, -0.26); lamp.rotation.y = Math.PI
  lamp.userData.lamp = true
  grp.add(lamp)
  return grp
}

function fence(x1: number, z1: number, x2: number, z2: number, m: THREE.Material): THREE.Group {
  const grp = new THREE.Group()
  const len = Math.hypot(x2 - x1, z2 - z1)
  const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.12, 0.08), m)
  rail.position.set((x1 + x2) / 2, 1.05, (z1 + z2) / 2); rail.rotation.y = -Math.atan2(z2 - z1, x2 - x1)
  rail.castShadow = true; grp.add(rail)
  const rail2 = rail.clone(); rail2.position.y = 0.55; grp.add(rail2)
  for (let s = 0; s <= len; s += 2.5) {
    const k = s / len
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.15, 0.1), m)
    p.position.set(x1 + (x2 - x1) * k, 0.57, z1 + (z2 - z1) * k); p.castShadow = true; grp.add(p)
  }
  return grp
}

function telegraphPole(x: number, z: number): THREE.Group {
  const grp = new THREE.Group()
  const wood = mat('#5b4634')
  const p = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 10, 5), wood)
  p.position.y = 5; p.castShadow = true; grp.add(p)
  grp.add(box(2.2, 0.15, 0.15, wood, 0, 9.2, 0))
  grp.position.set(x, 0, z)
  return grp
}

function car(rnd: () => number): THREE.Group {
  const grp = new THREE.Group()
  const paints = ['#b8c4cc', '#2f3b47', '#8c2f2f', '#e6e2d8', '#3e5c46', '#5a6470', '#c9a24a']
  const body = mat(paints[Math.floor(rnd() * paints.length)])
  grp.add(box(4.2, 0.8, 1.8, body, 0, 0.25, 0))
  grp.add(box(2.3, 0.6, 1.6, mat('#3a4652'), -0.2, 1.05, 0))
  return grp
}

function house(rnd: () => number): THREE.Group {
  const grp = new THREE.Group()
  const walls = ['#d9c7a8', '#c79a7a', '#e3dccd', '#b98b6a']
  const w = 7 + rnd() * 4, d = 6 + rnd() * 2
  grp.add(box(w, 5, d, mat(walls[Math.floor(rnd() * walls.length)]), 0, 0, 0))
  const shape = new THREE.Shape([new THREE.Vector2(-d / 2 - 0.3, 0), new THREE.Vector2(d / 2 + 0.3, 0), new THREE.Vector2(0, 2.8)])
  const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: w + 0.6, bevelEnabled: false }), roofOf('#7a4a3c'))
  roof.rotation.y = Math.PI / 2; roof.position.set(-w / 2 - 0.3, 5, 0); roof.castShadow = true; roof.receiveShadow = true
  grp.add(roof)
  return grp
}

/** a hedge line: a row of low lumpy blocks */
function hedge(len: number, rnd: () => number): THREE.Group {
  const grp = new THREE.Group()
  const m = [leaf('#4a6a2e'), leaf('#56763a')]
  m.forEach(x => { x.userData.hedge = true })
  for (let x = -len / 2; x < len / 2; x += 2.2) {
    const h = 1.2 + rnd() * 0.6
    grp.add(box(2.4, h, 1.8, m[Math.floor(rnd() * 2)], x, 0, (rnd() - 0.5) * 0.3))
  }
  return grp
}

export interface Surfaces {
  land: THREE.MeshLambertMaterial; apron: THREE.MeshLambertMaterial; pitch: THREE.MeshLambertMaterial
  foliage: THREE.MeshLambertMaterial[]; roofs: THREE.MeshLambertMaterial[]
}

export interface Ground {
  root: THREE.Group
  /** the surfaces the weather and the season change */
  surfaces: Surfaces
  flags: THREE.Mesh[]
  lamps: THREE.Mesh[]
  windows: THREE.Mesh[]
  /** the live score on every scoreboard in the ground (redrawn only when it changes) */
  setScore: (s: ScoreNow) => void
  /** move what moves on its own: the LED boards and a screen flashing after a try.
   *  Null when the ground has nothing that moves, so the render loop can skip it. */
  tick: ((t: number) => void) | null
  /** WHERE THE PLAYERS COME FROM, in ground metres (x along the pitch, z across, the far
   *  touchline +z): the mouth they come out of, which way it faces (0: towards the pitch, -z)
   *  and the way in, from deep inside (the clubhouse door, the dark of the stand) to the mouth */
  tunnel: { x: number; z: number; facing: number; path: { x: number; z: number }[] }
  /** the replacements' seats in each side's dugout: the top of each seat, in ground metres */
  benches: { home: THREE.Vector3[]; away: THREE.Vector3[] }
}


// ---------------------------------------------------------------------------
// THE THINGS ROUND THE PITCH, small club to big stadium

const coatsOf = (seat: string) => [seat, seat, seat, '#2c3440', '#5a4a3a', '#7d8a94', '#e6e1d6', '#3d4f3a', '#8a3a2e']
/** the lit glass of every window that is not the clubhouse's own */
let GLASS = new THREE.MeshLambertMaterial({ color: '#3a4652', emissive: '#ffcf7a', emissiveIntensity: 0.3, side: THREE.DoubleSide })
const pane = (w: number, h: number, x: number, y: number, z: number, ry = Math.PI) => {
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), GLASS); p.position.set(x, y, z); p.rotation.y = ry; p.userData.window = true; return p
}
/** turn something so its front (-z) looks at the middle of the pitch */
const faceCentre = (o: THREE.Object3D) => { o.rotation.y = Math.atan2(o.position.x, o.position.z); return o }

/** THE DUGOUT (5 Dec: "subs should also sit on the bench"): a pitch-side shelter
 *  with two rows of seats, the back row raised, under a clear roof so the camera
 *  sees the replacements sat inside. The replacements themselves are discs the
 *  view puts on DUGOUT_SEATS. Built facing -z, 9.4 m wide and 3.6 m deep. */
export const DUGOUT_SEATS: { x: number; y: number; z: number }[] = [
  ...[-4.1, -1.37, 1.37, 4.1].map(x => ({ x, y: 1.0, z: 1.25 })),   // back row, raised
  ...[-4.1, -1.37, 1.37, 4.1].map(x => ({ x, y: 0.47, z: -0.9 })),  // front row
]
/** how wide and deep the dugout is */
export const DUGOUT_W = 11.8, DUGOUT_D = 4.2
function dugout(seat: string, trim: string): THREE.Group {
  const g = new THREE.Group(), W = DUGOUT_W, D = DUGOUT_D, hw = W / 2, hd = D / 2
  const clear = mat('#cfe6f2', { transparent: true, opacity: 0.2, depthWrite: false })
  const steel = mat('#3b4148')
  g.add(box(W, 0.12, D, mat('#8f897c'), 0, 0, 0))
  g.add(box(W, 2.7, 0.15, mat('#2b3138'), 0, 0, hd - 0.05))
  // the raised step for the back row, and the two benches in the club's second colour
  g.add(box(W - 0.2, 0.55, 1.7, mat('#9a948a'), 0, 0, hd - 0.95))
  g.add(box(W - 0.4, 0.45, 0.7, mat(trim), 0, 0.55, 1.35))
  g.add(box(W - 0.4, 0.47, 0.7, mat(trim), 0, 0, -0.75))
  // the frame and the clear roof and sides
  for (const sx of [-hw + 0.05, hw - 0.05]) for (const sz of [-hd + 0.05, hd - 0.1]) g.add(box(0.12, 2.9, 0.12, steel, sx, 0, sz))
  for (const sx of [-1, 1]) g.add(box(0.06, 2.7, D - 0.1, clear, sx * (hw - 0.05), 0.1, 0))
  g.add(box(W + 0.2, 0.08, D + 0.3, clear, 0, 2.9, -0.1))
  // a thin strip of the club colour along the roof's front edge
  g.add(box(W + 0.2, 0.22, 0.1, mat(seat), 0, 2.76, -hd - 0.2))
  return g
}

/** the changing rooms at a village club: a portacabin on blocks. Built facing -z. */
function portacabin(): THREE.Group {
  const g = new THREE.Group()
  g.add(box(10, 0.4, 3.2, mat('#6d675e'), 0, 0, 0))
  g.add(box(10, 2.6, 3.2, mat('#c9c4ae'), 0, 0.4, 0))
  g.add(box(10.3, 0.22, 3.5, roofOf('#8d9088'), 0, 3.0, 0))
  for (const x of [-3.4, -1.2, 3.4]) g.add(pane(1.5, 0.8, x, 2.15, -1.62))
  g.add(box(1, 2.0, 0.08, mat('#4a5560'), 1.4, 0.4, -1.62))
  g.add(box(1.4, 0.4, 1, mat('#8f897c'), 1.4, 0, -2.1))
  return g
}

/** the tea hut: a timber shed with a hatch, a striped awning and a queue. Built facing -z. */
function teaHut(seat: string, rnd: () => number): THREE.Group {
  const g = new THREE.Group()
  g.add(box(3.6, 2.6, 2.8, mat('#9b6b48'), 0, 0, 0))
  const r = gable(3.6, 2.8, 1.3, roofOf('#5e4034')); r.position.y = 2.6; g.add(r)
  g.add(pane(2.2, 0.9, 0, 1.65, -1.42))
  g.add(box(3.4, 0.12, 0.6, mat('#e8e4da'), 0, 1.05, -1.65))
  for (let i = 0; i < 3; i++) {
    const a = box(1.2, 0.08, 1.3, mat(i % 2 ? '#f4f1ea' : seat), -1.2 + i * 1.2, 2.35, -2.0); a.rotation.x = -0.35; g.add(a)
  }
  const spots: number[] = []
  for (let i = 0; i < 2 + Math.floor(rnd() * 4); i++) spots.push((rnd() - 0.5) * 1.4, 0, -2.8 - i * 0.8)
  const q = peopleAt(spots, coatsOf(seat), rnd); if (q) g.add(q)
  return g
}

/** a village scoreboard: a green board on two legs, the numbers hung on hooks. Built facing -z. */
function hookBoard(face: Scoreboard): THREE.Group {
  const g = new THREE.Group()
  for (const x of [-1.6, 1.6]) g.add(box(0.18, 3, 0.18, mat('#5b4634'), x, 0, 0))
  g.add(box(4, 1.7, 0.14, mat('#244a33'), 0, 1.2, 0))
  // the score as it stands, on the plates (boards.ts); a little bigger than life so it reads from the camera
  const p = new THREE.Mesh(new THREE.PlaneGeometry(3.9, 3.9 / face.aspect), new THREE.MeshLambertMaterial({ map: face.tex, emissive: '#ffffff', emissiveMap: face.tex, emissiveIntensity: 0.25 }))
  p.rotation.y = Math.PI; p.position.set(0, 2.05, -0.08); g.add(p)
  return g
}

/** the scoreboard hut on the bank, in the club colour */
function scoreHut(seat: string, face: Scoreboard): THREE.Group {
  const hut = new THREE.Group()
  hut.add(box(6, 3.2, 3, mat('#3b3f44'), 0, 0, 0), box(6.4, 0.4, 3.4, mat(seat), 0, 3.2, 0), box(5.6, 1.9, 0.1, mat('#1d2226'), 0, 1.0, -1.55))
  // the live figures (boards.ts), lit from inside like the old bulb boards
  const p = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 5.4 / face.aspect), new THREE.MeshBasicMaterial({ map: face.tex }))
  p.rotation.y = Math.PI; p.position.set(0, 1.95, -1.61); hut.add(p)
  return hut
}

/** advertising boards along the rail, in the club colours with a sponsor's mark. Built along x, the faces to -z. */
function adBoards(len: number, seat: string, trim: string, rnd: () => number): THREE.Group {
  const g = new THREE.Group()
  const cols = [seat, '#f4f1ea', trim, '#1f2a36', seat, '#e0b43a']
  const n = Math.floor(len / 5)
  for (let i = 0; i < n; i++) {
    const x = -len / 2 + 2.5 + i * 5, c = cols[i % cols.length]
    g.add(box(4.9, 0.9, 0.12, mat(c), x, 0, 0))
    const ink = c === '#f4f1ea' || c === '#e0b43a' ? '#1f2a36' : '#f4f1ea'
    g.add(box(1.4 + rnd() * 1.6, 0.34, 0.04, mat(ink), x + (rnd() - 0.5), 0.28, -0.08))
  }
  return g
}

/** a big screen on legs (legs 0: hung from a roof). Its face looks down the -z axis, tilted up to the camera. */
function bigScreen(w: number, h: number, legs: number, tex: THREE.Texture): THREE.Group {
  const g = new THREE.Group(), panel = new THREE.Group()
  const frame = mat('#23272c')
  panel.add(box(w + 0.8, h + 0.8, 0.7, frame, 0, -h / 2 - 0.4, 0))
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }))
  face.rotation.y = Math.PI; face.position.set(0, 0, -0.36); panel.add(face)
  panel.position.y = legs + h / 2 + 0.4; panel.rotation.x = 0.28
  g.add(panel)
  if (legs > 0) for (const x of [-w / 3, w / 3]) g.add(box(0.6, legs + 0.5, 0.6, frame, x, 0, 0.6))
  return g
}

/** people stood along a line, on the side (ox, oz) away from the pitch: `deep` rows,
 *  in clumps with gaps when it is a village crowd. Feet positions go into spots. */
function railPeople(spots: number[], x1: number, z1: number, x2: number, z2: number, ox: number, oz: number,
  deep: number, density: number, rnd: () => number, clumpy = false) {
  const len = Math.hypot(x2 - x1, z2 - z1), n = Math.floor(len / 0.8)
  const phase = rnd() * 10, freq = 0.18 + rnd() * 0.12
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n
    const clump = clumpy ? Math.max(0, Math.sin(i * 0.8 * freq + phase)) ** 2 * 1.7 : 1
    for (let r = 0; r < deep; r++) {
      if (rnd() > density * clump * (1 - r * 0.22)) continue
      const off = 0.8 + r * 0.7 + (rnd() - 0.5) * 0.25
      spots.push(x1 + (x2 - x1) * t + (rnd() - 0.5) * 0.3 + ox * off, 0, z1 + (z2 - z1) * t + (rnd() - 0.5) * 0.3 + oz * off)
    }
  }
}

/** a flat strip of ground (concrete, tarmac, paving) */
function flat(w: number, d: number, colour: string, x: number, z: number, y = 0.004): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat(colour))
  m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true
  return m
}

// ---------------------------------------------------------------------------
// A BIG STAND, SWEPT (see tiers.ts): one side of a stadium, or the whole bowl

interface Swept {
  path: PathPt[]; closed: boolean
  spec: (i: number) => TierSpec
  /** how much of the stand's depth the roof covers at each point, 0..1 */
  roof: (i: number) => number
  seat: string; trim: string; fill: number; rnd: () => number
  roofColour: string
  /** how many lamps on the roof edge carry real beams */
  beams: number
  fins?: string; spacing?: number; upperSeat?: string
}
interface SweptOut {
  group: THREE.Group; edge: { x: number; z: number; nx: number; nz: number; y: number; w: number }[]
  /** along the front of the boxes, where an LED ribbon can run: its top, and whether there is room for one */
  ribbon: (BoardFace & { y: number; ok: boolean })[]
}

function sweptStand(o: Swept): SweptOut {
  const group = new THREE.Group()
  const profs = o.path.map((_, i) => profileOf(o.spec(i)))
  const kinds = profs[0].kinds
  // which strips belong to the upper tier, so it can take its own colour
  const upperFrom = 2 + 2 * o.spec(0).lowerMax + 1
  const col: Record<number, string> = { [K.Wall]: '#cfc8bb', [K.Riser]: '#a39b8e', [K.Seat]: o.seat, [K.Fascia]: o.trim, [K.Back]: '#bdb6aa' }
  const bodyM = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide })
  const body = new THREE.Mesh(sweep(o.path, i => profs[i].pts, j => kinds[j] + (j >= upperFrom && kinds[j] === K.Seat ? 10 : 0),
    k => k === 12 ? (o.upperSeat ?? o.seat) : col[k], o.closed), bodyM)
  body.castShadow = true; body.receiveShadow = true; group.add(body)
  if (!o.closed) for (const i of [0, o.path.length - 1]) {
    const cap = new THREE.Mesh(endCap(o.path[i], profs[i].pts, '#b9b2a6'), bodyM); cap.castShadow = true; group.add(cap)
  }
  // the boxes: a band of lit glass between the tiers
  const glass = new THREE.Mesh(sweep(o.path, i => {
    const [d, y0, y1] = profs[i].boxes
    return y1 - y0 > 1.6 ? [[d - 0.06, y0 + 0.7], [d - 0.06, y1 - 0.6]] : [[d, y0], [d, y0]]
  }, () => 0, () => '#ffffff', o.closed), GLASS)
  glass.userData.window = true; group.add(glass)

  // the roof: a slab from the back wall out over the rows, its edge lifted a little
  const W = o.path.map((_, i) => o.roof(i) * (profs[i].top[0] + 1.2))
  const roofPts = (i: number): [number, number][] => {
    const [dT, yT] = profs[i].top, w = W[i]
    if (w < 0.3) return [[dT, yT], [dT, yT], [dT, yT], [dT, yT]]
    return [[dT, yT - 0.2], [dT - w, yT - 0.2 + w * 0.06], [dT - w, yT + 0.7 + w * 0.06], [dT, yT + 0.9]]
  }
  const roof = new THREE.Mesh(sweep(o.path, roofPts, () => 0, () => '#ffffff', o.closed, true), roofOf(o.roofColour))
  roof.castShadow = true; roof.receiveShadow = true; group.add(roof)
  const edgeTop = (i: number, back: number) => { const r = roofPts(i); return r[2][1] + (r[3][1] - r[2][1]) * (back / Math.max(0.01, W[i])) }
  // the roof-edge floodlights: a line of lamps along the top of the roof's front edge
  const strip = new THREE.Mesh(sweep(o.path, i => {
    const [dT] = profs[i].top, w = W[i]
    if (w < 4) return [[dT, profs[i].top[1]], [dT, profs[i].top[1]]]
    return [[dT - w + 0.5, edgeTop(i, 0.5) + 0.12], [dT - w + 2.6, edgeTop(i, 2.6) + 0.12]]
  }, () => 0, () => '#ffffff', o.closed), LAMP)
  group.add(strip)

  const edge: SweptOut['edge'] = []
  const steel = mat('#5d6369'), finM = o.fins ? mat(o.fins) : null
  o.path.forEach((p, i) => {
    const [dT, yT] = profs[i].top, w = W[i], ry = Math.atan2(p.nx, p.nz)
    edge.push({ x: p.x + p.nx * (dT - w), z: p.z + p.nz * (dT - w), nx: p.nx, nz: p.nz, y: edgeTop(i, 0), w })
    // the roof's trusses, so a big roof reads as built steel from above
    if (w > 4 && i % 2 === 0) {
      const rise = edgeTop(i, 0) - edgeTop(i, w)
      const t = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.9, Math.hypot(w, rise)), steel)
      t.position.set(p.x + p.nx * (dT - w / 2), (edgeTop(i, 0) + edgeTop(i, w)) / 2 + 0.4, p.z + p.nz * (dT - w / 2))
      t.rotation.set(Math.atan2(rise, w), ry, 0, 'YXZ'); t.castShadow = true; group.add(t)
    }
    // the outside of the stand: tall fins, so the back wall is a facade
    if (finM && i % 2 === 1) {
      const f = new THREE.Mesh(new THREE.BoxGeometry(0.7, yT, 0.8), finM)
      f.position.set(p.x + p.nx * (dT + 0.4), yT / 2, p.z + p.nz * (dT + 0.4)); f.rotation.y = ry; f.castShadow = true; group.add(f)
    }
  })
  // the few lamps that carry real beams, spread along the lit edge
  const lit = edge.map((e, i) => ({ e, i })).filter(x => x.e.w > 4)
  for (let k = 0; k < Math.min(o.beams, lit.length); k++) {
    const { e } = lit[Math.floor((k + 0.5) * lit.length / o.beams)]
    const l = new THREE.Mesh(new THREE.PlaneGeometry(2, 1), LAMP)
    l.position.set(e.x - e.nx * 0.2, e.y + 0.4, e.z - e.nz * 0.2); l.rotation.y = Math.atan2(e.nx, e.nz); l.userData.lamp = true
    group.add(l)
  }
  const people = sweptCrowd(o.path, i => profs[i], o.closed, o.fill, coatsOf(o.seat), o.rnd, o.spacing ?? 0.8)
  if (people) group.add(people)
  // the ribbon sits along the top of the boxes, just proud of the fascia, facing the pitch
  const ribbon = o.path.map((p, i) => {
    const [d, y0, y1] = profs[i].boxes
    return { x: p.x + p.nx * (d - 0.08), z: p.z + p.nz * (d - 0.08), fx: -p.nx, fz: -p.nz, y: y1 - 0.05, ok: y1 - y0 > 2.4 }
  })
  return { group, edge, ribbon }
}

const seats = (lower: number, extra: Partial<TierSpec> = {}): TierSpec => ({
  front: 1.3, lower, lowerMax: Math.ceil(lower), riserL: 0.45, treadL: 0.85,
  boxes: 0, upper: 0, upperMax: 0, riserU: 0.6, treadU: 0.85, back: 1.2, ...extra,
})
const smooth = (t: number) => { const x = Math.max(0, Math.min(1, t)); return x * x * (3 - 2 * x) }

// ---------------------------------------------------------------------------
// THE TUNNEL (owner, 5 Dec: "there should be a tunnel when players run out at
// the beginning of the game and then they head there at full time"). Every
// level has the place the players come from, on the far touchline by halfway.

const DARK = new THREE.MeshBasicMaterial({ color: '#07090b' })

/** a strip of path from a to b, w wide, laid on the grass */
function strip(ax: number, az: number, bx: number, bz: number, w: number, colour: string): THREE.Mesh {
  const len = Math.hypot(bx - ax, bz - az)
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, len + w * 0.6), mat(colour))
  m.rotation.order = 'YXZ'; m.rotation.y = Math.atan2(bx - ax, bz - az); m.rotation.x = -Math.PI / 2
  m.position.set((ax + bx) / 2, 0.014, (az + bz) / 2); m.receiveShadow = true
  return m
}

/** the gate in the rail at a club ground: two posts capped in the club colour, the gate swung open */
function gate(seat: string): THREE.Group {
  const g = new THREE.Group(), white = mat('#f3efe6')
  for (const sx of [-1, 1]) { g.add(box(0.24, 1.7, 0.24, white, sx * 2.1, 0, 0)); g.add(box(0.36, 0.16, 0.36, mat(seat), sx * 2.1, 1.7, 0)) }
  const leaf = new THREE.Group(); leaf.position.set(2.1, 0, 0); leaf.rotation.y = -1.9
  leaf.add(box(1.9, 0.1, 0.06, white, -1.0, 1.0, 0), box(1.9, 0.1, 0.06, white, -1.0, 0.5, 0), box(0.08, 0.7, 0.06, white, -1.9, 0.4, 0))
  g.add(leaf)
  return g
}

/** THE COVERED WALKWAY at a semi-pro ground: from the rail (local z 0) back to the
 *  stand (z len), a flat roof in the club colour on posts, a dark door at the far end */
function walkway(seat: string, trim: string, len: number): THREE.Group {
  const g = new THREE.Group(), steel = mat('#4d5257')
  g.add(strip(0, 0, 0, len, 3.4, '#5a5f63'))
  for (let z = 0; z <= len + 0.01; z += len / 2) for (const sx of [-1.8, 1.8]) g.add(box(0.14, 2.6, 0.14, steel, sx, 0, z))
  g.add(box(4.2, 0.16, len + 0.6, mat(seat), 0, 2.6, len / 2))
  for (const sx of [-2.1, 2.1]) g.add(box(0.08, 0.36, len + 0.6, mat(trim), sx, 2.42, len / 2))
  const door = box(3.2, 2.6, 1.2, DARK, 0, 0, len + 0.5); door.castShadow = false; g.add(door)
  return g
}

/** THE TUNNEL MOUTH in a stand: a dark opening in a surround of the club colour,
 *  its front at local z 0, the stand behind (+z). A canopy, the club's own
 *  extending tunnel, runs out onto the apron for `canopy` metres. Built facing -z. */
function tunnelMouth(seat: string, trim: string, canopy: number): THREE.Group {
  const g = new THREE.Group(), club = mat(seat), stripe = mat(trim)
  const hole = box(4.6, 3.1, 3.2, DARK, 0, 0, 1.0); hole.castShadow = false; g.add(hole)
  for (const sx of [-1, 1]) g.add(box(1.0, 3.7, 1.7, club, sx * 2.8, 0, -0.1))
  g.add(box(6.6, 1.2, 1.7, club, 0, 3.1, -0.1))
  g.add(box(6.7, 0.2, 0.06, stripe, 0, 3.55, -0.98))
  g.add(strip(0, -0.9, 0, -0.9 - Math.max(1.5, canopy - 0.4), 4.4, '#55606a'))
  if (canopy > 0) {
    // a half barrel in the club colour, ribbed in the second colour
    const hood = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.7, canopy, 14, 1, true, -Math.PI / 2, Math.PI),
      new THREE.MeshLambertMaterial({ color: seat, flatShading: true, side: THREE.DoubleSide }))
    hood.rotation.x = -Math.PI / 2; hood.position.set(0, 0.35, -0.95 - canopy / 2); hood.castShadow = true; hood.receiveShadow = true
    g.add(hood)
    const n = Math.max(2, Math.round(canopy / 1.6))
    for (let i = 0; i <= n; i++) {
      const rib = new THREE.Mesh(new THREE.CylinderGeometry(2.76, 2.76, 0.22, 14, 1, true, -Math.PI / 2, Math.PI),
        new THREE.MeshLambertMaterial({ color: trim, flatShading: true, side: THREE.DoubleSide }))
      rib.rotation.x = -Math.PI / 2; rib.position.set(0, 0.35, -0.95 - (canopy * i) / n); g.add(rib)
    }
    // the dark throat a little way inside, so the hood reads as a way in, not a lid
    const throat = new THREE.Mesh(new THREE.CircleGeometry(2.6, 14, 0, Math.PI), DARK)
    throat.position.set(0, 0.35, -0.95 - canopy * 0.35); throat.rotation.y = Math.PI; g.add(throat)
    // the skirt each side the hood stands on
    for (const sx of [-1, 1]) g.add(box(0.2, 0.36, canopy, stripe, sx * 2.65, 0, -0.95 - canopy / 2))
  }
  return g
}

/** the whole ground for one club. The pitch's centre is the origin. */
export function buildGround(spec: GroundSpec): Ground {
  const rnd = rngOf(spec.seed)
  // this ground's own materials
  FOLIAGE = []; ROOFS = []; MATS = new Map()
  LAMP = new THREE.MeshBasicMaterial({ color: '#fff6d8', side: THREE.DoubleSide })
  GLASS = new THREE.MeshLambertMaterial({ color: '#3a4652', emissive: '#ffcf7a', emissiveIntensity: 0.3, side: THREE.DoubleSide })
  const root = new THREE.Group()
  const halfL = FIELD_L / 2 + IN_GOAL, halfW = FIELD_W / 2

  // the land the ground sits on: worn grass, then rougher ground beyond the fence
  const land = new THREE.Mesh(new THREE.PlaneGeometry(420, 420, 1, 1), new THREE.MeshLambertMaterial({ color: '#a39a55', flatShading: true }))
  land.rotation.x = -Math.PI / 2; land.position.y = -0.02; land.receiveShadow = true
  root.add(land)
  const apron = new THREE.Mesh(new THREE.PlaneGeometry((halfL + RUN_OFF) * 2, (halfW + RUN_OFF) * 2), new THREE.MeshLambertMaterial({ color: '#6a8f3f', flatShading: true }))
  apron.rotation.x = -Math.PI / 2; apron.position.y = -0.01; apron.receiveShadow = true
  root.add(apron)

  const pitch = new THREE.Mesh(new THREE.PlaneGeometry(halfL * 2, halfW * 2),
    new THREE.MeshLambertMaterial({ map: pitchTexture(spec.pitch ?? { quality: 3, surface: 'grass', wear: 0.2, mud: 0 }), emissive: '#2a3a10', emissiveIntensity: 0.55 }))
  pitch.rotation.x = -Math.PI / 2; pitch.receiveShadow = true
  root.add(pitch)

  root.add(posts(-FIELD_L / 2), posts(FIELD_L / 2))

  // perimeter fence, painted white
  const fx = halfL + RUN_OFF - 1, fz = halfW + RUN_OFF - 1
  const fm = mat('#e9e5da')
  // the far side's rail is built at the end, with gaps for the tunnel and the dugouts
  root.add(fence(-fx, -fz, fx, -fz, fm), fence(-fx, -fz, -fx, fz, fm), fence(fx, -fz, fx, fz, fm))

  // SIX LEVELS (owner, 5 Dec). Each is a real step up:
  //  1 local club: a rope and rail, two dugouts, the clubhouse, a portacabin,
  //    a tea hut, people along the rail and cars on the grass. No stands.
  //  2 small club: a little covered stand, a hard path round the rail, short floodlights.
  //  3 semi-pro: a proper main stand, a low terrace opposite, ad boards, four masts.
  //  4 club stadium: stands both sides (the near one open), terraces behind the posts, a big screen.
  //  5 large stadium: four stands, the far two roofed and lit from the roof, boxes in the main stand.
  //  6 international: a double-tier bowl under a huge roof open over the pitch, a ring of
  //    boxes, roof-edge lights, masts, two screens, a plaza and the city round it.
  // The camera sits high off the +x end and the -z touchline, so whatever is there
  // stays low and open (no roofs) and never hides the near touchline or in-goal.
  const L = levelOf(spec)
  const fill = spec.fill ?? 0
  const S = spec.seat, T = spec.trim
  const spots: number[] = []                    // everyone stood on the ground, one instanced mesh at the end
  let push = 0                                  // how far the far side's buildings reach back
  // THE SCOREBOARDS show the live score (setScore below); until the match sets it, nil-nil
  const scoreboards: Scoreboard[] = []
  const blank: ScoreNow = { home: 'Home', away: 'Away', h: 0, a: 0, min: 0, hc: S, ac: T }
  const live = (k: 'screen' | 'hook' | 'hut') => { const b = makeScoreboard(k, blank); scoreboards.push(b); return b }
  let screenBoard: Scoreboard | null = null
  const screen = () => (screenBoard ??= live('screen')).tex
  // THE ADVERTISING BOARDS (boards.ts): the real sponsors, painted at a club, printed
  // at a semi-pro ground, LED that rolls from one sponsor to the next at a stadium
  const ads: BoardSet | null = spec.sponsors?.length ? makeBoardSet(spec.sponsors, L <= 2 ? 'painted' : L === 3 ? 'printed' : 'led') : null
  /** the ribbon along the front of a stand's boxes, where the camera sees it */
  const ribbon = (pts: SweptOut['ribbon'], closed: boolean) => {
    if (!ads) return
    // only the parts that face the camera (it sits off the +x end and the -z touchline)
    const seen = pts.map(p => p.ok && p.fx * 0.9 - p.fz * 0.435 > 0.1)
    let run: typeof pts = []
    const flush = () => { if (run.length > 1) ads.strip(run, run[0].y - 1.85, 1.8); run = [] }
    const n = pts.length + (closed ? 1 : 0)
    for (let i = 0; i < n; i++) { const k = i % pts.length; if (seen[k]) run.push(pts[k]); else flush() }
    flush()
  }
  const add = (o: THREE.Object3D, x: number, z: number, ry = 0, s = 1) => { o.position.set(x, 0, z); o.rotation.y = ry; o.scale.setScalar(s); root.add(o); return o }
  const masts = (h: number, at: [number, number][]) => {
    for (const [x, z] of at) { const f = floodlight(h); f.position.set(x, 0, z); f.lookAt(0, 0, 0); f.rotation.x = 0; f.rotation.z = 0; root.add(f) }
  }
  const boards = () => {
    // the near touchline and the near end sit under the camera: low plain boards, faces to the pitch
    add(adBoards(halfL * 2 - 6, S, T, rnd), 0, -fz + 0.6, Math.PI)
    add(adBoards(FIELD_W - 4, S, T, rnd), fx - 0.6, 0, Math.PI / 2)
    if (!ads) {
      add(adBoards(halfL * 2 - 6, S, T, rnd), 0, fz - 0.6)
      add(adBoards(FIELD_W - 4, S, T, rnd), -fx + 0.6, 0, -Math.PI / 2)
      return
    }
    // CAMERA CARPETS: the camera sits high off the +x end, so an upright board on the
    // far touchline is seen nearly edge on and its name is a sliver. The boards lean
    // well back, the way the angled boards behind a TV try line do, so they face the
    // camera, stay low (about a metre) and still carry a name big enough to read.
    const h = 3.2   // bigger, so the names carry (owner, 5 Dec); the gap is the tunnel and dugouts
    ads.run(-halfL, fz - 3.2, halfL, fz - 3.2, 0, -1, h, 0.05, 1.05, s => Math.abs(s - halfL) < 16.5)
    // behind the far posts the camera looks straight at them, so they stand straighter
    ads.run(-fx + 2.6, fz - 2, -fx + 2.6, -fz + 2, 1, 0, h, 0.05, 0.7)
  }
  /** a few hand-painted boards on legs along the far rail (and the far end), a village club's */
  const painted = (xs: number[], ends: number[]) => {
    if (!ads) return
    let row = 0
    // a sponsor's banner on a frame propped against the rail, leant back to the camera
    for (const x of xs) ads.panel(x, fz - 1.8, 0, -1, 14, 14 / 8, 0.1, row++, 0.9)
    for (const z of ends) ads.panel(-fx + 1.4, z, 1, 0, 14, 14 / 8, 0.1, row++, 0.6)
  }
  const path = (w: number, colour = '#b5ada0') => {
    root.add(flat((fx + w) * 2, w, colour, 0, fz + w / 2), flat((fx + w) * 2, w, colour, 0, -fz - w / 2),
      flat(w, fz * 2, colour, -fx - w / 2, 0), flat(w, fz * 2, colour, fx + w / 2, 0))
  }
  // THE DUGOUTS sit inside the far rail, either side of the tunnel: the home side's
  // towards the home try line (-x). Their seats are where the view sits the replacements.
  const benches: Ground['benches'] = { home: [], away: [] }
  const railGaps: [number, number][] = []          // stretches of the far rail left open
  const keepOut: [number, number, number, number][] = []   // x0, x1, z0, z1 kept clear of people
  const dugouts = (gap: number) => {
    const z = fz - DUGOUT_D / 2 - 0.1
    for (const [side, x] of [['home', -gap], ['away', gap]] as const) {
      add(dugout(S, T), x, z)
      for (let i = 0; i < 4; i++) rnd()   // the old dugout's draws, so the rest of the ground stays as it was
      benches[side] = DUGOUT_SEATS.map(p => new THREE.Vector3(x + p.x, p.y, z + p.z))
      railGaps.push([x - DUGOUT_W / 2 - 0.3, x + DUGOUT_W / 2 + 0.3])
    }
  }
  let tunnel: Ground['tunnel'] = { x: 0, z: fz, facing: 0, path: [{ x: 0, z: fz + 4 }, { x: 0, z: fz - 0.8 }] }
  /** a gate in the rail at x with a little path back to the clubhouse door (pts from the door out) */
  const clubPath = (pts: [number, number][]) => {
    const [gx] = pts[pts.length - 1]
    add(gate(S), gx, fz)
    for (let i = 0; i < pts.length - 1; i++) root.add(strip(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], 2.2, '#b9ab90'))
    railGaps.push([gx - 2.0, gx + 2.0])
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1]
      keepOut.push([Math.min(ax, bx) - 2.5, Math.max(ax, bx) + 2.5, Math.min(az, bz) - 2.5, Math.max(az, bz) + 2.5])
    }
    tunnel = { x: gx, z: fz - 0.8, facing: 0, path: [...pts.map(([x, z]) => ({ x, z })), { x: gx, z: fz - 0.8 }] }
  }
  /** the tunnel in a stand whose front is at z, its canopy reaching out onto the apron */
  const standTunnel = (z: number, canopy: number) => {
    add(tunnelMouth(S, T, canopy), 0, z)
    const out = z - 0.95 - canopy
    if (out < fz + 0.5) railGaps.push([-2.9, 2.9])
    tunnel = { x: 0, z: out - 0.3, facing: 0, path: [{ x: 0, z: z + 1.6 }, { x: 0, z: out - 0.3 }] }
  }

  if (L === 1) {
    // LOCAL CLUB: the rail, two dugouts, the clubhouse and what grows round it
    dugouts(9.5)
    add(clubhouse(S), -24, fz + 17, 0, 1.2)
    // the clubhouse is the changing room: out of its door, down the path, through the gate
    clubPath([[-26, fz + 10.4], [-26, fz + 7.6], [-10, fz + 6.5], [0, fz + 4.2], [0, fz]])
    add(portacabin(), 3, fz + 12)
    add(teaHut(S, rnd), 13, fz + 7)
    add(hookBoard(live('hook')), -halfL + 8, fz + 2.5, -1.0, 1.3)   // turned to the camera
    painted([-42, -26, 26, 42], [])
    masts(9, [[-30, fz + 1.5], [30, fz + 1.5]])           // two training lights on the far side
    // a few hundred stood along the rail in twos and threes, more by the clubhouse
    railPeople(spots, -halfL, fz, halfL, fz, 0, 1, 2, 0.25 + fill * 0.6, rnd, true)
    railPeople(spots, -halfL, -fz, halfL, -fz, 0, -1, 2, 0.2 + fill * 0.5, rnd, true)
    railPeople(spots, -fx, -halfW, -fx, halfW, -1, 0, 2, 0.15 + fill * 0.4, rnd, true)
    // cars parked on the grass behind the far touchline, not quite in rows
    const cars = 8 + Math.round(fill * 14)
    for (let i = 0; i < cars; i++) {
      const c = car(rnd)
      c.position.set(24 + (i % 8) * 4.4 + (rnd() - 0.5), 0, fz + 9 + Math.floor(i / 8) * 7.5 + (rnd() - 0.5) * 1.5)
      c.rotation.y = Math.PI / 2 + (rnd() - 0.5) * 0.35; root.add(c)
    }
  } else if (L === 2) {
    // SMALL CLUB: a little covered stand, a path round the rail, short floodlights
    path(3)
    add(coveredStand(30, 5, S, T, fill, rnd), 0, fz + 3.6)
    dugouts(27)
    add(clubhouse(S), -42, fz + 16, 0, 1.3)
    clubPath([[-44.2, fz + 9], [-44.2, fz + 6.4], [-30, fz + 5.6], [-18.2, fz + 4.2], [-18.2, fz]])
    add(teaHut(S, rnd), 26, fz + 7)
    add(scoreHut(S, live('hut')), -halfL + 2, fz + 6, -1.0)
    painted([-52, -40, -6, 8, 40, 52], [-16, 16])
    masts(13, [[-fx + 1.5, -fz + 1.5], [fx - 1.5, -fz + 1.5], [-fx + 1.5, fz - 1.5], [fx - 1.5, fz - 1.5]])
    railPeople(spots, -halfL, -fz, halfL, -fz, 0, -1, 2, fill * 0.7, rnd)
    railPeople(spots, -halfL, fz, -17, fz, 0, 1, 2, fill * 0.55, rnd)
    railPeople(spots, 17, fz, halfL, fz, 0, 1, 2, fill * 0.55, rnd)
    railPeople(spots, -fx, -halfW, -fx, halfW, -1, 0, 2, fill * 0.5, rnd)
    railPeople(spots, fx, -halfW, fx, halfW, 1, 0, 1, fill * 0.4, rnd)
  } else if (L === 3) {
    // SEMI-PRO: a proper covered main stand, a low terrace opposite, ad boards, four masts
    path(4)
    add(coveredStand(64, 8, S, T, fill, rnd), 0, fz + 4)
    dugouts(9.5)
    add(walkway(S, T, 3.6), 0, fz - 0.1)
    railGaps.push([-2.2, 2.2])
    tunnel = { x: 0, z: fz - 0.8, facing: 0, path: [{ x: 0, z: fz + 4.4 }, { x: 0, z: fz - 0.8 }] }
    add(terrace(72, 5, S, fill * 0.9, rnd), 0, -fz - 4.5, Math.PI)
    add(terrace(46, 4, S, fill * 0.8, rnd), -fx - 4.5, 0, -Math.PI / 2)
    add(clubhouse(S), -halfL - 22, fz + 17, 0, 1.4)
    add(scoreHut(S, live('hut')), 44, fz + 6, -1.0)
    boards()
    masts(22, [[-fx - 2, -fz - 2], [fx + 2, -fz - 2], [-fx - 2, fz + 2], [fx + 2, fz + 2]])
    railPeople(spots, fx, -halfW, fx, halfW, 1, 0, 3, fill * 0.8, rnd)
    railPeople(spots, 33, fz, halfL, fz, 0, 1, 3, fill * 0.6, rnd)
    railPeople(spots, -halfL, fz, -33, fz, 0, 1, 3, fill * 0.6, rnd)
    push = 4
  } else if (L === 4) {
    // CLUB STADIUM: covered far stand, open seats on the near side, terraces at both ends
    path(5, '#9d968b')
    add(coveredStand(100, 14, S, T, fill, rnd), 0, fz + 4.5)
    dugouts(9.5)
    standTunnel(fz + 4.05, 2.6)
    add(coveredStand(100, 9, S, T, fill * 0.9, rnd, false, { roof: false }), 0, -fz - 4.5, Math.PI)
    add(coveredStand(FIELD_W - 2, 10, S, T, fill * 0.9, rnd, false, { seats: false }), -fx - 4.5, 0, -Math.PI / 2)
    add(terrace(FIELD_W - 2, 8, S, fill * 0.9, rnd), fx + 4.5, 0, Math.PI / 2)
    boards()
    masts(30, [[-fx - 8, -fz - 8], [fx + 8, -fz - 8], [-fx - 8, fz + 8], [fx + 8, fz + 8]])
    faceCentre(add(bigScreen(12, 6, 5, screen()), -fx - 7, fz + 5))   // in the far corner, where the camera sees it
    add(clubhouse(S), -halfL - 34, fz + 26, 0, 1.5)
    push = 10
  } else if (L === 5) {
    // LARGE STADIUM: four stands, the far side two-tier with a row of boxes, the far two roofed and lit
    path(6, '#9d968b')
    const far = sweptStand({
      path: straightPath(-60, fz + 4, 60, fz + 4, 0, 1, 30), closed: false,
      spec: () => seats(12, { boxes: 3.6, upper: 11, upperMax: 11, back: 5.5 }), roof: () => 1,
      seat: S, trim: T, fill, rnd, roofColour: '#9aa0a6', beams: 3, fins: '#d9d4ca',
    })
    root.add(far.group)
    ribbon(far.ribbon, false)
    const farEnd = sweptStand({
      path: straightPath(-fx - 4, fz - 2, -fx - 4, -fz + 2, -1, 0, 20), closed: false,
      spec: () => seats(16, { back: 5 }), roof: () => 1,
      seat: S, trim: T, fill: fill * 0.95, rnd, roofColour: '#9aa0a6', beams: 2, fins: '#d9d4ca',
    })
    root.add(farEnd.group)
    root.add(sweptStand({
      path: straightPath(60, -fz - 4, -60, -fz - 4, 0, -1, 30), closed: false, spec: () => seats(12), roof: () => 0,
      seat: S, trim: T, fill: fill * 0.9, rnd, roofColour: '#9aa0a6', beams: 0,
    }).group)
    root.add(sweptStand({
      path: straightPath(fx + 4, -fz + 2, fx + 4, fz - 2, 1, 0, 20), closed: false, spec: () => seats(9), roof: () => 0,
      seat: S, trim: T, fill: fill * 0.9, rnd, roofColour: '#9aa0a6', beams: 0,
    }).group)
    dugouts(9.5)
    standTunnel(fz + 4.2, 5)
    boards()
    // screens in the two far corners, where the stands leave a gap
    faceCentre(add(bigScreen(13, 6.5, 6, screen()), -fx - 8, fz + 8))
    faceCentre(add(bigScreen(13, 6.5, 6, screen()), -fx - 8, -fz - 8))
    // two masts in the open near corners light the side the roofs cannot
    masts(32, [[fx + 9, -fz - 9], [fx + 9, fz + 9]])
    push = 22
  } else {
    // INTERNATIONAL: one continuous double-tier bowl, the roof open over the pitch
    const ring = ringPath(fx + 5, fz + 5, 14, 3)
    // how much of each part the bowl has, by which way that part of it faces:
    // the far side and far end full height and roofed; the near side the lower
    // tier and a short upper tier, open; the near end a low single tier
    const shape = ring.map(p => {
      const farSide = smooth(p.nz), farEnd = smooth(-p.nx), nearSide = smooth(-p.nz), nearEnd = smooth(p.nx)
      const up = Math.max(farSide, farEnd, 0.42 * nearSide * (1 - nearEnd))
      // the roof covers the upper tier and the back of the lower one, so the boxes and both tiers still show
      return { up, low: 1 - 0.4 * nearEnd, roof: 0.78 * Math.max(farSide, farEnd) }
    })
    const bowl = sweptStand({
      path: ring, closed: true,
      spec: i => {
        const s = shape[i]
        return {
          front: 1.4, lower: 22 * s.low, lowerMax: 22, riserL: 0.46, treadL: 0.85,
          boxes: 4.4 * Math.min(1, s.up * 4), upper: 20 * s.up, upperMax: 20, riserU: 0.62, treadU: 0.85,
          back: 1.6 + 6.5 * s.roof,
        }
      },
      roof: i => shape[i].roof, seat: S, trim: T, fill, rnd, roofColour: '#e2e4e6', beams: 8,
      fins: '#eceae4', spacing: 0.95, upperSeat: T,
    })
    root.add(bowl.group)
    ribbon(bowl.ribbon, true)
    // inside the bowl the grass runs right up to the front row
    const surround = new THREE.Mesh(new THREE.PlaneGeometry((fx + 6) * 2, (fz + 6) * 2), apron.material)
    surround.rotation.x = -Math.PI / 2; surround.position.y = -0.012; surround.receiveShadow = true; root.add(surround)
    dugouts(9.5)
    standTunnel(fz + 5.2, 6)
    boards()
    // the masts that hold the roof: one at each roofed corner, cables down to the roof edge
    const cables: number[] = []
    const cornerEdge = (sx: number, sz: number) => bowl.edge.reduce((b, e) => (e.nx * sx + e.nz * sz > b.nx * sx + b.nz * sz ? e : b))
    for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1]] as const) {
      const c = cornerEdge(sx, sz)
      const mx = c.x + c.nx * (c.w + 12), mz = c.z + c.nz * (c.w + 12), h = 78
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 1.1, h, 6), mat('#eceae4'))
      m.position.set(mx, h / 2, mz); m.castShadow = true; root.add(m)
      for (const e of bowl.edge) if (e.w > 6 && Math.hypot(e.x - c.x, e.z - c.z) < 46 && rnd() < 0.5) cables.push(mx, h - 2, mz, e.x, e.y + 0.5, e.z)
      cables.push(mx, h - 2, mz, mx + c.nx * 30, 0, mz + c.nz * 30)
    }
    const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(cables, 3))
    root.add(new THREE.LineSegments(cg, new THREE.LineBasicMaterial({ color: '#3a3f44', transparent: true, opacity: 0.75 })))
    // two big screens hung from the roof edge either side of the far corner, where the camera sees them
    for (const [px, pz] of [[-48, fz + 20], [-fx - 20, -22]]) {
      const c = bowl.edge.reduce((b, e) => (Math.hypot(e.x - px, e.z - pz) < Math.hypot(b.x - px, b.z - pz) ? e : b))
      const s = bigScreen(17, 8.5, 0, screen())
      s.position.set(c.x - c.nx * 1.2, c.y - 9.5, c.z - c.nz * 1.2); faceCentre(s); root.add(s)
    }
    push = 44
  }

  // the clubhouse, the stands and the cars all stand on the ground; the crowd stood on the grass
  // nobody stands in the gate or on the players' path
  for (let i = spots.length - 3; i >= 0; i -= 3) {
    const x = spots[i], z = spots[i + 2]
    if (keepOut.some(([x0, x1, z0, z1]) => x > x0 && x < x1 && z > z0 && z < z1)) spots.splice(i, 3)
  }
  // the far rail, open where the tunnel and the dugouts are
  {
    const gaps = [...railGaps].sort((a, b) => a[0] - b[0])
    let from = -fx
    for (const [a, b] of gaps) { if (a > from + 0.5) root.add(fence(from, fz, a, fz, fm)); from = Math.max(from, b) }
    if (fx > from + 0.5) root.add(fence(from, fz, fx, fz, fm))
  }
  const stood = peopleAt(spots, coatsOf(S), rnd)
  if (stood) root.add(stood)

  // floodlight lamps, wherever they ended up
  const lamps: THREE.Mesh[] = []
  root.traverse(o => { if ((o as THREE.Mesh).userData?.lamp) lamps.push(o as THREE.Mesh) })

  // THE PLACE AROUND IT: fields, a lane and a few houses for a club; a town round a
  // stadium; a plaza and the city round the national stadium
  if (L <= 3) {
    for (let i = 0; i < 46; i++) {
      const a = rnd() * Math.PI * 2
      const rx = halfL + 24 + rnd() * 40, rz = halfW + 24 + push + rnd() * 30
      root.add(tree(rnd, Math.cos(a) * rx, Math.sin(a) * rz, 0.9 + rnd() * 0.7))
    }
    for (let i = -3; i <= 3; i++) root.add(telegraphPole(i * 24, fz + 30 + push))
    const wire = new THREE.LineBasicMaterial({ color: '#2a2622', transparent: true, opacity: 0.7 })
    for (const dz of [-0.9, 0.9]) for (let i = -3; i < 3; i++) {
      const pts: THREE.Vector3[] = []
      for (let k = 0; k <= 8; k++) { const t = k / 8; pts.push(new THREE.Vector3(i * 24 + t * 24, 9.2 - Math.sin(Math.PI * t) * 0.9, fz + 30 + push + dz)) }
      root.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wire))
    }
  }
  if (L <= 5) {
    root.add(flat(360, L >= 4 ? 12 : 7, L >= 4 ? '#5d5f61' : '#7d776b', 0, fz + 34 + push, 0.01))
  }
  if (L >= 2 && L <= 3) {
    // the car park off the far corner
    root.add(flat(40, 18, '#8f897c', 48, fz + 20 + push, 0.01))
    const cars = Math.min(24, 6 + Math.round(spec.capacity / 600))
    for (let i = 0; i < cars; i++) {
      const c = car(rnd)
      c.position.set(31 + (i % 8) * 4.4, 0, fz + 14 + push + Math.floor(i / 8) * 6.5)
      c.rotation.y = Math.PI / 2 + (rnd() - 0.5) * 0.1; root.add(c)
    }
  }
  if (L === 4 || L === 5) {
    root.add(flat(70, 20, '#8f897c', -halfL - 40, fz + 16 + push, 0.01))
    for (let i = 0; i < 48; i++) {
      const c = car(rnd)
      c.position.set(-halfL - 72 + (i % 16) * 4, 0, fz + 10 + push + Math.floor(i / 16) * 7)
      c.rotation.y = Math.PI / 2 + (rnd() - 0.5) * 0.1; root.add(c)
    }
  }
  if (L <= 3) {
    for (const [x, z, len, rot] of [[0, -fz - 36, 300, 0], [0, fz + 32 + push, 300, 0], [-halfL - 30, 0, 200, Math.PI / 2], [halfL + 30, 0, 200, Math.PI / 2]] as const) {
      const h = hedge(len, rnd); h.position.set(x, 0, z); h.rotation.y = rot; root.add(h)
    }
    for (let i = 0; i < 7; i++) {
      const h = house(rnd)
      h.position.set(-110 + i * 30 + rnd() * 8, 0, fz + 48 + push + rnd() * 10)
      h.rotation.y = (rnd() - 0.5) * 0.2
      root.add(h)
    }
    for (let i = 0; i < 18; i++) {
      const side = i % 2 ? 1 : -1
      const z = side * (fz + 18 + rnd() * 8) + (side > 0 ? push : 0)
      root.add(tree(rnd, -halfL - 14 + rnd() * (halfL * 2 + 28), z, 0.8 + rnd() * 0.5))
    }
  } else if (L <= 5) {
    // the town: houses on the edge of it for a club stadium, blocks round a big one
    const n = L === 5 ? 20 : 10
    for (let i = 0; i < n; i++) {
      const b = L === 4 && i % 2 ? house(rnd) : block(rnd)
      b.position.set(-150 + i * (300 / n) + rnd() * 6, 0, fz + 52 + push + rnd() * 18)
      root.add(b)
    }
    for (const side of [-1, 1]) for (let i = 0; i < (L === 5 ? 5 : 3); i++) {
      const b = block(rnd)
      b.position.set(side * (halfL + 52 + push * 0.6 + rnd() * 30), 0, -40 + i * 26)
      b.rotation.y = side * Math.PI / 2
      root.add(b)
    }
    for (let i = 0; i < 16; i++) root.add(tree(rnd, -140 + i * 18, fz + 44 + push, 0.7))
  } else {
    // THE NATIONAL STADIUM'S SURROUNDINGS: a wide paved plaza all round, people
    // making their way in, rows of trees, a ring road, then the city and a park
    root.add(flat(270, 220, '#c4bba9', -6, 6, -0.015))   // under the apron, which stays the grass
    root.add(flat(300, 10, '#5d5f61', -6, 122, 0.01), flat(10, 250, '#5d5f61', -148, 6, 0.01))
    const crowdOut: number[] = []
    for (let i = 0; i < 900; i++) {
      // in streams towards the turnstiles, thicker near the bowl
      const a = rnd() * Math.PI * 2, r = 1 + Math.pow(rnd(), 1.6) * 0.4
      const x = Math.cos(a) * (fx + 46) * r, z = Math.sin(a) * (fz + 44) * r
      if (x > fx + 40 || z < -fz - 40) continue   // the camera's side stays quiet
      crowdOut.push(x + (rnd() - 0.5) * 3, 0, z + (rnd() - 0.5) * 3)
    }
    const plaza = peopleAt(crowdOut, coatsOf(S), rnd)
    if (plaza) root.add(plaza)
    for (let i = 0; i < 22; i++) root.add(tree(rnd, -130 + i * 12, fz + 74, 0.75))
    for (let i = 0; i < 12; i++) root.add(tree(rnd, -fx - 72, -60 + i * 12, 0.75))
    // the city: blocks along the far side and behind the far end, taller ones further out
    for (let i = 0; i < 18; i++) {
      const b = block(rnd)
      b.position.set(-170 + i * 19 + rnd() * 5, 0, fz + 100 + rnd() * 30)
      b.scale.y = 1.2 + rnd() * 1.2; root.add(b)
    }
    for (let i = 0; i < 8; i++) {
      const b = block(rnd)
      b.position.set(-fx - 110 - rnd() * 20, 0, -70 + i * 22)
      b.rotation.y = -Math.PI / 2; b.scale.y = 1.1 + rnd() * 1.2; root.add(b)
    }
    // a park on the near side, where the camera looks across it
    for (let i = 0; i < 30; i++) root.add(tree(rnd, -40 + rnd() * 180, -fz - 70 - rnd() * 60, 0.9 + rnd() * 0.5))
  }

  // the boards: one mesh for every face, their frames baked with everything else
  if (ads) root.add(ads.build(mat('#23272c')))

  // one draw per material for everything that never moves
  bake(root)

  const flags: THREE.Mesh[] = [], windows: THREE.Mesh[] = []
  root.traverse(o => {
    if ((o as THREE.Mesh).userData?.flag) flags.push(o as THREE.Mesh)
    if ((o as THREE.Mesh).userData?.window) windows.push(o as THREE.Mesh)
  })
  const tick = (t: number) => {
    ads?.update(t)
    const now = performance.now()
    for (const b of scoreboards) b.tick(now)
  }
  return {
    root, flags, lamps, windows, tunnel, benches,
    setScore: (s: ScoreNow) => { for (const b of scoreboards) b.set(s) },
    // LED boards roll, and a big screen flashes after a try; anything else needs no tick
    tick: (ads && L >= 4) || screenBoard ? tick : null,
    surfaces: { land: land.material as THREE.MeshLambertMaterial, apron: apron.material as THREE.MeshLambertMaterial, pitch: pitch.material as THREE.MeshLambertMaterial, foliage: FOLIAGE, roofs: ROOFS } }
}
