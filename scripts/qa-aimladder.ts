/**
 * QA 2.0: does the board's target vary inside a league the way the owner
 * asked (6 Dec 2026: "winners, finalists, top 4, top 6, stay clear of
 * relegation")? chairman.ts aimLadder builds each league's rungs; chooseAim
 * picks one per club. This prints every league's ladder and every club's
 * standing and target on day one, and flags a league where more than half
 * the clubs are only asked to survive, or where a club that stands in the
 * top half on paper is only asked to survive.
 *
 * Run: npx vite-node scripts/qa-aimladder.ts
 */
import { newGame } from '../src/game/newgame'
import { aimLadder, chooseAim, standingPlace } from '../src/game/chairman'
import { ok, done } from './lib/probe'

for (const [club, gender] of [['bath', 'm'], ['w:bathw', 'w']] as const) {
  const g = newGame(club, 'QA', 199790099, undefined, 'coach', gender)
  const leagues = Object.values(g.comps).filter(c => c.type === 'league' && Object.values(g.clubs).some(k => k.leagueId === c.id && k.players.length))
  for (const lg of leagues) {
    const L = aimLadder(g, lg.id)
    const clubs = Object.values(g.clubs).filter(c => c.leagueId === lg.id && c.players.length)
    const n = clubs.length
    const rows = clubs.map(c => ({ c, at: standingPlace(g, c.id), aim: chooseAim(g, c.id) })).sort((a, b) => a.at - b.at)
    const survive = rows.filter(r => r.aim.rung === 'survive')
    const topHalf = survive.filter(r => r.at <= n / 2)
    console.log(`${lg.id.padEnd(8)} ${String(n).padStart(2)} clubs  ladder ${L.map(r => `${r.rung}@${r.pos}`).join(' ')}`)
    console.log(`         ${rows.map(r => `${r.c.short} ${r.at.toFixed(1)}:${r.aim.rung}`).join(' | ')}`)
    ok(survive.length <= Math.ceil(n / 2), `${lg.id}: at most half the league is only asked to survive (${survive.length} of ${n})`)
    ok(!topHalf.length, `${lg.id}: no club standing in the top half on paper is only asked to survive${topHalf.length ? ` (${topHalf.map(r => `${r.c.short} ${r.at.toFixed(1)}`).join(', ')})` : ''}`)
  }
}
done('QA AIM LADDER', 'every league asks for a spread of targets')
