/**
 * THE PLAYER DISC (2.0 core motif): a solid kit-colour disc, a thin
 * contrasting ring, a bold shirt number, a soft shadow. The ball carrier
 * carries the ball on his disc. Thirty of them, plus the ball and referee.
 */
import * as THREE from 'three'
import type { Kit } from './kit'

export const DISC_R = 1.7          // metres: big enough to read at phone size
const DISC_H = 0.32

const numberCache = new Map<string, THREE.CanvasTexture>()
function numberTexture(n: number, kit: Kit): THREE.CanvasTexture {
  const key = `${n}|${kit.fill}|${kit.ink}`
  const hit = numberCache.get(key)
  if (hit) return hit
  const S = 128
  const c = document.createElement('canvas'); c.width = c.height = S
  const g = c.getContext('2d')!
  g.fillStyle = kit.fill; g.fillRect(0, 0, S, S)
  g.fillStyle = kit.ink
  g.font = `700 ${n > 9 ? 66 : 78}px "Barlow Semi Condensed", "Barlow", system-ui, sans-serif`
  g.textAlign = 'center'; g.textBaseline = 'middle'
  g.fillText(String(n), S / 2, S / 2 + 5)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  numberCache.set(key, t)
  return t
}

/** turns each number to read upright under the fixed camera (set by the view) */
export let FACE_TURN = 0
export function setFaceTurn(r: number) { FACE_TURN = r }

export interface Disc {
  group: THREE.Group
  setNumber: (n: number) => void
  setKit: (k: Kit) => void
  kit: Kit
  num: number
}

const discGeo = new THREE.CylinderGeometry(DISC_R, DISC_R, DISC_H, 28)
const ringGeo = new THREE.CylinderGeometry(DISC_R + 0.16, DISC_R + 0.16, DISC_H * 0.7, 28)
const faceGeo = new THREE.CircleGeometry(DISC_R * 0.98, 28)

export function makeDisc(kit: Kit, num: number): Disc {
  const group = new THREE.Group()
  const ringM = new THREE.MeshLambertMaterial({ color: kit.ring })
  const fillM = new THREE.MeshLambertMaterial({ color: kit.fill })
  const faceM = new THREE.MeshLambertMaterial({ map: numberTexture(num, kit) })
  const ring = new THREE.Mesh(ringGeo, ringM); ring.position.y = DISC_H * 0.35; ring.castShadow = true
  const body = new THREE.Mesh(discGeo, fillM); body.position.y = DISC_H / 2 + 0.06; body.castShadow = true
  const face = new THREE.Mesh(faceGeo, faceM); face.rotation.set(-Math.PI / 2, 0, FACE_TURN); face.position.y = DISC_H + 0.065
  group.add(ring, body, face)
  const d: Disc = {
    group, kit, num,
    setNumber(n) { if (n !== d.num) { d.num = n; faceM.map = numberTexture(n, d.kit); faceM.needsUpdate = true } },
    setKit(k) { d.kit = k; ringM.color.set(k.ring); fillM.color.set(k.fill); faceM.map = numberTexture(d.num, k); faceM.needsUpdate = true },
  }
  return d
}

/** the ball: a low-poly rugby ball, lifted off the ground in flight */
export function makeBall(): THREE.Mesh {
  const geo = new THREE.SphereGeometry(0.72, 10, 7)   // drawn bigger than life so it reads at phone size
  geo.scale(1.45, 1, 1)
  const ball = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: '#f6f2e8', flatShading: true }))
  ball.castShadow = true
  return ball
}

/** the referee: a small plain pale disc with no number, so he never reads as a player */
export function makeRef(): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.25, 20), new THREE.MeshLambertMaterial({ color: '#e9e4d6' }))
  m.position.y = 0.13; m.castShadow = true
  return m
}
