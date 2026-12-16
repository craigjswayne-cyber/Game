// THE ELITE 14 ACCESS MATCH, PLAYED THROUGH (2.0.0, release2 eliteAccess;
// Craig, 16 Dec: "make it a thing against the league below").
//
// Careers on autopilot through a whole season and into the next: one at a
// weak Elite 14 club, one in Elite 2, one in England. Each must show:
//   - the match drawn the week after the Elite 2 final (accessWeek), the
//     Elite 14's 13th at home to the losing Elite 2 finalist, with its news;
//   - the match played, and settled (a knockout cannot end level);
//   - after the summer: the 14th down and the Elite 2 champion up as before,
//     and the access match's winner in the Elite 14, the loser in the Elite 2,
//     with the story filed (the round-up, or the manager's own news);
//   - with the switch off: no access match, and 13th stays up.
// Run: npx vite-node scripts/accessprobe.ts
import { newGame } from '../src/game/newgame'
import { accessWeek, processWeekAndAdvance } from '../src/game/season'
import { sortTable, tableRule } from '../src/game/schedule'
import { tieWinner, type Fixture, type GameState } from '../src/game/model'
import { setRelease2 } from '../src/game/release2'

let fails = 0
const ok = (c: boolean, what: string) => { console.log(`${c ? '  ok  ' : 'FAIL  '}${what}`); if (!c) fails++ }

type Force = { visitorWins?: boolean; userIs?: 'home' | 'away' }
function season(club: string, seed: number, on: boolean, force: Force = {}) {
  setRelease2({ eliteAccess: on })
  const g: GameState = newGame(club, 'Access', seed)
  console.log(`\n-- ${club} (seed ${seed}), eliteAccess ${on ? 'on' : 'off'}${force.visitorWins ? ', the visitors win (result set by the probe)' : ''}${force.userIs ? `, the manager moved to the ${force.userIs} side (by the probe)` : ''}`)
  let acc: Fixture | undefined
  let order: string[] = [], prodFinal: Fixture | undefined, prodChamp: string | undefined
  let guard = 0
  while (g.season === 0 && guard++ < 60) {
    g.clubs[g.userClubId].boardConfidence = Math.max(g.clubs[g.userClubId].boardConfidence, 60)
    const before = g.week
    processWeekAndAdvance(g)
    if (g.season !== 0) break
    if (!acc) {
      acc = g.fixtures.find(f => f.compId === 'top14' && f.stage === 'ACC')
      // FORCED CASES: the manager put in the tie, to read his own news
      if (acc && force.userIs) g.userClubId = force.userIs === 'home' ? acc.homeId : acc.awayId
    }
    // and a result the engine rarely gives (an Elite 14 side at home is a
    // heavy favourite), set once the match is played and before the summer
    if (acc?.played && force.visitorWins && acc.homeScore >= acc.awayScore) { acc.homeScore = 10; acc.awayScore = 17; acc.decider = undefined }
    if (before >= 39) order = sortTable(g.comps.top14.table, tableRule('top14')).map(r => r.teamId)
    prodFinal = g.fixtures.find(f => f.compId === 'prod2' && f.stage === 'F' && f.played) ?? prodFinal
    prodChamp = g.comps.prod2?.champion ?? prodChamp
  }
  ok(g.season === 1, 'the season turned')
  const n = order.length
  const thirteenth = order[n - 2], bottom = order[n - 1]
  if (!on) {
    ok(!acc, 'no access match with the switch off')
    ok(g.clubs[thirteenth].leagueId === 'top14', `13th (${thirteenth}) stays in the Elite 14`)
    return
  }
  ok(!!acc, 'the access match was drawn')
  if (!acc || !prodFinal) return
  ok(acc.week === accessWeek(g) && acc.week === (prodFinal.week + 1), `in week ${acc.week}, the week after the Elite 2 final (week ${prodFinal.week})`)
  ok(acc.homeId === thirteenth, `the 13th (${thirteenth}) at home`)
  const runnerUp = tieWinner(prodFinal) === prodFinal.homeId ? prodFinal.awayId : prodFinal.homeId
  ok(acc.awayId === runnerUp, `against the losing Elite 2 finalist (${runnerUp})`)
  ok(acc.played && acc.homeScore + acc.awayScore > 0, `played: ${acc.homeId} ${acc.homeScore}-${acc.awayScore} ${acc.awayId}${acc.decider ? ` (${acc.decider.by})` : ''}`)
  const w = tieWinner(acc), l = w === acc.homeId ? acc.awayId : acc.homeId
  ok(g.clubs[w].leagueId === 'top14', `the winner (${w}) is in the Elite 14 next season`)
  ok(g.clubs[l].leagueId === 'prod2', `the loser (${l}) is in the Elite 2 next season`)
  ok(g.clubs[bottom].leagueId === 'prod2', `the 14th (${bottom}) went straight down`)
  ok(!!prodChamp && g.clubs[prodChamp].leagueId === 'top14', `the Elite 2 champion (${prodChamp}) went straight up`)
  const drawn = g.news.find(x => x.k === 'news.access')
  ok(!!drawn, `the draw was news: "${drawn?.subject}"`)
  const told = g.news.find(x => x.k === 'news.upAndDown' && String(x.v?.rows_l ?? '').includes('news.acc'))
    ?? g.news.find(x => (x.k === 'news.relegated' || x.k === 'news.promoted') && x.v?.how_k === 'news.accUp')
    ?? g.news.find(x => x.k === 'news.barSurvived' || x.k === 'news.accSoClose')
  ok(!!told, `the result was news: "${told?.subject}"`)
  if (force.userIs) {
    const mine = force.userIs === 'home' ? acc.homeId : acc.awayId
    const want = w === mine ? (force.userIs === 'home' ? 'news.barSurvived' : 'news.promoted') : (force.userIs === 'home' ? 'news.relegated' : 'news.accSoClose')
    ok(g.news.some(x => x.k === want), `the manager's own story is ${want}`)
  }
  ok(g.comps.top14.teamIds.length === n && g.comps.prod2.teamIds.length === 16, 'both leagues keep their size')
}

season('vannes', 7101, true)
season('perpignan', 7102, true)
season('montauban', 7103, true)
season('leicester', 7104, true)
season('perpignan', 7102, true, { visitorWins: true })
season('montauban', 7103, true, { visitorWins: true, userIs: 'away' })
season('vannes', 7101, true, { visitorWins: true, userIs: 'home' })
season('leicester', 7104, true, { userIs: 'home' })
season('vannes', 7101, true, { userIs: 'away' })
season('vannes', 7101, false)
console.log(fails ? `\nACCESS MATCH PROBE FAILED (${fails})` : '\nACCESS MATCH PROBE PASSED: drawn, played, and the right club goes up and down')
process.exit(fails ? 1 : 0)
