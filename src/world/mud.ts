/**
 * THE WORN AND MUDDY PITCH (owner, 6 Dec 2026: "Muddy pitch needs more work.
 * Looks a little unrealistic.")
 *
 * What a club pitch looks like in a British January, from the touchline and
 * the broadcast gantry: the grass is gone in a ragged corridor up the middle,
 * worst at halfway and on the 22s where the scrums go down; two bare strips
 * run between the five and fifteen metre lines where every lineout is
 * contested; the goal-line in front of each set of posts is churned to
 * earth. Round each bare patch the grass thins first, olive and flattened,
 * and gives way to soil in a broken, clawed edge, never a clean blob. Wet
 * soil is a dark chocolate brown, darker still where it is deepest; it is
 * torn into clods and stud scars along the line of play; water sits in the
 * low spots of the worst of it as a grey sheen of sky. The lines are still
 * there, re-marked before kick-off, but smeared brown where the mud is.
 *
 * One wear field drives all of it (fieldOf): how hard each spot is played,
 * broken up by noise at three scales so the edges are ragged. The pitch's own
 * texture (ground.ts) paints the wear and mud the pitch starts the day with;
 * the match's mud layer (view.ts) holds the same field in its alpha, so as the
 * rain works the pitch up the mud spreads outwards from the worst of it.
 */
import * as THREE from 'three'
import { FIELD_L, FIELD_W, IN_GOAL } from './ground'

// ---- NOISE: deterministic, cheap ----
const hash2 = (x: number, y: number, seed: number) => {
  let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1) ^ seed
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
function value(x: number, y: number, seed: number): number {
  const ix = Math.floor(x), iy = Math.floor(y), tx = x - ix, ty = y - iy
  const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty)
  const a = hash2(ix, iy, seed), b = hash2(ix + 1, iy, seed), c = hash2(ix, iy + 1, seed), d = hash2(ix + 1, iy + 1, seed)
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy
}
/** fractal noise 0..1, `scale` metres for the broadest octave */
function fbm(x: number, y: number, scale: number, seed: number, oct = 3): number {
  let v = 0, amp = 0.5, f = 1 / scale, norm = 0
  for (let o = 0; o < oct; o++) { v += value(x * f, y * f, seed + o * 1013) * amp; norm += amp; amp *= 0.5; f *= 2.1 }
  return v / norm
}
const g1 = (d: number, s: number) => Math.exp(-(d * d) / (2 * s * s))
const smoothstep = (a: number, b: number, v: number) => { const x = Math.max(0, Math.min(1, (v - a) / (b - a))); return x * x * (3 - 2 * x) }
/** 1 inside a..b, easing to 0 over `soft` metres outside */
const band = (v: number, a: number, b: number, soft: number) => Math.min(smoothstep(a - soft, a, v), 1 - smoothstep(b, b + soft, v))

/** THE WEAR FIELD: how hard a spot (field metres, x 0..100 try line to try line,
 *  in-goals beyond, y 0..70) is played over a season, about 0..1.2 */
function wearAt(x: number, y: number, seed: number): number {
  // the corridor up the middle, from 22 to 22, worst round halfway
  const corridor = g1(y - 35, 8.5) * band(x, 14, 86, 7) * (0.55 + 0.45 * Math.max(0, 1 - Math.abs(x - 50) / 36))
  // the scrums and breakdowns: halfway, the 22s, the ten-metre lines
  const scrums = 0.55 * g1(x - 50, 7) * g1(y - 35, 6) + 0.38 * (g1(x - 22, 5) + g1(x - 78, 5)) * g1(y - 33, 7)
    + 0.22 * (g1(x - 40, 4) + g1(x - 60, 4)) * g1(y - 37, 8)
  // the lineout channels between the five and fifteen metre lines, worst between the 22s
  const lineHot = 0.5 + 0.5 * band(x, 22, 78, 10)
  const lineouts = (g1(y - 10, 2.3) + g1(y - 60, 2.3)) * band(x, 7, 93, 5) * lineHot * 0.9
  // in front of each set of posts: the goal-line drives, the five-metre scrums, the kickers
  const posts = 0.85 * (g1(x - 3.5, 4.2) + g1(x - 96.5, 4.2)) * g1(y - 35, 9) + 0.3 * (g1(x - 5, 2.5) + g1(x - 95, 2.5)) * g1(y - 35, 18)
  const raw = corridor + scrums + lineouts + posts
  // broken up: broad blotches, then the clawed fringe
  const broad = fbm(x, y, 4.5, seed, 3), fine = fbm(x, y, 0.9, seed ^ 0x9e37, 2)
  return (1 - Math.exp(-raw * 1.5)) * (0.58 + 0.84 * broad) + (fine - 0.5) * 0.3 * Math.min(1, raw * 3)
}

/** the field sampled on a grid of `per` cells a metre over the whole playing area, in-goals
 *  included. Worked out once and kept: every pitch and every match's mud layer share it */
const GRIDS = new Map<string, ReturnType<typeof makeGrid>>()
function fieldGrid(per: number, seed: number) {
  const key = `${per}|${seed}`
  let g = GRIDS.get(key)
  if (!g) { g = makeGrid(per, seed); GRIDS.set(key, g) }
  return g
}
function makeGrid(per: number, seed: number) {
  const L = FIELD_L + IN_GOAL * 2, W = FIELD_W
  const cols = Math.round(L * per) + 1, rows = Math.round(W * per) + 1
  const f = new Float32Array(cols * rows), wet = new Float32Array(cols * rows), tone = new Float32Array(cols * rows)
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const x = i / per - IN_GOAL, y = j / per
    f[j * cols + i] = wearAt(x, y, seed)
    // where water sits: low spots, broad and lumpy
    wet[j * cols + i] = fbm(x, y, 2.8, seed ^ 0x5bd1, 2)
    // the soil's own light and dark, a metre or two across
    tone[j * cols + i] = fbm(x, y, 1.6, seed ^ 0x3c1, 2) - 0.5
  }
  // the most worn spot in each cell, so whole untouched metres of grass are skipped
  const top = new Float32Array(cols * rows)
  for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) {
    const k = j * cols + i
    top[k] = Math.max(f[k], f[k + 1], f[k + cols], f[k + cols + 1])
  }
  const sample = (arr: Float32Array, u: number, v: number) => {
    const x = Math.max(0, Math.min(cols - 1.001, u * per)), y = Math.max(0, Math.min(rows - 1.001, v * per))
    const i = Math.floor(x), j = Math.floor(y), tx = x - i, ty = y - j, k = j * cols + i
    return (arr[k] * (1 - tx) + arr[k + 1] * tx) * (1 - ty) + (arr[k + cols] * (1 - tx) + arr[k + cols + 1] * tx) * ty
  }
  return {
    at: (u: number, v: number) => sample(f, u, v), pool: (u: number, v: number) => sample(wet, u, v), tone: (u: number, v: number) => sample(tone, u, v),
    /** the most worn the field gets anywhere in the cell holding (u, v) */
    peak: (u: number, v: number) => top[Math.min(rows - 2, Math.floor(v * per)) * cols + Math.min(cols - 2, Math.floor(u * per))],
  }
}

export interface Worn { wear: number; mud: number }

/** how far the soil shows at a wear value, for a pitch this worn and this wet */
const bareAt = (F: number, w: Worn) => {
  const t = 1.08 - 0.62 * Math.max(w.wear * 0.85, w.mud)
  return smoothstep(t - 0.04, t + 0.14, F)
}

/**
 * THE WEAR AND THE MUD as a see-through layer for a pitch canvas, worked out at
 * six pixels a metre (a sixth of a metre is far below what a phone shows of the
 * pitch) and laid over the grass scaled up and smoothed: the grass thinning to
 * olive and straw, then the soil showing through in a ragged edge, pale and
 * scuffed when dry, dark chocolate and darkest at the core when wet, grey sky in
 * the standing water. Drawn over the grass before the lines; drawn again at half
 * strength after them, so a line in the mud keeps half its paint (ground.ts).
 * `sheen`: where the wet shines (white in standing water), or null with no mud.
 * `scars`: the stud marks, drawn straight onto the pitch at its full resolution.
 */
export function wornLayer(w: Worn, seed = 41): { overlay: HTMLCanvasElement; sheen: HTMLCanvasElement | null; scars: (g: CanvasRenderingContext2D, PX: number) => void } | null {
  if (w.wear < 0.03 && w.mud < 0.03) return null
  const PX = 6, L = FIELD_L + IN_GOAL * 2, W = FIELD_W
  const oc = document.createElement('canvas'); oc.width = L * PX; oc.height = W * PX
  const og = oc.getContext('2d')!, img = og.createImageData(oc.width, oc.height), d = img.data
  const sc = document.createElement('canvas'); sc.width = oc.width; sc.height = oc.height
  const sg = sc.getContext('2d')!, sImg = sg.createImageData(sc.width, sc.height), sd = sImg.data
  const F = fieldGrid(3, seed)
  const thinStart = 1.0 - 0.85 * w.wear
  const m = w.mud
  // wet grass shines a little everywhere once the mud is up; dry grass not at all
  const grassSheen = 22 + 34 * m
  for (let k = 0; k < sd.length; k += 4) { sd[k] = sd[k + 1] = sd[k + 2] = grassSheen; sd[k + 3] = 255 }
  // nothing below this wear value changes at all (the jitter can add up to about 0.1)
  const floor = Math.min(thinStart, 1.08 - 0.62 * Math.max(w.wear * 0.85, m) - 0.04) - 0.11
  for (let py = 0; py < oc.height; py++) {
    const v = (py + 0.5) / PX
    for (let px = 0; px < oc.width; px++) {
      const u = (px + 0.5) / PX
      // a whole cell of untouched grass: on to the next cell (two pixels a cell)
      if (F.peak(u, v) < floor) { px |= 1; continue }
      // the clawed edge: a jitter on the field, and a scatter of tufts left in the
      // mud and scuffs out in the grass
      const f = F.at(u, v) + (hash2(px, py, seed ^ 0x77) - 0.5) * 0.08 + (hash2(px >> 1, py >> 1, seed ^ 0x2f) - 0.5) * 0.1
      const thin = smoothstep(thinStart, thinStart + 0.35, f) * Math.min(1, w.wear * 1.4 + m * 0.5)
      const bare = bareAt(f, w)
      if (thin < 0.01 && bare < 0.01) continue
      // the grass thins and flattens: olive, then straw over the soil
      const at = thin * 0.6
      // the soil: an edge of drier, paler crust mixed with dead grass; the core, where
      // the boots have been all afternoon, the darkest and wettest
      const deep = smoothstep(0.75, 1.2, f) * (0.6 + 0.4 * bare)
      const vary = 1 + F.tone(u, v) * 0.28 + (hash2(px, py, seed ^ 0x1d) - 0.5) * (0.16 + 0.1 * m)
      let sr = (128 - 58 * m - 34 * deep * m) * vary, sg2 = (101 - 48 * m - 26 * deep * m) * vary, sb = (68 - 31 * m - 16 * deep * m) * vary
      // standing water in the worst of it: the sky's grey with the mud under it
      const pool = m > 0.45 ? smoothstep(0.56, 0.66, F.pool(u, v)) * smoothstep(0.85, 1.05, f) * smoothstep(0.45, 0.85, m) : 0
      if (pool > 0.01) { const pa = pool * 0.7; sr += (124 - sr) * pa; sg2 += (128 - sg2) * pa; sb += (122 - sb) * pa }
      const ab = bare * (0.82 + 0.18 * m)
      const a = 1 - (1 - at) * (1 - ab)
      const k = (py * oc.width + px) * 4
      d[k] = (128 * at * (1 - ab) + sr * ab) / a
      d[k + 1] = (126 * at * (1 - ab) + sg2 * ab) / a
      d[k + 2] = (66 * at * (1 - ab) + sb * ab) / a
      d[k + 3] = 255 * a
      if (m > 0.1 && bare > 0.3) sd[k] = sd[k + 1] = sd[k + 2] = Math.max(grassSheen + (115 - grassSheen) * bare * m, 255 * pool)
    }
  }
  og.putImageData(img, 0, 0)
  sg.putImageData(sImg, 0, 0)
  // STUD SCARS AND CLODS: short drags along the line of play, a dark trough with a
  // pale lip turned up beside it, only where the soil shows
  const scars = (g: CanvasRenderingContext2D, P: number) => {
    let s = seed * 7 + 3
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647)
    const n = Math.round(9000 * Math.max(w.wear * 0.6, m))
    g.lineCap = 'round'
    for (let i = 0; i < n; i++) {
      const u = rnd() * L, v = rnd() * W
      const bare = bareAt(F.at(u, v), w)
      if (bare < 0.4 || rnd() > bare) continue
      const ang = (rnd() - 0.5) * 0.8 + (rnd() < 0.5 ? 0 : Math.PI), len = (0.25 + rnd() * 0.7) * P
      const x = u * P, y = v * P, dx = Math.cos(ang) * len, dy = Math.sin(ang) * len * 0.55
      g.lineWidth = (0.07 + rnd() * 0.07) * P
      g.strokeStyle = `rgba(${24 + 30 * (1 - m)},${17 + 24 * (1 - m)},${11 + 16 * (1 - m)},${0.35 + 0.3 * bare})`
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + dx, y + dy); g.stroke()
      g.lineWidth *= 0.6
      g.strokeStyle = `rgba(${150 - 40 * m},${122 - 34 * m},${86 - 24 * m},${0.22 + 0.2 * bare})`
      g.beginPath(); g.moveTo(x, y + 0.09 * P); g.lineTo(x + dx, y + dy + 0.09 * P); g.stroke()
    }
  }
  return { overlay: oc, sheen: m > 0.05 ? sc : null, scars }
}

/** THE MUD AS THE MATCH GOES (2.0 timeline): the match's mud layer over the pitch.
 *  Its colour is wet churned soil; its alpha is the wear field, so the layer's
 *  shader (view.ts) shows the worst of it first and spreads outwards as the rain
 *  works the pitch up, never a film fading in over the whole pitch. Drawn once. */
export function mudTexture(): { map: THREE.CanvasTexture; field: THREE.CanvasTexture; sheen: THREE.CanvasTexture } {
  const PX = 6, seed = 41
  const L = FIELD_L + IN_GOAL * 2, W = FIELD_W
  const c = document.createElement('canvas')
  c.width = L * PX; c.height = W * PX
  const g = c.getContext('2d')!
  const img = g.createImageData(c.width, c.height), d = img.data
  const fc = document.createElement('canvas'); fc.width = c.width; fc.height = c.height
  const fg = fc.getContext('2d')!, fImg = fg.createImageData(c.width, c.height), fd = fImg.data
  const F = fieldGrid(3, seed)
  const sc = document.createElement('canvas'); sc.width = L * 4; sc.height = W * 4
  const sg = sc.getContext('2d')!, sImg = sg.createImageData(sc.width, sc.height), sd = sImg.data
  for (let py = 0; py < c.height; py++) {
    const v = (py + 0.5) / PX
    for (let px = 0; px < c.width; px++) {
      const u = (px + 0.5) / PX
      const grain = hash2(px, py, seed ^ 0x77)
      const f = F.at(u, v) + (grain - 0.5) * 0.06
      const deep = smoothstep(0.85, 1.25, f)
      const tone = F.tone(u, v)
      const vary = 1 + tone * 0.28 + (hash2(px, py, seed ^ 0x1d) - 0.5) * 0.24
      const pool = smoothstep(0.56, 0.66, F.pool(u, v)) * smoothstep(0.85, 1.05, f)
      const k = (py * c.width + px) * 4
      // the outer edge of the mud a paler, drier brown; the core dark and wet
      const edge = 1 - smoothstep(0.35, 0.8, f)
      d[k] = Math.min(255, (64 - 12 * deep + 26 * edge) * vary + (124 - 64) * pool * 0.6)
      d[k + 1] = Math.min(255, (48 - 9 * deep + 20 * edge) * vary + (128 - 48) * pool * 0.6)
      d[k + 2] = Math.min(255, (33 - 5 * deep + 13 * edge) * vary + (122 - 33) * pool * 0.6)
      d[k + 3] = 255
      // the field, in its own map (the layer's alphaMap, green): how early this spot goes to mud
      fd[k + 1] = Math.max(0, Math.min(255, Math.round(255 * (f - 0.08) / 1.1))); fd[k + 3] = 255
      if ((px & 1) === 0 && (py & 1) === 0) {
        const si = ((py >> 1) * sc.width + (px >> 1)) * 4
        const s = 90 + 165 * pool
        sd[si] = sd[si + 1] = sd[si + 2] = s; sd[si + 3] = 255
      }
    }
  }
  g.putImageData(img, 0, 0)
  fg.putImageData(fImg, 0, 0)
  // THE LINES under the mud (red): the layer lets half the paint through them, so a
  // line in a bog is smeared brown but still there
  fg.globalCompositeOperation = 'lighter'
  fg.strokeStyle = 'rgb(255,0,0)'; fg.lineWidth = 0.34 * PX
  const X = (m: number) => (m + IN_GOAL) * PX
  const ln = (x1: number, y1: number, x2: number, y2: number) => { fg.beginPath(); fg.moveTo(x1, y1); fg.lineTo(x2, y2); fg.stroke() }
  fg.strokeRect(fg.lineWidth / 2, fg.lineWidth / 2, c.width - fg.lineWidth, c.height - fg.lineWidth)
  for (const m of [0, 22, 40, 50, 60, 78, 100]) ln(X(m), 0, X(m), W * PX)
  for (const m of [5, 95]) ln(X(m), 5 * PX, X(m), (W - 5) * PX)
  for (const yy of [5, 15, W - 15, W - 5]) for (const m of [5, 22, 40, 50, 60, 78, 95]) ln(X(m - 1.5), yy * PX, X(m + 1.5), yy * PX)
  sg.putImageData(sImg, 0, 0)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return { map: t, field: new THREE.CanvasTexture(fc), sheen: new THREE.CanvasTexture(sc) }
}
