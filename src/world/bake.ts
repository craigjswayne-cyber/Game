/**
 * ONE DRAW PER MATERIAL (2.0 stadiums, 5 Dec 2026).
 *
 * A ground is built from hundreds of little boxes (posts, rails, ad boards,
 * dugouts, houses). Drawn one by one that is hundreds of draws a frame, which
 * is what slows a phone. Once the ground is built, every plain static mesh is
 * folded into one mesh per material, in place. Windows fold together too (the
 * light only reaches their shared glass). What the light still reaches in by
 * mesh (lamps for their beams, flags that wave) and the crowds are left alone.
 */
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export function bake(root: THREE.Object3D): void {
  root.updateMatrixWorld(true)
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert()
  const groups = new Map<string, { mat: THREE.Material; shadow: boolean; window: boolean; geos: THREE.BufferGeometry[]; meshes: THREE.Mesh[] }>()
  root.traverse(o => {
    const mesh = o as THREE.Mesh
    if (!mesh.isMesh || (o as THREE.InstancedMesh).isInstancedMesh) return
    if (o.userData.lamp || o.userData.flag || o.userData.keep) return
    const m = mesh.material
    if (Array.isArray(m) || (m as THREE.MeshLambertMaterial).map) return
    const win = !!o.userData.window
    const key = `${m.uuid}|${mesh.castShadow ? 1 : 0}|${win ? 1 : 0}`
    let g = groups.get(key)
    if (!g) { g = { mat: m, shadow: mesh.castShadow, window: win, geos: [], meshes: [] }; groups.set(key, g) }
    let geo = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone()
    for (const name of Object.keys(geo.attributes)) if (name !== 'position' && name !== 'normal' && name !== 'color') geo.deleteAttribute(name)
    if (!(m as THREE.MeshLambertMaterial).vertexColors && geo.attributes.color) geo.deleteAttribute('color')
    if (!geo.attributes.normal) geo.computeVertexNormals()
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
