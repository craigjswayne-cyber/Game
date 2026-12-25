import { describe, expect, it } from 'vitest'
import { newGame } from '../src/game/newgame'
import { repairSheet } from '../src/game/match/selection'
import { splitFor } from '../src/game/bench'
import { rotateSheet } from '../src/ui/screens/matchday/rotate'

// C1-06: resting men costs their shirts, not the whole twenty-three
describe('rotateSheet', () => {
  it('changes only the resting men', () => {
    const g = newGame('leicester', 'Tester', undefined, 7)
    const club = g.clubs[g.userClubId]
    const sheet = repairSheet(g, club, club.tactic.lineup, splitFor(club))
    const rest = new Set([sheet[0]!, sheet[9]!])
    const out = rotateSheet(g, club, sheet, rest)
    expect(out).toHaveLength(23)
    for (let i = 0; i < 23; i++) {
      if (rest.has(sheet[i]!)) expect(rest.has(out[i]!), `shirt ${i + 1}`).toBe(false)
      else expect(out[i], `shirt ${i + 1}`).toBe(sheet[i])
    }
    expect(new Set(out).size).toBe(23)
  })
})
