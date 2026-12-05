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

export interface Lighting {
  sun: THREE.DirectionalLight
  sky: THREE.HemisphereLight
  set: (look: LightLook) => void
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
    sky: '#ffc49a', ground: '#4a4060', skyI: 1.0, sun: '#ffc07a', sunI: 4.2, sunDir: [-55, 34, 150],
    fog: '#f0955a', fogNear: 160, fogFar: 430, bg: ['#f39a55', '#b9553a'], lamps: 0.2, windows: 0.8, spots: 0, land: '#9a6440', apron: '#5a8238', pitch: '#ffffff',
  },
  flood: {
    sky: '#3c4f75', ground: '#0d130e', skyI: 0.28, sun: '#cfe0ff', sunI: 0.35, sunDir: [20, 60, 40],
    fog: '#0e1522', fogNear: 120, fogFar: 380, bg: ['#0b1220', '#1c2840'], lamps: 1, windows: 1.4, spots: 3800, land: '#7d7a55', apron: '#56763a', pitch: '#ffffff',
  },
  wet: {
    sky: '#b9c2c7', ground: '#3d4a37', skyI: 1.0, sun: '#dfe6ea', sunI: 0.9, sunDir: [-20, 70, -30],
    fog: '#9aa5ab', fogNear: 90, fogFar: 330, bg: ['#a9b4ba', '#7f8b91'], lamps: 0.5, windows: 0.6, spots: 0, land: '#666b55', apron: '#4a6236', pitch: '#b7c2b4',
  },
  summer: {
    sky: '#cfe6ff', ground: '#6a7a48', skyI: 1.25, sun: '#fff4dc', sunI: 3.4, sunDir: [-30, 95, 60],
    fog: '#c9dcea', fogNear: 190, fogFar: 520, bg: ['#8cc2ef', '#d8e9f2'], lamps: 0, windows: 0.2, spots: 0, land: '#8faa55', apron: '#6c9a3e', pitch: '#f6ffe8',
    leaves: 'summer',
  },
  autumn: {
    sky: '#ffc49a', ground: '#4a4060', skyI: 1.0, sun: '#ffb86e', sunI: 3.9, sunDir: [-55, 30, 150],
    fog: '#ec8f58', fogNear: 160, fogFar: 430, bg: ['#ef9450', '#a9503a'], lamps: 0.3, windows: 0.9, spots: 0, land: '#8f5c3c', apron: '#5c7c36', pitch: '#fffaf0',
    leaves: 'autumn',
  },
  frost: {
    sky: '#9fb3d6', ground: '#2a2f3d', skyI: 0.75, sun: '#ffcf9e', sunI: 1.4, sunDir: [-60, 14, 140],
    fog: '#59658a', fogNear: 140, fogFar: 400, bg: ['#3d4a74', '#c7867a'], lamps: 1, windows: 1.3, spots: 1500, land: '#9a9aa2', apron: '#7e9278', pitch: '#e4efe6',
    leaves: 'bare',
  },
  snow: {
    sky: '#dfe7f0', ground: '#8f99a6', skyI: 1.25, sun: '#f2f6ff', sunI: 1.1, sunDir: [-30, 70, 40],
    fog: '#d3dbe4', fogNear: 110, fogFar: 340, bg: ['#c9d3de', '#eef2f6'], lamps: 0.8, windows: 1.1, spots: 1400, land: '#f1f4f8', apron: '#e9eef2', pitch: '#d7e6d3',
    leaves: 'snow', snowRoofs: true,
  },
  golden: {
    sky: '#ffd99a', ground: '#5a5a30', skyI: 0.85, sun: '#ffd890', sunI: 2.3, sunDir: [-45, 50, -30],
    fog: '#f2b860', fogNear: 170, fogFar: 450, bg: ['#ffcf6e', '#e08a3c'], lamps: 0.4, windows: 0.5, spots: 0, land: '#a8944c', apron: '#6c8c3a', pitch: '#fff2d6',
  },
}

export function backdropCss(look: LightLook): string {
  const [a, b] = PRESETS[look].bg
  return `linear-gradient(180deg, ${a}, ${b})`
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

export function makeLighting(scene: THREE.Scene, lamps: THREE.Mesh[], windows: THREE.Mesh[], parent: THREE.Object3D = scene,
  surfaces?: Surfaces): Lighting {
  // one beam from each floodlight mast onto the pitch, off in daylight
  const spots: THREE.SpotLight[] = []
  for (const l of lamps) {
    const sp = new THREE.SpotLight('#fff3dc', 0, 260, 0.62, 0.65, 1.6)
    const w = new THREE.Vector3(); l.getWorldPosition(w)
    sp.position.copy(parent.worldToLocal(w.clone()))
    sp.target.position.set(sp.position.x * 0.15, 0, sp.position.z * 0.15)
    parent.add(sp, sp.target)
    spots.push(sp)
  }
  const sky = new THREE.HemisphereLight('#ffffff', '#444444', 1)
  scene.add(sky)
  const sun = new THREE.DirectionalLight('#ffffff', 1)
  sun.castShadow = true
  sun.shadow.mapSize.set(4096, 4096)
  const cam = sun.shadow.camera
  cam.left = -150; cam.right = 150; cam.top = 130; cam.bottom = -130; cam.near = 1; cam.far = 520
  sun.shadow.bias = -0.0006
  sun.shadow.intensity = 0.82
  sun.shadow.normalBias = 0.4
  scene.add(sun, sun.target)
  const api: Lighting = {
    sun, sky, look: 'sun',
    set(look) {
      const p = PRESETS[look]
      api.look = look
      sky.color.set(p.sky); sky.groundColor.set(p.ground); sky.intensity = p.skyI
      sun.color.set(p.sun); sun.intensity = p.sunI
      sun.position.set(...p.sunDir).normalize().multiplyScalar(220)
      scene.fog = new THREE.Fog(p.fog, p.fogNear, p.fogFar)
      for (const l of lamps) (l.material as THREE.MeshBasicMaterial).color.set(p.lamps > 0.5 ? '#fffbe8' : '#d9d4c4')
      for (const w of windows) (w.material as THREE.MeshLambertMaterial).emissiveIntensity = p.windows
      for (const sp of spots) sp.intensity = p.spots
      if (surfaces) {
        surfaces.land.color.set(p.land); surfaces.apron.color.set(p.apron); surfaces.pitch.color.set(p.pitch)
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
