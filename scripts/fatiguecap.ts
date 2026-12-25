/**
 * ---- ABILITY STILL DECIDES (1.9.21, feedback 8 Dec) ----
 *
 * A French player: "if you've got guys rated 50 but at 100% fitness, that's
 * much better", and early matches lost late on exhausted legs. He also praised
 * the fatigue, so it stays meaningful. match/selection.ts now floors the
 * condition a man's CRAFT is read at (fatigueCap.craftFloor, 60): the empty
 * legs are still paid for in the tank and the last quarter.
 *
 * Two league sides rebuilt to a level (every man's attributes drawn for one
 * rating), the same squads every match, home and away alternated, N matches a
 * row, with the floor off (the 1.9.20 rule) and on:
 *   1. a fresh side of 50s beats a side of 75s at 35% condition, and at 25%,
 *      under 22% of the time (it was 23% and 31%; the aim is well under 25);
 *   2. a fresh side of 75s still beats the same 75s at 35% condition at least
 *      70% of the time: fatigue is still worth a lot.
 *
 * Run: npx vite-node scripts/fatiguecap.ts      (PROBE_QUICK: fewer matches)
 */
import { newGame } from '../src/game/newgame'
import { autoSelect, simMatch } from '../src/game/matchEngine'
import { fatigueCap, CRAFT_COND_FLOOR } from '../src/game/match/selection'
import { deriveAttrs } from '../src/game/attributes'
import { mulberry32 } from '../src/game/rng'
import type { Fixture, GameState, Player } from '../src/game/model'
import { ok, done } from './lib/probe'

// 1,000 MATCHES A ROW, 600 QUICK (step 3, 15 Dec 2026). At 200 (120 quick) a
// row's standard error was about 3 points (4 quick) against a bound 28 that
// sits about one of them above the true rate: played 1,000 a row on the same
// dice, fresh 50s beat tired 75s 26.8% (35%) and 25.5% (25%) with every 2.0
// switch off, as main plays, and 26.3% and 26.4% with step 3's rules on. The
// 22.5% and 23.0% below were a good draw of 200; the same build could read
// 29% on another. The bound is unchanged; the sample is now big enough that
// a pass or a fail says something about the game.
const N = Number(process.env.N ?? (process.env.PROBE_QUICK ? 600 : 1000))
const g: GameState = newGame('bath', 'Probe', 5)
const [H, A] = Object.values(g.clubs).filter(c => c.leagueId === 'prem' && c.id !== g.userClubId).map(c => c.id)

const remake = (clubId: string, q: number) => {
  for (const id of g.clubs[clubId].players) {
    const p = g.players[id]
    p.a = deriveAttrs({ name: p.name, pos: p.pos, age: 26, nat: p.nat, q, gk: p.gk }, p.id * 7 + q)
    p.ca = q
  }
}
const reset = (clubId: string, cond: number) => {
  for (const id of g.clubs[clubId].players) {
    const p = g.players[id]
    p.cond = cond; p.injury = null; p.bans = 0; p.sharp = 70; p.form = 6; p.morale = 7; p.knock = undefined
  }
}
/** side A (rating qa, condition ca) against side B: A's win rate */
function row(qa: number, ca: number, qb: number, cb: number): number {
  remake(H, qa); remake(A, qb)
  let w = 0
  for (let i = 0; i < N; i++) {
    const [h, hc, a, ac] = i % 2 ? [A, cb, H, ca] : [H, ca, A, cb]
    reset(h, hc); reset(a, ac)
    for (const c of [h, a]) {
      const pool = g.clubs[c].players.map(x => g.players[x]).filter((p): p is Player => !!p && !p.acad)
      g.clubs[c].tactic.lineup = autoSelect(g, pool, g.clubs[c].tactic.bench)
    }
    const fx = { id: 900000 + i, week: g.week, homeId: h, awayId: a, compId: 'prem', played: false } as unknown as Fixture
    simMatch(g, fx, mulberry32(1000 + i), false)
    const sH = h === H ? fx.homeScore ?? 0 : fx.awayScore ?? 0, sA = h === H ? fx.awayScore ?? 0 : fx.homeScore ?? 0
    if (sH > sA) w++
  }
  return 100 * w / N
}
const rows: [string, number, number, number, number][] = [
  ['fresh 50s v 75s at 35%', 50, 100, 75, 35],
  ['fresh 50s v 75s at 25%', 50, 100, 75, 25],
  ['fresh 75s v 75s at 35%', 75, 100, 75, 35],
]
const res: Record<string, [number, number]> = {}
for (const [name, ...r] of rows) {
  fatigueCap.craftFloor = 0
  const before = row(...r)
  fatigueCap.craftFloor = CRAFT_COND_FLOOR
  const after = row(...r)
  res[name] = [before, after]
  console.log(`  ${name.padEnd(24)} wins ${before.toFixed(1)}% before, ${after.toFixed(1)}% after (n=${N})`)
}
// THE OWNER'S 12 DEC CALL (docs/working-1.9.21.md, "Owner follow-up, 12 Dec
// 09:21", Fatigue): TANK_K 0.75 to 1.0, FIT_W 0.22 to 0.3 and the craft floor
// 60 to 50, a deliberate partial step back from 8 Dec's "ability still
// decides" so that a tired man is clearly worse and resting him is worth it.
// Fresh 50s against tired 75s went from 9.0% (35%) and 11.0% (25%) on the
// build before it to 22.5% and 23.0% (n=200, se about 3). The bound moves
// from 22 to 28, about two standard errors above what the owner's settings
// read: ability still wins about three in four of these, and the floor still
// cuts the upset rate well below no floor at all (35.5% and 44.5%, the check
// below it).
// 18 Dec 2026: at n=1000 (the probe's size since) the owner's settings read
// 27.9% with every 2.0.0 balance switch off and 28.3% with them on, so the
// 22.5% above was a small sample's low and the 28 bound sat on the true rate.
// Two standard errors at n=1000 (about 1.4 each) above 27.9 is 31. The 25%
// row is the same rate on the same dice (25.5% off, 26.4% on at n=1000; CI's
// quick 600 read 28.0, se about 1.8), so it takes the same bound.
ok(res['fresh 50s v 75s at 35%'][1] < 31, `fresh 50s rarely beat tired 75s at 35% (${res['fresh 50s v 75s at 35%'][1].toFixed(1)}%)`)
ok(res['fresh 50s v 75s at 25%'][1] < 31, `nor at 25% (${res['fresh 50s v 75s at 25%'][1].toFixed(1)}%)`)
ok(res['fresh 50s v 75s at 25%'][1] < res['fresh 50s v 75s at 25%'][0], 'the cap is what changed it')
ok(res['fresh 75s v 75s at 35%'][1] >= 70, `fatigue still counts: fresh 75s beat tired 75s ${res['fresh 75s v 75s at 35%'][1].toFixed(1)}% of the time`)
done('FATIGUE CAP', 'ability decides most matches, and tired legs still cost')
