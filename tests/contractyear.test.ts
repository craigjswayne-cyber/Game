// THE YEAR A CONTRACT RUNS OUT (1.9.18). A player: "a contract that ends 2027
// actually ends in 2028". contractEnds is the season a deal ends WITH, and the
// screens printed the year that season starts. The printed year has to be the
// summer the rollover actually takes him: after the last week of the season
// his deal ends with, and before the first week of the next.
import { describe, expect, it } from 'vitest'
import { contractYear, seasonLabel, seasonStart } from '../src/game/model'

describe('the year a contract runs out', () => {
  it('season 0 is 2026-27, so a deal ending with it runs to the summer of 2027', () => {
    expect(seasonLabel(0)).toBe('2026-27')
    expect(contractYear(0)).toBe(2027)
    expect(contractYear(1)).toBe(2028)
  })

  it('the end of June that year falls between the two seasons, for a long career', () => {
    for (let s = 0; s < 30; s++) {
      const end = Date.UTC(contractYear(s), 5, 30)
      expect(end).toBeGreaterThan(seasonStart(s))
      expect(end).toBeLessThan(seasonStart(s + 1))
    }
  })
})
