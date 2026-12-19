import * as THREE from 'three'

/** every texture slot a material in the world code can carry */
const SLOTS = ['map', 'emissiveMap', 'alphaMap', 'bumpMap', 'normalMap', 'specularMap', 'aoMap', 'lightMap', 'envMap'] as const

/**
 * FREE EVERYTHING UNDER A NODE (2.0): geometries, materials, every texture
 * they hold and the shadow maps of any light. Three.js keeps all of these on
 * the GPU until they are disposed by hand; a view that is closed and opened
 * again without this leaks them each time. A texture shared with a cache
 * (discs.ts) may be disposed here safely: Three.js uploads it again if it is
 * used again.
 */
export function disposeTree(root: THREE.Object3D): void {
  const done = new Set<unknown>()
  const once = (x: { dispose: () => void } | null | undefined) => {
    if (!x || done.has(x)) return
    done.add(x); x.dispose()
  }
  root.traverse(o => {
    const m = o as THREE.Mesh
    if (m.geometry) once(m.geometry)
    const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : []
    for (const mt of mats) {
      const rec = mt as unknown as Record<string, THREE.Texture | null | undefined>
      for (const s of SLOTS) if (rec[s] instanceof THREE.Texture) once(rec[s])
      once(mt)
    }
    // a light's shadow render target (2048 square for the sun) is its own GPU memory
    if ((o as THREE.Light).isLight) (o as THREE.Light).dispose?.()
  })
}
