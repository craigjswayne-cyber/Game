// QA D-01: the note the player reads under the academy question.
import { describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { newGame } from '../src/game/newgame'
import { ACAD_CALL_WEEK, academyCalls } from '../src/game/acadcall'
import { capBill } from '../src/game/cap'
import type { GameState } from '../src/game/model'

const held = vi.hoisted(() => ({ game: null as unknown }))
vi.mock('../src/store', () => ({ useStore: (pick: (s: { game: unknown }) => unknown) => pick(held) }))

import AcadCapNote from '../src/ui/AcadCapNote'

describe('the academy cap note', () => {
  it('shows the bill, and the assistant speaks up only when a yes goes over', () => {
    const g: GameState = newGame('bath', 'Note', 11)
    held.game = g
    g.week = ACAD_CALL_WEEK
    const club = g.clubs.bath
    const lad = club.players.map(id => g.players[id]).find(p => p.acad)!
    lad.age = 20
    academyCalls(g)
    const item = g.press.find(q => q.playerId === lad.id)!
    const html = () => renderToStaticMarkup(createElement(AcadCapNote, { item }))
    g.caps![club.leagueId] = capBill(g, club) * 2
    expect(html()).toContain('data-acad-cap="under"')
    expect(html()).not.toContain('role="alert"')
    g.caps![club.leagueId] = capBill(g, club)
    expect(html()).toContain('Your assistant')
    expect(html()).not.toMatch(/\{|press\./)
  })
})
