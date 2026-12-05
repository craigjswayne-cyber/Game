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
  const blotch = (x: number, y: number, rx: number, ry: number, col: string) => {
    g.save(); g.translate(x, y); g.scale(1, ry / rx)
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx)
    gr.addColorStop(0, col); gr.addColorStop(0.55, col.replace(/[\d.]+\)$/, (m) => `${parseFloat(m) * 0.7})`)); gr.addColorStop(1, col.replace(/[\d.]+\)$/, '0)'))
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rx, 0, Math.PI * 2); g.fill(); g.restore()
  }
  // field metres, size, how much play the spot sees
  const spots: [number, number, number, number][] = [
    [50, 35, 10, 1], [22, 35, 6.5, 0.85], [78, 35, 6.5, 0.85], [4, 35, 7, 0.9], [96, 35, 7, 0.9],
    [40, 30, 6, 0.7], [60, 40, 6, 0.7], [32, 24, 4.5, 0.5], [68, 46, 4.5, 0.5], [15, 38, 5, 0.6], [85, 32, 5, 0.6],
  ]
  for (let m = 8; m <= 92; m += 6) { spots.push([m, 6 + rnd() * 5, 2.6 + rnd() * 1.6, 0.6]); spots.push([m, W - 6 - rnd() * 5, 2.6 + rnd() * 1.6, 0.6]) }
  for (const [mx, my, r, k] of spots) {
    // each spot is a few overlapping smears, wider along the pitch than across it
    for (let j = 0; j < 4; j++) {
      const rx = r * (0.6 + rnd() * 0.7) * PX
      blotch(X(mx + (rnd() - 0.5) * r), Y(my + (rnd() - 0.5) * r * 0.8), rx, rx * (0.55 + rnd() * 0.4),
        `rgba(${68 + Math.round(rnd() * 16)},${48 + Math.round(rnd() * 10)},${30 + Math.round(rnd() * 8)},${(0.55 + rnd() * 0.35) * k})`)
    }
  }
  // churn: stud marks and slides across the middle third and down the channels
  for (let i = 0; i < 1400; i++) {
    const mx = 50 + (rnd() - 0.5) * 100 * (0.25 + rnd() * 0.75), my = 35 + (rnd() - 0.5) * W * 0.85
    g.fillStyle = `rgba(62,44,28,${0.18 + rnd() * 0.3})`
    g.save(); g.translate(X(mx), Y(my)); g.rotate((rnd() - 0.5) * 0.8)
    g.fillRect(0, 0, (0.8 + rnd() * 1.6) * PX, (0.16 + rnd() * 0.2) * PX); g.restore()
  }
  // standing water: a dull shine in the low spots
  for (let i = 0; i < 14; i++) blotch(X(10 + rnd() * 80), Y(8 + rnd() * 54), (1.5 + rnd() * 3) * PX, (1 + rnd() * 2) * PX, 'rgba(170,185,190,0.28)')
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}
