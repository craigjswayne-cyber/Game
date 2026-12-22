/**
 * THE CROWD DRIFTS AWAY (owner, 6 Dec 2026: "If a home team is losing heavily
 * fans should be leaving their seats with 20 minutes to go. So by the last
 * minute a lot of the seats are empty.")
 *
 * Every person in the ground is an instance in one of a few instanced meshes
 * (tiers.ts peopleAt, ground.ts crowd). Nobody is rebuilt: a person who has
 * gone home has their instance folded to nothing, and comes back if the
 * drain is lowered again. The order people leave in is decided once, from
 * where they sit, and is the same every time the ground is built:
 *
 *  - the back rows go before the front (the ones nearest the exits),
 *  - the ends of a stand and the terraces behind the posts before the middle
 *    of the side stands,
 *  - in groups: a party of mates or a family goes together, so the gaps open
 *    in clumps of a few seats, never as single random holes,
 *  - the away supporters stay put while the home side is losing (and thin
 *    out in the same way, on their own, when it is the home side winning big).
 *
 * The people outside the ground (the plaza at a national stadium) are left
 * alone: they are arriving, not leaving.
 */
import * as THREE from 'three'
import { FIELD_L, FIELD_W, IN_GOAL } from './ground'

export interface CrowdDrain { home: number; away: number }

const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
const smooth = (v: number) => { const x = clamp01(v); return x * x * (3 - 2 * x) }

/** THE MOST THAT EVER LEAVE: even at a hiding the loyal half stays to the end */
const MOST = 0.68

/**
 * How many of each side's supporters have left, from the score and the minute.
 * Nobody goes before the hour. From then a side trailing by 15 or more starts
 * to lose its fans, faster the bigger the margin and the later it gets: a
 * three-score deficit has most of the leavers gone by 80, two scores about
 * half as many. Pure: the same score at the same minute always gives the same
 * crowd, so a replay or a jump back in the story shows the ground as it was.
 */
export function crowdDrain(homeScore: number, awayScore: number, minute: number): CrowdDrain {
  const side = (behind: number) => {
    if (behind < 15) return 0
    // 15 behind: 0.45 of the most; 28 or more: all of it
    const margin = Math.min(1, 0.45 + (behind - 15) / 24)
    // the clock: from the hour, most of it by 80, the last stragglers in stoppage time
    const time = smooth((minute - 60) / 20) * 0.9 + clamp01((minute - 80) / 6) * 0.1
    return clamp01(MOST * margin * time)
  }
  return { home: side(awayScore - homeScore), away: side(homeScore - awayScore) }
}

interface Seats {
  mesh: THREE.InstancedMesh
  base: Float32Array
  /** when this person leaves: 0 the first to go .. 1 the last (and 2 never) */
  at: Float32Array
  away: Uint8Array
}

/** a hash of a whole-number cell, 0..1 */
const cellHash = (a: number, b: number, c: number, seed: number) => {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b1) ^ seed
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
/** smooth value noise on a grid of `cell` metres: neighbours leave together */
function clumps(x: number, y: number, z: number, cell: number, seed: number): number {
  const fx = x / cell, fy = y / (cell * 0.75), fz = z / cell
  const ix = Math.floor(fx), iy = Math.floor(fy), iz = Math.floor(fz)
  const tx = fx - ix, ty = fy - iy, tz = fz - iz
  const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty), sz = tz * tz * (3 - 2 * tz)
  let v = 0
  for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) for (let c = 0; c < 2; c++) {
    const w = (a ? sx : 1 - sx) * (b ? sy : 1 - sy) * (c ? sz : 1 - sz)
    v += w * cellHash(ix + a, iy + b, iz + c, seed)
  }
  return v
}

/**
 * Find every crowd in the ground once and decide who leaves when. Returns the
 * function that sets the drain; it writes the instance matrices only when the
 * drain has actually moved (once a stoppage at most).
 */
export function makeCrowdDrain(root: THREE.Object3D, seed = 0x5eed): (d: CrowdDrain) => void {
  root.updateMatrixWorld(true)
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert()
  const toRoot = new THREE.Matrix4(), mi = new THREE.Matrix4(), v = new THREE.Vector3()
  const halfL = FIELD_L / 2 + IN_GOAL, halfW = FIELD_W / 2
  const seats: Seats[] = []
  // every person, for ranking across the whole ground: [score, seats index, instance]
  const homeAll: [number, number, number][] = [], awayAll: [number, number, number][] = []
  root.traverse(o => {
    const im = o as THREE.InstancedMesh
    if (!im.isInstancedMesh || !im.userData.crowd || im.userData.outside) return
    const n = im.count
    if (!n) return
    toRoot.multiplyMatrices(inv, im.matrixWorld)
    const flags = im.userData.away as Uint8Array | null | undefined
    const s: Seats = { mesh: im, base: new Float32Array(im.instanceMatrix.array as Float32Array), at: new Float32Array(n).fill(2), away: new Uint8Array(n) }
    const idx = seats.push(s) - 1
    // how far back each person is, ranked within their own stand (a terrace's
    // back row and a bowl's top row both count as the back)
    const out = new Float32Array(n), endness = new Float32Array(n), pos = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) {
      im.getMatrixAt(i, mi); v.setFromMatrixPosition(mi).applyMatrix4(toRoot)
      pos[i * 3] = v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z
      const dx = Math.abs(v.x) - halfL, dz = Math.abs(v.z) - halfW
      // the height counts as well: in a raked stand the top rows are the back rows
      out[i] = Math.max(dx, dz, 0) + v.y * 0.8
      // beside the pitch the ends of the stand go first; behind the posts, the whole
      // end goes sooner and its corners soonest
      endness[i] = dz >= dx ? clamp01(Math.abs(v.x) / (halfL + 6)) ** 1.5 : 0.35 + 0.5 * clamp01(Math.abs(v.z) / (halfW + 10))
      s.away[i] = flags?.[i] ? 1 : 0
    }
    const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => out[a] - out[b])
    const back = new Float32Array(n)
    order.forEach((i, r) => { back[i] = n > 1 ? r / (n - 1) : 0.5 })
    for (let i = 0; i < n; i++) {
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]
      // clumps of a few seats (a party, a family) and broader blocks (a section that gives up)
      const group = clumps(x, y, z, 2.6, seed) * 0.6 + clumps(x, y, z, 9, seed ^ 0x51ed) * 0.4
      const own = cellHash(Math.round(x * 4), Math.round(y * 4), Math.round(z * 4), seed ^ 0xa11)
      const score = 0.42 * back[i] + 0.26 * endness[i] + 0.55 * group + 0.08 * own
      ;(s.away[i] ? awayAll : homeAll).push([score, idx, i])
    }
  })
  // rank across the ground: the highest score is the first to go
  for (const all of [homeAll, awayAll]) {
    all.sort((a, b) => b[0] - a[0])
    const n = all.length
    all.forEach(([, si, i], r) => { seats[si].at[i] = n > 1 ? r / (n - 1) : 0 })
  }
  let shown: CrowdDrain = { home: 0, away: 0 }
  return (d: CrowdDrain) => {
    const want = { home: clamp01(d.home), away: clamp01(d.away) }
    if (Math.abs(want.home - shown.home) < 0.002 && Math.abs(want.away - shown.away) < 0.002) return
    shown = want
    for (const s of seats) {
      const arr = s.mesh.instanceMatrix.array as Float32Array
      for (let i = 0; i < s.at.length; i++) {
        const gone = s.at[i] < (s.away[i] ? want.away : want.home)
        const o = i * 16
        if (gone) arr.fill(0, o, o + 16)
        else for (let k = 0; k < 16; k++) arr[o + k] = s.base[o + k]
      }
      s.mesh.instanceMatrix.needsUpdate = true
    }
  }
}
