/**
 * ---- DO THE TACTICS MATTER OVER A SEASON? (1.9.18, from two feedback reports) ----
 *
 * Two real players' reports on 1.9.17, same build, one season each. One watched
 * all 30 matches, made 22 tactics changes and 98 substitutions and finished
 * 19-11, third. The other took 29 instant results, changed tactics twice all
 * season and finished 20-10, third. Two careers prove nothing, but it is the
 * question the owner keeps asking of the match engine: do the manager's
 * decisions change the result?
 *
 * autopilotprobe already answers it for the team sheet. This asks it of the
 * tactics, a season at a time, with the team sheet held equal:
 *
 *   ABSENT   never opens a screen
 *   PICKER   names the strongest XV every week and never touches the tactics
 *   PLANNER  the same XV, and takes the analyst's plan for every club fixture
 *            (the opposition report's first option: dials, the week's prep,
 *            the set-piece call)
 *   WRECKER  the same XV, with every dial thrown to one end, all season
 *
 * PLANNER over PICKER is what engaging with the tactics is worth. PICKER over
 * WRECKER is what getting them badly wrong costs. A measurement, not a gate:
 * it prints the figures and holds only the two tripwires at the bottom.
 *
 * Run: npx vite-node scripts/tacticsimpactprobe.ts            (24 worlds)
 *      SEEDS=60 npx vite-node scripts/tacticsimpactprobe.ts
 */
import { newGame } from '../src/game/newgame'
import { processWeekAndAdvance, userFixtureThisWeek } from '../src/game/season'
import { autoSelect } from '../src/game/matchEngine'
import { SEASON_WEEKS } from '../src/game/model'
import { sortTable } from '../src/game/schedule'
import { applyPlan, planOptions } from '../src/game/oppreport'
import type { GameState, Player } from '../src/game/model'
import { ok, done } from './lib/probe'

const ALL = [9, 777, 101, 55, 2024, 4242, 31337, 8080, 2468, 11, 23, 37, 41, 59, 67, 73, 89, 97,
  103, 107, 109, 113, 127, 131, 137, 139, 149, 151, 157, 163, 167, 173, 179, 181,
  191, 193, 197, 199, 211, 223, 227, 229, 233, 239, 241, 251, 257, 263, 269, 271, 277, 281, 283, 293,
  307, 311, 313, 317, 331, 337]
const SEEDS = ALL.slice(0, Math.min(ALL.length, Number(process.env.SEEDS ?? 24)))
const CLUB = process.env.CLUB ?? 'northampton'
type Mode = 'absent' | 'picker' | 'planner' | 'wrecker'
const MODES: Mode[] = ['absent', 'picker', 'planner', 'wrecker']

function best(state: GameState): (number | null)[] | null {
  const club = state.clubs[state.userClubId]
  const pool = club.players.map(id => state.players[id])
    .filter((p): p is Player => !!p && !p.injury && p.bans === 0 && !p.onLoan && !p.natSquad)
  return pool.length < 23 ? null : autoSelect(state, pool, club.tactic?.split)
}

function season(seed: number, mode: Mode) {
  const g: GameState = newGame(CLUB, 'Tactics', seed)
  const club = g.clubs[g.userClubId]
  let plans = 0, guard = 0
  while (g.week < SEASON_WEEKS && guard++ < SEASON_WEEKS + 5) {
    if (mode !== 'absent') {
      const lu = best(g)
      if (lu) { club.tactic.lineup = lu; club.tactic.userPicked = true }
    }
    if (mode === 'planner') {
      const fx = userFixtureThisWeek(g)
      const opt = fx ? planOptions(g, fx)[0] : undefined
      if (fx && opt) { applyPlan(g, fx, opt); plans++ }
    }
    if (mode === 'wrecker') Object.assign(club.tactic, { style: 100, tempo: 100, kicking: 100, aggression: 100 })
    processWeekAndAdvance(g)
  }
  const comp = Object.values(g.comps).find(c => c.table?.some(r => r.teamId === g.userClubId))!
  const table = sortTable(comp.table)
  const row = table.find(r => r.teamId === g.userClubId)!
  return { pts: row.pts, w: row.w, pos: table.findIndex(r => r.teamId === g.userClubId) + 1, plans }
}

const rows = {} as Record<Mode, ReturnType<typeof season>[]>
for (const m of MODES) rows[m] = []
const t0 = Date.now()
for (const seed of SEEDS) for (const m of MODES) rows[m].push(season(seed, m))
const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length
const sd = (a: number[]) => { const mu = mean(a); return Math.sqrt(mean(a.map(x => (x - mu) ** 2))) }
const pts = (m: Mode) => mean(rows[m].map(r => r.pts))
/** the paired gap a over b, a season, with its standard error */
function gap(a: Mode, b: Mode) {
  const d = rows[a].map((r, i) => r.pts - rows[b][i].pts)
  return { mean: mean(d), se: sd(d) / Math.sqrt(d.length), better: d.filter(x => x > 0).length }
}

console.log(`\n${CLUB}, ${SEEDS.length} worlds, one league season each (${Math.round((Date.now() - t0) / 1000)}s)\n`)
for (const m of MODES) {
  console.log(`  ${m.padEnd(8)} ${pts(m).toFixed(1)} pts, ${mean(rows[m].map(r => r.w)).toFixed(1)} wins, mean place ${mean(rows[m].map(r => r.pos)).toFixed(2)}${m === 'planner' ? `, ${mean(rows[m].map(r => r.plans)).toFixed(0)} plans taken` : ''}`)
}
const say = (label: string, a: Mode, b: Mode) => {
  const x = gap(a, b)
  console.log(`  ${label.padEnd(38)} ${x.mean >= 0 ? '+' : ''}${x.mean.toFixed(1)} pts a season (+/- ${x.se.toFixed(1)}), ahead in ${x.better}/${SEEDS.length} worlds`)
  return x
}
console.log()
say('picking the side (picker - absent)', 'picker', 'absent')
const plan = say('the analyst\'s plan (planner - picker)', 'planner', 'picker')
const wreck = say('every dial at one end (wrecker - picker)', 'wrecker', 'picker')
console.log()

// Tripwires only: a tactics screen that does nothing at all, or a plan that hurts.
ok(plan.mean > -2 * plan.se - 1, `following the analyst does not cost points (${plan.mean.toFixed(1)})`)
ok(Math.abs(wreck.mean) > 1 || Math.abs(plan.mean) > 1, `the tactics reach the table in at least one direction (plan ${plan.mean.toFixed(1)}, wrecked ${wreck.mean.toFixed(1)})`)
done('TACTICS IMPACT PROBE', 'the figures above are the answer')
