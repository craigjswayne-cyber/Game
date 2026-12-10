// Fourteen on the pitch while a man is in the bin (1.9.21, feedback of 8 Dec
// 2026: "when there's play going on you're always 15 even with a card").
// The highlight reads who is off from the lines (build.ts offShirts) and
// leaves that many discs off the canvas (hiddenSlots).
import { describe, expect, it } from 'vitest'
import { newGame } from '../src/game/newgame'
import { simMatch } from '../src/game/matchEngine'
import { mulberry32 } from '../src/game/rng'
import { hiddenSlots, offShirts } from '../src/ui/highlight/build'
import type { MatchEvent } from '../src/game/model'

const ev = (min: number, type: MatchEvent['type'], teamId: string, playerId?: number, k?: string): MatchEvent =>
  ({ min, type, teamId, playerId, k, text: '', fld: 50, homeScore: 0, awayScore: 0 })

describe('who is off at a line', () => {
  const shirt = (id?: number) => (id == null ? undefined : id)
  const lines = [ev(10, 'YC', 'a', 7), ev(12, 'SUB', 'a'), ev(15, 'RC', 'b', 4), ev(20, 'SUB', 'a', 7, 'comm.binBack'), ev(22, 'SUB', 'a')]
  it('a yellow is off until the line that brings him back', () => {
    expect(offShirts(lines, 1, 'a', shirt)).toEqual([6])
    expect(offShirts(lines, 4, 'a', shirt)).toEqual([])
  })
  it('a red is off for good, and the other side keeps its fifteen', () => {
    expect(offShirts(lines, 4, 'b', shirt)).toEqual([3])
    expect(offShirts(lines, 1, 'b', shirt)).toEqual([])
  })
})

describe('the discs left off', () => {
  const frames = 4
  const carry = new Float32Array(frames * 30)
  carry[0 * 30 + 9] = 1 // the attack's 10 has the ball in frame 0
  it('leaves off the man himself, or another who never touches the ball', () => {
    expect([...hiddenSlots([6], carry, frames, 0)]).toEqual([6])
    const h = hiddenSlots([9], carry, frames, 0)
    expect(h.size).toBe(1)
    expect(h.has(9)).toBe(false)
    expect(hiddenSlots([1, 9], carry, frames, 0).size).toBe(2)
    expect(hiddenSlots(undefined, carry, frames, 15).size).toBe(0)
  })
})

describe('in a real match', () => {
  it('every card shown leaves its side a man light on the pitch at the next line', () => {
    const g = newGame('bayonne', 'Bin', 4)
    const fxs = g.fixtures.filter(f => g.clubs[f.homeId] && g.clubs[f.awayId] && f.compId !== 'fr').slice(0, 40)
    let seen = 0
    fxs.forEach((fx, i) => {
      const lines = simMatch(g, fx, mulberry32(400 + i), true).events
      const ctxShirt = (id?: number) => (id == null ? undefined : 1 + (id % 15))
      lines.forEach((e, j) => {
        if ((e.type !== 'YC' && e.type !== 'RC') || j + 1 >= lines.length) return
        expect(offShirts(lines, j + 1, e.teamId, ctxShirt).length).toBeGreaterThanOrEqual(1)
        seen++
      })
    })
    expect(seen).toBeGreaterThan(20)
  })
})
