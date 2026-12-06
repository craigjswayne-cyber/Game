/**
 * THE ESTATE IN YOUR CLUB'S STYLE (2.0, owner 6 Dec 2026): how a club's
 * buildings are built. Looks only (game/estatestyle.ts): a style changes the
 * walls, the roofs and the trims, never the size of a building, so every
 * facility keeps the footprint its level gives it and the ground never lies
 * about the estate.
 *
 *   standard   the ground as it has always been drawn: steel sheds, a glazed
 *              performance centre, a cream-boarded clubhouse under slate
 *   brick      red brick on a blue-brick plinth, slate roofs, white painted
 *              frames and bargeboards, a clock on the clubhouse. The old
 *              county ground.
 *   timber     black-stained boarding on a brick plinth, dark tin roofs, oak
 *              frames and doors. A club that grew from a field and a barn.
 *   concrete   pale precast panels, flat roofs behind deep fascias, steel
 *              frames and rails. Built in the seventies, built to last.
 *
 * Everything is the same flat-shaded low-poly kit as props.ts: a few shared
 * shapes, scaled, folded into one draw per colour by bake.ts. Nothing here
 * draws from a random stream.
 */
import * as THREE from 'three'
import type { EstateStyle } from '../game/model'
import { bx, gableRoof, glassPane, pyramid, snowCap, type Parts } from './props'

export type { EstateStyle }

/** one style's palette and roof form */
export interface StyleKit {
  id: EstateStyle
  /** the walls */
  wall: string
  /** the plinth the walls stand on */
  base: string
  /** window frames, bargeboards, copings, cills */
  trim: string
  /** the roof covering (through roofOf, so the season can weather it) */
  roof: string
  /** the eaves board of a pitched roof, the deep fascia of a flat one */
  fascia: string
  /** what is drawn on the face of the wall: battens, string courses, panel joints */
  lines: string
  /** pitched roofs (gables), or flat behind a fascia */
  pitched: boolean
  /** a pitched roof's rise as a share of its half-span */
  pitch: number
  door: string
  /** a light structural frame: posts, rails, canopies */
  frame: string
}

export const KITS: Record<Exclude<EstateStyle, 'standard'>, StyleKit> = {
  brick: {
    id: 'brick', wall: '#9a5844', base: '#5f3a32', trim: '#ece6d9', roof: '#5c646e', fascia: '#ece6d9',
    lines: '#d9d0bf', pitched: true, pitch: 0.6, door: '#28402f', frame: '#2c3136',
  },
  timber: {
    id: 'timber', wall: '#35322e', base: '#6a5448', trim: '#b78d5e', roof: '#596066', fascia: '#35322e',
    lines: '#46423c', pitched: true, pitch: 0.5, door: '#8a6440', frame: '#b78d5e',
  },
  concrete: {
    id: 'concrete', wall: '#c3beb3', base: '#8d887e', trim: '#4c5359', roof: '#696d71', fascia: '#dcd8ce',
    lines: '#a7a297', pitched: false, pitch: 0, door: '#2b3138', frame: '#4c5359',
  },
}

/** the kit for a style; null for standard (each builder keeps its own drawing) */
export const kitOf = (s: EstateStyle | undefined | null): StyleKit | null => (s && s !== 'standard' ? KITS[s] ?? null : null)

const SLAB = new THREE.BoxGeometry(1, 1, 1)
const tagSnow = (o: THREE.Mesh) => { o.userData.snow = true; o.castShadow = false; return o }

/** a slab of a pitched roof: `len` along x, `slope` down the fall, t thick, centred at (x, y, z), turned by rx about x */
function slab(m: THREE.Material, len: number, t: number, slope: number, x: number, y: number, z: number, rx: number, shadow = true): THREE.Mesh {
  const o = new THREE.Mesh(SLAB, m)
  o.scale.set(len, t, slope); o.position.set(x, y, z); o.rotation.x = rx
  o.castShadow = shadow; o.receiveShadow = true
  return o
}

/**
 * A PITCHED ROOF over a span (along z) and a length (along x), its eaves at y:
 * two slabs meeting at a ridge, the gable ends filled in the wall's own
 * material (so a brick gable is brick, not roof), boards along the verges in
 * the trim, a ridge capping, and the snow that lies on it. Built with the
 * ridge along x; the caller turns it.
 */
export function pitchedRoof(P: Parts, k: StyleKit, len: number, span: number, y: number, o: { over?: number; rise?: number; wall?: string } = {}): THREE.Group {
  const g = new THREE.Group()
  const over = o.over ?? 0.45
  const half = span / 2, rise = o.rise ?? half * k.pitch
  const th = Math.atan2(rise, half)
  const a = half + over                     // the slope's run, eaves to ridge
  const L = a / Math.cos(th), t = 0.26
  const roofM = P.roofOf(k.roof), verge = P.mat(k.fascia)
  // the gable ends: a solid prism in the wall's material under the slabs
  g.add(gableRoof(len, span, rise, P.mat(o.wall ?? k.wall), y))
  for (const s of [-1, 1]) {
    const zc = s * a / 2, yc = y + rise - (a / 2) * Math.tan(th) + t / 2 / Math.cos(th)
    g.add(slab(roofM, len + over * 2, t, L, 0, yc, zc, s * th))
    // the verge boards up each gable, and the eaves board along the bottom
    for (const sx of [-1, 1]) g.add(slab(verge, 0.1, 0.34, L, sx * (len / 2 + over + 0.02), yc - 0.04, zc, s * th, false))
    g.add(slab(verge, len + over * 2 + 0.1, 0.3, 0.1, 0, y - over * Math.tan(th) + 0.02, s * (a - 0.02), 0, false))
    // snow on the slope, a hand's depth above the slates
    g.add(tagSnow(slab(P.snow, len + over * 2 - 0.2, 0.14, L - 0.3, 0, yc + 0.18 / Math.cos(th), zc, s * th, false)))
  }
  // the ridge capping, a shade darker than the roof
  g.add(slab(P.roofOf(shade(k.roof, -0.18)), len + over * 2, 0.22, 0.42, 0, y + rise + 0.12, 0, 0))
  return g
}

/** a flat roof behind a deep fascia (concrete), its top at y + 0.8; snow on the membrane */
export function flatRoof(P: Parts, k: StyleKit, w: number, d: number, y: number, deep = 0.85): THREE.Group {
  const g = new THREE.Group()
  g.add(bx(w + 0.7, deep, d + 0.7, P.mat(k.fascia), 0, y - 0.05, 0))
  // the membrane inside the upstand, and a thin coping line
  g.add(bx(w + 0.3, 0.06, d + 0.3, P.roofOf(k.roof), 0, y + deep - 0.03, 0, false))
  g.add(bx(w + 0.74, 0.08, d + 0.74, P.mat(shade(k.fascia, -0.12)), 0, y - 0.13, 0, false))
  g.add(snowCap(P, w + 0.3, d + 0.3, 0, y + deep + 0.12, 0, 0.18))
  return g
}

/**
 * A HALL: a w x d block, h to the eaves, in the style's walls on its plinth,
 * the face of the wall worked in the style's own way along the front (-z) and
 * the end the camera sees (+x), and its roof: pitched with the ridge along x
 * (or along z: the gable end to the front), or flat. Returns the group and the
 * height of the roof's top, for what goes on it.
 */
export function hall(P: Parts, k: StyleKit, w: number, h: number, d: number,
  o: { ridge?: 'x' | 'z'; flat?: boolean; wall?: string; plinth?: number; lines?: boolean } = {}): { group: THREE.Group; top: number } {
  const g = new THREE.Group()
  const pl = o.plinth ?? 0.55
  const wallM = P.mat(o.wall ?? k.wall)
  g.add(bx(w + 0.08, pl, d + 0.08, P.mat(k.base)), bx(w, h - pl, d, wallM, 0, pl, 0))
  if (o.lines !== false) wallFace(P, k, w, h, d, pl)
  function wallFace(P: Parts, k: StyleKit, w: number, h: number, d: number, pl: number) {
    const line = P.mat(k.lines)
    if (k.id === 'timber') {
      // upright battens on the boarding, every 0.8 m, front and the camera's end
      for (let x = -w / 2 + 0.4; x < w / 2 - 0.2; x += 0.8) g.add(bx(0.09, h - pl - 0.1, 0.07, line, x, pl, -d / 2 - 0.035, false))
      for (let z = -d / 2 + 0.4; z < d / 2 - 0.2; z += 0.8) g.add(bx(0.07, h - pl - 0.1, 0.09, line, w / 2 + 0.035, pl, z, false))
      // oak corner boards
      for (const sx of [-1, 1]) g.add(bx(0.22, h - pl, 0.22, P.mat(k.trim), sx * (w / 2 - 0.05), pl, -d / 2 + 0.05, false))
    } else if (k.id === 'brick') {
      // a stone string course under the eaves and a band at the plinth
      g.add(bx(w + 0.12, 0.2, d + 0.12, line, 0, h - 0.62, 0, false))
      g.add(bx(w + 0.12, 0.12, d + 0.12, line, 0, pl, 0, false))
    } else {
      // the precast panels' joints: a course every 1.5 m and an upright every 3 m
      for (let y = pl + 1.5; y < h - 0.6; y += 1.5) g.add(bx(w + 0.04, 0.06, 0.04, line, 0, y, -d / 2 - 0.02, false))
      for (let x = -w / 2 + 3; x < w / 2 - 0.5; x += 3) g.add(bx(0.06, h - pl, 0.04, line, x, pl, -d / 2 - 0.02, false))
    }
  }
  let top = h
  if (k.pitched && !o.flat) {
    const along = o.ridge !== 'z'
    const r = pitchedRoof(P, k, along ? w : d, along ? d : w, h, { wall: o.wall })
    if (!along) r.rotation.y = Math.PI / 2
    g.add(r)
    top = h + (along ? d : w) / 2 * k.pitch
  } else {
    g.add(flatRoof(P, k.pitched ? KITS.concrete : k, w, d, h, k.pitched ? 0.5 : 0.85))
    top = h + 0.85
  }
  return { group: g, top }
}

/**
 * A WINDOW in the style on the -z face: lit glass, its frame, glazing bars
 * every `bay` metres (none: one pane), and the style's cill and head. y is the
 * glass's centre; z the wall's face.
 */
export function framedWindow(P: Parts, k: StyleKit, w: number, h: number, x: number, y: number, z: number, bay = 1.4): THREE.Group {
  const g = new THREE.Group()
  const fr = P.mat(k.trim)
  g.add(glassPane(P, w, h, x, y, z - 0.02))
  const f = k.id === 'concrete' ? 0.09 : 0.13
  g.add(bx(w + f * 2, f, 0.12, fr, x, y + h / 2, z - 0.05, false), bx(w + f * 2, f, 0.12, fr, x, y - h / 2 - f, z - 0.05, false))
  for (const sx of [-1, 1]) g.add(bx(f, h, 0.12, fr, x + sx * (w / 2 + f / 2), y - h / 2, z - 0.05, false))
  const n = Math.max(1, Math.round(w / bay))
  for (let i = 1; i < n; i++) g.add(bx(f * 0.75, h, 0.1, fr, x - w / 2 + (w * i) / n, y - h / 2, z - 0.05, false))
  if (k.id === 'brick') {
    // a stone cill and a head over it
    g.add(bx(w + 0.5, 0.16, 0.3, P.mat(k.lines), x, y - h / 2 - 0.3, z - 0.12, false))
    g.add(bx(w + 0.4, 0.26, 0.1, P.mat(k.lines), x, y + h / 2 + 0.12, z - 0.04, false))
  } else if (k.id === 'timber' && h > 1.4) {
    // a transom bar: the windows of a barn conversion are cut in two
    g.add(bx(w, f * 0.75, 0.1, fr, x, y + h * 0.18, z - 0.05, false))
  }
  return g
}

/** a window on the +z face (the back): framedWindow turned round, at x, y on the wall at z */
export function backWindow(P: Parts, k: StyleKit, w: number, h: number, x: number, y: number, z: number, bay = 1.4): THREE.Group {
  const g = new THREE.Group()
  g.add(framedWindow(P, k, w, h, -x, y, -z, bay))
  g.rotation.y = Math.PI
  return g
}

/** a door on the -z face at x, standing on y; its frame in the trim */
export function styledDoor(P: Parts, k: StyleKit, w: number, h: number, x: number, y: number, z: number): THREE.Group {
  const g = new THREE.Group()
  g.add(bx(w, h, 0.1, P.mat(k.door), x, y, z - 0.05))
  const fr = P.mat(k.trim)
  g.add(bx(w + 0.3, 0.14, 0.14, fr, x, y + h, z - 0.07, false))
  for (const sx of [-1, 1]) g.add(bx(0.14, h, 0.14, fr, x + sx * (w / 2 + 0.07), y, z - 0.07, false))
  return g
}

/** a clock face looking down -z: a white dial in a dark bezel, the hands at ten past ten */
export function clockFace(P: Parts, r: number, x: number, y: number, z: number): THREE.Group {
  const g = new THREE.Group()
  const disc = (rad: number, m: THREE.Material, dz: number) => {
    const o = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, 0.1, 18), m)
    o.rotation.x = Math.PI / 2; o.position.set(x, y, z + dz); return o
  }
  g.add(disc(r * 1.12, P.mat('#2b3138'), 0), disc(r, P.mat('#f4f1ea'), -0.06))
  const hand = (len: number, ang: number, wdt: number) => {
    const o = new THREE.Mesh(SLAB, P.mat('#1d2126'))
    o.scale.set(wdt, len, 0.05); o.rotation.z = -ang
    o.position.set(x + Math.sin(ang) * len / 2, y + Math.cos(ang) * len / 2, z - 0.13)
    return o
  }
  g.add(hand(r * 0.55, -Math.PI / 3, r * 0.1), hand(r * 0.82, Math.PI / 3, r * 0.07))
  return g
}

/** a cupola for a ridge: a louvred white turret with a lead cap, a clock on its front and a vane */
export function cupola(P: Parts, k: StyleKit, s: number, x: number, y: number, z: number): THREE.Group {
  const g = new THREE.Group()
  const white = P.mat(k.trim)
  g.add(bx(s * 1.15, 0.3, s * 1.15, P.roofOf(k.roof), x, y, z))
  g.add(bx(s, s * 1.1, s, white, x, y + 0.3, z))
  for (let i = 0; i < 3; i++) g.add(bx(s * 0.7, 0.07, 0.06, P.mat('#7d8288'), x, y + 0.3 + s * 0.25 + i * s * 0.22, z - s / 2 - 0.03, false))
  g.add(pyramid(s * 1.35, s * 0.9, s * 1.35, P.roofOf('#5a6168'), x, y + 0.3 + s * 1.1, z))
  g.add(bx(0.07, s * 0.9, 0.07, P.mat('#2b3138'), x, y + 0.3 + s * 2, z, false))
  g.add(bx(s * 0.6, 0.06, 0.06, P.mat('#c9a24a'), x, y + 0.3 + s * 2.7, z, false))
  return g
}

/** a gate pier: a square post in the style with its cap (brick and stone, oak, or precast) */
export function pier(P: Parts, k: StyleKit, h: number, x = 0, z = 0): THREE.Group {
  const g = new THREE.Group()
  if (k.id === 'brick') g.add(bx(0.7, h, 0.7, P.mat(k.wall), x, 0, z), bx(0.86, 0.18, 0.86, P.mat(k.lines), x, h, z), pyramid(0.6, 0.3, 0.6, P.mat(k.lines), x, h + 0.18, z))
  else if (k.id === 'timber') g.add(bx(0.32, h, 0.32, P.mat(k.trim), x, 0, z), pyramid(0.36, 0.18, 0.36, P.mat(k.trim), x, h, z))
  else g.add(bx(0.6, h, 0.6, P.mat(k.wall), x, 0, z), bx(0.7, 0.14, 0.7, P.mat(k.fascia), x, h, z))
  return g
}

/** a colour lightened (f > 0) or darkened (f < 0) by a share */
export function shade(hex: string, f: number): string {
  const c = new THREE.Color(hex)
  if (f < 0) c.multiplyScalar(1 + f)
  else c.lerp(new THREE.Color('#ffffff'), f)
  return '#' + c.getHexString()
}

/** the colours a style gives a ground's stands: the back wall and its ribs, the
 *  side walls and stair towers, the roof sheeting (standard: as built) */
export interface StandKit { back: string; rib: string; ribW: number; ribStep: number; side: string; roof: string; tower: string; wall: string; swBack: string; fins?: string }
export const STAND_STANDARD: StandKit = { back: '#cbc4b8', rib: '#b9b2a6', ribW: 0.18, ribStep: 2, side: '#b9b2a6', roof: '#8e9399', tower: '#cbc4b8', wall: '#cfc8bb', swBack: '#bdb6aa' }
export function standKit(s: EstateStyle | undefined | null): StandKit {
  switch (s) {
    case 'brick': return { back: '#9a5844', rib: '#874c3b', ribW: 0.6, ribStep: 4, side: '#8b5040', roof: '#5b636c', tower: '#9a5844', wall: '#cfc6b8', swBack: '#9a5844', fins: '#874c3b' }
    case 'timber': return { back: '#35322e', rib: '#46423c', ribW: 0.12, ribStep: 0.8, side: '#3b3834', roof: '#4c5257', tower: '#35322e', wall: '#cbc3b5', swBack: '#3b3834', fins: '#b78d5e' }
    case 'concrete': return { back: '#c3beb3', rib: '#a7a297', ribW: 0.1, ribStep: 3, side: '#b3aea3', roof: '#7d8185', tower: '#bab5aa', wall: '#d2cdc2', swBack: '#bcb7ac', fins: '#dcd8ce' }
    default: return STAND_STANDARD
  }
}
