// The transfer search by potential (2.0.3): it reads the scouts and nothing
// else, and only for players of 23 and under.
import { describe, expect, it } from 'vitest'
import { newGame } from '../src/game/newgame'
import { paRange, POT_MAX_AGE, seenPotential } from '../src/game/scoutknow'

describe('potential on the transfer search', () => {
  const g = newGame('bath', 'Pot', 5)
  const others = Object.values(g.players).filter(p => p.clubId !== g.userClubId)

  it('is not offered for a man over 23', () => {
    expect(POT_MAX_AGE).toBe(23)
    for (const p of others.filter(p => p.age > 23)) expect(seenPotential(g, p)).toBeNull()
  })
  it('is nothing for a young man the scouts have not read', () => {
    const unread = others.filter(p => p.age <= 23 && (p.sc ?? 20) < 35)
    expect(unread.length).toBeGreaterThan(0)
    for (const p of unread) expect(seenPotential(g, p)).toBeNull()
  })
  it('is the scouts\' band, never the number, even on a full file', () => {
    for (const p of others.filter(p => p.age <= 23).slice(0, 200)) {
      p.sc = 100
      const r = seenPotential(g, p)!
      expect(r).toEqual(paRange(g, p))
      expect(r[1]).toBeGreaterThan(r[0])
    }
  })
})
