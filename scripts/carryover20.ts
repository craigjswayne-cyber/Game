// 2.0 GROUND RULE "SAVES CARRY OVER": a career made and played in 1.9.20 is
// loaded by 2.0, migrated and played on through a winter (where pitch
// inspections, postponements and the conditions engine all start acting).
// Pass: it loads, every week plays, nothing throws, the season turns, and any
// game called off is rearranged and played. Input: /tmp/save120.json, made by
// running the same career on main (1.9.20), and /tmp/save121.json, careers made
// on 1.9.21 (main f3318e3: three clubs, 14 weeks each, so they carry 1.9.21's
// competition figures, the league's reads of the manager and the Top 50 stars;
// made on a 1.9.21 checkout with scripts/carryover21make.ts).
// Pass other files as arguments to check those instead.
import { existsSync, readFileSync } from 'node:fs'
import { migrate } from '../src/game/save'
import { processWeekAndAdvance, userFixtureThisWeek } from '../src/game/season'
import { SEASON_WEEKS, type GameState } from '../src/game/model'
const files = process.argv.slice(2).length ? process.argv.slice(2) : ['/tmp/save120.json', '/tmp/save121.json']
let fail = 0
for (const file of files) {
if (!existsSync(file)) { fail++; console.log(file, 'is missing'); continue }
const saves = JSON.parse(readFileSync(file, 'utf8')) as Record<string, GameState>
console.log(`-- ${file}`)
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
}
console.log(fail ? `CARRY-OVER FAILED (${fail})` : 'CARRY-OVER PASSED: 1.9.20 and 1.9.21 careers load and play on in 2.0')
process.exit(fail ? 1 : 0)
