/**
 * ---- DOES THE SQUAD'S MOOD REACH THE TABLE? (1.9.18) ----
 *
 * Owner, 1 Dec 2026: "I want to also make sure the mood of players impacts the
 * squad and games. Need to make sure its a challenge to balance everything."
 *
 * The engine reads the starting XV's average morale as up to about 3% either
 * way on attack and defence (match/setup.ts), plus the kicker's nerve. This
 * asks what that is worth over a league season, with the team sheet held
 * equal (the strongest XV every week) and the mood the only thing changed:
 *
 *   SOUR    every first-team man's morale pinned at 3 before each week
 *   FREE    morale left to run as the game runs it
 *   HAPPY   pinned at 9
 *   AUTO    morale left to run, and the team sheet left to the game, which
 *           rotates: the manager who never freezes anybody out
 *
 * FREE also reports where a season's mood sits when nobody manages it: the
 * squad's average, how many men spend a week unsettled (4.5 or under), and
 * how many ask to leave, over their minutes (gametime.ts) or over their mood
 * (restless.ts, 1.9.18). That is the "is it a challenge" half of the question.
 * FREE names the same XV every week, so it is the manager who rotates nobody;
 * AUTO is the one who rotates. The letters should land on the first.
 *
 * A measurement: it prints the figures and holds one tripwire.
 *
 * Run: npx vite-node scripts/moodimpactprobe.ts        (16 worlds)
 */
import { newGame } from '../src/game/newgame'
import { processWeekAndAdvance } from '../src/game/season'
import { autoSelect } from '../src/game/matchEngine'
import { SEASON_WEEKS } from '../src/game/model'
import { sortTable } from '../src/game/schedule'
import type { GameState, Player } from '../src/game/model'
import { ok, done } from './lib/probe'

const ALL = [9, 777, 101, 55, 2024, 4242, 31337, 8080, 2468, 11, 23, 37, 41, 59, 67, 73, 89, 97,
  103, 107, 109, 113, 127, 131, 137, 139, 149, 151, 157, 163]
const SEEDS = ALL.slice(0, Math.min(ALL.length, Number(process.env.SEEDS ?? 16)))
const CLUB = process.env.CLUB ?? 'northampton'
type Mode = 'sour' | 'free' | 'happy' | 'auto'
const MODES = (process.env.MODES ?? 'sour,free,happy,auto').split(',') as Mode[]
const PIN: Record<Mode, number | null> = { sour: 3, free: null, happy: 9, auto: null }

function season(seed: number, mode: Mode) {
  const g: GameState = newGame(CLUB, 'Mood', seed)
  const club = g.clubs[g.userClubId]
  const seniors = () => club.players.map(id => g.players[id]).filter((p): p is Player => !!p && !p.acad && !p.onLoan)
  let guard = 0, weeks = 0, moodSum = 0
  const low = new Set<number>(), asked = new Set<number>()
  while (g.week < SEASON_WEEKS && guard++ < SEASON_WEEKS + 5) {
    const pool = seniors().filter(p => !p.injury && p.bans === 0 && !p.natSquad)
    if (mode !== 'auto' && pool.length >= 23) { club.tactic.lineup = autoSelect(g, pool, club.tactic?.split); club.tactic.userPicked = true }
    const pin = PIN[mode]
    if (pin != null) for (const p of seniors()) p.morale = pin
    processWeekAndAdvance(g)
    const s = seniors()
    moodSum += s.reduce((a, p) => a + p.morale, 0) / s.length; weeks++
    for (const p of s) { if (p.morale <= 4.5) low.add(p.id); if ((p.wantsOut ?? 0) > 0) asked.add(p.id) }
  }
  const comp = Object.values(g.comps).find(c => c.table?.some(r => r.teamId === g.userClubId))!
  const table = sortTable(comp.table)
  const row = table.find(r => r.teamId === g.userClubId)!
  const told = (k: string) => g.news.filter(n => n.k === k).length
  return {
    pts: row.pts, w: row.w, pos: table.findIndex(r => r.teamId === g.userClubId) + 1, mood: moodSum / weeks, low: low.size, asked: asked.size,
    overMinutes: told('news.transferRequest'), overMood: told('news.moodRequest'), spread: told('news.sourSpreads'),
  }
}

const rows = {} as Record<Mode, ReturnType<typeof season>[]>
for (const m of MODES) rows[m] = []
const t0 = Date.now()
for (const seed of SEEDS) for (const m of MODES) rows[m].push(season(seed, m))
const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length
const sd = (a: number[]) => { const mu = mean(a); return Math.sqrt(mean(a.map(x => (x - mu) ** 2))) }
function gap(a: Mode, b: Mode) {
  const d = rows[a].map((r, i) => r.pts - rows[b][i].pts)
  return { mean: mean(d), se: sd(d) / Math.sqrt(d.length), better: d.filter(x => x > 0).length }
}

console.log(`\n${CLUB}, ${SEEDS.length} worlds, one league season each, best XV every week (${Math.round((Date.now() - t0) / 1000)}s)\n`)
for (const m of MODES) {
  console.log(`  ${m.padEnd(6)} ${mean(rows[m].map(r => r.pts)).toFixed(1)} pts, ${mean(rows[m].map(r => r.w)).toFixed(1)} wins, mean place ${mean(rows[m].map(r => r.pos)).toFixed(2)}`)
}
console.log()
for (const m of MODES.filter(x => PIN[x] == null)) {
  const f = rows[m]
  console.log(`  ${m}: squad mood averages ${mean(f.map(r => r.mood)).toFixed(1)} of 10; ${mean(f.map(r => r.low)).toFixed(1)} men a season spend a week unsettled; letters over minutes ${mean(f.map(r => r.overMinutes)).toFixed(1)}, over mood ${mean(f.map(r => r.overMood)).toFixed(1)}; a sour mood reached friends ${mean(f.map(r => r.spread)).toFixed(1)} times`)
}
console.log()
const say = (label: string, a: Mode, b: Mode) => {
  const x = gap(a, b)
  console.log(`  ${label.padEnd(30)} ${x.mean >= 0 ? '+' : ''}${x.mean.toFixed(1)} pts a season (+/- ${x.se.toFixed(1)}), ahead in ${x.better}/${SEEDS.length} worlds`)
  return x
}
const has = (...ms: Mode[]) => ms.every(m => MODES.includes(m))
if (has('happy', 'sour')) {
  const span = say('happy room over sour room', 'happy', 'sour')
  ok(span.mean > 0, `a happy room finishes above a sour one (${span.mean.toFixed(1)})`)
}
if (has('happy', 'free')) say('happy room over left alone', 'happy', 'free')
if (has('sour', 'free')) say('sour room against left alone', 'sour', 'free')
if (has('auto', 'free')) say('best XV every week over rotating', 'free', 'auto')
console.log()
done('MOOD IMPACT PROBE', 'the figures above are the answer')
