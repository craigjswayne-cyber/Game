/**
 * THE CLUB'S GROUNDS ON HOME (2.0 stage 7, owner 6 Dec 2026: "start stage 7
 * from this", the clubhouse hub idea). The club's own ground, built from the
 * save by fromgame.ts groundFor exactly as the Infrastructure screen builds it,
 * seen from a high seat in one corner, in the light of the hour and the season.
 * The game's decisions sit over it on glass (ui/HomeScene.tsx).
 *
 *   the hour     the phone's clock, or the hour before kick-off on a home
 *                matchday: where the sun is (light.ts sunAt, the ground's own
 *                sunset end), the dusk, the lit windows, the floodlights after dark
 *   the season   the week's own look (season.ts worldDay): summer, autumn, frost, snow
 *   a matchday   the gates are open: the stands filling, the floodlights on, and
 *                people walking in along the ground's own ways in (Ground.approaches)
 *   a quiet week the ground is still: one frame is drawn and nothing moves
 *
 * Only the walkers move, and only on a home matchday with motion on; they are
 * drawn at a walking frame rate and stop when the picture is off screen or the
 * page is hidden. With motion off the picture is still.
 *
 * Loaded on demand (HomeScene imports this with import()), so Three.js stays out
 * of the app's first download, as on the Infrastructure screen.
 */
import * as THREE from 'three'
import { buildGround, FIELD_L, FIELD_W, IN_GOAL, type Ground, type GroundSpec } from './ground'
import { makeLighting, sunAt, type LightLook, type Lighting, type SkyNow, type SunNow } from './light'
import { disposeTree } from './dispose'

export interface HomeLight {
  look: LightLook
  sky: SkyNow
  sun: SunNow
  /** the floodlights are switched on (a matchday): the lamps glow whatever the hour */
  floodsOn: boolean
}

export interface HomeView {
  canvas: HTMLCanvasElement
  resize: (w: number, h: number) => void
  /** build the ground and light it; `crowd` walks people in along the ways in */
  show: (spec: GroundSpec, light: HomeLight, crowd: { walk: boolean; coats: string[] }) => void
  /** the backdrop behind the canvas for the light */
  backdrop: () => string
  /** start or stop the walkers (off screen, page hidden) */
  pause: (p: boolean) => void
  info: () => { calls: number; triangles: number; walkers: number }
  dispose: () => void
}

// THE SEAT: high in one corner, looking across the ground to the clubhouse side.
// The dev build takes ?hyaw, ?helev and ?hzoom for tuning, as the estate does.
const tune = (() => { try { return new URLSearchParams(location.search) } catch { return new URLSearchParams() } })()
const num = (k: string, d: number) => { const v = Number(tune.get(k)); return import.meta.env.DEV && tune.has(k) && Number.isFinite(v) ? v : d }
const YAW = num('hyaw', 0.7), ELEV = num('helev', 0.66), FOV = num('hfov', 34)
/** how much of the ground's width may run off the sides of a tall picture */
const ZOOM = num('hzoom', 1.9)
/** how much of the picture's height the ground fills, and how far above the middle it sits
 *  (the next match and the doors are on glass over the lower part) */
const FILL_H = num('hfill', 1.25), LIFT = num('hlift', 0.08)
const WALK_FPS = 24
const SPEED = 1.25        // metres a second: a stroll to the gate

const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
const smooth = (v: number) => { const x = clamp01(v); return x * x * (3 - 2 * x) }

/**
 * THE LIGHT AT AN HOUR (local clock, hours), for a season (0 midsummer .. 1
 * midwinter) at a ground whose sun sets behind `end`. Sunset is the real sum at
 * 52 degrees north (light.ts sunAt), an hour later on the clock in summer time.
 */
export function lightAt(look: LightLook, winter: number, hour: number, end: 1 | -1, opts: { floods: number; matchday: boolean; rain?: number; snow?: number }): HomeLight {
  const DEG = Math.PI / 180
  const decl = 23.44 * DEG * Math.cos(Math.PI * clamp01(winter))
  const h0 = Math.acos(Math.max(-1, Math.min(1, -Math.tan(52 * DEG) * Math.tan(decl)))) / DEG / 15
  const sunset = 12 + (winter < 0.5 ? 1 : 0) + h0
  // the sun is looked at for the hour of today, not tomorrow's dawn: before 4am is still last night
  const toSet = sunset - (hour < 4 ? hour + 24 : hour)
  const alt = sunAt(winter, toSet).alt / DEG
  const dayLight = smooth((alt + 6) / 12)
  // the floodlights: on all evening on a matchday; on a quiet day the training lights
  // are on after dark until the last session is done
  const dark = dayLight < 0.6
  const lit = opts.matchday || (dark && hour >= 15 && hour < 22.5)
  return {
    look,
    // a quiet evening is a training night: the lights a squad trains under, which even
    // a village club rigs brighter than its matchday poles look from the stand
    sky: { dayLight, rain: opts.rain ?? 0, snow: opts.snow ?? 0, fog: 0, floods: lit ? (opts.matchday ? opts.floods : Math.max(opts.floods, 0.7)) : 0, sunLow: alt > 0 ? clamp01(1 - alt / 18) : 0 },
    sun: { toSet, winter, end },
    floodsOn: opts.matchday,
  }
}

export function createHomeView(opts: { lite?: boolean; motion?: boolean } = {}): HomeView {
  const renderer = new THREE.WebGLRenderer({ antialias: !opts.lite, alpha: true, powerPreference: 'low-power' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, opts.lite ? 1 : 2))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = opts.lite ? THREE.BasicShadowMap : THREE.PCFShadowMap
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  const camera = new THREE.PerspectiveCamera(FOV, 1, 5, 1600)

  let scene = new THREE.Scene()
  let world = new THREE.Group()
  let g: Ground | null = null
  let light: Lighting | null = null
  let size = { w: 1, h: 1 }
  let frameBox = new THREE.Box3()
  // the walkers: one instanced mesh, each person on a path with a place along it
  let walkers: { mesh: THREE.InstancedMesh; path: Float32Array; at: Float32Array; speed: Float32Array } | null = null
  let raf = 0, last = 0, paused = false

  const frame = () => {
    const { w, h } = size
    camera.aspect = w / h
    camera.clearViewOffset()
    const aim = frameBox.getCenter(new THREE.Vector3())
    aim.y = 0
    const pts: THREE.Vector3[] = []
    for (const x of [frameBox.min.x, frameBox.max.x]) for (const z of [frameBox.min.z, frameBox.max.z]) for (const y of [0, frameBox.max.y]) pts.push(new THREE.Vector3(x, y, z))
    const fit = (dist: number) => {
      camera.position.set(aim.x, Math.sin(ELEV) * dist, aim.z - Math.cos(ELEV) * dist)
      camera.lookAt(aim); camera.updateMatrixWorld(); camera.updateProjectionMatrix()
      let x0 = 1, x1 = -1, y0 = 1, y1 = -1
      for (const p of pts) {
        const v = p.clone().applyMatrix4(world.matrixWorld).project(camera)
        x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y)
      }
      return { x0, x1, y0, y1 }
    }
    world.updateMatrixWorld(true)
    // a tall picture would make a wide ground a strip across the middle: its sides
    // are let run off the edges (ZOOM), the height is kept whole
    const wide = w > h ? 1.94 : 1.94 * ZOOM
    let lo = 30, hi = 1400
    for (let i = 0; i < 26; i++) {
      const mid = (lo + hi) / 2, b = fit(mid)
      if (b.x1 - b.x0 > wide || b.y1 - b.y0 > FILL_H) lo = mid; else hi = mid
    }
    const b = fit(hi)
    // centred across; down the picture the ground sits a little low, under the header
    const ox = ((b.x0 + b.x1) / 2) * w / 2, oy = -((b.y0 + b.y1) / 2) * h / 2 + h * LIFT
    camera.setViewOffset(w, h, Math.round(ox), Math.round(oy), w, h)
    camera.updateProjectionMatrix()
    if (scene.fog instanceof THREE.Fog) { scene.fog.near = hi + 60; scene.fog.far = hi + 520 }
  }

  const render = () => { if (g) renderer.render(scene, camera) }

  const m4 = new THREE.Matrix4()
  const stepWalkers = (dt: number) => {
    if (!walkers) return
    const { mesh, path, at, speed } = walkers
    for (let i = 0; i < at.length; i++) {
      const o = i * 5, len = path[o + 4]
      at[i] = (at[i] + speed[i] * dt / len) % 1
      const k = at[i]
      // a person walks the middle of the way and fades in and out at its ends (folded to nothing)
      const s = Math.min(1, k / 0.06, (1 - k) / 0.06)
      m4.makeScale(1, Math.max(0.001, s), 1).setPosition(path[o] + path[o + 2] * k * len, 0.85 * s, path[o + 1] + path[o + 3] * k * len)
      mesh.setMatrixAt(i, m4)
    }
    mesh.instanceMatrix.needsUpdate = true
  }
  const loop = (now: number) => {
    raf = 0
    if (!walkers || paused) return
    if (now - last >= 1000 / WALK_FPS - 2) {
      stepWalkers(Math.min(0.2, last ? (now - last) / 1000 : 0))
      last = now
      render()
    }
    raf = requestAnimationFrame(loop)
  }
  const start = () => { if (!raf && walkers && !paused && opts.motion !== false) { last = 0; raf = requestAnimationFrame(loop) } }
  const stop = () => { if (raf) cancelAnimationFrame(raf); raf = 0 }

  /** people on the ground's own ways in, walking towards the ground */
  const makeWalkers = (ground: Ground, coats: string[], seed: number) => {
    let s = seed >>> 0 || 1
    const rnd = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
    const legs: number[] = [], places: number[] = [], speeds: number[] = []
    for (const a of ground.approaches) {
      const len = Math.hypot(a.x2 - a.x1, a.z2 - a.z1)
      if (len < 4) continue
      // which way is in: towards the end nearer the pitch; a path that runs past the
      // ground (a road, the walk behind a stand) is walked both ways
      const d1 = Math.hypot(a.x1, a.z1), d2 = Math.hypot(a.x2, a.z2)
      const along = Math.abs(d1 - d2) < len * 0.3
      const n = Math.min(40, Math.max(4, Math.round(len / 3.2)))
      for (let i = 0; i < n; i++) {
        const fwd = along ? rnd() < 0.5 : d2 < d1
        const off = (rnd() - 0.5) * a.spread
        // a sideways step off the line, square to it
        const nx = -(a.z2 - a.z1) / len, nz = (a.x2 - a.x1) / len
        const [sx, sz, ex, ez] = fwd ? [a.x1, a.z1, a.x2, a.z2] : [a.x2, a.z2, a.x1, a.z1]
        legs.push(sx + nx * off, sz + nz * off, (ex - sx) / len, (ez - sz) / len, len)
        places.push(rnd())
        speeds.push(SPEED * (0.8 + rnd() * 0.4))
      }
    }
    const n = places.length
    if (!n) return null
    // the same block of a person the crowd is made of (tiers.ts): a coat, no face
    const geo = new THREE.BoxGeometry(0.46, 1.7, 0.4)
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ flatShading: true }), n)
    const c = new THREE.Color()
    for (let i = 0; i < n; i++) mesh.setColorAt(i, c.set(coats[Math.floor(rnd() * coats.length)]))
    mesh.castShadow = false; mesh.receiveShadow = true
    mesh.frustumCulled = false
    return { mesh, path: new Float32Array(legs), at: new Float32Array(places), speed: new Float32Array(speeds) }
  }

  const api: HomeView = {
    canvas: renderer.domElement,
    resize: (w, h) => {
      size = { w: Math.max(1, w), h: Math.max(1, h) }
      renderer.setSize(size.w, size.h, false)
      frame(); render()
    },
    show: (spec, hl, crowd) => {
      stop()
      disposeTree(scene)
      walkers = null
      scene = new THREE.Scene()
      world = new THREE.Group(); world.rotation.y = YAW; scene.add(world)
      g = buildGround(spec)
      world.add(g.root)
      world.updateMatrixWorld(true)
      light = makeLighting(scene, g.lamps, g.windows, world, g.surfaces, { lite: opts.lite })
      light.set(hl.look)
      g.setSnow(hl.look === 'snow'); g.setLook?.(hl.look)
      const reach = g.level === 6 ? 260 : 190
      light.shadowBox.min.set(-reach, -1, -reach); light.shadowBox.max.set(reach, 60, reach)
      light.sun.shadow.mapSize.set(opts.lite ? 1024 : 2048, opts.lite ? 1024 : 2048)
      light.setSun(hl.sun)
      light.setSky(hl.sky)
      // A LITTLE MORE EXPOSURE AFTER DARK: the match is played under the lights at the
      // match's own exposure; a picture you look at between matches is opened up a touch,
      // as a photographer would, so a dark ground still reads as a place
      renderer.toneMappingExposure = 1.05 + 0.4 * (1 - hl.sky.dayLight)
      g.setRain?.(hl.sky.rain)
      // SWITCHED ON for the match: the lamp heads glow even before the light goes
      if (hl.floodsOn) for (const l of g.lamps) (l.material as THREE.MeshBasicMaterial).color.set('#fffbe8')
      // what the seat keeps in the picture: the pitch, the near stands and the clubhouse
      // side with the ways in (the far side, +z)
      const hl2 = FIELD_L / 2 + IN_GOAL + 4, hw = FIELD_W / 2 + 4
      const standOut = [0, 4, 10, 16, 22, 30, 44][g.level]
      frameBox = new THREE.Box3(new THREE.Vector3(-hl2 - standOut * 0.5, 0, -hw - standOut * 0.3), new THREE.Vector3(hl2 + standOut * 0.5, 14, hw + standOut + 26))
      for (const p of g.plots) {
        if (p.id === 'pitch' || !p.built) continue
        frameBox.expandByPoint(new THREE.Vector3(p.x - p.w / 2, 0, p.z - p.d / 2))
        frameBox.expandByPoint(new THREE.Vector3(p.x + p.w / 2, 6, p.z + p.d / 2))
      }
      if (crowd.walk) {
        walkers = makeWalkers(g, crowd.coats, spec.seed ^ 0x51a7)
        if (walkers) { world.add(walkers.mesh); stepWalkers(0) }
      }
      frame()
      render()
      start()
    },
    backdrop: () => light?.backdrop() ?? 'transparent',
    pause: p => { paused = p; if (p) stop(); else start() },
    info: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, walkers: walkers?.at.length ?? 0 }),
    dispose: () => { stop(); disposeTree(scene); renderer.dispose(); renderer.forceContextLoss() },
  }
  return api
}
