import { afterEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { topOnTab } from '../src/ui/visitState'

// C2-01: a tap on a tab takes the page back to its top
describe('topOnTab', () => {
  afterEach(() => vi.unstubAllGlobals())
  const tap = (isTab: boolean) => {
    vi.stubGlobal('requestAnimationFrame', (f: () => void) => { f(); return 0 })
    const box = { scrollTop: 500, contains: () => true }
    topOnTab({ target: { closest: () => (isTab ? {} : null) }, currentTarget: box })
    return box.scrollTop
  }
  it('scrolls up on a tab', () => expect(tap(true)).toBe(0))
  it('leaves other taps alone', () => expect(tap(false)).toBe(500))
  it('is wired to the column itself, not added by a once-only effect', () => {
    const app = readFileSync('src/ui/App.tsx', 'utf8')
    expect(app).toMatch(/<main[^\n]*onClick=\{topOnTab\}/)
  })
})
