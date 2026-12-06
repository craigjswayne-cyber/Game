/**
 * THE LIGHT LOOKS (2.0 art direction): the same ground, the same models,
 * different days. Low warm sun with long shadows is the default; floodlights
 * for evening kick-offs; grey and wet; golden for celebrations.
 *
 * AND THE TIME OF YEAR (owner, 5 Dec: "different seasons and different points
 * in the year? Snow? Summer? Winter?"): a bright high summer afternoon, an
 * autumn evening with the trees turning, a winter dusk under the floodlights
 * with frost on the ground and bare trees, and snow. Which one a match gets
 * comes from the engine's own conditions for it (season.ts), never a dice.
 */
import * as THREE from 'three'
import type { Surfaces } from './ground'

export type LightLook = 'sun' | 'summer' | 'autumn' | 'frost' | 'snow' | 'flood' | 'wet' | 'golden'
type Leaves = 'green' | 'summer' | 'autumn' | 'bare' | 'snow'

/**
 * THE DAY AS IT GOES (2.0 timeline, elements.ts): the season's look is how
 * the afternoon starts, and this is laid over it as the match is played. All
 * 0..1. `dayLight` is the engine's own daylight on the pitch (1 full day, 0
 * dark), `floods` how much floodlight the ground has.
 */
export interface SkyNow {
  dayLight: number
  rain: number
  snow: number
  fog: number
  floods: number
  sunLow: number
}

export interface Lighting {
  sun: THREE.DirectionalLight
  sky: THREE.HemisphereLight
  set: (look: LightLook) => void
  /** lay the day as it is now over the season's look; null goes back to the plain look */
  setSky: (s: SkyNow | null) => void
  /** the backdrop behind the ground as it is now, for the page's .sky element */
  backdrop: () => string
  /** how thick the air is now, 0 clear .. 1 thick fog: the view pulls the fog in by it */
  haze: number
  look: LightLook
}

interface Preset {
  sky: string; ground: string; skyI: number
  sun: string; sunI: number; sunDir: [number, number, number]
  fog: string; fogNear: number; fogFar: number
  bg: [string, string]       // top and bottom of the backdrop gradient
  lamps: number              // floodlight glow, 0 off
  spots: number              // floodlight beams on the pitch
  land: string; apron: string; pitch: string   // weather on the ground: tints
  windows: number
  leaves?: Leaves            // the trees and hedges (green if not said)
  snowRoofs?: boolean
}

const PRESETS: Record<LightLook, Preset> = {
  sun: {
    // a spring evening: warm, but golden rather than red (owner, 5 Dec: "spring evening is too red")
    sky: '#ffd4a8', ground: '#4c4a58', skyI: 1.05, sun: '#ffd29a', sunI: 4.0, sunDir: [-55, 34, 150],
    fog: '#e9b27e', fogNear: 160, fogFar: 430, bg: ['#f4bd82', '#b98a5e'], lamps: 0.2, windows: 0.8, spots: 0, land: '#8f7a52', apron: '#5a8238', pitch: '#f4f8ee',
  },
  flood: {
    sky: '#3c4f75', ground: '#0d130e', skyI: 0.28, sun: '#cfe0ff', sunI: 0.35, sunDir: [20, 60, 40],
    fog: '#0e1522', fogNear: 120, fogFar: 380, bg: ['#0b1220', '#1c2840'], lamps: 1, windows: 1.4, spots: 1600, land: '#7d7a55', apron: '#56763a', pitch: '#ffffff',
  },
  wet: {
    sky: '#b9c2c7', ground: '#3d4a37', skyI: 1.0, sun: '#dfe6ea', sunI: 0.9, sunDir: [-20, 70, -30],
    fog: '#9aa5ab', fogNear: 90, fogFar: 330, bg: ['#a9b4ba', '#7f8b91'], lamps: 0.5, windows: 0.6, spots: 0, land: '#666b55', apron: '#4a6236', pitch: '#b7c2b4',
  },
  summer: {
    sky: '#cfe6ff', ground: '#6a7a48', skyI: 1.1, sun: '#fff1d6', sunI: 2.9, sunDir: [-30, 95, 60],
    fog: '#c9dcea', fogNear: 190, fogFar: 520, bg: ['#8cc2ef', '#d8e9f2'], lamps: 0, windows: 0.2, spots: 0, land: '#7f9a4c', apron: '#5f8a38', pitch: '#b6c8a6',   // a watered summer pitch: deep green, not lime
    leaves: 'summer',
  },
  autumn: {
    sky: '#ffc49a', ground: '#4a4060', skyI: 1.0, sun: '#ffb86e', sunI: 3.9, sunDir: [-55, 30, 150],
    fog: '#ec8f58', fogNear: 160, fogFar: 430, bg: ['#ef9450', '#a9503a'], lamps: 0.3, windows: 0.9, spots: 0, land: '#8f5c3c', apron: '#5c7c36', pitch: '#fffaf0',
    leaves: 'autumn',
  },
  frost: {
    sky: '#c4cfe6', ground: '#4a4a56', skyI: 1.0, sun: '#ffd6a8', sunI: 3.2, sunDir: [-60, 30, 140],
    fog: '#9a8fa6', fogNear: 150, fogFar: 420, bg: ['#7d88b0', '#e8a585'], lamps: 1, windows: 1.3, spots: 1500, land: '#a8a4a4', apron: '#7e9278', pitch: '#c4d0bf',
    leaves: 'bare',
  },
  snow: {
    sky: '#dfe7f0', ground: '#8f99a6', skyI: 1.25, sun: '#f2f6ff', sunI: 1.1, sunDir: [-30, 70, 40],
    fog: '#d3dbe4', fogNear: 110, fogFar: 340, bg: ['#c9d3de', '#eef2f6'], lamps: 0.8, windows: 1.1, spots: 1400, land: '#f1f4f8', apron: '#e9eef2', pitch: '#9eab9a',
    leaves: 'snow', snowRoofs: true,
  },
  golden: {
    sky: '#ffd99a', ground: '#5a5a30', skyI: 0.85, sun: '#ffd890', sunI: 2.3, sunDir: [-45, 50, -30],
    fog: '#f2b860', fogNear: 170, fogFar: 450, bg: ['#ffcf6e', '#e08a3c'], lamps: 0.4, windows: 0.5, spots: 0, land: '#a8944c', apron: '#6c8c3a', pitch: '#fff2d6',
  },
}

/** THE LOOK'S OWN COLOURS, for a scene lit by the same day without a ground in it
 *  (office.ts: the office takes its window light and sky from the look outside) */
export function lookColours(look: LightLook): { sky: string; ground: string; skyI: number; sun: string; sunI: number; bg: [string, string]; night: boolean } {
  const p = PRESETS[look]
  return { sky: p.sky, ground: p.ground, skyI: p.skyI, sun: p.sun, sunI: p.sunI, bg: p.bg, night: look === 'flood' }
}

export function backdropCss(look: LightLook): string {
  const [a, b] = PRESETS[look].bg
  return `linear-gradient(180deg, ${a}, ${b})`
}

// ---- THE LIGHT THROUGH THE AFTERNOON ----
// Three skies the season's look is blended towards: the low red sun as it
// sets, the floodlit night after it, and a grey wet sky (darker at night).
// Colours only, so a change is a few lerps and never a material rebuild.
interface Tint { sky: string; ground: string; sun: string; fog: string; bg: [string, string] }
// a golden low sun rather than a purple gloom: warm sky light, a lifted ground
const DUSK: Tint = { sky: '#ffc08a', ground: '#5a4a52', sun: '#ff9a4a', fog: '#c77a6a', bg: ['#6a5a86', '#f59a5a'] }
const NIGHT: Tint = { sky: '#3c4f75', ground: '#0d130e', sun: '#c4d4ff', fog: '#0e1522', bg: ['#060b16', '#18233a'] }
const RAIN: Tint = { sky: '#b4bec4', ground: '#3d4a37', sun: '#dfe6ea', fog: '#909ba1', bg: ['#99a4aa', '#6f7a80'] }
const RAIN_NIGHT: Tint = { sky: '#334055', ground: '#0b0f0c', sun: '#aab8cc', fog: '#1a2129', bg: ['#0f141c', '#232c38'] }
// the ground soaked: darker earth and grass, the pitch duller
const SOAKED = { land: '#5c614d', apron: '#465d33', pitch: '#b9c4b6' }

const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
const smooth = (v: number) => { const x = clamp01(v); return x * x * (3 - 2 * x) }
const tmpA = new THREE.Color(), tmpB = new THREE.Color()
/** a preset colour, blended through the dusk, the night and the rain */
function blend(base: string, dusk: string, night: string, rain: string, rainNight: string, d: number, n: number, r: number, out: THREE.Color) {
  out.set(base).lerp(tmpA.set(dusk), d).lerp(tmpA.set(night), n)
  tmpB.set(rain).lerp(tmpA.set(rainNight), n)
  return out.lerp(tmpB, r)
}

// the trees through the year: each leaf keeps its own shade and moves with the season
const AUTUMN = ['#c4692a', '#d08a2e', '#a8452a', '#b9a03a', '#8c5a2a']
function leafColour(base: string, leaves: Leaves, i: number): string | null {
  if (leaves === 'green') return base
  if (leaves === 'summer') return new THREE.Color(base).lerp(new THREE.Color('#7fa83a'), 0.35).getStyle()
  if (leaves === 'autumn') return AUTUMN[i % AUTUMN.length]
  if (leaves === 'snow') return i % 3 === 0 ? '#c9d2d8' : '#f2f5f8'
  return null    // bare: no leaves at all
}

/** the beams' strength against the old narrow ones (wider, softer fall-off, one per quarter) */
const SPOT_K = 0.27
// even the best rig is a warm white on grass, never blue-white (owner, 5 Dec:
// "the bright pitch is too white, it needs to feel warm like a floodlit pitch")
const spotWarm = new THREE.Color('#ffbf7a'), spotWhite = new THREE.Color('#ffe6bd')

export function makeLighting(scene: THREE.Scene, lamps: THREE.Mesh[], windows: THREE.Mesh[], parent: THREE.Object3D = scene,
  surfaces?: Surfaces, opts: { lite?: boolean } = {}): Lighting {
  // THE FLOODLIGHTS LIGHT THE WHOLE PITCH (owner, 5 Dec: "the whole pitch
  // needs to be lit up"). One wide beam per corner of the ground, however many
  // lamps it has (a stadium's roof strip is dozens of lamps and would be dozens
  // of lights): the lamps in each quarter are averaged into one beam, aimed
  // into that quarter of the pitch, wide and soft enough to overlap the others,
  // so the corners and the in-goals are lit as well as the middle.
  const spots: THREE.SpotLight[] = []
  {
    const quarters = new Map<string, { p: THREE.Vector3; n: number }>()
    for (const l of lamps) {
      const w = parent.worldToLocal(l.getWorldPosition(new THREE.Vector3()))
      const k = `${w.x >= 0 ? 1 : 0}${w.z >= 0 ? 1 : 0}`
      const q = quarters.get(k) ?? { p: new THREE.Vector3(), n: 0 }
      q.p.add(w); q.n++; quarters.set(k, q)
    }
    // every quarter gets a beam: a ground lit only from its far roofs still
    // throws light onto the near half, from the mirror of the lamps it has
    if (quarters.size) for (const k of ['00', '01', '10', '11']) {
      if (quarters.has(k)) continue
      const mx = quarters.get(`${k[0] === '1' ? 0 : 1}${k[1]}`), mz = quarters.get(`${k[0]}${k[1] === '1' ? 0 : 1}`)
      const src = mx ?? mz ?? [...quarters.values()][0]
      const p = src.p.clone().divideScalar(src.n)
      if (mx) p.x = -p.x; else if (mz) p.z = -p.z; else { p.x = -p.x; p.z = -p.z }
      quarters.set(k, { p, n: 1 })
    }
    for (const { p, n } of quarters.values()) {
      p.divideScalar(n)
      const sp = new THREE.SpotLight('#fff3dc', 0, 360, 1.15, 0.9, 1.25)
      // lifted well above the pitch, so each beam falls steeply enough to reach its own corner and in-goal
      sp.position.set(p.x * 1.05, Math.max(p.y + 14, 34), p.z * 1.05)
      sp.target.position.set(Math.sign(p.x) * 24, 0, Math.sign(p.z) * 15)
      parent.add(sp, sp.target)
      spots.push(sp)
    }
  }
  const sky = new THREE.HemisphereLight('#ffffff', '#444444', 1)
  scene.add(sky)
  const sun = new THREE.DirectionalLight('#ffffff', 1)
  sun.castShadow = true
  // 2048 square (16 MB) is sharp enough at the match camera's distance; a
  // weaker phone (device.ts liteOn) gets 1024. 4096 cost 64 MB every frame.
  const SHADOW = opts.lite ? 1024 : 2048
  sun.shadow.mapSize.set(SHADOW, SHADOW)
  const cam = sun.shadow.camera
  cam.left = -150; cam.right = 150; cam.top = 130; cam.bottom = -130; cam.near = 1; cam.far = 520
  sun.shadow.bias = -0.0006
  sun.shadow.intensity = 0.82
  sun.shadow.normalBias = 0.4
  scene.add(sun, sun.target)
  let now: SkyNow | null = null
  const bg = [new THREE.Color(), new THREE.Color()]
  const lampOn = new THREE.Color('#fffbe8'), lampOff = new THREE.Color('#d9d4c4')
  const lowDir = new THREE.Vector3(), dir = new THREE.Vector3()
  const pitchGlow = surfaces?.pitch.emissiveIntensity ?? 0
  // the colours, lights and air for the look as it stands, with the day laid over it
  const apply = () => {
    const p = PRESETS[api.look]
    const s = now
    // how far into dusk, into the night and into the wet the day has gone
    const dl = s ? clamp01(s.dayLight) : 1
    // the night look previewed on its own is full night, not a lit afternoon
    const n = s ? smooth((0.55 - dl) / 0.55) : api.look === 'flood' ? 1 : 0
    const d = s ? Math.max(smooth(1 - Math.abs(dl - 0.5) / 0.4), clamp01(s.sunLow) * 0.6) * (1 - n) * (1 - clamp01(s.rain)) : 0
    const r = s ? clamp01(s.rain) * 0.85 : 0
    const put = (out: THREE.Color, k: keyof Tint, i = 0) => {
      const pick = (t: Tint) => (k === 'bg' ? t.bg[i] : t[k])
      blend(pick(p), pick(DUSK), pick(NIGHT), pick(RAIN), pick(RAIN_NIGHT), d, n, r, out)
    }
    put(sky.color, 'sky'); put(sky.groundColor, 'ground'); put(sun.color, 'sun')
    put(bg[0], 'bg', 0); put(bg[1], 'bg', 1)
    // the sky light fades to a third at night and a little under cloud
    sky.intensity = p.skyI * (1 - 0.68 * n) * (1 - 0.15 * r) * (1 + 0.25 * d)
    // the sun: lower and weaker as it sets, then only the moon; the rain takes most of it
    // a low sun is still a bright sun (owner, 5 Dec: "on low sun it's hard to see
    // the pitch"): golden, raking, and nearly as strong as the afternoon's
    const sunI = s ? Math.max(0.3, p.sunI * (1 - 0.15 * d) * (1 - n) + 0.3 * n) * (1 - 0.7 * r) : p.sunI
    sun.intensity = sunI
    dir.set(...p.sunDir).normalize()
    // low, but high enough that the stands' shadows do not swallow the pitch
    // and swung round to come down the length of the ground from the left end,
    // so it rakes across the grass instead of hiding behind the main stand
    lowDir.set(-150, 62, 60).normalize()
    dir.lerp(lowDir, d).lerp(tmpV.set(20, 60, 40).normalize(), n).normalize()
    sun.position.copy(dir).multiplyScalar(220)
    // THE FLOODLIGHTS come up as the daylight goes, as far as the ground has them
    const lit = s ? clamp01(s.floods) * smooth((0.85 - dl) / 0.6) : 0
    // a club's few poles are dim and warm; an international stadium's rig is
    // brilliant and white (owner, 5 Dec). Brightness goes with the square of
    // the ground's lighting, colour from sodium orange to daylight white.
    const fl = s ? clamp01(s.floods) : 1
    const spotI = (s ? Math.max(p.spots * 0.35 * (1 - dl), 1800 * Math.pow(fl, 1.5) * lit) : p.spots) * SPOT_K
    for (const sp of spots) sp.color.copy(spotWarm).lerp(spotWhite, fl * fl)
    const lampGlow = s ? Math.max(p.lamps * (1 - dl), lit) : p.lamps
    for (const l of lamps) (l.material as THREE.MeshBasicMaterial).color.copy(lampOff).lerp(lampOn, smooth((lampGlow - 0.2) / 0.4))
    for (const w of windows) (w.material as THREE.MeshLambertMaterial).emissiveIntensity = s ? p.windows + (1.4 - p.windows) * n : p.windows
    // a beam at nothing is left out of the scene altogether: even at zero a
    // light sits in every material's light loop, all afternoon on a phone.
    // Three.js rebuilds the shaders once when the beams come on at dusk.
    for (const sp of spots) { sp.intensity = spotI; sp.visible = spotI > 0 }
    // THE AIR: rain and fog pull the haze in; at night it goes dark
    if (!(scene.fog instanceof THREE.Fog)) scene.fog = new THREE.Fog(p.fog, p.fogNear, p.fogFar)
    put(scene.fog.color, 'fog')
    api.haze = s ? Math.max(clamp01(s.fog), r * 0.35, clamp01(s.snow) * 0.4) : 0
    if (s && s.fog > 0) scene.fog.color.lerp(tmpA.set(n > 0.5 ? '#2a3038' : '#c4c9cc'), clamp01(s.fog) * 0.6)
    if (surfaces) {
      // the ground itself only changes with the wet (the dusk and the night are in the lights);
      // snow lies on it rather than soaking it
      const wet = s && s.snow > 0 ? 0 : r
      const soak = (out: THREE.Color, k: 'land' | 'apron' | 'pitch') => blend(p[k], p[k], p[k], SOAKED[k], SOAKED[k], 0, 0, wet, out)
      soak(surfaces.land.color, 'land'); soak(surfaces.apron.color, 'apron'); soak(surfaces.pitch.color, 'pitch')
      // under lights at night the grass is a deep green, not a lit-up lime (owner, 5 Dec)
      // UNDER FLOODLIGHTS (owner, 5 Dec: "night pitch is way too bright - needs to
      // be more like floodlit"): the grass gives off almost nothing of its own at
      // night, so it is only as bright as the lamps make it, deep green between
      // the pools of light and no lime glow anywhere
      if (n > 0) surfaces.pitch.color.lerp(tmpA.set('#6f8468'), n * 0.7)
      // and beyond the floodlights the town and fields drop into the dark
      if (n > 0) { surfaces.land.color.lerp(tmpA.set('#2a2c24'), n * 0.65); surfaces.apron.color.lerp(tmpA.set('#3a4a30'), n * 0.4) }
      surfaces.pitch.emissiveIntensity = pitchGlow * (1 - 0.85 * n)
      // WET GRASS SHINES (owner, 5 Dec: rain "needs to feel more damp"): a soaked
      // pitch catches the light, a long soft glint towards the sun by day and a
      // sheen under each floodlight by night; dry grass and snow do not
      const sheen = s ? wet : api.look === 'wet' ? 0.85 : 0   // the rain look previewed on its own is wet
      surfaces.pitch.specular.setScalar(0.34 * sheen * (0.6 + 0.4 * n))
      surfaces.pitch.shininess = 18 + 22 * sheen
    }
  }
  const tmpV = new THREE.Vector3()
  const api: Lighting = {
    sun, sky, look: 'sun', haze: 0,
    setSky(s) {
      now = s ? { ...s } : null
      apply()
    },
    backdrop() {
      return `linear-gradient(180deg, #${bg[0].getHexString()}, #${bg[1].getHexString()})`
    },
    set(look) {
      const p = PRESETS[look]
      api.look = look
      scene.fog = new THREE.Fog(p.fog, p.fogNear, p.fogFar)
      apply()
      if (surfaces) {
        surfaces.foliage.forEach((m, i) => {
          const c = leafColour(m.userData.base as string, p.leaves ?? 'green', i)
          // bare: the crowns go, the hedges stay as dark winter twigs
          m.visible = c !== null || m.userData.hedge === true
          m.color.set(c ?? '#4a3f33')
        })
        for (const m of surfaces.roofs) m.color.set(p.snowRoofs ? '#f4f7fa' : m.userData.base as string)
      }
    },
  }
  api.set('sun')
  return api
}
