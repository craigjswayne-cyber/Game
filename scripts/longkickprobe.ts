// LONG PENALTY KICKS (release2 longKicks; QA S3, 16 Dec). Whole worlds for a
// season with the switch off and on, same seeds: every kick at goal from a
// penalty by distance out (SET_TAP.posts), the overall rate, and the points a
// league match. Run: npx vite-node scripts/longkickprobe.ts [weeks]
import { newGame } from '../src/game/newgame'
import { processWeekAndAdvance } from '../src/game/season'
import { setRelease2, RELEASE2_PRESETS } from '../src/game/release2'
import { SET_TAP } from '../src/game/match/kicking'
import type { GameState } from '../src/game/model'
import { ok, done } from './lib/probe'

const WEEKS = Number(process.argv[2] ?? 40)
const WORLDS: [string, number][] = [['toulouse', 777], ['northampton', 9]]
const res: Record<string, { k: { d: number; m: number }[]; pts: number[] }> = { off: { k: [], pts: [] }, on: { k: [], pts: [] } }
for (const mode of ['off', 'on'] as const) {
  setRelease2({ ...RELEASE2_PRESETS.step3, longKicks: mode === 'on' })
  SET_TAP.posts = (_s, up, pts) => { res[mode].k.push({ d: Math.round(100 - up), m: pts > 0 ? 1 : 0 }) }
  for (const [club, seed] of WORLDS) {
    const g: GameState = newGame(club, 'Kick', seed)
    for (let i = 0; i < WEEKS; i++) { g.clubs[g.userClubId].boardConfidence = 60; processWeekAndAdvance(g) }
    for (const f of g.fixtures) if (f.played && !f.stage && g.comps[f.compId]?.type === 'league' && g.clubs[f.homeId]) res[mode].pts.push(f.homeScore + f.awayScore)
  }
}
SET_TAP.posts = undefined
const pc = (xs: { m: number }[]) => xs.length ? `${(100 * xs.reduce((s, x) => s + x.m, 0) / xs.length).toFixed(1)}% (${xs.length})` : '-'
const band = (k: { d: number; m: number }[], lo: number, hi: number) => pc(k.filter(x => x.d >= lo && x.d <= hi))
const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / Math.max(1, xs.length)
for (const mode of ['off', 'on']) {
  const r = res[mode]
  console.log(`longKicks ${mode}: all ${pc(r.k)}; out <22 ${band(r.k, 0, 21)}, 22-29 ${band(r.k, 22, 29)}, 30-39 ${band(r.k, 30, 39)}, 40-49 ${band(r.k, 40, 49)}, 50+ ${band(r.k, 50, 100)}; league points ${mean(r.pts).toFixed(2)} (${r.pts.length})`)
}
const r50 = res.on.k.filter(x => x.d >= 50), r40 = res.on.k.filter(x => x.d >= 40 && x.d < 50)
const rate = (xs: { m: number }[]) => xs.reduce((s, x) => s + x.m, 0) / Math.max(1, xs.length)
ok(rate(r50) < 0.47 && rate(r50) > 0.25, 'from 50 m out and more: under half')
ok(rate(r40) > rate(r50), 'falling with distance')
// within 1.5 points since 2.0.2 (Craig, 25 Dec 2026; 1 before). Over 72 worlds
// the gap reads 1.11 on main and 1.27 on 2.0.2, so 1 failed on the true value
ok(Math.abs(rate(res.on.k) - rate(res.off.k)) < 0.015, 'the overall kicking rate within 1.5 points of before')
// points: two worlds are too few to read a fraction of a point (the paired
// matches part ways after the first changed kick); bandcheck's eight worlds
// hold the points band with every switch on (48.2 against 48.1)
console.log(`  info  league points ${mean(res.off.pts).toFixed(2)} -> ${mean(res.on.pts).toFixed(2)}`)
done('LONG KICK PROBE', 'long penalties go over less, the bands hold')
