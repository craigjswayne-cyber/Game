import { newGame } from '../../src/game/newgame'
import { minutesAt } from '../../src/game/rivalbids'
const g = newGame('leicester', 'A', 4242)
let n = 0, age = 0, ca = 0, ctr = 0, minsHome = 0
const cas: number[] = []
for (const c of Object.values(g.clubs)) for (const id of c.players) {
  const p = g.players[id]; if (!p?.acad) continue; if (p.youth) { (globalThis as any).y = ((globalThis as any).y ?? 0) + 1; (globalThis as any).ya = [...((globalThis as any).ya ?? []), p.age] }; if (p.youth) continue
  n++; if (p.age <= 23) age++; if (p.ca >= 50) ca++; if (p.contractEnds > g.season) ctr++; if (minutesAt(g, c, p) === 0) minsHome++
  cas.push(p.ca)
}
cas.sort((a, b) => a - b)
console.log({ n, age, ca, ctr, minsHome, median: cas[cas.length >> 1], p90: cas[Math.floor(cas.length * 0.9)] })
const ya=(globalThis as any).ya??[]; console.log("youth", ya.length, "ages", [...new Set(ya)].sort())
