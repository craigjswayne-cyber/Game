// The English trapdoor is a game now (21A).
//
// User: "in England relegation should be a playoff game with the winner of
// the championship." Week 44: the Premiership's bottom club hosts the
// Championship winner, and the rollover reads that result instead of
// swapping the two clubs blind. Both outcomes are forced here by writing
// the scoreline before the rollover reads it, so the probe proves the swap
// logic rather than waiting for a seed to produce each ending.
import { R2 } from '../src/game/release2'
import { newGame } from '../src/game/newgame'
import { processWeekAndAdvance, userFixtureThisWeek, weekRng } from '../src/game/season'
import { simMatch } from '../src/game/matchEngine'
import { sortTable } from '../src/game/schedule'
import type { Fixture, GameState } from '../src/game/model'
import { BARRAGE_WEEK } from '../src/game/calendar'

let fails = 0
const ok = (cond: boolean, what: string) => {
  console.log(`${cond ? '  ok' : 'FAIL'} ${what}`)
  if (!cond) fails++
}

/** Walk a season to the playoff week (BARRAGE_WEEK, semi-final week; finals day was 43) with the bar played, hand the scoreline to the
 *  caller to bend, then roll into next season and report who plays where. */
function runSeason(seed: number, bend: (bar: Fixture, g: GameState) => void) {
  const g = newGame('northampton', 'Barrage', seed)
  let bar: Fixture | undefined
  let bottom = '', up = ''
  let guard = 0
  while (g.season === 0 && guard++ < 60) {
    const fx = userFixtureThisWeek(g)
    if (fx) simMatch(g, fx, weekRng(g), false)
    if (g.week === BARRAGE_WEEK) {
      bar = g.fixtures.find(f => f.compId === 'prem' && f.stage === 'BAR')
      if (bar) {
        // BY LEAGUE, NOT BY VENUE (18 Dec 2026): since release2 playoffHome the
        // Championship winner hosts the play-off, so the Premiership's bottom
        // club is whichever of the two is in the Premiership now
        const homePrem = g.clubs[bar.homeId]?.leagueId === 'prem'
        bottom = homePrem ? bar.homeId : bar.awayId; up = homePrem ? bar.awayId : bar.homeId
        // the fixture may not have settled yet this week - let processWeek
        // play it, then bend the result before the season rolls over
      }
    }
    const preSeason = g.season
    processWeekAndAdvance(g)
    if (g.week === BARRAGE_WEEK + 1 || (g.season === preSeason && g.week > BARRAGE_WEEK)) {
      // each scenario writes its score as bottom club (home score) against the
      // challenger (away score); swap it onto the fixture when the bottom club
      // is the away side
      if (bar?.played) {
        bend(bar, g)
        if (bar.homeId !== bottom) { const h = bar.homeScore; bar.homeScore = bar.awayScore; bar.awayScore = h }
      }
    }
    if (g.season !== preSeason) break
  }
  return { g, bar, bottom, up }
}

// ---- the playoff exists, between the right two clubs, off the table --------
{
  const { g, bar, bottom, up } = runSeason(5, () => {})
  ok(!!bar, `week ${BARRAGE_WEEK} holds the relegation playoff`)
  if (bar) {
    // the owner, 18 Dec 2026: the play-off is at the Championship winner's
    // ground (release2 playoffHome); off, the 1.9.22 rule, the bottom club hosts
    if (R2.playoffHome) {
      ok(bar.homeId === up && g.clubs[up] != null, `the Championship winner hosts (${g.clubs[up]?.short})`)
      ok(g.clubs[bottom] != null && bar.awayId === bottom, `the Premiership's bottom club travels (${g.clubs[bottom]?.short})`)
    } else {
      ok(bar.homeId === bottom && g.clubs[bottom] != null, `the Premiership's bottom club hosts (${g.clubs[bottom]?.short})`)
      ok(g.clubs[up] != null && bar.awayId === up, `the Championship winner travels (${g.clubs[up]?.short})`)
    }
    ok(bar.played, 'and the game was actually played')
    ok(g.news.some(n => /relegation play-?off/i.test(n.subject)), 'the playoff was announced when the finals settled')
  }
}

// ---- finals day stands alone (owner: "when it is prem final day - other
// games like a playoff for relegation should not be in the same week") -------
{
  const g = newGame('northampton', 'Barrage', 7)
  let guard = 0
  while (g.season === 0 && g.week < 44 && guard++ < 60) processWeekAndAdvance(g)
  const bar = g.fixtures.find(f => f.compId === 'prem' && f.stage === 'BAR')
  const final = g.fixtures.find(f => f.compId === 'prem' && f.stage === 'F')
  const champFinal = g.fixtures.find(f => f.compId === 'champ' && f.stage === 'F')
  ok(!!bar && !!final && !!champFinal, 'the playoff, the Premiership final and the Championship final all exist')
  if (bar && final && champFinal) {
    ok(bar.week !== final.week, `the playoff (week ${bar.week}) is not on finals day (week ${final.week})`)
    const finalsDay = g.fixtures.filter(f => f.compId === 'prem' && f.week === final.week)
    ok(finalsDay.length === 1, `finals day holds the final and nothing else (${finalsDay.length} Premiership fixtures)`)
    ok(champFinal.week < bar.week, `the Championship crowns its winner (week ${champFinal.week}) before the playoff`)
    const both = [bar.homeId, bar.awayId]
    const clash = g.fixtures.filter(f => f !== bar && f.week === bar.week && !f.devSide && !f.midweek &&
      (both.includes(f.homeId) || both.includes(f.awayId)))
    ok(clash.length === 0, 'and neither playoff club has another fixture that week')
  }
}

// ---- the champion wins it: the swap happens ---------------------------------
{
  const { g, bar, bottom, up } = runSeason(5, b => { b.homeScore = 10; b.awayScore = 24 })
  if (bar) {
    ok(g.clubs[up].leagueId === 'prem', `${g.clubs[up].short} win the playoff and go up`)
    ok(g.clubs[bottom].leagueId === 'champ', `${g.clubs[bottom].short} lose it at home and go down`)
  } else { fails++ }
}

// ---- the bottom club wins it: everybody stays where they were ---------------
{
  const { g, bar, bottom, up } = runSeason(5, b => { b.homeScore = 24; b.awayScore = 10 })
  if (bar) {
    ok(g.clubs[bottom].leagueId === 'prem', `${g.clubs[bottom].short} survive on their own patch`)
    ok(g.clubs[up].leagueId === 'champ', `${g.clubs[up].short} stay down despite the title`)
    ok(g.news.some(n => /SURVIVED|stay down|keep their Premiership place/i.test(`${n.subject} ${n.body}`)),
      'and the great escape makes the news')
  } else { fails++ }
}

// ---- the playoff never pollutes the league table ----------------------------
{
  const g = newGame('northampton', 'Barrage', 5)
  let guard = 0
  while (g.season === 0 && g.week < 45 && guard++ < 60) {
    const fx = userFixtureThisWeek(g)
    if (fx) simMatch(g, fx, weekRng(g), false)
    if (g.week === BARRAGE_WEEK) break
    processWeekAndAdvance(g)
  }
  const prem = g.comps['prem']
  const rows = sortTable(prem.table)
  const plays = new Set(rows.map(r => r.p))
  ok(plays.size === 1, `every Premiership club has played the same number of league games (${[...plays].join(', ')})`)
}

console.log(fails ? `\nBARRAGE PROBE FAILED (${fails})` : '\nBARRAGE PROBE PASSED: the trapdoor is eighty minutes long')
process.exit(fails ? 1 : 0)
