// 1.9.19: a player won the English Women's Championship, was back in it the
// next season with nothing said, and asked whether promotion was in the game.
// The women's leagues are closed by design; the manager who wins one is told.
import { describe, expect, it } from 'vitest'
import { newGame } from '../src/game/newgame'
import { swapDivisions } from '../src/game/rollover/competitions'
import { CLOSED_SECOND } from '../src/game/model'

describe('champions of a league nobody goes up from', () => {
  it('the list names leagues the women\'s world really has', () => {
    const g = newGame('w:lichfield', 'Closed', 1919, undefined, 'coach', 'w')
    for (const id of CLOSED_SECOND) expect(g.comps[id]?.type).toBe('league')
  })

  it('the manager who wins one is told once, and stays where she is', () => {
    const g = newGame('w:lichfield', 'Closed', 1919, undefined, 'coach', 'w')
    const league = g.clubs['w:lichfield'].leagueId
    expect(CLOSED_SECOND).toContain(league)
    g.comps[league].champion = 'w:lichfield'
    const before = g.news.length
    swapDivisions(g)
    const told = g.news.slice(before).filter(n => n.k === 'news.closedChampions')
    expect(told).toHaveLength(1)
    expect(told[0].body).toContain('no promotion')
    expect(g.clubs['w:lichfield'].leagueId).toBe(league)
  })

  it('nobody else is told, and a men\'s career never hears it', () => {
    const w = newGame('w:lichfield', 'Closed', 1919, undefined, 'coach', 'w')
    const league = w.clubs['w:lichfield'].leagueId
    w.comps[league].champion = w.comps[league].teamIds.find(id => id !== 'w:lichfield')!
    swapDivisions(w)
    expect(w.news.some(n => n.k === 'news.closedChampions')).toBe(false)
    const m = newGame('dings', 'Closed', 1919)
    m.comps.natl1.champion = 'dings'
    swapDivisions(m)
    expect(m.news.some(n => n.k === 'news.closedChampions')).toBe(false)
  })
})
