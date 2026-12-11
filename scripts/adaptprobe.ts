/**
 * ---- THEY WORK YOU OUT (1.9.21, feedback 8 Dec) ----
 *
 * A French player on Discord: "once you find the right tactic you go on a long
 * win streak". oppcoach.ts now lets the league learn a manager's attack
 * (counterStyle: a coach sets his defence against the attack the manager keeps
 * winning with, more of them the longer he keeps it) and an attack run week
 * after week loses a little of its edge (styleStaleness).
 *
 * The claim, measured the only way that can see it. A season played through
 * processWeekAndAdvance diverges at the first changed match (every later draw
 * moves), so the same club's season with and without the change differs by
 * several points of win rate on noise alone. Here the manager's club plays a
 * fixed run of THIRTY club matches: fifteen fixtures (its league opponents in
 * turn, home and away alternating), and then the same fifteen again, on the
 * same dice. Each is played REPS times, on a fresh copy of the same world, and
 * twice: once with the league's reading of him (ON) and once without (OFF).
 * So without the reading the two halves are the same matches to the point,
 * and every difference between them is the league learning him. The habit
 * counts his ON results, as the game does.
 *
 *   FIXED    the same attack and defence all thirty matches
 *   VARIED   a different attack each match (the five in turn)
 *
 * The three properties:
 *   1. FIXED: the second fifteen go worse ON than OFF, by more than the first
 *      fifteen do, and the second fifteen ON are below the first fifteen ON.
 *   2. VARIED: ON and OFF are the same matches, to the point: nobody reads a
 *      manager who changes his attack, so no score moves at all.
 *   3. SUBTLE: the whole run ON is within 12 points of win rate of OFF for a
 *      top club (still a winning side, not an unwinnable one).
 *
 * Run: npx vite-node scripts/adaptprobe.ts      (PROBE_QUICK: fewer reps)
 * CLUBS=toulouse,bayonne to choose the clubs.
 */
import { newGame } from '../src/game/newgame'
import { autoSelect, simMatch } from '../src/game/matchEngine'
import { adaptSwitch, setUpForUser } from '../src/game/oppcoach'
import { recordTendency } from '../src/game/tendency'
import { ATK_STYLES, applyAtkStyle, applyDefStyle, type AtkStyle } from '../src/game/styles'
import { mulberry32 } from '../src/game/rng'
import type { Fixture, GameState, Player } from '../src/game/model'
import { ok, done } from './lib/probe'

const QUICK = !!process.env.PROBE_QUICK
const REPS = Number(process.env.REPS ?? (QUICK ? 6 : 12))
const CLUBS = (process.env.CLUBS ?? 'toulouse,bayonne').split(',')
const MATCHES = 30

interface Arm { w: number[]; margin: number[] }

function run(clubId: string, seed: number, mode: 'fixed' | 'varied') {
  const g: GameState = newGame(clubId, 'Adapt', seed)
  const me = g.clubs[clubId]
  const opps = Object.values(g.clubs).filter(c => c.leagueId === me.leagueId && c.id !== clubId && c.philosophy)
    .sort((a, b) => (a.id < b.id ? -1 : 1))
  const on: Arm = { w: [], margin: [] }, off: Arm = { w: [], margin: [] }
  // the tendency and the habit grow off the ON results, as they would in play
  const tendency: GameState['tendency'] = []
  let atkRun: GameState['atkRun']
  let atkSeason: GameState['atkSeason']
  const reads: number[] = []
  for (const c of [me, ...opps]) {
    const pool = c.players.map(x => g.players[x]).filter((p): p is Player => !!p && !p.acad && !p.injury && !p.onLoan)
    c.tactic.lineup = autoSelect(g, pool, c.tactic.split)
  }
  me.tactic.userPicked = true
  const base = structuredClone(g)
  for (let i = 0; i < MATCHES; i++) {
    const j = i % 15
    const opp = opps[j % opps.length]
    const atk: AtkStyle = mode === 'fixed' ? 'width' : ATK_STYLES[j % ATK_STYLES.length]
    const home = j % 2 === 0
    let wOn = 0, wOff = 0, mOn = 0, mOff = 0
    for (let r = 0; r < REPS; r++) {
      for (const arm of ['on', 'off'] as const) {
        const w = structuredClone(base)
        const mine = w.clubs[clubId]
        applyAtkStyle(mine.tactic, atk)
        applyDefStyle(mine.tactic, 'drift')
        w.week = 3 + j
        w.tendency = [...tendency]
        w.atkRun = atkRun ? { ...atkRun } : undefined
        w.atkSeason = atkSeason ? structuredClone(atkSeason) : undefined
        adaptSwitch.counter = adaptSwitch.stale = arm === 'on'
        const fx = { id: 700000 + j * 97 + r, week: w.week, homeId: home ? clubId : opp.id, awayId: home ? opp.id : clubId, compId: me.leagueId, played: false } as unknown as Fixture
        setUpForUser(w, fx)
        if (arm === 'on' && r === 0) reads.push(w.clubs[opp.id].vsUser?.k ?? 0)
        simMatch(w, fx, mulberry32(9000 + seed * 131 + j * 17 + r), false)
        const us = (home ? fx.homeScore : fx.awayScore) ?? 0, them = (home ? fx.awayScore : fx.homeScore) ?? 0
        if (arm === 'on') { wOn += us > them ? 1 : 0; mOn += us - them } else { wOff += us > them ? 1 : 0; mOff += us - them }
      }
    }
    adaptSwitch.counter = adaptSwitch.stale = true
    on.w.push(wOn / REPS); on.margin.push(mOn / REPS)
    off.w.push(wOff / REPS); off.margin.push(mOff / REPS)
    // the match goes on the tape as a win if he won most of the ON replays
    const w = structuredClone(base)
    applyAtkStyle(w.clubs[clubId].tactic, atk)
    applyDefStyle(w.clubs[clubId].tactic, 'drift')
    w.tendency = [...tendency]
    w.atkRun = atkRun
    w.atkSeason = atkSeason
    w.week = 3 + j
    // and its margin, the ON replays' average, on the side of the result
    const won = wOn * 2 > REPS
    const m = Math.round(mOn / REPS)
    const margin = won ? Math.max(1, m) : Math.min(-1, m)
    recordTendency(w, { homeId: clubId, awayId: opp.id, homeScore: 20 + margin, awayScore: 20 })
    tendency.splice(0, tendency.length, ...(w.tendency ?? []))
    atkRun = w.atkRun
    atkSeason = w.atkSeason
  }
  return { on, off, reads }
}

const pct = (a: number[]) => 100 * a.reduce((s, x) => s + x, 0) / a.length
const avg = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length
const t0 = Date.now()
for (const club of CLUBS) {
  const fx = run(club, 11, 'fixed')
  const vr = run(club, 11, 'varied')
  const h = (a: number[], k: 0 | 1) => (k === 0 ? a.slice(0, 15) : a.slice(15))
  const f1on = pct(h(fx.on.w, 0)), f2on = pct(h(fx.on.w, 1)), f1off = pct(h(fx.off.w, 0)), f2off = pct(h(fx.off.w, 1))
  console.log(`${club}, ${MATCHES} matches x ${REPS} on the same dice (${Math.round((Date.now() - t0) / 1000)}s)`)
  console.log(`  fixed  ON  first 15 ${f1on.toFixed(1)}% second 15 ${f2on.toFixed(1)}%  margin ${avg(fx.on.margin).toFixed(1)}`)
  console.log(`  fixed  OFF first 15 ${f1off.toFixed(1)}% second 15 ${f2off.toFixed(1)}%  margin ${avg(fx.off.margin).toFixed(1)}`)
  const v1on = pct(h(vr.on.w, 0)), v2on = pct(h(vr.on.w, 1)), v1off = pct(h(vr.off.w, 0)), v2off = pct(h(vr.off.w, 1))
  const rd = (a: number[], i: number, j: number) => avg(a.slice(i, j)).toFixed(2)
  console.log(`  fixed  read by the opponent: matches 1-5 ${rd(fx.reads, 0, 5)}, 6-15 ${rd(fx.reads, 5, 15)}, 16-30 ${rd(fx.reads, 15, 30)}, most ${Math.max(...fx.reads).toFixed(2)}`)
  console.log(`  varied ON  first 15 ${v1on.toFixed(1)}% second 15 ${v2on.toFixed(1)}%`)
  console.log(`  varied OFF first 15 ${v1off.toFixed(1)}% second 15 ${v2off.toFixed(1)}%`)
  const top = club === CLUBS[0]
  if (top) {
    ok(f2on < f1on, `${club}: a fixed attack wins less in the second fifteen than the first (${f1on.toFixed(1)} to ${f2on.toFixed(1)})`)
    ok((f2off - f2on) > (f1off - f1on), `${club}: the cost of being read grows over the run (first ${(f1off - f1on).toFixed(1)}, second ${(f2off - f2on).toFixed(1)} points)`)
    ok((f2off - f2on) <= 9, `${club}: the clearest habit costs at most about the old ceiling late on (${(f2off - f2on).toFixed(1)} points in the second fifteen)`)
    ok(pct(fx.off.w) - pct(fx.on.w) < 12, `${club}: subtle, the whole run within 12 points (${pct(fx.on.w).toFixed(1)} against ${pct(fx.off.w).toFixed(1)})`)
  }
  ok(vr.reads.every(k => k === 0), `${club}: a varied attack gives no coach anything to read`)
  ok(avg(fx.reads.slice(0, 5)) < avg(fx.reads.slice(15)), `${club}: a coach who has seen little reads little (first five ${rd(fx.reads, 0, 5)}, last fifteen ${rd(fx.reads, 15, 30)})`)
  ok(fx.reads.every(k => k <= 1), `${club}: no read past a full one`)
  ok(vr.on.margin.every((m, i) => m === vr.off.margin[i]), `${club}: a manager who varies his attack is not read: every varied score the same on and off`)
  ok(fx.off.margin.slice(0, 15).every((m, i) => m === fx.off.margin[15 + i]), `${club}: the harness is fair: unread, the second fifteen are the first fifteen exactly`)
}
done('ADAPT PROBE', 'the league learns a fixed attack, and a varied one is never read')
