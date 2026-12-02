// HOW LONG A BOUGHT MAN SIGNS FOR (1.9.19). A player: no way to choose the
// number of years for a bought man, as there is for free agents and renewals.
import { describe, expect, it } from 'vitest'
import { newGame } from '../src/game/newgame'
import { askingPrice, buyTerm, buyTermsDemand, personalTermsDemand, signOnTerms } from '../src/game/ai'
import type { GameState, Player } from '../src/game/model'

function world() {
  const g: GameState = newGame('northampton', 'Terms', 1811)
  const user = g.clubs[g.userClubId]
  user.budget = 50_000_000; user.balance = 50_000_000
  // cheap men at other clubs, so the cap and the wage budget are not the story
  const targets = Object.values(g.players)
    .filter((p): p is Player => !!p.clubId && p.clubId !== user.id && !p.acad && !p.onLoan && !p.loanFrom && p.ca <= 66 && p.age >= 22)
    .sort((a, b) => a.id - b.id)
  return { g, user, targets }
}
/** Buy the first man who will sign on these terms; the test is about the length. */
function buy(g: GameState, targets: Player[], pick: (p: Player) => boolean, years?: number, wageOf?: (p: Player) => number) {
  for (const p of targets.filter(pick)) {
    const wage = wageOf ? wageOf(p) : buyTermsDemand(g, p, years ?? buyTerm(p))
    const r = signOnTerms(g, p.id, askingPrice(g, p), wage, 0, false, false, false, years)
    if (r.ok) return p
  }
  throw new Error('nobody signed')
}

describe('the length of a bought man\'s deal', () => {
  it('what he chooses himself has not moved: three seasons under thirty, two from thirty', () => {
    const { g, targets } = world()
    const young = buy(g, targets, p => p.age < 30)
    expect(young.contractEnds).toBe(g.season + 3)
    const old = buy(g, targets, p => p.age >= 30)
    expect(old.contractEnds).toBe(g.season + 2)
  })

  it('and his own length costs what it always did', () => {
    const { g, targets } = world()
    for (const p of targets.slice(0, 40)) {
      const was = personalTermsDemand(g, p)
      const now = buyTermsDemand(g, p, buyTerm(p))
      // the same figure, on the 50 a week the sheet steps in, never under it
      expect(now).toBeGreaterThanOrEqual(was)
      expect(now - was).toBeLessThanOrEqual(25)
    }
  })

  it('one, two or three seasons can be asked for, and that is what he signs', () => {
    for (const years of [1, 2, 3]) {
      const { g, targets } = world()
      const p = buy(g, targets, x => x.age < 30, years)
      expect(p.contractEnds).toBe(g.season + years)
    }
  })

  it('a length he would not have chosen costs more, and his own wage will not buy it', () => {
    const { g, targets } = world()
    const p = targets.find(x => x.age < 30)!
    expect(buyTermsDemand(g, p, 1)).toBeGreaterThan(buyTermsDemand(g, p, 3))
    expect(buyTermsDemand(g, p, 2)).toBeGreaterThan(buyTermsDemand(g, p, 3))
    // offering well under the one-season ask is refused
    const low = Math.round(buyTermsDemand(g, p, 1) * 0.8 / 50) * 50
    expect(signOnTerms(g, p.id, askingPrice(g, p), low, 0, false, false, false, 1).ok).toBe(false)
  })
})
