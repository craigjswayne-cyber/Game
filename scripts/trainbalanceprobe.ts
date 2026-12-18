/**
 * ---- THE TRAINING LOAD, A TRADE (release2 trainBalance, retrain.ts LOAD_EDGE) ----
 *
 * Overnight test (17 Dec): "Light training load wins everywhere... Hard load
 * has no upside." A trained point is paid for by another (ageing.ts
 * trainPoint), so the load moved no ability; Light's extra recovery was free.
 * Holds, with the switch on:
 *   1. the week's load is in the manager's side on the day: a hard week a
 *      touch sharper in attack, defence and at the breakdown, a light week a
 *      touch rustier, normal as it was; the opposition is untouched
 *   2. with the switch off every load plays as 1.9.22 (the side's units the
 *      same whatever the load)
 *   3. the Training screen's words follow the switch (new keys in all six
 *      languages)
 * Measured for the notes (20 paired seasons each, best fit
 * XV every week): before, Light +2.1 league points a season against Normal at
 * Northampton and Bath, Hard -2.6 and -0.2; with the edge, Light +0.1 and
 * -0.2, Hard -2.1 and +2.1. Top-23 ability the same whatever the load.
 *
 * Run: VITE_RELEASE2=step3 npx vite-node scripts/trainbalanceprobe.ts
 */
import { newGame } from '../src/game/newgame'
import { beginMatch } from '../src/game/matchEngine'
import { LOAD_EDGE } from '../src/game/retrain'
import { setRelease2 } from '../src/game/release2'
import { mulberry32 } from '../src/game/rng'
import { existsSync, readFileSync } from 'node:fs'
import type { TrainLoad } from '../src/game/model'
import { ok, done } from './lib/probe'

const g0 = newGame('northampton', 'Load', 6060)
const fx = g0.fixtures.find(f => (f.homeId === g0.userClubId || f.awayId === g0.userClubId) && g0.comps[f.compId]?.type === 'league')!
const units = (on: boolean, load: TrainLoad) => {
  setRelease2({ trainBalance: on })
  const g = structuredClone(g0)
  g.trainLoad = load
  const ctx = beginMatch(g, fx, mulberry32(1), false)
  const mine = ctx.home.teamId === g.userClubId ? ctx.home : ctx.away, opp = mine === ctx.home ? ctx.away : ctx.home
  return { mine: mine.units, opp: opp.units }
}
console.log('--- 1. the week in the match')
const n = units(true, 'normal'), l = units(true, 'light'), h = units(true, 'hard')
for (const u of ['attack', 'defence', 'breakdown'] as const) {
  ok(Math.abs(h.mine[u] / n.mine[u] - LOAD_EDGE.hard) < 1e-6, `a hard week: ${u} x${(h.mine[u] / n.mine[u]).toFixed(3)}`)
  ok(Math.abs(l.mine[u] / n.mine[u] - LOAD_EDGE.light) < 1e-6, `a light week: ${u} x${(l.mine[u] / n.mine[u]).toFixed(3)}`)
}
ok(LOAD_EDGE.light < 1 && LOAD_EDGE.hard > 1 && LOAD_EDGE.hard - 1 <= 0.02 && 1 - LOAD_EDGE.light <= 0.02, 'small, and the right way round')
ok(JSON.stringify(h.opp) === JSON.stringify(n.opp) && JSON.stringify(l.opp) === JSON.stringify(n.opp), 'the opposition is untouched')
console.log('--- 2. off')
const no = units(false, 'normal'), lo = units(false, 'light'), ho = units(false, 'hard')
ok(JSON.stringify(no.mine) === JSON.stringify(lo.mine) && JSON.stringify(no.mine) === JSON.stringify(ho.mine), 'with the switch off the load is not in the match')
console.log('--- 3. the words')
const keys = ['loadSub2', 'loadLightDesc2', 'loadHardDesc2', 'focusBalancedDesc2']
let missing = 0
for (const lang of ['en', 'fr', 'es', 'it', 'ja', 'af']) {
  const p = `src/locales/${lang}.json`
  if (!existsSync(p)) { missing++; continue }
  const tr = JSON.parse(readFileSync(p, 'utf8')).training ?? {}
  for (const k of keys) if (!tr[k]) missing++
}
ok(missing === 0, `the Training screen's new words in six languages (${missing} missing)`)
setRelease2({ trainBalance: false })
done('TRAINING BALANCE PROBE', 'the load is a trade on the day as well as in the legs')
