/**
 * THE PLAYER DISC (2.0 core motif): a solid kit-colour disc, a thin
 * contrasting ring, a bold shirt number, a soft shadow. The ball carrier
 * carries the ball on his disc. Thirty of them, plus the ball and referee.
 */
import * as THREE from 'three'
import type { Kit } from './kit'

/** turns each number to read upright under the fixed camera (set by the view) */
export let FACE_TURN = 0
export function setFaceTurn(r: number) { FACE_TURN = r }

export const DISC_R = 2.1          // metres: a puck, not a plate (5 Dec: "the discs look weird")
const DISC_H = 0.36              // lower than a hockey puck: a counter on a board (owner, 5 Dec: "the discs look a bit odd")
const BEVEL = 0.12

const numberCache = new Map<string, THREE.CanvasTexture>()
/** how many world views are open; the cache is freed when the last one closes */
let users = 0
export function retainDiscs(): void { users++ }
export function releaseDiscs(): void {
  users = Math.max(0, users - 1)
  if (users > 0) return
  for (const t of numberCache.values()) t.dispose()
  numberCache.clear()
}
/** the top of the puck, as in the working concept: an outer band in the
 *  ring colour, a pale inner band, the kit colour in the middle with the
 *  number. Drawn as one texture so the bands are crisp at any size. */
function faceTexture(n: number, kit: Kit): THREE.CanvasTexture {
  const key = `${n}|${kit.fill}|${kit.ring}|${kit.ink}`
  const hit = numberCache.get(key)
  if (hit) return hit
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S
  const g = c.getContext('2d')!
  const ring = (r: number, col: string) => { g.beginPath(); g.arc(S / 2, S / 2, r, 0, Math.PI * 2); g.fillStyle = col; g.fill() }
  // THE TOP, after the concept: the kit colour with a crisp white band set in
  // from the edge, the number inside it, and a hairline of the second kit
  // colour round the rim so two red sides still read as different clubs
  // a white band vanishes on a white or pale kit: that side's band is its second colour
  const fc = new THREE.Color(kit.fill)
  const pale = 0.299 * fc.r + 0.587 * fc.g + 0.114 * fc.b > 0.72
  const band = pale ? (kit.ring.toLowerCase() === kit.fill.toLowerCase() ? '#1b1f24' : kit.ring) : '#f6f3ec'
  ring(128, kit.ring)
  ring(123, kit.fill)
  ring(107, band)
  ring(91, kit.fill)
  g.fillStyle = kit.ink
  g.font = `700 ${n > 9 ? 104 : 124}px "Barlow Semi Condensed", "Barlow", system-ui, sans-serif`
  g.textAlign = 'center'; g.textBaseline = 'middle'
  g.fillText(String(n), S / 2, S / 2 + 8)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  numberCache.set(key, t)
  return t
}

export interface Disc {
  group: THREE.Group
  setNumber: (n: number) => void
  setKit: (k: Kit) => void
  /** turn the number to read upright from a camera that has swung round (view.ts setYaw) */
  turnFace: (r: number) => void
  /** THE WAY HE IS RUNNING (Craig, 12 Dec, G6: "discs running sideways"): the nose on the
   *  rim points along `angle` (radians about the vertical, 0 along the pitch towards the
   *  away try line), shown by `show` 0..1 (gone when he stands still). The number stays
   *  upright to read; the nose says which way the man is facing. */
  setHeading: (angle: number, show: number) => void
  kit: Kit
  num: number
}

const TOP_R = DISC_R * 0.94
const sideGeo = new THREE.CylinderGeometry(DISC_R, DISC_R, DISC_H, 40, 1, true)
// the rounded shoulder from the side up to the face, so the edge catches the light
const bevelGeo = new THREE.CylinderGeometry(TOP_R, DISC_R, BEVEL, 40, 1, true)
const footGeo = new THREE.CircleGeometry(DISC_R, 40)
const faceGeo = new THREE.CircleGeometry(TOP_R, 40)
/** the side of the puck: the kit colour in shade, never black */
const sideOf = (fill: string) => new THREE.Color(fill).lerp(new THREE.Color('#141414'), 0.38)
/** the nose: a short, broad point on the rim, lying on the top of the puck and just past its
 *  edge, so a running disc leads with it. Pointing along +x before it is turned. */
const noseGeo = (() => {
  const sh = new THREE.Shape()
  sh.moveTo(DISC_R * 1.72, 0)
  sh.lineTo(DISC_R * 0.66, DISC_R * 0.62)
  sh.lineTo(DISC_R * 0.66, -DISC_R * 0.62)
  sh.closePath()
  const geo = new THREE.ShapeGeometry(sh)
  geo.rotateX(-Math.PI / 2)
  return geo
})()
/** the colour of the white band on the top (faceTexture): the nose is drawn in it */
const bandOf = (kit: Kit) => {
  const fc = new THREE.Color(kit.fill)
  const pale = 0.299 * fc.r + 0.587 * fc.g + 0.114 * fc.b > 0.72
  return pale ? (kit.ring.toLowerCase() === kit.fill.toLowerCase() ? '#1b1f24' : kit.ring) : '#f6f3ec'
}

let stack = 0
export function makeDisc(kit: Kit, num: number): Disc {
  const group = new THREE.Group()
  const sideM = new THREE.MeshLambertMaterial({ color: sideOf(kit.fill) })
  const bevelM = new THREE.MeshLambertMaterial({ color: new THREE.Color(kit.fill).lerp(new THREE.Color('#ffffff'), 0.08) })
  const faceM = new THREE.MeshLambertMaterial({ map: faceTexture(num, kit), polygonOffset: true, polygonOffsetFactor: -1 })
  // each puck a hair higher than the last: two overlapping in a ruck never fight for the same pixels
  const lift = (stack++ % 30) * 0.012
  const h = DISC_H + lift
  const side = new THREE.Mesh(sideGeo, sideM); side.scale.y = h / DISC_H; side.position.y = h / 2; side.castShadow = true
  const bevel = new THREE.Mesh(bevelGeo, bevelM); bevel.position.y = h + BEVEL / 2; bevel.castShadow = true
  const foot = new THREE.Mesh(footGeo, sideM); foot.rotation.x = -Math.PI / 2; foot.position.y = 0.02
  const face = new THREE.Mesh(faceGeo, faceM); face.rotation.set(-Math.PI / 2, 0, FACE_TURN); face.position.y = h + BEVEL + 0.005
  const noseM = new THREE.MeshLambertMaterial({ color: bandOf(kit), transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })
  const nose = new THREE.Mesh(noseGeo, noseM); nose.position.y = h + BEVEL + 0.012; nose.visible = false
  group.add(foot, side, bevel, face, nose)
  const d: Disc = {
    group, kit, num,
    setNumber(n) { if (n !== d.num) { d.num = n; faceM.map = faceTexture(n, d.kit); faceM.needsUpdate = true } },
    setKit(k) { d.kit = k; sideM.color.copy(sideOf(k.fill)); bevelM.color.set(k.fill).lerp(new THREE.Color('#ffffff'), 0.08); faceM.map = faceTexture(d.num, k); faceM.needsUpdate = true; noseM.color.set(bandOf(k)) },
    turnFace(r) { face.rotation.z = r },
    setHeading(angle, show) {
      nose.visible = show > 0.02
      if (!nose.visible) return
      nose.rotation.y = angle
      noseM.opacity = Math.min(1, show)
    },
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

/** the referee: a puck just smaller than a player's, in a loud colour
 *  picked against both kits (kit.ts refColour), lit from within so it stands
 *  out in any light, with an R where a player has a number */
export interface Ref { group: THREE.Group; setColour: (c: string) => void; turnFace: (r: number) => void }
function refFace(col: string): THREE.CanvasTexture {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S
  const g = c.getContext('2d')!
  const ring = (r: number, f: string) => { g.beginPath(); g.arc(S / 2, S / 2, r, 0, Math.PI * 2); g.fillStyle = f; g.fill() }
  ring(128, '#111417'); ring(116, col)
  g.fillStyle = '#111417'
  g.font = '700 140px "Barlow Semi Condensed", "Barlow", system-ui, sans-serif'
  g.textAlign = 'center'; g.textBaseline = 'middle'
  g.fillText('R', S / 2, S / 2 + 8)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  return t
}
export function makeRef(colour: string): Ref {
  const R = DISC_R * 0.95
  const group = new THREE.Group()
  const sideM = new THREE.MeshLambertMaterial({ color: colour, emissive: colour, emissiveIntensity: 0.6 })
  const faceTex = refFace(colour)
  const faceM = new THREE.MeshLambertMaterial({ map: faceTex, emissive: '#ffffff', emissiveMap: faceTex, emissiveIntensity: 0.45, polygonOffset: true, polygonOffsetFactor: -1 })
  const side = new THREE.Mesh(new THREE.CylinderGeometry(R, R * 1.06, DISC_H, 32, 1, true), sideM)
  side.position.y = DISC_H / 2; side.castShadow = true
  const face = new THREE.Mesh(new THREE.CircleGeometry(R, 32), faceM)
  face.rotation.set(-Math.PI / 2, 0, FACE_TURN); face.position.y = DISC_H + 0.4
  side.scale.y = (DISC_H + 0.39) / DISC_H; side.position.y = (DISC_H + 0.39) / 2
  group.add(side, face)
  return {
    group,
    setColour(c) { sideM.color.set(c); sideM.emissive.set(c); const t = refFace(c); faceM.map = t; faceM.emissiveMap = t; faceM.needsUpdate = true },
    turnFace(r) { face.rotation.z = r },
  }
}
