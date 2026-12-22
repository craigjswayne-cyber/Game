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
import { groundLevel } from '../game/model/facilities'
import { wornLayer } from './mud'
import { K, profileOf, ringPath, straightPath, sweep, endCap, sweptCrowd, peopleAt, seatLetters, seatRows, type CoatAt, type PathPt, type TierSpec, type SeatRow } from './tiers'
import * as DR from './dress'
import { bake } from './bake'
import { makeBoardSet, makeScoreboard, clubSign, tiltFor, type BoardFace, type BoardSet, type Scoreboard, type ScoreNow } from './boards'
import * as PR from './props'
import { bx, snowCap, snowDrift, snowHeap, type Parts } from './props'
import type { FacilityId } from '../game/model'
import { campus, shopFor, shopSize, lounge, loungeSize, buildingSite, towerCrane, CAMPUS_W, CAMPUS_D, noFacilities, styledRailGate, styledTurnstiles, type FacLevels, type Plot, type SiteId } from './facilities'
import { estatePlan, type PlanOut } from './estateplan'
import { kitOf, standKit, STAND_STANDARD, type EstateStyle, type StandKit, type StyleKit } from './style'

export const FIELD_L = 100     // try line to try line
export const FIELD_W = 70
export const IN_GOAL = 8
export const RUN_OFF = 6       // grass between the dead-ball and touch lines and the fence

export interface GroundSpec {
  seed: number
  capacity: number
  seat: string          // home kit colour for seats and flags
  trim: string          // second kit colour
  /** the visiting side's first colour: their supporters' pocket in the away end (level 3 up) */
  away?: string
  /** A TEST (fromgame.ts): the host nation's shirt and second colour. The home crowd
   *  wears them whatever colour the national stadium's seats are, and the visitors'
   *  supporters (away) are spread through the ground as well as massed in the away
   *  end. A Test is always level 6. Absent at a club match. */
  fans?: [string, string]
  /** how full the ground is, 0..1 (matchday crowd); 0 on a training day */
  fill?: number
  /** the state of the grass (pitchTexture) */
  pitch?: PitchState
  /** force the level of the ground (a final or a Test at a neutral venue is 6); otherwise from the capacity */
  level?: Level
  /** the names on the advertising boards (sponsors.ts sponsorsFor); none: the club's own colours */
  sponsors?: string[]
  /** THE CLUB'S ESTATE (facilities.ts): each facility's level, 0 to 5. Absent at a
   *  neutral venue, which has a ground and nothing of anybody's club round it. */
  facilities?: Partial<FacLevels>
  /** what the builders are on (a yes from the board): a facility's plot is a site,
   *  'stadium' (seats being added) puts a crane beside the main stand */
  building?: SiteId | null
  /** facilities to keep apart from the bake so the screen can raise them (the reveal) */
  reveal?: SiteId[]
  /** the club's name and three-letter code (the clubhouse sign, the letters picked out in the seats) */
  name?: string
  code?: string
  /** HOW THE CLUB'S GROUND IS BUILT (style.ts, game/estatestyle.ts): the clubhouse, the
   *  estate's buildings, the gate and the stands in brick, timber or concrete. Looks only.
   *  Absent or 'standard': the ground as built. A neutral venue is always standard. */
  style?: EstateStyle
  /** THE ESTATE PLAN (Infrastructure, owner 6 Dec 2026): the ground in the middle with
   *  every facility on a ring round it (estateplan.ts), for the overhead view only. The
   *  streets, the lanes and the car rows round the ground are left out, and the shop, the
   *  function room, the clubhouse and the training campus stand on the ring instead. */
  plan?: boolean
  /** lighter graphics (device.ts liteOn): the plan plants fewer trees and leaves out the
   *  soft shade under them (estateland.ts). The one quality flag the setting drives. */
  lite?: boolean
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
// ONE LADDER (owner, 5 Dec: yes to the 3D following the Infrastructure pips):
// the ground's level is the game's own groundLevel (0 to 5 pips, from
// GROUND_TIERS 1,500 / 3,000 / 6,000 / 9,000 / 15,000 / 32,000 seats) plus one,
// so a stand bought on that screen moves the pips and the 3D ground together
export const tierOf = (capacity: number): Level => (groundLevel(capacity) + 1) as Level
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
/** THE STANDS RISE WITH THE GROUND (bug audit, 6 Dec 2026). Every stand,
 *  terrace and shed, and the letters in the seats, carries the reveal's
 *  'stadium' tag (userData.fac), so when a bought stand lifts the ground a
 *  level the estate view raises the whole of the new ground out of the grass
 *  as it does a facility. `stand` tells them from the builders' crane, which
 *  wears the same tag while the work is on. */
const standTag = <T extends THREE.Object3D>(o: T): T => { o.userData.fac = 'stadium'; o.userData.stand = true; return o }
const mat = (color: string | number, extra?: Partial<THREE.MeshLambertMaterialParameters>) => {
  if (extra) return new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra })
  let m = MATS.get(color)
  if (!m) { m = new THREE.MeshLambertMaterial({ color, flatShading: true }); m.userData.paint = true; MATS.set(color, m) }
  return m
}
/** one lamp glass for the whole ground: the light turns every lamp on with the tagged few */
let LAMP = new THREE.MeshBasicMaterial({ color: '#fff6d8', side: THREE.DoubleSide })

// WHAT THE SEASON CHANGES (owner, 5 Dec: "different seasons ... snow? summer?
// winter?"): every leaf and every roof is drawn from these, so the light can
// turn the trees, hedges and roofs with the time of year without a rebuild.
let FOLIAGE: THREE.MeshLambertMaterial[] = [], ROOFS: THREE.MeshLambertMaterial[] = []
const leaf = (color: string) => { const m = mat(color); m.userData.base = color; FOLIAGE.push(m); return m }
const roofOf = (color: string) => { const m = mat(color); if (!m.userData.base) { m.userData.base = color; ROOFS.push(m) }; return m }
/** the snow that lies on things: one material for every drift, heap and cap (shown by Ground.setSnow) */
const snowMat = () => new THREE.MeshLambertMaterial({ color: '#f6f9fc', flatShading: true, side: THREE.DoubleSide })
let SNOW = snowMat()
/** the glazing in the stand roofs (both sides drawn: the swept bands wind either way round) */
const roofLight = () => { const m = new THREE.MeshLambertMaterial({ color: '#c4ccd2', flatShading: true, side: THREE.DoubleSide }); m.userData.base = '#c4ccd2'; ROOFS.push(m); return m }
let RLIGHT = new THREE.MeshLambertMaterial()
/** the shared materials the props in props.ts draw from (set up afresh for each ground) */
let P!: Parts
/** this ground's style (style.ts): the stands' colours, and the kit for the gate and the turnstiles (null: as built) */
let SK: StandKit = STAND_STANDARD
let STY: StyleKit | null = null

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

  // a wet, heavy pitch is darker and duller all over before any of it goes to mud
  if (mud > 0.05) { g.fillStyle = `rgba(36,44,22,${mud * 0.22})`; g.fillRect(0, 0, c.width, c.height) }
  // WEAR AND MUD (mud.ts, owner 6 Dec: "muddy pitch needs more work"): the grass
  // thinning and the soil showing through where the game is played, ragged at the
  // edges, dark and wet in the mud, standing water in the worst of it
  const worn = wornLayer({ wear, mud })
  if (worn) { g.imageSmoothingEnabled = true; g.drawImage(worn.overlay, 0, 0, c.width, c.height); worn.scars(g, PX) }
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
  // the lines where they cross the mud: smeared, half their paint showing
  if (worn) { g.globalAlpha = 0.5; g.drawImage(worn.overlay, 0, 0, c.width, c.height); g.globalAlpha = 1 }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  // and where the wet shines: in the mud and the puddles, not on the grass
  if (worn?.sheen) tex.userData.sheen = new THREE.CanvasTexture(worn.sheen)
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
  TREES.push(x, z, scale)
  return grp
}
/** where every tree stands (x, z, scale), for the leaves under them in autumn */
let TREES: number[] = []

/** THE CROWD: people as tiny blocks on each step, in club colours and coats,
 *  as one instanced mesh so a full stand costs one draw. fill is 0..1. */
function crowd(len: number, rows: number, stepH: number, stepD: number, fill: number, seat: string, rnd: () => number, pocket?: Pocket): THREE.InstancedMesh {
  const per = Math.floor(len / 0.75)
  const max = per * rows
  // nobody sees the soles of the crowd's feet
  const geo = new THREE.BoxGeometry(0.42, 0.9, 0.36), idx = Array.from(geo.index!.array); idx.splice(18, 6); geo.setIndex(idx)
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ flatShading: true }), max)
  const coats = coatsOf(seat)
  const m = new THREE.Matrix4(), c = new THREE.Color()
  // which instances are the visitors' (crowd.ts: they stay when the home fans drift away)
  const away = pocket ? new Uint8Array(max) : null
  let n = 0
  for (let r = 0; r < rows; r++) for (let i = 0; i < per; i++) {
    if (rnd() > fill) continue
    const x = -len / 2 + 0.4 + i * 0.75 + (rnd() - 0.5) * 0.2
    // the away pocket: a block of the visitors' colours at one end, thinning at its edge
    const f = (x + len / 2) / len
    const list = pocket && f > pocket.from && f < pocket.to && (f > pocket.from + 0.03 && f < pocket.to - 0.03 || i % 2) ? pocket.coats : coats
    m.makeTranslation(x, stepH * (r + 1) + 0.45, r * stepD + 0.35)
    if (away && list === pocket!.coats) away[n] = 1
    mesh.setMatrixAt(n, m); mesh.setColorAt(n, c.set(list[Math.floor(rnd() * list.length)])); n++
  }
  mesh.count = n
  mesh.userData.away = away
  mesh.castShadow = false; mesh.receiveShadow = true
  mesh.userData.crowd = true
  return mesh
}

/** the away supporters in a stand: from and to, 0..1 along its length, and the coats they wear */
interface Pocket { from: number; to: number; coats: string[] }

/** stepped open terrace along one side, rows = how many steps */
function terrace(len: number, rows: number, colour: string, fill = 0, rnd: () => number = Math.random, pocket?: Pocket): THREE.Group {
  const grp = new THREE.Group()
  standTag(grp)
  const conc = mat('#b8ab98'), crush = mat('#d9d2c4')
  for (let r = 0; r < rows; r++) {
    grp.add(box(len, 0.45 * (r + 1), 0.9, r % 2 ? conc : crush, 0, 0, r * 0.9))
    // snow lying along the front edge of every step
    grp.add(snowCap(P, len - 0.4, 0.3, 0, 0.45 * (r + 1), r * 0.9 - 0.28, 0.1))
  }
  // a back wall in the club colour, so the ground is theirs
  grp.add(box(len, 0.45 * rows + 1.2, 0.3, mat(colour), 0, 0, rows * 0.9 + 0.1))
  grp.add(snowCap(P, len, 0.35, 0, 0.45 * rows + 1.2, rows * 0.9 + 0.1, 0.14))
  // crush barriers
  for (let i = -len / 2 + 3; i < len / 2; i += 6) grp.add(box(0.1, 1, 0.1, mat('#6f6a63'), i, 0.45 * 3, 2.7))
  // a snowy bank heaped against the front wall, where the stewards shovelled it
  grp.add(snowDrift(P, -len / 2 + 1, -1.1, len / 2 - 1, -1.1, 1.2, 0.45))
  if (fill > 0) grp.add(crowd(len, rows, 0.45, 0.9, fill, colour, rnd, pocket))
  return grp
}

/** covered seated stand: rows of seats in the club colour under a sloped roof.
 *  roof false: an open seated stand (the side nearer the camera); seats false:
 *  a covered terrace, people standing on bare steps. The roof has its ribs,
 *  rooflights and a gutter, a big one a lighting gantry under its front edge;
 *  the back is clad and a stair tower stands at each end. */
function coveredStand(len: number, rows: number, seat: string, trim: string, fill = 0, rnd: () => number = Math.random, lights = false,
  opts: { roof?: boolean; seats?: boolean; boxes?: number; pocket?: Pocket } = {}): THREE.Group {
  const grp = new THREE.Group()
  standTag(grp)
  const roofed = opts.roof !== false, seated = opts.seats !== false
  const seatM = mat(seat), stepM = mat(seated ? '#a39b8e' : '#b8ab98'), stepM2 = mat('#d9d2c4'), steel = mat('#4d5257')
  for (let r = 0; r < rows; r++) {
    grp.add(box(len, 0.5 * (r + 1), 0.9, seated || r % 2 ? stepM : stepM2, 0, 0, r * 0.9))
    if (seated) grp.add(box(len - 0.6, 0.35, 0.4, seatM, 0, 0.5 * (r + 1), r * 0.9 + 0.1))
    // snow on the front edge of each step (and on the empty seats)
    grp.add(snowCap(P, len - 0.6, seated ? 0.45 : 0.3, 0, 0.5 * (r + 1) + (seated ? 0.35 : 0), r * 0.9 + (seated ? 0.1 : -0.28), 0.1))
  }
  const depth = rows * 0.9, h = 0.5 * rows
  const wallH = h + (roofed ? 4.5 : 1.2)
  grp.add(box(len, wallH, 0.4, roofed ? mat(SK.back) : mat(seat), 0, 0, depth + 0.2))
  // the side walls, so the stand reads as built, not as a slice
  for (const sx of [-1, 1]) grp.add(box(0.4, h + (roofed ? 4.5 : 1), depth + 0.6, mat(SK.side), sx * (len / 2 + 0.2), 0, depth / 2 - 0.1))
  // THE BACK: profiled cladding (upright ribs), a band in the club colour along the top
  if (len >= 25) {
    const rib = mat(SK.rib)
    for (let x = -len / 2 + 1; x < len / 2; x += SK.ribStep) grp.add(bx(SK.ribW, wallH - 0.4, 0.14, rib, x, 0.2, depth + 0.46))
    grp.add(bx(len, 0.7, 0.12, mat(trim), 0, wallH - 1.1, depth + 0.48))
    // stair towers at the ends (and the middle of a long one), up to the back of the top row
    const tx = len >= 80 ? [-len / 2 + 3, 0, len / 2 - 3] : [-len / 2 + 2.5, len / 2 - 2.5]
    for (const x of tx) { const t = PR.stairTower(P, 4, 3.6, Math.max(4, wallH - 1.2), SK.tower); t.position.set(x, 0, depth + 2.3); t.rotation.y = Math.PI; grp.add(t) }
  }
  if (!roofed) grp.add(snowCap(P, len, 0.45, 0, wallH, depth + 0.2, 0.14))
  if (roofed) {
    // the roof as one group, raised at the back: slab, ribs, rooflights, gutter, and its snow
    const D = depth + 3
    const roofG = new THREE.Group(); roofG.position.set(0, h + 4.2, depth / 2 - 0.8); roofG.rotation.x = -0.12; grp.add(roofG)
    const slab = new THREE.Mesh(new THREE.BoxGeometry(len + 1, 0.3, D), roofOf(SK.roof))
    slab.castShadow = true; slab.receiveShadow = true; roofG.add(slab)
    // the roof's ribs, so a big roof from above reads as built, not as a grey slab
    const ribM = mat('#6f757c'), lightM = RLIGHT
    for (let i = -len / 2 + 3; i < len / 2; i += 6) {
      roofG.add(bx(0.5, 0.35, D, ribM, i, 0.08, 0))
      // rooflights between the ribs: pale panels of glazing in the sheeting
      if (i + 3 < len / 2 - 1) roofG.add(bx(1.6, 0.06, D * 0.32, lightM, i + 3, 0.14, -D * 0.12, false))
    }
    // the gutter along the back, and the fascia in the trim colour along the front
    roofG.add(bx(len + 1.2, 0.45, 0.45, steel, 0, -0.2, D / 2 + 0.1))
    grp.add(box(len + 1, 0.9, 0.2, mat(trim), 0, h + 3.4, -2.2))
    // snow: a cornice along the front edge, snow piled in the gutter, a skin over the sheeting
    roofG.add(snowDrift(P, -len / 2, -D / 2 + 0.7, len / 2, -D / 2 + 0.7, 1.4, 0.45, 0.15))
    roofG.add(snowDrift(P, -len / 2, D / 2 - 0.2, len / 2, D / 2 - 0.2, 1.2, 0.5, 0.15))
    roofG.add(snowCap(P, len + 0.8, D - 0.6, 0, 0.2, 0, 0.1))
    for (let i = -len / 2; i <= len / 2 + 0.01; i += len / Math.max(2, Math.round(len / 16))) grp.add(box(0.25, h + 4, 0.25, steel, i, 0, -1.9))
    // a big stand carries a lighting gantry under the front of its roof
    if (len >= 60 && !lights) {
      grp.add(bx(len - 6, 0.45, 0.45, steel, 0, h + 3.0, -1.4))
      for (let x = -len / 2 + 5; x < len / 2 - 4; x += 6) {
        const l = bx(1.0, 0.5, 0.12, LAMP, x, h + 2.45, -1.65, false); l.rotation.x = -0.6; grp.add(l)
      }
    }
  }
  // HOSPITALITY (facilities.ts): a row of glazed boxes across the back of the stand,
  // under the roof, longer with every level; the back two rows give way to them
  const hosp = roofed ? Math.max(0, Math.min(5, Math.round(opts.boxes ?? 0))) : 0
  if (hosp > 0) {
    const lb = Math.min(len - 6, len * (0.2 + 0.14 * hosp)), bd = 1.9
    const boxes = new THREE.Group(); boxes.userData.fac = 'hospitality'
    boxes.add(bx(lb, 2.7, bd, mat('#d8d2c6'), 0, h, depth - bd / 2))
    boxes.add(PR.glassPane(P, lb - 0.6, 1.7, 0, h + 1.35, depth - bd - 0.03))
    for (let x = -lb / 2; x <= lb / 2 + 0.01; x += lb / Math.max(2, Math.round(lb / 3.2))) boxes.add(bx(0.16, 2.7, 0.16, mat(trim), x, h, depth - bd - 0.06))
    boxes.add(bx(lb + 0.2, 0.35, 0.16, mat(seat), 0, h + 2.45, depth - bd - 0.1))
    grp.add(boxes)
  }
  if (fill > 0) grp.add(crowd(len - 0.6, hosp > 0 ? Math.max(1, rows - 2) : rows, 0.5, 0.9, fill, seat, rnd, opts.pocket))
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

/** the floodlights' glass: one material for every lamp face on every pylon, so the
 *  light turns them all on together and the faces fold into one draw */
let FLOOD = new THREE.MeshBasicMaterial({ color: '#fff6d8' })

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

/** a hedge line: a row of low lumpy blocks, with snow along its top. gaps: [from, to] along it left open (a gate) */
function hedge(len: number, rnd: () => number, gaps: [number, number][] = []): THREE.Group {
  const grp = new THREE.Group()
  const m = [leaf('#4a6a2e'), leaf('#56763a')]
  m.forEach(x => { x.userData.hedge = true })
  for (let x = -len / 2; x < len / 2; x += 2.2) {
    if (gaps.some(([a, b]) => x + 1.2 > a && x - 1.2 < b)) continue
    const h = 1.2 + rnd() * 0.6
    const z = (rnd() - 0.5) * 0.3
    grp.add(box(2.4, h, 1.8, m[Math.floor(rnd() * 2)], x, 0, z), snowCap(P, 2.2, 1.5, x, h, z, 0.2))
  }
  return grp
}

export interface Surfaces {
  land: THREE.MeshLambertMaterial; apron: THREE.MeshLambertMaterial
  /** Phong, so wet grass can catch the sun and the floodlights (light.ts sets the shine) */
  pitch: THREE.MeshPhongMaterial
  foliage: THREE.MeshLambertMaterial[]; roofs: THREE.MeshLambertMaterial[]
}

export interface Ground {
  root: THREE.Group
  /** the surfaces the weather and the season change */
  surfaces: Surfaces
  flags: THREE.Mesh[]
  lamps: THREE.Mesh[]
  windows: THREE.Mesh[]
  /** SNOW LYING (owner, 5 Dec: "piles of snow in the corners and on the roof of stands"):
   *  show or hide the heaps in the corners, the banks along the lines and the fence,
   *  the snow on the stand roofs, gutters and steps, on the cars and the props.
   *  Hidden when built; the caller shows it with the snowy look. */
  setSnow: (on: boolean) => void
  /** what lies on the ground with the look: fallen leaves in autumn, frost on the car roofs at a winter dusk */
  setLook?: (look: string) => void
  /** how hard it is raining now, 0..1: the umbrellas go up at the club grounds (the view may call it from setRain) */
  setRain?: (r: number) => void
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
  /** where each facility stands, in ground metres (for a tap on the estate view) */
  plots: Plot[]
  /** the pieces kept apart for the reveal (spec.reveal), each in its own group
   *  standing on y 0, so the screen can raise it; the pitch's reveal is the pitch itself */
  reveals: { id: SiteId; obj: THREE.Object3D }[]
  /** THE WAYS IN (the Home scene's matchday crowd): every path the ground has people
   *  walking along, from (x1, z1) to (x2, z2), `spread` metres wide, in ground metres */
  approaches: { x1: number; z1: number; x2: number; z2: number; spread: number }[]
  /** the level the ground was built at */
  level: Level
  /** THE ESTATE PLAN (spec.plan): how far the whole plan reaches and how far the ground in
   *  the middle of it does, in ground metres */
  plan?: PlanOut
}


// ---------------------------------------------------------------------------
// THE THINGS ROUND THE PITCH, small club to big stadium

/** a home crowd: mostly the club's colours (shirts, scarves), the rest in winter coats */
const coatsOf = (seat: string, trim?: string) => [seat, seat, seat, seat, trim ?? seat, '#2c3440', '#5a4a3a', '#7d8a94', '#e6e1d6', '#3d4f3a', '#8a3a2e']
/** A TEST CROWD: mostly the host nation's shirts, a share of the visitors' in theirs
 *  spread through it, and fewer coats than a winter club crowd (a Test is dressed for) */
const testCoats = (fans: [string, string], away?: string) =>
  [fans[0], fans[0], fans[0], fans[0], fans[0], fans[0], fans[1], fans[1], ...(away ? [away, away] : []), '#2c3440', '#5a4a3a', '#7d8a94', '#e6e1d6']
/** the visitors' pocket: their colour, and coats */
const awayCoats = (away: string) => [away, away, away, away, '#2c3440', '#5a4a3a', '#e6e1d6']
/** the lit glass of every window that is not the clubhouse's own */
let GLASS = new THREE.MeshLambertMaterial({ color: '#3a4652', emissive: '#ffcf7a', emissiveIntensity: 0.3, side: THREE.DoubleSide })
/** the clubhouse's own warm glass: the bar's windows glow at every hour */
let CLUBLIT = new THREE.MeshLambertMaterial({ color: '#ffd58a', emissive: '#ffb347', emissiveIntensity: 0.45 })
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
  g.add(snowCap(P, W, D, 0, 2.98, -0.1, 0.14))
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
function teaHut(seat: string, rnd: () => number, open = true): THREE.Group {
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
  // the queue only on a day people come (an empty ground's hut has nobody at its hatch)
  const q = open ? peopleAt(spots, coatsOf(seat), rnd) : null; if (q) g.add(q)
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
  /** HOSPITALITY: whether the boxes at this point are glazed (the rest is a plain fascia) */
  glazed?: (i: number) => boolean
  /** the away supporters' pocket, by where a seat is */
  coatAt?: CoatAt
  /** what the crowd wears, where it is not the seats' colours (a Test: testCoats) */
  coats?: string[]
}
interface SweptOut {
  group: THREE.Group; edge: { x: number; z: number; nx: number; nz: number; y: number; w: number }[]
  /** along the front of the boxes, where an LED ribbon can run: its top, and whether there is room for one */
  ribbon: (BoardFace & { y: number; ok: boolean })[]
}

function sweptStand(o: Swept): SweptOut {
  const group = new THREE.Group()
  // a stand is the ground itself, raised with the level (standTag)
  standTag(group)
  const profs = o.path.map((_, i) => profileOf(o.spec(i)))
  const kinds = profs[0].kinds
  // which strips belong to the upper tier, so it can take its own colour
  const upperFrom = 2 + 2 * o.spec(0).lowerMax + 1
  const col: Record<number, string> = { [K.Wall]: SK.wall, [K.Riser]: '#a39b8e', [K.Seat]: o.seat, [K.Fascia]: o.trim, [K.Back]: SK.swBack }
  const bodyM = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide })
  const body = new THREE.Mesh(sweep(o.path, i => profs[i].pts, j => kinds[j] + (j >= upperFrom && kinds[j] === K.Seat ? 10 : 0),
    k => k === 12 ? (o.upperSeat ?? o.seat) : col[k], o.closed), bodyM)
  body.castShadow = true; body.receiveShadow = true; group.add(body)
  if (!o.closed) for (const i of [0, o.path.length - 1]) {
    const cap = new THREE.Mesh(endCap(o.path[i], profs[i].pts, SK.side), bodyM); cap.castShadow = true; group.add(cap)
  }
  // the boxes: a band of lit glass between the tiers
  const glass = new THREE.Mesh(sweep(o.path, i => {
    const [d, y0, y1] = profs[i].boxes
    return y1 - y0 > 1.6 && (o.glazed?.(i) ?? true) ? [[d - 0.06, y0 + 0.7], [d - 0.06, y1 - 0.6]] : [[d, y0], [d, y0]]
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
  const steel = mat('#5d6369'), finM = o.fins ? mat(SK.fins ?? o.fins) : null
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
  // THE ROOF'S DETAIL: two bands of rooflights in the sheeting and a gutter along the back
  const along = (i: number, f: number, up: number): [number, number] => {
    const r = roofPts(i)
    return [r[2][0] + (r[3][0] - r[2][0]) * f, r[2][1] + (r[3][1] - r[2][1]) * f + up]
  }
  const roofed = (i: number) => W[i] > 4
  const flatAt = (i: number): [number, number] => [profs[i].top[0], profs[i].top[1]]
  for (const [f0, f1] of [[0.22, 0.34], [0.58, 0.7]]) {
    const band = new THREE.Mesh(sweep(o.path, i => roofed(i) ? [along(i, f0, 0.06), along(i, f1, 0.06)] : [flatAt(i), flatAt(i)],
      () => 0, () => '#ffffff', o.closed), RLIGHT)
    band.receiveShadow = true; group.add(band)
  }
  const gutter = new THREE.Mesh(sweep(o.path, i => {
    const [dT, yT] = profs[i].top
    if (W[i] < 0.3) return [[dT, yT], [dT, yT], [dT, yT], [dT, yT]]
    return [[dT - 0.1, yT + 0.35], [dT + 0.4, yT + 0.35], [dT + 0.4, yT + 1.0], [dT - 0.1, yT + 1.0]]
  }, () => 0, () => '#ffffff', o.closed, true), steel)
  gutter.castShadow = true; group.add(gutter)
  // stair towers against the back, at the ends of a straight stand and every so often round a bowl
  const towerAt = o.closed ? o.path.map((_, i) => i).filter(i => i % 9 === 4) : [0, o.path.length - 1]
  for (const i of towerAt) {
    const p = o.path[i], [dT, yT] = profs[i].top
    if (yT < 6) continue
    const t = PR.stairTower(P, 4.5, 4, yT * 0.8, SK === STAND_STANDARD ? '#cfc8bb' : SK.tower)
    t.position.set(p.x + p.nx * (dT + 2.9), 0, p.z + p.nz * (dT + 2.9)); t.rotation.y = Math.atan2(-p.nx, -p.nz) + Math.PI
    group.add(t)
  }
  // SNOW: a cornice along the roof's front edge, a drift in the gutter, and a line along
  // the front edge of every row (where it settles on the step in front of the seats)
  const snowSweep = (prof: (i: number) => [number, number][], closedProfile = false) => {
    const m = new THREE.Mesh(sweep(o.path, prof, () => 0, () => '#ffffff', o.closed, closedProfile), SNOW)
    m.userData.snow = true; m.receiveShadow = true; group.add(m)
  }
  snowSweep(i => {
    if (!roofed(i)) return [flatAt(i), flatAt(i), flatAt(i)]
    const a = along(i, 0.02, 0.02), b = along(i, 0.12, 0.02)
    return [a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.4], b]
  }, true)
  snowSweep(i => {
    const [dT, yT] = profs[i].top
    if (W[i] < 0.3) return [[dT, yT], [dT, yT], [dT, yT]]
    return [[dT - 1.4, yT + 0.95], [dT - 0.1, yT + 1.45], [dT - 0.1, yT + 0.92]]
  }, true)
  profs[0].kinds.forEach((k, j) => {
    if (k !== K.Seat) return
    snowSweep(i => {
      const [d0, y0] = profs[i].pts[j], [d1] = profs[i].pts[j + 1]
      if (d1 - d0 < 0.2) return [[d0, y0], [d0, y0]]
      return [[d0 + 0.02, y0 + 0.05], [d0 + 0.32, y0 + 0.05]]
    })
  })
  const people = sweptCrowd(o.path, i => profs[i], o.closed, o.fill, o.coats ?? coatsOf(o.seat, o.trim), o.rnd, o.spacing ?? 0.8, o.coatAt)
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
function railGate(seat: string): THREE.Group {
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

/** two texels, light and dark, for the mowing bands outside the lines */
function stripes(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 2; c.height = 1
  const g = c.getContext('2d')!
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 1, 1); g.fillStyle = '#e6eadc'; g.fillRect(1, 0, 1, 1)
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearFilter
  t.colorSpace = THREE.SRGBColorSpace
  return t
}
/** lay a flat plane's texture by ground metres along x: one light and one dark band every 20 m, from the try line's in-goal edge */
function worldStripes(m: THREE.Mesh, halfL: number) {
  const pos = m.geometry.attributes.position, uv = m.geometry.attributes.uv
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + halfL) / 20, 0.5)
  uv.needsUpdate = true
}

/** the height of a covered stand's roof (coveredStand, rows deep) 1.3 m back from its
 *  front edge, where the TV gantry's deck sits */
const roofFront = (rows: number) => 0.5 * rows + 4.2 + Math.sin(0.12) * (-1.3 - (rows * 0.9 / 2 - 0.8)) + 0.1

/** the whole ground for one club. The pitch's centre is the origin. */
export function buildGround(spec: GroundSpec): Ground {
  const rnd = rngOf(spec.seed)
  // this ground's own materials
  FOLIAGE = []; ROOFS = []; MATS = new Map()
  LAMP = new THREE.MeshBasicMaterial({ color: '#fff6d8', side: THREE.DoubleSide })
  GLASS = new THREE.MeshLambertMaterial({ color: '#3a4652', emissive: '#ffcf7a', emissiveIntensity: 0.3, side: THREE.DoubleSide })
  SNOW = snowMat(); RLIGHT = roofLight()
  SK = standKit(spec.style); STY = kitOf(spec.style)
  CLUBLIT = new THREE.MeshLambertMaterial({ color: '#ffd58a', emissive: '#ffb347', emissiveIntensity: 0.45 })
  FLOOD = new THREE.MeshBasicMaterial({ color: '#fff6d8' }); TREES = []
  const root = new THREE.Group()
  const halfL = FIELD_L / 2 + IN_GOAL, halfW = FIELD_W / 2

  // the land the ground sits on: worn grass, then rougher ground beyond the fence
  const land = new THREE.Mesh(new THREE.PlaneGeometry(560, 560, 1, 1), new THREE.MeshLambertMaterial({ color: '#a39a55', flatShading: true }))
  land.rotation.x = -Math.PI / 2; land.position.y = -0.02; land.receiveShadow = true
  root.add(land)
  const apron = new THREE.Mesh(new THREE.PlaneGeometry((halfL + RUN_OFF) * 2, (halfW + RUN_OFF) * 2), new THREE.MeshLambertMaterial({ color: '#6a8f3f', flatShading: true }))
  apron.rotation.x = -Math.PI / 2; apron.position.y = -0.01; apron.receiveShadow = true
  root.add(apron)
  // THE MOWING STRIPES carry on past the lines into the run-off, in step with the pitch's
  // ten-metre bands, as a groundsman mows it: the whole surround cut in one go
  ;(apron.material).map = stripes()
  worldStripes(apron, halfL)
  P = { mat, leaf, roofOf, glass: GLASS, lamp: LAMP, snow: SNOW, grass: apron.material }

  const pitch = new THREE.Mesh(new THREE.PlaneGeometry(halfL * 2, halfW * 2),
    new THREE.MeshPhongMaterial({ map: pitchTexture(spec.pitch ?? { quality: 3, surface: 'grass', wear: 0.2, mud: 0 }), emissive: '#2a3a10', emissiveIntensity: 0.55, specular: '#000000', shininess: 26 }))
  pitch.rotation.x = -Math.PI / 2; pitch.receiveShadow = true
  // a muddy pitch shines in its mud and its puddles, not on its grass (light.ts sets how much)
  {
    const pm = pitch.material, sheen = pm.map?.userData.sheen as THREE.Texture | undefined
    if (sheen) { pm.specularMap = sheen; pm.userData.mud = spec.pitch?.mud ?? 0 }
  }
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
  // THE AWAY END (level 3 up): the visitors' supporters in a block of their own colours,
  // in the corner of the far end nearest the near touchline (top right of the picture)
  const AWAY = spec.away && L >= 3 ? awayCoats(spec.away) : null
  // the crowd's clothes: the seats' colours at a club, the two nations' at a Test
  const CROWD = spec.fans ? testCoats(spec.fans, spec.away) : coatsOf(S, T)
  const endPocket: Pocket | undefined = AWAY ? { from: 0.02, to: 0.3, coats: AWAY } : undefined
  /** where the TV gantry sits on the main stand's roof (level 3 up): its deck's centre, ground metres */
  let gantry: { x: number; y: number; z: number; w: number } | null = null
  // THE ESTATE (facilities.ts). A club's own levels; a neutral venue has no campus,
  // only the shop and the hospitality a ground of its size would have.
  const club = !!spec.facilities
  const F: FacLevels = club ? { ...noFacilities(), ...spec.facilities }
    : { ...noFacilities(), shop: [0, 0, 2, 3, 4, 5, 5][L], hospitality: [0, 0, 0, 2, 3, 4, 5][L] }
  const site = spec.building ?? null
  // THE ESTATE PLAN: the ground alone in the middle, its facilities on the ring (estateplan.ts)
  const PLAN = !!spec.plan && club
  const plots: Plot[] = []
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
  /** a facility's piece at (x, z), tagged for the reveal, its plot noted, the builders round it if they are on it */
  const facAt = (id: FacilityId, o: THREE.Object3D, x: number, z: number, ry: number, w: number, d: number, crane = true) => {
    const holder = new THREE.Group(); holder.userData.fac = id
    holder.add(o)
    if (site === id) holder.add(buildingSite(P, Math.max(10, w), Math.max(8, d), S, crane))
    add(holder, x, z, ry)
    const turned = Math.abs(Math.sin(ry)) > 0.7
    plots.push({ id, x, z, w: turned ? d : w, d: turned ? w : d, built: true })
    return holder
  }
  /** the main stand's boxes: their plot, and the builders behind the stand while they go in */
  const facStand = (stand: THREE.Object3D, len: number, rows: number) => {
    const z = stand.position.z + rows * 0.9
    if (PLAN) return
    plots.push({ id: 'hospitality', x: 0, z, w: len * 0.6, d: 6 })
    if (site === 'hospitality') { const h = new THREE.Group(); h.userData.fac = 'hospitality'; h.add(buildingSite(P, len * 0.5, 6, S, true)); add(h, 0, z + 6) }
  }
  /** the club shop at its level (nothing at nought); its plot reserved */
  const shopAt = (x: number, z: number, ry = 0) => {
    const [w, d] = shopSize(F.shop)
    if (PLAN || (!w && site !== 'shop')) return false
    facAt('shop', shopFor(P, F.shop, S, T, spec.style), x, z, ry, Math.max(w, 8), Math.max(d, 6))
    return w > 0
  }
  /** the function room beside the clubhouse (hospitality at a club ground) */
  const loungeAt = (x: number, z: number) => {
    const w = loungeSize(F.hospitality)
    if (PLAN || (!w && site !== 'hospitality')) return
    facAt('hospitality', lounge(P, F.hospitality, S, T, spec.style), x - w / 2, z, 0, Math.max(w, 8), 9)
  }
  const masts = (h: number, at: [number, number][]) => {
    // each pylon built the way a club of this size builds them (dress.ts), its lamps to the pitch
    for (const [x, z] of at) { const f = DR.floodMast(P, h, L, FLOOD); f.position.set(x, 0, z); f.rotation.y = Math.atan2(-x, -z); root.add(f) }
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
    // far touchline is seen nearly edge on and its name is a sliver. Every board leans
    // back by the same rule (tiltFor, boards.ts) until it faces the camera square on:
    // the far touchline's lie back further (the camera looks along them), the ones
    // behind the far posts stand straighter (it looks at them). Both stay inside the
    // fence, clear of the touchline and the dead-ball line.
    const h = 3.2   // bigger, so the names carry (owner, 5 Dec)
    const side = tiltFor(0, -1), end = tiltFor(1, 0)
    // the far touchline: from in-goal to in-goal, their feet 1.6 m off the touchline
    ads.run(-halfL + 2, halfW + 1.6, halfL - 2, halfW + 1.6, 0, -1, h, 0.05, side, s => Math.abs(s - (halfL - 2)) < 16.5)
    // behind the far posts, their feet 1.8 m behind the dead-ball line
    ads.run(-halfL - 1.8, halfW - 3, -halfL - 1.8, -halfW + 3, 1, 0, h, 0.05, end)
  }
  /** a few hand-painted boards on legs along the far rail (and the far end), a village club's */
  const painted = (xs: number[], ends: number[]) => {
    if (!ads) return
    let row = 0
    // a sponsor's banner on a frame propped against the rail, leant back to face the camera
    const side = tiltFor(0, -1), end = tiltFor(1, 0)
    // a little bigger than a real one (owner, 5 Dec: the left side has to read)
    for (const x of xs) ads.panel(x, fz - 2.8, 0, -1, 18, 2.25, 0.1, row++, side)
    for (const z of ends) ads.panel(-fx + 2.6, z, 1, 0, 18, 2.25, 0.1, row++, end)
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
    add(STY ? styledRailGate(P, STY, S) : railGate(S), gx, fz)
    for (let i = 0; i < pts.length - 1 && !PLAN; i++) root.add(strip(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], 2.2, '#b9ab90'))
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

  // THE CLUB GROUNDS AT PHONE SIZE (6 Dec, second detail pass): what reads from the
  // camera at a club ground is scale and grouping, not more small props. Drawn from a
  // stream of their own, so the rest of the ground keeps its layout.
  const cr = rngOf(spec.seed ^ 0xc1ab5)
  const early: [number, number, number, number][] = []      // patches kept clear once reserve() exists
  const sign = spec.name ? clubSign(spec.name, S, T) : null
  /** the clubhouse at (x, z), turned by ry towards the camera; its veranda's people join the crowd.
   *  Returns where its door, the lawn in front of the door and its steps are, in ground metres */
  const clubhouseAt = (x: number, z: number, ry: number, s = 1) => {
    const c = DR.clubhouse(P, S, T, CLUBLIT, sign, cr, spec.style)
    // on the plan the clubhouse stands on the ring with the function room (estateplan.ts)
    if (!PLAN) add(c.group, x, z, ry, s)
    const w = (lx: number, lz: number): [number, number] => [x + (lx * Math.cos(ry) + lz * Math.sin(ry)) * s, z + (-lx * Math.sin(ry) + lz * Math.cos(ry)) * s]
    for (let i = 0; i < c.people.length && !PLAN; i += 3) { const [px, pz] = w(c.people[i], c.people[i + 2]); spots.push(px, c.people[i + 1] * s, pz) }
    early.push([x, z, 34 * s, 30 * s])
    return { door: w(...c.door), out: w(c.door[0], -8.6), steps: w(...c.steps) }
  }
  /** THE CLUB IN THE SEATS (level 4 up): its name, or its initials where the name will not
   *  fit, and a stripe either side, in the second colour across a straight stand's seats.
   *  Laid out to read from the pitch, the top of the letters at the back rows. Facing a stand
   *  from the pitch, its right hand is -x on the +z side and +x on the -z side; reading -x on
   *  both mirrored the -z stand (Craig, 17 Dec: "Durban on the right stand is the wrong way round") */
  const letterStand = (ax: number, az: number, bx2: number, bz: number, nx: number, nz: number, rows: SeatRow[], pxW: number) => {
    const name = (spec.name ?? '').toUpperCase().replace(/[^A-Z ]/g, '').trim(), code = (spec.code ?? '').toUpperCase()
    const len = Math.hypot(bx2 - ax, bz - az)
    const text = name && (name.length * 6 - 1) * pxW < len * 0.72 ? name : code
    if (!text) return
    const out = seatLetters(ax, az, bx2, bz, nx, nz, rows, text, nz > 0 ? -1 : 1, 0, nz > 0 ? 1 : -1, pxW)
    // a club whose second colour is pale against the seats gets its first colour's dark twin instead
    // the letters are in the seats, so they rise with them
    for (const [geo, c] of [[out.letters, T], [out.stripes, T]] as const) if (geo) { const m = new THREE.Mesh(geo, mat(c)); m.receiveShadow = true; root.add(standTag(m)) }
    // THE LETTERED SEATS SELL LAST (6 Dec): at an ordinary gate the crowd sat over the letters
    // and the name was a speckle. Those seats fill only once the rest of the ground is nearly
    // full, so the name reads at a normal crowd and is covered at a sell-out
    if (fill > 0 && fill < 1) {
      const keep = Math.max(0, Math.min(1, (fill - 0.75) / 0.25))
      const mw = new THREE.Matrix4(), mi = new THREE.Matrix4(), v = new THREE.Vector3(), c = new THREE.Color()
      root.updateMatrixWorld(true)
      root.traverse(o => {
        const im = o as THREE.InstancedMesh
        if (!im.isInstancedMesh || !im.userData.crowd) return
        mw.copy(im.matrixWorld)
        let n = 0
        for (let i = 0; i < im.count; i++) {
          im.getMatrixAt(i, mi); v.setFromMatrixPosition(mi).applyMatrix4(mw)
          // the same seats stay empty every build: a hash of the seat, not the layout's stream
          const h = Math.abs(Math.sin(i * 12.9898 + 78.233) * 43758.5453) % 1
          if (h >= keep && out.on(v.x, v.y, v.z)) continue
          if (n !== i) {
            im.setMatrixAt(n, mi); if (im.instanceColor) { im.getColorAt(i, c); im.setColorAt(n, c) }
            const aw = im.userData.away as Uint8Array | null | undefined
            if (aw) aw[n] = aw[i]
          }
          n++
        }
        if (n !== im.count) { im.count = n; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true }
      })
    }
  }
  /** spectators in knots of two to six along a rail at z, on the side `out` (people talk in groups at a club) */
  const knots = (x0: number, x1: number, z: number, out: number, n: number) => {
    for (let k = 0; k < n; k++) {
      const cx = x0 + cr() * (x1 - x0), m = 2 + Math.floor(cr() * 5)
      for (let j = 0; j < m; j++) spots.push(cx + (cr() - 0.5) * 1.8, 0, z + out * (0.75 + cr() * 1.3))
    }
  }
  /** THE NEAR SIDE AT A CLUB GROUND (bottom right of the picture, nearest the camera, so the
   *  biggest thing on screen): cars parked nose in to the rail along the touchline, a gravel
   *  lane behind them, the hedge with a five-bar gate where the lane comes in, and people in
   *  knots at the rail with their dogs */
  const nearSide = (rowZ: number, rail = true) => {
    if (PLAN) return
    const row = DR.carRow(P, -54, 58, rowZ, 2.75, cr, x => cr() > 0.42 + fill * 0.6 || Math.abs(x - 22) < 2)
    root.add(row.group)
    for (const [bx0, bz] of row.boots) for (let j = 0; j < 1 + Math.floor(cr() * 3); j++) spots.push(bx0 + (cr() - 0.5) * 1.6, 0, bz - 4.6 + cr() * 0.8)
    const lane = rowZ - 4.6
    root.add(PR.fl(118, 3.4, mat('#a89f8c'), 2, lane, 0.011), PR.fl(4, 8, mat('#a89f8c'), 50, lane - 5, 0.011))
    const hz = lane - 4.8
    const h = hedge(200, rnd, [[47.6, 52.4]]); h.position.set(0, 0, hz); root.add(h)
    add(DR.fiveBarGate(P, 4.0), 50, hz, 0)
    if (rail) knots(-50, 52, -fz, -1, 10 + Math.round(fill * 16))
  }
  /** the scoreboard by the rail at a club: a timber hut with the board up on its posts, the
   *  numbers on white plates big enough to read from the stand, turned to the camera */
  const scoreBox = (x: number, z: number, k = 1) => {
    const face = live('hook'), g = new THREE.Group(), wood = mat('#7a5a40')
    g.add(box(4.2, 2.5, 2.6, wood, 0, 0, 0.6), box(4.6, 0.25, 3, roofOf('#5e4034'), 0, 2.5, 0.6), box(1.0, 2.0, 0.1, mat('#3d4a40'), 1.2, 0, -0.72))
    for (const sx of [-3.1, 3.1]) g.add(box(0.3, 6.2, 0.3, mat('#5b4634'), sx, 0, 0.1))
    g.add(box(6.9, 3.1, 0.25, mat('#1d3a28'), 0, 3.0, 0.1), box(7.1, 0.18, 0.5, mat(T), 0, 6.1, 0.1))
    const p = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 6.6 / face.aspect), new THREE.MeshLambertMaterial({ map: face.tex, emissive: '#ffffff', emissiveMap: face.tex, emissiveIntensity: 0.3 }))
    p.rotation.y = Math.PI; p.position.set(0, 4.55, -0.04); g.add(p)
    g.add(snowCap(P, 4.5, 2.9, 0, 2.75, 0.6, 0.16), snowCap(P, 7, 0.4, 0, 6.28, 0.1, 0.12))
    add(g, x, z, -1.12, k)
    early.push([x, z, 9 * k, 9 * k])
  }

  if (L === 1) {
    // LOCAL CLUB: the rail, two dugouts, the clubhouse and what grows round it
    dugouts(9.5)
    // the clubhouse, turned a little to the stand so its veranda and its bar windows face the camera
    const ch = clubhouseAt(-24, fz + 20, -0.45, 1.1)
    loungeAt(-50, fz + 23)
    // the clubhouse is the changing room: out of its door, down the lawn, through the gate
    clubPath([ch.door, ch.out, [-4, fz + 6.5], [0, fz + 4.2], [0, fz]])
    add(portacabin(), 31, fz + 11)
    add(teaHut(S, rnd, fill > 0), 20, fz + 6.5)
    for (let i = 0; i < 12; i++) rnd()
    scoreBox(5, fz + 8, 1.3)
    add(DR.clubFlag(P, S, T, 13, 5.2), -1, fz + 13, 2.03)   // the flag square to the camera
    painted([-45, -26, 26, 45], [])
    masts(9, [[-30, fz + 1.5], [30, fz + 1.5]])           // two training lights on the far side
    // people stood along the rail in twos and threes, more by the clubhouse
    railPeople(spots, -halfL, fz, halfL, fz, 0, 1, 2, 0.12 + fill * 0.3, rnd, true)
    knots(-45, 45, fz, 1, 6 + Math.round(fill * 10))
    railPeople(spots, -fx, -halfW, -fx, halfW, -1, 0, 2, 0.15 + fill * 0.4, rnd, true)
    nearSide(-fz - 5.6)
  } else if (L === 2) {
    // SMALL CLUB: a little covered stand, a path round the rail, short floodlights
    path(3)
    add(coveredStand(30, 5, S, T, fill, rnd), 0, fz + 3.6)
    dugouts(27)
    const ch = clubhouseAt(-39, fz + 22, -0.45, 1.15)
    loungeAt(-56, fz + 24)
    clubPath([ch.door, ch.out, [-18.2, fz + 5.6], [-18.2, fz + 4.2], [-18.2, fz]])
    add(teaHut(S, rnd, fill > 0), 26, fz + 7)
    scoreBox(-56, fz + 7, 1.3)
    add(DR.clubFlag(P, S, T, 14, 5.2), -28, fz + 8, 2.03)
    // THE SHED behind the far posts: covered standing on three steps, its open front to the camera
    {
      const sh = DR.standingShed(P, 46, S, T, Math.max(0.25, fill), cr, STY ? [SK.back, SK.rib] : undefined)
      standTag(sh.group)
      const D = 4.6, x0 = -fx - 2.2 - D / 2
      add(sh.group, x0, 0, -Math.PI / 2)
      for (let i = 0; i < sh.people.length; i += 3) spots.push(x0 - sh.people[i + 2], sh.people[i + 1], sh.people[i])
      early.push([x0, 0, D + 2, 48])
    }
    nearSide(-fz - 3 - 5.6)
    painted([-48, -30, -8, 10, 30, 48], [-17, 17])
    masts(13, [[-fx + 1.5, -fz + 1.5], [fx - 1.5, -fz + 1.5], [-fx + 1.5, fz - 1.5], [fx - 1.5, fz - 1.5]])
    railPeople(spots, -halfL, -fz, halfL, -fz, 0, -1, 2, fill * 0.35, rnd)
    railPeople(spots, -halfL, fz, -17, fz, 0, 1, 2, fill * 0.55, rnd)
    railPeople(spots, 17, fz, halfL, fz, 0, 1, 2, fill * 0.55, rnd)
    railPeople(spots, -fx, -halfW, -fx, halfW, -1, 0, 2, fill * 0.5, rnd)
    railPeople(spots, fx, -halfW, fx, halfW, 1, 0, 1, fill * 0.4, rnd)
  } else if (L === 3) {
    // SEMI-PRO: a proper covered main stand, a low terrace opposite, ad boards, four masts
    path(4)
    facStand(add(coveredStand(64, 8, S, T, fill, rnd, false, { boxes: F.hospitality }), 0, fz + 4), 64, 8)
    dugouts(9.5)
    add(walkway(S, T, 3.6), 0, fz - 0.1)
    railGaps.push([-2.2, 2.2])
    tunnel = { x: 0, z: fz - 0.8, facing: 0, path: [{ x: 0, z: fz + 4.4 }, { x: 0, z: fz - 0.8 }] }
    add(terrace(72, 5, S, fill * 0.9, rnd), 0, -fz - 4.5, Math.PI)
    add(terrace(46, 4, S, fill * 0.8, rnd, endPocket), -fx - 4.5, 0, -Math.PI / 2)
    gantry = { x: 0, y: roofFront(8), z: fz + 4 - 1.3, w: 7 }
    clubhouseAt(-halfL - 26, fz + 19, -0.45)
    add(scoreHut(S, live('hut')), 44, fz + 6, -1.0)
    boards()
    masts(22, [[-fx - 2, -fz - 2], [fx + 2, -fz - 2], [-fx - 2, fz + 2], [fx + 2, fz + 2]])
    railPeople(spots, fx, -halfW, fx, halfW, 1, 0, 3, fill * 0.8, rnd)
    railPeople(spots, 33, fz, halfL, fz, 0, 1, 3, fill * 0.6, rnd)
    railPeople(spots, -halfL, fz, -33, fz, 0, 1, 3, fill * 0.6, rnd)
    // cars along the near side behind the terrace, the hedge and its gate beyond
    nearSide(-fz - 14, false)
    // THE NEAR END (6 Dec): a low open terrace behind the near posts, three steps and the club's
    // back wall, so the ground is finished all the way round when it is seen from the far side.
    // Low enough to leave the camera's view of the near in-goal open; drawn from a stream of its
    // own, so the rest of the ground is laid out as it was
    add(terrace(46, 3, S, fill * 0.7, rngOf(spec.seed ^ 0x3e4d)), fx + 4.5, 0, Math.PI / 2)
    push = 4
  } else if (L === 4) {
    // CLUB STADIUM: covered far stand, open seats on the near side, terraces at both ends
    path(5, '#9d968b')
    facStand(add(coveredStand(100, 14, S, T, fill, rnd, false, { boxes: F.hospitality }), 0, fz + 4.5), 100, 14)
    dugouts(9.5)
    standTunnel(fz + 4.05, 2.6)
    add(coveredStand(100, 9, S, T, fill * 0.9, rnd, false, { roof: false }), 0, -fz - 4.5, Math.PI)
    letterStand(49.7, -fz - 4.5, -49.7, -fz - 4.5, 0, -1, Array.from({ length: 9 }, (_, r) => ({ d0: r * 0.9 - 0.1, d1: r * 0.9 + 0.3, y: 0.5 * (r + 1) + 0.33 })), 1.15)
    add(coveredStand(FIELD_W - 2, 10, S, T, fill * 0.9, rnd, false, { seats: false, pocket: endPocket }), -fx - 4.5, 0, -Math.PI / 2)
    gantry = { x: 0, y: roofFront(14), z: fz + 4.5 - 1.3, w: 13 }
    add(terrace(FIELD_W - 2, 8, S, fill * 0.9, rnd), fx + 4.5, 0, Math.PI / 2)
    boards()
    masts(30, [[-fx - 8, -fz - 8], [fx + 8, -fz - 8], [-fx - 8, fz + 8], [fx + 8, fz + 8]])
    faceCentre(add(bigScreen(12, 6, 5, screen()), -fx - 7, fz + 5))   // in the far corner, where the camera sees it
    clubhouseAt(-halfL - 38, fz + 27, -0.45)
    push = 10
  } else if (L === 5) {
    // LARGE STADIUM: four stands, the far side two-tier with a row of boxes, the far two roofed and lit
    path(6, '#9d968b')
    const far = sweptStand({
      path: straightPath(-60, fz + 4, 60, fz + 4, 0, 1, 30), closed: false,
      spec: () => seats(12, { boxes: 3.6, upper: 11, upperMax: 11, back: 5.5 }), roof: () => 1,
      seat: S, trim: T, fill, rnd, roofColour: SK === STAND_STANDARD ? '#9aa0a6' : SK.roof, beams: 3, fins: '#d9d4ca', coats: CROWD,
      // HOSPITALITY: the box band glazed out from the middle, more of it with every level
      glazed: i => Math.abs(i / 30 - 0.5) <= (F.hospitality ? 0.1 + 0.08 * F.hospitality : -1),
    })
    if (!PLAN) plots.push({ id: 'hospitality', x: 0, z: fz + 20, w: 60, d: 10 })
    if (site === 'hospitality' && !PLAN) { const h = new THREE.Group(); h.userData.fac = 'hospitality'; h.add(buildingSite(P, 40, 6, S, true)); add(h, 0, fz + 40) }
    root.add(far.group)
    ribbon(far.ribbon, false)
    { const sp = seats(12, { boxes: 3.6, upper: 11, upperMax: 11, back: 5.5 }); letterStand(-58, fz + 4, 58, fz + 4, 0, 1, seatRows(profileOf(sp), sp, 'lower'), 1.05) }
    { const e = far.edge.reduce((b, c) => (Math.abs(c.x) < Math.abs(b.x) ? c : b)); gantry = { x: e.x, y: e.y + 0.05, z: e.z + 1.6, w: 12 } }
    const farEnd = sweptStand({
      path: straightPath(-fx - 4, fz - 2, -fx - 4, -fz + 2, -1, 0, 20), closed: false,
      spec: () => seats(16, { back: 5 }), roof: () => 1,
      seat: S, trim: T, fill: fill * 0.95, rnd, roofColour: SK === STAND_STANDARD ? '#9aa0a6' : SK.roof, beams: 2, fins: '#d9d4ca', coats: CROWD,
      coatAt: AWAY ? (_x, z) => (z < -14 ? AWAY : null) : undefined,
    })
    root.add(farEnd.group)
    root.add(sweptStand({
      path: straightPath(60, -fz - 4, -60, -fz - 4, 0, -1, 30), closed: false, spec: () => seats(12), roof: () => 0,
      seat: S, trim: T, fill: fill * 0.9, rnd, roofColour: '#9aa0a6', beams: 0, coats: CROWD,
    }).group)
    letterStand(58, -fz - 4, -58, -fz - 4, 0, -1, seatRows(profileOf(seats(12)), seats(12), 'lower'), 1.05)
    root.add(sweptStand({
      path: straightPath(fx + 4, -fz + 2, fx + 4, fz - 2, 1, 0, 20), closed: false, spec: () => seats(9), roof: () => 0,
      seat: S, trim: T, fill: fill * 0.9, rnd, roofColour: '#9aa0a6', beams: 0, coats: CROWD,
    }).group)
    // THE CORNERS FILLED IN (6 Dec: the bowl looked gappy): a low quarter of seats in each
    // corner, from the end of one stand round to the next, all four in one sweep (the
    // stretches between them fold flat, so they cost nothing)
    {
      const cornerPath: PathPt[] = [], cornerSpec: TierSpec[] = []
      const none: TierSpec = { front: 0, lower: 0, lowerMax: 10, riserL: 0.45, treadL: 0.85, boxes: 0, upper: 0, upperMax: 0, riserU: 0.6, treadU: 0.85, back: 0 }
      for (const [sx, sz] of [[-1, 1], [-1, -1], [1, -1], [1, 1]] as const) {
        const cx = sx * 60, cz = sz * (fz - 2), n = 7
        const far = sx < 0
        const pts: PathPt[] = []
        for (let k = 0; k <= n; k++) {
          const t = (k / n) * Math.PI / 2
          const nx = sx * Math.sin(t), nz = sz * Math.cos(t), l = Math.hypot(nx, nz)
          pts.push({ x: cx + sx * 7 * Math.sin(t), z: cz + sz * 6 * Math.cos(t), nx: nx / l, nz: nz / l })
        }
        // run each corner the same way round, so the faces point out
        if (sx * sz > 0) pts.reverse()
        cornerPath.push({ ...pts[0] }); cornerSpec.push(none)
        for (const p of pts) { cornerPath.push(p); cornerSpec.push(seats(far ? 10 : 7, { lowerMax: 10 })) }
        cornerPath.push({ ...pts[pts.length - 1] }); cornerSpec.push(none)
      }
      root.add(sweptStand({
        path: cornerPath, closed: false, spec: i => cornerSpec[i], roof: () => 0,
        seat: S, trim: T, fill: fill * 0.9, rnd, roofColour: '#9aa0a6', beams: 0, coats: CROWD,
      }).group)
    }
    dugouts(9.5)
    standTunnel(fz + 4.2, 5)
    boards()
    // screens up behind the two far corners, over the corner seats
    faceCentre(add(bigScreen(13, 6.5, 9, screen()), -fx - 15, fz + 15))
    faceCentre(add(bigScreen(13, 6.5, 9, screen()), -fx - 15, -fz - 15))
    // two masts behind the near corners light the side the roofs cannot
    masts(32, [[fx + 14, -fz - 14], [fx + 14, fz + 14]])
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
      roof: i => shape[i].roof, seat: S, trim: T, fill, rnd, roofColour: '#e2e4e6', beams: 8, coats: CROWD,
      fins: '#eceae4', spacing: 0.95, upperSeat: T,
      coatAt: AWAY ? (x, z) => (x < -fx - 1 && z < -12 ? AWAY : null) : undefined,
      // HOSPITALITY: the ring of boxes glazed round from the middle of the far side
      glazed: i => F.hospitality > 0 && Math.acos(Math.max(-1, Math.min(1, ring[i].nz))) <= Math.PI * (0.1 + 0.18 * F.hospitality),
    })
    if (!PLAN) plots.push({ id: 'hospitality', x: 0, z: fz + 30, w: 70, d: 12 })
    if (site === 'hospitality' && !PLAN) { const h = new THREE.Group(); h.userData.fac = 'hospitality'; h.add(buildingSite(P, 40, 6, S, true)); add(h, 0, fz + 60) }
    root.add(bowl.group)
    ribbon(bowl.ribbon, true)
    {
      // the far side and the near side are straight between the corners; both have the full lower tier
      const lowSpec: TierSpec = { front: 1.4, lower: 22, lowerMax: 22, riserL: 0.46, treadL: 0.85, boxes: 4.4, upper: 20, upperMax: 20, riserU: 0.62, treadU: 0.85, back: 8 }
      const rows = seatRows(profileOf(lowSpec), lowSpec, 'lower'), ax = fx + 5 - 14 - 1
      letterStand(-ax, fz + 5, ax, fz + 5, 0, 1, rows, 1.7)
      letterStand(ax, -fz - 5, -ax, -fz - 5, 0, -1, rows, 1.7)
    }
    { const e = bowl.edge.filter(c => c.nz > 0.9).reduce((b, c) => (Math.abs(c.x) < Math.abs(b.x) ? c : b)); gantry = { x: e.x, y: e.y + 0.05, z: e.z + 1.6, w: 14 } }
    // inside the bowl the grass runs right up to the front row
    const surround = new THREE.Mesh(new THREE.PlaneGeometry((fx + 6) * 2, (fz + 6) * 2), apron.material)
    surround.rotation.x = -Math.PI / 2; surround.position.y = -0.012; surround.receiveShadow = true; root.add(surround)
    worldStripes(surround, halfL)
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

  // floodlight lamps, wherever they ended up
  // floodlight lamps, wherever they ended up (only these carry beams; the street lamps just glow)
  const lamps: THREE.Mesh[] = []
  root.traverse(o => { if ((o as THREE.Mesh).userData?.lamp) lamps.push(o as THREE.Mesh) })

  // ---------------------------------------------------------------------------
  // THE DETAIL ROUND THE GROUND (owner, 5 Dec: "everything around the stadiums
  // needs finishing"). The camera sits high off the +x end and the -z
  // touchline, so what it sees is the far side (+z, the left and top of the
  // picture), the far end (-x, the top right) and the far side's +x corner (the
  // left of the picture). That is where the detail goes; the near side and the
  // near end stay plain, under the camera and the cards.
  //
  // Everything that would land on something else keeps out of its way: each
  // piece reserves its patch, and the trees and houses scattered afterwards
  // skip the reserved patches.
  const keep: [number, number, number, number][] = []
  const reserve = (x: number, z: number, w: number, d: number) => { keep.push([x - w / 2, z - d / 2, x + w / 2, z + d / 2]); }
  const free = (x: number, z: number, pad = 4) => !keep.some(([a, b, c, d]) => x > a - pad && x < c + pad && z > b - pad && z < d + pad)
  // the pitch, its run-off and whatever stands round it are never planted on
  for (const [x, z, w, d] of early) reserve(x, z, w, d)
  const bowlOut = L === 6 ? 44 : L === 5 ? 24 : L === 4 ? 18 : L === 3 ? 12 : L === 2 ? 10 : 4
  reserve(0, 0, (fx + bowlOut) * 2, (fz + bowlOut) * 2)
  const walk = 0.25 + fill * 0.75                 // how busy the ways in are (a training day: a few)
  const flagRow = (x1: number, z1: number, x2: number, z2: number, n: number, ry: number, h = 9) => {
    for (let i = 0; i < n; i++) {
      const t = n > 1 ? i / (n - 1) : 0.5
      add(PR.flagPole(P, i % 2 ? T : S, h, i % 2 ? S : T), x1 + (x2 - x1) * t, z1 + (z2 - z1) * t, ry)
    }
  }
  const lampRow = (x1: number, z1: number, x2: number, z2: number, step: number, ry: number, h = 7) => {
    const len = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.floor(len / step))
    for (let i = 0; i <= n; i++) add(PR.lampPost(P, h), x1 + (x2 - x1) * i / n, z1 + (z2 - z1) * i / n, ry)
  }
  const paving = (w: number, d: number, x: number, z: number, colour = '#b5ada0') => { root.add(PR.fl(w, d, mat(colour), x, z, 0.012)); reserve(x, z, w, d) }
  /** a prop placed and its patch reserved */
  const prop = (o: THREE.Object3D, x: number, z: number, ry: number, w: number, d: number) => { add(o, x, z, ry); reserve(x, z, w, d); return o }
  /** the TV compound: the outside broadcast trucks in a row, dishes beside them (level 4 up) */
  const tvCompound = (x: number, z: number, trucks: number, dishes: number) => {
    paving(16 + dishes * 2, trucks * 5 + 4, x, z, '#8f897c')
    for (let i = 0; i < trucks; i++) add(PR.obTruck(P, i % 2 ? '#1f2a36' : '#8c2f2f'), x - 3, z - (trucks - 1) * 2.5 + i * 5)
    for (let i = 0; i < dishes; i++) add(PR.dish(P, 1.4 + (i % 2) * 0.5), x + 6 + (i % 2) * 2.2, z - (dishes - 1) * 1.8 + i * 3.6, 0.6)
    gathering(spots, x, z + trucks * 2.5 + 1, 6, 1.5, Math.round(6 * walk), rnd)
  }
  const { gathering, queue } = PR
  /** people on their way, and the way itself kept (Ground.approaches) so the Home scene can
   *  walk a matchday crowd along the same paths; draws exactly what PR.walkers drew */
  const approaches: Ground['approaches'] = []
  const walkers = (sp: number[], x1: number, z1: number, x2: number, z2: number, n: number, spread: number, r: () => number) => {
    approaches.push({ x1, z1, x2, z2, spread })
    PR.walkers(sp, x1, z1, x2, z2, n, spread, r)
  }
  const vanColours = ['#c9a24a', '#8c2f2f', '#2f6e8c', '#e8e4da', '#3e5c46']
  /** a fan zone: bars, burger vans, picnic benches and a crowd milling round them */
  const fanZone = (x: number, z: number, w: number, d: number, bars: number, vans: number) => {
    paving(w, d, x, z, '#c4bba9')
    for (let i = 0; i < bars; i++) add(PR.barTent(P, 9, 6, S), x - w / 2 + 6 + i * 12, z + d / 2 - 4.5)
    for (let i = 0; i < vans; i++) {
      const vx = x + w / 2 - 4 - i * 7.5, vz = z + d / 2 - 2.5
      add(PR.burgerVan(P, vanColours[i % vanColours.length]), vx, vz)
      queue(spots, vx + 0.3, vz - 1.8, 0, -1, 2 + Math.round(rnd() * 4 * walk), rnd)
    }
    for (let i = 0; i < Math.floor(w / 6); i++) add(PR.picnicTable(P), x - w / 2 + 3 + i * 6, z - d / 2 + 3, 0)
    gathering(spots, x, z, w / 2 - 1, d / 2 - 2, Math.round(w * d * 0.06 * walk), rnd)
    lampRow(x - w / 2, z - d / 2, x + w / 2, z - d / 2, 12, Math.PI, 6)
  }
  /** turnstiles facing the way the fans come from (ry), the queue out in front of each door */
  const gate = (x: number, z: number, doors: number, ry: number) => {
    const g = STY ? styledTurnstiles(P, STY, doors, S) : PR.turnstiles(P, doors, S)
    prop(g, x, z, ry, doors * 1.8 + 2, 5)
    const fx2 = -Math.sin(ry), fz2 = -Math.cos(ry), rx = Math.cos(ry), rz = -Math.sin(ry)
    for (let i = 0; i < doors; i++) {
      const off = -(doors * 1.8 + 1.2) / 2 + 1.5 + i * 1.8
      queue(spots, x + rx * off + fx2 * 2.6, z + rz * off + fz2 * 2.6, fx2, fz2, Math.round((1 + rnd() * 5) * walk), rnd)
    }
  }

  // THE ROAD past the far side: a lane for a club, a street with a dashed middle
  // for a small ground, a dual carriageway with its lanes marked round a stadium
  const roadZ = L <= 3 ? fz + 38 + push : fz + 34 + push
  if (L <= 5 && !PLAN) {
    const rw = L >= 4 ? 12 : 7
    add(PR.road(P, 360, rw, L === 1 ? 1 : L <= 3 ? 2 : 4, L === 1 ? 0 : L <= 3 ? 2 : 3), 0, roadZ)
    reserve(0, roadZ, 360, rw + 8)
    if (L >= 2) { lampRow(-150, roadZ - rw / 2 - 1.2, 150, roadZ - rw / 2 - 1.2, L >= 4 ? 22 : 30, Math.PI); if (L >= 4) lampRow(-150, roadZ + rw / 2 + 1.2, 150, roadZ + rw / 2 + 1.2, 22, 0) }
    // people coming along the pavement to the ground
    walkers(spots, -120, roadZ - rw / 2 - 1.2, 110, roadZ - rw / 2 - 1.2, Math.round((L === 1 ? 10 : 40 + L * 12) * walk), 1.6, rnd)
    // snow ploughed to the kerbs
    for (const sz of [-1, 1]) for (let x = -160; x < 160; x += 24) root.add(snowDrift(P, x, roadZ + sz * (rw / 2 + 0.5), x + 16 + rnd() * 6, roadZ + sz * (rw / 2 + 0.5), 1.1, 0.4))
  }

  if (PLAN) {
    // on the plan the ways in are the ring's (estateplan.ts)
  } else if (L === 1) {
    // the village club: a gate off the lane, a gravel drive down to the cars,
    // a path along behind the rail, the clubhouse lawn, the groundsman's shed
    add(PR.fieldGate(P, 5), 40, fz + 32, 0)
    root.add(PR.fl(5, 14, mat('#a89f8c'), 40, fz + 25))
    reserve(40, fz + 25, 6, 16)
    root.add(PR.fl(64, 1.8, mat('#b5ada0'), -8, fz + 4.2))
    for (const x of [-38, -33, -46]) add(PR.picnicTable(P), x, fz + 6.4, 0)
    gathering(spots, -38, fz + 6.4, 7, 1.4, Math.round(10 * walk), rnd)
    prop(PR.shed(P), -66, fz + 12, 0, 10, 6)
    add(PR.bikeRack(P, 4, rnd), -6, fz + 6.6, 0)
    add(PR.bin(P), 17.5, fz + 5.2); add(PR.bin(P), -12, fz + 5.2)
    add(PR.bench(P), 6, fz + 5.4, Math.PI)
    lampRow(40, fz + 18, 40, fz + 30, 12, -Math.PI / 2, 5)
    walkers(spots, 40, fz + 31, 40, fz + 18, Math.round(8 * walk), 2, rnd)
    // (the training pitch is the campus's now: its ten draws are kept so the rest of the ground stays as it was)
    for (let i = 0; i < 10; i++) rnd()
    shopAt(10, fz + 19)
  } else if (L === 2) {
    // a small club: the car park with its bays, a gap in the hedge with the turnstiles,
    // the shop and ticket office, a path in to the stand, the training pitch
    prop(PR.carPark(P, 40, 18, 0.45 + fill * 0.45, rnd), 48, fz + 20, 0, 40, 18)
    gate(16, fz + 28, 3, Math.PI)
    flagRow(8, fz + 31, 24, fz + 31, 2, Math.PI / 2, 7)
    const shop2 = shopAt(2, fz + 22)
    paving(3, 22, 21, fz + 16)
    lampRow(21, fz + 8, 21, fz + 27, 10, -Math.PI / 2, 5)
    add(PR.bikeRack(P, 5, rnd), 4, fz + 27.5, 0)
    add(PR.bin(P), 23.5, fz + 12); add(PR.bin(P), 18.5, fz + 22)
    walkers(spots, 21, fz + 6, 21, fz + 26, Math.round(16 * walk), 2.2, rnd)
    const q2 = Math.round(4 * walk)
    if (shop2) queue(spots, 2 + 4.1, fz + 18, 0, -1, q2, rnd); else for (let i = 0; i < q2 * 2; i++) rnd()
    for (let i = 0; i < 10; i++) rnd()
  } else if (L === 3) {
    // a semi-pro ground: a palisade round it, turnstiles at the gate, the club shop,
    // a burger van and a bar behind the stand, the away team's coach, a training pitch
    prop(PR.carPark(P, 40, 18, 0.5 + fill * 0.45, rnd), 48, fz + 24, 0, 40, 18)
    for (const [a, b] of [[-75, 4], [20, 75]]) add(PR.palisade(P, b - a), (a + b) / 2, fz + 33.5)
    gate(12, fz + 29.5, 4, Math.PI)
    flagRow(2, fz + 33, 22, fz + 33, 3, Math.PI / 2)
    shopAt(-4, fz + 22)
    add(PR.burgerVan(P, vanColours[0]), -20, fz + 19.5)
    queue(spots, -19.7, fz + 17.7, 0, -1, Math.round(5 * walk), rnd)
    prop(PR.barTent(P, 8, 6, S), -34, fz + 23, 0, 9, 12)
    gathering(spots, -30, fz + 17, 10, 2.5, Math.round(26 * walk), rnd)
    prop(PR.coach(P, '#2f3b47', T), -52, fz + 28, 0, 13, 4)
    paving(4, 26, 12, fz + 15)
    lampRow(16, fz + 15, 16, fz + 27, 12, -Math.PI / 2, 6)
    for (const x of [-12, 6, 26]) add(PR.bin(P), x, fz + 17.5)
    add(PR.bikeRack(P, 6, rnd), 28, fz + 28, 0)
    walkers(spots, 12, fz + 4, 12, fz + 26, Math.round(22 * walk), 3, rnd)
    for (let i = 0; i < 10; i++) rnd()
  } else if (L === 4) {
    // a club stadium: the TV compound and the coaches in the open corner on the left,
    // turnstiles in the back of the main stand, the shop, a fan zone with bars and vans
    tvCompound(68, fz + 26, 2, 3)
    for (const [i, z] of [[0, fz + 24], [1, fz + 29]] as const) prop(PR.coach(P, i ? '#2f3b47' : '#e8e4da', i ? T : S), 38, z, 0, 13, 4)
    gate(-25, fz + 24, 4, Math.PI); gate(18, fz + 24, 4, Math.PI)
    paving(150, 7, 0, fz + 23.5, '#b5ada0')
    shopAt(0, fz + 30)
    fanZone(-48, fz + 29, 28, 14, 1, 2)
    flagRow(-20, fz + 34.5, 30, fz + 34.5, 6, Math.PI / 2)
    walkers(spots, -60, fz + 21, 60, fz + 21, Math.round(60 * walk), 3, rnd)
    // the car park off the near side (the far end is the training campus's)
    prop(PR.carPark(P, 40, 40, 0.55 + fill * 0.4, rnd), 40, -fz - 44, Math.PI / 2, 42, 42)
    walkers(spots, 40, -fz - 22, 40, -fz - 14, Math.round(10 * walk), 8, rnd)
    for (let i = 0; i < 10; i++) rnd()
  } else if (L === 5) {
    // a large stadium: the TV compound in the open corner, coaches, turnstiles all
    // along the back of the main stand, a fan zone and the megastore behind it
    tvCompound(82, fz + 28, 3, 4)
    for (const [i, z] of [[0, fz + 31], [1, fz + 36]] as const) prop(PR.coach(P, i ? '#2f3b47' : '#e8e4da', i ? T : S), 48, z, 0, 13, 4)
    for (const x of [-42, -14, 14]) gate(x, fz + 29, 5, Math.PI)
    paving(130, 9, -6, fz + 29.5, '#b5ada0')
    fanZone(-8, fz + 41, 56, 12, 2, 3)
    shopAt(-54, fz + 40)
    flagRow(-100, fz + 46, -64, fz + 46, 4, Math.PI / 2); flagRow(26, fz + 46, 66, fz + 46, 4, Math.PI / 2)
    walkers(spots, -70, fz + 34, 70, fz + 34, Math.round(90 * walk), 4, rnd)
    prop(PR.carPark(P, 70, 22, 0.6 + fill * 0.35, rnd), -112, fz + 35, 0, 70, 22)
  }
  else {
    // the national stadium: the TV compound and the team coaches on the far side,
    // turnstiles round the bowl, a fan zone, the megastore, flags and lamps on the plaza
    tvCompound(52, 102, 3, 5)
    for (const [i, z] of [[0, 97], [1, 102.5]] as const) prop(PR.coach(P, i ? '#2f3b47' : '#e8e4da', i ? T : S), 12, z, 0, 13, 4)
    for (const x of [-72, -32]) gate(x, 91, 5, Math.PI)
    for (const z of [-16, 16]) gate(-113, z, 5, Math.PI / 2)
    fanZone(-82, 104, 50, 14, 2, 4)
    shopAt(-125, 46, -Math.PI / 2)
    flagRow(-40, 111, 30, 111, 8, Math.PI / 2)
    lampRow(-128, 88, 100, 88, 19, Math.PI, 7)
    add(PR.road(P, 300, 10, 4, 3), -6, 122)
    const side = PR.road(P, 250, 10, 4, 3); add(side, -148, 6, Math.PI / 2)
    for (const x of [-60, 40]) add(PR.road(P, 80, 8, 2, 2), x, 168, Math.PI / 2)
    for (let x = -150; x < 150; x += 24) root.add(snowDrift(P, x, 116.5, x + 16, 116.5, 1.1, 0.4), snowDrift(P, x, 127.5, x + 16, 127.5, 1.1, 0.4))
  }

  // THE TRAINING CAMPUS beyond the far end (facilities.ts), a club's own ground only:
  // the performance building, the academy, the kicking area and the training pitches
  const campusX = [0, -70, -74, -78, -86, -98, -162][L], campusZ = -14
  if (club && !PLAN) {
    const cx = campusX - CAMPUS_D / 2
    const c = campus(P, F, S, T, site === 'briefing' ? 'gym' : site, spec.style)
    c.group.position.set(cx, 0, campusZ); c.group.rotation.y = -Math.PI / 2; root.add(c.group)
    // the campus's own frame turned a quarter: across it is +z, away from the ground is -x
    for (const p of c.local) plots.push({ id: p.id, x: cx - p.z, z: campusZ + p.x, w: p.d, d: p.w, built: p.built })
    reserve(cx, campusZ, CAMPUS_D + 6, CAMPUS_W + 6)
    // THE GROUNDS OF THE CAMPUS, once there is one: kept grass with a path in from the
    // ground and a line of trees along its far edge.
    // Drawn from a stream of its own, so the rest of the ground is laid out as it always was.
    if (c.local.some(p => p.built)) {
      const cr = rngOf(spec.seed ^ 0x5ca1ab1e)
      root.add(flat(CAMPUS_D + 4, CAMPUS_W + 4, '#6f9442', cx, campusZ, 0.003))
      root.add(strip(-fx - 2, campusZ + 50, cx + CAMPUS_D / 2 - 8, campusZ + 50, 3, '#b5ada0'))
      for (let z = campusZ - CAMPUS_W / 2 + 4; z < campusZ + CAMPUS_W / 2; z += 9 + cr() * 4) root.add(tree(cr, cx - CAMPUS_D / 2 - 5 - cr() * 2, z, 0.8 + cr() * 0.35))
    }
  }
  // THE STAND GOING UP (an expansion the board has funded): a tower crane over the main stand
  if (site === 'stadium') {
    const [cxS, czS, hS] = [[0, 0, 0], [22, fz + 4, 18], [19, fz + 7, 20], [36, fz + 10, 26], [54, fz + 14, 32], [64, fz + 18, 44], [0, 84, 58]][L]
    const holder = new THREE.Group(); holder.userData.fac = 'stadium'
    holder.add(towerCrane(P, hS, 26 + L * 4, 2.4))
    add(holder, cxS, czS)
    plots.push({ id: 'stadium', x: cxS, z: czS, w: 8, d: 8, built: true })
  }
  // THE PITCH (the Game pitch facility, Craig 16 Dec 2026): its plot, and the groundstaff's
  // kit by the far touchline while it is relaid
  plots.push({ id: 'pitch', x: 0, z: 0, w: halfL * 2, d: halfW * 2 })
  if (site === 'pitch') {
    const works = new THREE.Group(); works.userData.fac = 'pitch'
    for (let i = 0; i < 6; i++) works.add(bx(1.2, 0.5 + (i % 2) * 0.5, 1.2, mat('#5d8a3a'), -6 + (i % 3) * 1.5, 0, Math.floor(i / 3) * 1.5))
    works.add(bx(1.6, 1.4, 2.6, mat('#c98a2b'), 3, 0, 0.6), bx(1.8, 0.9, 0.9, mat('#3e5c46'), 3, 0, -1.6))
    add(works, 24, halfW + 3)
  }
  for (const p of plots) reserve(p.x, p.z, p.w + 4, p.d + 4)

  // the clubhouse, the stands and the cars all stand on the ground; the crowd stood on the grass
  // (and everyone on the paths, in the queues and the fan zones), one instanced mesh

  // THE PLACE AROUND IT: fields, a lane and houses for a club; terraced streets
  // round a club stadium; blocks round a big one; the city round the national stadium
  if (PLAN) {
    // on the plan the green, the paths and the trees round the ground are the ring's
  } else if (L <= 3) {
    reserve(0, roadZ, 360, 16)
    for (let i = 0; i < 46; i++) {
      const a = rnd() * Math.PI * 2
      const rx = halfL + 24 + rnd() * 40, rz = halfW + 24 + push + rnd() * 30
      const x = Math.cos(a) * rx, z = Math.sin(a) * rz
      if (free(x, z, 3)) root.add(tree(rnd, x, z, 0.9 + rnd() * 0.7))
    }
    const poleZ = roadZ - 8
    for (let i = -3; i <= 3; i++) root.add(telegraphPole(i * 24, poleZ))
    const wire = new THREE.LineBasicMaterial({ color: '#2a2622', transparent: true, opacity: 0.7 })
    for (const dz of [-0.9, 0.9]) for (let i = -3; i < 3; i++) {
      const pts: THREE.Vector3[] = []
      for (let k = 0; k <= 8; k++) { const t = k / 8; pts.push(new THREE.Vector3(i * 24 + t * 24, 9.2 - Math.sin(Math.PI * t) * 0.9, poleZ + dz)) }
      root.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wire))
    }
    // the hedges round the fields, a gap where the way in is
    const gaps: [number, number][] = L === 1 ? [[37, 43]] : L === 2 ? [[10, 22]] : [[6, 18]]
    // round the campus too, when the club has one
    const hx = club ? -campusX + CAMPUS_D + 4 : L === 1 ? 92 : L === 2 ? 96 : 106, top = roadZ - 6
    const span = club ? 330 : 300
    // (the near side's hedge is nearer, with its gate: nearSide above)
    for (const [x, z, len, rot, gp] of [ [0, fz + 32 + push, span, 0, gaps.map(([a, b]) => [a, b])],
      [-hx, (top - 100) / 2, top + 100, Math.PI / 2, []], [halfL + 30, (top - 100) / 2, top + 100, Math.PI / 2, []]] as const) {
      const h = hedge(len, rnd, gp as [number, number][]); h.position.set(x, 0, z); h.rotation.y = rot; root.add(h)
    }
    if (L === 1) {
      // the village beyond the lane: houses with their gardens, and the church
      prop(PR.church(P), -96, roadZ + 22, 0, 12, 24)
      for (let i = 0; i < 8; i++) {
        const x = -130 + i * 30 + rnd() * 8, z = roadZ + 14 + rnd() * 8
        if (!free(x, z, 6)) continue
        const h = house(rnd); h.position.set(x, 0, z); h.rotation.y = (rnd() - 0.5) * 0.2; root.add(h)
        const g = hedge(9, rnd); g.position.set(x, 0, z - 6); root.add(g)
      }
    } else {
      // a terraced street facing the ground across the road, a second one behind at a semi-pro ground
      const rows = L === 3 ? [roadZ + 13, roadZ + 43] : [roadZ + 13]
      if (L === 3) add(PR.road(P, 360, 6, 2, 1.5), 0, roadZ + 30)
      for (const z of rows) for (const [x, n] of [[-112, 8], [-58, 9], [-6, 8], [44, 9], [98, 8]] as const) {
        const r = PR.terracedRow(P, n, rnd); r.position.set(x, 0, z); root.add(r); reserve(x, z, n * 5.2, 20)
      }
    }
    for (let i = 0; i < 18; i++) {
      const side = i % 2 ? 1 : -1
      const x = -halfL - 14 + rnd() * (halfL * 2 + 28), z = side * (fz + 18 + rnd() * 8) + (side > 0 ? push : 0)
      if (free(x, z, 3)) root.add(tree(rnd, x, z, 0.8 + rnd() * 0.5))
    }
  } else if (L <= 5) {
    // terraced streets across the road from a club stadium; a city of blocks round a big one,
    // with side streets running off the main road and trees along its pavement
    for (let x = -150; x < 150; x += 20) if (free(x + 10, roadZ + 9.5, 2)) root.add(tree(rnd, x + 10, roadZ + 9.5, 0.6))
    for (const x of [-90, 30]) { add(PR.road(P, 120, 7, 2, 2), x, roadZ + 66, Math.PI / 2); reserve(x, roadZ + 66, 12, 120) }
    if (L === 4) {
      add(PR.road(P, 360, 6, 2, 1.5), 0, roadZ + 30)
      for (const z of [roadZ + 17, roadZ + 47]) for (const [x, n] of [[-124, 9], [-60, 10], [-4, 8], [60, 10], [122, 9]] as const) {
        if (!free(x, z, 0)) continue
        const r = PR.terracedRow(P, n, rnd); r.position.set(x, 0, z); root.add(r); reserve(x, z, n * 5.2, 20)
      }
    }
    const rows = L === 4 ? [[roadZ + 78, 14, 30]] : [[roadZ + 22, 12, 30], [roadZ + 50, 16, 40], [roadZ + 80, 20, 50]]
    for (const [z, h0, h1] of rows) for (let x = -170; x < 175; x += 26 + rnd() * 6) {
      if (!free(x, z, 2)) continue
      const b = PR.cityBlock(P, rnd, h0, h1); b.position.set(x, 0, z + (rnd() - 0.5) * 6); root.add(b); reserve(x, z, 26, 22)
    }
    // the blocks beyond the far end and off the near end
    for (const sd of [-1, 1]) for (let z = -70; z < 60; z += 26) {
      const x = sd * (halfL + 92 + rnd() * 10)
      if (!free(x, z, 2)) continue
      const b = PR.cityBlock(P, rnd, 10, L === 5 ? 40 : 26); b.position.set(x, 0, z); b.rotation.y = sd * Math.PI / 2; root.add(b); reserve(x, z, 24, 26)
    }
  } else {
    // THE NATIONAL STADIUM'S SURROUNDINGS: a wide paved plaza all round, people
    // making their way in, rows of trees, a ring road, then the city and a park
    root.add(flat(270, 220, '#c4bba9', -6, 6, -0.015))   // under the apron, which stays the grass
    const crowdOut: number[] = []
    for (let i = 0; i < 900; i++) {
      // in streams towards the turnstiles, thicker near the bowl
      const a = rnd() * Math.PI * 2, r = 1 + Math.pow(rnd(), 1.6) * 0.4
      const x = Math.cos(a) * (fx + 46) * r, z = Math.sin(a) * (fz + 44) * r
      if (x > fx + 40 || z < -fz - 40) continue   // the camera's side stays quiet
      if (!free(x, z, 0.5) && Math.hypot(x / (fx + 44), z / (fz + 42)) > 1) continue
      crowdOut.push(x + (rnd() - 0.5) * 3, 0, z + (rnd() - 0.5) * 3)
    }
    const plaza = fill > 0 ? peopleAt(crowdOut, CROWD, rnd, 1.45) : null
    // on their way in: they are not part of the crowd that drifts home (crowd.ts)
    if (plaza) { plaza.userData.outside = true; root.add(plaza) }
    for (let i = 0; i < 22; i++) root.add(tree(rnd, -130 + i * 12, fz + 74, 0.75))
    for (let i = 0; i < 12; i++) root.add(tree(rnd, -fx - 72, -60 + i * 12, 0.75))
    // the city: rows of blocks along the far side and behind the far end, taller further out
    for (const [z, h0, h1] of [[152, 18, 60]] as const) for (let x = -175; x < 175; x += 24 + rnd() * 6) {
      if (Math.abs(x + 60) < 10 || Math.abs(x - 40) < 10) continue   // the side streets
      const b = PR.cityBlock(P, rnd, h0, h1); b.position.set(x, 0, z + (rnd() - 0.5) * 6); root.add(b)
    }
    for (let i = 0; i < 9; i++) {
      const b = PR.cityBlock(P, rnd, 14, 50)
      b.position.set(-fx - 115 - rnd() * 14, 0, -90 + i * 22); b.rotation.y = -Math.PI / 2
      if (free(b.position.x, b.position.z, 8)) root.add(b)
    }
    // a park on the near side, where the camera looks across it
    for (let i = 0; i < 30; i++) root.add(tree(rnd, -40 + rnd() * 180, -fz - 70 - rnd() * 60, 0.9 + rnd() * 0.5))
  }

  // ---------------------------------------------------------------------------
  // THE MATCHDAY DRESSING (owner, 5 Dec: "Build out the detail in the grounds ...
  // think premium game always"). What a rugby broadcast shows without anyone
  // noticing: the touch flags, the TV gantry, the people at work on a matchday,
  // the club's own bits and pieces at a small ground, the concourse behind the
  // near end at a big one. Drawn from a stream of its own, so the rest of the
  // ground is laid out exactly as it was.
  {
    const dr = rngOf(spec.seed ^ 0x0d7e55)
    const busy = fill > 0
    // THE FOURTEEN FLAGS along the touchlines; none by the far side's tunnel or gate, out of the players' way
    root.add(DR.touchFlags(P, FIELD_L / 2, halfW, IN_GOAL, L === 1 ? '#c8372d' : S, [tunnel.x]))

    // THE TV GANTRY on the front of the main stand's roof, its cameras down the halfway line
    if (gantry) {
      const gt = DR.tvGantry(P, gantry.w, S); gt.position.set(gantry.x, gantry.y, gantry.z); root.add(gt)
      // THE PRESS BOX beside it on the roof (level 4 up): the writers' long glazed cabin
      if (L >= 4) { const pw = L === 4 ? 15 : 19, pb = DR.pressBox(P, pw, S); pb.position.set(gantry.x - gantry.w / 2 - pw / 2 - 1.2, gantry.y, gantry.z + 0.4); root.add(pb) }
    }
    // a scaffold camera tower in the corner of the far end, high behind the posts
    if (L === 3 || L === 4) {
      const t = DR.scaffoldTower(P, L === 3 ? 6 : 8); t.position.set(-fx - (L === 3 ? 4 : 2.5), 0, L === 3 ? -27 : -fz - 1.5); faceCentre(t); root.add(t)
    }

    // NO CHARACTERS (owner, 6 Dec: "people shouldn't be in the game", keep the crowd
    // only): no stewards, photographers, ball kids, physios or programme sellers
    if (busy && L === 3) add(DR.programmeStand(P, S), 4, fz + 25.5, 0)

    // A VILLAGE OR SMALL CLUB'S OWN: the line marker by the shed, tackle bags by the
    // changing rooms, dogs on leads at the rail
    if (L <= 2) {
      if (L === 1) { add(DR.lineMarker(P), -27, fz + 4, 0.4); add(DR.kitPile(P, T), 13, fz + 15, 0) }
      else { add(DR.lineMarker(P), -12, fz + 9, 0.3); add(DR.kitPile(P, T), -28, fz + 6, 0) }
    }

    // THE CONCOURSE behind the near end at a club stadium and up (bottom of the picture):
    // food kiosks with their queues, a programme seller, stewards; police at the bigger grounds
    if (L >= 4) {
      // (6 Dec: it sat low in the picture, under the subs line, and looked thin. Now it is
      // pulled in against the back of the stand and gathered into the stretch the camera
      // sees, z from about -18 to +18, and it is busy)
      const backX = L === 4 ? fx + 12.6 : L === 5 ? fx + 13.2 : fx + 20
      const span = L === 4 ? 30 : 26
      // the concourse: pale paving with a kerb of darker slabs along its outer edge
      root.add(PR.fl(13, span * 2 + 10, mat('#cdc5b5'), backX + 6.5, 0, 0.013), PR.fl(0.8, span * 2 + 10, mat('#9d968b'), backX + 13.2, 0, 0.015))
      const kz = L === 4 ? [-16, -2, 12] : L === 5 ? [-17, -4] : [-13, -2]
      kz.forEach((z, i) => {
        const k = DR.kiosk(P, i === 1 ? T : S, '#f4f1ea'); k.position.set(backX + 9, 0, z); k.rotation.y = Math.PI / 2; root.add(k)
        if (busy) queue(spots, backX + 7.2, z + (dr() - 0.5), -1, 0, 4 + Math.round(dr() * 6 * fill), dr)
      })
      if (busy) {
        // people stood about in knots near the kiosks, eating, and plenty on their way along it
        for (const z of kz) gathering(spots, backX + 4.5, z + 4, 2.6, 3.4, Math.round(26 * fill), dr)
        gathering(spots, backX + 3.5, 8, 2.4, 6, Math.round(30 * fill), dr)
        walkers(spots, backX + 2.5, -span - 4, backX + 2.5, span + 4, Math.round(44 * fill), 2.2, dr)
        add(DR.programmeStand(P, S), backX + 5, 18, Math.PI / 2)
      }
      if (L >= 5) {
        // a police van or two parked along the concourse (vehicles only: no figures)
        const vx = backX + 9.5
        for (let i = 0; i < (L === 6 ? 2 : 1); i++) {
          const vz = (L === 6 ? 5 : 8) + i * 7.2, v = DR.policeVan(P); v.position.set(vx, 0, vz); v.rotation.y = Math.PI / 2; root.add(v)
        }
      }
    }

    // THE SEASON ON THE GROUND: leaves under the trees in autumn (shown by setLook)
    for (let i = 0; i < TREES.length; i += 3) for (const m of DR.leafLitter(P, TREES[i], TREES[i + 1], 3.6 * TREES[i + 2], dr, 22)) root.add(m)
  }

  // THE ESTATE PLAN (Infrastructure, owner 6 Dec 2026): every facility on a ring round the
  // ground, in the same places at every club. The ring is fitted round what has been built
  // so far (the ground and its stands), so it is laid last; drawn from a stream of its own
  let planOut: PlanOut | undefined
  if (PLAN) {
    root.remove(land)
    root.updateMatrixWorld(true)
    const box = new THREE.Box3().setFromObject(root)
    root.add(land)
    // the plan's lawn lies over it; the land drops well below, so the two never flicker
    land.position.y = -0.6
    const pr = rngOf(spec.seed ^ 0x9a1a7e)
    const out = estatePlan(P, F, S, T, site, spec.style, { x0: box.min.x, x1: box.max.x, z0: box.min.z, z1: box.max.z }, {
      tree: (x, z, k) => tree(pr, x, z, k),
      flat: (w, d, colour, x, z, y) => flat(w, d, colour, x, z, y),
      clubhouse: () => DR.clubhouse(P, S, T, CLUBLIT, sign, cr, spec.style).group,
      rnd: pr,
      lite: !!spec.lite,
    })
    root.add(out.group)
    plots.push(...out.plots)
    planOut = out.extent
    // the land reaches past the plan's edge on every side, however big the plan
    const reach = Math.max(-out.extent.x0, out.extent.x1, -out.extent.z0, out.extent.z1)
    land.scale.setScalar(Math.max(1, reach * 2.6 / 560))
  }

  // everyone stood on the ground is the size of a person (a crowd sat in a stand is drawn
  // shorter, the way it reads from the camera)
  const standH = 1.45
  // AN EMPTY GROUND IS EMPTY (owner, 6 Dec): fill 0 is the office window and the
  // Infrastructure view, and nobody at all stands about in it, not the knots at the rail
  // by the car park, the people at the open boots, the clubhouse deck or the ways in.
  // The layout above is drawn the same; only the people go
  if (fill <= 0) spots.length = 0
  // UMBRELLAS on a wet day at the grounds where people stand in the open: a third of
  // them up, in black, navy, the club's colours and the odd golf umbrella (shown by setLook)
  if (L <= 3) {
    const ur = rngOf(spec.seed ^ 0x0b5e11a)
    const ucol = ['#1f2328', '#1f2328', '#1f2a44', S, S, T, '#8c2f2f', '#e8e4da', '#2f5a3a', '#d9822b']
    for (let i = 0; i < spots.length; i += 3) {
      if (ur() > 0.36 || Math.abs(spots[i]) > 110 || Math.abs(spots[i + 2]) > 90) continue
      for (const m of DR.umbrella(P, ucol[Math.floor(ur() * ucol.length)], spots[i], spots[i + 1] + standH + 0.32, spots[i + 2], (ur() - 0.5) * 0.4)) root.add(m)
    }
  }
  const stood = peopleAt(spots, CROWD, rnd, standH)
  if (stood) root.add(stood)

  // THE SNOW ON THE GROUND (owner, 5 Dec: "snow should have piles of snow in the
  // corners and on the roof of stands"): the groundstaff have cleared the pitch,
  // so it is heaped in the four corners of the run-off and banked along the
  // touchlines and dead-ball lines, drifted against the fence on both sides of it.
  {
    // the heaps throw a shadow, so white on white still reads as a pile
    const cast = (m: THREE.Mesh) => { m.castShadow = true; root.add(m) }
    const heap = (x: number, z: number, r: number, h: number) => cast(snowHeap(P, r * (0.8 + rnd() * 0.4), h * (0.8 + rnd() * 0.4), r * (0.8 + rnd() * 0.4), x, z, 0, rnd() * 3))
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const cx = sx * (halfL + 2.8), cz = sz * (halfW + 2.6)
      heap(cx, cz, 3.4, 2.0); heap(cx - sx * 2.2, cz + sz * 0.8, 2.4, 1.3); heap(cx + sx * 1.0, cz - sz * 2.6, 2.2, 1.1)
    }
    // banks along the touchlines and the dead-ball lines, in broken lengths
    const bank = (x1: number, z1: number, x2: number, z2: number, w: number, h: number) => {
      const len = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.round(len / 9))
      for (let i = 0; i < n; i++) {
        const a = i / n + rnd() * 0.02, b = (i + 1) / n - 0.015 - rnd() * 0.03
        cast(snowDrift(P, x1 + (x2 - x1) * a, z1 + (z2 - z1) * a, x1 + (x2 - x1) * b, z1 + (z2 - z1) * b, w * (0.8 + rnd() * 0.4), h * (0.7 + rnd() * 0.6)))
      }
    }
    for (const sz of [-1, 1]) bank(-halfL + 4, sz * (halfW + 0.9), halfL - 4, sz * (halfW + 0.9), 1.3, 0.5)
    for (const sx of [-1, 1]) bank(sx * (halfL + 0.9), -halfW + 4, sx * (halfL + 0.9), halfW - 4, 1.3, 0.5)
    // drifts against the fence, inside and out
    for (const s of [-0.7, 0.7]) {
      bank(-fx, fz + s, fx, fz + s, 1.2, 0.45); bank(-fx, -fz + s, fx, -fz + s, 1.2, 0.45)
      bank(-fx + s, -fz, -fx + s, fz, 1.2, 0.45); bank(fx + s, -fz, fx + s, fz, 1.2, 0.45)
    }
  }

  // the boards: one mesh for every face, their frames baked with everything else
  if (ads) root.add(ads.build(mat('#23272c')))

  // THE SNOW LAYER: every cap, drift and heap lifted out into one group, baked
  // apart from the rest and hidden until the snowy look shows it (setSnow)
  const snow = new THREE.Group()
  root.add(snow)
  root.updateMatrixWorld(true)
  const lying: THREE.Object3D[] = []
  root.traverse(o => { if (o.userData.snow && o !== snow) lying.push(o) })
  for (const o of lying) snow.attach(o)
  root.remove(snow)
  // the same for the autumn leaves and the frost: each its own layer, hidden until its look
  const layer = (tag: string) => {
    const grp = new THREE.Group(), found: THREE.Object3D[] = []
    root.add(grp)
    root.traverse(o => { if (o.userData[tag] && o !== grp) found.push(o) })
    for (const o of found) grp.attach(o)
    root.remove(grp)
    return grp
  }
  const leaves = layer('leaves'), frost = layer('frost'), umbrellas = layer('umbrella')

  // THE REVEAL (the estate view): the pieces just bought are kept apart, each baked on
  // its own and standing at its place, so the screen can raise them out of the ground
  const reveals: Ground['reveals'] = []
  if (spec.reveal?.length) {
    const want = new Set(spec.reveal)
    const found: THREE.Object3D[] = []
    // while the builders are on the ground the new stand is not up yet: the
    // crane rises, the stands stay as they are (standTag)
    const standsToo = site !== 'stadium'
    root.traverse(o => { if (o.userData.fac && want.has(o.userData.fac as SiteId) && o !== pitch && (standsToo || !o.userData.stand)) found.push(o) })
    for (const o of found) {
      // a tagged piece inside another tagged piece goes with its parent
      if (found.some(p => p !== o && p.getObjectById(o.id))) continue
      root.attach(o); root.remove(o)
      reveals.push({ id: o.userData.fac as SiteId, obj: o })
    }
    if (want.has('pitch')) reveals.push({ id: 'pitch', obj: pitch })
  }

  // one draw per material for everything that never moves
  bake(root)
  bake(snow); bake(leaves); bake(frost); bake(umbrellas)
  for (const r of reveals) if (r.obj !== pitch) { bake(r.obj); root.add(r.obj) }
  // the pitch itself is kept clear of snow (owner, 5 Dec: "keep the pitch clear
  // with snow"): the drifts and heaps lie round it, the grass only looks colder
  snow.visible = false
  root.add(snow)
  leaves.visible = frost.visible = umbrellas.visible = false
  root.add(leaves, frost, umbrellas)

  const flags: THREE.Mesh[] = [], windows: THREE.Mesh[] = []
  root.traverse(o => {
    if ((o as THREE.Mesh).userData?.flag) flags.push(o as THREE.Mesh)
    if ((o as THREE.Mesh).userData?.window) windows.push(o as THREE.Mesh)
  })
  let wetLook = false, rainNow = 0
  const tick = (t: number) => {
    ads?.update(t)
    const now = performance.now()
    for (const b of scoreboards) b.tick(now)
  }
  const ground: Ground = {
    root, flags, lamps, windows, tunnel, benches, plots, reveals, approaches, level: L, plan: planOut,
    setSnow: (on: boolean) => { snow.visible = on },
    setLook: (look: string) => { leaves.visible = look === 'autumn'; frost.visible = look === 'frost'; wetLook = look === 'wet'; umbrellas.visible = wetLook || rainNow > 0.3 },
    setRain: (r: number) => { rainNow = r; umbrellas.visible = wetLook || rainNow > 0.3 },
    setScore: (s: ScoreNow) => { for (const b of scoreboards) b.set(s) },
    // LED boards roll, and a big screen flashes after a try; anything else needs no tick
    tick: (ads && L >= 4) || screenBoard ? tick : null,
    surfaces: { land: land.material, apron: apron.material, pitch: pitch.material, foliage: FOLIAGE, roofs: ROOFS } }
  // for the screenshots and the speed check in the dev build (world-test: __ground.setSnow(true))
  if (import.meta.env.DEV && typeof window !== 'undefined') (window as unknown as { __ground: Ground }).__ground = ground
  return ground
}
