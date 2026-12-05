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

/** HOW BIG THE GROUND IS (owner, 5 Dec: "stadiums go from super basic all the
 *  way up"), from the capacity, so a ground grows when the club extends it. */
export type Tier = 1 | 2 | 3 | 4 | 5
export const tierOf = (capacity: number): Tier =>
  capacity < 3000 ? 1 : capacity < 8000 ? 2 : capacity < 15000 ? 3 : capacity < 30000 ? 4 : 5
/** which end of the ground is nearer the fixed camera (1: the +x end, bottom left on screen) */
const NEAR_END = 1

export const TIER_WORD: Record<Tier, string> = { 1: 'Club field', 2: 'Community ground', 3: 'Club stadium', 4: 'Stadium', 5: 'Big stadium' }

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

const mat = (color: string | number, extra: Partial<THREE.MeshLambertMaterialParameters> = {}) =>
  new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra })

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
  const base = art ? [96, 168, 72] : [Math.round(112 - q * 14), Math.round(158 + q * 8), Math.round(66 + q * 4)]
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

/** a club field's crowd: people stood along the rail, two or three deep, on the grass */
function standing(len: number, fill: number, seat: string, rnd: () => number): THREE.Object3D {
  return crowd(len, 3, 0, 0.7, Math.min(1, fill * 1.2), seat, rnd)
}

/** a little club stand: a few benches under a tin roof, open at the front */
function smallStand(len: number, seat: string, trim: string, fill: number, rnd: () => number): THREE.Group {
  return coveredStand(len, 4, seat, trim, fill, rnd)
}

/** a town block: a plain building with a flat roof, for the city round a big stadium */
function block(rnd: () => number): THREE.Group {
  const grp = new THREE.Group()
  const walls = ['#b9b2a6', '#9aa0a6', '#c9bfae', '#8d8478', '#a8a196']
  const w = 12 + rnd() * 14, d = 10 + rnd() * 10, h = 8 + rnd() * 18
  grp.add(box(w, h, d, mat(walls[Math.floor(rnd() * walls.length)]), 0, 0, 0))
  grp.add(box(w + 0.4, 0.5, d + 0.4, roofOf('#6d6f72'), 0, h, 0))
  // rows of windows on the two faces that show
  const glass = new THREE.MeshLambertMaterial({ color: '#3a4652', emissive: '#ffcf7a', emissiveIntensity: 0.15 })
  for (let y = 3; y < h - 1.5; y += 3.2) {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(w - 2, 1.1), glass); strip.position.set(0, y, -d / 2 - 0.02); strip.rotation.y = Math.PI; strip.userData.window = true; grp.add(strip)
  }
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

/** covered seated stand: rows of seats in the club colour under a sloped roof */
function coveredStand(len: number, rows: number, seat: string, trim: string, fill = 0, rnd: () => number = Math.random, lights = false): THREE.Group {
  const grp = new THREE.Group()
  const seatM = mat(seat), stepM = mat('#a39b8e'), steel = mat('#4d5257'), roofM = roofOf('#8e9399')
  for (let r = 0; r < rows; r++) {
    grp.add(box(len, 0.5 * (r + 1), 0.9, stepM, 0, 0, r * 0.9))
    grp.add(box(len - 0.6, 0.35, 0.4, seatM, 0, 0.5 * (r + 1), r * 0.9 + 0.1))
  }
  const depth = rows * 0.9, h = 0.5 * rows
  grp.add(box(len, h + 4.5, 0.4, mat('#cbc4b8'), 0, 0, depth + 0.2))
  // roof: a thin slab, raised at the back, columns at the front
  const roof = new THREE.Mesh(new THREE.BoxGeometry(len + 1, 0.3, depth + 3), roofM)
  roof.position.set(0, h + 4.2, depth / 2 - 0.8); roof.rotation.x = -0.12
  roof.castShadow = true; roof.receiveShadow = true; grp.add(roof)
  const fascia = box(len + 1, 0.9, 0.2, mat(trim), 0, h + 3.4, -2.2)
  grp.add(fascia)
  // the roof's ribs, so a big roof from above reads as built, not as a grey slab
  const rib = mat('#6f757c')
  for (let i = -len / 2 + 3; i < len / 2; i += 6) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.35, depth + 3), rib)
    r.position.set(i, h + 4.42, depth / 2 - 0.8); r.rotation.x = -0.12; grp.add(r)
  }
  for (let i = -len / 2; i <= len / 2 + 0.01; i += len / 4) grp.add(box(0.25, h + 4, 0.25, steel, i, 0, -1.9))
  if (fill > 0) grp.add(crowd(len - 0.6, rows, 0.5, 0.9, fill, seat, rnd))
  // a big ground lights the pitch from the roof: a strip of lamps along the front edge
  if (lights) for (let i = -len / 2 + 4; i <= len / 2 - 4; i += 9) {
    const lamp = new THREE.Mesh(new THREE.PlaneGeometry(4, 0.7), new THREE.MeshBasicMaterial({ color: '#fff6d8', side: THREE.DoubleSide }))
    lamp.position.set(i, h + 3.2, -2.35); lamp.rotation.x = -0.5; lamp.userData.lamp = true; grp.add(lamp)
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
}

/** the whole ground for one club. The pitch's centre is the origin. */
export function buildGround(spec: GroundSpec): Ground {
  const rnd = rngOf(spec.seed)
  FOLIAGE = []; ROOFS = []           // this ground's own
  const root = new THREE.Group()
  const halfL = FIELD_L / 2 + IN_GOAL, halfW = FIELD_W / 2

  // the land the ground sits on: worn grass, then rougher ground beyond the fence
  const land = new THREE.Mesh(new THREE.PlaneGeometry(420, 420, 1, 1), mat('#a39a55'))
  land.rotation.x = -Math.PI / 2; land.position.y = -0.02; land.receiveShadow = true
  root.add(land)
  const apron = new THREE.Mesh(new THREE.PlaneGeometry((halfL + RUN_OFF) * 2, (halfW + RUN_OFF) * 2), mat('#6a8f3f'))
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
  root.add(fence(-fx, -fz, fx, -fz, fm), fence(-fx, fz, fx, fz, fm), fence(-fx, -fz, -fx, fz, fm), fence(fx, -fz, fx, fz, fm))

  // HOW BIG THE GROUND IS (owner, 5 Dec: "from super basic all the way up"):
  // five steps, by capacity. A club field is a rail, people stood on the grass,
  // a tin-roofed stand and the clubhouse; a community ground adds a covered
  // stand and a terrace; a club stadium terraces behind the posts; a stadium
  // has covered stands on all four sides; a big stadium is a bowl lit from its
  // roofs, in the middle of a town. The near touchline's stand is always low
  // and open, so it never hides the near touchline from the camera.
  const cap = spec.capacity
  const tier = tierOf(cap)
  const fill = spec.fill ?? 0
  const S = spec.seat, T = spec.trim

  // far side (z positive, away from the camera)
  const farRows = [0, 4, 8, 12, 16, 22][tier]
  const farLen = [0, 26, 44, 54, 92, 132][tier]
  const far = tier === 1 ? smallStand(farLen, S, T, fill, rnd) : coveredStand(farLen, farRows, S, T, fill, rnd, tier === 5)
  far.position.set(tier >= 4 ? 0 : tier === 1 ? 8 : 24, 0, fz + 1.5); root.add(far)
  const farDepth = farRows * 0.9 + 3
  if (tier === 1) { const sc = standing(70, fill, S, rnd); sc.position.set(-10, 0, fz + 0.6); root.add(sc) }

  // near side (camera side)
  if (tier === 1) {
    const sc = standing(90, fill, S, rnd); sc.rotation.y = Math.PI; sc.position.set(0, 0, -fz - 0.6); root.add(sc)
  } else {
    const rows = [0, 0, 5, 7, 9, 11][tier], len = [0, 0, 60, 82, 100, 124][tier]
    const near = terrace(len, rows, S, fill * 0.9, rnd)
    near.rotation.y = Math.PI; near.position.set(0, 0, -fz - 1.5); root.add(near)
  }

  // behind the posts
  if (tier === 3) for (const side of [-1, 1]) {
    const t = terrace(FIELD_W * 0.7, 7, S, fill * 0.8, rnd)
    t.rotation.y = side < 0 ? -Math.PI / 2 : Math.PI / 2   // steps rise away from the pitch, facing it
    t.position.set(side * (fx + 1.5), 0, 0); root.add(t)
  }
  if (tier >= 4) for (const side of [-1, 1]) {
    const rows = tier === 5 ? 18 : 10
    // the end nearer the camera is open (no roof), so it never covers the in-goal
    const t = side === NEAR_END
      ? terrace(tier === 5 ? FIELD_W + 14 : FIELD_W * 0.9, tier === 5 ? 12 : 8, S, fill * 0.9, rnd)
      : coveredStand(tier === 5 ? FIELD_W + 14 : FIELD_W * 0.9, rows, S, T, fill * 0.9, rnd, tier === 5)
    t.rotation.y = side < 0 ? -Math.PI / 2 : Math.PI / 2
    t.position.set(side * (fx + 1.5), 0, tier === 5 ? 3 : 0); root.add(t)
  }
  // the clubhouse: by the far stand on a small ground, off behind it on a big one
  if (tier <= 4) {
    const ch = clubhouse(S)
    ch.scale.setScalar(tier === 1 ? 1.2 : 1.5)
    ch.position.set(tier === 4 ? -halfL - 34 : -44, 0, tier === 4 ? fz + 24 : fz + 15); root.add(ch)
  }
  // the scoreboard hut on the bank, in the club colour (a big ground's is on the roof)
  if (tier <= 3) {
    const hut = new THREE.Group()
    hut.add(box(6, 3.2, 3, mat('#3b3f44'), 0, 0, 0), box(6.4, 0.4, 3.4, mat(S), 0, 3.2, 0), box(5, 1.6, 0.1, mat('#1d2226'), 0, 1.2, -1.55))
    hut.position.set(-halfL + 4, 0, fz + 6); hut.rotation.y = Math.PI; root.add(hut)
  }

  // floodlights: short poles at a club field, masts at the corners, roof lights on a bowl
  const lamps: THREE.Mesh[] = []
  if (tier < 5) {
    const h = [0, 13, 18, 22, 30][tier]
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const f = floodlight(h)
      f.position.set(sx * (fx - 1.5), 0, sz * (fz - 1.5))
      f.lookAt(0, 0, 0); f.rotation.x = 0; f.rotation.z = 0
      root.add(f)
    }
  }
  root.traverse(o => { if ((o as THREE.Mesh).userData?.lamp) lamps.push(o as THREE.Mesh) })

  // everything beyond the far stand moves back as the stand grows
  const push = Math.max(0, farDepth - 8)
  // THE PLACE AROUND IT: fields, a lane and a few houses for a club; streets of
  // buildings round a big stadium
  if (tier <= 3) {
    for (let i = 0; i < 46; i++) {
      const a = rnd() * Math.PI * 2
      const rx = halfL + 24 + rnd() * 40, rz = halfW + 24 + push + rnd() * 30
      root.add(tree(rnd, Math.cos(a) * rx, Math.sin(a) * rz, 0.9 + rnd() * 0.7))
    }
    for (let i = -3; i <= 3; i++) root.add(telegraphPole(i * 24, fz + 28 + push))
    const wire = new THREE.LineBasicMaterial({ color: '#2a2622', transparent: true, opacity: 0.7 })
    for (const dz of [-0.9, 0.9]) for (let i = -3; i < 3; i++) {
      const pts: THREE.Vector3[] = []
      for (let k = 0; k <= 8; k++) { const t = k / 8; pts.push(new THREE.Vector3(i * 24 + t * 24, 9.2 - Math.sin(Math.PI * t) * 0.9, fz + 28 + push + dz)) }
      root.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wire))
    }
  }
  const lane = new THREE.Mesh(new THREE.PlaneGeometry(360, tier >= 4 ? 12 : 7), mat(tier >= 4 ? '#5d5f61' : '#7d776b'))
  lane.rotation.x = -Math.PI / 2; lane.position.set(0, 0.01, fz + 32 + push); lane.receiveShadow = true; root.add(lane)
  const park = new THREE.Mesh(new THREE.PlaneGeometry(tier >= 4 ? 70 : 34, 20), mat(tier === 1 ? '#7f8f4a' : '#8f897c'))
  park.rotation.x = -Math.PI / 2; park.position.set(tier >= 4 ? -halfL - 40 : -14, 0.01, fz + 16 + push); park.receiveShadow = true; root.add(park)
  const cars = Math.min(tier >= 4 ? 60 : 26, 6 + Math.round(cap / 900))
  for (let i = 0; i < cars; i++) {
    const c = car(rnd)
    const per = tier >= 4 ? 16 : 8
    c.position.set((tier >= 4 ? -halfL - 72 : -28) + (i % per) * 4, 0, fz + 10 + push + Math.floor(i / per) * 7)
    c.rotation.y = Math.PI / 2 + (rnd() - 0.5) * 0.1
    root.add(c)
  }
  if (tier <= 3) {
    for (const [x, z, len, rot] of [[0, -fz - 36, 300, 0], [0, fz + 30 + push, 300, 0], [-halfL - 30, 0, 200, Math.PI / 2], [halfL + 30, 0, 200, Math.PI / 2]] as const) {
      const h = hedge(len, rnd); h.position.set(x, 0, z); h.rotation.y = rot; root.add(h)
    }
    for (let i = 0; i < 7; i++) {
      const h = house(rnd)
      h.position.set(-110 + i * 30 + rnd() * 8, 0, fz + 46 + push + rnd() * 10)
      h.rotation.y = (rnd() - 0.5) * 0.2
      root.add(h)
    }
    for (let i = 0; i < 18; i++) {
      const side = i % 2 ? 1 : -1
      const z = side * (fz + 16 + rnd() * 8) + (side > 0 ? push : 0)
      root.add(tree(rnd, -halfL - 14 + rnd() * (halfL * 2 + 28), z, 0.8 + rnd() * 0.5))
    }
  } else {
    // the town: blocks along the streets behind the stands, a few street trees
    for (let i = 0; i < (tier === 5 ? 22 : 12); i++) {
      const b = block(rnd)
      b.position.set(-150 + i * (300 / (tier === 5 ? 22 : 12)) + rnd() * 6, 0, fz + 52 + push + rnd() * 18)
      root.add(b)
    }
    for (const side of [-1, 1]) for (let i = 0; i < (tier === 5 ? 6 : 3); i++) {
      const b = block(rnd)
      b.position.set(side * (halfL + 50 + rnd() * 30), 0, -40 + i * 26)
      b.rotation.y = side * Math.PI / 2
      root.add(b)
    }
    for (let i = 0; i < 16; i++) root.add(tree(rnd, -140 + i * 18, fz + 40 + push, 0.7))
  }

  const flags: THREE.Mesh[] = [], windows: THREE.Mesh[] = []
  root.traverse(o => {
    if ((o as THREE.Mesh).userData?.flag) flags.push(o as THREE.Mesh)
    if ((o as THREE.Mesh).userData?.window) windows.push(o as THREE.Mesh)
  })
  return { root, flags, lamps, windows, surfaces: { land: land.material as THREE.MeshLambertMaterial, apron: apron.material as THREE.MeshLambertMaterial, pitch: pitch.material as THREE.MeshLambertMaterial, foliage: FOLIAGE, roofs: ROOFS } }
}
