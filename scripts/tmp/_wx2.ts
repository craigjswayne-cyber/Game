import { newGame } from '../../src/game/newgame'
import { groundYear, matchConditions, hotDay } from '../../src/game/conditions'
import { planDay } from '../../src/game/match/elements'
import { worldDay } from '../../src/world/season'
import { climateKeyOf } from '../../src/game/climate'
import { setRelease2 } from '../../src/game/release2'
import { seasonStart } from '../../src/game/model'
const on = process.argv[2] === 'on'
setRelease2({ climateTable: on })
const g = newGame('bath', 'W', 1234)
const M = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
const agg: Record<string, Record<string, number[]>> = {}
for (let sd = 0; sd < 6; sd++) {
  ;(g as any).seed = 5000 + sd
  for (const fx of g.fixtures) {
    const home = g.clubs[fx.homeId]; if (!home) continue
    const { v } = groundYear(g, fx)
    const key = climateKeyOf(v) === 'north' ? 'north-' + (home.country) : climateKeyOf(v)
    const m = new Date(seasonStart(g.season) + (fx.week - 1) * 7 * 86400000 + 3 * 86400000).getUTCMonth()
    const w = matchConditions(g, fx)
    const day = planDay(g, fx, w, { capacity: 15000, surface: 'grass', pitchLevel: 3 })
    const look = worldDay(g, fx, w, hotDay(g, fx, w)).look
    const a = (agg[key] ??= {})[M[m]] ??= [0, 0, 0, 0, 0, 0, 0]
    a[0]++; if (w === 'Rain') a[1]++; if (w === 'Damp') a[2]++; if (w === 'Snow') a[3]++; if (day.frozen) a[4]++; if (look === 'frost') a[5]++; if (hotDay(g, fx, w)) a[6]++
  }
}
for (const [k, ms] of Object.entries(agg)) {
  const row = M.filter(m => ms[m]).map(m => { const a = ms[m]; const p = (i: number) => Math.round(100 * a[i] / a[0]); return `${m} n${a[0]} r${p(1)} d${p(2)} s${p(3)} fz${p(4)} fl${p(5)} h${p(6)}` })
  console.log(k.padEnd(14), row.join(' | '))
}
