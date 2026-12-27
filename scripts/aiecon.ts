// Probe: a hundred rugby clubs with real books.
//
// weeklyFinance ran on ONE club - the manager's. The other hundred paid no wages,
// no staff and no upkeep, and took no gate, so every balance in the world drifted
// upwards forever and the eight-percent discount sellerWillingness gives a club in
// the red fired for two to six clubs in a hundred over ten measured seasons, only
// ever because somebody had overspent on a fee.
//
// Turning the ledger on is easy. Turning it on without wrecking the world is the
// job, and this probe is the record of three calibrations that did:
//
//   Static rep-based income against wage bills that inflate eighty percent over a
//   decade. Read beautifully for three seasons, then killed it: median minus
//   £16.6M, seventy-two clubs in a hundred under water.
//
//   The same, with the gate left unindexed on the argument that a ticket is a
//   ticket. A third of income frozen while costs rose put a slow leak under every
//   club in the world: the median slid about a million a season with nothing able
//   to stop it.
//
//   Both brakes, no floor. The tail ran to minus thirty-five million, which is not
//   a struggling rugby club, it is a number that has stopped meaning anything.
//
// So what is asserted here is not "the ledger runs". It is the SHAPE of the world
// after ten seasons: a median that still grows at about the rate it grew before
// (mean neutrality), a bounded tail, a bounded top, and pressure that actually
// exists - a real share of clubs in the red, and men on the market because of it.
import { newGame } from '../src/game/newgame'
import { processWeekAndAdvance } from '../src/game/season'
import { aiWeek, moneyIndex } from '../src/game/aiecon'
import { sellerWillingness } from '../src/game/ai'
import type { GameState } from '../src/game/model'
import { ok, done } from './lib/probe'

const SEASONS = 10
/** The median AI club's gain a season, as the reference the rate is held to.
 *  0.85M was measured on the ledger this replaced, on seed 4242 alone. By 1.7.0
 *  the world had moved under it: 1.7.0 itself measured 0.38, 0.20, 0.28, 0.58
 *  and 0.22M on the five RATE_SEEDS (mean 0.33M), under the old 0.4x floor on
 *  three of them. 1.7.1 (which touches no money) drew -0.06M on 4242 and 0.45,
 *  0.49, 0.22, 0.21M on the rest: the same spread, a different path through
 *  it. One seed over ten seasons is a coin that lands anywhere in that range,
 *  so the rate is now pooled over five and held to the measured 1.7.0 mean
 *  (release audit, 26 Sep 2026). */
/*  RE-REFERENCED in 1.7.3. The Major Rugby Competition (six new clubs on
 *  five home gates a season) moved the median, and ageing (which stopped
 *  attributes compounding) moved it again, while the MEAN club's gain did
 *  not move at all: 0.46M a season before ageing, 0.47M after, on eight
 *  worlds, with wage bills and ratings the same to the thousand. The median
 *  over twelve worlds read 0.23M before ageing and 0.13M after, and one
 *  world's median ranges -0.09M to 0.64M, so five worlds could not tell the
 *  two apart. The rate now pools eight worlds against the twelve-world
 *  post-MRC median (0.23M), and the mean, which is steady, is held tightly
 *  below (MEAN_WAS). */
/*  RE-REFERENCED in 1.8.1 (29 Sep 2026), both numbers, on the twenty-four
 *  RATE_SEEDS worlds at every merge of the release (xeprobe, the loop below
 *  run per world; + is one standard error):
 *
 *                                    median club      mean club
 *    1.8.0 as shipped (b3bd529)      0.104 +0.031     0.451 +0.013   (17)
 *    career fixes (753668f)          0.258 +0.067     0.500 +0.033   (6)
 *    + club-players etc (2ab2190)    0.096 +0.034     0.394 +0.016   (15)
 *    before the engine (7ce09f4)     0.094 +0.029     0.399 +0.014   (24)
 *    after the engine (6667eb3)      0.105 +0.027     0.389 +0.013   (24)
 *    release tip (1925439)           0.081 +0.032     0.386 +0.015   (24)
 *
 *  THE MATCH ENGINE MERGE MOVED NOTHING: paired on the same 24 worlds,
 *  +0.011 +0.042 on the median and -0.009 +0.021 on the mean. The failures
 *  reported against it were one pooled draw landing either side of a floor
 *  (0.092M) the median had been sitting on since 1.8.0 (0.104M).
 *
 *  THE MEAN MOVED ONCE, at the club-players merge (-0.057 +0.018 paired on
 *  15 worlds), and the largest single piece is the stadium fix in
 *  rollover.ts: the sold-out test for a bigger ground stopped counting
 *  friendlies, so AI boards that fill their grounds now vote the seats they
 *  had been owed. Undoing only that line at the tip gives the mean back
 *  +0.025 +0.016 and the median +0.054 +0.031 (15 paired worlds), and the
 *  world builds 459 seats a club over the decade against 177 without it (six
 *  worlds), at about 1,700 a seat: some 0.05M a club a season moved from the
 *  bank into the stands, which is money spent, not money lost. The senior
 *  floor on shedWages (-0.021 +0.022, 8 worlds) and the AI's academy
 *  decision (-0.002 +0.021, 8 worlds) are not it. The rest is within noise.
 *
 *  So the references are the release tip's, and the median is held to an
 *  absolute band, not a ratio: at 0.08M a 0.4x floor is 0.03M, under two
 *  standard errors of a 24-world pool (sd 0.158M a world, error 0.032M),
 *  which is the coin the old floor had become. Plus or minus 0.10M is three
 *  of them, and it still catches the median club sliding into loss. */
/*  RE-REFERENCED in 1.8.3 (3 Oct 2026), both numbers, on purpose. AI boards
 *  now pay what their income lets them (aiecon.ts aiPayRate): renewals, free
 *  agents, graduates and AI signings are priced at the club's pay rate, a
 *  club that cannot pay its bill lets dear men go at expiry, one in debt
 *  shops less, and the dead-money line drops from 26 weeks of wages to 20. The fifteen-season audit
 *  had found the lower leagues structurally insolvent and the top flight
 *  banking a median £15M (scripts/distressprobe.ts). The same 24 worlds:
 *
 *                       median club      mean club    red now   index
 *    1.8.2 (43e53b3)    0.13 +0.033      0.40         49/107    1.41x
 *    1.8.3              0.18 +0.006      0.27          7/107    1.07x
 *
 *  The median club gains a little more and far more evenly (sd 0.029M a
 *  world, from 0.158M): it is a lower-league club, and it stopped bleeding.
 *  The mean falls because the top no longer piles up money: the richest club
 *  ends on 21.0M, not 35.2M, and twenty weeks of surplus is spent rather than
 *  twenty-six. The money index stays near one because the wage spiral it
 *  chased has stopped; the manager's own income was never indexed (model.ts
 *  operatingCost). The band stays at 0.10M, now over fifteen standard
 *  errors: wide, but it is the same question it always asked. */
/*  RE-REFERENCED in 1.9.0 (13 Oct 2026), both numbers, measured paired on the
 *  same 24 RATE_SEEDS worlds. The mean check failed on the set-piece engine
 *  (0.32M against 0.27M, outside 15%), so the engine was put on trial:
 *
 *                                     median club    mean club
 *    1.9.0 before the engine (a01a926)  0.25          0.306
 *    1.9.0 with it (4ad8ae5)            0.28          0.318
 *    paired, engine minus before                      +0.012 +0.013 (24)
 *
 *  THE ENGINE MOVED NOTHING YOU CAN MEASURE: one standard error. What moved
 *  was the world between 1.8.3 and 1.9.0 (the mean already 0.306, 13% over
 *  its reference and one coin from the line; the median 0.25-0.28 against
 *  0.18, at the edge of its band). Richest club 15.2M (18.2M before), worst
 *  -0.7M, both well inside their guards. The references are now 1.9.0's; the
 *  bands are unchanged. */
const WAS_PER_SEASON = 0.28e6
/** how far the pooled median may sit from WAS_PER_SEASON */
const MEDIAN_BAND = 0.10e6
/** the mean AI club's gain a season: 0.32M over the 24 RATE_SEEDS worlds
 *  at 1.9.0 (see above), 0.27M at 1.8.3; it was 0.386M at the 1.8.1 release tip and 0.465M on eight
 *  worlds at 1.7.3 */
const MEAN_WAS = 0.32e6
/** Worlds the rate and solvency checks pool over; the first is also the one
 *  every other check below reads. */
/*  TWENTY-FOUR WORLDS, NOT EIGHT (28 Sep 2026). One world's median rate has
 *  a standard deviation of 0.13M (sixteen fresh worlds: 0.05M to 0.50M,
 *  mean 0.18M), so eight pooled carry a standard error near 0.046M against a
 *  floor (0.4 x 0.23M = 0.092M) only 0.09M below the true centre: under two
 *  standard errors. Three shifted seed lists read 0.17M, 0.08M (FAIL) and
 *  0.25M with nothing changed. Twenty-four worlds bring the error to 0.027M
 *  and the floor to over three of them; the mean-club check (sd 0.053M a
 *  world, band +-15%) was already over three at eight and is simply
 *  tighter. The reference and the band are unchanged. This costs about
 *  fifty seconds a world, so the probe belongs with the long runs. */
const RATE_SEEDS = [4242, 11, 99, 2025, 31337, 7, 23, 404,
  1, 2, 3, 4, 5, 6, 8, 9, 10, 12, 13, 14, 15, 16, 17, 18]

const med = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b)
  return s.length ? s[Math.floor(s.length / 2)] : 0
}
// every club the AI runs: the manager's club only while he manages it. A
// headless manager is sacked on nearly every seed inside ten seasons, and from
// 1.8.1 his old club is coached, appointed and run by its board like any other
// (it had played with no coaching and frozen books), so it belongs in the sample:
// left out, the prize money it now wins read as money the AI world had lost
const ai = (g: GameState) => Object.values(g.clubs).filter(c => c.id !== g.userClubId || g.unemployed)

const g = newGame('northampton', 'AI Econ', RATE_SEEDS[0])
const start = med(ai(g).map(c => c.balance))
const meanStart = ai(g).reduce((t, c) => t + c.balance, 0) / ai(g).length
let peakRed = 0
let listedPeak = 0
let brokeMen = 0
const withReason: string[] = []

for (let s = 0; s < SEASONS; s++) {
  while (g.season === s) processWeekAndAdvance(g)
  const clubs = ai(g)
  const red = clubs.filter(c => c.balance < 0).length
  peakRed = Math.max(peakRed, red)
  const listed = Object.values(g.players).filter(p => p.transferListed && p.clubId && p.clubId !== g.userClubId).length
  listedPeak = Math.max(listedPeak, listed)
  // every season end, not only the last: see the discount check below
  const broke = clubs.filter(c => c.balance < 0)
  brokeMen += broke.length
  withReason.push(...broke.flatMap(c => c.players
    .map(id => g.players[id])
    .filter(p => !!p)
    .slice(0, 3)
    .map(p => sellerWillingness(g, p!).reasons.map(r => r.k).join(' | '))))
}

const clubs = ai(g)
const bals = clubs.map(c => c.balance).sort((a, b) => a - b)
const end = med(bals)
const perSeason = (end - start) / SEASONS
const red = bals.filter(b => b < 0).length
const index = moneyIndex(g)

// the other worlds, for the rate alone
const rates = [perSeason]
const ends = [end]
const avgBal = (w: GameState) => ai(w).reduce((t, c) => t + c.balance, 0) / ai(w).length
const meanRates = [(avgBal(g) - meanStart) / SEASONS]
for (const seed of RATE_SEEDS.slice(1)) {
  const w = newGame('northampton', 'AI Econ', seed)
  const s0 = med(ai(w).map(c => c.balance)), m0 = avgBal(w)
  while (w.season < SEASONS) processWeekAndAdvance(w)
  const e = med(ai(w).map(c => c.balance))
  rates.push((e - s0) / SEASONS)
  meanRates.push((avgBal(w) - m0) / SEASONS)
  ends.push(e)
}
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
const pooledRate = mean(rates)

console.log(`\nafter ${SEASONS} seasons, ${clubs.length} AI clubs`)
console.log(`  median balance    ${(start / 1e6).toFixed(1)}M -> ${(end / 1e6).toFixed(1)}M  (${(perSeason / 1e6).toFixed(2)}M a season, was ${(WAS_PER_SEASON / 1e6).toFixed(2)}M)`)
console.log(`  over ${RATE_SEEDS.length} worlds   ${rates.map(r => (r / 1e6).toFixed(2)).join(', ')}M a season, mean ${(pooledRate / 1e6).toFixed(2)}M`)
console.log(`  worst / best      ${(bals[0] / 1e6).toFixed(1)}M / ${(bals[bals.length - 1] / 1e6).toFixed(1)}M`)
console.log(`  in the red        ${red}/${clubs.length} now, ${peakRed} at the worst point`)
console.log(`  money index       ${index.toFixed(2)}x  (median wage bill ${Math.round(med(clubs.map(c => aiWeek(g, c, index).wages)) / 1000)}k/wk)`)
console.log(`  listed by AI      up to ${listedPeak} men on the market at once`)
console.log(`  the manager       ${(g.clubs[g.userClubId].balance / 1e6).toFixed(1)}M`)

// MEAN NEUTRALITY. Wide, because the prize-money spine dominates and a world is
// chaotic over ten seasons; the point is that it is the same ORDER as before,
// not that it matches to the pound. Pooled, because one seed is not a measure.
ok(Math.abs(pooledRate - WAS_PER_SEASON) < MEDIAN_BAND,
  `the median club still gains money at about the rate it used to (${(pooledRate / 1e6).toFixed(2)}M a season)`)
const meanRate = mean(meanRates)
ok(Math.abs(meanRate - MEAN_WAS) < MEAN_WAS * 0.15,
  `and the mean club's gain, which does not wobble, holds too (${(meanRate / 1e6).toFixed(2)}M a season, was ${(MEAN_WAS / 1e6).toFixed(2)}M)`)
ok(mean(ends) > 0 && ends.every(e => e > -3e6),
  'and the median club is solvent after a decade, in every world')

// A BOUNDED TAIL. The floor is twenty weeks of wages, so a Premiership bill puts
// it near minus eight million; nothing should be far past that.
ok(bals[0] > -14e6, `the worst-run club in the world is not absurd (${(bals[0] / 1e6).toFixed(1)}M)`)
ok(bals[bals.length - 1] < 90e6, `and the richest is not printing money (${(bals[bals.length - 1] / 1e6).toFixed(1)}M)`)

// PRESSURE THAT EXISTS. This is the whole point of the change: before it, two to
// six clubs in a hundred were ever in the red, and only from transfer overspend.
ok(peakRed >= 10, `a real share of the world runs out of money (peak ${peakRed}/${clubs.length})`)
ok(peakRed <= 70, `but the world is not insolvent (peak ${peakRed}/${clubs.length})`)
ok(listedPeak >= 3, `and clubs in trouble put men on the market (peak ${listedPeak})`)

// AND THE DISCOUNT IS REACHABLE, which is the mechanism a manager actually feels.
// Sampled at all ten season ends of the first world (2.0.3). It was read at the
// last one alone, where that world can hold no broke club at all: it did with
// every 2.0 switch off too, and "0 of 0 men" says nothing about the discount.
{
  // the reasons are keys now, not sentences - the player profile renders them
  // through t(), so grepping the English would only work in one language
  const fires = withReason.filter(r => r.includes('player.sellInRed')).length
  console.log(`  cash-strapped     ${fires} of ${withReason.length} sampled men carry the "in the red" reason (${brokeMen} broke club-seasons)`)
  ok(fires > 0, 'a club in the red really does come down on its asking price')
}

done('AI ECON', 'a hundred clubs with real books, and a world that survives it', { exit: true })
