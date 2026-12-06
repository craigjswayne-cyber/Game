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
 *   5. no lightning anywhere (owner, 6 Dec 2026: "Pull that lightning
 *      feature"): every match is played to eighty minutes, and a save from a
 *      2.0 build that had it is tidied on load (save.ts migrateLightning)
 *
 * Run: npx tsx scripts/postponeprobe.ts
 */
import { newGame } from '../src/game/newgame'
import { processWeekAndAdvance, userFixtureThisWeek, weekRng } from '../src/game/season'
import { simMatch } from '../src/game/matchEngine'
import { migrate } from '../src/game/save'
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
let unplayedPp = 0, unplayedLeague = 0, three = 0, midweekPp = 0, calBad = 0, shortMatch = 0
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
    pp++
    if (HOME_NATIONS.has(country)) ppHome++
    if (f.postponedFrom < 14 || f.postponedFrom > 36) ppSummer++
    if (f.postponedWhy === 'frozen') frozen++; else water++
    if (f.midweek) midweekPp++
    if (!f.played) unplayedPp++
    byClub.set(f.homeId, (byClub.get(f.homeId) ?? 0) + 1)
  }
  // every match is played to the end: nothing in the world stops one early
  shortMatch += seen.filter(f => f.played && Array.isArray(f.events) && f.events.some(e => e.type === 'FT' && e.min < 80)).length
}

for (const [c, s, gdr] of WORLDS) season(c, s, gdr)

const rate = pp / league, rateHome = ppHome / Math.max(1, leagueHome)
console.log(`  league fixtures ${league} (UK/Ireland/France ${leagueHome}); postponed ${pp} = ${(rate * 100).toFixed(2)}% ` +
  `(UK/Ireland/France ${ppHome} = ${(rateHome * 100).toFixed(2)}%); frozen ${frozen}, waterlogged ${water}, midweek ${midweekPp}`)
console.log(`  home grounds that lost a game: ${[...byClub].map(([k, n]) => `${k}${n > 1 ? ` x${n}` : ''}`).join(', ') || 'none'}`)
ok(rate >= 0.002 && rate <= 0.009, `postponements are low: ${(rate * 100).toFixed(2)}% of league fixtures (band 0.2-0.9%)`)
ok(rateHome <= 0.012, `UK, Ireland and France: ${(rateHome * 100).toFixed(2)}% (at most 1.2%)`)
ok(ppSummer === 0, `none outside the winter months (${ppSummer})`)
ok(unplayedPp === 0, `every postponed fixture is eventually played (${unplayedPp} left)`)
ok(unplayedLeague === 0, `no league fixture is left unplayed at season end (${unplayedLeague})`)
ok(three === 0, `no club plays three games in a week (${three} club-weeks)`)
ok(calBad === 0, `the calendar holds every rule all season (${calBad} violations)`)
ok(shortMatch === 0, `no match is stopped before eighty minutes (${shortMatch})`)

// ---- AN OLD 2.0 SAVE WITH A STORM IN IT ----
{
  const g = newGame('bath', 'Pp', 7)
  const [a, b] = g.fixtures.filter(f => g.comps[f.compId]?.type === 'league' && !f.stage)
  const oldA = a as unknown as Record<string, unknown>, oldB = b as unknown as Record<string, unknown>
  oldA.postponedFrom = a.week; oldA.postponedWhy = 'lightning'
  oldB.abandonedAt = 64
  b.events = [{ min: 64, type: 'SUB', k: 'comm.skyAbandonStands', text: 'x' } as unknown as NonNullable<Fixture['events']>[number]]
  const v = { home: 'BAT', away: 'SAR', why_k: 'news.ppStorm', mid_k: 'news.ppWeekend' }
  g.news.push({ id: g.nextId++, week: g.week, season: g.season, type: 'general', read: false, subject: 's', body: 'b', k: 'news.postponed', v })
  const m = migrate(JSON.parse(JSON.stringify(g)) as GameState)
  const ma = m.fixtures.find(f => f.id === a.id)!, mb = m.fixtures.find(f => f.id === b.id)! as unknown as Record<string, unknown>
  ok(ma.postponedWhy === undefined && ma.postponedFrom === a.week, 'old save: a storm-voided fixture stays rearranged, with no lightning reason')
  ok(mb.abandonedAt === undefined && (mb.events as unknown[]).length === 0, 'old save: the abandonment minute and the storm\'s commentary are gone')
  const n = m.news.find(x => x.k === 'news.postponed')
  ok(n?.v?.why_k === 'news.ppWeather' && !/lightning/i.test(n.body), `old save: the inbox line now reads "${n?.body}"`)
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
  // the assistant's Wednesday counts for the club (season.ts, review I-3): the
  // tenure's book holds every competitive game the club played, midweek too
  const ten = g.hist?.tenures?.find(t => t.clubId === g.userClubId && t.to == null)
  const booked = ten ? ten.w + ten.d + ten.l : -1
  const playedHere = g.fixtures.filter(f => f.played && f.compId !== 'fr' && !f.devSide && (f.homeId === g.userClubId || f.awayId === g.userClubId)).length
  ok(booked === playedHere, `forced: the club's book counts the midweek game too (${booked} booked, ${playedHere} played)`)
  ok(threeAWeek(g) === 0 && validateCalendar(calWorld(g)).length === 0, 'forced: still no club with three games a week, and the calendar holds')
}

if (failures() > 0) { console.log(`\nPOSTPONE PROBE FAILED: ${failures()}`); process.exit(1) }
console.log('\nPOSTPONE PROBE PASSED')
