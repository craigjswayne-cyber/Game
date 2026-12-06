/**
 * STANDS AS ONE SWEPT SHAPE (2.0 stadiums, 5 Dec 2026).
 *
 * A big stand is a cross-section (the profile: front wall, rows of steps,
 * the boxes, the upper tier, the back wall) swept along a line: straight for
 * one side of a club stadium, a closed rounded ring for an international
 * bowl. The whole sweep is one mesh with its colours in the vertices, so a
 * 60,000 seat bowl costs a handful of draws on a phone.
 *
 * The profile can change along the sweep (fewer rows on the side nearer the
 * camera, the upper tier fading out through a corner): every profile has the
 * same number of points, and rows that are not there fold flat into the row
 * below, so the shape stays one continuous piece.
 */
import * as THREE from 'three'

/** one point on the line a stand is swept along: where it is and which way is out (away from the pitch) */
export interface PathPt { x: number; z: number; nx: number; nz: number }

/** a straight run from a to b, its outward side given by the normal */
export function straightPath(x1: number, z1: number, x2: number, z2: number, nx: number, nz: number, steps = 1): PathPt[] {
  const out: PathPt[] = []
  for (let i = 0; i <= steps; i++) { const t = i / steps; out.push({ x: x1 + (x2 - x1) * t, z: z1 + (z2 - z1) * t, nx, nz }) }
  return out
}

/** a closed rounded rectangle round the pitch: half sizes ax, az, corner radius r, about one point every `step` metres */
export function ringPath(ax: number, az: number, r: number, step = 3): PathPt[] {
  const out: PathPt[] = []
  const cx = ax - r, cz = az - r
  const corners: [number, number, number][] = [[cx, cz, 0], [-cx, cz, Math.PI / 2], [-cx, -cz, Math.PI], [cx, -cz, Math.PI * 1.5]]
  const arcN = Math.max(4, Math.round((Math.PI / 2) * r / step))
  for (let k = 0; k < 4; k++) {
    const [x0, z0, a0] = corners[k]
    for (let i = 0; i < arcN; i++) {
      const a = a0 + (i / arcN) * Math.PI / 2
      out.push({ x: x0 + Math.cos(a) * r, z: z0 + Math.sin(a) * r, nx: Math.cos(a), nz: Math.sin(a) })
    }
    // the straight to the next corner
    const a1 = a0 + Math.PI / 2
    const [x1, z1] = corners[(k + 1) % 4]
    const sx = x0 + Math.cos(a1) * r, sz = z0 + Math.sin(a1) * r
    const ex = x1 + Math.cos(a1) * r, ez = z1 + Math.sin(a1) * r
    const n = Math.max(1, Math.round(Math.hypot(ex - sx, ez - sz) / (step * 2)))
    for (let i = 0; i < n; i++) {
      const t = i / n
      out.push({ x: sx + (ex - sx) * t, z: sz + (ez - sz) * t, nx: Math.cos(a1), nz: Math.sin(a1) })
    }
  }
  return out
}

/** what kind of surface each strip of the profile is, for its colour */
export const K = { Wall: 0, Riser: 1, Seat: 2, Fascia: 3, Back: 4 } as const
export type K = number

/** the shape of one stand's cross-section. Counts may be fractional (a tier fading out). */
export interface TierSpec {
  front: number                       // the wall in front of the first row
  lower: number; lowerMax: number; riserL: number; treadL: number
  boxes: number                       // height of the band of boxes between the tiers (0: none)
  upper: number; upperMax: number; riserU: number; treadU: number
  back: number                        // the back wall above the top row
}

export interface Profile {
  pts: [number, number][]             // (out from the front, up)
  kinds: K[]                          // one per strip between consecutive points
  rows: [number, number][]            // the middle of each row that is there, for the crowd
  boxes: [number, number, number]     // d, y bottom, y top of the boxes band
  top: [number, number]               // the top of the back wall at its outer face
}

export function profileOf(s: TierSpec): Profile {
  const pts: [number, number][] = [[0, 0], [0, s.front]]
  const kinds: K[] = [K.Wall]
  const rows: [number, number][] = []
  const flight = (d0: number, y0: number, n: number, max: number, rise: number, tread: number) => {
    for (let k = 0; k < max; k++) {
      const a = Math.min(k, n), b = Math.min(k + 1, n)
      pts.push([d0 + a * tread, y0 + b * rise]); kinds.push(K.Riser)
      pts.push([d0 + b * tread, y0 + b * rise]); kinds.push(K.Seat)
      if (k + 1 <= n + 1e-6) rows.push([d0 + (k + 0.55) * tread, y0 + (k + 1) * rise])
    }
    return [d0 + n * tread, y0 + n * rise] as const
  }
  const [dL, yL] = flight(0, s.front, s.lower, s.lowerMax, s.riserL, s.treadL)
  pts.push([dL, yL + s.boxes]); kinds.push(K.Fascia)
  const [dT, yT] = flight(dL, yL + s.boxes, s.upper, s.upperMax, s.riserU, s.treadU)
  pts.push([dT, yT + s.back]); kinds.push(K.Wall)
  pts.push([dT + 0.8, yT + s.back]); kinds.push(K.Wall)
  pts.push([dT + 0.8, 0]); kinds.push(K.Back)
  return { pts, kinds, rows, boxes: [dL, yL, yL + s.boxes], top: [dT + 0.8, yT + s.back] }
}

const tmpC = new THREE.Color()

/**
 * Sweep a profile (one per path point, all the same length) along the path.
 * colour(kind, i) gives each strip its colour; closedPath joins the last
 * point back to the first; closedProfile joins the profile's ends (a slab).
 */
export function sweep(path: PathPt[], prof: (i: number) => [number, number][], kinds: (j: number, i: number) => number,
  colour: (kind: number, i: number) => THREE.ColorRepresentation, closedPath = false, closedProfile = false): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = []
  const P = path.map((_, i) => prof(i))
  const at = (i: number, j: number) => { const p = path[i], q = P[i][j]; return [p.x + p.nx * q[0], q[1], p.z + p.nz * q[0]] }
  const nSeg = closedPath ? path.length : path.length - 1
  const m = P[0].length, mSeg = closedProfile ? m : m - 1
  for (let i = 0; i < nSeg; i++) {
    const i1 = (i + 1) % path.length
    for (let j = 0; j < mSeg; j++) {
      const j1 = (j + 1) % m
      const a = at(i, j), b = at(i1, j), c = at(i1, j1), d = at(i, j1)
      // a strip that has folded flat (a row that is not there) costs nothing
      if (Math.abs(a[0] - d[0]) + Math.abs(a[1] - d[1]) + Math.abs(a[2] - d[2]) < 1e-4 &&
          Math.abs(b[0] - c[0]) + Math.abs(b[1] - c[1]) + Math.abs(b[2] - c[2]) < 1e-4) continue
      pos.push(...a, ...b, ...c, ...a, ...c, ...d)
      tmpC.set(colour(kinds(j, i), i))
      for (let v = 0; v < 6; v++) col.push(tmpC.r, tmpC.g, tmpC.b)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.computeVertexNormals()
  return g
}

/** the end wall of a straight stand: its profile filled in, at one end of the path */
export function endCap(p: PathPt, prof: [number, number][], colour: THREE.ColorRepresentation): THREE.BufferGeometry {
  // drop repeated points (folded rows) so the outline is a clean polygon
  const outline: THREE.Vector2[] = []
  for (const [d, y] of prof) {
    const last = outline[outline.length - 1]
    if (!last || Math.abs(last.x - d) + Math.abs(last.y - y) > 1e-4) outline.push(new THREE.Vector2(d, y))
  }
  if (outline.length > 2 && outline[0].distanceTo(outline[outline.length - 1]) < 1e-4) outline.pop()
  const tris = THREE.ShapeUtils.triangulateShape(outline, [])
  const pos: number[] = [], col: number[] = []
  tmpC.set(colour)
  for (const t of tris) for (const k of t) {
    const v = outline[k]
    pos.push(p.x + p.nx * v.x, v.y, p.z + p.nz * v.x); col.push(tmpC.r, tmpC.g, tmpC.b)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.computeVertexNormals()
  return g
}

/** THE CROWD ON A SWEPT STAND: one instanced block per person along every row
 *  that is there, spaced so a full bowl stays within a phone's budget. */
export function sweptCrowd(path: PathPt[], prof: (i: number) => Profile, closedPath: boolean, fill: number, coats: string[],
  rnd: () => number, spacing = 0.8, coatAt?: CoatAt): THREE.InstancedMesh | null {
  if (fill <= 0) return null
  const spots: number[] = []
  const nSeg = closedPath ? path.length : path.length - 1
  const P = path.map((_, i) => prof(i))
  for (let i = 0; i < nSeg; i++) {
    const i1 = (i + 1) % path.length, a = path[i], b = path[i1]
    const rows = Math.min(P[i].rows.length, P[i1].rows.length)
    for (let r = 0; r < rows; r++) {
      const [da, ya] = P[i].rows[r], [db, yb] = P[i1].rows[r]
      const ax = a.x + a.nx * da, az = a.z + a.nz * da, bx = b.x + b.nx * db, bz = b.z + b.nz * db
      const len = Math.hypot(bx - ax, bz - az), n = Math.floor(len / spacing)
      for (let k = 0; k < n; k++) {
        if (rnd() > fill) continue
        const t = (k + 0.5 + (rnd() - 0.5) * 0.3) / n
        spots.push(ax + (bx - ax) * t, ya + (yb - ya) * t, az + (bz - az) * t)
      }
    }
  }
  return peopleAt(spots, coats, rnd, 0.9, coatAt)
}

/** where the crowd changes colour: the away end's pocket of visiting supporters.
 *  Given a person's feet (ground metres), the coats to draw from there, or null for the usual */
export type CoatAt = (x: number, z: number) => string[] | null

/** ONE PERSON: a block with only the faces a camera ever sees. Both cameras that
 *  look at a ground (the match seat, the estate view) sit off the -z side, one
 *  each end, so nobody's underside or +z face is ever on screen: 8 triangles, not 12. */
function personGeo(h: number): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(0.46, h, 0.4)
  // faces in order +x, -x, +y, -y, +z, -z: drop -y and +z
  const idx = Array.from(geo.index!.array); idx.splice(18, 12); geo.setIndex(idx)
  return geo
}

/** people at given feet positions (x, y, z triples), one instanced mesh */
export function peopleAt(spots: number[], coats: string[], rnd: () => number, h = 0.9, coatAt?: CoatAt): THREE.InstancedMesh | null {
  const n = spots.length / 3
  if (!n) return null
  const mesh = new THREE.InstancedMesh(personGeo(h), new THREE.MeshLambertMaterial({ flatShading: true }), n)
  const m = new THREE.Matrix4(), c = new THREE.Color()
  // which instances are the visitors' pocket (crowd.ts keeps them in their seats)
  const away = coatAt ? new Uint8Array(n) : null
  for (let i = 0; i < n; i++) {
    const x = spots[i * 3], z = spots[i * 3 + 2]
    m.makeTranslation(x, spots[i * 3 + 1] + h / 2, z)
    const theirs = coatAt?.(x, z)
    if (theirs && away) away[i] = 1
    const list = theirs ?? coats
    mesh.setMatrixAt(i, m); mesh.setColorAt(i, c.set(list[Math.floor(rnd() * list.length)]))
  }
  mesh.castShadow = false; mesh.receiveShadow = true
  mesh.userData.crowd = true
  mesh.userData.away = away
  return mesh
}

/** THE PEOPLE AT WORK ON A MATCHDAY (stewards in hi-vis, photographers crouched
 *  behind the dead-ball line, ball kids, police, programme sellers): each its own
 *  colour and height, all in one instanced mesh. figs: x, y, z, height per person. */
export function figuresAt(figs: number[], colours: string[]): THREE.InstancedMesh | null {
  const n = figs.length / 4
  if (!n) return null
  const mesh = new THREE.InstancedMesh(personGeo(1), new THREE.MeshLambertMaterial({ flatShading: true }), n)
  const m = new THREE.Matrix4(), c = new THREE.Color()
  for (let i = 0; i < n; i++) {
    const h = figs[i * 4 + 3]
    m.makeScale(1, h, 1).setPosition(figs[i * 4], figs[i * 4 + 1] + h / 2, figs[i * 4 + 2])
    mesh.setMatrixAt(i, m); mesh.setColorAt(i, c.set(colours[i]))
  }
  mesh.castShadow = false; mesh.receiveShadow = true
  return mesh
}

// ---------------------------------------------------------------------------
// THE CLUB IN THE SEATS (6 Dec, second detail pass): the club's name or its initials
// and a stripe picked out in the second colour across the seats, the way a club has
// its seats laid out, so the pattern shows wherever the crowd is thin. Each lit pixel
// of a 5 by 7 capital is a flat quad on a row's tread (runs merged), one geometry for
// the lot, folded into the ground's painted mesh: a few hundred triangles.

const GLYPHS: Record<string, string> = {
  A: '01110100011000111111100011000110001', B: '11110100011000111110100011000111110', C: '01111100001000010000100001000001111',
  D: '11110100011000110001100011000111110', E: '11111100001000011110100001000011111', F: '11111100001000011110100001000010000',
  G: '01111100001000010111100011000101111', H: '10001100011000111111100011000110001', I: '11111001000010000100001000010011111',
  J: '00111000100001000010000101001001100', K: '10001100101010011000101001001010001', L: '10000100001000010000100001000011111',
  M: '10001110111010110101100011000110001', N: '10001110011010110011100011000110001', O: '01110100011000110001100011000101110',
  P: '11110100011000111110100001000010000', Q: '01110100011000110001101011001001101', R: '11110100011000111110101001001010001',
  S: '01111100001000001110000010000111110', T: '11111001000010000100001000010000100', U: '10001100011000110001100011000101110',
  V: '10001100011000110001100010101000100', W: '10001100011000110101101011010101010', X: '10001100010101000100010101000110001',
  Y: '10001100010101000100001000010000100', Z: '11111000010001000100010001000011111',
}

/** the text as a grid of pixels, `cols` wide by 7 high, row 0 the top */
function glyphGrid(text: string): { cols: number; on: (c: number, r: number) => boolean } {
  const chars = [...text.toUpperCase()].filter(c => GLYPHS[c] || c === ' ')
  const cols = Math.max(0, chars.length * 6 - 1)
  return {
    cols,
    on: (c, r) => {
      const k = Math.floor(c / 6), x = c % 6
      if (x === 5 || k >= chars.length) return false
      const g = GLYPHS[chars[k]]
      return !!g && g[r * 5 + x] === '1'
    },
  }
}

export interface SeatRow { d0: number; d1: number; y: number }
/**
 * The letters and stripes for one straight stand: from (ax, az) to (bx, bz), out along
 * (nx, nz), with its rows of seats (tread from d0 to d1 out from the front, at height y).
 * The text reads along `read` (a unit direction on the ground) with its top towards
 * `top` (+1: the back rows, -1: the front rows), chosen so it reads from the camera.
 * Returns the geometry of the letters and of the stripes (null where there is none).
 */
export function seatLetters(ax: number, az: number, bx: number, bz: number, nx: number, nz: number, rows: SeatRow[],
  text: string, readX: number, readZ: number, top: 1 | -1, pxW: number): { letters: THREE.BufferGeometry | null; stripes: THREE.BufferGeometry | null; on: (x: number, y: number, z: number) => boolean } {
  const len = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len
  const forward = ux * readX + uz * readZ >= 0
  const R = rows.length
  // how many seat rows each pixel row of the font takes, and where the band sits
  const per = Math.max(1, Math.floor((R - 2) / 7))
  const used = per * 7
  const first = Math.floor((R - used) / 2)
  const grid = glyphGrid(text)
  const w = grid.cols * pxW
  const s0 = (len - w) / 2
  const lp: number[] = [], sp: number[] = []
  const quad = (out: number[], sA: number, sB: number, row: SeatRow) => {
    const p = (s: number, d: number) => [ax + ux * s + nx * d, row.y + 0.03, az + uz * s + nz * d]
    const a = p(sA, row.d0), b = p(sB, row.d0), c = p(sB, row.d1), d = p(sA, row.d1)
    if (uz * nx - ux * nz < 0) out.push(...a, ...c, ...b, ...a, ...d, ...c)
    else out.push(...a, ...b, ...c, ...a, ...c, ...d)
  }
  // the rows from the text's top down: rows[k] from the front, so the top is the back row when top = 1
  const rowAt = (i: number) => rows[top === 1 ? R - 1 - i : i]
  if (w > 0 && w < len - 2) for (let fr = 0; fr < 7; fr++) for (let k = 0; k < per; k++) {
    const row = rowAt(first + fr * per + k)
    let c = 0
    while (c < grid.cols) {
      if (!grid.on(c, fr)) { c++; continue }
      let e = c
      while (e < grid.cols && grid.on(e, fr)) e++
      // the text reads along `read`: forward along the stand or back from its far end
      const a = forward ? s0 + c * pxW : len - s0 - e * pxW, b = forward ? s0 + e * pxW : len - s0 - c * pxW
      quad(lp, a, b, row)
      c = e
    }
  }
  // the stripe: the row in front of the band and the row behind it, the length of the stand
  for (const i of [first - 1, first + used]) if (i >= 0 && i < R) quad(sp, 1.2, len - 1.2, rowAt(i))
  const geo = (pts: number[]) => {
    if (!pts.length) return null
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.computeVertexNormals(); return g
  }
  /** whether a seat at (x, y, z), ground metres, is one the letters are painted on */
  const on = (x: number, y: number, z: number) => {
    if (!(w > 0 && w < len - 2)) return false
    const dx = x - ax, dz = z - az, sAt = dx * ux + dz * uz, dAt = dx * nx + dz * nz
    const c = Math.floor(forward ? (sAt - s0) / pxW : (len - s0 - sAt) / pxW)
    if (c < 0 || c >= grid.cols) return false
    for (let fr = 0; fr < 7; fr++) for (let k = 0; k < per; k++) {
      const row = rowAt(first + fr * per + k)
      if (row && dAt >= row.d0 - 0.1 && dAt <= row.d1 + 0.1 && Math.abs(y - row.y) < 1.2) return grid.on(c, fr)
    }
    return false
  }
  return { letters: geo(lp), stripes: geo(sp), on }
}

/** the seat rows of a profile, for seatLetters: the lower tier, or the upper */
export function seatRows(p: Profile, s: TierSpec, tier: 'lower' | 'upper'): SeatRow[] {
  const n = tier === 'lower' ? Math.floor(s.lower + 1e-6) : Math.floor(s.upper + 1e-6)
  const tread = tier === 'lower' ? s.treadL : s.treadU
  const from = tier === 'lower' ? 0 : p.rows.length - n
  return p.rows.slice(from, from + n).map(([d, y]) => ({ d0: d - 0.55 * tread + 0.06, d1: d + 0.45 * tread - 0.04, y }))
}
