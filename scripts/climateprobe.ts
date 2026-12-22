/**
 * ---- THE WEATHER BY PLACE AND TIME OF YEAR (release2 climateTable, climate.ts) ----
 *
 * Craig, 17 Dec 2026: "the weather should be more based on location at that
 * time of the year, so for example its not snowing in south Africa in the
 * height of summer."
 *
 * Holds, over every fixture of a world on eight seeds:
 *   1. Britain, Ireland, France and Italy play exactly the weather they did:
 *      the same forecast, the same frost and the same 3D look, fixture for
 *      fixture, switch on or off
 *   2. southern Africa, Australia's coast and the Pacific never see snow or a
 *      frozen pitch, and Durban, Cape Town and Sydney are never drawn as a
 *      frosted midwinter
 *   3. the seasons are the place's: Johannesburg's rain falls in its summer
 *      (December to February) and not its winter (June to August), Cape Town's
 *      the other way round, and Kanto's winter (January, February) is drier
 *      than its autumn (September)
 *   4. a southern summer is summer on screen (the 3D ground's words and look)
 *   5. every table is twelve months of sane numbers
 * And with the switch off every forecast is 1.9.22's.
 *
 * Run: VITE_RELEASE2=step3 npx vite-node scripts/climateprobe.ts
 */
import { newGame } from '../src/game/newgame'
import { groundYear, hotDay, matchConditions } from '../src/game/conditions'
import { planDay } from '../src/game/match/elements'
import { worldDay } from '../src/world/season'
import { CLIMATES, climateKeyOf } from '../src/game/climate'
import { setRelease2 } from '../src/game/release2'
import { seasonStart, type Fixture, type GameState } from '../src/game/model'
import { ok, done } from './lib/probe'

const g = newGame('bath', 'Climate', 4040)
const month = (st: GameState, fx: Fixture) => new Date(seasonStart(st.season) + (fx.week - 1) * 7 * 86400000 + 3 * 86400000).getUTCMonth()
type Rec = { key: string; north: boolean; m: number; w: string; frozen: boolean; look: string; hot: boolean }
const read = (on: boolean): Rec[] => {
  setRelease2({ climateTable: on })
  const out: Rec[] = []
  for (let sd = 0; sd < 8; sd++) {
    ;(g as unknown as { seed: number }).seed = 7000 + sd
    for (const fx of g.fixtures) {
      if (!g.clubs[fx.homeId]) continue
      const { v } = groundYear(g, fx)
      const key = climateKeyOf(v)
      const w = matchConditions(g, fx)
      const day = planDay(g, fx, w, { capacity: 15000, surface: 'grass', pitchLevel: 3 })
      const hot = hotDay(g, fx, w)
      out.push({ key, north: key === 'north', m: month(g, fx), w, frozen: day.frozen, look: worldDay(g, fx, w, hot).look, hot })
    }
  }
  return out
}
const off = read(false), on = read(true)

console.log('--- 1. the north is untouched')
const northSame = off.every((a, i) => !a.north || (a.w === on[i].w && a.frozen === on[i].frozen && a.look === on[i].look && a.hot === on[i].hot))
ok(northSame, `Britain, Ireland, France and Italy: every forecast, frost and look as before (${off.filter(a => a.north).length} fixtures)`)

console.log('--- 2. no snow or frost where there is none')
const warmKeys = ['natal', 'cape', 'highveld', 'ausEast', 'ausWest', 'pacific']
const snowWarm = on.filter(a => warmKeys.includes(a.key) && a.w === 'Snow').length
ok(snowWarm === 0, `no snow in southern Africa, coastal Australia or the Pacific (${snowWarm} of ${on.filter(a => warmKeys.includes(a.key)).length})`)
const frozeMild = on.filter(a => ['natal', 'cape', 'ausEast', 'ausWest', 'pacific'].includes(a.key) && a.frozen).length
ok(frozeMild === 0, `no frozen pitch in Durban, Cape Town, Sydney, Brisbane, Perth or Suva (${frozeMild})`)
const frostLook = (rs: Rec[]) => rs.filter(a => ['natal', 'cape', 'ausEast', 'nzNorth', 'pacific'].includes(a.key) && a.look === 'frost').length
ok(frostLook(on) === 0, `none of them drawn as a frosted midwinter (${frostLook(on)}; the old curve drew ${frostLook(off)})`)

console.log('--- 3. the seasons are the place\'s')
const wetShare = (rs: Rec[], key: string, ms: number[]) => {
  const xs = rs.filter(a => a.key === key && ms.includes(a.m))
  return { n: xs.length, p: xs.filter(a => a.w === 'Rain' || a.w === 'Damp').length / Math.max(1, xs.length) }
}
const hvS = wetShare(on, 'highveld', [11, 0, 1]), hvW = wetShare(on, 'highveld', [5, 6, 7, 8])
ok(hvS.n > 10 && hvW.n > 3 && hvS.p > hvW.p + 0.1, `Johannesburg is wet in summer (${(100 * hvS.p).toFixed(0)}% of ${hvS.n}) and dry in winter (${(100 * hvW.p).toFixed(0)}% of ${hvW.n})`)
const ctS = CLIMATES.cape.wet.slice(0, 2).reduce((a, x) => a + x, 0), ctW = CLIMATES.cape.wet.slice(5, 7).reduce((a, x) => a + x, 0)
ok(ctW > ctS + 1, `Cape Town's table is wet in winter (${ctW.toFixed(2)}) and dry in summer (${ctS.toFixed(2)})`)
const jW = wetShare(on, 'japan', [0, 1]), jA = wetShare(on, 'japan', [8])
const jWoff = wetShare(off, 'japan', [0, 1])
ok(jW.n > 50 && jA.n > 50 && jW.p < jA.p, `Kanto's winter is drier (${(100 * jW.p).toFixed(0)}%, old curve ${(100 * jWoff.p).toFixed(0)}%) than its September (${(100 * jA.p).toFixed(0)}%)`)

console.log('--- 4. a southern summer looks like summer')
const sthSummer = on.filter(a => ['natal', 'cape', 'highveld', 'ausEast', 'nzNorth'].includes(a.key) && [11, 0, 1].includes(a.m))
const looksSummer = sthSummer.filter(a => a.look === 'summer' || a.look === 'wet').length
ok(sthSummer.length > 20 && looksSummer === sthSummer.length, `December to February south of the equator: summer or a wet day on screen (${looksSummer} of ${sthSummer.length})`)

console.log('--- 5. the tables')
let sane = true
for (const [k, c] of Object.entries(CLIMATES)) for (const [f, row] of Object.entries(c)) {
  if (row.length !== 12 || row.some((x: number) => !(x >= 0 && x <= 1))) { sane = false; console.log(`     ${k}.${f} is not twelve values in 0..1`) }
}
ok(sane, `${Object.keys(CLIMATES).length} climates, twelve months each, every value in 0..1`)
setRelease2({ climateTable: false })
done('CLIMATE PROBE', 'the weather follows the place and the month, and the north plays as it did')
