// 1.9.19: the Welsh Super Division (data/leagues/cymru.ts), added on a
// player's request.
import { describe, expect, it } from 'vitest'
import { newGame } from '../src/game/newgame'
import { CYMRU } from '../src/data/leagues/cymru'
import { DREAMS } from '../src/game/dream'
import { leagueTier, NO_ROAD_UP, RELEGATES } from '../src/game/model'
import { leaguePrize } from '../src/game/rollover/finance'

describe('the Welsh Super Division', () => {
  it('is ten clubs playing each other home and away', () => {
    const g = newGame('pontypool', 'Cymru', 1920)
    const c = g.comps.cymru
    expect(c.teamIds).toHaveLength(10)
    expect(g.fixtures.filter(f => f.compId === 'cymru' && !f.stage)).toHaveLength(90)
    expect(g.clubs.pontypool.leagueId).toBe('cymru')
    expect(g.clubs.pontypool.country).toBe('WAL')
  })

  it('does not reuse the three names the game already gave the regions', () => {
    const g = newGame('pontypool', 'Cymru', 1920)
    const names = Object.values(g.clubs).map(c => c.name)
    expect(new Set(names).size).toBe(names.length)
    for (const id of ['cardiff', 'ospreys', 'dragons']) expect(g.clubs[id].leagueId).toBe('urc')
  })

  it('every squad covers every shirt, real men first', () => {
    for (const c of CYMRU) {
      for (const pos of ['LP', 'HK', 'TP', 'LK', 'FL', 'N8', 'SH', 'FH', 'CE', 'WG', 'FB']) {
        expect(c.players.filter(p => p.pos === pos).length, `${c.id} ${pos}`).toBeGreaterThanOrEqual(pos === 'N8' || pos === 'FH' || pos === 'FB' ? 2 : 3)
      }
    }
    const pooler = CYMRU.find(c => c.id === 'pontypool')!
    // the 20 men of the 25 Sep 2026 team sheet lead the list, the generated fill follows
    const names = pooler.players.map(p => p.name)
    expect(names).toContain('Carrick McDonough')
    expect(names.indexOf('Carrick McDonough')).toBeLessThan(20)
    expect(names.indexOf('Kieran Meek')).toBeLessThan(20)
  })

  it('has nowhere to go up to, and its clubs are never offered a climb', () => {
    expect(NO_ROAD_UP).toContain('cymru')
    expect(RELEGATES).not.toContain('cymru')
    const ctx = { clubId: 'pontypool', clubName: 'Pontypool RFC', leagueId: 'cymru' } as Parameters<NonNullable<typeof DREAMS[number]['applies']>>[0]
    for (const id of ['topflight', 'bottom']) expect(DREAMS.find(d => d.id === id)!.applies!(ctx)).toBe(false)
  })

  it('is paid as a third tier', () => {
    expect(leagueTier('cymru')).toBe(3)
    expect(leaguePrize('cymru', 10, 0, true)).toBe(10 * 60_000 + Math.round(5.5 * 60_000) + 250_000)
  })
})
