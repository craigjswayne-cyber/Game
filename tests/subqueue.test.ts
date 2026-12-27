// A change called in play waits for the next scrum, penalty or lineout
// (owner, 2.0.3). The pick is held on ctx.subQueue, goes in at the engine's
// next step (the moment a change made at a stoppage has always taken effect)
// and is told at that block's first set piece.
import { describe, expect, it } from 'vitest'
import { newGame } from '../src/game/newgame'
import { processWeekAndAdvance, userFixtureThisWeek } from '../src/game/season'
import {
  beginMatch, cancelQueuedSub, isSetPiece, openDressingRoom, makeSubstitution, queueSubstitution, requestSubstitution, resolveDecision,
  stepTick, subsGoNow,
} from '../src/game/matchEngine'
import { MAX_SUBS } from '../src/game/match/selection'
import { mulberry32 } from '../src/game/rng'
import { matchRng } from '../src/game/season'
import { replayMatch, type MatchResume } from '../src/game/resume'
import type { LiveCtx } from '../src/game/match/live'
import type { GameState } from '../src/game/model'

const base = (() => {
  const g = newGame('bath', 'Queue', 99)
  let fx = userFixtureThisWeek(g)
  while (!fx) { processWeekAndAdvance(g); fx = userFixtureThisWeek(g) }
  return { g, fxId: fx.id }
})()

/** the same match, `ticks` blocks in, stopped with the ball in open play */
function at(seed: number, ticks: number) {
  const g: GameState = structuredClone(base.g)
  const fx = g.fixtures.find(f => f.id === base.fxId)!
  const ctx = beginMatch(g, fx, mulberry32(seed), true, g.userClubId)
  for (let i = 0; i < ticks; i++) step(g, ctx)
  const mine = ctx.home.teamId === g.userClubId ? ctx.home : ctx.away
  // a call or an interval would make the change at once: play past it for these
  ctx.awaiting = null
  const out = () => mine.lineup.slice(8, 15).find(id => id != null && mine.onPitch.has(id) && !ctx.subQueue?.some(q => q.outId === id))!
  const bench = () => mine.lineup.slice(18).find(id => id != null && !mine.onPitch.has(id) && !mine.ratings.has(id)
    && !ctx.subQueue?.some(q => q.inId === id))!
  return { g, ctx, mine, out, bench }
}
function step(g: GameState, ctx: LiveCtx) {
  if (ctx.decision) resolveDecision(g, ctx, 'posts')
  ctx.awaiting = null
  stepTick(g, ctx)
}
const finish = (g: GameState, ctx: LiveCtx) => {
  while (ctx.seg < 3) { step(g, ctx); if (ctx.decision) resolveDecision(g, ctx, 'posts') }
}
/** a seed whose block `ticks` ends in open play */
const openPlay = (ticks: number, from = 1) => {
  for (let s = from; s < from + 200; s++) if (!subsGoNow(at(s, ticks).ctx)) return s
  throw new Error('no open play')
}

describe('a queued change', () => {
  it('waits for the next step and is told after a set piece', () => {
    const seed = openPlay(3)
    const { g, ctx, mine, out, bench } = at(seed, 3)
    const o = out(), i = bench(), n = ctx.events.length
    expect(requestSubstitution(g, ctx, o, i)).not.toBe('')
    expect(ctx.subQueue).toHaveLength(1)
    expect(mine.onPitch.has(o)).toBe(true)
    expect(ctx.events).toHaveLength(n)
    step(g, ctx)
    expect(ctx.subQueue).toHaveLength(0)
    expect(mine.onPitch.has(i)).toBe(true)
    const line = ctx.events.findIndex(e => e.k === 'comm.subFromBench' && e.playerId === i)
    expect(line).toBeGreaterThanOrEqual(n)
    // he is not named before he has come on, and the change is told after a set
    // piece unless the block names him (or runs out) before one
    const mention = ctx.events.findIndex(e => e.playerId === i)
    expect(['comm.outOfCover', 'comm.subFromBench']).toContain(ctx.events[mention].k)
    const next = ctx.events[line + 1]
    expect(ctx.events.slice(n, mention).some(isSetPiece) || !next || next.playerId === i || ['HT', 'BRK', 'FT'].includes(next.type)).toBe(true)
  })

  it('gives the same match as the change made there and then', () => {
    let moved = 0
    for (let k = 0; k < 40; k++) {
      const ticks = [2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 13, 14, 16, 17, 18, 19][k % 16]
      const seed = openPlay(ticks, 1000 + k * 7)
      const a = at(seed, ticks), b = at(seed, ticks)
      const o = a.out(), i = a.bench()
      makeSubstitution(a.g, a.ctx, o, i)
      requestSubstitution(b.g, b.ctx, o, i)
      finish(a.g, a.ctx)
      finish(b.g, b.ctx)
      expect([b.ctx.home.score, b.ctx.away.score]).toEqual([a.ctx.home.score, a.ctx.away.score])
      expect([...b.mine.ratings]).toEqual([...a.mine.ratings])
      const words = (c: LiveCtx) => c.events.map(e => e.text).sort()
      expect(words(b.ctx)).toEqual(words(a.ctx))
      if (b.ctx.events.findIndex(e => e.playerId === i) !== a.ctx.events.findIndex(e => e.playerId === i)) moved++
    }
    expect(moved).toBeGreaterThan(20)
  })

  it('can be taken back, and counts against the law while it waits', () => {
    const { g, ctx, mine, out, bench } = at(openPlay(3), 3)
    const o = out(), i = bench()
    requestSubstitution(g, ctx, o, i)
    cancelQueuedSub(ctx, i)
    step(g, ctx)
    expect(mine.onPitch.has(o) || !mine.lineup.includes(o)).toBe(true)
    expect(mine.onPitch.has(i)).toBe(false)

    const c = at(openPlay(3), 3)
    c.ctx.subsUsed = MAX_SUBS - 1
    requestSubstitution(c.g, c.ctx, c.out(), c.bench())
    requestSubstitution(c.g, c.ctx, c.out(), c.bench())
    expect(c.ctx.subQueue).toHaveLength(1)
  })

  it('is called off, out loud, if the man can no longer be replaced', () => {
    const { g, ctx, mine, out, bench } = at(openPlay(3), 3)
    const o = out(), i = bench()
    requestSubstitution(g, ctx, o, i)
    mine.onPitch.delete(o)
    const used = ctx.subsUsed
    step(g, ctx)
    expect(ctx.events.some(e => e.k === 'comm.subCalledOff')).toBe(true)
    expect(mine.onPitch.has(i)).toBe(false)
    expect(ctx.subsUsed).toBe(used)
  })

  it('replays from the record to the same match', () => {
    const pre: GameState = structuredClone(base.g)
    const g: GameState = structuredClone(pre)
    const fx = g.fixtures.find(f => f.id === base.fxId)!
    const ctx = beginMatch(g, fx, matchRng(g), true, g.userClubId)
    openDressingRoom(g, ctx, null)
    const cmds: MatchResume['cmds'] = []
    const mine = ctx.home.teamId === g.userClubId ? ctx.home : ctx.away
    const free = () => mine.lineup.slice(18).filter(id => id != null && !mine.onPitch.has(id) && !mine.ratings.has(id)) as number[]
    const on = () => mine.lineup.slice(8, 15).filter(id => id != null && mine.onPitch.has(id)) as number[]
    // through half time: one queued and left in, one queued and taken back
    while (ctx.tick < 14) {
      if (ctx.decision) { cmds.push({ at: ctx.tick, kind: 'decide', choice: 'posts' }); resolveDecision(g, ctx, 'posts') }
      ctx.awaiting = null
      stepTick(g, ctx)
      if (ctx.tick === 6 || ctx.tick === 10) {
        ctx.awaiting = null
        const o = on()[0], i = free()[0]
        queueSubstitution(g, ctx, o, i)
        cmds.push({ at: ctx.tick, kind: 'qsub', outId: o, inId: i })
        if (ctx.tick === 10) { cancelQueuedSub(ctx, i); cmds.push({ at: ctx.tick, kind: 'unqsub', inId: i }) }
      }
    }
    const back = replayMatch(structuredClone(pre), {
      v: 1, pre, stream: 'match', fxId: base.fxId, userSideId: g.userClubId, preTalk: null, mode: 'full',
      tick: ctx.tick, cursor: 0, cmds, season: pre.season, week: pre.week, savedAt: 0,
    } as MatchResume)!
    expect([back.ctx.home.score, back.ctx.away.score, back.ctx.subsUsed]).toEqual([ctx.home.score, ctx.away.score, ctx.subsUsed])
    expect(back.ctx.events.map(e => e.text)).toEqual(ctx.events.map(e => e.text))
  })

  it('is dropped at full time', () => {
    const { g, ctx, out, bench } = at(openPlay(19), 19)
    const i = bench()
    ctx.tick = 20
    ctx.subQueue = [{ outId: out(), inId: i }]
    stepTick(g, ctx)
    expect(ctx.subQueue).toHaveLength(0)
    expect(ctx.events.some(e => e.playerId === i)).toBe(false)
  })
})
