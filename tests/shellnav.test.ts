import { describe, expect, it, vi } from 'vitest'
import { navSlice } from '../src/store/slices/nav'
import { noteVisit } from '../src/ui/visitState'

vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} })

const slice = () => {
  let st: any = { nav: [{ screen: 'home' }], saveSlot: 'A' }
  const set = (f: any) => { st = { ...st, ...(typeof f === 'function' ? f(st) : f) } }
  const s = navSlice(set as never, (() => st) as never)
  return { s, nav: () => st.nav.map((e: any) => `${e.screen}${e.param ?? ''}`), top: () => st.nav[st.nav.length - 1] }
}

// C2-04: tapping the button for the page on screen does not stack copies of it
describe('go', () => {
  it('does not push the page already on top', () => {
    const { s, nav } = slice()
    s.go('squad'); s.go('squad'); s.go('squad')
    expect(nav()).toEqual(['home', 'squad'])
  })
  it('keeps a visit the reader changed, so Back returns to it', () => {
    const { s, nav, top } = slice()
    s.go('squad')
    noteVisit(top(), 'view', true)
    s.go('squad')
    expect(nav()).toEqual(['home', 'squad', 'squad'])
    s.go('squad')
    expect(nav()).toEqual(['home', 'squad', 'squad'])
  })
  it('still pushes the same screen with another param', () => {
    const { s, nav } = slice()
    s.go('player', 1); s.go('player', 2)
    expect(nav()).toEqual(['home', 'player1', 'player2'])
  })
})
