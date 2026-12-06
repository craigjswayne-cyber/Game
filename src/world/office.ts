/**
 * THE MANAGER'S OFFICE, BUILT IN CODE (2.0, owner 6 Dec 2026: "people
 * shouldn't be in the game ... that level of premium needs to carry on
 * throughout").
 *
 * A room in the clubhouse in the same world as the grounds: the same flat-
 * shaded low-poly modelling, the same paint folded into one draw (bake.ts),
 * the same light looks (light.ts), and through the window the club's own 3D
 * ground in the season and the light of the day. No people: an empty chair,
 * a desk, the things a career leaves behind.
 *
 *   the window      the club's ground, built by ground.ts and drawn once into
 *                   a texture from a seat in the clubhouse (windowView below),
 *                   laid on a far plane outside the glass so the two cameras
 *                   see it with true parallax. The ground's own geometry is
 *                   freed straight after: the office draws one textured quad.
 *   the whiteboard  the current formation as the game's discs
 *   the desk        a mug with the crest, the back page with the last result,
 *                   the team sheet, a paper pitch with discs on it, a lamp
 *   earned slots    trophies on the sideboard, a framed shirt per club
 *                   managed, cuttings from the ledger, Test caps, the record
 *                   gate ticket. A new career has none of them: a bare desk.
 *
 * Two fixed cameras, never moving: 'office' from the door, 'title' from the
 * chair. Every paper thing in the room (the board, the papers, the cuttings,
 * the ticket, the crest on the mug) is drawn into one canvas and folded into
 * one mesh, so the whole room is a few dozen draws.
 */
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { bake } from './bake'
import { buildGround, levelOf, FIELD_L, FIELD_W, type GroundSpec, type Level } from './ground'
import { makeLighting, lookColours, type LightLook } from './light'
import { discKit, type Kit } from './kit'
import { disposeTree } from './dispose'
import { motionOn } from './device'
import { resolvePlaces, type ItemKind, type PlaceKind, type PlacedItem } from '../game/officeplaces'

export type OfficeStyle = 'timber' | 'painted' | 'modern'
export type OfficeShot = 'office' | 'title' | 'wall'

/** EVERY EARNED THING can carry its id and the place the manager chose for it (officeplaces.ts):
 *  a place id, or 'off' for taken down. Without a place it is put up in the room's own order */
interface Placed { id?: string; place?: string }
export interface OfficeTrophy extends Placed { kind: 'league' | 'cup' | 'europe' | 'plate'; name: string; season: string }
export interface OfficeShirt extends Placed { club: string; colors: [string, string] }
export interface OfficeCutting extends Placed { headline: string; sub?: string; date: string }
/** a finished season, as a book on the shelf: the club's colours, the season and the finish on the spine */
export interface OfficeSeason { season: number; label: string; text: string; colors: [string, string]; trophy?: boolean }
/** WHAT FILLS EACH EMPTY PLACE, in the reader's language (fromgame.ts slotLabelsFor). A place
 *  with no line has nothing honest to say it waits for, and is not outlined */
export interface OfficeSlotLabels {
  /** the empty trophy places on the sideboard, in order */
  trophies?: string[]
  /** the cap's place, while the career has none */
  cap?: string
  /** by the shirt's place: the first (only empty on a new career), the second */
  shirts?: string[]
  /** the empty cutting places, in order */
  cuttings?: string[]
  /** the record gate ticket's place */
  ticket?: string
}
/** an empty place, outlined, and the plain line that says what fills it */
export interface OfficeSlot { key: string; label: string; at: [number, number, number]; corners: [number, number, number][]
  /** the brass plaque under the place, where its number goes in the glass */
  plaque: [number, number, number] }
/** A PLACE FOR AN EARNED THING (officeplaces.ts), for the arrange screen's taps: its kind, the
 *  thing in it (its id) or null, and its outline in the room */
export interface OfficePlace { id: string; kind: PlaceKind; item: string | null; corners: [number, number, number][] }
/** a book taken from the shelf: the season (the first, for a volume of several) and every season in it */
export interface SeasonPick { season: number; seasons: number[]; text: string }

export interface OfficeSpec {
  style: OfficeStyle
  /** the light outside (light.ts); the room takes its window light from it */
  look: LightLook
  club: { name: string; short: string; code: string; colors: [string, string] }
  /** the club's ground (fromgame.ts groundFor) for the window; null: a plain sky */
  ground: GroundSpec | null
  /** A NEW CAREER: a bare desk, nothing on the walls or the sideboard */
  fresh?: boolean
  /** the last formation, shirt numbers 1-15 as fractions of the board (x 0 own line .. 1 attacking right, y 0..1 across); default pods 1-3-3-1 */
  formation?: { n: number; x: number; y: number }[]
  /** written along the top of the whiteboard */
  plan?: string
  lastResult?: { home: string; away: string; hs: number; as: number; headline: string; date: string }
  /** the XV's names on the team sheet, 1 to 15 */
  teamSheet?: string[]
  trophies?: OfficeTrophy[]
  shirts?: OfficeShirt[]
  cuttings?: OfficeCutting[]
  /** Test caps, one per national job held, in the nation's colours */
  caps?: ({ nation: string; colour: string; trim?: string } & Placed)[]
  recordGate?: { att: number; opp: string; date: string } & Placed
  /** the club jacket, hung on the coat hook as an object (never worn by anyone) */
  jacket?: boolean
  /** faint outlines where earned things will go (the arrange screen) */
  showSlots?: boolean
  /** what fills each empty place; with showSlots, each outline carries its line */
  slotLabels?: OfficeSlotLabels
  /** every finished season, oldest first: a book each on the shelf behind the desk */
  seasons?: OfficeSeason[]
}

export interface OfficeView {
  canvas: HTMLCanvasElement
  resize: (w: number, h: number) => void
  setShot: (s: OfficeShot) => void
  /** project a room point (metres) to canvas pixels, for pins laid over the scene */
  pin: (p: [number, number, number]) => { x: number; y: number }
  /** the room's anchors for pins: whiteboard, window, shelf, wall, desk, papers */
  anchors: Record<string, [number, number, number]>
  render: () => void
  dispose: () => void
  stats: () => { meshes: number; tris: number }
  /** the empty places and their lines (only with showSlots); pin() puts them on the screen */
  slots: OfficeSlot[]
  /** every place for an earned thing, full or empty, and what is in it (the arrange screen) */
  places: OfficePlace[]
  /** build the room again from a new spec (style, jacket, placings, showSlots), the window's
   *  picture kept: the look and the ground stay as the view was made with */
  rebuild: (spec: OfficeSpec) => void
  /** A BOOK TAKEN FROM THE SHELF: called with the season when a spine is tapped, so the app can
   *  open that season's Annual page. Set it after the view is made; null for none */
  onSeason: ((pick: SeasonPick) => void) | null
  /** the books on the screen, for a probe or a pointer laid over the scene */
  seasonPins: () => (SeasonPick & { x: number; y: number })[]
  /** the book at a point on the canvas (CSS pixels), or null */
  seasonAt: (x: number, y: number) => SeasonPick | null
}

// ---------------------------------------------------------------------------
// THE ROOM'S MEASUREMENTS (metres). The back wall with the window is at z = -1.9,
// the camera side is +z, the floor y 0.
const X0 = -2.05, X1 = 2.45, ZB = -1.9, ZF = 3.2, H = 2.75
const WIN = { x0: -0.5, x1: 0.9, y0: 0.9, y1: 2.34 }     // the window opening
/** the window's picture: the same shape as the opening, so no crop of it is stretched */
export const OUT_ASPECT = (WIN.x1 - WIN.x0) / (WIN.y1 - WIN.y0)
const DESK = { x: 0.2, z: -0.92, w: 1.76, d: 0.84, top: 0.76 }
const SIDEBOARD = { x0: -1.86, x1: -0.66, d: 0.44, h: 0.84 }
/** where the paper pitch lies on the desk (its centre) */
const PITCH = { x: DESK.x + 0.17, z: DESK.z + 0.02, w: 0.66 }
// THE COAT HOOK: a peg board on the back wall in the right-hand corner, so the jacket hangs
// face on to the door and the office shot carries it (it used to sit on the side wall, out of
// shot at 412 wide); the record ticket sits over the first shirt
const HOOK = { x: 2.2, y: 1.95 }
const TICKET_X = 1.24
/** THE BOOKCASE behind the desk, right of it, under the cuttings: a low case of two shelves that
 *  carries a book for every season finished (the shelf's capacity is by width, not count). Clear of
 *  the desk's end, so from the door both shelves read over it */
const CASE = { x0: 1.2, x1: 1.98, d: 0.3, h: 0.9, shelf: 0.46 }
/** the books' widths: a season, and a volume of several folded together */
const BOOK_W = 0.046, VOL_W = 0.07
/** the caps' place on the sideboard, in the front row at the left (the right end is behind the desk lamp from the door) */
const CAP_AT = { x: -1.62 }
/** how far beyond the glass the window's picture hangs */
const OUT_D = 6

interface StyleSet {
  wall: string; dado: string; panel: string; skirting: string; floor: string[]; frame: string
  desk: string; deskEdge: string; leather: string; chairFrame: string; shade: string; metal: string
  sideboard: string; ceiling: string; panelled: boolean; rug: string
}
const STYLES: Record<OfficeStyle, StyleSet> = {
  // a clubhouse office with history: oak panelling to the dado, plaster above, a walnut desk
  timber: {
    wall: '#c9bea8', dado: '#5b3d29', panel: '#6a4831', skirting: '#3e2a1d', floor: ['#7a573c', '#6d4d35', '#835e41', '#76543a'],
    frame: '#4a3222', desk: '#5a3a26', deskEdge: '#3e2819', leather: '#4a2a1f', chairFrame: '#2e2019', shade: '#1f5a3a', metal: '#b08d4a',
    sideboard: '#4d3323', ceiling: '#d9ccb4', panelled: true, rug: '#5a3430',
  },
  // painted panelling in a deep heritage colour, white woodwork, a carpet
  painted: {
    wall: '#56685c', dado: '#4a5b50', panel: '#52645a', skirting: '#e6e1d4', floor: ['#3b3f45', '#3b3f45'],
    frame: '#ece7dc', desk: '#8a6a4a', deskEdge: '#6c5038', leather: '#2c3a33', chairFrame: '#20262a', shade: '#e6e1d4', metal: '#9aa0a4',
    sideboard: '#e6e1d4', ceiling: '#ece7dc', panelled: true, rug: '#6e4b3a',
  },
  // a new build: pale walls, black steel window, polished concrete, a white-oak desk on steel legs
  modern: {
    wall: '#d9d6cf', dado: '#d9d6cf', panel: '#d9d6cf', skirting: '#2b2e30', floor: ['#9a968e', '#938f87', '#a09c94'],
    frame: '#24272a', desk: '#c9b08c', deskEdge: '#b39874', leather: '#2b2e30', chairFrame: '#1d2022', shade: '#24272a', metal: '#2b2e30',
    sideboard: '#c9b08c', ceiling: '#e8e6e1', panelled: false, rug: '#6f6a62',
  },
}

/** THE CAMERA RIGS. A phone is tall and narrow, so each shot is set by how much it
 *  shows across (hfov, degrees) at the shape it was composed for (ref, width / height).
 *  A taller screen keeps the composition's top and shows more floor below ('top'), or
 *  grows evenly ('centre'); a wider one shows more of the room at the sides.
 *  crop: the part of the window's picture the opening frames from this seat
 *  ([u centre, v bottom, v top] of the texture), so each shot carries its own sky. */
interface ShotRig { pos: [number, number, number]; at: [number, number, number]; hfov: number; ref: number; anchor: 'top' | 'centre'; crop: [number, number, number]
  /** A PHONE ON ITS SIDE (owner, 6 Dec): wider than tall, the tall composition would
   *  have to spread its height across the whole width (a fish-eye room). The shot is
   *  set again for a wide screen instead: its own seat and aim, framed by how much it
   *  shows across, so the same things are in it at a natural angle. */
  wide?: { pos: [number, number, number]; at: [number, number, number]; hfov: number } }
const SHOTS: Record<OfficeShot, ShotRig> = {
  // from the doorway, a step in: the desk and what is on it in the middle, the window above with the
  // sky, the board on the left, the shirts and the coat hook with the jacket on the right; the empty
  // chair pushed in under the desk. A little further back and wider than first composed, so the
  // whole back wall reads at 412 wide (the second shirt and the hook used to fall outside it)
  office: { pos: [0.44, 1.8, 1.4], at: [0.36, 0.94, -1.6], hfov: 69, ref: 412 / 560, anchor: 'top', crop: [0.5, 0.16, 0.86],
    // on its side: the whole back wall across the screen, board to bag, the desk below the window
    wide: { pos: [0.4, 1.75, 1.45], at: [0.4, 1.2, -1.6], hfov: 92 } },
  // from the chair: the window high with the sky, the far stand and the pitch; the paper board,
  // the back page and the mug on the desk below, right of the title menu
  title: { pos: [-0.2, 1.32, 0.28], at: [0.16, 0.98, -1.9], hfov: 56, ref: 412 / 790, anchor: 'top', crop: [0.5, 0.0, 1.0],
    // on its side: back from the chair a little, the window and its sky whole, the back page and the mug below
    wide: { pos: [-0.2, 1.38, 0.75], at: [0.12, 1.12, -1.9], hfov: 84 } },
  // the wall of earned things on its own (the Legacy screen's glimpse of the office)
  wall: { pos: [1.05, 1.7, 0.55], at: [1.5, 1.62, -1.9], hfov: 74, ref: 388 / 150, anchor: 'centre', crop: [0.5, 0.16, 0.86] },
}
/** for tuning from the test page: ?cam=x,y,z,ax,ay,az,hfov */
export function tuneShot(s: OfficeShot, v: number[], wide = false) {
  const r = wide ? (SHOTS[s].wide ??= { pos: [...SHOTS[s].pos], at: [...SHOTS[s].at], hfov: SHOTS[s].hfov }) : SHOTS[s]
  if (v.length >= 6) { r.pos = [v[0], v[1], v[2]]; r.at = [v[3], v[4], v[5]] }
  if (v.length >= 7) r.hfov = v[6]
}

// ---------------------------------------------------------------------------
// SHAPES

const BOX = new THREE.BoxGeometry(1, 1, 1)
function rng(seed: number) {
  let a = seed >>> 0
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

// ---------------------------------------------------------------------------
// THE PAPER: one canvas for everything printed, written or drawn in the room

const ATLAS = 2048
interface Region { x: number; y: number; w: number; h: number }
const R: Record<string, Region> = {
  board: { x: 0, y: 0, w: 1100, h: 780 },
  back: { x: 1100, y: 0, w: 948, h: 640 },
  sheet: { x: 1100, y: 640, w: 520, h: 720 },
  pitch: { x: 0, y: 780, w: 1100, h: 640 },
  cut0: { x: 1620, y: 640, w: 428, h: 540 },
  cut1: { x: 0, y: 1420, w: 428, h: 540 },
  cut2: { x: 428, y: 1420, w: 428, h: 540 },
  ticket: { x: 856, y: 1420, w: 560, h: 260 },
  crest: { x: 856, y: 1680, w: 560, h: 300 },
  rim: { x: 1416, y: 1420, w: 120, h: 120 },
  rug: { x: 1536, y: 1200, w: 512, h: 400 },
  clock: { x: 1536, y: 1620, w: 320, h: 320 },
}

const DISPLAY = '"Barlow Semi Condensed", "Barlow", system-ui, sans-serif'
const BODY = '"Barlow", system-ui, sans-serif'

/** the club shield as the game draws it: kit colours, a gold ring, the white code (art bible, Crests) */
function drawCrest(g: CanvasRenderingContext2D, cx: number, cy: number, s: number, colors: [string, string], code: string) {
  const path = () => {
    g.beginPath()
    g.moveTo(cx, cy - 0.5 * s); g.lineTo(cx + 0.42 * s, cy - 0.38 * s); g.lineTo(cx + 0.42 * s, cy - 0.02 * s)
    g.bezierCurveTo(cx + 0.42 * s, cy + 0.26 * s, cx + 0.22 * s, cy + 0.42 * s, cx, cy + 0.52 * s)
    g.bezierCurveTo(cx - 0.22 * s, cy + 0.42 * s, cx - 0.42 * s, cy + 0.26 * s, cx - 0.42 * s, cy - 0.02 * s)
    g.lineTo(cx - 0.42 * s, cy - 0.38 * s); g.closePath()
  }
  g.save(); path(); g.clip()
  g.fillStyle = colors[0]; g.fillRect(cx - s, cy - s, 2 * s, 2 * s)
  g.fillStyle = colors[1].toLowerCase() === '#141414' ? '#3a3a3a' : colors[1]; g.fillRect(cx - s, cy + 0.14 * s, 2 * s, 0.13 * s)
  g.restore()
  path(); g.lineWidth = 0.05 * s; g.strokeStyle = '#e9be68'; g.stroke()
  g.fillStyle = '#ffffff'; g.font = `700 ${0.27 * s}px ${DISPLAY}`; g.textAlign = 'center'; g.textBaseline = 'middle'
  g.fillText(code, cx, cy - 0.1 * s)
}

/** one of the game's discs, drawn flat (the whiteboard magnets and the paper board) */
function drawDisc(g: CanvasRenderingContext2D, x: number, y: number, r: number, kit: Kit, n: number) {
  const ring = (rr: number, c: string) => { g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fillStyle = c; g.fill() }
  g.save(); g.shadowColor = 'rgba(0,0,0,.28)'; g.shadowBlur = r * 0.3; g.shadowOffsetY = r * 0.16
  ring(r, kit.ring); g.restore()
  const fc = new THREE.Color(kit.fill)
  const pale = 0.299 * fc.r + 0.587 * fc.g + 0.114 * fc.b > 0.72
  ring(r * 0.96, kit.fill); ring(r * 0.84, pale ? kit.ring : '#f6f3ec'); ring(r * 0.71, kit.fill)
  g.fillStyle = kit.ink; g.font = `700 ${r * (n > 9 ? 0.82 : 0.98)}px ${DISPLAY}`; g.textAlign = 'center'; g.textBaseline = 'middle'
  g.fillText(String(n), x, y + r * 0.07)
}

/** THE SET SHAPE: where the XV stand on the board when the game gives no other (fractions of the pitch) */
const SHAPE: { n: number; x: number; y: number }[] = [
  // a pods 1-3-3-1 attacking shape, going right: a forward on each edge, two pods of three, the backs behind
  { n: 6, x: 0.56, y: 0.12 }, { n: 1, x: 0.52, y: 0.32 }, { n: 2, x: 0.58, y: 0.38 }, { n: 4, x: 0.52, y: 0.44 },
  { n: 3, x: 0.52, y: 0.6 }, { n: 5, x: 0.58, y: 0.66 }, { n: 8, x: 0.52, y: 0.72 }, { n: 7, x: 0.56, y: 0.9 },
  { n: 9, x: 0.42, y: 0.52 }, { n: 10, x: 0.32, y: 0.6 }, { n: 12, x: 0.25, y: 0.42 }, { n: 13, x: 0.2, y: 0.76 },
  { n: 11, x: 0.36, y: 0.08 }, { n: 14, x: 0.36, y: 0.94 }, { n: 15, x: 0.1, y: 0.58 },
]

function lined(g: CanvasRenderingContext2D, x: number, y: number, w: number, rows: number, gap: number, ink: string, rnd: () => number, h = 5) {
  g.fillStyle = ink
  for (let i = 0; i < rows; i++) g.fillRect(x, y + i * gap, w * (i === rows - 1 ? 0.55 : 0.82 + rnd() * 0.18), h)
}

function paperAtlas(spec: OfficeSpec, kit: Kit, rug: string, night: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = ATLAS
  const g = c.getContext('2d')!
  const rnd = rng(7)
  const ink = '#1d2124', grey = '#8f8a80'
  const at = (r: Region, f: () => void) => { g.save(); g.translate(r.x, r.y); g.beginPath(); g.rect(0, 0, r.w, r.h); g.clip(); f(); g.restore() }
  const shape = spec.formation ?? SHAPE

  // THE WHITEBOARD: a white board, faint ghosts of old sessions, the pitch in marker, the XV as magnets
  at(R.board, () => {
    const { w, h } = R.board
    g.fillStyle = '#f2f1ec'; g.fillRect(0, 0, w, h)
    g.globalAlpha = 0.06; g.strokeStyle = '#2a3a6a'; g.lineWidth = 9
    for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(80 + rnd() * 900, 120 + rnd() * 500); g.bezierCurveTo(rnd() * w, rnd() * h, rnd() * w, rnd() * h, rnd() * w, rnd() * h); g.stroke() }
    g.globalAlpha = 1
    // the plan, in marker
    g.fillStyle = '#20305e'; g.font = `700 54px ${DISPLAY}`; g.textAlign = 'left'; g.textBaseline = 'alphabetic'
    if (!spec.fresh) g.fillText(spec.plan ?? `${spec.club.short.toUpperCase()} XV`, 52, 82)
    const px = 52, py = 110, pw = w - 104, ph = h - 150
    g.strokeStyle = '#20305e'; g.lineWidth = 5; g.strokeRect(px, py, pw, ph)
    g.setLineDash([22, 14]); g.lineWidth = 4
    for (const f of [0.22, 0.5, 0.78]) { g.beginPath(); g.moveTo(px + pw * f, py); g.lineTo(px + pw * f, py + ph); g.stroke() }
    g.setLineDash([])
    if (spec.fresh) return
    // the plan in red marker: the pods' carries forward, the ball's way out from the nine
    const P = (s: { x: number; y: number }) => [px + pw * s.x, py + ph * (0.06 + s.y * 0.88)] as const
    const at2 = (n: number) => P(shape.find(s => s.n === n) ?? shape[0])
    const arrow = (x1: number, y1: number, x2: number, y2: number, bend: number) => {
      const mx = (x1 + x2) / 2 - (y2 - y1) * bend, my = (y1 + y2) / 2 + (x2 - x1) * bend
      g.beginPath(); g.moveTo(x1, y1); g.quadraticCurveTo(mx, my, x2, y2); g.stroke()
      const a = Math.atan2(y2 - my, x2 - mx)
      g.beginPath(); g.moveTo(x2, y2); g.lineTo(x2 - 26 * Math.cos(a - 0.45), y2 - 26 * Math.sin(a - 0.45))
      g.moveTo(x2, y2); g.lineTo(x2 - 26 * Math.cos(a + 0.45), y2 - 26 * Math.sin(a + 0.45)); g.stroke()
    }
    g.strokeStyle = '#b32a2a'; g.lineWidth = 6; g.lineCap = 'round'
    for (const n of [2, 5]) { const [x, y] = at2(n); arrow(x + 40, y, x + 190, y + (n === 2 ? -30 : 30), 0.12) }
    const [x9, y9] = at2(9), [x10, y10] = at2(10), [x12, y12] = at2(12)
    g.setLineDash([16, 12]); arrow(x9 - 30, y9 + 8, x10 + 34, y10 - 6, -0.2); arrow(x10 - 10, y10 - 36, x12 + 30, y12 + 26, 0.2); g.setLineDash([])
    for (const s of shape) { const [x, y] = P(s); drawDisc(g, x, y, 30, kit, s.n) }
  })

  // THE BACK PAGE: the last result as the paper had it, the score the whole width of the page
  at(R.back, () => {
    const { w, h } = R.back
    g.fillStyle = '#ece6d8'; g.fillRect(0, 0, w, h)
    // the masthead: a dark band with the section in it
    g.fillStyle = '#1d2124'; g.fillRect(0, 0, w, 74)
    g.fillStyle = '#ece6d8'; g.font = `700 50px ${DISPLAY}`; g.textAlign = 'left'; g.textBaseline = 'alphabetic'
    g.fillText('SPORT', 36, 56)
    g.font = `500 28px ${BODY}`; g.textAlign = 'right'
    g.fillText(spec.lastResult?.date ?? '', w - 36, 52)
    const r = spec.lastResult
    g.textAlign = 'left'; g.fillStyle = ink
    if (r) {
      // the two clubs and the score, set as large as the page allows
      const lines = [`${r.home.toUpperCase()} ${r.hs}`, `${r.away.toUpperCase()} ${r.as}`]
      let fs = 170
      g.font = `700 ${fs}px ${DISPLAY}`
      const widest = Math.max(...lines.map(t => g.measureText(t).width))
      fs = Math.min(170, Math.floor(fs * (w - 72) / widest))
      g.font = `700 ${fs}px ${DISPLAY}`
      g.fillText(lines[0], 36, 74 + fs * 0.92)
      g.fillText(lines[1], 36, 74 + fs * 1.86)
      const hy = 74 + fs * 1.86 + 64
      g.fillStyle = '#b32a2a'; g.fillRect(36, hy - 44, 10, 52)
      g.fillStyle = ink; g.font = `700 54px ${DISPLAY}`; g.fillText(r.headline.toUpperCase(), 62, hy)
      for (let col = 0; col < 3; col++) lined(g, 36 + col * 300, hy + 40, 270, Math.max(2, Math.floor((h - hy - 56) / 24)), 24, '#6f6b63', rnd, 7)
    }
  })

  // THE TEAM SHEET: the XV, typed, on the clipboard
  at(R.sheet, () => {
    const { w, h } = R.sheet
    g.fillStyle = '#f4f1e8'; g.fillRect(0, 0, w, h)
    g.fillStyle = ink; g.font = `700 34px ${DISPLAY}`; g.textAlign = 'left'
    g.fillText('TEAM SHEET', 36, 70)
    g.fillStyle = grey; g.font = `400 20px ${BODY}`; g.fillText(spec.club.name, 36, 98)
    const names = spec.teamSheet ?? []
    g.font = `400 24px ${BODY}`
    for (let i = 0; i < 15; i++) {
      const y = 140 + i * 37
      g.fillStyle = grey; g.textAlign = 'right'; g.fillText(String(i + 1), 72, y)
      g.textAlign = 'left'; g.fillStyle = ink
      if (names[i]) g.fillText(names[i], 92, y)
      else { g.fillStyle = '#c9c4b8'; g.fillRect(92, y - 6, 260, 3) }
    }
    if (names.length) { g.strokeStyle = '#1f3a8a'; g.lineWidth = 3; g.beginPath(); g.moveTo(300, h - 40); g.bezierCurveTo(340, h - 80, 380, h - 10, 460, h - 52); g.stroke() }
  })

  // THE PAPER PITCH: lines in pencil on squared paper (the discs on it are real pucks)
  at(R.pitch, () => {
    const { w, h } = R.pitch
    g.fillStyle = '#f1ede2'; g.fillRect(0, 0, w, h)
    g.strokeStyle = 'rgba(90,120,150,.18)'; g.lineWidth = 2
    for (let x = 0; x < w; x += 36) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke() }
    for (let y = 0; y < h; y += 36) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke() }
    g.strokeStyle = '#3d4a44'; g.lineWidth = 5
    const m = 60
    g.strokeRect(m, m, w - 2 * m, h - 2 * m)
    g.lineWidth = 3
    for (const f of [0.1, 0.32, 0.5, 0.68, 0.9]) { g.setLineDash(f === 0.5 ? [] : [16, 12]); g.beginPath(); g.moveTo(m + (w - 2 * m) * f, m); g.lineTo(m + (w - 2 * m) * f, h - m); g.stroke() }
    g.setLineDash([])
    g.fillStyle = '#3d4a44'; g.font = `700 30px ${DISPLAY}`; g.textAlign = 'left'
    if (!spec.fresh) g.fillText(spec.plan ?? '', m, m - 16)
  })

  // THE CUTTINGS: the quiet firsts of the career, as the papers ran them
  const cuts = spec.fresh ? [] : (spec.cuttings ?? []).slice(0, 3)
  cuts.forEach((cut, i) => at(R[`cut${i}`], () => {
    const { w, h } = R.cut0
    g.fillStyle = i % 2 ? '#e8dfca' : '#ece4d0'; g.fillRect(0, 0, w, h)
    g.fillStyle = '#5a564e'; g.font = `500 24px ${BODY}`; g.textAlign = 'left'; g.fillText(cut.date, 26, 40)
    g.fillStyle = ink; g.fillRect(26, 52, w - 52, 4)
    // the headline, wrapped, as large as the cutting allows (it has to read across the room). The
    // ledger's line is a sentence or two in the reader's language: Japanese has no spaces, so it
    // breaks between characters
    const text = cut.headline.toUpperCase()
    const cjk = /[\u3000-\u9fff\uff00-\uffef]/.test(text)
    const words = cjk ? [...text] : text.split(' ')
    const wrap = (fs: number) => {
      g.font = `700 ${fs}px ${DISPLAY}`
      const out: string[] = []; let line = ''
      for (const wd of words) { const t = line ? (cjk ? line + wd : `${line} ${wd}`) : wd; if (g.measureText(t).width > w - 52 && line) { out.push(line); line = wd } else line = t }
      if (line) out.push(line)
      return out
    }
    let fs = 78, ls = wrap(fs)
    const rows = (f: number) => (f >= 56 ? 4 : f >= 44 ? 5 : 7)
    while ((ls.length > rows(fs) || ls.some(l => g.measureText(l).width > w - 52)) && fs > 30) { fs -= 4; ls = wrap(fs) }
    let y = 60 + fs
    for (const l of ls) { g.fillText(l, 26, y); y += fs * 0.98 }
    y -= fs * 0.98
    if (cut.sub) { g.font = `500 30px ${BODY}`; g.fillStyle = '#3e3b35'; g.fillText(cut.sub, 26, y + 46); y += 46 }
    g.fillStyle = '#8f9a8a'; g.fillRect(26, y + 24, w - 52, Math.max(40, Math.min(150, h - y - 120)))
    lined(g, 26, y + 24 + Math.max(40, Math.min(150, h - y - 120)) + 24, w - 52, Math.max(2, Math.floor((h - y - 240) / 26)), 26, '#7a766d', rnd, 7)
  }))

  // THE RECORD GATE: the ticket from the biggest crowd of the era
  at(R.ticket, () => {
    const { w, h } = R.ticket
    g.fillStyle = '#e9be68'; g.fillRect(0, 0, w, h)
    g.fillStyle = '#a07a34'; for (let y = 10; y < h; y += 22) g.fillRect(w - 140, y, 4, 12)
    g.fillStyle = '#2a2016'; g.font = `700 40px ${DISPLAY}`; g.textAlign = 'left'
    g.fillText(spec.club.name.toUpperCase(), 30, 64)
    const rg = spec.recordGate
    g.font = `400 26px ${BODY}`
    if (rg) { g.fillText(`v ${rg.opp} · ${rg.date}`, 30, 108); g.font = `700 54px ${DISPLAY}`; g.fillText(rg.att.toLocaleString('en-GB'), 30, 190) }
    g.font = `700 28px ${DISPLAY}`; g.save(); g.translate(w - 70, h / 2); g.rotate(-Math.PI / 2); g.textAlign = 'center'; g.fillText('ADMIT ONE', 0, 10); g.restore()
  })

  // THE CREST ON THE MUG: printed on the mug's colour
  at(R.crest, () => {
    const { w, h } = R.crest
    g.fillStyle = '#f2efe8'; g.fillRect(0, 0, w, h)
    drawCrest(g, w / 2, h / 2, h * 0.82, spec.club.colors, spec.club.code)
  })
  at(R.rim, () => { g.fillStyle = '#f2efe8'; g.fillRect(0, 0, R.rim.w, R.rim.h) })

  // THE RUG: a worn wool rug, a border of two bands and a field of small lozenges
  at(R.rug, () => {
    const { w, h } = R.rug, base = new THREE.Color(rug)
    const tone = (k: number) => '#' + base.clone().lerp(new THREE.Color(k < 0 ? '#000000' : '#f3e6cc'), Math.abs(k)).getHexString()
    g.fillStyle = tone(0); g.fillRect(0, 0, w, h)
    // the border: a dark outer band, a thin pale line, a patterned band, a thin line, the field
    g.fillStyle = tone(-0.3); g.fillRect(10, 10, w - 20, h - 20)
    g.fillStyle = tone(0.16); g.fillRect(22, 22, w - 44, h - 44)
    g.fillStyle = tone(-0.12); g.fillRect(26, 26, w - 52, h - 52)
    for (let x = 34; x < w - 34; x += 16) for (const y of [34, h - 42]) { g.fillStyle = tone(0.1); g.fillRect(x, y, 8, 8) }
    for (let y = 50; y < h - 50; y += 16) for (const x of [34, w - 42]) { g.fillStyle = tone(0.1); g.fillRect(x, y, 8, 8) }
    g.fillStyle = tone(0.16); g.fillRect(50, 50, w - 100, h - 100)
    g.fillStyle = tone(0); g.fillRect(54, 54, w - 108, h - 108)
    // the field: a quiet lattice of small lozenges, a medallion in the middle
    for (let y = 78, r = 0; y < h - 66; y += 28, r++) for (let x = 80 + (r % 2) * 18; x < w - 70; x += 36) {
      g.fillStyle = tone(-0.1)
      g.beginPath(); g.moveTo(x, y - 7); g.lineTo(x + 6, y); g.lineTo(x, y + 7); g.lineTo(x - 6, y); g.closePath(); g.fill()
    }
    g.fillStyle = tone(-0.2); g.beginPath(); g.ellipse(w / 2, h / 2, 86, 60, 0, 0, Math.PI * 2); g.fill()
    g.fillStyle = tone(-0.08); g.beginPath(); g.ellipse(w / 2, h / 2, 74, 50, 0, 0, Math.PI * 2); g.fill()
    // the wool: a fine noise, and the wear in the middle where the chair goes
    const id = g.getImageData(R.rug.x, R.rug.y, w, h)
    for (let i = 0; i < id.data.length; i += 4) { const n = (rnd() - 0.5) * 18; id.data[i] += n; id.data[i + 1] += n; id.data[i + 2] += n }
    g.putImageData(id, R.rug.x, R.rug.y)
    const wear = g.createRadialGradient(w * 0.5, h * 0.62, 10, w * 0.5, h * 0.62, w * 0.34)
    wear.addColorStop(0, 'rgba(240,225,200,.16)'); wear.addColorStop(1, 'rgba(240,225,200,0)')
    g.fillStyle = wear; g.fillRect(0, 0, w, h)
  })

  // THE CLOCK'S FACE: the hours as marks, the club's code small under the twelve, the time of day
  at(R.clock, () => {
    const { w } = R.clock, c = w / 2
    g.fillStyle = '#1d2124'; g.fillRect(0, 0, w, w)
    g.fillStyle = '#f4f0e6'; g.beginPath(); g.arc(c, c, c - 4, 0, Math.PI * 2); g.fill()
    g.fillStyle = ink
    for (let i = 0; i < 60; i++) {
      const a = i / 60 * Math.PI * 2, big = i % 5 === 0
      g.save(); g.translate(c, c); g.rotate(a); g.fillRect(-(big ? 5 : 2), -c + 16, big ? 10 : 4, big ? 34 : 12); g.restore()
    }
    g.font = `700 30px ${DISPLAY}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#6a6458'
    g.fillText(spec.club.code, c, c - 62)
    // the time: a Monday morning in the day, the evening under the lights
    const [hh, mm] = night ? [7, 40] : spec.look === 'golden' ? [4, 20] : [10, 8]
    const hand = (a: number, len: number, wd: number, col: string) => { g.save(); g.translate(c, c); g.rotate(a); g.fillStyle = col; g.fillRect(-wd / 2, -len, wd, len + 22); g.restore() }
    hand((hh + mm / 60) / 12 * Math.PI * 2, c * 0.5, 14, ink)
    hand(mm / 60 * Math.PI * 2, c * 0.74, 9, ink)
    g.fillStyle = '#b32a2a'; g.beginPath(); g.arc(c, c, 11, 0, Math.PI * 2); g.fill()
  })

  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  t.generateMipmaps = true
  return t
}

/** a geometry's UVs squeezed into one region of the atlas */
function toRegion(geo: THREE.BufferGeometry, r: Region): THREE.BufferGeometry {
  const uv = geo.attributes.uv
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (r.x + uv.getX(i) * r.w) / ATLAS, 1 - (r.y + (1 - uv.getY(i)) * r.h) / ATLAS)
  }
  return geo
}

// ---------------------------------------------------------------------------
// THE BUILD

export interface OfficeScene {
  scene: THREE.Scene
  anchors: Record<string, [number, number, number]>
  /** the plane outside the window that carries the ground's picture */
  outside: THREE.Mesh
  sun: THREE.DirectionalLight
  chair: THREE.Object3D
  /** the empty places and their lines (with showSlots) */
  slots: OfficeSlot[]
  /** every place for an earned thing and what is in it */
  places: OfficePlace[]
  /** the books on the shelf, each with its box in the room, for a tap */
  spines: { pick: SeasonPick; min: THREE.Vector3; max: THREE.Vector3 }[]
  /** the dust in the window's light (null on a night or a dull day) and how it moves */
  motes: THREE.Points | null
  drift: ((t: number) => void) | null
  dispose: () => void
}

export function buildOffice(spec: OfficeSpec): OfficeScene {
  const S = STYLES[spec.style]
  const kit = discKit(spec.club.colors)
  const L = lookColours(spec.look)
  const night = L.night
  const scene = new THREE.Scene()
  const root = new THREE.Group(); scene.add(root)
  const rnd = rng(31)

  // plain colours are shared and painted into the vertices (bake.ts): the whole room's paint is one draw
  const MATS = new Map<string, THREE.MeshLambertMaterial>()
  const mat = (c: string) => {
    let m = MATS.get(c)
    if (!m) { m = new THREE.MeshLambertMaterial({ color: c, flatShading: true }); m.userData.paint = true; MATS.set(c, m) }
    return m
  }
  const box = (w: number, h: number, d: number, c: string | THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = root) => {
    const o = new THREE.Mesh(BOX, typeof c === 'string' ? mat(c) : c)
    o.scale.set(w, h, d); o.position.set(x, y + h / 2, z); o.castShadow = true; o.receiveShadow = true
    parent.add(o); return o
  }
  const mesh = (geo: THREE.BufferGeometry, c: string | THREE.Material, parent: THREE.Object3D = root) => {
    const o = new THREE.Mesh(geo, typeof c === 'string' ? mat(c) : c); o.castShadow = true; o.receiveShadow = true; parent.add(o); return o
  }
  const shade = (c: string, k: number) => '#' + new THREE.Color(c).lerp(new THREE.Color(k < 0 ? '#000000' : '#ffffff'), Math.abs(k)).getHexString()

  // METAL: the trophies, the lamp's brass, the handles. Phong so they catch the window and the lamp.
  const GOLD = new THREE.MeshPhongMaterial({ color: '#c99a3e', specular: '#ffe3a0', shininess: 70, flatShading: true })
  const SILVER = new THREE.MeshPhongMaterial({ color: '#b9bec2', specular: '#ffffff', shininess: 80, flatShading: true })
  const BRASS = new THREE.MeshPhongMaterial({ color: S.metal, specular: '#ffffff', shininess: 50, flatShading: true })
  const CERAMIC = new THREE.MeshPhongMaterial({ color: '#f2efe8', specular: '#ffffff', shininess: 40 })

  // ---- THE SHELL: floor, walls with the window cut out, ceiling ----
  {
    // the floor: boards (timber), carpet (painted), large polished slabs (modern)
    if (spec.style === 'timber') {
      for (let x = X0, i = 0; x < X1; x += 0.16, i++) box(0.158, 0.03, ZF - ZB, S.floor[i % S.floor.length], x + 0.08, -0.03, (ZB + ZF) / 2)
    } else if (spec.style === 'modern') {
      for (let x = X0, i = 0; x < X1; x += 0.9, i++) for (let z = ZB, j = 0; z < ZF; z += 0.9, j++)
        box(0.896, 0.03, 0.896, S.floor[(i + j * 2) % S.floor.length], x + 0.45, -0.03, z + 0.45)
    } else box(X1 - X0, 0.03, ZF - ZB, S.floor[0], (X0 + X1) / 2, -0.03, (ZB + ZF) / 2)
    // the back wall in four pieces round the window, so the daylight comes through the hole
    const T = 0.16
    box(WIN.x0 - X0, H, T, S.wall, (X0 + WIN.x0) / 2, 0, ZB - T / 2)
    box(X1 - WIN.x1, H, T, S.wall, (WIN.x1 + X1) / 2, 0, ZB - T / 2)
    box(WIN.x1 - WIN.x0, WIN.y0, T, S.wall, (WIN.x0 + WIN.x1) / 2, 0, ZB - T / 2)
    box(WIN.x1 - WIN.x0, H - WIN.y1, T, S.wall, (WIN.x0 + WIN.x1) / 2, WIN.y1, ZB - T / 2)
    // the side walls and the ceiling
    box(T, H, ZF - ZB, S.wall, X0 - T / 2, 0, (ZB + ZF) / 2)
    box(T, H, ZF - ZB, S.wall, X1 + T / 2, 0, (ZB + ZF) / 2)
    box(X1 - X0 + 2 * T, 0.08, ZF - ZB + T, S.ceiling, (X0 + X1) / 2, H, (ZB + ZF) / 2 - T / 2)
    // skirting, dado rail and (timber, painted) the panelling below it
    const dado = 1.0
    const run = (x0: number, x1: number, z: number) => {
      box(x1 - x0, 0.12, 0.025, S.skirting, (x0 + x1) / 2, 0, z + 0.012)
      if (!S.panelled) return
      box(x1 - x0, dado - 0.12, 0.012, S.dado, (x0 + x1) / 2, 0.12, z + 0.006)
      box(x1 - x0, 0.045, 0.04, S.skirting === '#e6e1d4' ? '#e6e1d4' : S.panel, (x0 + x1) / 2, dado - 0.02, z + 0.02)
      // raised panels
      const n = Math.max(1, Math.round((x1 - x0) / 0.55)), pw = (x1 - x0) / n
      for (let i = 0; i < n; i++) box(pw - 0.12, dado - 0.36, 0.02, S.panel, x0 + pw * (i + 0.5), 0.24, z + 0.016)
    }
    run(X0, WIN.x0, ZB); run(WIN.x1, X1, ZB)
    // the side walls' skirting and dado, turned
    for (const [x, s] of [[X0, 1], [X1, -1]] as const) {
      const g = new THREE.Group(); g.position.set(x, 0, 0); g.rotation.y = s * Math.PI / 2; root.add(g)
      box(ZF - ZB, 0.12, 0.025, S.skirting, -s * (ZB + ZF) / 2, 0, 0.012, g)
      if (S.panelled) {
        box(ZF - ZB, dado - 0.12, 0.012, S.dado, -s * (ZB + ZF) / 2, 0.12, 0.006, g)
        box(ZF - ZB, 0.045, 0.04, S.panel, -s * (ZB + ZF) / 2, dado - 0.02, 0.02, g)
      }
    }
    // the skirting's moulded top, the picture rail and the cornice, round the three walls
    const trim = spec.style === 'modern' ? S.wall : S.skirting === '#e6e1d4' ? '#e6e1d4' : S.dado
    const plaster = shade(S.ceiling, -0.06), plaster2 = shade(S.ceiling, -0.14)
    const along = (len: number, hgt: number, dep: number, c: string, y: number, out: number) => {
      // the back wall run, and the two side walls' (turned)
      box(len, hgt, dep, c, (X0 + X1) / 2, y, ZB + out)
      for (const [x, sg] of [[X0, 1], [X1, -1]] as const) {
        const g = new THREE.Group(); g.position.set(x, 0, 0); g.rotation.y = sg * Math.PI / 2; root.add(g)
        box(ZF - ZB, hgt, dep, c, -sg * (ZB + ZF) / 2, y, out, g)
      }
    }
    if (spec.style !== 'modern') {
      along(X1 - X0, 0.022, 0.04, S.skirting, 0.12, 0.02)                 // the skirting's rounded top
      along(X1 - X0, 0.035, 0.03, trim, H - 0.34, 0.015)                   // the picture rail
      // the cornice: three steps out from the wall, deepest at the ceiling
      along(X1 - X0, 0.03, 0.025, plaster2, H - 0.17, 0.012)
      along(X1 - X0, 0.05, 0.06, plaster, H - 0.14, 0.03)
      along(X1 - X0, 0.06, 0.1, S.ceiling, H - 0.09, 0.05)
    } else {
      // a new build: a shadow gap at the ceiling and a flush skirting with a steel edge
      along(X1 - X0, 0.012, 0.03, '#2b2e30', 0.12, 0.016)
      along(X1 - X0, 0.025, 0.012, shade(S.wall, -0.35), H - 0.035, 0.006)
    }
  }

  // ---- THE WINDOW: frame, mullion and transom, the sill, the glass ----
  {
    const F = S.frame, fw = 0.07, fd = 0.12
    const cx = (WIN.x0 + WIN.x1) / 2, ww = WIN.x1 - WIN.x0, wh = WIN.y1 - WIN.y0
    const z = ZB - 0.06
    box(ww, fw, fd, F, cx, WIN.y1 - fw, z)
    box(ww, fw, fd, F, cx, WIN.y0, z)
    box(fw, wh, fd, F, WIN.x0 + fw / 2, WIN.y0, z)
    box(fw, wh, fd, F, WIN.x1 - fw / 2, WIN.y0, z)
    if (spec.style === 'modern') {
      // one big pane with a slim steel transom low down
      box(ww, 0.04, fd, F, cx, WIN.y0 + 0.42, z)
    } else {
      // a sash: a mullion and a transom, and glazing bars in the top lights
      box(0.05, wh, fd * 0.8, F, cx, WIN.y0, z)
      box(ww, 0.05, fd * 0.8, F, cx, WIN.y0 + wh * 0.58, z)
      for (const f of [0.25, 0.75]) box(0.025, wh * 0.42 - 0.06, 0.05, F, WIN.x0 + ww * f, WIN.y0 + wh * 0.58 + 0.03, z)
    }
    // the inside sill board and the reveal round the opening
    box(ww + 0.2, 0.04, 0.2, spec.style === 'modern' ? '#cfcbc3' : spec.style === 'painted' ? '#e6e1d4' : S.panel, cx, WIN.y0 - 0.04, ZB + 0.06)
    // the glass: barely there, a breath of the sky on it
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(ww, wh), new THREE.MeshBasicMaterial({ color: night ? '#5a6a80' : '#e8f0f4', transparent: true, opacity: night ? 0.10 : 0.06, depthWrite: false }))
    glass.position.set(cx, WIN.y0 + wh / 2, ZB - 0.05); glass.userData.keep = true; root.add(glass)
  }
  // THE OUTSIDE: a far plane carrying the ground (drawn by windowView into its texture)
  const outside = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#ffffff' }))
  // each shot places it (placeOutside) so the opening frames that shot's part of the view
  outside.userData.keep = true
  root.add(outside)

  // ---- THE DESK ----
  const top = DESK.top
  {
    const { x, z, w, d } = DESK
    box(w, 0.05, d, S.desk, x, top - 0.05, z)
    box(w + 0.01, 0.012, d + 0.01, S.deskEdge, x, top - 0.062, z)
    if (spec.style === 'modern') {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(0.04, top - 0.05, 0.04, S.metal, x + sx * (w / 2 - 0.08), 0, z + sz * (d / 2 - 0.08))
      box(w - 0.2, 0.03, 0.03, S.metal, x, top - 0.12, z - d / 2 + 0.08)
    } else {
      // two pedestals of drawers and a modesty panel facing the window
      for (const sx of [-1, 1]) {
        const px = x + sx * (w / 2 - 0.22)
        box(0.42, top - 0.05, d - 0.04, S.desk, px, 0, z)
        for (let i = 0; i < 3; i++) {
          const y = 0.06 + i * 0.22
          box(0.38, 0.19, 0.012, S.deskEdge, px, y, z + d / 2 - 0.01)
          box(0.08, 0.018, 0.02, BRASS, px, y + 0.13, z + d / 2 + 0.005)
        }
      }
      box(w - 0.86, top - 0.25, 0.03, S.desk, x, 0.18, z - d / 2 + 0.04)
      // a leather writing inset on the top (timber and painted)
      box(0.8, 0.004, 0.52, spec.style === 'timber' ? '#2a4a36' : '#3a3530', PITCH.x, top, PITCH.z)
    }
  }

  // ---- THE CHAIR: empty, pushed in under the desk. A low-backed captain's chair (a task chair in
  // the modern room), so from the door the desk reads over it; from the chair (the title) it is
  // not drawn ----
  const chair = new THREE.Group(); scene.add(chair)
  {
    const g = chair; g.position.set(PITCH.x - 0.06, 0, DESK.z + DESK.d / 2 + 0.14); g.rotation.y = 0.16
    const Lth = S.leather, Fr = S.chairFrame
    // five-star base and the column
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.3, arm = new THREE.Group(); arm.rotation.y = a; g.add(arm)
      box(0.04, 0.035, 0.3, Fr, 0, 0.05, 0.15, arm)
      const cst = mesh(new THREE.SphereGeometry(0.03, 6, 4), '#1a1a1a', arm); cst.position.set(0, 0.03, 0.29)
    }
    const col = mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.34, 8), Fr, g); col.position.y = 0.25
    if (spec.style === 'modern') {
      // THE MODERN ROOM'S CHAIR: a task chair, not a captain's. A moulded seat on its gas lift, a
      // mesh back on a curved frame (mid height, so from the door the desk still reads over it),
      // a lumbar band, and loop arms with soft pads
      const mesh2 = '#3a3e42', pad = '#26292c'
      box(0.5, 0.07, 0.48, Lth, 0, 0.42, 0, g)
      box(0.46, 0.02, 0.44, shade(Lth, 0.12), 0, 0.49, -0.01, g)
      box(0.2, 0.04, 0.2, Fr, 0, 0.38, 0, g)                       // the mechanism under the seat
      const back = new THREE.Group(); back.position.set(0, 0.5, 0.25); back.rotation.x = 0.12; g.add(back)
      // the frame: two uprights curving in at the top, a top bar, and the mesh between them
      for (const sx of [-1, 1]) { const u = box(0.03, 0.42, 0.035, Fr, sx * 0.215, 0.02, 0, back); u.rotation.z = sx * -0.05 }
      box(0.44, 0.035, 0.04, Fr, 0, 0.43, 0, back)
      box(0.4, 0.4, 0.012, mesh2, 0, 0.04, 0.004, back)
      box(0.4, 0.07, 0.03, pad, 0, 0.12, -0.012, back)               // the lumbar band
      // the spine from the mechanism up to the back
      const sp = box(0.05, 0.16, 0.03, Fr, 0, 0.36, 0.22, g); sp.rotation.x = 0.35
      // loop arms: a post up from the seat, the pad along the top
      for (const sx of [-1, 1]) {
        box(0.03, 0.2, 0.04, Fr, sx * 0.255, 0.46, 0.06, g)
        box(0.06, 0.025, 0.24, pad, sx * 0.255, 0.66, 0.02, g)
      }
    } else {
      // the seat: a cushion with a rolled front edge
      box(0.48, 0.08, 0.46, Lth, 0, 0.42, 0, g)
      box(0.5, 0.03, 0.48, shade(Lth, -0.3), 0, 0.4, 0, g)
      // the low curved back of a captain's chair: a band round the seat's back half, arms at its ends
      const n = 7
      for (let i = 0; i < n; i++) {
        const a = (i / (n - 1) - 0.5) * Math.PI * 0.95, rr = 0.25
        const seg = box(0.13, 0.26, 0.06, Lth, Math.sin(a) * rr, 0.5, Math.cos(a) * rr * 0.92, g); seg.rotation.y = a
      }
      // the rail on top in the frame's wood
      for (let i = 0; i < n; i++) {
        const a = (i / (n - 1) - 0.5) * Math.PI * 0.95, rr = 0.255
        const seg = box(0.135, 0.035, 0.08, Fr, Math.sin(a) * rr, 0.76, Math.cos(a) * rr * 0.92, g); seg.rotation.y = a
      }
    }
  }

  // ---- THE SIDEBOARD (the trophy shelf) and the whiteboard above it ----
  {
    const { x0, x1, d, h } = SIDEBOARD, cx = (x0 + x1) / 2, z = ZB + d / 2
    box(x1 - x0, h - 0.06, d, S.sideboard, cx, 0.06, z)
    box(x1 - x0 + 0.03, 0.035, d + 0.03, spec.style === 'painted' ? '#d8d2c4' : shade(S.sideboard, -0.15), cx, h - 0.035, z)
    const n = 3, dw = (x1 - x0 - 0.08) / n
    for (let i = 0; i < n; i++) {
      const dx = x0 + 0.04 + dw * (i + 0.5)
      box(dw - 0.03, h - 0.2, 0.012, shade(S.sideboard, -0.1), dx, 0.12, ZB + d + 0.004)
      box(0.1, 0.018, 0.02, BRASS, dx, h - 0.24, ZB + d + 0.012)
    }
  }
  {
    // the whiteboard: an aluminium frame and the board (the board's face is in the paper)
    const bw = 1.12, bh = 0.79, cx = (SIDEBOARD.x0 + SIDEBOARD.x1) / 2, y0 = 1.3
    box(bw + 0.05, bh + 0.05, 0.025, '#a7acb0', cx, y0 - 0.025, ZB + 0.012)
    box(0.5, 0.025, 0.06, '#a7acb0', cx, y0 - 0.06, ZB + 0.03)
    // the marker pens on the tray
    for (const [i, c] of (['#20305e', '#b32a2a', '#1f2a24'] as const).entries()) { const p = mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.13, 6), c); p.rotation.z = Math.PI / 2; p.position.set(cx - 0.12 + i * 0.07, y0 - 0.025, ZB + 0.035) }
  }

  // ---- THE LAMP on the desk ----
  const lampHead = new THREE.Vector3()
  {
    const x = DESK.x - 0.66, z = DESK.z - 0.18
    if (spec.style === 'modern') {
      // a plain desk lamp: a weighted disc, a slim stem leaning in, a small dome turned down onto the desk
      const base = mesh(new THREE.CylinderGeometry(0.07, 0.075, 0.018, 18), S.metal); base.position.set(x, top + 0.009, z)
      const stem = mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.42, 6), S.metal); stem.position.set(x + 0.05, top + 0.21, z + 0.02); stem.rotation.z = -0.24
      const sh = mesh(new THREE.SphereGeometry(0.075, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2), S.shade); sh.position.set(x + 0.1, top + 0.43, z + 0.04)
      ;(sh.material).side = THREE.DoubleSide
      lampHead.set(x + 0.1, top + 0.4, z + 0.04)
    } else {
      // a banker's lamp: brass base and stem, a shade over a long bulb
      const base = mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.03, 16), BRASS); base.position.set(x, top + 0.015, z)
      const stem = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.34, 8), BRASS); stem.position.set(x, top + 0.18, z)
      const sh = mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.36, 16, 1, true, -Math.PI / 2 - 0.15, Math.PI + 0.3), S.shade)
      sh.rotation.set(0, 0, Math.PI / 2); sh.position.set(x, top + 0.38, z + 0.02); sh.scale.set(1, 1, 1)
      ;(sh.material).side = THREE.DoubleSide
      lampHead.set(x, top + 0.34, z + 0.04)
    }
    const bulb = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.16, 3, 8), new THREE.MeshBasicMaterial({ color: '#fff1cf' }))
    bulb.rotation.z = Math.PI / 2; bulb.position.copy(lampHead).add(new THREE.Vector3(0, 0.02, 0)); bulb.userData.keep = true
    if (spec.style === 'modern') { bulb.scale.set(0.4, 0.25, 0.4); bulb.position.y -= 0.01 }
    root.add(bulb)
  }

  // ---- PAPER: everything printed is one mesh on one canvas ----
  const paperGeos: THREE.BufferGeometry[] = []
  const atlas = paperAtlas(spec, kit, S.rug, night)
  const PAPER = new THREE.MeshLambertMaterial({ map: atlas })
  const tmpO = new THREE.Object3D()
  /** a printed plane w x h, region r, posed by (pos, rotation) */
  const sheet = (r: Region, w: number, h: number, pos: [number, number, number], rot: [number, number, number]) => {
    const geo = toRegion(new THREE.PlaneGeometry(w, h), r)
    tmpO.position.set(...pos); tmpO.rotation.set(...rot); tmpO.updateMatrix()
    geo.applyMatrix4(tmpO.matrix); paperGeos.push(geo)
  }
  // the whiteboard's face
  sheet(R.board, 1.1, 0.77, [(SIDEBOARD.x0 + SIDEBOARD.x1) / 2, 1.3 + 0.385, ZB + 0.026], [0, 0, 0])

  // where things on the desk lie (x, z), set out so each reads on its own from the door
  const BACK = { x: DESK.x - 0.42, z: DESK.z + 0.12, w: 0.46, rot: 0.14 }
  const SHEET = { x: DESK.x + 0.73, z: DESK.z + 0.04, w: 0.28, rot: -0.16 }
  const MUG = { x: DESK.x - 0.76, z: DESK.z + 0.3, r: 0.05, h: 0.115 }
  const anchors: Record<string, [number, number, number]> = {
    board: [(SIDEBOARD.x0 + SIDEBOARD.x1) / 2, 2.05, ZB],
    window: [0.2, 2.05, ZB],
    shelf: [-1.3, SIDEBOARD.h + 0.02, ZB + 0.24],
    wall: [TICKET_X, 2.08, ZB],
    ticket: [TICKET_X, 2.28, ZB],
    sheet: [SHEET.x, top, SHEET.z],
    pitch: [PITCH.x, top, PITCH.z],
    back: [BACK.x, top, BACK.z],
    mug: [MUG.x, top + MUG.h, MUG.z],
    clock: [-1.26, 2.32, ZB],
    hook: [HOOK.x, HOOK.y, ZB + 0.06],
    books: [(CASE.x0 + CASE.x1) / 2, CASE.shelf + 0.2, ZB + CASE.d],
  }

  // ---- THE DESK TOP: the paper pitch with the XV on it, the team sheet, the back page, the mug, a pen ----
  const discsOn: { x: number; z: number; kit: Kit }[] = []
  {
    // the paper pitch, square to the chair, in the middle of the desk: blank pencil lines for a new career
    const pw = PITCH.w, ph = pw * (R.pitch.h / R.pitch.w)
    const pcx = PITCH.x, pcz = PITCH.z, turn = 0.03
    sheet(R.pitch, pw, ph, [pcx, top + 0.007, pcz], [-Math.PI / 2, 0, turn])
    if (!spec.fresh) {
      // the XV as pucks on it, in the formation, the attack going away from the chair
      const shape = spec.formation ?? SHAPE
      const c = Math.cos(turn), sn = Math.sin(turn)
      for (const s of shape) {
        const fx = s.x - 0.5, fy = (0.06 + s.y * 0.88) - 0.5
        const lx = fx * (pw - 0.07), lz = fy * (ph - 0.07)
        discsOn.push({ x: pcx + lx * c + lz * sn, z: pcz - lx * sn + lz * c, kit })
      }
      // the team sheet on its clipboard, to the right
      {
        const cw = SHEET.w, ch = cw * (R.sheet.h / R.sheet.w)
        const g = new THREE.Group(); g.position.set(SHEET.x, top, SHEET.z); g.rotation.y = SHEET.rot; root.add(g)
        box(cw + 0.03, 0.008, ch + 0.05, spec.style === 'modern' ? '#2b2e30' : '#7a5a3c', 0, 0, 0.01, g)
        box(0.12, 0.02, 0.04, SILVER, 0, 0.008, -ch / 2, g)
        g.updateMatrixWorld(true)
        const geo = toRegion(new THREE.PlaneGeometry(cw, ch), R.sheet)
        tmpO.position.set(0, 0.0095, 0.012); tmpO.rotation.set(-Math.PI / 2, 0, 0); tmpO.updateMatrix()
        geo.applyMatrix4(tmpO.matrix); geo.applyMatrix4(g.matrixWorld); paperGeos.push(geo)
      }
      // the back page, folded once, to the left, turned to the chair
      if (spec.lastResult) sheet(R.back, BACK.w, BACK.w * (R.back.h / R.back.w), [BACK.x, top + 0.004, BACK.z], [-Math.PI / 2, 0, BACK.rot])
      // a pen by the team sheet
      const pen = mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.15, 8), '#16191c'); pen.rotation.order = 'YXZ'; pen.rotation.set(Math.PI / 2, -0.5, 0)
      pen.position.set(SHEET.x - 0.2, top + 0.006, SHEET.z + 0.2)
    }
  }
  // THE MUG: there on any day, the crest on it (a new career still has a mug)
  {
    const { x: mx, z: mz, r, h } = MUG, y0 = top + 0.006
    const body = mesh(new THREE.CylinderGeometry(r, r * 0.93, h, 24, 1, true), CERAMIC); body.position.set(mx, y0 + h / 2, mz)
    ;(body.material).side = THREE.DoubleSide
    const bottom = mesh(new THREE.CircleGeometry(r * 0.93, 24), CERAMIC); bottom.rotation.x = -Math.PI / 2; bottom.position.set(mx, y0 + 0.001, mz)
    const tea = mesh(new THREE.CircleGeometry(r * 0.97, 24), '#3a2416'); tea.rotation.x = -Math.PI / 2; tea.position.set(mx, y0 + h * 0.82, mz)
    const handle = mesh(new THREE.TorusGeometry(r * 0.62, r * 0.17, 6, 12, Math.PI), CERAMIC)
    handle.rotation.set(0, 0.5, -Math.PI / 2); handle.position.set(mx + r * 0.9, y0 + h / 2, mz + r * 0.35)
    // the crest band, printed on the side that faces the door and the chair (+z)
    const band = toRegion(new THREE.CylinderGeometry(r * 1.012, r * 0.942, h * 0.74, 18, 1, true, -0.6, 1.2), R.crest)
    tmpO.position.set(mx, y0 + h / 2, mz); tmpO.rotation.set(0, 0, 0); tmpO.updateMatrix(); band.applyMatrix4(tmpO.matrix)
    band.deleteAttribute('normal'); band.computeVertexNormals()
    paperGeos.push(band)
  }

  // the pucks on the paper: two instanced meshes (the kit rim and the face), two draws for the XV
  if (discsOn.length) {
    const r = 0.016, hgt = 0.006
    const rim = new THREE.InstancedMesh(new THREE.CylinderGeometry(r, r, hgt, 16), new THREE.MeshLambertMaterial({ color: kit.ring }), discsOn.length)
    const face = new THREE.InstancedMesh(new THREE.CylinderGeometry(r * 0.82, r * 0.82, hgt + 0.0012, 16), new THREE.MeshLambertMaterial({ color: kit.fill }), discsOn.length)
    const m4 = new THREE.Matrix4()
    discsOn.forEach((d, i) => { m4.makeTranslation(d.x, top + 0.009 + hgt / 2, d.z); rim.setMatrixAt(i, m4); face.setMatrixAt(i, m4) })
    rim.castShadow = true; rim.receiveShadow = true; face.receiveShadow = true
    root.add(rim, face)
  }

  // ---- THE EARNED THINGS ----
  // Every earned thing has a place of its kind (officeplaces.ts): the manager's choice, or the
  // room's own order. Five places on the sideboard for the trophies and the caps, two big frames
  // for the shirts, four small ones for the cuttings and the record gate ticket.
  const shelfY = SIDEBOARD.h, shelfZ = ZB + SIDEBOARD.d / 2 + 0.02
  const trophySlots = [-1.5, -1.25, -1.0, -1.37].map((x, i) => ({ x, z: shelfZ + (i === 3 ? 0.1 : -0.02) }))
  const PLACE_AT: Record<string, { x: number; y: number; z: number }> = {
    'shelf-1': { ...trophySlots[0], y: shelfY }, 'shelf-2': { ...trophySlots[1], y: shelfY }, 'shelf-3': { ...trophySlots[2], y: shelfY },
    // the fifth in the front row too, clear of the desk lamp, which hides the sideboard's far end from the door
    'shelf-4': { ...trophySlots[3], y: shelfY }, 'shelf-5': { x: CAP_AT.x, z: shelfZ + 0.1, y: shelfY },
    // the shirts and the cuttings sit a step in from the corner, which is the coat hook's
    'frame-1': { x: 1.24, y: 1.5, z: ZB }, 'frame-2': { x: 1.7, y: 1.5, z: ZB },
    'small-1': { x: 1.13, y: 1.0, z: ZB }, 'small-2': { x: 1.46, y: 1.0, z: ZB }, 'small-3': { x: 1.79, y: 1.0, z: ZB },
    // the record gate ticket's own place, over the first shirt
    'small-4': { x: TICKET_X, y: 2.2, z: ZB },
  }
  const earned = (kind: ItemKind, list: Placed[] | undefined) => (spec.fresh ? [] : list ?? []).map((x, i): PlacedItem & { i: number } => ({ id: x.id ?? `${kind}:${i}`, kind, place: x.place, i }))
  const all = [
    ...earned('trophy', spec.trophies), ...earned('cap', spec.caps), ...earned('shirt', spec.shirts),
    // the paper has room for three cuttings
    ...earned('cutting', spec.cuttings?.slice(0, 3)), ...earned('ticket', spec.recordGate ? [spec.recordGate] : []),
  ]
  const placed = resolvePlaces(all).at
  const where = (kind: ItemKind) => all.filter(x => x.kind === kind && placed.has(x.id)).map(x => ({ i: x.i, id: x.id, p: PLACE_AT[placed.get(x.id)!] }))
  // TROPHIES on the sideboard: a cup with handles, a plate on a stand, the big European cup
  const trophies = where('trophy')
  trophies.forEach(({ i, p: s }) => {
    const t = spec.trophies![i], m = t.kind === 'plate' || t.kind === 'cup' ? SILVER : GOLD
    const plinth = spec.style === 'modern' ? '#1d2022' : '#2a1d15'
    box(0.14, 0.06, 0.14, plinth, s.x, shelfY, s.z)
    if (t.kind === 'plate') {
      const p = mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.012, 24), m); p.rotation.x = Math.PI / 2 - 0.25; p.position.set(s.x, shelfY + 0.2, s.z)
      const st = mesh(new THREE.CylinderGeometry(0.01, 0.02, 0.12, 6), m); st.position.set(s.x, shelfY + 0.1, s.z - 0.02)
      return
    }
    const big = t.kind === 'europe' ? 1.35 : t.kind === 'league' ? 1.1 : 0.9
    const prof = [[0.0, 0], [0.05, 0], [0.05, 0.02], [0.02, 0.05], [0.016, 0.12], [0.03, 0.15], [0.075, 0.2], [0.09, 0.27], [0.085, 0.3], [0.0, 0.3]]
      .map(([x, y]) => new THREE.Vector2(x * big, y * big))
    const cup = mesh(new THREE.LatheGeometry(prof, 14), m); cup.position.set(s.x, shelfY + 0.06, s.z)
    for (const sx of [-1, 1]) {
      const hdl = mesh(new THREE.TorusGeometry(0.045 * big, 0.008 * big, 5, 10, Math.PI), m)
      hdl.position.set(s.x + sx * 0.085 * big, shelfY + 0.06 + 0.22 * big, s.z); hdl.rotation.z = sx > 0 ? -Math.PI / 2 : Math.PI / 2
    }
    if (t.kind === 'league') { const lid = mesh(new THREE.ConeGeometry(0.05 * big, 0.08 * big, 10), m); lid.position.set(s.x, shelfY + 0.06 + 0.34 * big, s.z) }
  })
  // CAPS: a velvet cap with a gold tassel for each national job, in the nation's colours: the
  // crown in the shirt's, the peak in the second. In the sideboard's front row unless moved
  const caps = where('cap')
  caps.forEach(({ i, p: s }) => {
    const c = spec.caps![i]
    const x = s.x, z = Math.min(s.z + 0.06, shelfZ + 0.1), y = shelfY
    const crown = mesh(new THREE.SphereGeometry(0.075, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), c.colour); crown.scale.y = 0.7; crown.position.set(x, y + 0.01, z)
    const peak = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.008, 12, 1, false, -0.9, 1.8), c.trim ?? c.colour); peak.position.set(x, y + 0.008, z + 0.05)
    const braid = mesh(new THREE.TorusGeometry(0.074, 0.005, 4, 18), GOLD); braid.rotation.x = Math.PI / 2; braid.position.set(x, y + 0.012, z)
    const tassel = mesh(new THREE.ConeGeometry(0.012, 0.05, 6), GOLD); tassel.position.set(x + 0.05, y + 0.04, z + 0.03); tassel.rotation.z = -0.6
  })

  // SHIRTS: one framed shirt per club managed, on the wall right of the window
  const shirtShape = (() => {
    const s = new THREE.Shape()
    s.moveTo(-0.06, 0.2); s.lineTo(-0.15, 0.17); s.lineTo(-0.21, 0.07); s.lineTo(-0.16, 0.03); s.lineTo(-0.12, 0.08)
    s.lineTo(-0.12, -0.2); s.lineTo(0.12, -0.2); s.lineTo(0.12, 0.08); s.lineTo(0.16, 0.03); s.lineTo(0.21, 0.07)
    s.lineTo(0.15, 0.17); s.lineTo(0.06, 0.2); s.quadraticCurveTo(0, 0.15, -0.06, 0.2)
    return s
  })()
  const shirtGeo = new THREE.ExtrudeGeometry(shirtShape, { depth: 0.012, bevelEnabled: false })
  const frameAt = (x: number, y: number, w: number, h: number, mount: string) => {
    const F = spec.style === 'modern' ? '#1d2022' : spec.style === 'painted' ? '#e6e1d4' : '#2e1f15'
    box(w, h, 0.03, F, x, y, ZB + 0.015)
    box(w - 0.05, h - 0.05, 0.01, mount, x, y + 0.025, ZB + 0.032)
  }
  const shirts = where('shirt')
  shirts.forEach(({ i, p: s }) => {
    const sh = spec.shirts![i]
    frameAt(s.x, s.y, 0.4, 0.58, '#ece7dc')
    const [c1, c2] = sh.colors
    const body = mesh(shirtGeo, c1); body.position.set(s.x, s.y + 0.3, ZB + 0.04); body.scale.setScalar(0.85)
    const band = box(0.204, 0.05, 0.004, c2, s.x, s.y + 0.27, ZB + 0.054)
    band.castShadow = false
    const collar = box(0.1, 0.022, 0.004, c2, s.x, s.y + 0.44, ZB + 0.054); collar.castShadow = false
  })
  // CUTTINGS and the ticket: small frames. A cutting stands upright; the ticket lies long, in
  // the middle of a cutting's height when it hangs in a cutting's place
  const CUT = { w: 0.31, h: 0.38 }, TK = { w: 0.36, h: 0.28 * (R.ticket.h / R.ticket.w) + 0.08 }
  const ticketY = (id: string, y: number) => (id === 'small-4' ? y : y + (CUT.h - TK.h) / 2)
  const cuts = where('cutting')
  cuts.forEach(({ i, p: s }) => {
    const w = 0.26, h = 0.33
    // a cutting in the ticket's place hangs from the same top line as the ticket would
    const y = s === PLACE_AT['small-4'] ? s.y + TK.h - CUT.h + 0.02 : s.y
    frameAt(s.x, y, w + 0.05, h + 0.05, '#ece7dc')
    sheet(R[`cut${i}`], w - 0.03, h - 0.03, [s.x, y + 0.025 + h / 2, ZB + 0.039], [0, 0, 0])
  })
  const tickets = where('ticket')
  tickets.forEach(({ p: s }) => {
    const key = Object.keys(PLACE_AT).find(k => PLACE_AT[k] === s)!
    const x = s.x, y = ticketY(key, s.y), w = 0.28, h = w * (R.ticket.h / R.ticket.w)
    frameAt(x, y, w + 0.08, h + 0.08, '#20262a')
    sheet(R.ticket, w, h, [x, y + 0.04 + h / 2, ZB + 0.039], [0, 0, 0.04])
  })
  // every place's outline in the room, for the arrange screen's taps and for the empty ones' chalk
  const PLACE_BOX: Record<PlaceKind, (id: string) => { w: number; h: number }> = {
    shelf: () => ({ w: 0.2, h: 0.36 }),
    frame: () => ({ w: 0.4, h: 0.58 }),
    small: id => (id === 'small-4' ? { w: TK.w, h: TK.h } : { w: CUT.w, h: CUT.h }),
  }
  const inPlace = new Map([...placed].map(([item, place]) => [place, item]))
  const places: OfficePlace[] = Object.entries(PLACE_AT).map(([id, p]) => {
    const kind: PlaceKind = id.startsWith('shelf') ? 'shelf' : id.startsWith('frame') ? 'frame' : 'small'
    const { w, h } = PLACE_BOX[kind](id)
    const corners: [number, number, number][] = kind === 'shelf'
      ? [[p.x - w / 2, shelfY, p.z + 0.09], [p.x + w / 2, shelfY, p.z + 0.09], [p.x + w / 2, shelfY + h, ZB + 0.01], [p.x - w / 2, shelfY + h, ZB + 0.01]]
      : [[p.x - w / 2, p.y, ZB + 0.012], [p.x + w / 2, p.y, ZB + 0.012], [p.x + w / 2, p.y + h, ZB + 0.012], [p.x - w / 2, p.y + h, ZB + 0.012]]
    return { id, kind, item: inPlace.get(id) ?? null, corners }
  })

  // THE COAT HOOK in the corner, and the club jacket on it as a thing hung up (never worn)
  {
    const hx = HOOK.x, hy = HOOK.y
    // the peg board: a short rail in the room's trim with two brass pegs
    box(0.34, 0.07, 0.025, spec.style === 'modern' ? '#1d2022' : S.dado, hx - 0.06, hy - 0.035, ZB + 0.0125)
    for (const dx of [-0.13, 0]) {
      const k = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.07, 6), BRASS); k.rotation.x = Math.PI / 2; k.position.set(hx + dx, hy, ZB + 0.06)
      const tip = mesh(new THREE.SphereGeometry(0.013, 6, 4), BRASS); tip.position.set(hx + dx, hy + 0.004, ZB + 0.095)
    }
    if (spec.jacket) {
      // the club jacket on its hanger, face on: shoulders, the body, the placket and collar in the second colour
      const [c1, c2] = spec.club.colors
      const js = new THREE.Shape([[-0.05, 0.03], [0.05, 0.03], [0.21, -0.04], [0.245, -0.13], [0.235, -0.7], [-0.235, -0.7], [-0.245, -0.13], [-0.21, -0.04]].map(([x, y]) => new THREE.Vector2(x, y)))
      const jg = new THREE.Group(); jg.position.set(hx, hy - 0.05, ZB + 0.075); jg.scale.setScalar(0.9); root.add(jg)
      const body = mesh(new THREE.ExtrudeGeometry(js, { depth: 0.07, bevelEnabled: false }), c1, jg); body.position.z = -0.035
      const dark = shade(c1, -0.25)
      for (const sx of [-1, 1]) { const sl = box(0.012, 0.52, 0.004, dark, sx * 0.165, -0.68, 0.037, jg); sl.castShadow = false }
      const plk = box(0.022, 0.62, 0.004, c2, 0, -0.68, 0.038, jg); plk.castShadow = false
      const vee = new THREE.Shape([[-0.06, 0.02], [0.06, 0.02], [0.012, -0.12], [-0.012, -0.12]].map(([x, y]) => new THREE.Vector2(x, y)))
      const col = mesh(new THREE.ExtrudeGeometry(vee, { depth: 0.006, bevelEnabled: false }), c2, jg); col.position.z = 0.036; col.castShadow = false
      // the hanger's hook over the right-hand peg (the other is free)
      const hanger = mesh(new THREE.TorusGeometry(0.03, 0.005, 4, 10, Math.PI), BRASS, jg); hanger.position.set(0, 0.05, 0)
    }
  }


  // ---- THE SEASONS ON THE SHELF (proposal 14): the bookcase, and a book for every season ----
  // Cloth spines in the colours of the club the season was at, the season and the finish on
  // them, gold lettering for a season that put silver on the sideboard. Oldest at the left of the
  // top shelf, on along it and then the lower one. A long career folds its oldest seasons into
  // volumes of five (then ten, then twenty-five) so the case never overflows; a new career's
  // shelf is empty. Every spine's face is one canvas and one mesh: one more draw, however many.
  const spines: { pick: SeasonPick; min: THREE.Vector3; max: THREE.Vector3 }[] = []
  let spineTex: THREE.CanvasTexture | null = null
  {
    const { x0, x1, d, h, shelf } = CASE, cx = (x0 + x1) / 2, z = ZB + d / 2
    const wood = spec.style === 'painted' ? '#e6e1d4' : S.sideboard, edge = shade(wood, -0.18), back = shade(wood, -0.32)
    const T = 0.022
    box(x1 - x0, 0.06, d - 0.02, edge, cx, 0, z)                              // the plinth
    box(T, h - 0.06, d, wood, x0 + T / 2, 0.06, z); box(T, h - 0.06, d, wood, x1 - T / 2, 0.06, z)
    box(x1 - x0 - 2 * T, h - 0.06, 0.01, back, cx, 0.06, ZB + 0.006)         // the back board
    box(x1 - x0 + 0.02, 0.03, d + 0.02, wood, cx, h - 0.03, z)                // the top
    box(x1 - x0 - 2 * T, 0.024, d - 0.01, wood, cx, 0.06, z)                  // the bottom shelf
    box(x1 - x0 - 2 * T, 0.024, d - 0.01, wood, cx, shelf, z)                 // the middle shelf
    for (const y of [0.084, shelf + 0.024]) box(x1 - x0 - 2 * T, 0.008, 0.006, edge, cx, y - 0.008, ZB + d - 0.003)
    const books = spec.fresh ? [] : spec.seasons ?? []
    // fold the oldest into volumes until the books fit the two shelves
    const room = 2 * (x1 - x0 - 2 * T - 0.03)
    type Book = { first: OfficeSeason; last: OfficeSeason; all: OfficeSeason[] }
    let shelved: Book[] = books.map(b => ({ first: b, last: b, all: [b] }))
    const width = (bs: Book[]) => bs.reduce((a, b) => a + (b.all.length > 1 ? VOL_W : BOOK_W) + 0.002, 0)
    for (const size of [5, 10, 25, 50]) {
      if (width(shelved) <= room) break
      // keep as many recent seasons single as fit beside volumes of this size
      for (let keep = books.length; keep >= 0; keep--) {
        const old = books.slice(0, books.length - keep), vols: Book[] = []
        for (let i = 0; i < old.length; i += size) { const all = old.slice(i, i + size); vols.push({ first: all[0], last: all[all.length - 1], all }) }
        const trial = [...vols, ...books.slice(books.length - keep).map(b => ({ first: b, last: b, all: [b] }))]
        if (width(trial) <= room) { shelved = trial; break }
      }
    }
    if (shelved.length) {
      // the spines' faces: a cell each on one canvas, the cloth, the head and tail bands, the lettering
      const CW = 64, ROW = 512, perRow = 32
      const cv = document.createElement('canvas'); cv.width = CW * perRow; cv.height = ROW * Math.ceil(shelved.length / perRow)
      const g = cv.getContext('2d')!
      const faceGeos: THREE.BufferGeometry[] = []
      const rows = [shelf + 0.024 + 0.001, 0.06 + 0.024 + 0.001]
      let row = 0, bx = x0 + T + 0.015, by = rows[0]
      shelved.forEach((b, i) => {
        const vol = b.all.length > 1
        const bw = vol ? VOL_W : BOOK_W
        if (bx + bw > x1 - T - 0.01 && row === 0) { row = 1; bx = x0 + T + 0.015; by = rows[1] }
        // each book its own height, the same every time for the same season
        const k = ((b.first.season * 2654435761) >>> 0) / 4294967296
        const bh = (vol ? 0.32 : 0.28) + k * 0.025, bd = 0.2 + k * 0.03
        const [c1, c2raw] = b.last.colors
        const c2 = c2raw.toLowerCase() === c1.toLowerCase() ? shade(c1, 0.4) : c2raw
        box(bw - 0.002, bh, bd, shade(c1, -0.12), bx + bw / 2, by, ZB + 0.02 + bd / 2)
        // the cell: the cloth in the first colour, bands in the second, the words down the spine
        const cx0 = (i % perRow) * CW, cy0 = Math.floor(i / perRow) * ROW, ch = Math.min(ROW, Math.round(CW * bh / bw))
        g.fillStyle = c1; g.fillRect(cx0, cy0, CW, ch)
        g.fillStyle = c2; g.fillRect(cx0, cy0 + ch * 0.05, CW, ch * 0.035); g.fillRect(cx0, cy0 + ch * 0.91, CW, ch * 0.035)
        const lum = (() => { const c = new THREE.Color(c1); return 0.299 * c.r + 0.587 * c.g + 0.114 * c.b })()
        const gold = b.all.some(x => x.trophy)
        g.fillStyle = gold ? (lum > 0.6 ? '#8a6a24' : '#e9be68') : lum > 0.6 ? '#1d2124' : '#f1ead8'
        const words = vol ? `${b.first.label.slice(0, 4)}-${b.last.label.slice(-2)}` : b.first.text
        g.save(); g.translate(cx0 + CW / 2, cy0 + ch / 2); g.rotate(Math.PI / 2)
        let fs = vol ? 38 : 34
        g.font = `700 ${fs}px ${DISPLAY}`
        while (g.measureText(words).width > ch * 0.78 && fs > 16) { fs -= 2; g.font = `700 ${fs}px ${DISPLAY}` }
        g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(words, 0, 1); g.restore()
        const face = new THREE.PlaneGeometry(bw - 0.004, bh)
        const uv = face.attributes.uv
        for (let j = 0; j < uv.count; j++) uv.setXY(j, (cx0 + uv.getX(j) * CW) / cv.width, 1 - (cy0 + (1 - uv.getY(j)) * ch) / cv.height)
        face.translate(bx + bw / 2, by + bh / 2, ZB + 0.02 + bd + 0.0015)
        faceGeos.push(face)
        spines.push({
          pick: { season: b.first.season, seasons: b.all.map(x => x.season), text: words },
          min: new THREE.Vector3(bx, by, ZB + 0.02), max: new THREE.Vector3(bx + bw, by + bh, ZB + 0.02 + bd),
        })
        bx += bw + 0.002
      })
      spineTex = new THREE.CanvasTexture(cv); spineTex.colorSpace = THREE.SRGBColorSpace; spineTex.anisotropy = 8
      const faces = new THREE.Mesh(mergeGeometries(faceGeos, false), new THREE.MeshLambertMaterial({ map: spineTex }))
      faces.receiveShadow = true; faces.userData.keep = true; root.add(faces)
    }
    // a few plain binders lie at the lower shelf's right end while the seasons leave it room
    if (!spec.fresh && spines.every(sp => sp.min.y > shelf)) {
      let x = x1 - T - 0.02
      for (const c of ['#22262a', '#3a3f36', '#22262a']) { box(0.05, 0.3, 0.24, c, x - 0.025, 0.085, ZB + 0.03 + 0.12); x -= 0.054 }
    }
  }

  // ARRANGE: where earned things will go, only while arranging. On the wall a thin chalk line
  // with corner ticks and the faintest wash inside; on the sideboard a soft lit plinth. Each
  // empty place carries a small brass plaque, and its line (what fills it, from the game's own
  // goals) goes up in the slots list for the screen to lay over the room in the glass. A place
  // with nothing honest to wait for has no plaque.
  const slots: OfficeSlot[] = []
  if (spec.showSlots) {
    const lineGeos: THREE.BufferGeometry[] = [], washGeos: THREE.BufferGeometry[] = [], glowGeos: THREE.BufferGeometry[] = []
    const lw = 0.009, tick = 0.05
    const lab = spec.slotLabels ?? {}
    const plaque = '#b9934e'
    const quad = (list: THREE.BufferGeometry[], w: number, h: number, x: number, y: number, z: number, flat = false) => {
      const q = new THREE.PlaneGeometry(w, h); q.deleteAttribute('normal')
      if (flat) q.rotateX(-Math.PI / 2)
      q.translate(x, y, z); list.push(q)
    }
    const wallSlot = (key: string, label: string | undefined, x: number, y: number, w: number, h: number) => {
      const z = ZB + 0.012, cy = y + h / 2
      // the chalk line, a touch inside the frame's edge, and a bolder tick at each corner
      for (const sy of [-1, 1]) quad(lineGeos, w, lw, x, cy + sy * (h / 2), z)
      for (const sx of [-1, 1]) quad(lineGeos, lw, h, x + sx * (w / 2), cy, z)
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
        quad(lineGeos, tick, lw * 2.2, x + sx * (w / 2 - tick / 2 + lw), cy + sy * (h / 2), z + 0.001)
        quad(lineGeos, lw * 2.2, tick, x + sx * (w / 2), cy + sy * (h / 2 - tick / 2 + lw), z + 0.001)
      }
      quad(washGeos, w, h, x, cy, z - 0.001)
      if (!label) return
      // the plaque: a small brass plate screwed to the wall under the outline
      box(Math.min(0.14, w * 0.5), 0.032, 0.006, plaque, x, y - 0.05, ZB + 0.003)
      slots.push({ key, label, at: [x, cy, z], plaque: [x, y - 0.034, ZB + 0.006], corners: [[x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z]] })
    }
    const shelfSlot = (key: string, label: string | undefined, x: number, z: number) => {
      const y = shelfY + 0.004, d = 0.18
      for (const sz of [-1, 1]) quad(lineGeos, d, lw, x, y, z + sz * d / 2, true)
      for (const sx of [-1, 1]) quad(lineGeos, lw, d, x + sx * d / 2, y, z, true)
      quad(glowGeos, 0.3, 0.3, x, y - 0.001, z, true)
      // the light rising off it, a soft column against the wall
      quad(glowGeos, 0.26, 0.42, x, shelfY + 0.21, ZB + 0.01)
      if (!label) return
      // the plaque: a small brass plate on the sideboard's front edge, under the place
      box(0.1, 0.022, 0.004, plaque, x, shelfY - 0.03, ZB + SIDEBOARD.d + 0.017)
      slots.push({ key, label, at: [x, shelfY + 0.16, z], plaque: [x, shelfY - 0.019, ZB + SIDEBOARD.d + 0.02], corners: [[x - 0.13, shelfY, z], [x + 0.13, shelfY, z], [x + 0.13, shelfY + 0.36, ZB + 0.01], [x - 0.13, shelfY + 0.36, ZB + 0.01]] })
    }
    // EVERY EMPTY PLACE IS OUTLINED while arranging, since any of them can take a thing of its
    // kind. The plain lines go on the empty places in order: the cap's on the sideboard's end
    // while the career has none, the trophies' on the others; the ticket's over the first shirt
    // while there is no record gate; the shirts' and the cuttings' on the rest
    const empty = (kind: PlaceKind) => places.filter(pl => pl.kind === kind && !pl.item).map(pl => pl.id)
    const lines = new Map<string, string>()
    const give = (ids: string[], ls: string[] | undefined) => ids.forEach((id, j) => { if (ls?.[j]) lines.set(id, ls[j]) })
    const shelfFree = empty('shelf')
    if (!all.some(x => x.kind === 'cap') && lab.cap && shelfFree.includes('shelf-5')) lines.set('shelf-5', lab.cap)
    give(shelfFree.filter(id => !lines.has(id)), lab.trophies)
    give(empty('frame'), lab.shirts?.slice(all.filter(x => x.kind === 'shirt').length))
    const smallFree = empty('small')
    if (!spec.recordGate && lab.ticket && smallFree.includes('small-4')) lines.set('small-4', lab.ticket)
    give(smallFree.filter(id => id !== 'small-4'), lab.cuttings)
    for (const pl of places) {
      if (pl.item) continue
      const p = PLACE_AT[pl.id], { w, h } = PLACE_BOX[pl.kind](pl.id)
      if (pl.kind === 'shelf') shelfSlot(pl.id, lines.get(pl.id), p.x, p.z)
      else wallSlot(pl.id, lines.get(pl.id), p.x, p.y, w, h)
    }
    const glowTex = (() => {
      const c = document.createElement('canvas'); c.width = c.height = 128
      const g = c.getContext('2d')!, gr = g.createRadialGradient(64, 64, 4, 64, 64, 64)
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)')
      g.fillStyle = gr; g.fillRect(0, 0, 128, 128)
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
    })()
    const add = (geos: THREE.BufferGeometry[], m: THREE.Material) => {
      if (!geos.length) return
      const o = new THREE.Mesh(mergeGeometries(geos, false), m); o.userData.keep = true; o.renderOrder = 2; root.add(o)
    }
    const chalk = night ? '#e8efe9' : '#f6f4ec'
    add(lineGeos, new THREE.MeshBasicMaterial({ color: chalk, transparent: true, opacity: 0.88, depthWrite: false, toneMapped: false }))
    add(washGeos, new THREE.MeshBasicMaterial({ color: '#f6f4ec', transparent: true, opacity: 0.07, depthWrite: false }))
    add(glowGeos, new THREE.MeshBasicMaterial({ color: '#ffe7b0', map: glowTex, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }))
  }

  // THE RUG under the desk and the chair: the paper's rug, laid flat on the boards
  sheet(R.rug, 2.4, 2.4 * (R.rug.h / R.rug.w), [PITCH.x, 0.006, -0.3], [-Math.PI / 2, 0, 0])

  // ---- THE LIVED-IN THINGS ----
  {
    // (the books that stood at the sideboard's end live on the bookcase now, a book a season;
    // the sideboard's end is the caps')

    // THE RUGBY BALL on the sideboard's other end: a match ball on its end on a small stand
    {
      const bx = SIDEBOARD.x0 + 0.14, bz = shelfZ - 0.02
      box(0.16, 0.035, 0.12, spec.style === 'modern' ? '#1d2022' : '#2a1d15', bx, shelfY, bz)
      const ball = new THREE.Group(); ball.position.set(bx, shelfY + 0.035 + 0.135, bz); ball.rotation.set(0.12, 0.5, -0.22); root.add(ball)
      const shell = mesh(new THREE.SphereGeometry(0.1, 16, 12), '#f1ede4', ball); shell.scale.set(0.95, 1.42, 0.95)
      // the panels' seams and the club's colour in two bands near the points
      for (const k of [0, 1]) { const sm = mesh(new THREE.TorusGeometry(0.1, 0.0035, 4, 28), '#9a958a', ball); sm.scale.set(0.955, 1.425, 0.955); sm.rotation.y = k * Math.PI / 2 }
      const [c1, c2] = spec.club.colors
      for (const sy of [-1, 1]) {
        // a band on the ball's taper between y 0.07 and 0.1 (the shell's radius there, a hair out)
        const band = mesh(new THREE.CylinderGeometry(sy > 0 ? 0.07 : 0.085, sy > 0 ? 0.085 : 0.07, 0.03, 18, 1, true), c1, ball); band.position.y = sy * 0.085
        const thin = mesh(new THREE.CylinderGeometry(0.066, 0.066, 0.008, 18, 1, true), c2.toLowerCase() === '#ffffff' ? '#e9be68' : c2, ball); thin.position.y = sy * 0.106
      }
    }

    // THE CLOCK above the board: a dark rim, the face from the paper
    {
      const cx = -1.26, cy = 2.32, r = 0.15
      const rim = mesh(new THREE.CylinderGeometry(r + 0.016, r + 0.016, 0.05, 32), spec.style === 'painted' ? '#e6e1d4' : spec.style === 'modern' ? '#24272a' : '#2e1f15')
      rim.rotation.x = Math.PI / 2; rim.position.set(cx, cy, ZB + 0.025)
      const face = toRegion(new THREE.CircleGeometry(r, 32), R.clock)
      face.translate(cx, cy, ZB + 0.052); paperGeos.push(face)
    }

    // THE KIT BAG on the floor in the corner, under the jacket, stood end on beside the bookcase: a rugby holdall in the club's
    // colours. A long bag with a flat base and a rounded top, end panels in the second colour
    // with a darker piping round them, the zip along the top with its pull, two carry handles
    // that run down the sides as webbing straps, a side pocket and the club's name tag
    if (!spec.fresh) {
      const [c1, c2raw] = spec.club.colors
      const c2 = c2raw.toLowerCase() === c1.toLowerCase() ? shade(c1, 0.45) : c2raw
      const kb = new THREE.Group(); kb.position.set(HOOK.x + 0.03, 0, ZB + 0.42); kb.rotation.y = -Math.PI / 2 + 0.1; root.add(kb)
      const L = 0.66, D = 0.3, Hh = 0.29, rt = 0.11, rb = 0.03
      // the profile across the bag (depth by height), flat-bottomed, rounded over the top
      const prof = (d: number, h: number, r1: number, r0: number) => {
        const sh = new THREE.Shape(), x0 = -d / 2, x1 = d / 2
        sh.moveTo(x0 + r0, 0); sh.lineTo(x1 - r0, 0); sh.quadraticCurveTo(x1, 0, x1, r0)
        sh.lineTo(x1, h - r1); sh.quadraticCurveTo(x1, h, x1 - r1, h); sh.lineTo(x0 + r1, h)
        sh.quadraticCurveTo(x0, h, x0, h - r1); sh.lineTo(x0, r0); sh.quadraticCurveTo(x0, 0, x0 + r0, 0)
        return sh
      }
      const bodyGeo = new THREE.ExtrudeGeometry(prof(D, Hh, rt, rb), { depth: L - 0.05, bevelEnabled: false, curveSegments: 5 })
      bodyGeo.translate(0, 0, -(L - 0.05) / 2); bodyGeo.rotateY(Math.PI / 2)
      mesh(bodyGeo, c1, kb)
      // the end panels, a touch proud of the body, ringed with piping
      const pipe = shade(c1, -0.35)
      for (const sx of [-1, 1]) {
        const ring = new THREE.ExtrudeGeometry(prof(D + 0.016, Hh + 0.012, rt + 0.006, rb), { depth: 0.012, bevelEnabled: false, curveSegments: 5 })
        ring.translate(0, -0.004, -0.006); ring.rotateY(Math.PI / 2)
        const rg = mesh(ring, pipe, kb); rg.position.x = sx * (L / 2 - 0.03)
        const panel = new THREE.ExtrudeGeometry(prof(D + 0.004, Hh + 0.004, rt, rb), { depth: 0.024, bevelEnabled: false, curveSegments: 5 })
        panel.translate(0, 0, -0.012); panel.rotateY(Math.PI / 2)
        const pn = mesh(panel, c2, kb); pn.position.x = sx * (L / 2 - 0.012)
      }
      // the zip along the top, its teeth dark, and the pull hanging off it
      box(L - 0.12, 0.008, 0.018, '#1a1a1a', 0, Hh - 0.002, 0, kb)
      const pull = box(0.014, 0.004, 0.04, '#c9ccce', L / 2 - 0.12, Hh + 0.004, 0.03, kb); pull.castShadow = false
      // the two carry handles: webbing straps down both sides and under, looped up over the zip
      for (const sx of [-0.13, 0.13]) {
        for (const sz of [-1, 1]) box(0.038, Hh - rt + 0.01, 0.006, pipe, sx, 0, sz * (D / 2 + 0.002), kb)
        const hd = mesh(new THREE.TorusGeometry(0.075, 0.01, 5, 12, Math.PI), pipe, kb)
        hd.rotation.y = Math.PI / 2; hd.position.set(sx, Hh - 0.03, 0)
      }
      // the side pocket on the face to the room, in the second colour, with its own zip
      box(0.3, 0.12, 0.012, c2, 0, 0.06, D / 2 + 0.004, kb)
      box(0.26, 0.006, 0.004, '#1a1a1a', 0, 0.165, D / 2 + 0.011, kb)
      // the club's name tag on its strap
      box(0.05, 0.07, 0.006, '#f1ede4', -0.2, 0.08, D / 2 + 0.012, kb)
    }

    // the radiator under the window: columns, the top and bottom rails, a valve and its pipe
    const rx0 = WIN.x0 + 0.12, rx1 = WIN.x1 - 0.12, rcol = spec.style === 'modern' ? '#e8e6e1' : '#e6e1d4'
    for (let x = rx0; x < rx1; x += 0.055) box(0.036, 0.52, 0.075, rcol, x, 0.2, ZB + 0.085)
    box(rx1 - rx0 + 0.03, 0.035, 0.085, rcol, (rx0 + rx1) / 2 - 0.02, 0.2, ZB + 0.085)
    box(rx1 - rx0 + 0.03, 0.035, 0.085, rcol, (rx0 + rx1) / 2 - 0.02, 0.685, ZB + 0.085)
    const valve = mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.06, 10), spec.style === 'modern' ? '#c9ccce' : '#d2b67a'); valve.position.set(rx0 - 0.05, 0.26, ZB + 0.085)
    box(0.02, 0.24, 0.02, rcol, rx0 - 0.05, 0.0, ZB + 0.085)
  }

  // the paper, folded into one mesh
  if (paperGeos.length) {
    for (const gq of paperGeos) { for (const n of Object.keys(gq.attributes)) if (!['position', 'normal', 'uv'].includes(n)) gq.deleteAttribute(n) }
    const merged = mergeGeometries(paperGeos.map(gq => gq.index ? gq.toNonIndexed() : gq), false)
    const paper = new THREE.Mesh(merged, PAPER); paper.receiveShadow = true; paper.castShadow = false; paper.userData.keep = true
    root.add(paper)
  }

  // every plain thing folded into one draw per material (the ground's own bake)
  bake(root); bake(chair)

  // ---- THE LIGHT: the day through the window, a soft sky, the desk lamp ----
  // indoors the sky's colour is softened: the room keeps its own colours, the day only tints them
  const skyIn = '#' + new THREE.Color(L.sky).lerp(new THREE.Color('#eef0ee'), 0.7).getHexString()
  const sky = new THREE.HemisphereLight(skyIn, shade(S.floor[0], 0.25), (night ? 0.22 : 0.95) * L.skyI)
  scene.add(sky)
  // the sun: low through the window, so the glazing bars fall across the desk
  const sun = new THREE.DirectionalLight(L.sun, night ? 0.35 : Math.min(3.2, 0.7 * L.sunI + 0.4))
  sun.position.set(-1.7, 5.2, -6.0); sun.target.position.set(0.2, 0.76, -0.6)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  const sc = sun.shadow.camera; sc.left = -4.2; sc.right = 4.2; sc.top = 4.2; sc.bottom = -4.2; sc.near = 1; sc.far = 18
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; sun.shadow.radius = 3
  scene.add(sun, sun.target)
  // the light off the window into the room: a soft fill from the glass
  const fill = new THREE.PointLight(night ? '#7a8cb0' : L.sky, night ? 0.6 : 2.2, 7, 1.6)
  fill.position.set(0.2, 1.7, ZB + 0.6); scene.add(fill)
  // the desk lamp: warm, a pool on the desk; at night the room is the lamp's
  const lamp = new THREE.SpotLight('#ffc98a', night ? 9 : 2.4, 4.5, 1.0, 0.85, 1.6)
  lamp.position.copy(lampHead); lamp.target.position.set(lampHead.x + 0.5, top, lampHead.z + 0.3)
  scene.add(lamp, lamp.target)
  const glow = new THREE.PointLight('#ffb870', night ? 1.4 : 0.35, 3.2, 1.8); glow.position.copy(lampHead).add(new THREE.Vector3(0.1, 0.05, 0.25)); scene.add(glow)
  // THE ROOM'S OWN LIGHT from the door side: a soft key over the desk so the things on it read,
  // and a low warm pool over the rug so the floor is a floor and not a dark band
  const key = new THREE.DirectionalLight(night ? '#ffd3a0' : '#fff0dc', night ? 0.12 : 0.7)
  key.position.set(1.2, 3.0, 4.2); key.target.position.set(0.2, 0.7, -0.9); scene.add(key, key.target)
  const pool = new THREE.PointLight(night ? '#ffb070' : '#ffe6c8', night ? 0.55 : 1.3, 4.2, 1.4)
  pool.position.set(0.4, 1.5, 0.9); scene.add(pool)

  // DUST IN THE WINDOW'S LIGHT: a few motes in the shaft of sun, drifting. Only on a day with sun
  // in it, and only when the game's motion setting and the phone allow (the view decides)
  let motes: THREE.Points | null = null, drift: ((t: number) => void) | null = null
  if (!night && L.sunI >= 2) {
    const N = 46, base = new Float32Array(N * 3), pos = new Float32Array(N * 3), ph = new Float32Array(N)
    const dir = new THREE.Vector3().subVectors(sun.target.position, sun.position).normalize()
    for (let i = 0; i < N; i++) {
      const sx = WIN.x0 + 0.1 + rnd() * (WIN.x1 - WIN.x0 - 0.2), sy = WIN.y0 + 0.15 + rnd() * (WIN.y1 - WIN.y0 - 0.3)
      const t = (0.15 + rnd() * 0.9) / Math.max(0.2, dir.z)
      base.set([sx + dir.x * t, sy + dir.y * t, ZB + dir.z * t], i * 3); ph[i] = rnd() * 100
    }
    pos.set(base)
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    const dot = (() => {
      const c = document.createElement('canvas'); c.width = c.height = 32
      const g = c.getContext('2d')!, gr = g.createRadialGradient(16, 16, 0, 16, 16, 16)
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32)
      return new THREE.CanvasTexture(c)
    })()
    motes = new THREE.Points(geo, new THREE.PointsMaterial({ color: L.sun, map: dot, size: 0.012, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }))
    motes.userData.keep = true; motes.frustumCulled = false; motes.visible = false; scene.add(motes)
    drift = (t: number) => {
      const s = t / 1000
      for (let i = 0; i < N; i++) {
        const p = ph[i]
        pos[i * 3] = base[i * 3] + Math.sin(s * 0.11 + p) * 0.05
        pos[i * 3 + 1] = base[i * 3 + 1] + Math.sin(s * 0.07 + p * 1.3) * 0.06
        pos[i * 3 + 2] = base[i * 3 + 2] + Math.cos(s * 0.09 + p * 0.7) * 0.05
      }
      geo.attributes.position.needsUpdate = true
    }
  }

  scene.background = new THREE.Color('#1b1510')
  return {
    scene, anchors, outside, sun, chair, motes, drift, slots, spines, places,
    dispose: () => { disposeTree(scene); scene.clear(); spineTex?.dispose() },
  }
}

// ---------------------------------------------------------------------------
// THE VIEW FROM THE WINDOW: the club's own ground, drawn once into a texture

/** WHERE THE OFFICE LOOKS OUT FROM, by the size of the ground: up in the clubhouse behind the
 *  far end's corner, over the in-goal and down the pitch towards the far stand (ground metres).
 *  A village club's clubhouse is low and close to the rail; an international stadium's office is
 *  high in the corner of the bowl. Each is set so the picture has sky at the top, the far stand
 *  (or the far hedge and the houses) across the middle, and the pitch below. */
interface Seat { pos: [number, number, number]; at: [number, number, number]; fov: number }
const SEATS: Record<Level, Seat> = {
  1: { pos: [FIELD_L / 2 + 10, 7, -FIELD_W / 2 - 9], at: [-10, -4, 12], fov: 50 },
  // 2 to 4 look a touch down and toward the far posts: the far stand, the posts and the lights sit
  // whole in the top lights above the sash's transom (42% down the picture), inside the office
  // shot's crop (its middle 70%), and the pitch fills the panes below
  2: { pos: [FIELD_L / 2 + 14, 16, -FIELD_W / 2 - 15], at: [-22, -8, 10], fov: 42 },
  3: { pos: [FIELD_L / 2 + 14, 18, -FIELD_W / 2 - 15], at: [-20, -9, 16], fov: 50 },
  4: { pos: [FIELD_L / 2 + 16, 22, -FIELD_W / 2 - 17], at: [-24, -8, 8], fov: 46 },
  5: { pos: [FIELD_L / 2 + 14, 24, -FIELD_W / 2 - 15], at: [-8, 6, 10], fov: 56 },
  6: { pos: [FIELD_L / 2 + 22, 34, -FIELD_W / 2 - 22], at: [-8, 2, 10], fov: 56 },
}
let SEAT_OVERRIDE: Seat | null = null
/** for tuning from the test page: ?seat=x,y,z,ax,ay,az,fov */
export function setWindowSeat(v: number[]) {
  if (v.length >= 6) SEAT_OVERRIDE = { pos: [v[0], v[1], v[2]], at: [v[3], v[4], v[5]], fov: v[6] ?? 56 }
}

/** a soft round glow, for the floodlights' haloes in the window's picture */
function haloTexture(): THREE.Texture {
  const c = document.createElement('canvas'); c.width = c.height = 128
  const g = c.getContext('2d')!, gr = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  gr.addColorStop(0, 'rgba(255,250,235,1)'); gr.addColorStop(0.12, 'rgba(255,244,214,.8)'); gr.addColorStop(0.4, 'rgba(210,225,255,.18)'); gr.addColorStop(1, 'rgba(160,190,255,0)')
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
}

export function windowView(renderer: THREE.WebGLRenderer, ground: GroundSpec | null, look: LightLook, w = 1024, h = 640): { texture: THREE.Texture; stats: { meshes: number; tris: number }; dispose: () => void } {
  const target = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4, colorSpace: THREE.LinearSRGBColorSpace })
  const scene = new THREE.Scene()
  const L = lookColours(look)
  // the sky behind the ground, as the match's backdrop paints it
  const bgc = document.createElement('canvas'); bgc.width = 4; bgc.height = 256
  const bg = bgc.getContext('2d')!, grd = bg.createLinearGradient(0, 0, 0, 256)
  grd.addColorStop(0, L.bg[0]); grd.addColorStop(1, L.bg[1]); bg.fillStyle = grd; bg.fillRect(0, 0, 4, 256)
  const bgTex = new THREE.CanvasTexture(bgc); bgTex.colorSpace = THREE.SRGBColorSpace
  scene.background = bgTex
  let stats = { meshes: 0, tris: 0 }
  const seat = SEAT_OVERRIDE ?? SEATS[ground ? levelOf(ground) : 5]
  const camera = new THREE.PerspectiveCamera(seat.fov, w / h, 2, 1600)
  if (ground) {
    const world = new THREE.Group(); scene.add(world)
    const gr = buildGround({ ...ground, fill: ground.fill ?? 0 })
    world.add(gr.root); world.updateMatrixWorld(true)
    const light = makeLighting(scene, gr.lamps, gr.windows, world, gr.surfaces)
    light.set(look)
    // a night look under the lights: the floodlights on, as at a match
    if (look === 'flood') light.setSky({ dayLight: 0, rain: 0, snow: 0, fog: 0, floods: 1, sunLow: 0 })
    gr.setSnow(look === 'snow'); gr.setLook?.(look)
    camera.position.set(...seat.pos); camera.lookAt(new THREE.Vector3(...seat.at))
    const dist = camera.position.distanceTo(new THREE.Vector3(...seat.at))
    // the far town melts into the haze; at night the dark comes in closer, past the lit pitch
    if (scene.fog instanceof THREE.Fog) { scene.fog.near = dist + (look === 'flood' ? -10 : 10); scene.fog.far = dist + (look === 'flood' ? 150 : 260) }
    // under the lights: a halo round every floodlight's lamps, so the picture has the glow in the dark sky
    if (L.night && gr.lamps.length) {
      const tex = haloTexture(), box3 = new THREE.Box3(), c = new THREE.Vector3(), sz = new THREE.Vector3()
      for (const lm of gr.lamps) {
        box3.setFromObject(lm); box3.getCenter(c); box3.getSize(sz)
        const big = Math.max(sz.x, sz.y, sz.z)
        for (const [k, op] of [[5, 0.95], [14, 0.32]] as const) {
          const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: '#ffffff', transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }))
          sp.position.copy(c); sp.scale.setScalar(Math.max(4, big) * k * 0.5); scene.add(sp)
        }
      }
    }
    scene.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { stats.meshes++; const g = m.geometry; const n = (g.index ? g.index.count : g.attributes.position.count) / 3; stats.tris += Math.round(n * ((o as THREE.InstancedMesh).isInstancedMesh ? (o as THREE.InstancedMesh).count : 1)) } })
  }
  const was = { tm: renderer.toneMapping }
  renderer.setRenderTarget(target)
  renderer.render(scene, camera)
  renderer.setRenderTarget(null)
  renderer.toneMapping = was.tm
  // the ground's geometry goes now: the window keeps only its picture
  disposeTree(scene); scene.clear(); bgTex.dispose()
  stats = { ...stats }
  return { texture: target.texture, stats, dispose: () => target.dispose() }
}

// ---------------------------------------------------------------------------
// THE VIEW: one renderer, a fixed camera, drawn when something changes (the
// room is still: nothing in it moves, so it is not redrawn sixty times a second)

export function createOfficeView(spec: OfficeSpec, opts: { shot?: OfficeShot; lite?: boolean; motion?: boolean } = {}): OfficeView {
  const lite = !!opts.lite
  const motion = opts.motion ?? motionOn()
  const renderer = new THREE.WebGLRenderer({ antialias: !lite, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lite ? 1 : 2))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap   // PCFSoftShadowMap is gone from three r18x: it warned and fell back to this anyway
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.12

  let room = buildOffice(spec)
  // the window's picture, the opening's own shape, sharp enough for the title's close look
  const tw = lite ? 640 : 1100
  const win = windowView(renderer, spec.ground, spec.look, tw, Math.round(tw / OUT_ASPECT))
  const glaze = (r: OfficeScene) => {
    const om = r.outside.material as THREE.MeshBasicMaterial
    om.map = win.texture
    // the view is brighter than the room, as a real window is in the day; at night the lit ground in the dark
    om.color.setScalar(spec.look === 'flood' ? 0.95 : 1.12)
    om.needsUpdate = true
  }
  glaze(room)
  // after the ground's own pass the shadow maps must be drawn again for the room
  renderer.shadowMap.needsUpdate = true

  const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 80)
  let shot: OfficeShot = opts.shot ?? 'office'
  let size = { w: 1, h: 1 }
  const deg = THREE.MathUtils.DEG2RAD
  /** hang the window's picture so the opening, seen from this seat, frames the shot's crop of it */
  const placeOutside = (c: THREE.Vector3, crop: [number, number, number]) => {
    const zP = ZB - OUT_D, t = (zP - c.z) / (ZB - c.z)
    const ax = c.x + (WIN.x0 - c.x) * t, bx = c.x + (WIN.x1 - c.x) * t
    const ay = c.y + (WIN.y0 - c.y) * t, by = c.y + (WIN.y1 - c.y) * t
    const [uc, v0, v1] = crop, uw = v1 - v0, u0 = uc - uw / 2
    const W = (bx - ax) / uw, Hh = (by - ay) / (v1 - v0)
    room.outside.scale.set(W, Hh, 1)
    room.outside.position.set(ax - u0 * W + W / 2, ay - v0 * Hh + Hh / 2, zP)
  }
  const frame = () => {
    const s = SHOTS[shot], a = size.w / size.h
    const vref = 2 * Math.atan(Math.tan(s.hfov * deg / 2) / s.ref)
    camera.clearViewOffset()
    const wide = a > 1 ? s.wide : undefined
    if (wide) { camera.fov = 2 * Math.atan(Math.tan(wide.hfov * deg / 2) / a) / deg; camera.aspect = a }
    else if (a >= s.ref) { camera.fov = vref / deg; camera.aspect = a }
    else if (s.anchor === 'centre') { camera.fov = 2 * Math.atan(Math.tan(s.hfov * deg / 2) / a) / deg; camera.aspect = a }
    else {
      // taller than composed: keep the composition's top, the extra height is floor below
      const hRef = size.w / s.ref, fullH = 2 * size.h - hRef
      camera.fov = 2 * Math.atan(Math.tan(vref / 2) * fullH / hRef) / deg
      camera.aspect = size.w / fullH
      camera.setViewOffset(size.w, fullH, 0, fullH - size.h, size.w, size.h)
    }
    camera.position.set(...(wide ?? s).pos); camera.lookAt(new THREE.Vector3(...(wide ?? s).at))
    camera.updateProjectionMatrix(); camera.updateMatrixWorld()
    room.chair.visible = shot !== 'title'
    placeOutside(camera.position, s.crop)
    if (room.motes) room.motes.visible = motion && shot !== 'wall'
  }
  let drawn = { calls: 0, tris: 0 }
  const render = () => { renderer.render(room.scene, camera); drawn = { calls: renderer.info.render.calls, tris: renderer.info.render.triangles } }
  // the dust drifts only with motion on: a slow loop at thirty frames a second, nothing otherwise
  let raf = 0, last = 0
  if (motion && room.drift) {
    const tick = (t: number) => {
      raf = requestAnimationFrame(tick)
      if (t - last < 33) return
      last = t; room.drift!(t); render()
    }
    raf = requestAnimationFrame(tick)
  }
  // A BOOK TAKEN FROM THE SHELF: a tap on a spine (its box in the room), or failing that the spine
  // nearest the tap within a finger's width, since a book is a few pixels wide from the door
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), hitAt = new THREE.Vector3()
  // the middle of the spine's face, where the eye and the finger find the book (the middle of its box
  // lies behind the face, and from the door the ray to it passes through the book beside it)
  const centre = (sp: OfficeScene['spines'][number]) => new THREE.Vector3((sp.min.x + sp.max.x) / 2, (sp.min.y + sp.max.y) / 2, sp.max.z)
  const project = (v: THREE.Vector3) => { const p = v.clone().project(camera); return { x: (p.x + 1) / 2 * size.w, y: (1 - p.y) / 2 * size.h } }
  const seasonAt = (x: number, y: number): SeasonPick | null => {
    if (!room.spines.length) return null
    ndc.set(x / size.w * 2 - 1, -(y / size.h) * 2 + 1)
    ray.setFromCamera(ndc, camera)
    let best: SeasonPick | null = null, bestD = Infinity
    for (const sp of room.spines) {
      if (ray.ray.intersectBox(new THREE.Box3(sp.min, sp.max), hitAt)) { const d = hitAt.distanceTo(camera.position); if (d < bestD) { bestD = d; best = sp.pick } }
    }
    if (best) return best
    let near = 22
    for (const sp of room.spines) { const p = project(centre(sp)); const d = Math.hypot(p.x - x, p.y - y); if (d < near) { near = d; best = sp.pick } }
    return best
  }
  const canvas = renderer.domElement
  let down: { x: number; y: number } | null = null
  const onDown = (e: PointerEvent) => { down = { x: e.clientX, y: e.clientY } }
  const onUp = (e: PointerEvent) => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 10) { down = null; return }
    down = null
    const r = canvas.getBoundingClientRect()
    const pick = seasonAt((e.clientX - r.left) * size.w / Math.max(1, r.width), (e.clientY - r.top) * size.h / Math.max(1, r.height))
    if (pick) view.onSeason?.(pick)
  }
  canvas.addEventListener('pointerdown', onDown)
  canvas.addEventListener('pointerup', onUp)
  const view: OfficeView = {
    canvas,
    get slots() { return room.slots },
    get places() { return room.places },
    // THE ROOM AGAIN, the window kept: a new style, the jacket, a thing moved. The ground outside
    // is drawn once per view, so only the room is built again (the same light and the same ground)
    rebuild: next => {
      const old = room
      ;(old.outside.material as THREE.MeshBasicMaterial).map = null
      room = buildOffice({ ...next, look: spec.look, ground: spec.ground })
      glaze(room); old.dispose()
      renderer.shadowMap.needsUpdate = true
      frame(); render()
    },
    onSeason: null,
    seasonAt,
    seasonPins: () => room.spines.map(sp => ({ ...sp.pick, ...project(centre(sp)) })),
    get anchors() { return room.anchors },
    resize: (w, h) => { size = { w, h }; renderer.setSize(w, h, false); frame(); render() },
    setShot: s => { shot = s; frame(); render() },
    pin: p => {
      const v = new THREE.Vector3(...p).project(camera)
      return { x: (v.x + 1) / 2 * size.w, y: (1 - v.y) / 2 * size.h }
    },
    render,
    stats: () => {
      let meshes = 0, tris = 0
      room.scene.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh && o.visible) { meshes++; const g = m.geometry; tris += Math.round((g.index ? g.index.count : g.attributes.position.count) / 3 * ((o as THREE.InstancedMesh).isInstancedMesh ? (o as THREE.InstancedMesh).count : 1)) } })
      return { meshes, tris, calls: drawn.calls, drawnTris: drawn.tris, window: win.stats } as { meshes: number; tris: number }
    },
    dispose: () => {
      cancelAnimationFrame(raf); canvas.removeEventListener('pointerdown', onDown); canvas.removeEventListener('pointerup', onUp)
      room.dispose(); win.dispose(); renderer.dispose(); renderer.forceContextLoss()
    },
  }
  return view
}
