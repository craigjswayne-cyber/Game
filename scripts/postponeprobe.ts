/**
 * ---- CALLED OFF, REARRANGED, PLAYED (2.0, src/game/postpone.ts) ----
 *
 * Full seasons in several worlds, played the way bandcheck plays them (the
 * manager's fixture simmed, then the week settled), asserting:
 *
 *   1. the postponement rate is low: about one league fixture in two hundred
 *      across the world (owner: "postponements should be low too"), and
 *      none outside the winter months
 *   2. every postponed fixture is eventually played
 *   3. no club ever has three games in one week
 *   4. no league fixture is left unplayed at the end of the season
 *   5. a match abandoned for lightning before the hour is void and replayed,
 *      and its season numbers are handed back; one abandoned after the hour
 *      stands. Natural storms are counted; one of each is also forced on a
 *      chosen fixture so the rule is tested on every run.
 *
 * Run: npx tsx scripts/postponeprobe.ts
 */
import { newGame } from '../src/game/newgame'
import { processWeekAndAdvance, userFixtureThisWeek, weekRng } from '../src/game/season'
import { simMatch, beginMatch, playHalf } from '../src/game/matchEngine'
import { armStorm } from '../src/game/match/begin'
import { canRearrange, findSlot, rearrange } from '../src/game/postpone'
import { SEASON_WEEKS, type Fixture, type GameState } from '../src/game/model'
import { validateCalendar, type CalWorld } from '../src/game/calendar'
import { nationByCode } from '../src/game/nations'
import { genderOf } from '../src/game/gender'
import { ok, failures } from './lib/probe'

const WORLDS: [string, number, 'm' | 'w'][] = [
  ['bath', 7, 'm'], ['northampton', 9, 'm'], ['leinster', 4242, 'm'], ['clermont', 404, 'm'],
  ['saracens', 11, 'm'], ['glasgow', 23, 'm'], ['w:glosharty', 5, 'w'],
]
const HOME_NATIONS = new Set(['ENG', 'SCO', 'WAL', 'IRE', 'FRA'])

const calWorld = (g: GameState): CalWorld => ({
  gender: genderOf(g), fixtures: g.fixtures, comps: g.comps as unknown as CalWorld['comps'],
  isClub: id => !!g.clubs[id], isNation: id => id === 'LIO' || !!nationByCode(id),
})

let league = 0, leagueHome = 0, pp = 0, ppHome = 0, ppSummer = 0, frozen = 0, water = 0
let unplayedPp = 0, unplayedLeague = 0, three = 0, midweekPp = 0, stormVoid = 0, stormStood = 0, calBad = 0
const byClub = new Map<string, number>()

function threeAWeek(g: GameState): number {
  const n = new Map<string, number>()
  for (const f of g.fixtures) {
    if (f.devSide) continue
    for (const t of [f.homeId, f.awayId]) n.set(`${t}|${f.week}`, (n.get(`${t}|${f.week}`) ?? 0) + 1)
  }
  return [...n.values()].filter(x => x >= 3).length
}

function season(club: string, seed: number, gender: 'm' | 'w') {
  const g = gender === 'w' ? newGame(club, 'Pp', seed, undefined, 'coach', 'w', 'w') : newGame(club, 'Pp', seed)
  const start = g.season
  let seen: Fixture[] = []
  while (g.season === start) {
    const fx = userFixtureThisWeek(g)
    if (fx) simMatch(g, fx, weekRng(g), false)
    three += threeAWeek(g)
    calBad += validateCalendar(calWorld(g)).length
    if (g.week === SEASON_WEEKS) seen = g.fixtures.slice()
    processWeekAndAdvance(g)
  }
  // the season as it stood at its last week (the rollover rebuilds the list)
  for (const f of seen) {
    const comp = g.comps[f.compId]
    if (!comp || comp.type !== 'league' || f.stage) continue
    const country = g.clubs[f.homeId]?.country ?? ''
    league++
    if (HOME_NATIONS.has(country)) leagueHome++
    if (!f.played) unplayedLeague++
    if (f.postponedFrom == null) continue
    if (f.postponedWhy === 'lightning') { stormVoid++; if (!f.played) unplayedPp++; continue }
    pp++
    if (HOME_NATIONS.has(country)) ppHome++
    if (f.postponedFrom < 14 || f.postponedFrom > 36) ppSummer++
    if (f.postponedWhy === 'frozen') frozen++; else water++
    if (f.midweek) midweekPp++
    if (!f.played) unplayedPp++
    byClub.set(f.homeId, (byClub.get(f.homeId) ?? 0) + 1)
  }
  stormStood += seen.filter(f => f.abandonedAt != null).length
}

for (const [c, s, gdr] of WORLDS) season(c, s, gdr)

const rate = pp / league, rateHome = ppHome / Math.max(1, leagueHome)
console.log(`  league fixtures ${league} (UK/Ireland/France ${leagueHome}); postponed ${pp} = ${(rate * 100).toFixed(2)}% ` +
  `(UK/Ireland/France ${ppHome} = ${(rateHome * 100).toFixed(2)}%); frozen ${frozen}, waterlogged ${water}, midweek ${midweekPp}`)
console.log(`  home grounds that lost a game: ${[...byClub].map(([k, n]) => `${k}${n > 1 ? ` x${n}` : ''}`).join(', ') || 'none'}`)
console.log(`  natural storms: ${stormVoid} void and replayed, ${stormStood} abandoned after the hour with the score standing`)
ok(rate >= 0.002 && rate <= 0.009, `postponements are low: ${(rate * 100).toFixed(2)}% of league fixtures (band 0.2-0.9%)`)
ok(rateHome <= 0.012, `UK, Ireland and France: ${(rateHome * 100).toFixed(2)}% (at most 1.2%)`)
ok(ppSummer === 0, `none outside the winter months (${ppSummer})`)
ok(unplayedPp === 0, `every postponed fixture is eventually played (${unplayedPp} left)`)
ok(unplayedLeague === 0, `no league fixture is left unplayed at season end (${unplayedLeague})`)
ok(three === 0, `no club plays three games in a week (${three} club-weeks)`)
ok(calBad === 0, `the calendar holds every rule all season (${calBad} violations)`)

// ---- THE STORM, FORCED ----
function forced(tick: number) {
  const g = newGame('bath', 'Pp', 7)
  let fx: Fixture | undefined
  for (;;) {
    fx = userFixtureThisWeek(g)
    if (g.week >= 6 && fx && g.comps[fx.compId]?.type === 'league' && !fx.stage) break
    if (fx) simMatch(g, fx, weekRng(g), false)
    processWeekAndAdvance(g)
  }
  const fromWeek = fx.week
  const ctx = beginMatch(g, fx, weekRng(g), true)
  ctx.sky!.ticks[tick].lightning = true
  ctx.sky!.abandonTick = tick
  armStorm(g, ctx)
  ctx.assistantSubs = true
  const ids = [...new Set([...ctx.home.lineup, ...ctx.away.lineup])].filter((x): x is number => x != null)
  const before = new Map(ids.map(id => [id, JSON.stringify(g.players[id].stats)]))
  const table0 = JSON.stringify(g.comps[fx.compId].table)
  playHalf(g, ctx)
  playHalf(g, ctx)
  return { g, fx, ctx, fromWeek, ids, before, table0 }
}
{
  const { g, fx, ctx, fromWeek, ids, before } = forced(6)
  ok(ctx.seg === 3 && ctx.abandoned != null && ctx.abandoned < 60, `forced storm at tick 6: play stops at ${ctx.abandoned}'`)
  ok(!fx.played && fx.week > fromWeek && fx.postponedFrom === fromWeek && fx.postponedWhy === 'lightning',
    `void under the hour: not played, moved from week ${fromWeek} to ${fx.week}${fx.midweek ? ' (midweek)' : ''}`)
  ok(ids.every(id => JSON.stringify(g.players[id].stats) === before.get(id)), 'void: every man\'s season numbers are handed back')
  ok(g.news.some(n => n.k === 'news.postponed' && n.v?.why_k === 'news.ppStorm'), 'void: the manager is told in the inbox')
  ok(ctx.events.some(e => e.k === 'comm.skyAbandonVoid'), 'void: the commentary says so')
  const id = fx.id
  processWeekAndAdvance(g)
  const tableAfter = g.comps[fx.compId].table.find(r => r.teamId === g.userClubId)!.p
  const want = g.fixtures.filter(f => f.compId === fx.compId && f.played && !f.stage && (f.homeId === g.userClubId || f.awayId === g.userClubId)).length
  ok(tableAfter === want, `void: the table counts only games played (${tableAfter} = ${want})`)
  while (g.week <= fx.week && g.season === 0) {
    const u = userFixtureThisWeek(g)
    if (u) simMatch(g, u, weekRng(g), false)
    processWeekAndAdvance(g)
  }
  const replay = g.fixtures.find(f => f.id === id)
  ok(!!replay?.played && !!replay.tableApplied, `void: the replay is played in week ${replay?.week} and tabled`)
}
{
  const { g, fx, ctx } = forced(16)
  ok(ctx.abandoned != null && ctx.abandoned >= 60 && fx.played && fx.abandonedAt === ctx.abandoned,
    `forced storm at tick 16: abandoned at ${ctx.abandoned}', the score stands (${fx.homeScore}-${fx.awayScore})`)
  ok(ctx.events.some(e => e.k === 'comm.skyAbandonStands'), 'standing: the commentary says so')
  void g
}

// ---- A MIDWEEK REARRANGEMENT, FORCED (two games in one week) ----
{
  // a Championship club: its league ends in week 37, so a game lost in
  // week 35 has no free Saturday left and goes in midweek
  const g = newGame('caldy', 'Pp', 7)
  let moved: Fixture | undefined
  while (g.season === 0 && g.week < 39) {
    const fx = userFixtureThisWeek(g)
    if (!moved && fx && g.week >= 30 && canRearrange(g, fx)) {
      const slot = findSlot(g, fx)
      if (slot?.midweek && rearrange(g, fx, 'waterlogged')) moved = fx
    }
    const u = userFixtureThisWeek(g)
    if (u) simMatch(g, u, weekRng(g), false)
    processWeekAndAdvance(g)
  }
  ok(!!moved, `forced: a late-season postponement goes in as a midweek game (week ${moved?.postponedFrom} to ${moved?.week})`)
  ok(!!moved?.played && !!moved.tableApplied, 'forced: the midweek game is played and tabled')
  ok(g.news.some(n => n.k === 'news.ppPlayed'), 'forced: the manager hears how the assistant\'s midweek game went')
  ok(threeAWeek(g) === 0 && validateCalendar(calWorld(g)).length === 0, 'forced: still no club with three games a week, and the calendar holds')
}

if (failures() > 0) { console.log(`\nPOSTPONE PROBE FAILED: ${failures()}`); process.exit(1) }
console.log('\nPOSTPONE PROBE PASSED')
