/**
 * ONE DRAW PER MATERIAL (2.0 stadiums, 5 Dec 2026).
 *
 * A ground is built from hundreds of little boxes (posts, rails, ad boards,
 * dugouts, houses). Drawn one by one that is hundreds of draws a frame, which
 * is what slows a phone. Once the ground is built, every plain static mesh is
 * folded into one mesh per material, in place. Windows fold together too (the
 * light only reaches their shared glass). What the light still reaches in by
 * mesh (lamps for their beams, flags that wave) and the crowds are left alone.
 *
 * PAINT (5 Dec, the detail round the grounds): a plain colour the light never
 * changes (marked userData.paint, and not a roof or a leaf the season turns)
 * is written into the vertices instead, so every painted thing in the ground,
 * whatever its colour, folds into one mesh and one draw.
 */
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export function bake(root: THREE.Object3D): void {
  root.updateMatrixWorld(true)
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert()
  const groups = new Map<string, { mat: THREE.Material; shadow: boolean; window: boolean; geos: THREE.BufferGeometry[]; meshes: THREE.Mesh[] }>()
  let paintMat: THREE.MeshLambertMaterial | null = null
  root.traverse(o => {
    const mesh = o as THREE.Mesh
    if (!mesh.isMesh || (o as THREE.InstancedMesh).isInstancedMesh) return
    if (o.userData.lamp || o.userData.flag || o.userData.keep) return
    const m = mesh.material
    if (Array.isArray(m) || (m as THREE.MeshLambertMaterial).map) return
    const win = !!o.userData.window
    const lm = m as THREE.MeshLambertMaterial
    const paint = !!lm.userData.paint && !lm.userData.base && !lm.vertexColors && !win
    if (paint) paintMat ??= new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })
    const key = `${paint ? 'paint' : m.uuid}|${mesh.castShadow ? 1 : 0}|${win ? 1 : 0}`
    let g = groups.get(key)
    if (!g) { g = { mat: paint ? paintMat! : m, shadow: mesh.castShadow, window: win, geos: [], meshes: [] }; groups.set(key, g) }
    const geo = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone()
    for (const name of Object.keys(geo.attributes)) if (name !== 'position' && name !== 'normal' && name !== 'color') geo.deleteAttribute(name)
    if (!(m as THREE.MeshLambertMaterial).vertexColors && geo.attributes.color) geo.deleteAttribute('color')
    if (!geo.attributes.normal) geo.computeVertexNormals()
    if (paint) {
      const n = geo.attributes.position.count, c = new Float32Array(n * 3)
      for (let i = 0; i < n; i++) { c[i * 3] = lm.color.r; c[i * 3 + 1] = lm.color.g; c[i * 3 + 2] = lm.color.b }
      geo.setAttribute('color', new THREE.BufferAttribute(c, 3))
    }
    geo.clearGroups()
    geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, mesh.matrixWorld))
    g.geos.push(geo); g.meshes.push(mesh)
  })
  for (const g of groups.values()) {
    if (g.meshes.length < 2) continue
    const merged = mergeGeometries(g.geos, false)
    if (!merged) continue
    for (const m of g.meshes) { m.parent?.remove(m); m.geometry.dispose() }
    const one = new THREE.Mesh(merged, g.mat)
    one.castShadow = g.shadow; one.receiveShadow = true
    if (g.window) one.userData.window = true
    root.add(one)
  }
}
