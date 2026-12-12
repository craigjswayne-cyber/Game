/**
 * ---- THE BOARD'S TARGET: ONE LADDER, ONE READER (2.0, owner 6 Dec 2026) ----
 *
 * "It should vary - winners, finalists, top 4, top 6, stay clear of
 * relegation." This holds chairman.ts boardTarget to that:
 *
 *   1. every league's ladder follows its own format: a final only where the
 *      league has play-offs, the play-off rung at the league's own number of
 *      places, "relegation" only where a club goes down
 *   2. the targets vary across a world, and every rung is set somewhere
 *   3. the season's target holds: a reputation that moves mid-season does not
 *      move it, and the next season sets it again
 *   4. the board, the desk and the chairman read the same target; the
 *      ambitious chairman's wish is one rung above it
 *   5. a save from before the ladder loads with the nearest rung to the aim
 *      it was playing to, and its letters name rungs that exist
 *
 * Run: npx vite-node scripts/boardtargetprobe.ts
 */
import { newGame } from '../src/game/newgame'
import { migrate } from '../src/game/save'
import { RELEGATES, type GameState } from '../src/game/model'
import { aimLadder, aimMet, boardTarget, chooseAim, legacyAimPos, nearestRung, setSeasonAim } from '../src/game/chairman'
import { buildDesk } from '../src/game/desk'
import { tIn } from '../src/game/i18n'
import { ok, done } from './lib/probe'

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T

const g = newGame('bath', 'Target', 6122)
const leagues = Object.values(g.comps).filter(c => c.type === 'league' && Object.values(g.clubs).some(k => k.leagueId === c.id))

// ---- 1. the ladder is the league's own ----
console.log('--- every league\'s ladder')
for (const c of leagues) {
  const L = aimLadder(g, c.id)
  const n = c.table.length, p = c.playoffTeams
  console.log(`  ${c.id.padEnd(9)} ${String(n).padStart(2)} clubs, play-offs ${p}: ${L.map(r => `${r.rung}@${r.pos}`).join('  ')}`)
  // three to seven: the owner's five, plus a top half and one "top ten" style
  // rung where a big league would otherwise jump from the play-offs to
  // survival (QA, 6 Dec 2026)
  ok(L.length >= 3 && L.length <= 7, `${c.id}: three to seven rungs (${L.length})`)
  ok(L.length < 2 || L.at(-1)!.pos - L.at(-2)!.pos <= Math.max(4, Math.ceil(n / 3)), `${c.id}: no gap of more than a third of the league above survival`)
  ok(L.every((r, i) => i === 0 || r.pos > L[i - 1].pos), `${c.id}: each rung asks for less than the one above it`)
  ok(L[0].rung === 'win' && L.at(-1)!.rung === 'survive' && L.at(-1)!.pos === n - 1, `${c.id}: the league at the top, one off the foot at the bottom`)
  ok(L.some(r => r.rung === 'final') === p >= 2, `${c.id}: a final rung only where there is a final`)
  ok(p <= 2 ? !L.some(r => r.rung === 'playoffs') : L.find(r => r.rung === 'playoffs')?.pos === p, `${c.id}: the play-off rung is the league's own ${p} places`)
  ok((L.at(-1)!.text === 'arc.aimSurvive') === RELEGATES.includes(c.id), `${c.id}: "relegation" only where a club goes down`)
  ok(L.every(r => tIn('en', r.text) !== r.text && tIn('ja', r.text) !== r.text), `${c.id}: every rung has words`)
}

// ---- 2. the targets vary ----
console.log('--- the targets across a world')
const tally: Record<string, number> = {}
for (const club of Object.values(g.clubs)) {
  if (!club.players.length || !leagues.some(c => c.id === club.leagueId)) continue
  const a = chooseAim(g, club.id)
  tally[a.rung] = (tally[a.rung] ?? 0) + 1
}
console.log(`  ${JSON.stringify(tally)}`)
for (const r of ['win', 'final', 'playoffs', 'top4', 'top6', 'survive']) ok((tally[r] ?? 0) > 0, `some board asks its club to ${tIn('en', aimLadder(g, r === 'playoffs' || r === 'final' ? 'prem' : r === 'top4' ? 'top14' : 'prem').find(x => x.rung === r)?.text ?? r)} (${tally[r] ?? 0})`)
ok(Object.entries(tally).some(([r, k]) => /^top(half|\d+)$/.test(r) && r !== 'top4' && r !== 'top6' && k > 0), 'some board asks for a mid-table finish (top half, top ten and the like)')
const prem = Object.values(g.clubs).filter(c => c.leagueId === 'prem')
const premRungs = new Set(prem.map(c => chooseAim(g, c.id).rung))
ok(premRungs.size >= 3, `the Premier Division alone asks for ${premRungs.size} different things (${[...premRungs].join(', ')})`)
const top = [...prem].sort((a, b) => b.rep - a.rep)[0], foot = [...prem].sort((a, b) => a.rep - b.rep)[0]
ok(chooseAim(g, top.id).pos < chooseAim(g, foot.id).pos, `the biggest club is asked for more than the smallest (${top.short} ${chooseAim(g, top.id).rung}, ${foot.short} ${chooseAim(g, foot.id).rung})`)

// ---- 3. the season's target holds ----
console.log('--- the season\'s target holds')
{
  const s = clone(g) as GameState
  const was = boardTarget(s, s.userClubId)
  ok(s.boardAim?.c === s.userClubId && s.boardAim.s === s.season && s.boardAim.r === was.rung, `a new career stamps the season's target (${was.rung})`)
  const club = s.clubs[s.userClubId]
  club.rep = 30; club.budget = 1
  // and the squad with them: since 1.9.21 (owner 12 Dec, merged into 2.0) a
  // league club's aim is set by its squad's rank, so a collapse the board
  // would read today has to reach the squad too
  for (const pid of club.players) { const p = s.players[pid]; if (p) p.ca = Math.min(p.ca, 40) }
  ok(boardTarget(s, s.userClubId).rung === was.rung, 'a collapse in reputation, budget and squad mid-season does not move it')
  ok(chooseAim(s, s.userClubId).rung !== was.rung, `while a board setting it today would ask for less (${chooseAim(s, s.userClubId).rung})`)
  s.season += 1
  ok(boardTarget(s, s.userClubId).rung === chooseAim(s, s.userClubId).rung, 'a new season reads afresh until it is stamped')
  setSeasonAim(s)
  ok(s.boardAim?.s === s.season, 'and the summer stamps it again')
}

// ---- 4. one reader ----
console.log('--- one reader')
{
  const s = clone(g) as GameState
  const aim = boardTarget(s, s.userClubId)
  const desk = buildDesk(s)
  const row = desk.rows.find(r => r.id === 'season')
  ok(row?.lines.some(l => l.v?.aim_k === aim.text) ?? false, `the desk names the board's target (${aim.text})`)
  // the chairman's "one rung better": met by the rung above, missed by the target itself
  const L = aimLadder(s, s.clubs[s.userClubId].leagueId)
  const i = L.findIndex(r => r.rung === aim.rung)
  ok(i >= 0, 'the target is a rung of the club\'s own ladder')
  // a finish exactly on a place rung meets it, and one place worse does not
  const mid = L.find(r => r.rung !== 'win' && r.rung !== 'final')!
  ok(aimMet(s, s.userClubId, mid, mid.pos) && !aimMet(s, s.userClubId, mid, mid.pos + 1), `${mid.rung}: ${mid.pos} meets it, ${mid.pos + 1} does not`)
  ok(!aimMet(s, s.userClubId, L[0], 1) || s.comps[s.clubs[s.userClubId].leagueId].playoffTeams === 0, 'in a league with play-offs, top of the table is not yet the league won')
}

// ---- 5. a save from before ----
console.log('--- a save from before the ladder')
{
  const s = clone(g) as GameState
  delete s.boardAim
  const lg = s.clubs[s.userClubId].leagueId
  const old = legacyAimPos(s, s.userClubId)
  s.news.push({ id: s.nextId++, week: 1, season: s.season, type: 'board', read: false, subject: 'x', body: 'x', k: 'news.boardHappy', v: { aim_k: 'objectives.boardTopHalf', pos_o: 3, rows_ll: JSON.stringify([{ k: 'x', aim_k: 'arc.aimTop2' }]) } })
  const m = migrate(s)
  const want = nearestRung(aimLadder(m, lg), old)
  ok(m.boardAim?.r === want.rung && boardTarget(m, m.userClubId).rung === want.rung, `the season in progress keeps the nearest rung to its old aim (place ${old} -> ${want.rung})`)
  const last = m.news[m.news.length - 1]
  const v = last.v as Record<string, string>
  ok(tIn('en', v.aim_k) !== v.aim_k && !String(v.rows_ll).includes('arc.aimTop2'), `an old letter names a rung that exists ("${tIn('en', v.aim_k)}")`)
  const again = migrate(clone(m))
  ok(again.boardAim?.r === m.boardAim?.r, 'and a second load changes nothing')
}

done('BOARD TARGET PROBE', 'one ladder, the league\'s own, read the same way everywhere')
