/**
 * THE ESTATE VIEW (2.0 stage 5): the club's own ground on the Infrastructure
 * screen, built from the save by fromgame.ts, under one fixed camera like the
 * match's. Owner, 5 Dec 2026: an upgrade should show the moment it is bought.
 *
 * It draws only when something changes (a build, a resize, a reveal), never
 * on a loop: a still picture of a ground costs a phone nothing between frames.
 *
 * THE REVEAL: a rebuild can name the facilities that have just changed. Those
 * are kept apart from the bake (ground.ts) and rise out of the ground in a
 * little over a second, eased, with a thin outline of the plot drawn on the
 * grass first and faded after. The pitch rolls out from the far end like new
 * turf. With motion off it is simply there.
 *
 * Loaded on demand (the Infrastructure screen imports this with import()), so
 * Three.js never reaches the app's first download.
 */
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { SiteId } from './facilities'
import { buildGround, FIELD_L, FIELD_W, IN_GOAL, TIER_WORD, type Ground, type GroundSpec, type Level } from './ground'
import { makeLighting, type LightLook, type Lighting } from './light'

export interface EstateView {
  canvas: HTMLCanvasElement
  resize: (w: number, h: number) => void
  /** build the ground again (fromgame.ts groundFor makes the spec from the save, the
   *  season's look its light); the spec's `reveal` raises those facilities */
  rebuild: (spec: GroundSpec, look: LightLook) => void
  /** the facility under a point on the canvas (CSS pixels), if any */
  pick: (x: number, y: number) => SiteId | null
  /** the backdrop to put behind the canvas for the light */
  backdrop: () => string
  level: () => Level
  levelWord: () => string
  /** the dev build's screenshots: hold a reveal at this share of the way through (null lets it run) */
  hold: (k: number | null) => void
  /** draws and triangles in the last frame (for the budget check) */
  info: () => { calls: number; triangles: number }
  dispose: () => void
}

// THE ESTATE CAMERA: the card is wider than it is tall, so the ground lies across it the
// way a broadcast shows it, the main stand along the back and the training campus coming
// round towards the camera on the right; high enough to see into the campus
const tune = (() => { try { return new URLSearchParams(location.search) } catch { return new URLSearchParams() } })()
const num = (k: string, d: number) => { const v = Number(tune.get(k)); return import.meta.env.DEV && tune.has(k) && Number.isFinite(v) ? v : d }
const YAW = num('gyaw', -0.45), ELEV = num('gelev', 0.78), FOV = num('gfov', 30)
const ease = (t: number) => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3)

export function createEstateView(opts: { lite?: boolean; motion?: boolean } = {}): EstateView {
  const renderer = new THREE.WebGLRenderer({ antialias: !opts.lite, alpha: true, powerPreference: opts.lite ? 'low-power' : 'high-performance' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, opts.lite ? 1 : 2))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  const camera = new THREE.PerspectiveCamera(FOV, 1, 10, 1600)

  let scene = new THREE.Scene()
  let world = new THREE.Group()
  let g: Ground | null = null
  let light: Lighting | null = null
  let size = { w: 1, h: 1 }
  let raf = 0
  let anim: { start: number; items: { obj: THREE.Object3D; pitch: boolean; delay: number }[]; outline: THREE.Mesh | null } | null = null
  let look: LightLook = 'sun'
  // what the camera has to keep in the picture: the pitch, the stands round it and the campus
  let frameBox = new THREE.Box3()

  const disposeScene = () => {
    scene.traverse(o => {
      const m = o as THREE.Mesh
      if (m.geometry) m.geometry.dispose()
      const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : []
      for (const mt of mats) { (mt as THREE.MeshLambertMaterial).map?.dispose(); mt.dispose() }
    })
  }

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
    let lo = 40, hi = 1400
    for (let i = 0; i < 26; i++) {
      const mid = (lo + hi) / 2, b = fit(mid)
      if (b.x1 - b.x0 > 1.94 || b.y1 - b.y0 > 1.82) lo = mid; else hi = mid
    }
    const b = fit(hi)
    // centre what is framed, a touch low so the sky band above the far side breathes
    const ox = ((b.x0 + b.x1) / 2) * w / 2, oy = -((b.y0 + b.y1) / 2) * h / 2 + h * 0.03
    camera.setViewOffset(w, h, Math.round(ox), Math.round(oy), w, h)
    camera.updateProjectionMatrix()
    if (scene.fog instanceof THREE.Fog) { scene.fog.near = hi + 40; scene.fog.far = hi + 420 }
  }

  const render = () => { if (g) renderer.render(scene, camera) }

  let held: number | null = null
  const tick = (now: number) => {
    raf = 0
    if (!anim) return
    const t = held != null ? held * 1500 : now - anim.start
    let busy = false
    for (const it of anim.items) {
      const k = ease((t - it.delay) / 1100)
      if (k < 1) busy = true
      if (it.pitch) {
        // new turf rolled out from the far end
        it.obj.scale.x = Math.max(0.001, k)
        it.obj.position.x = -(FIELD_L / 2 + IN_GOAL) * (1 - k)
      } else {
        it.obj.scale.y = Math.max(0.001, k)
        it.obj.visible = k > 0.001
      }
    }
    if (anim.outline) {
      // the plot drawn on the grass, then let go once the building stands
      const o = t < 300 ? t / 300 : t < 1500 ? 1 : 1 - (t - 1500) / 600
      ;(anim.outline.material as THREE.MeshBasicMaterial).opacity = Math.max(0, o) * 0.9
      if (t < 2100) busy = true
      else { anim.outline.parent?.remove(anim.outline); anim.outline.geometry.dispose(); anim.outline = null }
    }
    render()
    if (busy && held == null) raf = requestAnimationFrame(tick)
    else if (!busy) anim = null
  }

  const api: EstateView = {
    canvas: renderer.domElement,
    resize: (w, h) => {
      size = { w: Math.max(1, w), h: Math.max(1, h) }
      renderer.setSize(size.w, size.h, false)
      frame(); render()
    },
    rebuild: (spec, lookNow) => {
      if (raf) cancelAnimationFrame(raf)
      raf = 0; anim = null
      disposeScene()
      scene = new THREE.Scene()
      world = new THREE.Group(); world.rotation.y = YAW; scene.add(world)
      const motion = opts.motion !== false
      g = buildGround(spec)
      world.add(g.root)
      world.updateMatrixWorld(true)
      light = makeLighting(scene, g.lamps, g.windows, world, g.surfaces)
      look = lookNow
      light.set(look)
      g.setSnow(look === 'snow'); g.setLook?.(look)
      // the shadow reaches the campus too, coarser on a weak phone
      const sh = light.sun.shadow
      sh.mapSize.set(opts.lite ? 1024 : 2048, opts.lite ? 1024 : 2048)
      const reach = g.level === 6 ? 260 : 190
      sh.camera.left = -reach; sh.camera.right = reach; sh.camera.top = reach; sh.camera.bottom = -reach; sh.camera.far = 700
      sh.camera.updateProjectionMatrix()
      if (opts.lite) renderer.shadowMap.type = THREE.BasicShadowMap
      // what to keep in the picture: the pitch with its stands and every plot
      frameBox = new THREE.Box3()
      const hl = FIELD_L / 2 + IN_GOAL + 6, hw = FIELD_W / 2 + 6
      const standOut = [0, 4, 10, 16, 22, 30, 44][g.level]
      frameBox.expandByPoint(new THREE.Vector3(-hl - standOut, 0, -hw - standOut * 0.4))
      frameBox.expandByPoint(new THREE.Vector3(hl, 18, hw + standOut))
      for (const p of g.plots) {
        if (p.id === 'pitch' || !p.built) continue
        frameBox.expandByPoint(new THREE.Vector3(p.x - p.w / 2, 0, p.z - p.d / 2))
        frameBox.expandByPoint(new THREE.Vector3(p.x + p.w / 2, 6, p.z + p.d / 2))
      }
      frame()
      // THE REVEAL
      if (motion && g.reveals.length) {
        const items = g.reveals.map((r, i) => ({ obj: r.obj, pitch: r.id === 'pitch', delay: 260 + i * 160 }))
        for (const it of items) { if (it.pitch) it.obj.scale.x = 0.001; else { it.obj.scale.y = 0.001; it.obj.visible = false } }
        // the outline of each plot marked out on the grass, as the groundstaff would, in a warm white
        const bands: THREE.BufferGeometry[] = []
        for (const r of g.reveals) for (const p of g.plots.filter(q => q.id === r.id && q.id !== 'pitch')) {
          const x0 = p.x - p.w / 2 - 1.5, x1 = p.x + p.w / 2 + 1.5, z0 = p.z - p.d / 2 - 1.5, z1 = p.z + p.d / 2 + 1.5, t = 1.4
          for (const [cx, cz, w, d] of [[(x0 + x1) / 2, z0, x1 - x0 + t, t], [(x0 + x1) / 2, z1, x1 - x0 + t, t], [x0, (z0 + z1) / 2, t, z1 - z0], [x1, (z0 + z1) / 2, t, z1 - z0]])
            bands.push(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(cx, 0.09, cz))
        }
        let outline: THREE.Mesh | null = null
        if (bands.length) {
          outline = new THREE.Mesh(mergeGeometries(bands), new THREE.MeshBasicMaterial({ color: '#fff4dc', transparent: true, opacity: 0, depthWrite: false }))
          world.add(outline)
        }
        anim = { start: performance.now(), items, outline }
        render()
        raf = requestAnimationFrame(tick)
      } else render()
    },
    pick: (x, y) => {
      if (!g) return null
      // project each plot's corners and take the smallest plot the point falls in
      let best: { id: SiteId; area: number } | null = null
      const v = new THREE.Vector3()
      for (const p of g.plots) {
        const quad = [[p.x - p.w / 2, p.z - p.d / 2], [p.x + p.w / 2, p.z - p.d / 2], [p.x + p.w / 2, p.z + p.d / 2], [p.x - p.w / 2, p.z + p.d / 2]].map(([px, pz]) => {
          v.set(px, 0, pz).applyMatrix4(world.matrixWorld).project(camera)
          return [(v.x + 1) / 2 * size.w, (1 - v.y) / 2 * size.h]
        })
        let inside = false
        for (let i = 0, j = 3; i < 4; j = i++) {
          const [xi, yi] = quad[i], [xj, yj] = quad[j]
          if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside
        }
        if (!inside) continue
        const area = Math.abs((quad[0][0] - quad[2][0]) * (quad[1][1] - quad[3][1]) - (quad[1][0] - quad[3][0]) * (quad[0][1] - quad[2][1])) / 2
        if (!best || area < best.area) best = { id: p.id, area }
      }
      return best?.id ?? null
    },
    backdrop: () => light?.backdrop() ?? 'transparent',
    level: () => g?.level ?? 1,
    levelWord: () => TIER_WORD[g?.level ?? 1],
    hold: k => { held = k; if (anim && !raf) raf = requestAnimationFrame(tick) },
    info: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }),
    dispose: () => { if (raf) cancelAnimationFrame(raf); disposeScene(); renderer.dispose(); renderer.forceContextLoss() },
  }
  return api
}
