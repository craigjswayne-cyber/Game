// 2.0 GROUND RULE "SAVES CARRY OVER": a career made and played in 1.9.20 is
// loaded by 2.0, migrated and played on through a winter (where pitch
// inspections, postponements and the conditions engine all start acting).
// Pass: it loads, every week plays, nothing throws, the season turns, and any
// game called off is rearranged and played. Input: /tmp/save120.json, made by
// running the same career on main (1.9.20).
import { readFileSync } from 'node:fs'
import { migrate } from '../src/game/save'
import { processWeekAndAdvance, userFixtureThisWeek } from '../src/game/season'
import { SEASON_WEEKS, type GameState } from '../src/game/model'
const saves = JSON.parse(readFileSync(process.argv[2] ?? '/tmp/save120.json', 'utf8')) as Record<string, GameState>
let fail = 0
for (const [club, raw] of Object.entries(saves)) {
  const g = migrate(raw)
  const startSeason = g.season
  let weeks = 0, noFixture = 0
  const seen = new Map<string, boolean>()   // every fixture ever called off, and whether it was played
  try {
    while (g.season < startSeason + 2 && weeks < SEASON_WEEKS * 2 + 10) {
      g.clubs[g.userClubId].boardConfidence = Math.max(g.clubs[g.userClubId].boardConfidence, 55)
      if (!g.unemployed && !userFixtureThisWeek(g)) noFixture++
      processWeekAndAdvance(g)
      weeks++
      for (const f of g.fixtures) if (f.postponedFrom != null) seen.set(`${f.season}:${f.id}`, !!f.played)
    }
  } catch (e) { fail++; console.log(club, 'THREW after', weeks, 'weeks:', (e as Error).message); continue }
  const moved = [...seen.keys()]
  const unplayed = [...seen].filter(([k, played]) => !played && Number(k.split(':')[0]) < g.season)
  if (g.season < startSeason + 2) { fail++; console.log(club, 'did not reach the next season') }
  if (unplayed.length) { fail++; console.log(club, unplayed.length, 'postponed games never played') }
  console.log(`${club}: ${weeks} weeks played from season ${startSeason} week ${raw.week}, now season ${g.season}; ${moved.length} fixtures called off across the run, all replayed: ${!unplayed.length}`)
}
console.log(fail ? `CARRY-OVER FAILED (${fail})` : 'CARRY-OVER PASSED: 1.9.20 careers load and play on in 2.0')
process.exit(fail ? 1 : 0)
