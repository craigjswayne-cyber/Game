// 2.0.1 (I-4): a squad left to slide gets one quiet word a season, and no
// fixture's dice move for it.
import { beforeAll, describe, expect, it } from 'vitest'
import { newGame } from '../src/game/newgame'
import { SQUAD_WATCH_WEEK, squadStrength, squadWatch } from '../src/game/squadwatch'
import type { GameState } from '../src/game/model'

let base: GameState
beforeAll(() => { base = newGame('bath', 'Test', 11) }, 60_000)

const lookedAt = (over: Partial<NonNullable<GameState['squadMark']>> = {}) => {
  const g = structuredClone(base)
  g.season = 1; g.week = SQUAD_WATCH_WEEK
  g.squadMark = { clubId: g.userClubId, season: 0, avg: squadStrength(g) + 3, signings: g.mgr.signings, tier: 1, ...over }
  const id = g.nextId
  squadWatch(g)
  return { g, note: g.news.filter(n => n.k === 'news.squadSlide'), id }
}

describe('the assistant and a sliding squad', () => {
  it('says so once, without taking an id', () => {
    const { g, note, id } = lookedAt()
    expect(note.length).toBe(1)
    expect(note[0].body).not.toContain('{')
    expect(g.nextId).toBe(id)
    squadWatch(g)
    expect(g.news.filter(n => n.k === 'news.squadSlide').length).toBe(1)
  })
  it('keeps quiet for a manager who has signed', () => {
    expect(lookedAt({ signings: base.mgr.signings - 1 }).note.length).toBe(0)
  })
  it('keeps quiet when the squad has held up', () => {
    expect(lookedAt({ avg: squadStrength(base) + 1 }).note.length).toBe(0)
  })
  it('speaks after a relegation', () => {
    expect(lookedAt({ avg: squadStrength(base), tier: 0 }).note.length).toBe(1)
  })
  it('does not compare across clubs or a gap, and marks where it stands', () => {
    expect(lookedAt({ clubId: 'leicester' }).note.length).toBe(0)
    const { g, note } = lookedAt({ season: -1 })
    expect(note.length).toBe(0)
    expect(g.squadMark).toMatchObject({ season: 1, clubId: g.userClubId })
  })
})
