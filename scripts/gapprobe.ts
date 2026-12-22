/**
 * ---- GROWTH READS THE GAP; THE LAST POINTS ARE THE HARDEST (1.8.0, E5 + E6) ----
 *
 * E5, from the fm-arena thread: the gap between a man's rating and his
 * potential is his growth rate. Before this a 50/95 kid and a 50/60 kid took
 * the same annual roll and the same weekly bump (rollover.ts agePlayers,
 * season.ts weeklyTraining, academy.ts); only the pa clamp told them apart,
 * and not until the small one hit it. ageing.ts gapGrowth now scales all three.
 *
 * E6: 17 to 18 should cost more than 8 to 9. ageing.ts attrOdds is the chance a
 * point of work lands; trainPoint, the mentor's and academy coach's bumps and
 * the development focus all roll it, and the summer's attribute shift damps a
 * rise on a high attribute and spreads what did not land over his low ones, so
 * the rating his attributes describe does not move.
 *
 * Held here:
 *   TWINS. The same young men, the same summer dice, two ceilings: 40 points
 *   of room against 8. Before E5 the two gained the same (3.09 v 3.09 on this
 *   seed); now the big gap must grow at least half as fast again.
 *   THE CURVE. 17 to 18 lands well under 8 to 9, in training and in summer.
 *   THE RATING HOLDS. A summer's shift still moves a man's attribute level by
 *   his rating change plus the quarter pull, damping or not.
 *   THE WORLD MEAN. Three seasons of one world against the numbers the old
 *   curve produced on the same seed (m/777: mean rating 59.32, under-23s
 *   57.18, measured before this change): within half a point.
 *
 * Run: npx vite-node scripts/gapprobe.ts
 */
import { newGame } from '../src/game/newgame'
import { processWeekAndAdvance, userFixtureThisWeek, weekRng } from '../src/game/season'
import { simMatch } from '../src/game/matchEngine'
import { answerPress } from '../src/game/media'
import { agePlayers } from '../src/game/rollover'
import { ageAttributes, attrLevel, attrOdds, attrRoll, gapGrowth, slope, trainPoint } from '../src/game/ageing'
import { mulberry32 } from '../src/game/rng'
import { SEASON_WEEKS, type GameState, type Player } from '../src/game/model'
import { ok, failures } from './lib/probe'

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length)

console.log('--- E5: the gap sets the pace')
{
  ok(gapGrowth(50, 51) < gapGrowth(50, 60) && gapGrowth(50, 60) < gapGrowth(50, 80) && gapGrowth(50, 80) <= gapGrowth(50, 95),
    `rises with the gap: 1pt ${gapGrowth(50, 51).toFixed(2)}, 10pt ${gapGrowth(50, 60).toFixed(2)}, 30pt ${gapGrowth(50, 80).toFixed(2)}, 45pt ${gapGrowth(50, 95).toFixed(2)}`)
  // twins: the same men, the same dice, two ceilings
  const g = newGame('northampton', 'Gap', 9)
  const subjects = Object.values(g.players)
    .filter(p => p.clubId && p.clubId !== g.userClubId && p.age >= 18 && p.age <= 20 && p.ca >= 45 && p.ca <= 58)
    .map(p => p.id)
  const snap = JSON.stringify(g)
  const gain = (room: number) => {
    const c: GameState = JSON.parse(snap)
    for (const id of subjects) { const p = c.players[id]; p.pa = Math.min(99, p.ca + room) }
    const before = subjects.map(id => c.players[id].ca)
    agePlayers(c, mulberry32(4242))
    return mean(subjects.map((id, i) => (c.players[id]?.ca ?? before[i]) - before[i]))
  }
  const big = gain(40), mid = gain(15), small = gain(8)
  console.log(`  ${subjects.length} men aged 18-20, one summer: +${big.toFixed(2)} with 40 points of room, +${mid.toFixed(2)} with 15, +${small.toFixed(2)} with 8`)
  ok(big >= small * 1.5, `the 50/90 kid outgrows his 50/58 twin (${big.toFixed(2)} v ${small.toFixed(2)}, before E5 3.09 v 3.09)`)
  ok(mid > small && big > mid, 'and the middle sits in the middle')
}

console.log('--- E6: the last points are the hardest')
{
  ok(attrOdds(8) === 1 && attrOdds(13) === 1, 'every point up to 13 lands')
  const cost = (v: number) => 1 / attrOdds(v)
  ok(cost(17) >= 1.5 * cost(8), `17 to 18 costs ${cost(17).toFixed(2)}x the work of 8 to 9`)
  ok(cost(19) > cost(17), `19 to 20 costs more again (${cost(19).toFixed(2)}x)`)
  // in training: one man, one attribute, many weeks, put back each time
  const g = newGame('northampton', 'Gap', 9)
  const p = Object.values(g.players).find(q => q.clubId === g.userClubId && q.pos === 'FH' && !q.acad)!
  p.pa = 99
  const landed = (v: number) => {
    let n = 0
    for (let w = 0; w < 4000; w++) {
      const a = { ...p.a }; const debt = p.tdebt
      p.a.pas = v
      if (trainPoint(p, 'pas', ['pas', 'han', 'vis'], attrRoll(g.seed, p.id, w, 'pas'))) n++
      p.a = a; p.tdebt = debt
    }
    return n / 4000
  }
  const at8 = landed(8), at17 = landed(17)
  console.log(`  a week's work on passing lands ${(at8 * 100).toFixed(0)}% of the time at 8, ${(at17 * 100).toFixed(0)}% at 17 (both 100% before)`)
  ok(at8 > 0.99 && at17 < 0.7 && at17 > 0.5, 'training: a 17 is harder to raise than an 8')

  // the summer: +3 rating on men with high attributes, and the level holds
  const hi = Object.values(g.players).filter(q => q.clubId && !q.acad && q.age >= 22 && q.age <= 26 &&
    Object.values(q.a).some(v => v >= 16) && Object.values(q.a).some(v => v <= 11)).slice(0, 300)
  const KEYS = ['tac', 'str', 'scr', 'lin', 'ruc', 'han', 'pas', 'kic', 'pac', 'sta', 'agi', 'vis', 'dec', 'pos', 'agg', 'wor'] as const
  let hiRise = 0, hiN = 0, loRise = 0, loN = 0
  const drift: number[] = []
  for (const q0 of hi) {
    const q: Player = JSON.parse(JSON.stringify(q0))
    const lvl0 = attrLevel(q)
    const gap = q.ca - lvl0
    const caBefore = q.ca
    q.ca += 3
    const a0 = { ...q.a }
    ageAttributes(g, q, caBefore)
    drift.push(attrLevel(q) - lvl0 - (3 + gap * 0.25))
    for (const k of KEYS) {
      const per = (q.a[k] - a0[k]) / slope(q.pos, k)
      if (a0[k] >= 16) { hiRise += per; hiN++ } else if (a0[k] <= 11) { loRise += per; loN++ }
    }
  }
  const hiR = hiRise / hiN, loR = loRise / loN
  console.log(`  ${hi.length} men, a +3 summer: attributes of 16+ rise ${hiR.toFixed(2)}, those of 11 or less ${loR.toFixed(2)} (per rating point of weight; before E6 3.28 and 2.95)`)
  ok(hiR < loR, 'summer: the high ones rise less than the low ones')
  const md = mean(drift)
  ok(Math.abs(md) < 0.35, `the rating his attributes describe still moves by the rating change plus the pull (mean miss ${md.toFixed(2)})`)
}

console.log('--- the world mean: three seasons against the old curve')
{
  const g = newGame('leicester', 'Drift', 777)
  for (let s = 0; s < 3; s++) {
    const t = g.season + 1; let guard = 0
    while (g.season < t && guard++ < SEASON_WEEKS + 5) {
      const fx = userFixtureThisWeek(g); if (fx) simMatch(g, fx, weekRng(g), true)
      for (const pi of g.press.filter(p => !p.answered)) answerPress(g, pi.id, 0)
      processWeekAndAdvance(g)
    }
  }
  const ps = Object.values(g.players).filter(p => p.clubId)
  const all = mean(ps.map(p => p.ca)), u23 = mean(ps.filter(p => p.age <= 23).map(p => p.ca))
  // the same two means with the Welsh Super Division's ten clubs left out:
  // what the 1.9.19 re-reference below is measured from
  const notCy = ps.filter(p => g.clubs[p.clubId!]?.leagueId !== 'cymru')
  const allNoCy = mean(notCy.map(p => p.ca)), u23NoCy = mean(notCy.filter(p => p.age <= 23).map(p => p.ca))
  console.log(`  without the Welsh ten: ${allNoCy.toFixed(2)} and ${u23NoCy.toFixed(2)} (${ps.length - notCy.length} men there, mean ${mean(ps.filter(p => g.clubs[p.clubId!]?.leagueId === 'cymru').map(p => p.ca)).toFixed(2)})`)
  const hi18 = ps.reduce((s, p) => s + Object.values(p.a).filter(v => v >= 18).length, 0)
  /*  RE-REFERENCED in 1.8.1 (30 Sep 2026): the summer academy decision.
   *  AI clubs now release the first-year scholars their academy director
   *  would not keep (acadcall.ts settleAcadCalls, owner: "a yearly academy
   *  intake with a decision at the end of each season to sign or drop"),
   *  and the refill brings in raw 17-year-olds where a year-older scholar
   *  used to stay. That is a change of WHO is in the academies, not of how
   *  anybody grows: sixteen worlds (this seed and 1-15), three seasons, per
   *  build, mean + standard error:
   *
   *                              all men        under-23s     academy     u23 seniors
   *    1.8.0 (b3bd529)           59.06 +0.03    56.98 +0.02   52.91       63.92
   *    298184b (the decision)    58.95 +0.04    56.61 +0.03   52.32       63.85
   *    the same, AI keeps all    59.12 +0.04    56.96 +0.04   52.88       63.85
   *    release tip (76639f6)     58.96 +0.03    56.61 +0.01   52.35       63.83
   *
   *  Undoing only the AI's release puts the under-23 mean back exactly
   *  (+0.35 +0.03 paired) while the senior under-23s never moved; the
   *  academies hold about 45 fewer scholars across the world (3,040 against
   *  3,081), the released men being free agents. Nothing else in 1.8.1
   *  touched it: the other merges read -0.06 +0.05 and 0.00, and the
   *  assistant's bench -0.04. So the references move by the measured
   *  shift, from the old curve's 59.32 and 57.18 on this seed: the world
   *  mean by -0.10 and the under-23s by -0.37, with the same +-0.5 band
   *  (a world's sd is 0.11 and 0.09, so the band is still about five).
   *  AND AGAIN FOR THE YOUNG (1.8.15, owner-approved): teenagers now grow at
   *  45-85% of the old pace until 22 (ageing.ts youthPace), so under-21s rated
   *  80+ settle at about forty rather than climbing to a hundred, with the
   *  rare early-developing wonderkid exempt. Three seasons in, that is meant
   *  to show: measured on this seed the world mean moves by -0.85 and the
   *  under-23s by -1.64. The references move by exactly that, same band. */
  const ALL_REF = 59.32 - 0.10 - 0.85, U23_REF = 57.18 - 0.37 - 1.64
  console.log(`  S3: mean rating ${all.toFixed(2)} (old curve 59.32, now ${ALL_REF.toFixed(2)}), under-23s ${u23.toFixed(2)} (57.18, now ${U23_REF.toFixed(2)}), attributes of 18+ ${hi18} (265, with 1.8.13's data ${265 + 47})`)
  /*  LIKE WITH LIKE (1.9.19). The Welsh Super Division put ten third-tier
   *  clubs in the world: 728 men three seasons in, mean 49.70. They pull the
   *  mean of everybody down by 0.70 (57.46) and of the under-23s by 0.31
   *  (54.67) without anybody growing differently. The references were taken
   *  from the world without them, so that is the world they are held
   *  against: 58.16 and 54.98 on this seed, inside the band as before. */
  ok(Math.abs(allNoCy - ALL_REF) <= 0.5, `the world mean holds (${allNoCy.toFixed(2)} without the Welsh ten)`)
  ok(Math.abs(u23NoCy - U23_REF) <= 0.5, `the under-23 mean holds (${u23NoCy.toFixed(2)} without the Welsh ten)`)
  /*  RE-REFERENCED in 1.8.13 (7 Oct 2026): the ratings floors. 177 real
   *  internationals were raised to the floor their world ranking sets (the
   *  owner's PHASE Top 200 and Women's Top 100), nobody lowered. On this seed
   *  and the same code that is 230 attributes of 18+ on 1.8.12's data and 277
   *  on 1.8.13's: the best men in the world are better, so they carry more of
   *  the top marks. The ceiling moves by that measured +47; the means above
   *  did not need to (59.09 and 59.02, 56.65 and 56.47, inside their band). */
  const HI18_REF = 265 + 47
  ok(hi18 < HI18_REF && hi18 > 100, `an 18 is rarer, and still exists (${hi18}, under ${HI18_REF})`)
}

console.log(failures() ? `\n${failures()} FAILURES` : '\nGAP PROBE PASSED: the gap is the pace, the top is hard, the world holds')
process.exit(failures() ? 1 : 0)
