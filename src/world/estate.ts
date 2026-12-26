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
import type { Plot, SiteId } from './facilities'
import { buildGround, FIELD_L, FIELD_W, IN_GOAL, TIER_WORD, type Ground, type GroundSpec, type Level } from './ground'
import { makeLighting, type LightLook, type Lighting } from './light'
import { disposeTree } from './dispose'

export interface EstateView {
  canvas: HTMLCanvasElement
  resize: (w: number, h: number) => void
  /** build the ground again (fromgame.ts groundFor makes the spec from the save, the
   *  season's look its light); the spec's `reveal` raises those facilities */
  rebuild: (spec: GroundSpec, look: LightLook) => void
  /** the facility under a point on the canvas (CSS pixels), if any */
  pick: (x: number, y: number) => SiteId | null
  /** where a facility's plot falls on the canvas (CSS pixels): its outline as seen, for the
   *  selection ring and the dimming round it; null when it has no plot in this ground */
  hull: (id: SiteId) => [number, number][] | null
  /** the middle of a facility's plot on the canvas (CSS pixels), for a quiet label or a probe's tap */
  centre: (id: SiteId) => [number, number] | null
  /** a facility's plot as it lies on the ground (no height), CSS pixels: the outline drawn
   *  round it on the picture so each facility reads as its own place (Craig 16 Dec 07:11) */
  footprint: (id: SiteId) => [number, number][] | null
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
// THE ESTATE FROM ABOVE (Infrastructure, owner 6 Dec 2026: "built around the stadiums"): a high,
// near top-down look over the whole estate for that screen only, the ground's length turned to
// run up the phone so the training campus sits above the stadium and the picture fills a tall
// card. Tilted a little off the vertical so a building still shows a wall and reads as its form.
// Square to the plan (estateplan.ts), so its rows and paths run straight across the picture.
const OVER_YAW = num('oyaw', Math.PI / 2), OVER_ELEV = num('oelev', 1.1), OVER_FOV = num('ofov', 24)
const ease = (t: number) => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3)
// how tall a built plot counts as for a tap (the frame keeps 6 m for them; roofs and
// floodlit frames of the bigger buildings reach a little higher)
const PICK_H = 9

/** the convex hull of a handful of screen points (monotone chain), anticlockwise */
function convexHull(pts: [number, number][]): [number, number][] {
  const s = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  if (s.length < 3) return s
  const cross = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const lo: [number, number][] = [], hi: [number, number][] = []
  for (const p of s) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p) }
  for (let i = s.length - 1; i >= 0; i--) { const p = s[i]; while (hi.length >= 2 && cross(hi[hi.length - 2], hi[hi.length - 1], p) <= 0) hi.pop(); hi.push(p) }
  return lo.slice(0, -1).concat(hi.slice(0, -1))
}

export function createEstateView(opts: { lite?: boolean; motion?: boolean; overhead?: boolean } = {}): EstateView {
  const over = !!opts.overhead
  const yaw = over ? OVER_YAW : YAW, elev = over ? OVER_ELEV : ELEV
  const renderer = new THREE.WebGLRenderer({ antialias: !opts.lite, alpha: true, powerPreference: opts.lite ? 'low-power' : 'high-performance' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, opts.lite ? 1 : 2))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  const camera = new THREE.PerspectiveCamera(over ? OVER_FOV : FOV, 1, 10, 2400)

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
  /** the stands round the pitch, as a plot ('stadium'), set on each rebuild */
  let bowl: Plot | null = null

  // the whole scene, lights' shadow maps included (a rebuild after each
  // purchase used to leave the old sun's 2048 square behind, review M-9)
  const disposeScene = () => disposeTree(scene)

  const frame = () => {
    const { w, h } = size
    camera.aspect = w / h
    camera.clearViewOffset()
    const aim = frameBox.getCenter(new THREE.Vector3())
    aim.y = 0
    const pts: THREE.Vector3[] = []
    for (const x of [frameBox.min.x, frameBox.max.x]) for (const z of [frameBox.min.z, frameBox.max.z]) for (const y of [0, frameBox.max.y]) pts.push(new THREE.Vector3(x, y, z))
    const fit = (dist: number) => {
      camera.position.set(aim.x, Math.sin(elev) * dist, aim.z - Math.cos(elev) * dist)
      camera.lookAt(aim); camera.updateMatrixWorld(); camera.updateProjectionMatrix()
      let x0 = 1, x1 = -1, y0 = 1, y1 = -1
      for (const p of pts) {
        const v = p.clone().applyMatrix4(world.matrixWorld).project(camera)
        x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y)
      }
      return { x0, x1, y0, y1 }
    }
    world.updateMatrixWorld(true)
    let lo = 40, hi = 2000
    // from above the whole estate is the picture, edge to edge but for a thin margin
    const fx = over ? 1.9 : 1.94, fy = over ? 1.9 : 1.82
    for (let i = 0; i < 26; i++) {
      const mid = (lo + hi) / 2, b = fit(mid)
      if (b.x1 - b.x0 > fx || b.y1 - b.y0 > fy) lo = mid; else hi = mid
    }
    const b = fit(hi)
    // centre what is framed, a touch low so the sky band above the far side breathes
    const ox = ((b.x0 + b.x1) / 2) * w / 2, oy = -((b.y0 + b.y1) / 2) * h / 2 + (over ? 0 : h * 0.03)
    camera.setViewOffset(w, h, Math.round(ox), Math.round(oy), w, h)
    camera.updateProjectionMatrix()
    if (scene.fog instanceof THREE.Fog) { scene.fog.near = hi + 40; scene.fog.far = hi + 420 }
  }

  const render = () => { if (g) renderer.render(scene, camera) }
  // THE ESTATE DRAWS ONLY ON A CHANGE, so a context the phone took and gave
  // back stayed blank (2.0.2, D-01). three.js restores its own state first.
  renderer.domElement.addEventListener('webglcontextrestored', render)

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

  /** every plot, the bowl last (it is only ever the answer where nothing smaller is) */
  const allPlots = (): Plot[] => (g ? (bowl ? [...g.plots, bowl] : g.plots) : [])
  /** a plot seen as a box on the canvas, CSS pixels */
  const plotHull = (p: Plot, flat = false): [number, number][] => {
    const h = !flat && p.built && p.id !== 'pitch' && p.id !== 'hospitality' && p.id !== 'stadium' ? PICK_H : 0
    const v = new THREE.Vector3(), pts: [number, number][] = []
    for (const py of h ? [0, h] : [0]) {
      for (const [px, pz] of [[p.x - p.w / 2, p.z - p.d / 2], [p.x + p.w / 2, p.z - p.d / 2], [p.x + p.w / 2, p.z + p.d / 2], [p.x - p.w / 2, p.z + p.d / 2]]) {
        v.set(px, py, pz).applyMatrix4(world.matrixWorld).project(camera)
        pts.push([(v.x + 1) / 2 * size.w, (1 - v.y) / 2 * size.h])
      }
    }
    return convexHull(pts)
  }
  const inHull = (hull: [number, number][], x: number, y: number) => {
    let inside = false
    for (let i = 0, j = hull.length - 1; i < hull.length; j = i++) {
      const [xi, yi] = hull[i], [xj, yj] = hull[j]
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside
    }
    return inside
  }
  const hullArea = (hull: [number, number][]) => {
    let area = 0
    for (let i = 0, j = hull.length - 1; i < hull.length; j = i++) area += (hull[j][0] + hull[i][0]) * (hull[j][1] - hull[i][1])
    return Math.abs(area) / 2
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
      world = new THREE.Group(); world.rotation.y = yaw; scene.add(world)
      const motion = opts.motion !== false
      // from above, the estate plan: the ground in the middle, every facility on the ring round it
      g = buildGround(over ? { ...spec, plan: true, lite: !!opts.lite } : spec)
      world.add(g.root)
      world.updateMatrixWorld(true)
      light = makeLighting(scene, g.lamps, g.windows, world, g.surfaces, { lite: opts.lite })
      look = lookNow
      light.set(look)
      g.setSnow(look === 'snow'); g.setLook?.(look)
      // the shadow reaches the campus too, coarser on a weak phone
      const sh = light.sun.shadow
      sh.mapSize.set(opts.lite ? 1024 : 2048, opts.lite ? 1024 : 2048)
      const pl = g.plan
      const reach = pl ? Math.max(-pl.x0, pl.x1, -pl.z0, pl.z1) + 10 : g.level === 6 ? 260 : 190
      // the shadow camera is fitted to this box from the sun's direction (light.ts)
      light.shadowBox.min.set(-reach, -1, -reach); light.shadowBox.max.set(reach, 60, reach)
      light.set(look)
      if (opts.lite) renderer.shadowMap.type = THREE.BasicShadowMap
      // what to keep in the picture: the pitch with its stands and every plot
      frameBox = new THREE.Box3()
      const hl = FIELD_L / 2 + IN_GOAL + 6, hw = FIELD_W / 2 + 6
      const standOut = [0, 4, 10, 16, 22, 30, 44][g.level]
      if (pl) {
        // the estate plan: the whole of it, edge to edge
        frameBox.expandByPoint(new THREE.Vector3(pl.x0, 0, pl.z0))
        frameBox.expandByPoint(new THREE.Vector3(pl.x1, 0, pl.z1))
      } else {
        frameBox.expandByPoint(new THREE.Vector3(-hl - standOut, 0, -hw - standOut * 0.4))
        frameBox.expandByPoint(new THREE.Vector3(over ? hl + standOut : hl, 18, hw + standOut))
      }
      for (const p of pl ? [] : g.plots) {
        // from above every plot is in the picture, an empty one too, so each can be tapped
        if (p.id === 'pitch' || (!p.built && !over)) continue
        frameBox.expandByPoint(new THREE.Vector3(p.x - p.w / 2, 0, p.z - p.d / 2))
        frameBox.expandByPoint(new THREE.Vector3(p.x + p.w / 2, 6, p.z + p.d / 2))
      }
      // THE GROUND ITSELF as a plot, for a tap on the stands and for its ring: the pitch with
      // its stands round it, as far out as this level's stands reach
      bowl = pl
        ? { id: 'stadium', x: (pl.stadium.x0 + pl.stadium.x1) / 2, z: (pl.stadium.z0 + pl.stadium.z1) / 2, w: pl.stadium.x1 - pl.stadium.x0, d: pl.stadium.z1 - pl.stadium.z0, built: false }
        : { id: 'stadium', x: 0, z: standOut * 0.3, w: (hl + standOut) * 2, d: hw * 2 + standOut * 1.4, built: false }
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
      // project each plot as a box, not just its footprint, and take the smallest one the
      // point falls in: a tap on a building's roof or upper floors sits above its footprint
      // on screen and used to miss (review M-11). Buildings on the campus stand up to about
      // the height the frame keeps for them; the pitch and the plots inside the stands are flat.
      // The stands themselves (the bowl) are the biggest, so they win only where nothing else is
      let best: { id: SiteId; area: number } | null = null
      for (const p of allPlots()) {
        const hull = plotHull(p)
        if (!inHull(hull, x, y)) continue
        const area = hullArea(hull)
        if (!best || area < best.area) best = { id: p.id, area }
      }
      return best?.id ?? null
    },
    hull: id => {
      // a facility can have more than one plot (the builders' site beside it): the outline round all of them
      const ps = allPlots().filter(p => p.id === id)
      if (!ps.length) return null
      return ps.length === 1 ? plotHull(ps[0]) : convexHull(ps.flatMap(p => plotHull(p)))
    },
    footprint: id => {
      const ps = allPlots().filter(p => p.id === id)
      if (!ps.length) return null
      return ps.length === 1 ? plotHull(ps[0], true) : convexHull(ps.flatMap(p => plotHull(p, true)))
    },
    centre: id => {
      const h = api.hull(id)
      if (!h?.length) return null
      let x = 0, y = 0
      for (const [px, py] of h) { x += px; y += py }
      return [x / h.length, y / h.length]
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
