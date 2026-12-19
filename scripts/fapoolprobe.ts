// THE FREE-AGENT POOL (QA M6 and Craig's request, 16 Dec; release2
// eliteFreeAgents and freeAgentPool). One world played from the first week to
// week 20 of its second season (so a summer is crossed) with the two switches
// off and on, same seed: the pool's size and rating spread at weeks 1, 10 and
// 20 of each season, how many men of 75 and up wait in it, the save's size,
// and that every free agent is listed at £0 (scout.ts seenValue).
// Run: npx vite-node scripts/fapoolprobe.ts [club] [seed] [m|w] [seasons]
import { newGame } from '../src/game/newgame'
import { processWeekAndAdvance } from '../src/game/season'
import { setRelease2, RELEASE2_PRESETS } from '../src/game/release2'
import { seenValue } from '../src/game/scout'
import type { GameState } from '../src/game/model'
import { ok, done } from './lib/probe'

const mem = new Map<string, string>()
;(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => { mem.set(k, String(v)) },
  removeItem: (k: string) => { mem.delete(k) }, clear: () => mem.clear(), key: () => null, length: 0,
} as unknown as Storage

const CLUB = process.argv[2] ?? 'leicester', SEED = Number(process.argv[3] ?? 101), G = (process.argv[4] ?? 'm') as 'm' | 'w', SEASONS = Number(process.argv[5] ?? 2)
const q = (xs: number[], f: number) => xs.length ? [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(f * xs.length))] : NaN
function snap(g: GameState) {
  const fa = Object.values(g.players).filter(p => !p.clubId && !p.retiring)
  const ca = fa.map(p => p.ca)
  return {
    n: fa.length, p10: q(ca, 0.1), p50: q(ca, 0.5), p90: q(ca, 0.9), max: Math.max(...ca),
    u60: ca.filter(x => x < 60).length, c60: ca.filter(x => x >= 60 && x < 70).length, c70: ca.filter(x => x >= 70 && x < 75).length, c75: ca.filter(x => x >= 75).length, c85: ca.filter(x => x >= 85).length,
    zero: fa.every(p => seenValue(g, p) === 0), kb: Math.round(JSON.stringify(g).length / 1024),
  }
}
const rows: Record<string, string[]> = { off: [], on: [] }
const kb: Record<string, number[]> = { off: [], on: [] }
for (const mode of ['off', 'on'] as const) {
  setRelease2({ ...RELEASE2_PRESETS.step3, eliteFreeAgents: mode === 'on', freeAgentPool: mode === 'on' })
  const g = newGame(G === 'w' ? `w:${CLUB}` : CLUB, 'Pool', SEED, undefined, 'coach', G)
  const s0 = g.season
  let guard = 0
  const at = new Set(Array.from({ length: SEASONS }, (_, i) => [`${i}:1`, `${i}:10`, `${i}:20`]).flat())
  while (guard++ < 50 * SEASONS) {
    const key = `${g.season - s0}:${g.week}`
    if (at.has(key)) {
      const s = snap(g)
      rows[mode].push(`s${g.season - s0} w${String(g.week).padStart(2)}: ${String(s.n).padStart(3)} free agents, rating p10/p50/p90 ${s.p10}/${s.p50}/${s.p90}, best ${s.max}; under 60 ${s.u60}, 60-69 ${s.c60}, 70-74 ${s.c70}, 75+ ${s.c75}, 85+ ${s.c85}; listed at £0: ${s.zero}; save ${s.kb} KB`)
      kb[mode].push(s.kb)
      if (mode === 'on') ok(s.zero, `${key}: every free agent listed at £0`)
      at.delete(key)
      if (!at.size) break
    }
    g.clubs[g.userClubId].boardConfidence = Math.max(60, g.clubs[g.userClubId].boardConfidence)
    processWeekAndAdvance(g)
  }
}
console.log(`\n${CLUB} seed ${SEED} (${G === 'w' ? 'women' : 'men'})`)
for (const m of ['off', 'on']) console.log(`\n${m === 'off' ? 'before (switches off)' : 'after (eliteFreeAgents and freeAgentPool on)'}:\n  ${rows[m].join('\n  ')}`)
const grow = Math.max(...kb.on.map((x, i) => x / kb.off[i]))
console.log(`\nsave size, on against off: at most ${((grow - 1) * 100).toFixed(1)}% larger`)
ok(grow < 1.12, 'the save grows by under 12%')
done('FREE AGENT POOL PROBE', 'a deeper pool, the good men signed sooner, all listed at £0')
