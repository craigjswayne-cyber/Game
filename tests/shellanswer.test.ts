import { describe, expect, it } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'
import { holdIsHere } from '../src/ui/answerHere'

// P-04: the held Continue button does something on the screen it names
describe('holdIsHere', () => {
  it('knows the screen each hold sends to', () => {
    expect(holdIsHere('press', 'press')).toBe(true)
    expect(holdIsHere('board', 'finances')).toBe(true)
    expect(holdIsHere('offers', 'offers')).toBe(true)
    expect(holdIsHere('squad', 'country')).toBe(true)
    expect(holdIsHere('press', 'home')).toBe(false)
    expect(holdIsHere('mail', 'inbox')).toBe(false)
  })
  it('each of those screens marks its choices', () => {
    for (const s of ['Press', 'Offers', 'Finances', 'Country']) {
      expect(readFileSync(`src/ui/screens/${s}.tsx`, 'utf8'), s).toMatch(/data-answer[ =>}\n]/)
    }
  })
  it('has the button label in all six languages', () => {
    for (const f of readdirSync('src/locales').filter(f => f.endsWith('.json'))) {
      const d = JSON.parse(readFileSync(`src/locales/${f}`, 'utf8'))
      expect(d.dayroom.answerBelow, f).toBeTruthy()
    }
  })
})
