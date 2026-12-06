/**
 * A CAREER WITH A PAST, FOR THE OFFICE (2.0). Plays a new career at one club
 * through a number of seasons, the board kept patient, and writes the save as
 * JSON so the office test page can open it (?save=/path/to.json) and show
 * what officeFor makes of a real history: the spines on the shelf, the back
 * page, the ledger's cuttings, the earned things and the empty places.
 *
 * Run: npx vite-node scripts/officecareer.ts [club] [seasons] [out.json]
 */
import { writeFileSync } from 'node:fs'
import { newGame } from '../src/game/newgame'
import { processWeekAndAdvance } from '../src/game/season'
import { SEASON_WEEKS } from '../src/game/model'

const [club = 'leicester', n = '5', out = '/tmp/off-career.json'] = process.argv.slice(2)
const seasons = Number(n)
const g = newGame(club, 'Test', 2026)
let guard = 0
while (g.mgr.finishes.length < seasons && guard++ < (SEASON_WEEKS + 10) * (seasons + 1)) {
  const c = g.clubs[g.userClubId]
  if (c) c.boardConfidence = Math.max(c.boardConfidence, 55)
  processWeekAndAdvance(g)
}
// and a few weeks into the next, so the desk has a last result on it
while (g.week < 6 && guard++ < (SEASON_WEEKS + 10) * (seasons + 2)) processWeekAndAdvance(g)
g.annual = undefined
writeFileSync(out, JSON.stringify(g))
console.log(`${club}: ${g.mgr.finishes.length} seasons, now season ${g.season} week ${g.week};`,
  `finishes ${g.mgr.finishes.map(f => f.pos).join(', ')}; trophies ${g.mgr.trophies.length}; ledger ${(g.ledger ?? []).length}; written ${out}`)
