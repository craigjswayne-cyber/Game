// Probe: running a club costs money that has nothing to do with rugby.
//
// Owner, v1.1.12: "running the club should be challenging financial - money
// comes and goes, external to rugby - stadium repairs, weather damage, new
// pitches, failed events, successful events always find humour in this - but
// make balancing the money a bit of a challenge and it impacts the board. keep
// them positive." Plus: "board finances - it should be a sliding bar for money
// in the club/transfer money."
//
// The books used to be a pure function of the sport - gate, central money,
// sponsors, wages, upkeep - every term of it predictable, so balancing them was
// arithmetic rather than management: you knew in week 3 what week 40 held. A
// real club's year has a gale in it, and a sportsman's dinner that goes mad.
//
// Four claims, and the third is the one that keeps this a challenge rather than
// a punishment.
import { newGame } from '../src/game/newgame'
import { upkeepWeek } from '../src/game/upkeep'
import { RELEASE_STEP, belowReserve, cashReserve, releasable, releaseBlock, releaseOutlook, releaseToBudget } from '../src/game/treasury'
import { mulberry32 } from '../src/game/rng'
import { ok, done } from './lib/probe'

const k = (n: number) => `${(n / 1000).toFixed(0)}k`

/** A season of non-rugby luck at one club, as a list of season nets. */
// (Esher until 18 Oct 2026, when it left National One for the real
// 2026-27 league; Bishop's Stortford is the nearest club in standing)
function seasons(club: 'northampton' | 'stortford', n: number): number[] {
  const out: number[] = []
  for (let t = 0; t < n; t++) {
    const g = newGame(club, 'Upkeep', 500 + t)
    const rng = mulberry32(t * 6151 + 29)
    let net = 0
    for (let w = 3; w <= 44; w++) { g.week = w; net += upkeepWeek(g, rng) }
    out.push(net)
  }
  return out.sort((a, b) => a - b)
}

console.log('--- 1. the year is uneven, and it is meant to be\n')
{
  // 120 seasons, not 60 (28 Sep 2026): the median of 60 read -377k, -308k,
  // -314k and -661k on four shifted seed lists, a standard error near 160k
  // against 900k of room from a centre of about -400k; at 120 it is near 110k
  const big = seasons('northampton', 120)
  const median = big[60]
  ok(big[0] < -500_000, `a bad year of buildings really hurts (worst ${k(big[0])})`)
  ok(big[119] > 500_000, `and a good year of events really helps (best ${k(big[119])})`)
  ok(Math.abs(median) < 900_000,
    `while the middle of it is close to a wash - this is variance, not a tax (median ${k(median)})`)
  // FORTY SEASONS, NOT ONE (28 Sep 2026). One season's count is a draw from
  // 3 to 16 (200 seasons: mean 8.3, 3 in 2.5% of them, over 14 in 1%), and
  // four shifted seed lists read 8, 3, 12 and 11 against a band of 3 to 14,
  // the second on the floor. The claim is a rate - about one in five weeks -
  // so the mean of forty seasons is held to the band, and single seasons
  // outside it are allowed at the rate they happen (two in forty).
  const hitsBy: number[] = []
  for (let t = 0; t < 40; t++) {
    const g = newGame('northampton', 'Upkeep', 4 + t * 101)
    const rng = mulberry32(11 + t * 7919)
    let hits = 0
    for (let w = 3; w <= 44; w++) { g.week = w; if (upkeepWeek(g, rng)) hits++ }
    hitsBy.push(hits)
  }
  const meanHits = hitsBy.reduce((a, b) => a + b, 0) / hitsBy.length
  const outside = hitsBy.filter(h => h < 3 || h > 14).length
  ok(meanHits >= 3 && meanHits <= 14 && outside <= 2,
    `about one every five weeks, not an accountant's inbox (${meanHits.toFixed(1)} a season over 40, ${outside} seasons outside 3-14)`)
}

console.log('\n--- 2. and it is written down, in the club\'s own words\n')
{
  const g = newGame('northampton', 'Upkeep', 7)
  const rng = mulberry32(3)
  let moved = 0
  for (let w = 3; w <= 44 && moved === 0; w++) { g.week = w; moved = upkeepWeek(g, rng) }
  ok(moved !== 0, 'something happened to the club that was not rugby')
  const story = g.news.find(n => n.k?.startsWith('news.up'))
  ok(!!story, `and it is in the inbox, keyed${story ? ` ("${story.subject}")` : ''}`)
  ok(!!story?.v && 'amount' in (story.v as object), 'with the figure in it, so the books and the story agree')
}

console.log('\n--- 3. a club cannot be ruined by weather it could never have paid for\n')
{
  // Weeks of upkeep is the right unit for proportion and the wrong one for
  // affordability: at Esher, whose whole balance is £57k, the uncapped version
  // measured a bad year at -£619k. That is not a challenge, it is
  // administration by weather - and it is not what a real club does either.
  // The roof gets patched and the survey gets filed, which is why every
  // lower-league ground in the country has a stand held together by paint.
  const small = seasons('stortford', 60)
  const g0 = newGame('stortford', 'Upkeep', 1)
  const bank = g0.clubs[g0.userClubId].balance
  ok(small[0] > -3 * bank,
    `a minnow's worst year is survivable against its own bank (${k(small[0])} against ${k(bank)})`)
  ok(small[30] > -bank,
    `and its median year is not a slow death (${k(small[30])})`)
  // the cap is a SHARE of the bank, so a rich club still gets the full bill
  const rich = newGame('northampton', 'Upkeep', 2)
  rich.clubs[rich.userClubId].balance = 40_000_000
  const rng = mulberry32(5)
  let worst = 0
  for (let w = 3; w <= 44; w++) { rich.week = w; worst = Math.min(worst, upkeepWeek(rich, rng)) }
  ok(worst < -200_000, `while a club with money in the bank pays for the whole repair (${k(worst)})`)
}

console.log('\n--- 4. the treasury moves the whole balance, and says what that costs\n')
{
  // Owner, v1.1.13: "when moving money it doesnt let me transfer everything?"
  //
  // The reserve - a season of wages plus a four million float - used to stop
  // the slider dead. Measured at Northampton on day one: a £17.0m reserve
  // against a £2.4m balance, so the bar had NO TRAVEL AT ALL and the feature
  // read as broken from the first week of every career. It is a LINE now, not
  // a wall: the whole balance moves, the readout says which side of it you are
  // on, and the board charge for the far side.
  const g = newGame('northampton', 'Upkeep', 8)
  const club = g.clubs[g.userClubId]
  const reserve = cashReserve(g)
  ok(club.balance < reserve,
    `a new club opens BELOW the board's reserve (${k(club.balance)} against ${k(reserve)})`)
  ok(releasable(g) > 0 && releaseBlock(g) === null,
    `and the bar still has travel on day one - this is what read as broken (${k(releasable(g))})`)

  club.balance = reserve + 4_000_000
  const most = releasable(g)
  ok(most % RELEASE_STEP === 0, `the bar lands on round numbers (${k(most)})`)
  ok(most > club.balance - reserve,
    `and its far end is the whole balance, not the reserve (${k(most)} of ${k(club.balance)})`)
  ok(belowReserve(g, 4_000_000) === 0, 'a move that stays above the line costs nothing')
  ok(belowReserve(g, most) > 0, 'and one that empties the account is priced')

  // THE FLOAT IS HIS, THE RED IS THE BOARD'S (Craig, 12 Dec, M12): under the
  // float is the manager's call and costs nothing; only a move that takes the
  // accounts into the red, now or within eight weeks, is warned and charged
  const boardBefore = club.boardConfidence
  const budget0 = club.budget
  const r = releaseToBudget(g, 4_000_000)
  ok(r.ok && club.budget === budget0 + 4_000_000, `one drag moves the lot (${k(4_000_000)} in one go)`)
  ok(club.boardConfidence === boardBefore, 'and a move within the spare cash passes without comment')

  // under the float, still in credit in eight weeks: allowed, and free
  const f = newGame('northampton', 'Upkeep', 9)
  const fclub = f.clubs[f.userClubId]
  fclub.balance = cashReserve(f) - 2_000_000
  fclub.boardConfidence = 70
  const under = releaseOutlook(f, 4_000_000)
  ok(belowReserve(f, 4_000_000) > 0 && under.red === 0, `a move under the float that stays in credit is not red (in eight weeks ${k(under.ahead)})`)
  const fl = releaseToBudget(f, 4_000_000)
  ok(fl.ok && fclub.boardConfidence === 70, 'and the board say nothing about the float (70 stays 70)')

  // into the red: allowed, warned and charged
  const h = newGame('northampton', 'Upkeep', 9)
  const hclub = h.clubs[h.userClubId]
  hclub.balance = 1_500_000
  hclub.boardConfidence = 70
  const all = releasable(h)
  const out = releaseOutlook(h, all)
  ok(out.red > 0, `emptying a small account reads as red within eight weeks (${k(out.ahead)})`)
  const news0 = h.news.length
  const deep = releaseToBudget(h, all)
  ok(deep.ok, 'the manager may empty the account if he decides to')
  ok(hclub.boardConfidence < 70,
    `and the board mind the red, in proportion (70 -> ${hclub.boardConfidence.toFixed(1)})`)
  ok(70 - hclub.boardConfidence <= 12,
    `but it is disquiet, not a sacking (${(70 - hclub.boardConfidence).toFixed(1)} points)`)
  ok(h.news.slice(news0).some(n => n.k === 'news.treasuryRed'), 'and they write to say so')

  // the engine clamps, not the screen: a stale control cannot overdraw
  const j = newGame('northampton', 'Upkeep', 10)
  const jclub = j.clubs[j.userClubId]
  const bank = jclub.balance
  const asked = releaseToBudget(j, 999_000_000)
  ok(asked.ok && jclub.balance >= 0 && jclub.balance <= bank,
    `asking for the moon takes only what is there (${k(bank)} -> ${k(jclub.balance)})`)
  ok(releaseBlock(j) !== null, 'and then the bar is spent, and says so')
}

done('UPKEEP PROBE', 'the year is uneven, and the bar moves the lot', { exit: true })
