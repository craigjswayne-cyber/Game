/**
 * THE MUD LAYER (2.0 timeline): kept in its own file so the ground can be
 * rebuilt without touching it. Reads only the pitch's measurements.
 */
import * as THREE from 'three'
import { FIELD_L, FIELD_W, IN_GOAL } from './ground'

/** THE MUD AS THE MATCH GOES (2.0 timeline): a see-through layer of churned
 *  earth in the places the game is played (the middle, in front of the
 *  posts, the scrum spots on the 22s, the lineout channels), laid just above
 *  the pitch. Drawn once; the view only changes how much of it shows as the
 *  rain works the pitch up, so the mud costs nothing per frame. */
export function mudTexture(): THREE.CanvasTexture {
  const PX = 8
  const L = FIELD_L + IN_GOAL * 2, W = FIELD_W
  const c = document.createElement('canvas')
  c.width = L * PX; c.height = W * PX
  const g = c.getContext('2d')!
  let seed = 41
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  const X = (m: number) => (m + IN_GOAL) * PX, Y = (m: number) => m * PX
  paintMud(g, X, Y, PX, W, 1, rnd)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

/** CHURNED MUD (owner, 5 Dec: "muddy pitch needs work"): ragged patches of
 *  torn clods in mixed browns, stud scars along the line of play and, in the
 *  worst of it, standing water. Where a wet game tears a pitch up: the strip up
 *  the middle, worst at halfway, the lineout channels and in front of the posts.
 *  Shared by the pitch (ground.ts) and the match's mud layer below. */
export function paintMud(g: CanvasRenderingContext2D, X: (m: number) => number, Y: (m: number) => number, PX: number, W: number, mud: number, rnd: () => number) {
  const gauss = () => (rnd() + rnd() + rnd() - 1.5) / 1.5
  const BROWN = [[74, 54, 34], [92, 70, 44], [61, 45, 30], [104, 84, 56], [52, 40, 28]]
  const patch = (mx: number, my: number, rx: number, ry: number, k: number) => {
    const a = Math.min(1, mud * k)
    if (a < 0.08) return
    const n = Math.round(260 * a * (rx * ry) / 40)
    for (let i = 0; i < n; i++) {
      const u = gauss(), v = gauss()
      const x = X(mx + u * rx), y = Y(my + v * ry)
      const edge = Math.min(1, Math.hypot(u, v))
      const [r0, g0, b0] = BROWN[Math.floor(rnd() * BROWN.length)]
      g.fillStyle = `rgba(${r0},${g0},${b0},${(0.35 + 0.5 * a) * (1 - edge * 0.7)})`
      g.beginPath(); g.ellipse(x, y, (0.25 + rnd() * 0.9) * PX, (0.12 + rnd() * 0.45) * PX, rnd() * Math.PI, 0, Math.PI * 2); g.fill()
    }
    // stud scars: short dark drags, mostly up and down the pitch (the line of play)
    for (let i = 0; i < n * 0.35; i++) {
      const x = X(mx + gauss() * rx * 0.8), y = Y(my + gauss() * ry * 0.8)
      g.strokeStyle = `rgba(38,28,18,${0.25 + 0.35 * a})`; g.lineWidth = (0.08 + rnd() * 0.1) * PX
      const ang = (rnd() - 0.5) * 0.9 + (rnd() < 0.5 ? 0 : Math.PI)
      const len = (0.4 + rnd() * 1.2) * PX
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len * 0.6); g.stroke()
    }
    // standing water where it is worst: a thin grey sheen in ragged puddles
    if (a > 0.45) for (let i = 0; i < 6 * a; i++) {
      const x = X(mx + gauss() * rx * 0.5), y = Y(my + gauss() * ry * 0.5)
      g.fillStyle = `rgba(170,182,186,${0.14 + 0.16 * (a - 0.45)})`
      g.beginPath(); g.ellipse(x, y, (0.6 + rnd() * 1.6) * PX, (0.3 + rnd() * 0.7) * PX, rnd() * Math.PI, 0, Math.PI * 2); g.fill()
    }
  }
  // the scrum and breakdown strip up the middle of the pitch, worst at halfway
  for (let m = 8; m <= 92; m += 6) patch(m + (rnd() - 0.5) * 3, 35 + (rnd() - 0.5) * 10, 3.2 + rnd() * 2.2, 2.6 + rnd() * 2, 0.55 + 0.45 * (1 - Math.abs(m - 50) / 50))
  patch(50, 35, 7, 5, 1.2)
  // the lineout channels, both touchlines
  for (let m = 12; m <= 88; m += 9) { patch(m + (rnd() - 0.5) * 4, 9 + rnd() * 3, 2.6, 2.4, 0.7); patch(m + (rnd() - 0.5) * 4, W - 9 - rnd() * 3, 2.6, 2.4, 0.7) }
  // in front of each set of posts, where the goal-line rucks and the kickers go
  patch(3, 35, 4.5, 6, 1); patch(97, 35, 4.5, 6, 1)
}
