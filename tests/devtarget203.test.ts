// The development target on a young man's page says what the growth rules do
// (2.0.3). Each claim is checked against the rule itself, not a copy of it.
import { describe, expect, it } from 'vitest'
import { newGame } from '../src/game/newgame'
import type { GameState, Player } from '../src/game/model'
import { devTarget, STARTS_AGE } from '../src/game/devtarget'
import { devFactor } from '../src/game/rollover/ageing'
import { driveParts } from '../src/game/devproject'

/** A young senior of the manager's, set to this age with no coaching noise. */
function lad(age: number): { g: GameState; p: Player } {
  const g = newGame('bath', 'Target', 9)
  const p = g.clubs[g.userClubId].players.map(id => g.players[id]).find(x => x && !x.acad && !x.onLoan)!
  p.age = age
  return { g, p }
}
/** The summer's factor as agePlayers meets it: stats stashed, a year older. */
function summer(g: GameState, p: Player, starts: number): number {
  return devFactor(g, { ...p, age: p.age + 1, lastStarts: starts })
}
const keys = (g: GameState, p: Player) => devTarget(g, p)!.lines.map(l => l.k)

describe('the starts target', () => {
  it('is where the summer is at its best, and no start past it adds more', () => {
    const { g, p } = lad(20)
    const { of } = devTarget(g, p)!.starts!
    expect(summer(g, p, of)).toBeGreaterThan(summer(g, p, of - 1))
    expect(summer(g, p, of + 10)).toBe(summer(g, p, of))
  })
  it('warns at the count that holds him back', () => {
    const { g, p } = lad(20)
    for (let n = 0; n <= 10; n++) {
      p.stats.starts = n
      const held = summer(g, p, n) < summer(g, p, 5)
      expect(keys(g, p).includes('devTarget.startsFew'), `${n} starts`).toBe(held)
      expect(keys(g, p).includes('devTarget.startsMet'), `${n} starts`).toBe(summer(g, p, n) === summer(g, p, 10))
    }
  })
  it('is shown exactly while starts still move the summer', () => {
    for (let age = 18; age <= 23; age++) {
      const { g, p } = lad(age)
      const moves = summer(g, p, 0) !== summer(g, p, 10)
      expect(devTarget(g, p)!.starts !== null, `age ${age}`).toBe(moves)
      expect(moves).toBe(age <= STARTS_AGE)
    }
  })
})

describe('the week line', () => {
  it('agrees with the weekly minutes term', () => {
    const { g, p } = lad(20)
    g.week = 20
    for (let since = 0; since <= 8; since++) {
      p.lastWk = g.week - since
      // the term carries a centring of -0.037 whatever he did
      const term = driveParts(g, p).minutes + 0.037
      const want = term > 0.01 ? 'devTarget.weekPlayed' : term < -0.01 ? 'devTarget.weekIdle' : 'devTarget.weekKeep'
      expect(keys(g, p), `${since} weeks`).toContain(want)
    }
  })
})

describe('who gets one', () => {
  it('only your own players of 23 and under', () => {
    const { g, p } = lad(24)
    expect(devTarget(g, p)).toBeNull()
    const other = Object.values(g.players).find(x => x.clubId && x.clubId !== g.userClubId && x.age <= 22)!
    expect(devTarget(g, other)).toBeNull()
  })
  it('never reads his potential', () => {
    const { g, p } = lad(20)
    const before = JSON.stringify(devTarget(g, p))
    p.pa = p.ca
    expect(JSON.stringify(devTarget(g, p))).toBe(before)
  })
})
