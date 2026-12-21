/**
 * THE MATCH IN THE WORLD (2.0 technical test): one renderer, one fixed
 * camera, the club's ground, thirty discs, the ball and the referee.
 *
 * The camera never moves during a match (owner, 17 Nov 2026). It sits high
 * and to one side, looking across the pitch at an angle, so the pitch runs
 * corner to corner up the phone as in the working concept.
 */
import * as THREE from 'three'
import { buildGround, type GroundSpec, FIELD_L, FIELD_W, IN_GOAL } from './ground'
import { mudTexture } from './mud'
import { makeCrowdDrain, type CrowdDrain } from './crowd'
import { makeLighting, type LightLook, type SkyNow, type SunNow } from './light'
import { makeDisc, makeBall, makeRef, DISC_R, setFaceTurn, retainDiscs, releaseDiscs, type Disc } from './discs'
import { disposeTree } from './dispose'
import { liteOn, motionOn } from './device'
import { refColour, type Kit } from './kit'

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
  /** A KICK AT GOAL'S TRACE (owner, 6 Dec 2026: a good kick must be seen to go
   *  over the bar and between the posts): where the ball has just been, oldest
   *  first, in field metres with its lift, drawn as a faint line behind it so
   *  its path through the posts reads from the fixed camera. Absent: none. */
  trail?: { x: number; y: number; lift: number }[]
  /** discs not drawn (0-29): a man in the bin or sent off (1.9.21). Absent: all thirty */
  off?: number[]
}

/** A SCRIPTED SCENE (the walk-out and full time): how big each disc is drawn,
 *  0 gone .. 1 full size, for the thirty players (home 0-14, away 15-29) and the
 *  referee (30), and whether the ball shows. The positions still come from setFrame. */
export interface Scripted { scale: ArrayLike<number>; ball?: boolean }

export interface WorldView {
  canvas: HTMLCanvasElement
  setFrame: (f: PitchFrame) => void
  setLook: (l: LightLook) => void
  /** the day as it is now, laid over the look (null: the plain look) */
  setSky: (s: SkyNow | null) => void
  /** THE SUN WHERE IT REALLY IS (light.ts sunAt): hours to sunset now, how far into the
   *  winter and the end it sets behind (+1 the end home attacks first). null: the look's own */
  setSun: (s: SunNow | null) => void
  /** the backdrop to put behind the canvas for the light as it is now */
  backdrop: () => string
  /** the mud the rain has made, 0 none .. 1 a bog */
  setMud: (m: number) => void
  setKits: (home: Kit, away: Kit) => void
  /** stop drawing while the pitch is hidden (stats and commentary showing) */
  setActive: (on: boolean) => void
  /** a windy day: flags and cloud shadows go faster (1 calm) */
  setWind: (k: number) => void
  /** THE CROWD ON ITS FEET (owner, 6 Dec 2026: a close finish "was missing that
   *  tension"): 0 sat, 1 a roar. The stands lift and bob a little and the flags
   *  go faster; with motion off nothing moves. */
  setRoar: (r: number) => void
  /** RAIN LANDING: 0 dry .. 1 a downpour; small rings open and fade where drops hit the grass */
  setRain: (r: number) => void
  setNumbers: (home: number[], away: number[]) => void
  /** THE LIVE SCORE on the ground's screens and scoreboards (owner, 5 Dec: "the scoreboard
   *  on the stadium screen should mirror the score"). Redrawn only when something changes. */
  setScore: (homeShort: string, awayShort: string, homeScore: number, awayScore: number, minute: number) => void
  resize: (w: number, h: number) => void
  /** pixels covered at the top (scoreboard) and bottom (cards, controls, ad), and on a
   *  wide screen at the sides (the right-hand column of stats and controls) */
  setBand: (top: number, bottom: number, left?: number, right?: number) => void
  /** THE TURN OF THE PITCH under the camera, radians (1.12 on a tall phone: corner to
   *  corner up the screen; less on a wide one, so it runs across it). The camera swings
   *  round the ground rather than the ground turning, so the sun, the shadows and the
   *  floodlights fall on the pitch exactly as they did; the numbers turn to stay upright.
   *  Nothing (undefined) is the turn the world was built with. */
  setYaw: (yaw?: number) => void
  /** THE CAMERA'S ANGLE OVER THE PITCH, radians above the horizon (2.0.0, Craig, 21 Dec
   *  2026, tablet landscape: "this angle", an overhead view of the whole pitch). Nothing
   *  (undefined) is the angle the world was built with (0.85, or ?elev=). */
  setTilt: (elev?: number) => void
  /** WHERE THE SUN IS ON THE PICTURE (owner, 6 Dec: lighting "must feel authentic, not
   *  random"): the sun's direction as the camera sees it, 0..1 across and down the canvas
   *  (off the top when it is above the frame), and whether it is in front of the camera at
   *  all (a sun behind the seat lights the far stand and gives no glare); its height in
   *  radians and whether it is up */
  sunOnScreen: () => { x: number; y: number; front: boolean; alt: number }
  /** the exposure the camera is set to now (light.ts exposure), for probes */
  exposure: () => number
  /** the light as it is set now, for probes: what the camera should open to, the sun's and
   *  the sky's strength, how dark the sun's shadow is and how bright the floodlights are */
  lightNow: () => { exposure: number; sun: number; sky: number; shade: number; spots: number }
  /** how the camera is framed now (size, band, distance, swing), for probes */
  framing: () => { w: number; h: number; band: { top: number; bottom: number; left: number; right: number }; dist: number; swing: number }
  /** THE CROWD DRIFTING HOME (owner, 6 Dec): how many of each side's supporters have
   *  left, 0..1 (crowd.ts crowdDrain gives it from the score and the minute). A number
   *  is the home fans alone. Back rows and stand ends first, in groups; costs nothing
   *  per frame, and the instance buffers are written only when it changes. */
  setCrowdDrain: (d: CrowdDrain | number) => void
  /** frame-to-frame times in ms since the last call, for the speed check */
  takeFrameTimes: () => number[]
  dispose: () => void
  /** scripted sizes for the discs (null: every disc full size, as in a clip) */
  setOverride: (o: Scripted | null) => void
  /** THE BENCH: the shirt numbers sat in each side's dugout, in seat order (up to 8 each).
   *  A seat whose number changes pops, so a man going on or coming off is seen. */
  setBench: (home: number[], away: number[]) => void
  /** the frame last drawn (where everyone was when the clip stopped) */
  getFrame: () => PitchFrame | null
  /** where the players come from, in field metres (x 0..100, y 0..70; the tunnel is
   *  behind the far touchline, y > 70): the mouth and the way in, deep end first */
  tunnel: { x: number; y: number; path: { x: number; y: number }[] }
}

/** field metres (x 0..100 home try line to away, y 0..70) to world; `into`
 *  reuses a vector (the render loop calls this thirty times a frame) */
const W = (x: number, y: number, into = new THREE.Vector3()) => into.set(x - FIELD_L / 2, 0, y - FIELD_W / 2)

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

/**
 * `lite` and `motion` default to what the phone and the game's settings say
 * (device.ts). With motion off the picture still shows everything, it just
 * does not move for its own sake: no ripples, drifting cloud or waving flags,
 * discs set straight down rather than eased, a bench seat swapped without a pop.
 */
export function createWorldView(ground: GroundSpec, kits: { home: Kit; away: Kit }, opts: { lite?: boolean; motion?: boolean } = {}): WorldView {
  const lite = opts.lite ?? liteOn()
  const motion = opts.motion ?? motionOn()
  retainDiscs()
  const renderer = new THREE.WebGLRenderer({ antialias: !lite, alpha: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lite ? 1 : 2))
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
  const YAW = num('yaw', 1.12)
  world.rotation.y = YAW
  scene.add(world)

  const g = buildGround(ground)
  let snowLook = false, snowSky = false
  world.add(g.root)
  world.updateMatrixWorld(true)
  // the crowd's own meshes (ground.ts marks them), each with where it sits, for the roar
  const crowds: { o: THREE.Object3D; y: number; ph: number }[] = []
  g.root.traverse(o => { if (o.userData.crowd) crowds.push({ o, y: o.position.y, ph: crowds.length * 1.7 }) })
  // LIGHTER GRAPHICS (Settings, 2.0.0, for cheaper phones): a thinner crowd, three
  // people in five kept evenly through every stand, so the ground still looks full
  // from the camera but draws 40% fewer figures (the drain and the roar read the rest)
  if (lite) for (const { o } of crowds) thinCrowd(o as THREE.InstancedMesh, 3, 5)
  let roar = 0, roarNow = 0
  const light = makeLighting(scene, g.lamps, g.windows, world, g.surfaces, { lite, readable: true })
  // THE RIPPLES (owner, 5 Dec: rain "is just lines ... make this feel more damp"):
  // where the drops land, small rings open on the wet grass and fade, a few
  // dozen at a time, all one instanced mesh, so a downpour costs one draw
  const RIPPLES = lite ? 60 : 140
  const ripple = new THREE.InstancedMesh(new THREE.RingGeometry(0.42, 0.55, 20).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#dfe8ee', transparent: true, opacity: 0.32, depthWrite: false }), RIPPLES)
  ripple.frustumCulled = false
  ripple.visible = false
  const rippleAt = Array.from({ length: RIPPLES }, (_, i) => ({ x: 0, z: 0, born: -9, life: 0.55 + (i % 7) * 0.05 }))
  const rm = new THREE.Matrix4(), rq = new THREE.Quaternion(), rs = new THREE.Vector3(), rp = new THREE.Vector3()
  let rain = 0
  world.add(ripple)
  // (the lighter mode's coarser shadow map is set in makeLighting)

  // drifting cloud shadows: a dark, soft texture slid slowly over the ground
  const clouds = new THREE.Mesh(new THREE.PlaneGeometry(420, 420),
    new THREE.MeshBasicMaterial({ map: cloudTexture(), transparent: true, opacity: 0.22, depthWrite: false }))
  clouds.rotation.x = -Math.PI / 2; clouds.position.y = 0.05
  ;(clouds.material).map!.repeat.set(2, 2)
  world.add(clouds)

  // THE MUD: one see-through layer over the pitch, faded in as the rain works it up
  // the mud spreads from the worst of it (mud.ts: the wear field is the layer's alpha
  // map, shown above a threshold that falls as the match's mud rises), and it shines
  // where the water sits
  // (drawn the first time the match has any mud: a dry afternoon never pays for it)
  const mudNow = { value: 0 }
  const mudMat = new THREE.MeshPhongMaterial({
    specular: '#000000', shininess: 28, transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })
  mudMat.onBeforeCompile = sh => {
    sh.uniforms.uMud = mudNow
    sh.fragmentShader = 'uniform float uMud;\n' + sh.fragmentShader.replace('#include <alphamap_fragment>',
      '#include <alphamap_fragment>\n\t{ float th = 1.0 - uMud * 0.8;\n'
      + '\tdiffuseColor.a = smoothstep( th - 0.1, th + 0.06, diffuseColor.a ) * 0.95 * ( 1.0 - 0.5 * texture2D( alphaMap, vAlphaMapUv ).r ); }')
  }
  mudMat.customProgramCacheKey = () => 'mud-spread'
  const mud = new THREE.Mesh(new THREE.PlaneGeometry(FIELD_L + IN_GOAL * 2, FIELD_W), mudMat)
  mud.rotation.x = -Math.PI / 2; mud.position.y = 0.03; mud.receiveShadow = true; mud.visible = false
  light.groundLit(mudMat)
  world.add(mud)

  setFaceTurn(num('face', Math.PI - YAW))
  const home: Disc[] = [], away: Disc[] = []
  for (let i = 0; i < 15; i++) {
    const h = makeDisc(kits.home, i + 1), a = makeDisc(kits.away, i + 1)
    home.push(h); away.push(a); world.add(h.group, a.group)
  }
  // THE REPLACEMENTS: smaller discs sat on the dugout seats, numbers up to the camera
  const BENCH_S = 0.7
  const bench: { d: Disc; pop: number }[][] = (['home', 'away'] as const).map(side =>
    g.benches[side].map((p, i) => {
      const d = makeDisc(side === 'home' ? kits.home : kits.away, 16 + i)
      d.group.position.copy(p); d.group.scale.setScalar(BENCH_S); world.add(d.group)
      return { d, pop: -1 }
    }))
  let override: Scripted | null = null
  let drainer: ((d: CrowdDrain) => void) | null = null
  const ball = makeBall(); world.add(ball)
  // the trace behind a kick at goal: one thin line, fading towards its tail (vertex colours over the dark)
  const TRAIL_N = 32
  const trailPos = new Float32Array(TRAIL_N * 3), trailCol = new Float32Array(TRAIL_N * 3)
  const trailGeo = new THREE.BufferGeometry()
  trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3))
  trailGeo.setAttribute('color', new THREE.BufferAttribute(trailCol, 3))
  const trail = new THREE.Line(trailGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending }))
  trail.frustumCulled = false; trail.visible = false; trail.renderOrder = 2
  world.add(trail)
  const tv = new THREE.Vector3()
  // the ball's own shadow straight beneath it, so its height always reads:
  // it shrinks and fades as the ball climbs
  const blobTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64
    const x = c.getContext('2d')!, gr = x.createRadialGradient(32, 32, 0, 32, 32, 32)
    gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)')
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64)
    return new THREE.CanvasTexture(c)
  })()
  const ballShadow = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.8), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false }))
  ballShadow.rotation.x = -Math.PI / 2
  world.add(ballShadow)
  let active = true, wind = 1
  let kitNow = kits
  const ref = makeRef(refColour(kits.home, kits.away)); world.add(ref.group)

  const camera = new THREE.PerspectiveCamera(num('fov', 36), 1, 10, 3000)
  const aim = new THREE.Vector3(0, 0, num('aimz', 0))
  /** how far the camera has swung round the ground from where the world was built for (setYaw) */
  let swing = 0
  /** the camera's angle over the pitch when a screen asks for its own (setTilt) */
  let tilt: number | undefined
  const up = new THREE.Vector3(0, 1, 0)

  // THE FRAMING: the whole pitch, try line to try line plus the in-goals, sits
  // in the band left between the scoreboard and the commentary cards, never
  // under them. The distance is found by projecting the pitch's corners, and
  // the picture is slid so the pitch is centred in that band.
  let size = { w: 1, h: 1 }, band = { top: 0, bottom: 0, left: 0, right: 0 }
  const corners = (() => {
    const hl = FIELD_L / 2 + num('ingoal', 8), hw = FIELD_W / 2 + 1   // the whole pitch, in-goals included (owner, 5 Dec)
    return [[-hl, -hw], [hl, -hw], [-hl, hw], [hl, hw]].map(([x, z]) => new THREE.Vector3(x, 0, z))
  })()
  const look = new THREE.Vector3()
  const project = (dist: number) => {
    const elev = tilt ?? num('elev', 0.85)   // high enough that the numbers read face-on (owner, 5 Dec)
    camera.position.set(0, Math.sin(elev) * dist, -Math.cos(elev) * dist + aim.z).applyAxisAngle(up, swing)
    camera.lookAt(look.copy(aim).applyAxisAngle(up, swing)); camera.updateMatrixWorld(); camera.updateProjectionMatrix()
    let x0 = 1, x1 = -1, y0 = 1, y1 = -1
    for (const c of corners) {
      const v = c.clone().applyMatrix4(world.matrixWorld).project(camera)
      x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y)
    }
    return { x0, x1, y0, y1 }
  }
  const frameCamera = () => {
    const { w, h } = size
    camera.clearViewOffset()
    camera.aspect = w / h
    world.updateMatrixWorld(true)
    const usable = Math.max(120, h - band.top - band.bottom)
    const across = Math.max(160, w - band.left - band.right)
    // the pitch may use this share of the band and of the width
    // A LITTLE CLOSER (owner, 6 Dec 09:59: "Zoom in a little bit so you can see the discs
    // clearer"): the pitch is framed 13% bigger than the band, so the camera sits about
    // that much nearer. What goes is the far corners of the in-goals at the ends and the
    // stands; both try lines, both sets of posts and the play stay in the picture.
    const close = tilt != null ? num('lclose', 1.02) : num('close', 1.13)
    const wantH = (usable / h) * 2 * 0.97 * close, wantW = (across / w) * 2 * num('fitw', 0.97) * close
    let lo = 60, hi = 2400
    for (let i = 0; i < 28; i++) {
      const mid = (lo + hi) / 2, b = project(mid)
      if (b.y1 - b.y0 > wantH || b.x1 - b.x0 > wantW) lo = mid; else hi = mid
    }
    const dist = num('dist', hi)
    const b = project(dist)
    // slide the picture: the pitch's centre to the band's centre
    const pitchMid = ((1 - (b.y0 + b.y1) / 2) / 2) * h
    // a little below the middle: the ground behind the far touchline shows above it
    let bandMid = band.top + usable * num('mid', 0.6)
    // a wide screen's band is short: the pitch kept whole inside it, in-goals and all
    if (band.left || band.right) {
      const half = ((b.y1 - b.y0) / 4) * h
      bandMid = Math.max(band.top + half, Math.min(h - band.bottom - half, bandMid))
    }
    const pitchMidX = ((b.x0 + b.x1) / 2 + 1) / 2 * w
    const acrossMid = band.left + across / 2
    camera.setViewOffset(w, h, Math.round(pitchMidX - acrossMid), Math.round(pitchMid - bandMid), w, h)
    camera.updateProjectionMatrix()
    fogBase = dist
    setFog()
    // drawn again even while the ground is resting (stats and commentary up): a
    // turned phone clears the canvas, and the picture behind the column must follow
    redraw = true
  }
  let redraw = false
  // the far land melts into the warm haze; rain and fog bring it in over the stands, never over the pitch
  const setFog = () => {
    if (!fogBase || !(scene.fog instanceof THREE.Fog)) return
    const h = light.haze
    scene.fog.near = fogBase + 10 - h * 70
    scene.fog.far = fogBase + 190 - h * 120
  }
  const resize = (w: number, h: number) => {
    renderer.setSize(w, h, false)
    size = { w, h }
    frameCamera()
  }
  let fogBase = 0

  const pv = new THREE.Vector3()
  const pp = { x: 0, y: 0 }
  const place = (d: Disc, p: { x: number; y: number }, down: number, aloft: number) => {
    const v = W(p.x, p.y, pv)
    d.group.position.set(v.x, aloft * 1.6, v.z)
    d.group.scale.setScalar(1 + 0.25 * aloft)
    d.group.rotation.x = 0
    // a man on the ground: the disc tips a little, never so far the number stops reading
    d.group.rotation.z = down * 0.18
  }

  let frame: PitchFrame | null = null
  const sx = new Float32Array(30), sy = new Float32Array(30), ox = new Float32Array(30), oy = new Float32Array(30)
  const mx1 = new Float32Array(30), my1 = new Float32Array(30)   // the first stage of the nudge's glide
  // two discs closer than this (field metres) are eased apart: about three-quarters of a disc
  const SPREAD = DISC_R * 2 * 0.8
  const times: number[] = []
  const all = [...home, ...away]
  const bv = new THREE.Vector3(), rv = new THREE.Vector3()
  let last = performance.now()
  let raf = 0
  const sunDir = new THREE.Vector3(), sunFwd = new THREE.Vector3(), sunPt = new THREE.Vector3()
  /** the first exposure is taken at once; after that it eases */
  let exposureSnap = true
  const loop = (now: number) => {
    // only frames that drew the ground count towards the speed check
    if (active) times.push(now - last)
    const frameDt = Math.min(0.1, Math.max(0, (now - last) / 1000))
    last = now
    if (times.length > 1200) times.splice(0, times.length - 1200)
    const t = now / 1000
    const map = (clouds.material).map!
    if (motion) {
      map.offset.set(t * 0.004 * wind, t * 0.0025 * wind)
      // the roar eases in and out; the stands bob, each block a little out of step
      roarNow += (roar - roarNow) * Math.min(1, frameDt * 2.5)
      const fl = wind * (1 + 1.4 * roarNow)
      for (const f of g.flags) f.rotation.y = Math.sin(t * 2.1 * fl) * 0.25 * Math.max(wind, 1 + roarNow)
      if (roarNow > 0.01 || crowds.some(c => c.o.position.y !== c.y)) {
        for (const c of crowds) c.o.position.y = c.y + (roarNow > 0.01 ? roarNow * (0.08 + 0.16 * Math.abs(Math.sin(t * 5.2 + c.ph))) : 0)
      }
    }
    // the LED boards roll on and a screen flashes after a try (only grounds that have them)
    if (active && g.tick) g.tick(t)
    if (ripple.visible && active) {
      const live = Math.round(RIPPLES * rain)
      for (let i = 0; i < RIPPLES; i++) {
        const r = rippleAt[i]
        let age = t - r.born
        if (i < live && age > r.life + 0.15 + (i % 5) * 0.03) {
          // a new drop somewhere on the pitch or just off it
          r.x = (Math.random() - 0.5) * (FIELD_L + 2 * IN_GOAL + 6); r.z = (Math.random() - 0.5) * (FIELD_W + 6); r.born = t; age = 0
        }
        const k = i < live && age <= r.life ? age / r.life : -1
        rs.setScalar(k < 0 ? 0.0001 : 0.25 + 1.1 * k)
        rp.set(r.x, 0.05, r.z)
        rm.compose(rp, rq, rs)
        ripple.setMatrixAt(i, rm)
      }
      ripple.instanceMatrix.needsUpdate = true
    }
    if (frame) {
      // KEEP THE DISCS READABLE IN A PILE: a ruck or a maul puts ten men in
      // two metres, and ten discs on top of each other is a blob. A few
      // passes nudge overlapping discs apart (on screen only, the match is
      // untouched) so each number shows; a lifted jumper is left where he is.
      for (let i = 0; i < 30; i++) {
        const p = i < 15 ? frame.home[i] : frame.away[i - 15]
        sx[i] = p.x; sy[i] = p.y
      }
      // SOFT, NOT SNAPPY (owner, 5 Dec: "the discs seem a bit jumpy"). Measured
      // on the test match: the recorded paths themselves jerk in about 0.3% of
      // moments, but the old nudge (a hard edge at three-quarters of a disc, six
      // passes, a fixed 12% a frame) made it 14 to 21% as men passed each other.
      // Now the push fades in smoothly with distance (no edge to snap across),
      // three gentle passes, and the nudge glides through two cascaded easings
      // timed in seconds, not frames, so its speed never turns a corner: about
      // 1% on the same clips, and the same at 30, 60 or 120 frames a second.
      const S2 = SPREAD * 1.25
      for (let pass = 0; pass < 3; pass++) for (let i = 0; i < 30; i++) for (let j = i + 1; j < 30; j++) {
        if ((frame.aloft[i] ?? 0) > 0.3 || (frame.aloft[j] ?? 0) > 0.3) continue
        const dx = sx[j] - sx[i], dy = sy[j] - sy[i], dd = Math.hypot(dx, dy)
        if (dd >= S2) continue
        // two men on exactly the same spot part along a fixed direction of their own
        const ux = dd > 1e-4 ? dx / dd : Math.cos(i * 2.4), uy = dd > 1e-4 ? dy / dd : Math.sin(i * 2.4)
        const k = 1 - dd / S2, push = SPREAD * 0.22 * k * k
        sx[i] -= ux * push; sy[i] -= uy * push; sx[j] += ux * push; sy[j] += uy * push
      }
      const ease = 1 - Math.exp(-frameDt / 0.22)
      for (let i = 0; i < 30; i++) {
        const p = i < 15 ? frame.home[i] : frame.away[i - 15]
        mx1[i] += (sx[i] - p.x - mx1[i]) * ease; my1[i] += (sy[i] - p.y - my1[i]) * ease
        ox[i] += (mx1[i] - ox[i]) * ease; oy[i] += (my1[i] - oy[i]) * ease
      }
      // one scratch point for every disc, not a new object for each of the 30 a frame (review M-6)
      for (let i = 0; i < 15; i++) {
        pp.x = frame.home[i].x + ox[i]; pp.y = frame.home[i].y + oy[i]
        place(home[i], pp, frame.down[i] ?? 0, frame.aloft[i] ?? 0)
        pp.x = frame.away[i].x + ox[15 + i]; pp.y = frame.away[i].y + oy[15 + i]
        place(away[i], pp, frame.down[15 + i] ?? 0, frame.aloft[15 + i] ?? 0)
      }
      W(frame.ball.x, frame.ball.y, bv)
      const carried = frame.carrier >= 0 && frame.lift < 0.3
      ball.position.set(bv.x, carried ? 1.0 : 0.6 + frame.lift, bv.z)
      ball.rotation.y = carried ? 0.6 : t * 6
      ball.rotation.z = frame.lift > 0.5 ? t * 9 : 0   // end over end in flight
      const air = carried ? 0 : frame.lift
      ballShadow.visible = !carried
      ballShadow.position.set(bv.x, 0.06, bv.z)
      ballShadow.scale.setScalar(1 / (1 + air * 0.08))
      ;(ballShadow.material).opacity = 1 / (1 + air * 0.12)
      const tr = frame.trail
      trail.visible = !!tr && tr.length > 1
      if (tr && tr.length > 1) {
        const n = Math.min(TRAIL_N, tr.length), from = tr.length - n
        for (let k = 0; k < n; k++) {
          const q = tr[from + k]
          W(q.x, q.y, tv)
          trailPos[k * 3] = tv.x; trailPos[k * 3 + 1] = 0.6 + q.lift; trailPos[k * 3 + 2] = tv.z
          // additive: black is nothing, so the tail fades into the picture
          const a = 0.85 * (k / (n - 1)) ** 1.6
          trailCol[k * 3] = a; trailCol[k * 3 + 1] = a; trailCol[k * 3 + 2] = a * 0.94
        }
        trailGeo.setDrawRange(0, n)
        trailGeo.attributes.position.needsUpdate = true; trailGeo.attributes.color.needsUpdate = true
      }
      W(frame.ref.x, frame.ref.y, rv)
      ref.group.position.set(rv.x, 0, rv.z)
      // a scripted scene shrinks the discs going into the tunnel or coming out of it
      for (let i = 0; i < 30; i++) {
        const k = override ? Math.max(0, override.scale[i] ?? 1) : 1
        all[i].group.visible = k > 0.02 && !frame.off?.includes(i)
        if (k !== 1) all[i].group.scale.multiplyScalar(k)
      }
      const rk = override ? Math.max(0, override.scale[30] ?? 1) : 1
      ref.group.visible = rk > 0.02; ref.group.scale.setScalar(rk)
      const showBall = !override || override.ball !== false
      ball.visible = showBall; if (!showBall) ballShadow.visible = false
    }
    // a seat that has just changed hands: the disc pops up out of the seat
    for (const row of bench) for (const b of row) {
      if (b.pop < 0) continue
      const k = motion ? Math.min(1, (now - b.pop) / 420) : 1
      const back = 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2)   // ease out with a little overshoot
      b.d.group.scale.setScalar(BENCH_S * Math.max(0.01, back))
      if (k >= 1) { b.pop = -1; b.d.group.scale.setScalar(BENCH_S) }
    }
    // the camera opens up for the grass as the light falls (light.ts exposure), eased so
    // a change in the sky is a slow adjustment, never a jump between two moments
    const wantExp = 1.05 * light.exposure
    if (Math.abs(renderer.toneMappingExposure - wantExp) > 0.002) {
      renderer.toneMappingExposure += (wantExp - renderer.toneMappingExposure) * (exposureSnap ? 1 : Math.min(1, frameDt * 1.5))
      exposureSnap = false; redraw = true
    }
    if (active || redraw) { renderer.render(scene, camera); redraw = false }
    raf = requestAnimationFrame(loop)
  }
  raf = requestAnimationFrame(loop)

  return {
    canvas: renderer.domElement,
    setFrame: f => { frame = f },
    setActive: on => { active = on },
    setWind: k => { wind = k },
    setRoar: r => { roar = motion ? Math.max(0, Math.min(1, r)) : 0 },
    // with motion off the wet is the sheen on the grass alone (light.ts), no rings
    setRain: r => { rain = Math.max(0, Math.min(1, r)); ripple.visible = motion && rain > 0.05; g.setRain?.(rain) },
    // the snow lying on things (heaps in the corners, drifts on the roofs): shown for the
    // snowy look, or once enough has fallen in the match itself
    setLook: l => { light.set(l); setFog(); snowLook = l === 'snow'; g.setSnow(snowLook || snowSky); g.setLook?.(l) },
    setSky: s => { light.setSky(s); setFog(); snowSky = (s?.snow ?? 0) > 0.45; g.setSnow(snowLook || snowSky) },
    setSun: s => { light.setSun(s); redraw = true },
    backdrop: () => light.backdrop(),
    setMud: m => {
      // the worst of it first, spreading outwards as the rain works the pitch up
      mudNow.value = Math.min(1, Math.max(0, m)); mud.visible = mudNow.value > 0.02
      if (mud.visible && !mudMat.map) {
        const t = mudTexture()
        mudMat.map = t.map; mudMat.alphaMap = t.field; mudMat.specularMap = t.sheen; mudMat.needsUpdate = true
      }
      mudMat.specular.setScalar(0.32 * mudNow.value)
      redraw = true
    },
    setScore: (hs, as, h, a, min) => g.setScore({ home: hs, away: as, h, a, min, hc: kitNow.home.fill, ac: kitNow.away.fill }),
    setKits: (h, a) => {
      kitNow = { home: h, away: a }; for (const d of home) d.setKit(h); for (const d of away) d.setKit(a); ref.setColour(refColour(h, a))
      for (const b of bench[0]) b.d.setKit(h)
      for (const b of bench[1]) b.d.setKit(a)
    },
    setOverride: o => { override = o },
    setCrowdDrain: d => {
      const want = typeof d === 'number' ? { home: d, away: 0 } : d
      // who leaves when is worked out the first time anybody does
      if (!drainer && want.home <= 0 && want.away <= 0) return
      drainer ??= makeCrowdDrain(g.root, ground.seed)
      drainer(want)
      redraw = true
    },
    setBench: (h, a) => {
      [h, a].forEach((nums, side) => bench[side].forEach((b, i) => {
        const n = nums[i]
        b.d.group.visible = n != null
        if (n != null && n !== b.d.num) { b.d.setNumber(n); b.pop = performance.now() }
      }))
    },
    getFrame: () => frame,
    tunnel: { x: g.tunnel.x + FIELD_L / 2, y: g.tunnel.z + FIELD_W / 2, path: g.tunnel.path.map(p => ({ x: p.x + FIELD_L / 2, y: p.z + FIELD_W / 2 })) },
    setNumbers: (h, a) => { home.forEach((d, i) => d.setNumber(h[i] ?? i + 1)); away.forEach((d, i) => d.setNumber(a[i] ?? i + 1)) },
    resize,
    setBand: (top, bottom, left = 0, right = 0) => { band = { top, bottom, left, right }; frameCamera() },
    setTilt: elev => { if (elev === tilt) return; tilt = elev; frameCamera() },
    setYaw: yaw => {
      const want = yaw == null ? 0 : YAW - yaw
      if (Math.abs(want - swing) < 1e-4) return
      swing = want
      // every number on the field and the bench, and the referee's, upright again
      const turn = num('face', Math.PI - YAW) + swing
      setFaceTurn(turn)
      for (const d of [...all, ...bench.flat().map(b => b.d)]) d.turnFace(turn)
      ref.turnFace(turn)
      frameCamera()
    },
    sunOnScreen: () => {
      const d = sunDir.copy(light.sun.position).sub(light.sun.target.position).normalize()
      const fwd = camera.getWorldDirection(sunFwd)
      const alt = Math.asin(Math.max(-1, Math.min(1, d.y)))
      const y = (1 - sunPt.copy(camera.position).addScaledVector(d, 600).project(camera).y) / 2
      // across the picture by its bearing from the camera's own line (the angle between
      // the two on the ground): a sun high or off to one side is far outside the frame,
      // where its own projection swings wildly for a small move
      const bx = d.x, bz = d.z, fl = Math.hypot(fwd.x, fwd.z) || 1
      const fx = fwd.x / fl, fz = fwd.z / fl
      // the camera's right on the ground is its line turned a quarter (x, z) -> (-z, x)
      const ang = Math.atan2(bx * -fz + bz * fx, bx * fx + bz * fz)
      return { x: 0.5 + ang / 1.3, y, front: Math.abs(ang) < 1.75, alt }
    },
    exposure: () => renderer.toneMappingExposure,
    lightNow: () => {
      let spots = 0
      scene.traverse(o => { if (o instanceof THREE.SpotLight && o.visible) spots = Math.max(spots, o.intensity) })
      return { exposure: light.exposure, sun: light.sun.intensity, sky: light.sky.intensity, shade: light.sun.castShadow ? light.sun.shadow.intensity : 0, spots }
    },
    framing: () => ({ w: size.w, h: size.h, band: { ...band }, dist: Math.round(fogBase * 10) / 10, swing: Math.round(swing * 1000) / 1000 }),
    takeFrameTimes: () => times.splice(0, times.length),
    // EVERYTHING GOES (review I-6): the ground, the discs, the canvases drawn
    // for the pitch, the boards, the clouds and the mud, every shadow map,
    // and the GL context itself, so a view per match never piles up contexts
    // (mobile Safari drops them at about sixteen). The shirt numbers are
    // freed when the last view closes.
    dispose: () => {
      cancelAnimationFrame(raf)
      disposeTree(scene)
      blobTex.dispose()
      scene.clear()
      renderer.dispose()
      renderer.forceContextLoss()
      releaseDiscs()
    },
  }
}

export { DISC_R }

/** keep `keep` of every `of` instances of a crowd mesh, evenly, with their colours
 *  and home or away flags (Lighter graphics) */
function thinCrowd(im: THREE.InstancedMesh, keep: number, of: number) {
  if (!im.isInstancedMesh || im.count < of) return
  const m = new THREE.Matrix4(), c = new THREE.Color()
  const away = im.userData.away as Uint8Array | null | undefined
  let k = 0
  for (let i = 0; i < im.count; i++) {
    if (i % of >= keep) continue
    if (k !== i) {
      im.getMatrixAt(i, m); im.setMatrixAt(k, m)
      if (im.instanceColor) { im.getColorAt(i, c); im.setColorAt(k, c) }
      if (away) away[k] = away[i]
    }
    k++
  }
  im.count = k
  im.instanceMatrix.needsUpdate = true
  if (im.instanceColor) im.instanceColor.needsUpdate = true
  if (away) im.userData.away = away.subarray(0, k)
}
