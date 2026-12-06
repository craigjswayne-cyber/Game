/**
 * ADVERTISING BOARDS AND THE LIVE SCOREBOARDS (owner, 5 Dec 2026: "needs
 * advertising boardings - these should relate to the sponsors the player gets
 * deals with in the game and should change" and "the scoreboard on the
 * stadium screen should mirror the score").
 *
 * THE BOARDS: every sponsor is drawn once into one shared canvas, one row
 * each, and every board in the ground is a quad pointing at a row of it. All
 * the boards and the ribbon in the stands are one mesh with one material, so
 * the whole lot costs one draw. LED boards rotate by sliding the texture down
 * one row every few seconds (a quick roll, the way a real LED run wipes from
 * one advert to the next): nothing is redrawn and nothing is rebuilt.
 *
 * THE SCOREBOARDS: a canvas each (the big screens share one), redrawn only
 * when the score, the names or the clock change, and for a moment after a try
 * while the screen flashes the scoring side's colour.
 */
import * as THREE from 'three'
import { brandLook } from './sponsors'
import { t as tr } from '../game/i18n'

export const FONT = "'Barlow Semi Condensed', 'Barlow', 'Arial Narrow', system-ui, sans-serif"
const CELL_W = 1024, CELL_H = 128
/** a board's width over its height, so the lettering is never stretched */
export const BOARD_ASPECT = CELL_W / CELL_H

/** run `fn` once the board font has arrived (it may still be loading when the ground is built) */
function whenFont(fn: () => void) {
  const f = (document as Document & { fonts?: FontFaceSet }).fonts
  if (!f?.load) return
  f.load(`700 64px 'Barlow Semi Condensed'`).then(list => { if (list.length) fn() }).catch(() => {})
}

export type BoardStyle = 'painted' | 'printed' | 'led'

/** one sponsor in its row of the atlas */
function drawBrand(g: CanvasRenderingContext2D, name: string, y: number, style: BoardStyle) {
  const { bg, ink, mark } = brandLook(name)
  const painted = style === 'painted'
  // a hand-painted board is the club's own plywood: cream, the name in the sponsor's colour
  const back = painted && bg !== '#f4f1ea' && bg !== '#ffffff' ? '#efe8d6' : bg
  const fore = painted && back === '#efe8d6' ? bg : ink
  g.fillStyle = '#121518'; g.fillRect(0, y, CELL_W, CELL_H)
  g.fillStyle = back; g.fillRect(4, y + 4, CELL_W - 8, CELL_H - 8)
  if (painted) { g.strokeStyle = fore; g.lineWidth = 5; g.strokeRect(14, y + 14, CELL_W - 28, CELL_H - 28) }
  // the brand's mark, then the name as big as the board allows
  const words = name.toUpperCase()
  const mx = 60, my = y + CELL_H / 2, mr = 34
  g.fillStyle = fore; g.strokeStyle = fore
  if (mark === 0) { g.beginPath(); g.arc(mx, my, mr, 0, Math.PI * 2); g.fill() }
  else if (mark === 1) { g.beginPath(); g.moveTo(mx - mr, my + mr); g.lineTo(mx, my - mr); g.lineTo(mx + mr, my + mr); g.closePath(); g.fill() }
  else if (mark === 2) { g.lineWidth = 12; g.beginPath(); g.moveTo(mx - mr, my - mr * 0.6); g.lineTo(mx, my + mr * 0.5); g.lineTo(mx + mr, my - mr * 0.6); g.stroke() }
  else g.fillRect(mx - mr * 0.8, my - mr * 0.8, mr * 1.6, mr * 1.6)
  const left = 112, room = CELL_W - left - 30
  let size = CELL_H * 0.92
  g.font = `700 ${size}px ${FONT}`
  let w = g.measureText(words).width
  // squeeze a long name sideways a little first (it is a condensed face already), then shrink it
  let sx = Math.min(1, room / w)
  if (sx < 0.72) { size *= sx / 0.72; sx = 0.72; g.font = `700 ${size}px ${FONT}`; w = g.measureText(words).width }
  g.save()
  g.translate(left + (room - w * sx) / 2, y + CELL_H / 2 + size * 0.35)
  g.scale(sx, 1)
  g.fillText(words, 0, 0)
  g.restore()
  if (style === 'led') {
    // the LED grid: fine dark lines, so up close it reads as lit diodes and not paper
    g.fillStyle = 'rgba(0,0,0,0.22)'
    for (let x = 0; x < CELL_W; x += 6) g.fillRect(x, y + 4, 2, CELL_H - 8)
    for (let yy = y + 4; yy < y + CELL_H - 4; yy += 6) g.fillRect(0, yy, CELL_W, 2)
  }
}

export interface BoardFace { x: number; z: number; fx: number; fz: number }

/** WHERE THE CAMERA LOOKS FROM, in the ground's own frame (owner, 5 Dec: "left
 *  side advertising needs to be looked at, the angle it is at"). The fixed
 *  camera sits off the +x end and the -z touchline (view.ts: the world turned
 *  by yaw 1.12, the camera raised 0.85 rad). This is the unit direction from
 *  the pitch towards it; boards lean back by tiltFor so every one of them,
 *  on the far touchline, behind the far posts or in a corner, is turned to the
 *  camera by the same rule and reads at the same consistent angle. */
const YAW = 1.12, ELEV = 0.85
export const TO_CAMERA = { x: Math.cos(ELEV) * Math.sin(YAW), y: Math.sin(ELEV), z: -Math.cos(ELEV) * Math.cos(YAW) }
/** how far back (radians from upright) a board facing (fx, fz) should lean so it faces the
 *  camera square on, kept between a nearly upright board and one lying nearly flat */
export function tiltFor(fx: number, fz: number, min = 0.35, max = 1.2): number {
  const across = TO_CAMERA.x * fx + TO_CAMERA.z * fz
  return Math.max(min, Math.min(max, Math.atan2(TO_CAMERA.y, Math.max(0.01, across))))
}

export interface BoardSet {
  /** a board centred at (x, y0 + h/2, z), its face looking along (fx, fz), tilted back by `tilt` */
  panel: (x: number, z: number, fx: number, fz: number, w: number, h: number, y0: number, row: number, tilt?: number) => void
  /** a run of boards from (x1, z1) to (x2, z2), each `w` long, the sponsors in turn; `skip` leaves gaps (along the run, in metres) */
  run: (x1: number, z1: number, x2: number, z2: number, fx: number, fz: number, h: number, y0: number, tilt: number, skip?: (s: number) => boolean) => void
  /** a continuous band along a line of points (the ribbon on a stand's upper tier): one sponsor all the way round */
  strip: (pts: BoardFace[], y0: number, h: number) => void
  /** the boards as one mesh, with their frames as plain boxes (baked with the rest) */
  build: (frames: THREE.Material) => THREE.Group
  /** LED boards roll to the next sponsor every few seconds; false when nothing moves */
  update: (t: number) => boolean
  names: string[]
}

/** how deep a board's frame is behind its face */
const FRAME_D = 0.42
export function makeBoardSet(names: string[], style: BoardStyle): BoardSet {
  const list = names.length ? names : ['Your Name Here']
  const N = list.length
  const c = document.createElement('canvas'); c.width = CELL_W; c.height = CELL_H * N
  const g = c.getContext('2d')!
  const paint = () => list.forEach((n, i) => drawBrand(g, n, i * CELL_H, style))
  paint()
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping
  tex.anisotropy = 8
  whenFont(() => { paint(); tex.needsUpdate = true })
  // LED light themselves; printed and painted boards take the day's light
  const material = style === 'led' ? new THREE.MeshBasicMaterial({ map: tex, color: '#e8e8e8' }) : new THREE.MeshLambertMaterial({ map: tex })

  const pos: number[] = [], uv: number[] = [], nor: number[] = []
  const frames: { x: number; y: number; z: number; ry: number; rx: number; w: number; h: number; legs: [number, number, number][] }[] = []
  let next = 0
  const vOf = (row: number) => [1 - (row + 1) / N, 1 - row / N]
  const quad = (a: number[], b: number[], cc: number[], d: number[], n: number[], u0: number, u1: number, v0: number, v1: number) => {
    // a b along the bottom (left to right), d c along the top
    pos.push(...a, ...b, ...cc, ...a, ...cc, ...d)
    uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1)
    for (let i = 0; i < 6; i++) nor.push(...n)
  }
  const panel: BoardSet['panel'] = (x, z, fx, fz, w, h, y0, row, tilt = 0) => {
    const rx = fz, rz = -fx                          // the viewer's right
    const ux = -fx * Math.sin(tilt), uy = Math.cos(tilt), uz = -fz * Math.sin(tilt)
    const bl = [x - rx * w / 2, y0, z - rz * w / 2], br = [x + rx * w / 2, y0, z + rz * w / 2]
    const tl = [bl[0] + ux * h, y0 + uy * h, bl[2] + uz * h], tr = [br[0] + ux * h, y0 + uy * h, br[2] + uz * h]
    const n = [fx * Math.cos(tilt), Math.sin(tilt), fz * Math.cos(tilt)]
    const [v0, v1] = vOf(row % N)
    quad(bl, br, tr, tl, n, 0, 1, v0, v1)
    // the frame sits just behind the face, along the face's own normal: a deep box, so the
    // board has a thickness you can see from the stand (6 Dec), and its legs below
    frames.push({ x: x + ux * h / 2 - n[0] * (0.03 + FRAME_D / 2), y: y0 + uy * h / 2 - n[1] * (0.03 + FRAME_D / 2), z: z + uz * h / 2 - n[2] * (0.03 + FRAME_D / 2),
      ry: Math.atan2(fx, fz), rx: -tilt, w, h, legs: [[bl[0] + ux * h * 0.9 - n[0] * 0.3, bl[2] + uz * h * 0.9 - n[2] * 0.3, y0 + uy * h * 0.9], [br[0] + ux * h * 0.9 - n[0] * 0.3, br[2] + uz * h * 0.9 - n[2] * 0.3, y0 + uy * h * 0.9]] })
  }
  const run: BoardSet['run'] = (x1, z1, x2, z2, fx, fz, h, y0, tilt, skip) => {
    const len = Math.hypot(x2 - x1, z2 - z1), w = h * BOARD_ASPECT
    const n = Math.floor(len / w), pad = (len - n * w) / 2
    for (let i = 0; i < n; i++) {
      const s = pad + (i + 0.5) * w
      if (skip?.(s)) continue
      const k = s / len
      panel(x1 + (x2 - x1) * k, z1 + (z2 - z1) * k, fx, fz, w - 0.08, h, y0, next++, tilt)
    }
  }
  const strip: BoardSet['strip'] = (pts, y0, h) => {
    const w = h * BOARD_ASPECT
    let s = 0
    const [v0, v1] = vOf(0)
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1], d = Math.hypot(b.x - a.x, b.z - a.z)
      if (d < 0.01) continue
      const n = [(a.fx + b.fx) / 2, 0, (a.fz + b.fz) / 2]
      quad([a.x, y0, a.z], [b.x, y0, b.z], [b.x, y0 + h, b.z], [a.x, y0 + h, a.z], n, s / w, (s + d) / w, v0, v1)
      s += d
    }
  }
  const build = (frameM: THREE.Material) => {
    const grp = new THREE.Group()
    if (pos.length) {
      const geo = new THREE.BufferGeometry()
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
      const mesh = new THREE.Mesh(geo, material)
      mesh.receiveShadow = style !== 'led'
      grp.add(mesh)
    }
    for (const f of frames) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(f.w + 0.16, f.h + 0.16, FRAME_D), frameM)
      b.position.set(f.x, f.y, f.z); b.rotation.set(f.rx, f.ry, 0, 'YXZ'); b.castShadow = true; b.receiveShadow = true
      grp.add(b)
      // the legs: a square post from the ground up to the board's back at each end, a foot plate under it
      for (const [lx, lz, ly] of f.legs) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, ly, 0.16), frameM)
        post.position.set(lx, ly / 2, lz); post.rotation.y = f.ry; post.castShadow = true; grp.add(post)
        const foot = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.7), frameM)
        foot.position.set(lx, 0.05, lz); foot.rotation.y = f.ry; grp.add(foot)
      }
    }
    return grp
  }
  // THE ROLL: one sponsor for HOLD seconds, then a quick slide to the next
  const HOLD = 8, WIPE = 0.45
  let shown = -1
  const update = (t: number) => {
    if (style !== 'led' || N < 2) return false
    const step = Math.floor(t / HOLD), ph = t - step * HOLD
    const k = ph < WIPE ? step - 1 + (1 - Math.cos(Math.PI * ph / WIPE)) / 2 : step
    if (k === shown) return false
    shown = k
    tex.offset.y = -((k % N) + N) % N / N
    return true
  }
  return { panel, run, strip, build, update, names: list }
}

// ---------------------------------------------------------------------------
// THE SCOREBOARDS

export interface ScoreNow {
  home: string; away: string; h: number; a: number; min: number
  /** each side's colour, for the screen's team blocks and the flash after a try */
  hc: string; ac: string
}
export type BoardKind = 'screen' | 'hook' | 'hut'

export interface Scoreboard {
  tex: THREE.CanvasTexture
  /** the plane's width over its height for this kind of board */
  aspect: number
  set: (s: ScoreNow) => void
  /** true while it is still flashing (so the render loop keeps calling) */
  tick: (now: number) => boolean
}

// a side's name on a board: upper case, at most twelve letters (the space a board has)
const boardName = (s: string) => s.toUpperCase().slice(0, 12)

export function makeScoreboard(kind: BoardKind, first: ScoreNow): Scoreboard {
  const W = kind === 'screen' ? 512 : kind === 'hook' ? 384 : 512, H = kind === 'screen' ? 256 : kind === 'hook' ? 160 : 160
  const c = document.createElement('canvas'); c.width = W; c.height = H
  const g = c.getContext('2d')!
  let s = { ...first }, flashUntil = 0, flashCol = '', flashOn = false
  const text = (t: string, x: number, y: number, size: number, col: string, align: CanvasTextAlign = 'center', maxW = 9999) => {
    g.font = `700 ${size}px ${FONT}`; g.fillStyle = col; g.textAlign = align; g.textBaseline = 'middle'
    const w = g.measureText(t).width
    if (w > maxW) {
      g.save(); g.translate(x, y); g.scale(maxW / w, 1); g.fillText(t, 0, 0); g.restore()
    } else g.fillText(t, x, y)
  }
  const draw = () => {
    if (kind === 'screen') {
      g.fillStyle = flashOn ? flashCol : '#0b1320'; g.fillRect(0, 0, W, H)
      if (flashOn) {
        // the flash in the player's language (review M-16), squeezed to the screen if it is long
        text(tr('world.scoreTry'), W / 2, H / 2, 150, '#ffffff', 'center', W - 40)
      } else {
        // the two sides in their colours, the score big between them, the clock under it
        g.fillStyle = s.hc; g.fillRect(14, 22, 150, 16)
        g.fillStyle = s.ac; g.fillRect(W - 164, 22, 150, 16)
        text(boardName(s.home), 89, 82, 54, '#f4f1ea', 'center', 150)
        text(boardName(s.away), W - 89, 82, 54, '#f4f1ea', 'center', 150)
        text(`${s.h}`, 89, 168, 112, '#ffffff')
        text(`${s.a}`, W - 89, 168, 112, '#ffffff')
        text('–', W / 2, 160, 90, '#9fb3c8')
        g.fillStyle = '#1c2a3d'; g.fillRect(W / 2 - 62, 200, 124, 46)
        text(`${s.min}'`, W / 2, 224, 44, '#f2c14e')
      }
    } else if (kind === 'hook') {
      // the village board: green, the numbers on white plates hung on hooks
      g.fillStyle = '#244a33'; g.fillRect(0, 0, W, H)
      text(boardName(s.home), W * 0.27, 30, 34, '#f4f1ea', 'center', W * 0.44)
      text(boardName(s.away), W * 0.73, 30, 34, '#f4f1ea', 'center', W * 0.44)
      for (const [x, v] of [[W * 0.27, s.h], [W * 0.73, s.a]] as const) {
        g.fillStyle = '#f4f1ea'; g.fillRect(x - 70, 58, 140, 92)
        text(`${v}`, x, 106, 84, '#14171a')
      }
    } else {
      // the hut: black panel, amber figures
      g.fillStyle = '#14181c'; g.fillRect(0, 0, W, H)
      text(boardName(s.home), W * 0.2, 46, 44, '#e9e4d8', 'center', W * 0.34)
      text(boardName(s.away), W * 0.8, 46, 44, '#e9e4d8', 'center', W * 0.34)
      text(`${s.h}`, W * 0.2, 112, 84, '#f2c14e')
      text(`${s.a}`, W * 0.8, 112, 84, '#f2c14e')
      text(`${s.min}'`, W / 2, 100, 46, '#d8d2c4')
    }
    tex.needsUpdate = true
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  draw()
  whenFont(draw)
  return {
    tex, aspect: W / H,
    set: n => {
      if (n.home === s.home && n.away === s.away && n.h === s.h && n.a === s.a && n.min === s.min && n.hc === s.hc && n.ac === s.ac) return
      // a try (five or more in one go, in the same match) flashes the side that scored
      const same = n.home === s.home && n.away === s.away
      if (kind === 'screen' && same && n.h - s.h >= 5) { flashUntil = performance.now() + 2200; flashCol = n.hc }
      else if (kind === 'screen' && same && n.a - s.a >= 5) { flashUntil = performance.now() + 2200; flashCol = n.ac }
      else if (!same || n.h < s.h || n.a < s.a) flashUntil = 0     // a seek back or a new match: no flash
      s = { ...n }; flashOn = false
      draw()
    },
    tick: now => {
      if (!flashUntil) return false
      const on = now < flashUntil && Math.floor(now / 280) % 2 === 0
      if (now >= flashUntil) { flashUntil = 0; flashOn = false; draw(); return false }
      if (on !== flashOn) { flashOn = on; draw() }
      return true
    },
  }
}

// ---------------------------------------------------------------------------
// THE CLUB'S NAME ON THE CLUBHOUSE (6 Dec, second detail pass): a painted board in
// the club's colour, the name in big capitals, a line of the second colour round it.

/** light or dark lettering, whichever reads on this colour */
function inkOn(bg: string): string {
  const c = new THREE.Color(bg)
  const l = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b
  return l > 0.45 ? '#15191d' : '#f6f2e8'
}

export function clubSign(name: string, seat: string, trim: string): THREE.Material {
  const W = 1024, H = 176
  const c = document.createElement('canvas'); c.width = W; c.height = H
  const g = c.getContext('2d')!
  const words = name.toUpperCase()
  const paint = () => {
    g.fillStyle = seat; g.fillRect(0, 0, W, H)
    g.strokeStyle = trim; g.lineWidth = 12; g.strokeRect(10, 10, W - 20, H - 20)
    g.fillStyle = inkOn(seat); g.textAlign = 'center'; g.textBaseline = 'middle'
    let size = 128
    g.font = `700 ${size}px ${FONT}`
    const w = g.measureText(words).width
    if (w > W - 90) { size *= (W - 90) / w; g.font = `700 ${size}px ${FONT}` }
    g.fillText(words, W / 2, H / 2 + 6)
    tex.needsUpdate = true
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  paint()
  whenFont(paint)
  return new THREE.MeshLambertMaterial({ map: tex })
}
