/**
 * THE FOUR LIGHT LOOKS (2.0 art direction): the same ground, the same models,
 * four moods. Low warm sun with long shadows is the default; floodlights for
 * evening kick-offs; grey and wet; golden for celebrations.
 */
import * as THREE from 'three'

export type LightLook = 'sun' | 'flood' | 'wet' | 'golden'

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
  golden: {
    sky: '#ffd99a', ground: '#5a5a30', skyI: 0.85, sun: '#ffd890', sunI: 2.3, sunDir: [-45, 50, -30],
    fog: '#f2b860', fogNear: 170, fogFar: 450, bg: ['#ffcf6e', '#e08a3c'], lamps: 0.4, windows: 0.5, spots: 0, land: '#a8944c', apron: '#6c8c3a', pitch: '#fff2d6',
  },
}

export function backdropCss(look: LightLook): string {
  const [a, b] = PRESETS[look].bg
  return `linear-gradient(180deg, ${a}, ${b})`
}

export function makeLighting(scene: THREE.Scene, lamps: THREE.Mesh[], windows: THREE.Mesh[], parent: THREE.Object3D = scene,
  surfaces?: { land: THREE.MeshLambertMaterial; apron: THREE.MeshLambertMaterial; pitch: THREE.MeshLambertMaterial }): Lighting {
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
      if (surfaces) { surfaces.land.color.set(p.land); surfaces.apron.color.set(p.apron); surfaces.pitch.color.set(p.pitch) }
    },
  }
  api.set('sun')
  return api
}
