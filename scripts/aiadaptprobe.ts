/**
 * ---- THE AI CHANGES ITS PLAN DURING A MATCH (1.9.21, owner, 11 Dec) ----
 *
 * "The game must be challenging; opponents should react." match/aiadapt.ts
 * gives every AI coach a look at the game at half time, after a score
 * against, around the hour and in the last ten, and one change at a time:
 * chase, chase hard, protect a lead, fix the breakdown, fix the set piece,
 * or counter what the manager has just switched to. This plays the same
 * fixtures on the same dice under three rules, in one build:
 *
 *   old   1.9.20 (one shift at ten points, a reactive coach's dial counter)
 *   new   this build's rule
 *   off   no AI change at all
 *
 * and holds:
 *   - changes are occasional: about one a side a match, never more than the
 *     coach's budget, and a stubborn coach makes fewer than an analyst, an
 *     analyst fewer than a reactive coach;
 *   - every kind of change happens somewhere, the counter only against a
 *     manager who has switched something;
 *   - each change has its line in the commentary at the minute it was made,
 *     ahead of every line of the minutes it changes;
 *   - comebacks: a side eight or more down at the hour wins or draws a little
 *     more often than with no change, and no more than twice as often;
 *   - the manager's side (fixed plan, a change of dials at half time in half
 *     the matches) wins a little less: 0 to 5 points (aim 1 to 3);
 *   - points, tries and blowouts move by little (bandcheck holds the bands);
 *   - the same match twice is the same match, and a reload replays it
 *     (resume.ts replayMatch, with the half-time change recorded).
 *
 *   npx vite-node scripts/aiadaptprobe.ts     (PROBE_QUICK=1: smaller sample)
 */
import { newGame } from '../src/game/newgame'
import { applyTacticsChange, autoSelect, beginMatch, openDressingRoom, playSegment, resolveDecision, stepTick, type LiveCtx } from '../src/game/matchEngine'
import { AI_ADAPT, type AdaptKind } from '../src/game/match/aiadapt'
import { archetypeOf, type Archetype } from '../src/game/oppcoach'
import { mulberry32 } from '../src/game/rng'
import { matchRng } from '../src/game/season'
import { replayMatch, type MatchCmd, type MatchResume } from '../src/game/resume'
import type { Fixture, GameState, Player } from '../src/game/model'
import { check, done, ok } from './lib/probe'

const QUICK = !!process.env.PROBE_QUICK
const WORLDS: [string, number][] = [['bath', 3], ['leinster', 5], ['toulouse', 7], ['bayonne', 11], ['northampton', 13], ['stormers', 17]]
  .slice(0, QUICK ? 3 : 6) as [string, number][]
const REPS = Number(process.env.REPS ?? (QUICK ? 3 : 8))
/** the world's own matches are only for the comeback and close-game shares */
const AI_REPS = Math.max(1, Math.round(REPS / 2))
const MODES = ['old', 'new', 'off'] as const
type Mode = typeof MODES[number]

interface Tally {
  n: number; userN: number; userW: number; userD: number; userM: number[]
  pts: number; tries: number; blow: number; close: number
  behind8: number; comeback: number
  changes: number; sides: number
  kinds: Record<string, number>
  byArch: Record<Archetype, { sides: number; changes: number }>
  most: number
}
const tally = (): Tally => ({
  n: 0, userN: 0, userW: 0, userD: 0, userM: [], pts: 0, tries: 0, blow: 0, close: 0, behind8: 0, comeback: 0, changes: 0, sides: 0,
  kinds: {}, byArch: { stubborn: { sides: 0, changes: 0 }, analyst: { sides: 0, changes: 0 }, reactive: { sides: 0, changes: 0 } }, most: 0,
})
const T: Record<Mode, Tally> = { old: tally(), new: tally(), off: tally() }
let lineMiss = 0, lineOrder = 0, lineSeen = 0, counterVsAi = 0

/** play on, every kickable penalty at the posts, as a skip does */
function playTo(g: GameState, ctx: LiveCtx, tick: number, cmds?: MatchCmd[]) {
  while (ctx.tick < tick && ctx.seg < 3) {
    if (ctx.awaiting) ctx.awaiting = null
    stepTick(g, ctx)
    if (ctx.decision) { cmds?.push({ kind: 'decide', choice: 'posts', at: ctx.tick }); resolveDecision(g, ctx, 'posts') }
  }
}

/** the manager's half-time change in half the matches: a faster, wider game */
function htSwitch(g: GameState, ctx: LiveCtx, cmds?: MatchCmd[]) {
  const t = g.clubs[g.userClubId].tactic
  t.style = Math.min(100, t.style + 30)
  t.tempo = Math.min(100, t.tempo + 25)
  cmds?.push({ kind: 'dials', style: t.style, tempo: t.tempo, kicking: t.kicking, aggression: t.aggression, at: ctx.tick })
  applyTacticsChange(g, ctx)
}

function record(mode: Mode, g: GameState, ctx: LiveCtx, at60: [number, number], userId: string | null) {
  const t = T[mode]
  const h = ctx.home.score, a = ctx.away.score
  t.n++; t.pts += h + a; t.tries += ctx.home.tries + ctx.away.tries
  if (Math.abs(h - a) > 40) t.blow++
  if (Math.abs(h - a) <= 7) t.close++
  for (const [mine, them, i] of [[h, a, 0], [a, h, 1]] as [number, number, number][]) {
    const m60 = at60[i] - at60[1 - i]
    if (m60 <= -8) { t.behind8++; if (mine >= them) t.comeback++ }
  }
  if (userId) {
    const us = ctx.home.teamId === userId ? h : a, them = ctx.home.teamId === userId ? a : h
    t.userN++; if (us > them) t.userW++; else if (us === them) t.userD++
    t.userM.push(us - them)
  }
  for (const side of [ctx.home, ctx.away]) {
    if (side.isUser) continue
    const arch = archetypeOf(side.teamId, g.clubs[side.teamId]?.rep ?? 78)
    const hist = side.adapt?.hist ?? []
    t.sides++; t.changes += hist.length; t.most = Math.max(t.most, hist.length)
    t.byArch[arch].sides++; t.byArch[arch].changes += hist.length
    for (const x of hist) t.kinds[x.k] = (t.kinds[x.k] ?? 0) + 1
    if (mode === 'new' && ctx.detail) {
      // its line, at its minute, ahead of everything in the minutes it changes
      // the k-th line is the k-th change: stamped at the look's minute (or the
      // beat after a score the tick before ran to), and nothing written ahead
      // of it is later than it
      const said = ctx.events.map((e, i) => [e, i] as const).filter(([e]) => e.teamId === side.teamId && (e.k ?? '').startsWith('comm.ai'))
      if (said.length !== hist.length) lineMiss += Math.abs(said.length - hist.length)
      hist.forEach((x, k) => {
        lineSeen++
        const s = said[k]
        if (!s) return
        const [e, i] = s
        // inside its tick: a tick is four minutes and stamps its lines t*4+1 to
        // t*4+4 (highlight/types.ts), and with the goal-line siege calling its
        // phases in the same tick the change's line can land a minute or two in
        if (e.min < x.t * 4 || e.min > x.t * 4 + 4) { lineMiss++; return }
        if (ctx.events.slice(0, i).some(p => p.min > e.min)) lineOrder++
        // and the next tick's lines (the minutes it changes) all come after it
        if (ctx.events.slice(i + 1).some(p => p.min < e.min)) lineOrder++
      })
      if (!(side === ctx.home ? ctx.away : ctx.home).isUser && hist.some(x => x.k === 'counter')) counterVsAi++
    }
  }
}

const t0 = Date.now()
let replayChecked = 0, replayOk = 0, twiceOk = 0
for (const [club, seed] of WORLDS) {
  const g0: GameState = newGame(club, 'AiAdapt', seed)
  const me = g0.clubs[club]
  const league = Object.values(g0.clubs).filter(c => c.leagueId === me.leagueId).sort((a, b) => (a.id < b.id ? -1 : 1))
  for (const c of league) {
    const pool = c.players.map(x => g0.players[x]).filter((p): p is Player => !!p && !p.acad && !p.injury && !p.onLoan)
    c.tactic.lineup = autoSelect(g0, pool, c.tactic.bench)
  }
  me.tactic.userPicked = true
  g0.week = 3
  const base = structuredClone(g0)
  const opps = league.filter(c => c.id !== club)
  let fid = 800000
  // the manager's matches: every opponent home and away, REPS dice each
  for (const opp of opps) {
    for (const home of [true, false]) {
      for (let r = 0; r < REPS; r++) {
        const sw = r % 2 === 1
        const fxId = fid++
        for (const mode of MODES) {
          AI_ADAPT.mode = mode
          const g = structuredClone(base)
          const fx = { id: fxId, week: g.week, homeId: home ? club : opp.id, awayId: home ? opp.id : club, compId: me.leagueId, played: false } as unknown as Fixture
          g.fixtures.push(fx)
          const ctx = beginMatch(g, fx, mulberry32(5000 + seed * 977 + fxId), mode === 'new' && r === 0, g.userClubId)
          ctx.assistantSubs = true
          playTo(g, ctx, 10)
          if (sw) htSwitch(g, ctx)
          playTo(g, ctx, 15)
          const at60: [number, number] = [ctx.home.score, ctx.away.score]
          playTo(g, ctx, 20)
          record(mode, g, ctx, at60, club)
        }
      }
    }
  }
  // the world's own matches: AI against AI, each pairing once a rep
  for (let i = 0; i + 1 < opps.length; i += 2) {
    for (let r = 0; r < AI_REPS; r++) {
      const fxId = fid++
      for (const mode of MODES) {
        AI_ADAPT.mode = mode
        const g = structuredClone(base)
        const fx = { id: fxId, week: g.week, homeId: opps[i].id, awayId: opps[i + 1].id, compId: me.leagueId, played: false } as unknown as Fixture
        g.fixtures.push(fx)
        const ctx = beginMatch(g, fx, mulberry32(7000 + seed * 977 + fxId), mode === 'new' && r === 0, null)
        playSegment(g, ctx)
        playSegment(g, ctx)
        const at60: [number, number] = [ctx.home.score, ctx.away.score]
        while (ctx.seg < 3) playSegment(g, ctx)
        record(mode, g, ctx, at60, null)
      }
    }
  }
  // the reload: the manager's match on its own dice, the half-time change in
  // the record, replayed from the pre-match save
  AI_ADAPT.mode = 'new'
  const real = base.fixtures.filter(f => f.compId === me.leagueId && (f.homeId === club || f.awayId === club)).sort((a, b) => a.week - b.week)[0]
  if (real) {
    const pre = structuredClone(base)
    pre.week = real.week
    const play = () => {
      const g = structuredClone(pre)
      const fx = g.fixtures.find(f => f.id === real.id)!
      const ctx = beginMatch(g, fx, matchRng(g), true, g.userClubId)
      ctx.manualInj = true
      openDressingRoom(g, ctx, null)
      const cmds: MatchCmd[] = []
      playTo(g, ctx, 10, cmds)
      htSwitch(g, ctx, cmds)
      // his injuries answered with the assistant's pick, as stepTick does
      playTo(g, ctx, 20, cmds)
      return { g, ctx, cmds }
    }
    const a = play(), b = play()
    const line = (e: LiveCtx['events'][number]) => `${e.min}|${e.type}|${e.teamId}|${e.playerId ?? ''}|${e.homeScore}-${e.awayScore}|${e.k ?? ''}`
    if (a.ctx.events.map(line).join('\n') === b.ctx.events.map(line).join('\n')) twiceOk++
    const rec: MatchResume = {
      v: 1, pre: structuredClone(pre), stream: 'match', inj: 'manual', fxId: real.id, userSideId: pre.userClubId, preTalk: null,
      mode: 'full', tick: 20, cursor: 0, cmds: a.cmds, season: pre.season, week: pre.week, savedAt: 0,
    }
    const back = replayMatch(rec.pre, rec)
    replayChecked++
    if (back && back.ctx.events.map(line).join('\n') === a.ctx.events.map(line).join('\n')) replayOk++
  }
  console.log(`  ${club}/${seed} done (${Math.round((Date.now() - t0) / 1000)}s)`)
}
AI_ADAPT.mode = 'new'

const pc = (a: number, b: number) => (b ? (100 * a / b) : 0)
console.log('\n  rule   matches  pts   tries  blow%  close%  behind8@60 comeback%  manager win%  draw%  AI changes/side')
for (const m of MODES) {
  const t = T[m]
  console.log(`  ${m.padEnd(5)} ${String(t.n).padStart(8)} ${(t.pts / t.n).toFixed(1).padStart(5)} ${(t.tries / t.n).toFixed(2).padStart(6)} ` +
    `${pc(t.blow, t.n).toFixed(1).padStart(6)} ${pc(t.close, t.n).toFixed(1).padStart(7)} ${String(t.behind8).padStart(10)} ` +
    `${pc(t.comeback, t.behind8).toFixed(1).padStart(9)} ${pc(t.userW, t.userN).toFixed(1).padStart(13)} ${pc(t.userD, t.userN).toFixed(1).padStart(6)} ` +
    `${(t.changes / t.sides).toFixed(2).padStart(9)}`)
}
const N = T.new
console.log('\n  new rule, changes by kind:', Object.entries(N.kinds).map(([k, v]) => `${k} ${v}`).join(', '))
for (const a of ['stubborn', 'analyst', 'reactive'] as Archetype[]) {
  const b = N.byArch[a]
  console.log(`  ${a.padEnd(9)} ${String(b.sides).padStart(5)} sides, ${(b.changes / Math.max(1, b.sides)).toFixed(2)} changes a match`)
}
console.log(`  most in one match ${N.most}; lines checked ${lineSeen}, missing ${lineMiss}, out of order ${lineOrder}; ${Math.round((Date.now() - t0) / 1000)}s`)

const per = N.changes / N.sides
ok(per >= 0.4 && per <= 1.6, `occasional: ${per.toFixed(2)} changes a side a match (0.4 to 1.6)`)
ok(N.most <= 3, `never more than a reactive coach's three in a match (${N.most})`)
const ar = (a: Archetype) => N.byArch[a].changes / Math.max(1, N.byArch[a].sides)
check(ar('stubborn') < ar('analyst') && ar('analyst') <= ar('reactive') + 0.05,
  `coach type matters: stubborn ${ar('stubborn').toFixed(2)} < analyst ${ar('analyst').toFixed(2)} <= reactive ${ar('reactive').toFixed(2)}`)
for (const k of ['chase', 'hard', 'protect', 'breakdown', 'setpiece', 'defence', 'counter'] as AdaptKind[]) ok((N.kinds[k] ?? 0) > 0, `the ${k} change happens (${N.kinds[k] ?? 0})`)
ok(counterVsAi === 0, 'the counter is only made against a manager')
ok(lineSeen > 20 && lineMiss === 0, `every change has its line at its minute (${lineSeen} checked, ${lineMiss} missing)`)
ok(lineOrder === 0, `and the line comes before the minutes it changes (${lineOrder} out of order)`)
const cbNew = pc(N.comeback, N.behind8), cbOff = pc(T.off.comeback, T.off.behind8), cbOld = pc(T.old.comeback, T.old.behind8)
// the sample's own noise: a share's standard error, twice, and never under half a point
// (18 Dec 2026) both shares are samples, so the gap between them carries
// both their noises: two standard errors of the DIFFERENCE, not of one share.
// At 8 reps the old tolerance read 8.2% against 10.2% as a fault; at 24 reps
// the same build read 8.1% against 8.3%.
const seOf = (p: number, n: number) => Math.sqrt((p / 100) * (1 - p / 100) / Math.max(1, n))
const cbTol = Math.max(0.5, 200 * Math.hypot(seOf(cbOff, T.off.behind8), seOf(cbNew, N.behind8)))
ok(cbNew >= cbOff - cbTol && cbNew <= Math.max(2 * cbOff, cbOff + 6), `comebacks possible, not common: ${cbNew.toFixed(1)}% new, ${cbOld.toFixed(1)}% old, ${cbOff.toFixed(1)}% off (noise ${cbTol.toFixed(1)})`)
const wNew = pc(N.userW, N.userN), wOff = pc(T.off.userW, T.off.userN)
// the same fixtures on the same dice: the manager's margin, match by match
const dm = N.userM.map((m, i) => m - T.off.userM[i])
const dmean = dm.reduce((s, x) => s + x, 0) / dm.length
const dse = Math.sqrt(dm.reduce((s, x) => s + (x - dmean) ** 2, 0) / dm.length / dm.length)
console.log(`  the manager's margin, new against off on the same fixtures: ${dmean.toFixed(2)} points a match (se ${dse.toFixed(2)})`)
ok(dmean < Math.max(0.3, 2 * dse), `the AI's changes cost the manager, not help him (${dmean.toFixed(2)} points a match)`)
// paired: only the matches whose result differs between the two rules carry noise
const flips = N.userM.filter((m, i) => Math.sign(m) !== Math.sign(T.off.userM[i])).length
const wTol = Math.max(0.5, 200 * Math.sqrt(flips) / Math.max(1, N.userN))
ok(wOff - wNew >= -wTol && wOff - wNew <= 5, `the manager wins a little less (${wOff.toFixed(1)}% to ${wNew.toFixed(1)}%, aim 1 to 3 points; noise ${wTol.toFixed(1)})`)
ok(Math.abs(N.pts / N.n - T.off.pts / T.off.n) <= 2, `points move by little (${(T.off.pts / T.off.n).toFixed(1)} to ${(N.pts / N.n).toFixed(1)})`)
ok(Math.abs(pc(N.blow, N.n) - pc(T.off.blow, T.off.n)) <= 2.5, `blowouts move by little (${pc(T.off.blow, T.off.n).toFixed(1)}% to ${pc(N.blow, N.n).toFixed(1)}%)`)
ok(twiceOk === WORLDS.length, `the same match twice is the same match (${twiceOk}/${WORLDS.length})`)
ok(replayChecked === WORLDS.length && replayOk === replayChecked, `a reload replays it, the half-time change in the record (${replayOk}/${replayChecked})`)
done('AI ADAPT PROBE', 'the AI changes its plan now and then, says so, and a reload replays it')
