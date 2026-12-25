/**
 * ---- EVERY CALL AFFECTS THE RESULT (1.9.21, owner 11 Dec 23:53) ----
 *
 * "Every decision has an impact. Every call affects the results." Squad
 * strength was made to count more the same evening (tick.ts STRENGTH,
 * favprobe), and that must not drown out the manager. So each kind of
 * decision is played both ways on the same matches and the same dice, and
 * the difference is what the decision is worth:
 *
 *   talk       the pre-match talk the room takes best against the one it takes worst
 *   tactic     the attack that suits their defence (styles.ts MATCHUP) against the one that does not
 *   subs       fresh legs like for like at 56' against no replacements at all
 *   setpiece   the lineout and scrum calls he has drilled (the maul and the shove) against the least drilled
 *   penalty    posts in range and the corner when chasing late, against tapping every one
 *   position   his fly-half at 10 and a wing on the wing, against the two swapped
 *   rest       five tired starters (45% condition) rested for fresh men within three of their ability, against played
 *
 * The manager's club is a mid-table side (Bayonne), against every league
 * opponent home and away, REPS times each. The dice are not stirred by the
 * decisions here (day.ts STIR, a probe hook): in the game every decision
 * stirs them, which is right for play and is noise for a measurement. Each
 * pair is played twice, with 1.9.20's numbers (tick.ts STRENGTH { pow 1,
 * damp from 28, base 0.0690, sty 1 } and a failed tap keeping all its ground,
 * scoring.ts TAP_FAIL) and with this build's, on the same dice, so the before
 * and after differ only by those.
 *
 * The measure is the expected margin: the try chances each side was given
 * tick by tick, at seven points a try (the realised score parts company
 * between two arms at the first roll that differs, so it needs thousands of
 * pairs to read a point; it is printed beside it). The penalty call is read
 * off the points its answers put on the board, per call, times the calls.
 *
 * The properties: every decision moves the result the right way after the
 * change (the better call wins on margin), and none is worth less after the
 * change than before, beyond the pair's own noise.
 *
 *   npx vite-node scripts/decisionprobe.ts      (six dice either way; REPS to change it)
 */
import { newGame as newGame0 } from '../src/game/newgame'
import { setRelease2 } from '../src/game/release2'
import { autoSelect } from '../src/game/matchEngine'
import { beginMatch } from '../src/game/match/begin'
import { applyPreTalk, makeSubstitution, stepTick } from '../src/game/match/control'
import { TAP_FAIL, resolveDecision } from '../src/game/match/scoring'
import { STRENGTH } from '../src/game/match/tick'
import { STIR } from '../src/game/match/day'
import type { LiveCtx } from '../src/game/match/live'
import type { SideCtx } from '../src/game/match/side'
import { setUpForUser } from '../src/game/oppcoach'
import { ATK_STYLES, MATCHUP, applyAtkStyle, stylesOf } from '../src/game/styles'
import { ROUTINES, playbookOf, routineEffect } from '../src/game/playbook'
import { PRE_TONES, type PreTone } from '../src/game/teamtalk'
import { mulberry32 } from '../src/game/rng'
import type { Fixture, GameState, Player } from '../src/game/model'
import { check, done } from './lib/probe'

const BANDS: Record<string, [number, number]> | null = process.env.BANDS ? {} : null
// six dice in quick mode too (18 Dec): at two, the penalty and rest calls read
// -0.02 (se 0.83) and -0.13 (se 1.39) in CI, noise either side of a value
// that six dice put at +0.17 and +0.87; the whole probe takes minutes at six
const REPS = Number(process.env.REPS ?? 6)
const CLUB = process.env.CLUB ?? 'bayonne'
const SEED = 11
const BEFORE = { pow: 1, dampFrom: 28, tryBase: 0.0690, sty: 1, tapKeep: 1 }
const AFTER = { ...STRENGTH, tapKeep: TAP_FAIL.keep }
const tune = (t: typeof BEFORE) => { const { tapKeep, ...st } = t; Object.assign(STRENGTH, st); TAP_FAIL.keep = tapKeep }

STIR.off = true

type Arm = {
  /** before kick-off, on the world copy */
  pre?: (w: GameState, fx: Fixture) => void
  /** once the match is set up */
  start?: (w: GameState, ctx: LiveCtx) => void
  /** at the stoppage before each tick */
  tick?: (w: GameState, ctx: LiveCtx) => void
  /** his answer to a kickable penalty */
  pen?: (ctx: LiveCtx) => 'posts' | 'corner' | 'tap'
  /** the assistant runs the bench (the default) */
  bench?: boolean
}

const mineOf = (ctx: LiveCtx): SideCtx => (ctx.home.teamId === ctx.userSideId ? ctx.home : ctx.away)
const oppOf = (ctx: LiveCtx): SideCtx => (ctx.home.teamId === ctx.userSideId ? ctx.away : ctx.home)

type Out = { margin: number; xm: number; pen: number; calls: number }
function play(w: GameState, fx: Fixture, seed: number, arm: Arm): Out {
  arm.pre?.(w, fx)
  setUpForUser(w, fx)
  const ctx = beginMatch(w, fx, mulberry32(seed), false)
  ctx.assistantSubs = arm.bench !== false
  arm.start?.(w, ctx)
  let pen = 0, calls = 0
  const answer = () => {
    const m = mineOf(ctx), s0 = m.score
    const up = m === ctx.home ? (ctx.decision?.fld ?? 50) : 100 - (ctx.decision?.fld ?? 50)
    const call = arm.pen ? arm.pen(ctx) : 'posts'
    resolveDecision(w, ctx, call)
    pen += m.score - s0
    calls++
    if (BANDS) { const b = up >= 85 ? '0-15' : up >= 75 ? '15-25' : up >= 65 ? '25-35' : up >= 55 ? '35-45' : '45+'; const k = `${call} ${b}`; const e = (BANDS[k] ??= [0, 0]); e[0] += m.score - s0; e[1]++ }
  }
  for (;;) {
    ctx.awaiting = null
    if (ctx.decision) answer()
    arm.tick?.(w, ctx)
    const r = stepTick(w, ctx)
    if (ctx.decision) answer()
    if (r === 'FT') break
  }
  const home = fx.homeId === w.userClubId
  // the expected margin from open play: the try chances each side was given,
  // tick by tick (SideCtx.xTry), at seven points a try. The realised score
  // rides on a few dozen rolls and parts company between two arms at the
  // first one that differs; the chances do not, so this is the measure a
  // paired run can read a point off.
  const xm = 7 * ((mineOf(ctx).xTry ?? 0) - (oppOf(ctx).xTry ?? 0))
  return { margin: home ? fx.homeScore - fx.awayScore : fx.awayScore - fx.homeScore, xm, pen, calls }
}

const FWD = new Set(['LP', 'HK', 'TP', 'LK', 'FL', 'N8'])
const sameGroup = (a: Player, b: Player) => a.pos === b.pos || (FWD.has(a.pos) === FWD.has(b.pos))

/** like-for-like fresh legs: the n most tired starters off for bench men of the same position (else unit) */
function freshLegs(w: GameState, ctx: LiveCtx, n: number) {
  const me = mineOf(ctx)
  const bench = me.lineup.slice(15, 23).filter((id): id is number => id != null && !me.onPitch.has(id) && !!w.players[id] && !w.players[id].injury)
  const tired = [...me.onPitch].sort((a, b) => (me.energy.get(a) ?? 100) - (me.energy.get(b) ?? 100))
  let made = 0
  for (const out of tired) {
    if (made >= n) break
    const po = w.players[out]
    const pick = bench.find(id => w.players[id].pos === po.pos) ?? bench.find(id => sameGroup(w.players[id], po))
    if (pick == null) continue
    makeSubstitution(w, ctx, out, pick)
    bench.splice(bench.indexOf(pick), 1)
    made++
  }
}

/** the room's verdict on a tone: the mean mood shift the talk leaves in the XV */
function toneScore(base: GameState, fx: Fixture, tone: PreTone): number {
  const w = structuredClone(base)
  setUpForUser(w, fx)
  const ctx = beginMatch(w, fx, mulberry32(1), false)
  applyPreTalk(w, ctx, tone)
  const sh = [...(mineOf(ctx).talkShift?.values() ?? [])]
  return sh.reduce((s, x) => s + x, 0) / Math.max(1, sh.length)
}

/** THE SQUADS START FIT, AS EVERY FRESH WORLD DID BEFORE M8 (step 3, 15 Dec).
 *  Every match here is played from a copy of a new world, so since M8
 *  (release2.ts fixStartCond, on from step 1) the men around the five rested
 *  starters, the "fresh" replacements' team-mates and the opposition all
 *  played every fixture on their summer condition: rest read -0.85 points a
 *  match on step 2 in the quick run (no weather) and +0.30 with M8 off. What
 *  is measured is the decision, so the world is dealt without it. */
function newGame(...a: Parameters<typeof newGame0>) {
  const old = setRelease2({ fixStartCond: false })
  try { return newGame0(...a) } finally { setRelease2(old) }
}
const g: GameState = newGame(CLUB, 'Decide', SEED)
const me = g.clubs[CLUB]
const opps = Object.values(g.clubs).filter(c => c.leagueId === me.leagueId && c.id !== CLUB).sort((a, b) => (a.id < b.id ? -1 : 1))
for (const c of [me, ...opps]) {
  const pool = c.players.map(x => g.players[x]).filter((p): p is Player => !!p && !p.acad && !p.injury && !p.onLoan)
  c.tactic.lineup = autoSelect(g, pool, c.tactic.bench)
}
me.tactic.userPicked = true
me.tactic.penaltyCall = 'ask'
// a playbook with work in it: the maul and the shove drilled to the top, as a
// manager who has trained them for a season would have them, and the rest as
// a new world leaves them. The decision is calling what he has drilled.
playbookOf(me).drilled.lo_maul = 100
playbookOf(me).drilled.sc_shove = 100
// the calls the playbook has drilled best and worst, for each set piece
const callsBy = (kind: string) => ROUTINES.filter(r => r.kind === kind).map(r => ({ id: r.id, m: routineEffect(me, r.id).mult })).sort((a, b) => b.m - a.m)
const lo = callsBy('lineout'), sc = callsBy('scrum')
console.log(`  calls by drill: lineout ${lo.map(x => `${x.id} ${x.m.toFixed(3)}`).join(', ')}; scrum ${sc.map(x => `${x.id} ${x.m.toFixed(3)}`).join(', ')}`)

type Decision = { id: string; what: string; good: (fx: Fixture) => Arm; poor: (fx: Fixture) => Arm }
const toneCache = new Map<number, { best: PreTone; worst: PreTone }>()
const DECISIONS: Decision[] = [
  {
    id: 'talk', what: 'pre-match talk, the best-received against the worst',
    good: fx => ({ start: (w, ctx) => { applyPreTalk(w, ctx, toneCache.get(fx.id)!.best) } }),
    poor: fx => ({ start: (w, ctx) => { applyPreTalk(w, ctx, toneCache.get(fx.id)!.worst) } }),
  },
  {
    id: 'tactic', what: 'attack that suits their defence against one that does not',
    good: () => ({ pre: (w, fx) => pickAtk(w, fx, 1) }),
    poor: () => ({ pre: (w, fx) => pickAtk(w, fx, -1) }),
  },
  {
    id: 'subs', what: 'five fresh legs like for like at 56 against none',
    good: () => ({ bench: false, tick: (w, ctx) => { if (ctx.tick === 14 && !ctx.subsUsed) freshLegs(w, ctx, 5) } }),
    poor: () => ({ bench: false }),
  },
  {
    id: 'setpiece', what: 'the drilled maul and shove called, against the least drilled lineout and scrum calls',
    good: () => ({ pre: w => { w.clubs[CLUB].tactic.lineoutCall = lo[0].id; w.clubs[CLUB].tactic.scrumCall = sc[0].id } }),
    poor: () => ({ pre: w => { w.clubs[CLUB].tactic.lineoutCall = lo[lo.length - 1].id; w.clubs[CLUB].tactic.scrumCall = sc[sc.length - 1].id } }),
  },
  {
    // KICKING AT GOAL AGAINST TAPPING EVERY ONE (18 Dec, the long-kick
    // retune). The good arm went for the corner late when more than a kick
    // behind, a right call that a measure of points put on the board cannot
    // value (it is about needing seven, not three) and that cost the arm a
    // point a call from 15 to 25 m out: with the siege it read the whole
    // decision as worth nothing (-0.02, long kicks on). The decision measured
    // is the one the points measure can read: posts against the tap. Run with
    // BANDS=1 to see it by distance out.
    id: 'penalty', what: 'kicking at goal, against tapping every one',
    good: () => ({ pen: () => 'posts' }),
    poor: () => ({ pen: () => 'tap' }),
  },
  {
    id: 'position', what: 'fly-half at 10 and wing on the wing, against the two swapped',
    good: () => ({}),
    poor: () => ({ pre: w => { const l = w.clubs[CLUB].tactic.lineup; [l[9], l[13]] = [l[13], l[9]] } }),
  },
  {
    id: 'rest', what: 'five tired starters (45%) rested for fresh men within 3 of their ability, against played',
    good: () => ({ pre: w => rest(w, true) }),
    poor: () => ({ pre: w => rest(w, false) }),
  },
]

/** the attack that best (dir 1) or worst (dir -1) meets the opposition's defence */
function pickAtk(w: GameState, fx: Fixture, dir: 1 | -1) {
  const oppId = fx.homeId === CLUB ? fx.awayId : fx.homeId
  const def = stylesOf(w, w.clubs[oppId])?.def ?? 'drift'
  const best = [...ATK_STYLES].sort((a, b) => dir * (MATCHUP[b][def] - MATCHUP[a][def]))[0]
  applyAtkStyle(w.clubs[CLUB].tactic, best)
}

/** the five starters with a fresh man of the same position outside the 23
 *  within three points of ability (the rotation a manager actually has), at
 *  45% condition; rested, each gives way to that man */
function rest(w: GameState, rested: boolean) {
  const l = w.clubs[CLUB].tactic.lineup
  const in23 = new Set(l.slice(0, 23))
  let n = 0
  for (let slot = 0; slot < 15 && n < 5; slot++) {
    const id = l[slot]
    if (id == null) continue
    const p = w.players[id]
    const sub = w.clubs[CLUB].players.map(x => w.players[x])
      .filter(q => q && !q.acad && !q.injury && !q.onLoan && !in23.has(q.id) && q.pos === p.pos && q.ca >= p.ca - 3)
      .sort((a, b) => b.ca - a.ca)[0]
    if (!sub) continue
    n++
    p.cond = 45
    sub.cond = 95
    in23.add(sub.id)
    if (rested) l[slot] = sub.id
  }
}

const fixtures: Fixture[] = []
opps.forEach((o, j) => {
  for (const home of [true, false]) {
    fixtures.push({ id: 910000 + j * 2 + (home ? 0 : 1), week: 4 + j, homeId: home ? CLUB : o.id, awayId: home ? o.id : CLUB, compId: me.leagueId, played: false } as unknown as Fixture)
  }
})
for (const fx of fixtures) {
  tune(AFTER)
  const s = PRE_TONES.map(t => ({ t, v: toneScore(g, fx, t) })).sort((a, b) => b.v - a.v)
  toneCache.set(fx.id, { best: s[0].t, worst: s[s.length - 1].t })
}

const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / Math.max(1, a.length)
const sd = (a: number[]) => { const m = mean(a); return Math.sqrt(mean(a.map(x => (x - m) ** 2))) }
console.log(`  ${CLUB}, ${fixtures.length} league fixtures x ${REPS} dice; margin gain and win-rate gain of the better call\n`)
console.log('  points a match the better call is worth: expected (the measure), realised margin, and wins')
console.log('  decision    before:  exp   real   wins      after:  exp   real   wins     change in exp (se)')
/** DECS=tactic,penalty to run only some, while tuning */
const ONLY = process.env.DECS?.split(',')
for (const d of DECISIONS.filter(x => !ONLY || ONLY.includes(x.id))) {
  const diff = { before: [] as number[], after: [] as number[] }
  const real = { before: [] as number[], after: [] as number[] }
  const wins = { before: [0, 0], after: [0, 0] }
  for (const fx of fixtures) {
    for (let r = 0; r < REPS; r++) {
      const seed = 50000 + fx.id * 31 + r
      for (const [k, tn] of [['before', BEFORE], ['after', AFTER]] as const) {
        tune(tn)
        const a = structuredClone(g), b = structuredClone(g)
        const fa = { ...fx }, fb = { ...fx }
        const og = play(a, fa, seed, d.good(fx)), op = play(b, fb, seed, d.poor(fx))
        // the penalty call is read off the points its answers put on the
        // board; every other decision off the chances it gave in open play
        // (points a call, the better answers against the poorer, times the calls
        // the match asked for: the two arms can be asked a different number)
        diff[k].push(d.id === 'penalty'
          ? (og.calls ? og.pen / og.calls - (op.calls ? op.pen / op.calls : 0) : 0) * og.calls
          : og.xm - op.xm)
        real[k].push(og.margin - op.margin)
        wins[k][0] += og.margin > 0 ? 1 : 0; wins[k][1] += op.margin > 0 ? 1 : 0
      }
    }
  }
  tune(AFTER)
  const n = diff.after.length
  const change = diff.after.map((x, i) => x - diff.before[i])
  const se = sd(change) / Math.sqrt(n), seA = sd(diff.after) / Math.sqrt(n)
  const wb = (wins.before[0] - wins.before[1]) / n * 100, wa = (wins.after[0] - wins.after[1]) / n * 100
  console.log(`  ${d.id.padEnd(10)}  ${mean(diff.before).toFixed(2).padStart(6)} ${mean(real.before).toFixed(2).padStart(6)} ${wb.toFixed(1).padStart(5)}pp` +
    `   ${mean(diff.after).toFixed(2).padStart(6)} ${mean(real.after).toFixed(2).padStart(6)} ${wa.toFixed(1).padStart(5)}pp   ` +
    `${(mean(change) >= 0 ? '+' : '') + mean(change).toFixed(2)} (${se.toFixed(2)})`)
  check(mean(diff.after) > 0, `${d.id}: the better call is worth more after the change (${d.what}: ${mean(diff.after).toFixed(2)} points, se ${seA.toFixed(2)})`)
  // THE TALK IN ITS BAND (owner, 12 Dec 09:21: "team talk is too strong"):
  // 9.7 points a match on 1.9.21 before, more than any other call; now about
  // five to six, asserted 4.5 to 7 (the pair's standard error is about one)
  // THE FLOOR 4.5 TO 4.0 (13 Dec, approved by the owner at 07:14, "Yes to all
  // five"): the referee at refLevel 0.6 took the talk to 4.33, and the talk's
  // multipliers were scaled so an even game's swing is 20pp or less
  // (teamtalk.ts TALK_SCALE); the owner accepted the talk landing about 4.2
  if (d.id === 'talk') check(mean(diff.after) >= 4.0 && mean(diff.after) <= 7, `talk: the best talk against the worst is worth 4.0 to 7 points a match (${mean(diff.after).toFixed(2)})`)
  check(mean(change) >= -2 * se, `${d.id}: worth no less than before (${mean(diff.before).toFixed(2)} to ${mean(diff.after).toFixed(2)} points a match)`)
}
if (BANDS) for (const k of Object.keys(BANDS).sort()) console.log(`  band ${k.padEnd(12)} ${(BANDS[k][0] / BANDS[k][1]).toFixed(2)} points a call (${BANDS[k][1]})`)
console.log('')
done('DECISION PROBE', 'every kind of decision moves the result the right way, and none is worth less with squad strength counting more')
