/**
 * THE MATCH IN THE WORLD (2.0 technical test): one renderer, one fixed
 * camera, the club's ground, thirty discs, the ball and the referee.
 *
 * The camera never moves during a match (owner, 17 Nov 2026). It sits high
 * and to one side, looking across the pitch at an angle, so the pitch runs
 * corner to corner up the phone as in the working concept.
 */
import * as THREE from 'three'
import { buildGround, type GroundSpec, FIELD_L, FIELD_W } from './ground'
import { makeLighting, type LightLook } from './light'
import { makeDisc, makeBall, makeRef, DISC_R, setFaceTurn, type Disc } from './discs'
import type { Kit } from './kit'

export interface PitchFrame {
  ball: { x: number; y: number }
  lift: number
  home: { x: number; y: number }[]
  away: { x: number; y: number }[]
  ref: { x: number; y: number }
  /** index into home (0-14) or away (15-29) of whoever has the ball, or -1 */
  carrier: number
  down: number[]
  aloft: number[]
}

export interface WorldView {
  canvas: HTMLCanvasElement
  setFrame: (f: PitchFrame) => void
  setLook: (l: LightLook) => void
  setKits: (home: Kit, away: Kit) => void
  setNumbers: (home: number[], away: number[]) => void
  resize: (w: number, h: number) => void
  /** frame-to-frame times in ms since the last call, for the speed check */
  takeFrameTimes: () => number[]
  dispose: () => void
}

/** field metres (x 0..100 home try line to away, y 0..70) to world */
const W = (x: number, y: number) => new THREE.Vector3(x - FIELD_L / 2, 0, y - FIELD_W / 2)

function cloudTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = 512
  const g = c.getContext('2d')!
  let s = 11
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  for (let i = 0; i < 9; i++) {
    const x = rnd() * 512, y = rnd() * 512, r = 60 + rnd() * 110
    const grd = g.createRadialGradient(x, y, 0, x, y, r)
    grd.addColorStop(0, 'rgba(0,0,0,0.55)'); grd.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = grd; g.fillRect(0, 0, 512, 512)
  }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}

export function createWorldView(ground: GroundSpec, kits: { home: Kit; away: Kit }, opts: { lite?: boolean } = {}): WorldView {
  const renderer = new THREE.WebGLRenderer({ antialias: !opts.lite, alpha: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, opts.lite ? 1.25 : 2))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05

  const scene = new THREE.Scene()
  const world = new THREE.Group()
  // the pitch runs corner to corner: turned under a fixed camera
  const tune = (() => { try { return new URLSearchParams(location.search) } catch { return new URLSearchParams() } })()
  const num = (k: string, d: number) => { const v = Number(tune.get(k)); return Number.isFinite(v) && tune.has(k) ? v : d }
  const YAW = num('yaw', -0.95)
  world.rotation.y = YAW
  scene.add(world)

  const g = buildGround(ground)
  world.add(g.root)
  world.updateMatrixWorld(true)
  const light = makeLighting(scene, g.lamps, g.windows, world)

  // drifting cloud shadows: a dark, soft texture slid slowly over the ground
  const clouds = new THREE.Mesh(new THREE.PlaneGeometry(420, 420),
    new THREE.MeshBasicMaterial({ map: cloudTexture(), transparent: true, opacity: 0.22, depthWrite: false }))
  clouds.rotation.x = -Math.PI / 2; clouds.position.y = 0.05
  ;(clouds.material as THREE.MeshBasicMaterial).map!.repeat.set(2, 2)
  world.add(clouds)

  setFaceTurn(num('face', Math.PI - YAW))
  const home: Disc[] = [], away: Disc[] = []
  for (let i = 0; i < 15; i++) {
    const h = makeDisc(kits.home, i + 1), a = makeDisc(kits.away, i + 1)
    home.push(h); away.push(a); world.add(h.group, a.group)
  }
  const ball = makeBall(); world.add(ball)
  const ref = makeRef(); world.add(ref)

  const camera = new THREE.PerspectiveCamera(num('fov', 26), 1, 10, 1200)
  const aim = new THREE.Vector3(0, 0, num('aimz', 0))

  const resize = (w: number, h: number) => {
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    // frame the whole pitch whatever the shape of the panel: pull back for a narrow one
    const dist = num('dist', 265) / Math.min(1, camera.aspect * 1.7)
    const elev = num('elev', 0.98)   // radians above the horizon: high, but not straight down
    camera.position.set(0, Math.sin(elev) * dist, -Math.cos(elev) * dist + aim.z)
    camera.lookAt(aim)
    camera.updateProjectionMatrix()
    // fog starts past the pitch, so only the far trees soften
    if (scene.fog instanceof THREE.Fog) { scene.fog.near = dist + 40; scene.fog.far = dist + 320 }
    fogBase = dist
  }
  let fogBase = 0

  const place = (d: Disc, p: { x: number; y: number }, down: number, aloft: number) => {
    const v = W(p.x, p.y)
    d.group.position.set(v.x, aloft * 1.6, v.z)
    d.group.scale.setScalar(1 + 0.25 * aloft)
    d.group.rotation.x = 0
    // a tackled man goes down: the disc tips and dims a little
    d.group.rotation.z = down * 0.5
  }

  let frame: PitchFrame | null = null
  const times: number[] = []
  let last = performance.now()
  let raf = 0
  const loop = (now: number) => {
    times.push(now - last); last = now
    if (times.length > 1200) times.splice(0, times.length - 1200)
    const t = now / 1000
    const map = (clouds.material as THREE.MeshBasicMaterial).map!
    map.offset.set(t * 0.004, t * 0.0025)
    for (const f of g.flags) f.rotation.y = Math.sin(t * 2.1) * 0.25
    if (frame) {
      for (let i = 0; i < 15; i++) {
        place(home[i], frame.home[i], frame.down[i] ?? 0, frame.aloft[i] ?? 0)
        place(away[i], frame.away[i], frame.down[15 + i] ?? 0, frame.aloft[15 + i] ?? 0)
      }
      const bv = W(frame.ball.x, frame.ball.y)
      const carried = frame.carrier >= 0 && frame.lift < 0.3
      ball.position.set(bv.x, carried ? 0.75 : 0.35 + frame.lift, bv.z)
      ball.rotation.y = carried ? 0.6 : t * 6
      const rv = W(frame.ref.x, frame.ref.y)
      ref.position.set(rv.x, 0.13, rv.z)
    }
    renderer.render(scene, camera)
    raf = requestAnimationFrame(loop)
  }
  raf = requestAnimationFrame(loop)

  return {
    canvas: renderer.domElement,
    setFrame: f => { frame = f },
    setLook: l => { light.set(l); if (fogBase && scene.fog instanceof THREE.Fog) { scene.fog.near = fogBase + 40; scene.fog.far = fogBase + 320 } },
    setKits: (h, a) => { for (const d of home) d.setKit(h); for (const d of away) d.setKit(a) },
    setNumbers: (h, a) => { home.forEach((d, i) => d.setNumber(h[i] ?? i + 1)); away.forEach((d, i) => d.setNumber(a[i] ?? i + 1)) },
    resize,
    takeFrameTimes: () => times.splice(0, times.length),
    dispose: () => { cancelAnimationFrame(raf); renderer.dispose() },
  }
}

export { DISC_R }
