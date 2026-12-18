/**
 * ---- THE SWING: A CRUISE, THEN A SLUMP (1.9.21, reporter's tool) ----
 *
 * Two in-game reports on 1.9.20: a league title in season one (29-0-11), and
 * a save that won the title in season one, finished 4th, and sat on board
 * confidence 26 and fans 30 in season four. This plays a club for four
 * seasons with a sensible manager on autopilot (the best available XV every
 * week, which rotates the tired men, every contract due renewed, and one
 * attack and defence all the way: the manager who found his tactic) and
 * prints each season's finish, board confidence and fans at the summer.
 *
 * A reporter: it prints numbers for a person to compare between builds and
 * has no verdict. Run it in two checkouts to compare.
 *   npx vite-node scripts/seasonswing.ts                 (toulouse and bayonne, seeds 3 7 11)
 *   CLUBS=toulouse SEEDS=3 SEASONS=4 npx vite-node scripts/seasonswing.ts
 *   MOOD_OFF=1 or ADAPT_OFF=1: the same, with that 1.9.21 change off
 *   FACETS_OFF=1: the league reads the attack only (the game before 11 Dec 10:41)
 *   CASUAL=1: a manager who never touches the tactics (coordinator, 11 Dec,
 *   from a real report: 3 changes in 120 matches), the club's own plan all career
 */
import { STRENGTH } from '../../src/game/match/tick'
import { TAP_FAIL } from '../../src/game/match/scoring'
import { newGame } from '../../src/game/newgame'
import { processWeekAndAdvance } from '../../src/game/season'
import { autoSelect } from '../../src/game/matchEngine'
import { offerRenewal } from '../../src/game/ai'
import { applyAtkStyle, applyDefStyle } from '../../src/game/styles'
import { SEASON_WEEKS, type GameState, type Player } from '../../src/game/model'
import { moodSwitch } from '../../src/game/harmony'
import { adaptSwitch } from '../../src/game/oppcoach'

// MOOD_OFF=1 or ADAPT_OFF=1 run the 1.9.21 build with one change switched off,
// to see which change a difference comes from
import { boardAimNow } from '../../src/game/chairman'
import { setRelease2 } from '../../src/game/release2'
if (process.env.R2SW) setRelease2(JSON.parse(process.env.R2SW))
if (process.env.MOOD_OFF) moodSwitch.on = false
// STRENGTH_1920=1: 1.9.20's strength curve and tap rule (tick.ts STRENGTH,
// scoring.ts TAP_FAIL), to read a career before and after 11 Dec 23:35
if (process.env.STRENGTH_1920) { Object.assign(STRENGTH, { pow: 1, dampFrom: 28, tryBase: 0.0690, sty: 1 }); TAP_FAIL.keep = 1 }
if (process.env.ADAPT_OFF) adaptSwitch.counter = adaptSwitch.stale = adaptSwitch.facets = false
if (process.env.FACETS_OFF) adaptSwitch.facets = false
const CASUAL = !!process.env.CASUAL

const CLUBS = (process.env.CLUBS ?? 'toulouse,bayonne').split(',')
const SEEDS = (process.env.SEEDS ?? '3,7,11').split(',').map(Number)
const SEASONS = Number(process.env.SEASONS ?? 4)

interface Row { aim?: number; pos: number | null; w: number; l: number; board: number; fans: number; sacked: boolean }

function career(club: string, seed: number): Row[] {
  const g: GameState = newGame(club, 'Swing', seed)
  const rows: Row[] = []
  let w = 0, l = 0, board = 0, fans = 0, aim = 0
  let season = g.season, guard = 0
  const seen = new Set<number>()
  while (rows.length < SEASONS && guard++ < SEASON_WEEKS * (SEASONS + 1)) {
    if (g.unemployed) { rows.push({ pos: null, w, l, board, fans, sacked: true }); break }
    const me = g.clubs[g.userClubId]
    const seniors = me.players.map(id => g.players[id]).filter((p): p is Player => !!p && !p.acad)
    const pool = seniors.filter(p => !p.injury && p.bans === 0 && !p.natSquad && !p.onLoan)
    if (pool.length >= 23) { me.tactic.lineup = autoSelect(g, pool, me.tactic.split); me.tactic.userPicked = true }
    if (!CASUAL) { applyAtkStyle(me.tactic, 'width'); applyDefStyle(me.tactic, 'drift') }
    if (g.week === 30) for (const p of seniors) if (p.contractEnds <= g.season) offerRenewal(g, p.id)
    board = me.boardConfidence; fans = g.fanMood ?? 0
    if (g.week === 3) aim = boardAimNow(g).pos
    processWeekAndAdvance(g)
    for (const f of g.fixtures) {
      if (!f.played || seen.has(f.id) || f.compId === 'fr' || (f.homeId !== g.userClubId && f.awayId !== g.userClubId)) continue
      seen.add(f.id)
      const us = f.homeId === g.userClubId ? f.homeScore! : f.awayScore!, them = f.homeId === g.userClubId ? f.awayScore! : f.homeScore!
      if (us > them) w++; else if (us < them) l++
    }
    if (g.season !== season) {
      const fin = g.mgr.finishes.find(x => x.season === season)
      rows.push({ aim, pos: fin?.pos ?? null, w, l, board, fans, sacked: false })
      w = 0; l = 0; season = g.season; seen.clear()
    }
  }
  return rows
}

for (const club of CLUBS) {
  const all: Row[][] = []
  for (const seed of SEEDS) {
    const rows = career(club, seed)
    all.push(rows)
    console.log(`  ${club} seed ${seed}: ` + rows.map((r, i) => r.sacked ? `S${i + 1} sacked` : `S${i + 1} aim ${r.aim} got ${r.pos ?? '?'} ${r.w}-${r.l} board ${Math.round(r.board)} fans ${Math.round(r.fans)}`).join(' | '))
  }
  for (let s = 0; s < SEASONS; s++) {
    const rs = all.map(a => a[s]).filter((r): r is Row => !!r && !r.sacked)
    if (!rs.length) continue
    const m = (f: (r: Row) => number) => (rs.reduce((t, r) => t + f(r), 0) / rs.length).toFixed(1)
    console.log(`  ${club} season ${s + 1} mean: finish ${m(r => r.pos ?? 0)}, won ${m(r => r.w)} lost ${m(r => r.l)}, board ${m(r => r.board)}, fans ${m(r => r.fans)} (${rs.length} careers)`)
  }
}
