// QA SIM: follow elite players who become free agents (CA >= 80) through a season. CLUB/SEED/PRESET/SEASONS env.
import { newGame } from '../../src/game/newgame'
import { processWeekAndAdvance, userFixtureThisWeek, weekRng } from '../../src/game/season'
import { simMatch } from '../../src/game/matchEngine'
import { setRelease2, ALL_OFF, RELEASE2_PRESETS } from '../../src/game/release2'
setRelease2(process.env.PRESET === 'off' ? ALL_OFF : RELEASE2_PRESETS.step3)
if (process.env.PHASE_R2X) setRelease2(JSON.parse(process.env.PHASE_R2X))
const g = newGame(process.env.CLUB ?? 'bath', 'QA', Number(process.env.SEED ?? 101))
const watch = new Map<number, string>()
const S = Number(process.env.SEASONS ?? 1)
let guard = 0
while (g.season < S && guard++ < 200) {
  const pre = new Map(Object.values(g.players).map(p => [p.id, p.clubId]))
  const wk = g.week, se = g.season
  const u = userFixtureThisWeek(g); if (u && !u.played) simMatch(g, u, weekRng(g), true)
  processWeekAndAdvance(g)
  for (const p of Object.values(g.players)) {
    const was = pre.get(p.id)
    if (was && !p.clubId && p.ca >= 78) { watch.set(p.id, `${p.name} ${p.pos} age ${p.age} ca ${p.ca} wage ${p.wage} value ${p.value} released by ${was} s${se} w${wk} contractEnds ${p.contractEnds} injury ${p.injury?.desc ?? '-'} wantsOut ${p.wantsOut ?? '-'} intl ${p.intl}`); console.log('RELEASED', watch.get(p.id)) }
    if (was === null && p.clubId && watch.has(p.id)) console.log(`  SIGNED s${se} w${wk} by ${p.clubId}: ${watch.get(p.id)}`)
  }
}
for (const [id, s] of watch) { const p = g.players[id]; console.log('END', p ? `${p.clubId ?? 'still free'} age ${p.age} ca ${p.ca}` : 'gone', '|', s) }
