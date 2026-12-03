// Probe: development is earned, and the world's average is untouched.
//
// User: "there should be more wonderkids in academy's but whether they get
// better or not is down to the facilities, coaching, mentorship and work
// ethics." The annual growth roll in rollover.agePlayers is scaled by
// devFactor, and this pins the two properties that matter:
//
//   THE INPUTS PULL THE RIGHT WAY. A Professional outgrows a Mercenary in the
//   same shirt; a level-5 estate outgrows a tin shack; a mentored kid at the
//   user's club outgrows an unmentored twin.
//
//   THE WORLD MEAN STAYS PUT. Every dial here is a redistribution, not a
//   handout: the average devFactor across a fresh world must sit on 1.0, or
//   the whole world inflates (or deflates) a little every season and the
//   simtest bands drift for a reason nobody can find. Measured before/after
//   on two seeds when this shipped: 11.148 vs 11.108 mean 2-season u22
//   growth, inside seed noise.
import { newGame } from '../src/game/newgame'
import { devFactor } from '../src/game/rollover'
import { absWeek, type Player } from '../src/game/model'
import { ok, done } from './lib/probe'

const g = newGame('northampton', 'Growth', 9)

// ---- the world mean sits on 1.0 --------------------------------------------
{
  const all = Object.values(g.players)
  const mean = all.reduce((s, p) => s + devFactor(g, p), 0) / all.length
  console.log(`  mean devFactor across ${all.length} players: ${mean.toFixed(4)}`)
  // 0.025, NOT 0.02, SINCE 1.9.19. The dials did not move; the world did. The
  // Welsh Super Division is ten third-tier clubs (650 players) who grow at
  // National One's rate (0.839 against its 0.829), and a world with more of
  // its men at small clubs has a lower average: 0.9892 without them, 0.9772
  // with. A dial that hands out growth would still move this by more.
  ok(Math.abs(mean - 1) < 0.025, `the world average is centred on 1.0 (${mean.toFixed(4)})`)
}

// ---- the inputs pull the right way ------------------------------------------
{
  const base = Object.values(g.players).find(p => p.clubId && p.clubId !== g.userClubId)!
  const at = (over: Partial<Player>, clubId?: string) =>
    devFactor(g, { ...base, ...over, clubId: clubId ?? base.clubId } as Player)

  const pro = at({ pers: 'Professional' })
  const merc = at({ pers: 'Mercenary' })
  ok(pro > merc, `work ethic counts: Professional ${pro.toFixed(3)} > Mercenary ${merc.toFixed(3)}`)

  // same man, two estates: rank every club by paddock+gym and compare the ends
  const clubs = Object.values(g.clubs)
    .sort((a, b) => ((a.facilities?.paddock ?? 0) + (a.facilities?.gym ?? 0)) - ((b.facilities?.paddock ?? 0) + (b.facilities?.gym ?? 0)))
  const shack = at({ pers: 'Loyal' }, clubs[0].id)
  const palace = at({ pers: 'Loyal' }, clubs[clubs.length - 1].id)
  ok(palace > shack, `facilities count: best estate ${palace.toFixed(3)} > worst ${shack.toFixed(3)}`)

  // a mentored kid at the user's club beats his unmentored twin
  const kid = Object.values(g.players).find(p => p.clubId === g.userClubId && p.age <= 20)!
  const senior = Object.values(g.players).find(p => p.clubId === g.userClubId && p.pers === 'Leader' && p.age >= 27)
    ?? Object.values(g.players).find(p => p.clubId === g.userClubId && p.age >= 27)!
  const before = devFactor(g, kid)
  // 1.8.2: the summer term grows with the relationship (mentoring.mentorBond),
  // so a pairing made this week adds nothing yet and one a season old counts
  g.mentors = [...(g.mentors ?? []), { kid: kid.id, senior: senior.id, since: absWeek(g.season, g.week) }]
  const fresh = devFactor(g, kid)
  g.mentors = g.mentors.map(mp => mp.kid === kid.id ? { ...mp, since: absWeek(g.season, g.week) - 30 } : mp)
  const after = devFactor(g, kid)
  ok(after > before, `mentoring counts: paired ${after.toFixed(3)} > alone ${before.toFixed(3)}`)
  ok(fresh < after && fresh - before < (after - before) * 0.2, `but it grows: a new pairing ${fresh.toFixed(3)}, thirty weeks on ${after.toFixed(3)}`)
  g.mentors = g.mentors.filter(mp => mp.kid !== kid.id)

  // clamps: nothing escapes the band however the inputs stack
  const lo = at({ pers: 'Mercenary' }, clubs[0].id)
  const hi = at({ pers: 'Professional' }, clubs[clubs.length - 1].id)
  ok(lo >= 0.65 && hi <= 1.4, `the band holds (${lo.toFixed(3)}..${hi.toFixed(3)} within 0.65..1.4)`)

  // ---- the academy slope is steeper (17D) -----------------------------------
  // User: "academy players should improve quickly in good facilities, better
  // facilities mean they improve faster." Same kid, tin shack vs palace: the
  // palace must be worth at least 1.7x. The old 0.07 slope managed 1.4x,
  // which read as a rounding error across a season. Measured mean-neutral
  // across two seeds when the 0.14 slope shipped: 5.980/5.970 before,
  // 5.977/5.960 after, one season of world academy growth.
  const acadRank = Object.values(g.clubs).sort((a, b) =>
    ((a.facilities?.paddock ?? 0) + (a.facilities?.gym ?? 0) + (a.facilities?.academy ?? 0)) -
    ((b.facilities?.paddock ?? 0) + (b.facilities?.gym ?? 0) + (b.facilities?.academy ?? 0)))
  const kidShack = at({ pers: 'Loyal', acad: true }, acadRank[0].id)
  const kidPalace = at({ pers: 'Loyal', acad: true }, acadRank[acadRank.length - 1].id)
  ok(kidPalace / kidShack >= 1.7,
    `an academy palace is worth 1.7x a tin shack to a kid (${kidPalace.toFixed(3)} vs ${kidShack.toFixed(3)} = ${(kidPalace / kidShack).toFixed(2)}x)`)
  ok(kidPalace <= 1.65 && kidShack >= 0.6, `and the academy band holds (${kidShack.toFixed(3)}..${kidPalace.toFixed(3)} within 0.6..1.65)`)
  ok(hi <= 1.4, `while a senior at the same palace is priced as before (${hi.toFixed(3)})`)
}

done('GROWTH PROBE', 'development follows the inputs and the world mean stays put', { exit: true })
