/** 2.0.2 world and career fixes (QA wave 3). */
import { describe, expect, it } from 'vitest'
import { newGame } from '../src/game/newgame'
import { agreeFee, signOnTerms } from '../src/game/ai'
import { aiLoans } from '../src/game/ailoans'
import { migrate } from '../src/game/save'
import { capBill } from '../src/game/cap'

describe('B2-01: a man on loan between AI clubs', () => {
  it('cannot be bought from the borrower', () => {
    const g = newGame('bath', 'Loanee', 5)
    const made = aiLoans(g)
    const p = made.length ? made[0].p : Object.values(g.players).find(q => q.loanFrom)!
    g.clubs.bath.budget = 1e8
    expect(agreeFee(g, p.id, 5e6).ok).toBe(false)
    expect(signOnTerms(g, p.id, 5e6, 20_000, 0, false).ok).toBe(false)
    expect(g.clubs.bath.players).not.toContain(p.id)
  })
  it('a save where he was already bought keeps him', () => {
    const g = newGame('bath', 'Loanee', 5)
    const p = g.players[g.clubs.bath.players[0]]
    p.loanFrom = 'bristol'; p.loanShare = 0.5
    expect(migrate(g).players[p.id].loanFrom).toBeNull()
  })
})

describe('B2-02: nobody starts over the salary cap', () => {
  it.each(['toulouse', 'w:bristol'])('%s', id => {
    const g = newGame(id, 'Cap', 1)
    for (const c of Object.values(g.clubs)) {
      const cap = c.leagueId ? g.caps?.[c.leagueId] : undefined
      if (typeof cap === 'number') expect(capBill(g, c), c.id).toBeLessThanOrEqual(cap)
    }
  })
})
