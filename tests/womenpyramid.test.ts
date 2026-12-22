// 1.9.19 (owner: "Yes relegation and promotion do this for the womens leagues
// too"). The women's leagues were closed at every level; the English and
// French tiers now swap their bottom club and champion each summer.
import { describe, expect, it } from 'vitest'
import { newGame } from '../src/game/newgame'
import { swapDivisions } from '../src/game/rollover/competitions'
import { CLOSED_SECOND, RELEGATES, leagueTier } from '../src/game/model'
import { sortTable } from '../src/game/schedule'

const world = () => newGame('w:lichfield', 'Up', 1920, undefined, 'coach', 'w')

describe('the women\'s leagues go up and down', () => {
  it('the two top flights relegate, the two second tiers are second tiers, nothing is closed', () => {
    expect(RELEGATES).toEqual(expect.arrayContaining(['w:pwr', 'w:e1']))
    expect(leagueTier('w:champ')).toBe(2)
    expect(leagueTier('w:e2')).toBe(2)
    expect(leagueTier('w:pwr')).toBe(1)
    expect(CLOSED_SECOND).toEqual([])
  })

  it('the manager who wins the Championship goes up, with the story and the budget', () => {
    const g = world()
    g.comps['w:champ'].champion = 'w:lichfield'
    const down = sortTable(g.comps['w:pwr'].table).map(r => r.teamId).pop()!
    const budget = g.clubs['w:lichfield'].wageBudget
    swapDivisions(g)
    expect(g.clubs['w:lichfield'].leagueId).toBe('w:pwr')
    expect(g.clubs[down].leagueId).toBe('w:champ')
    expect(g.news.some(n => n.k === 'news.promoted')).toBe(true)
    expect(g.celebration?.icon).toBe('promoted')
    expect(g.clubs['w:lichfield'].wageBudget).toBeGreaterThanOrEqual(budget)
  })

  it('France swaps too, and the manager only hears of it in the round-up', () => {
    const g = world()
    const up = sortTable(g.comps['w:e2'].table)[0].teamId
    const down = sortTable(g.comps['w:e1'].table).map(r => r.teamId).pop()!
    swapDivisions(g)
    expect(g.clubs[up].leagueId).toBe('w:e1')
    expect(g.clubs[down].leagueId).toBe('w:e2')
    expect(g.news.some(n => n.k === 'news.upAndDown')).toBe(true)
  })

  it('a men\'s career is untouched by the two new rows', () => {
    const g = newGame('dings', 'Up', 1920)
    expect(() => swapDivisions(g)).not.toThrow()
    expect(Object.values(g.clubs).every(c => !c.leagueId.startsWith('w:'))).toBe(true)
  })
})
