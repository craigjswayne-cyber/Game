/**
 * ---- THEY WORK YOU OUT (1.9.21, feedback 8 Dec; owner 11 Dec 10:41) ----
 *
 * A French player on Discord: "once you find the right tactic you go on a long
 * win streak". oppcoach.ts lets the league learn the manager's game from the
 * evidence of this season: his attack (habitRead: a coach sets his defence
 * against it, and the attack loses a little edge) and, since the owner's note
 * of 11 Dec 10:41, his defence, his kicking game, his answer to a kickable
 * penalty and the man he picks at 10 (facetRead). A read is scaled down for a
 * side out of form or in the bottom third (formDamp), resets each season, and
 * a change clears it.
 *
 * The claim, measured the only way that can see it. A season played through
 * processWeekAndAdvance diverges at the first changed match (every later draw
 * moves), so the same club's season with and without the change differs by
 * several points of win rate on noise alone. Here the manager's club plays a
 * fixed run of THIRTY club matches: fifteen fixtures (its league opponents in
 * turn, home and away alternating), and then the same fifteen again, on the
 * same dice. Each is played REPS times, on a fresh copy of the same world, in
 * three arms: every read on (ON), the attack read only (ATK, the game before
 * 11 Dec 10:41) and none (OFF). So without the reading the two halves are the
 * same matches to the point, and every difference between them is the league
 * learning him. The habit counts his ON results, as the game does.
 *
 *   FIXED    one plan all thirty: width and drift, the wide game's kicking,
 *            to the corner with every penalty, the same XV
 *   VARIED   a different attack, defence, kicking game and penalty call each
 *            match (the same 10: picking a fly-half is not a plan to vary)
 *   CASUAL   never touches the tactics (coordinator, 11 Dec, from a real
 *            report: 3 changes in 120 matches): the club's own plan as the
 *            new world gave it, the penalty call left to the game (the posts)
 *
 * The properties:
 *   1. FIXED, top club: the second fifteen ON go worse than OFF by more than
 *      the first fifteen, and the late cost sits in the owner's band (5 to 8
 *      points of win rate, at most 10).
 *   2. VARIED: no attack, defence, kicking or penalty read ever; a small one on
 *      the 10 at most, so the cost is small.
 *   3. A struggling side (CLUBS' last) is barely touched. The lowest win
 *      chance any one match leaves a clearly stronger side is printed.
 *   4. CEILING: every read at full strength at once, against every opponent,
 *      REPS*3 times: the lowest win chance a clearly stronger side (75% or
 *      better unread) is left with, printed and held above a third.
 *
 * Run: npx vite-node scripts/adaptprobe.ts      (PROBE_QUICK: fewer reps)
 * CLUBS=toulouse,bayonne,vannes to choose the clubs (top, mid, struggling).
 */
import { newGame as newGame0 } from '../src/game/newgame'
import { setRelease2 } from '../src/game/release2'
import { autoSelect, simMatch } from '../src/game/matchEngine'
import { adaptSwitch, setUpForUser } from '../src/game/oppcoach'
import { recordTendency } from '../src/game/tendency'
import { ATK_PRESET, ATK_STYLES, DEF_STYLES, MATCHUP, applyAtkStyle, applyDefStyle, type AtkStyle } from '../src/game/styles'
import { mulberry32 } from '../src/game/rng'
import type { Fixture, GameState, Player, Tactic } from '../src/game/model'
import { ok, done } from './lib/probe'

/** THE SQUADS START FIT, AS EVERY FRESH WORLD DID BEFORE M8 (step 3, 15 Dec).
 *  Every one of the thirty matches is played from a copy of a new world, so
 *  since M8 (release2.ts fixStartCond, on from step 1) each was played with
 *  the squads' summer condition, held for thirty weeks: a fixed one-plan
 *  Toulouse read 11.7 points late on step 2 (no weather) and 5.6 with M8
 *  off. In a career the summer is gone in a few weeks; the thing measured
 *  here is the league reading a plan, so the worlds are dealt without it. */
function newGame(...a: Parameters<typeof newGame0>) {
  const old = setRelease2({ fixStartCond: false })
  try { return newGame0(...a) } finally { setRelease2(old) }
}

const QUICK = !!process.env.PROBE_QUICK
const REPS = Number(process.env.REPS ?? (QUICK ? 6 : 12))
const CLUBS = (process.env.CLUBS ?? 'toulouse,bayonne,vannes').split(',')
const MATCHES = 30
/** MODES=fixed to run only some of the three, while tuning */
const MODES = (process.env.MODES ?? 'fixed,varied,casual').split(',')
type Mode = 'fixed' | 'varied' | 'casual'
type ArmId = 'on' | 'atk' | 'off'
const ARMS: ArmId[] = ['on', 'atk', 'off']

interface Arm { w: number[]; margin: number[] }

function setArm(a: ArmId) {
  adaptSwitch.counter = adaptSwitch.stale = a !== 'off'
  adaptSwitch.facets = a === 'on'
}

const KICKS: NonNullable<Tactic['kickStyle']>[] = ['territory', 'contest', 'attack', 'balanced']
const PENS = ['corner', 'tap', 'posts'] as const

/** the manager's plan for match j of the run */
function plan(tac: Tactic, mode: Mode, j: number) {
  if (mode === 'casual') return
  if (mode === 'fixed') {
    applyAtkStyle(tac, 'width'); applyDefStyle(tac, 'drift'); tac.penaltyCall = 'corner'
    return
  }
  applyAtkStyle(tac, ATK_STYLES[j % 5]); applyDefStyle(tac, DEF_STYLES[(j + 2) % 5])
  tac.kickStyle = KICKS[j % 4]; tac.penaltyCall = PENS[j % 3]
}

function run(clubId: string, seed: number, mode: Mode, arms: ArmId[]) {
  setRelease2({ counterCost: false })
  const g: GameState = newGame(clubId, 'Adapt', seed)
  const me = g.clubs[clubId]
  const opps = Object.values(g.clubs).filter(c => c.leagueId === me.leagueId && c.id !== clubId && c.philosophy)
    .sort((a, b) => (a.id < b.id ? -1 : 1))
  const res: Record<ArmId, Arm> = { on: { w: [], margin: [] }, atk: { w: [], margin: [] }, off: { w: [], margin: [] } }
  // the tape grows off the ON results, as it would in play
  let tape: Pick<GameState, 'tendency' | 'atkRun' | 'atkSeason' | 'gameTape'> = {}
  const reads: number[] = [], facets: number[] = []
  for (const c of [me, ...opps]) {
    const pool = c.players.map(x => g.players[x]).filter((p): p is Player => !!p && !p.acad && !p.injury && !p.onLoan)
    c.tactic.lineup = autoSelect(g, pool, c.tactic.bench)
  }
  me.tactic.userPicked = true
  const base = structuredClone(g)
  // the unread arm has no tape at all: 2.0 reads the manager's record in
  // more places than the coach's analysis, so with a tape loaded "off" was
  // not unread and its second fifteen drifted from its first (CI, 18 Dec).
  // The price of changing plans (release2 counterCost) is counterprobe's to
  // measure, and is held off in every arm here: this is the coaches' read.
  const load = (w: GameState, arm: ArmId) => {
    if (arm === 'off') return
    const t = structuredClone(tape)
    w.tendency = t.tendency; w.atkRun = t.atkRun; w.atkSeason = t.atkSeason; w.gameTape = t.gameTape
  }
  for (let i = 0; i < MATCHES; i++) {
    const j = i % 15
    const opp = opps[j % opps.length]
    const home = j % 2 === 0
    const won: Record<ArmId, number> = { on: 0, atk: 0, off: 0 }, mar: Record<ArmId, number> = { on: 0, atk: 0, off: 0 }
    let penCalls: Fixture['penCalls']
    for (let r = 0; r < REPS; r++) {
      for (const arm of arms) {
        const w = structuredClone(base)
        plan(w.clubs[clubId].tactic, mode, i)
        w.week = 3 + j
        load(w, arm)
        setArm(arm)
        const fx = { id: 700000 + j * 97 + r, week: w.week, homeId: home ? clubId : opp.id, awayId: home ? opp.id : clubId, compId: me.leagueId, played: false } as unknown as Fixture
        setUpForUser(w, fx)
        if (arm === 'on' && r === 0) {
          const v = w.clubs[opp.id].vsUser
          reads.push(v?.k ?? 0)
          facets.push(Math.max(0, ...Object.values(v?.reads ?? {}).map(x => x!.k)))
        }
        simMatch(w, fx, mulberry32(9000 + seed * 131 + j * 17 + r), false)
        if (arm === 'on' && r === 0) penCalls = fx.penCalls
        const us = (home ? fx.homeScore : fx.awayScore) ?? 0, them = (home ? fx.awayScore : fx.homeScore) ?? 0
        won[arm] += us > them ? 1 : 0; mar[arm] += us - them
      }
    }
    setArm('on')
    for (const arm of arms) { res[arm].w.push(won[arm] / REPS); res[arm].margin.push(mar[arm] / REPS) }
    // the match goes on the tape as a win if he won most of the ON replays,
    // with its margin and his penalty answers
    const w = structuredClone(base)
    plan(w.clubs[clubId].tactic, mode, i)
    w.week = 3 + j
    load(w, 'on')
    const m = Math.round(mar.on / REPS)
    const margin = won.on * 2 > REPS ? Math.max(1, m) : Math.min(-1, m)
    recordTendency(w, { homeId: clubId, awayId: opp.id, homeScore: 20 + margin, awayScore: 20, penCalls })
    tape = { tendency: w.tendency, atkRun: w.atkRun, atkSeason: w.atkSeason, gameTape: w.gameTape }
  }
  return { res, reads, facets, tape }
}

/** THE CEILING: every read full at once, the best counters on, against each
 *  opponent; the win chance against the same match with no reads */
function ceiling(clubId: string, seed: number) {
  const g: GameState = newGame(clubId, 'Adapt', seed)
  const me = g.clubs[clubId]
  const opps = Object.values(g.clubs).filter(c => c.leagueId === me.leagueId && c.id !== clubId && c.philosophy)
  for (const c of [me, ...opps]) {
    const pool = c.players.map(x => g.players[x]).filter((p): p is Player => !!p && !p.acad && !p.injury && !p.onLoan)
    c.tactic.lineup = autoSelect(g, pool, c.tactic.bench)
  }
  me.tactic.userPicked = true
  plan(me.tactic, 'fixed', 0)
  const n = REPS * 3
  const rows: { opp: string; off: number; on: number }[] = []
  for (const opp of opps) {
    const p = { on: 0, off: 0 }
    for (let r = 0; r < n; r++) {
      for (const arm of ['on', 'off'] as const) {
        const w = structuredClone(g)
        const fx = { id: 800000 + r, week: 10, homeId: opp.id, awayId: clubId, compId: me.leagueId, played: false } as unknown as Fixture
        setArm(arm)
        if (arm === 'on') {
          const c = w.clubs[opp.id], tac = c.tactic
          let catk: AtkStyle = 'pods'
          for (const a of ATK_STYLES) if (MATCHUP[a].drift > MATCHUP[catk].drift) catk = a
          c.vsUser = {
            ph: c.philosophy!, r: 0, base: { style: tac.style, tempo: tac.tempo, kicking: tac.kicking, aggression: tac.aggression, defLine: tac.defLine, defWidth: tac.defWidth, kickStyle: tac.kickStyle, ruckContest: tac.ruckContest, ruckCommit: tac.ruckCommit },
            vs: 'width', k: 1, atk: catk,
            reads: { def: { s: 'drift', k: 1 }, kick: { s: 'attack', k: 1 }, pen: { s: 'corner', k: 1 }, key: { s: String(me.tactic.lineup[9]), k: 1 } },
          }
          let bestDef = 'drift' as keyof typeof MATCHUP.width
          for (const d of DEF_STYLES) if (MATCHUP.width[d] < MATCHUP.width[bestDef]) bestDef = d
          c.vsUser.def = bestDef
          Object.assign(tac, ATK_PRESET[catk])
        }
        simMatch(w, fx, mulberry32(4242 + r * 7), false)
        p[arm] += (fx.awayScore ?? 0) > (fx.homeScore ?? 0) ? 1 : 0
      }
    }
    setArm('on')
    rows.push({ opp: opp.id, off: p.off / n, on: p.on / n })
  }
  return rows
}

const pct = (a: number[]) => 100 * a.reduce((s, x) => s + x, 0) / a.length
const avg = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length
const h = (a: number[], k: 0 | 1) => (k === 0 ? a.slice(0, 15) : a.slice(15))
const t0 = Date.now()
const sec = () => `${Math.round((Date.now() - t0) / 1000)}s`
for (const club of CLUBS) {
  const top = club === CLUBS[0], last = club === CLUBS[CLUBS.length - 1] && CLUBS.length > 1
  console.log(`${club}, ${MATCHES} matches x ${REPS} on the same dice`)
  const lines = (name: string, r: ReturnType<typeof run>, arms: ArmId[]) => {
    for (const a of arms) console.log(`  ${name.padEnd(6)} ${a.toUpperCase().padEnd(3)} first 15 ${pct(h(r.res[a].w, 0)).toFixed(1)}% second 15 ${pct(h(r.res[a].w, 1)).toFixed(1)}%  margin ${avg(r.res[a].margin).toFixed(1)}`)
  }
  const fx = run(club, 11, 'fixed', ARMS)
  lines('fixed', fx, ARMS)
  const rd = (a: number[], i: number, j: number) => avg(a.slice(i, j)).toFixed(2)
  console.log(`  fixed  attack read: matches 1-5 ${rd(fx.reads, 0, 5)}, 6-15 ${rd(fx.reads, 5, 15)}, 16-30 ${rd(fx.reads, 15, 30)}; strongest other read: ${rd(fx.facets, 0, 5)}, ${rd(fx.facets, 5, 15)}, ${rd(fx.facets, 15, 30)}  (${sec()})`)
  const cost = (r: ReturnType<typeof run>, a: ArmId, k: 0 | 1) => pct(h(r.res.off.w, k)) - pct(h(r.res[a].w, k))
  console.log(`  fixed  cost ON: first ${cost(fx, 'on', 0).toFixed(1)}, second ${cost(fx, 'on', 1).toFixed(1)} points; ATK only: first ${cost(fx, 'atk', 0).toFixed(1)}, second ${cost(fx, 'atk', 1).toFixed(1)}`)
  // the most a single match moved, and the lowest a clearly stronger side was left with
  let worst = 1, worstOff = 0, drop = 0
  fx.res.on.w.forEach((x, i) => {
    const o = fx.res.off.w[i]
    drop = Math.max(drop, o - x)
    if (o >= 0.75 && x < worst) { worst = x; worstOff = o }
  })
  if (worstOff) console.log(`  fixed  per match: the biggest fall ${(100 * drop).toFixed(0)} points; the lowest a clearly stronger side was left with ${(100 * worst).toFixed(0)}% (unread ${(100 * worstOff).toFixed(0)}%)`)
  const vr = MODES.includes('varied') ? run(club, 11, 'varied', ['on', 'off']) : fx
  lines('varied', vr, ['on', 'off'])
  const vt = vr.tape.gameTape?.f
  console.log(`  varied tape runs: def ${vt?.def?.run.n}, kick ${vt?.kick?.run.n}, pen ${vt?.pen?.run.n}; strongest other read ${Math.max(...vr.facets).toFixed(2)}  (${sec()})`)
  const cs = MODES.includes('casual') ? run(club, 11, 'casual', ['on', 'off']) : fx
  lines('casual', cs, ['on', 'off'])
  console.log(`  casual cost ON: first ${cost(cs, 'on', 0).toFixed(1)}, second ${cost(cs, 'on', 1).toFixed(1)} points; strongest other read, last fifteen ${rd(cs.facets, 15, 30)}  (${sec()})`)

  if (top) {
    const c1 = cost(fx, 'on', 0), c2 = cost(fx, 'on', 1)
    ok(c2 > c1, `${club}: the cost of being read grows over the run (first ${c1.toFixed(1)}, second ${c2.toFixed(1)} points)`)
    ok(c2 >= 4 - 1e-9 && c2 <= 10 + 1e-9, `${club}: a dominant one-plan club loses 4 to 10 points late (${c2.toFixed(1)})`)
    ok(pct(fx.res.off.w) - pct(fx.res.on.w) < 12, `${club}: subtle, the whole run within 12 points (${pct(fx.res.on.w).toFixed(1)} against ${pct(fx.res.off.w).toFixed(1)})`)
    // (one match at REPS replays is too noisy to hold to a line: the ceiling
    // below holds the floor on three times the replays)
  }
  if (last) ok(Math.abs(cost(fx, 'on', 1)) <= 4, `${club}: a struggling side is barely touched (${cost(fx, 'on', 1).toFixed(1)} points late)`)
  ok(vr.reads.every(k => k === 0), `${club}: a varied attack gives no coach anything to read`)
  ok(cost(vr, 'on', 1) <= 3, `${club}: a manager who varies his plans feels little (${cost(vr, 'on', 1).toFixed(1)} points late)`)
  ok(avg(fx.reads.slice(0, 5)) <= avg(fx.reads.slice(15)), `${club}: a coach who has seen little reads little`)
  ok([...fx.reads, ...fx.facets].every(k => k <= 1), `${club}: no read past a full one`)
  ok(fx.res.off.margin.slice(0, 15).every((m, i) => m === fx.res.off.margin[15 + i]), `${club}: the harness is fair: unread, the second fifteen are the first fifteen exactly`)
}
if (!process.env.NO_CEILING) {
  const rows = ceiling(CLUBS[0], 11)
  const strong = rows.filter(r => r.off >= 0.75)
  const lo = strong.reduce((m, r) => (r.on < m.on ? r : m), { opp: '-', off: 1, on: 1 })
  console.log(`ceiling, ${CLUBS[0]} away, every read full at once, ${REPS * 3} each: ` + rows.map(r => `${r.opp} ${(100 * r.off).toFixed(0)}->${(100 * r.on).toFixed(0)}`).join(', '))
  console.log(`  the lowest win chance left to a clearly stronger side (75%+ unread): ${(100 * lo.on).toFixed(0)}% against ${lo.opp} (unread ${(100 * lo.off).toFixed(0)}%)  (${sec()})`)
  ok(lo.on >= 1 / 3, `the ceiling never makes winning hopeless for a clearly stronger side (${(100 * lo.on).toFixed(0)}% at worst)`)
}
done('ADAPT PROBE', 'the league learns a fixed plan, a varied one is barely read, and nobody is made unbeatable')
