// Commentary remembered across matches (QA audit N3): a bank's line heard in
// the last watched matches is passed over while an unheard one is left, on the
// same one draw; the post-draw swaps run down a list; the lines that keep one
// key rotate their wording.
import { describe, expect, it } from 'vitest'
import { rotateLine, said } from '../src/game/match/commentary'
import { fitReview, fitTryLine } from '../src/game/match/lines'
import type { LiveCtx } from '../src/game/match/live'
import type { Player } from '../src/game/model'

const ctxWith = (roll: number, heard?: string[], recent?: string[]) => {
  let draws = 0
  const ctx = { crng: () => { draws++; return roll }, recent: recent ? [...recent] : [], events: [], ...(heard ? { heard: new Set(heard) } : {}) } as unknown as LiveCtx
  return { ctx, draws: () => draws }
}
const BANK = ['a', 'b', 'c', 'd']

describe('lines heard last match', () => {
  it('with nothing heard, the pick is the old pick', () => {
    for (const r of [0, 0.3, 0.6, 0.99]) {
      const { ctx } = ctxWith(r)
      expect(said(ctx, BANK)).toBe(BANK[Math.floor(r * 4)])
    }
  })
  it('a heard line is passed over, on one draw', () => {
    const { ctx, draws } = ctxWith(0, ['a', 'b'])
    expect(said(ctx, BANK)).toBe('c')
    expect(draws()).toBe(1)
  })
  it('when every line was heard, the bank is used as before', () => {
    const { ctx } = ctxWith(0.99, BANK)
    expect(said(ctx, BANK)).toBe('d')
  })
  it('the swaps after the draw run down a list', () => {
    const back = { pos: 'WG' } as Player, prop = { pos: 'LP' } as Player
    // a back given the maul line: try6 as before, the next when try6 was heard
    expect(fitTryLine('comm.try4', back)).toBe('comm.try6')
    expect(fitTryLine('comm.try4', back, k => k === 'comm.try6')).toBe('comm.try3')
    expect(fitTryLine('comm.try9', prop, k => k === 'comm.try1')).toBe('comm.try11')
    // the TMO checked offside at the kick: a kick through, but not always the grubber
    expect(fitReview('comm.try1', 5, back)).toBe('comm.try8')
    expect(fitReview('comm.try1', 5, back, k => k === 'comm.try8')).toBe('comm.try14')
    expect(fitReview('comm.try1', 5, prop, k => k === 'comm.try8')).toBe('comm.try2')
  })
  it('one key, its wording rotated', () => {
    const F = ['x1', 'x2', 'x3']
    const { ctx } = ctxWith(0)
    const seen: string[] = []
    for (let i = 0; i < 4; i++) {
      const w = rotateLine(ctx, F, 'w_k')
      seen.push(w)
      ;(ctx.events as unknown as { v: Record<string, string> }[]).push({ v: { w_k: w } })
    }
    expect(seen).toEqual(['x1', 'x2', 'x3', 'x1'])
    const { ctx: c2 } = ctxWith(0, ['x1'])
    expect(rotateLine(c2, F, 'w_k')).toBe('x2')
  })
})
