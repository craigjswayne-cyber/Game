// 1.9.20 (owner: "Scale it"): prize money by division, with a mid-table
// club's cheque left exactly where it was, because AI boards budget on it.
import { describe, expect, it } from 'vitest'
import { leaguePrize } from '../src/game/rollover/finance'

const total = (id: string, n: number) => Array.from({ length: n }, (_, i) => leaguePrize(id, n, i, false)).reduce((a, b) => a + b, 0)

describe('prize money by division', () => {
  it('the top flight is what it always was', () => {
    expect(leaguePrize('prem', 10, 0, true)).toBe(10 * 120_000 + 1_500_000)
    expect(leaguePrize('top14', 14, 13, false)).toBe(120_000)
  })

  it('the pot below the title is the same size in every tier, so the average club gets what it got', () => {
    for (const [id, n] of [['champ', 14], ['prod2', 16], ['natl1', 14], ['w:champ', 20], ['w:e2', 10]] as const) {
      expect(total(id, n)).toBe(total('prem', n))
    }
  })

  it('the title is worth less the further down, and so is the gap from top to bottom', () => {
    const prem = leaguePrize('top14', 14, 0, true), champ = leaguePrize('champ', 14, 0, true), nat = leaguePrize('natl1', 14, 0, true)
    expect(prem).toBe(3_180_000)
    expect(champ).toBe(2_085_000)
    expect(nat).toBe(1_540_000)
    const gap = (id: string) => leaguePrize(id, 14, 0, false) - leaguePrize(id, 14, 13, false)
    expect(gap('natl1')).toBeLessThan(gap('champ'))
    expect(gap('champ')).toBeLessThan(gap('top14'))
  })
})
