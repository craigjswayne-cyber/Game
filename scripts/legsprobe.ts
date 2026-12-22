// Probe: a friendly never wrecks the legs; a league match still can.
//
// Owner, 29 Aug, with a screenshot of his second matchday in a brand-new
// career: fifteen names flagged, most on exactly 44% fit. The path there: he
// watched his opening friendly live, made no substitutions, the league-match
// drain ran every starter to its floor (~22%), and one week of +22 recovery
// landed the whole XV on 44 - a wall of flagged names before the season had
// even started.
//
// The fix is in the friendly branch of finalizeMatch: a pre-season run-out
// banks rhythm and burns legs, but no coach lets it empty the tank, so a
// friendly's condition bottoms out at 48% - one ordinary recovery week puts
// that XV at 70, clear of the 62% rotation flag. (64 was tried first and
// autopilotprobe showed it had quietly bought the sleepwalking manager out
// of his early-season debt; 48 fixes the wall without paying his bills.)
// League rugby is untouched: an unrotated XV still pays for all eighty
// minutes, because the bench mattering is load-bearing design.
//
// Run: npx tsx scripts/legsprobe.ts
import { newGame } from '../src/game/newgame'
import { beginMatch, resolveDecision, stepTick } from '../src/game/matchEngine'
import { processWeekAndAdvance, userFixtureThisWeek } from '../src/game/season'
import { mulberry32 } from '../src/game/rng'
import { ok, done } from './lib/probe'

/** The owner's path: watch the match live, take every interval, never sub. */
const playLiveNoSubs = (g: ReturnType<typeof newGame>, seed: number) => {
  const fx = userFixtureThisWeek(g)!
  const ctx = beginMatch(g, fx, mulberry32(seed), true)
  for (let i = 0; i < 4000; i++) {
    // ANSWER THE TOUCHLINE CALL. A kickable penalty awarded at the death holds
    // the whistle (stepTick: `if (ctx.decision) ctx.heldWhistle = 'FT'`), so
    // full time never blows, finalizeMatch never runs, and NOBODY'S CONDITION
    // IS EVER WRITTEN - which is why this probe read exactly 100% after a
    // friendly and exactly 80% after a league match: the numbers players
    // started the week with, untouched. The engine was right and the harness
    // was driving it wrong; a real manager answers the call and the whistle
    // follows. Other harnesses in here already do this.
    if (ctx.decision) resolveDecision(g, ctx, 'posts')
    const out = stepTick(g, ctx)
    if (ctx.decision) resolveDecision(g, ctx, 'posts')
    if (out === 'HT' || out === 'BRK') { ctx.awaiting = null; continue }
    if (out === 'FT') break
  }
  const mine = ctx.home.teamId === g.userClubId ? ctx.home : ctx.away
  return { fx, xv: mine.lineup.slice(0, 15).filter((x): x is number => x != null) }
}

const g = newGame('northampton', 'Legs', 7)

// ---- 1. the opening friendly, watched, unrotated ---------------------------
{
  const { fx, xv } = playLiveNoSubs(g, 99)
  ok(fx.compId === 'fr', `week ${g.week} is a friendly`)
  const after = xv.map(id => g.players[id]!.cond)
  ok(Math.min(...after) >= 48,
    `no man leaves a friendly under 48% (${Math.round(Math.min(...after))})`)
  ok(Math.min(...after) < 100, 'but the run-out cost something - legs are real')
  const newsBefore = g.news.length
  processWeekAndAdvance(g)
  // ILLNESS IS NOT TIREDNESS (owner, 13 Dec 2026, 11:41: "Test ignores ill
  // players"). The training-ground bug (gossip.ts sicknessSweep, about 4.5% a
  // week) takes 12 to 22 off two to four men. When it lands the week after
  // the friendly it reads as legs that never came back, which is not what
  // this section measures. The men it named are left out; the rest of the XV
  // is held to the same bar as before.
  const ill = new Set<string>()
  for (const n of g.news.slice(newsBefore)) {
    if (!/^news\.wBug\d$/.test(n.k ?? '')) continue
    for (const name of String(n.v?.names ?? '').split(', ')) if (name) ill.add(name)
  }
  const lastName = (id: number) => g.players[id]!.name.split(' ').slice(-1)[0]
  const well = xv.filter(id => !ill.has(lastName(id)))
  if (ill.size) console.log(`  (the training-ground bug hit ${[...ill].join(', ')}; left out of the next two checks)`)
  const next = well.map(id => g.players[id]!.cond)
  ok(well.length >= 11 && Math.min(...next) >= 68,
    `a week later the same XV is fit to pick (${Math.round(Math.min(...next))}%, ${well.length} of ${xv.length} not ill)`)
  ok(well.filter(id => g.players[id]!.cond < 62).length === 0,
    'and nobody is sitting under the rotation flag')
}

// ---- 2. league rugby still charges full price ------------------------------
{
  for (let i = 0; i < 10; i++) {
    const fx = userFixtureThisWeek(g)
    if (fx && fx.compId !== 'fr') break
    processWeekAndAdvance(g)
  }
  const { fx, xv } = playLiveNoSubs(g, 77)
  ok(fx.compId !== 'fr', `week ${g.week} is real rugby (${fx.compId})`)
  const after = xv.map(id => g.players[id]!.cond)
  ok(Math.min(...after) < 48,
    `an unrotated league XV still pays for all eighty (${Math.round(Math.min(...after))}%) - the bench matters`)
}

done('LEGS PROBE', 'friendlies build a season, they do not spend one')
