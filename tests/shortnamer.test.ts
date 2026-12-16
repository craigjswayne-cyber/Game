// QA MIN-4 (16 Dec 2026): two Smiths on the pitch read as initial and surname.
import { describe, expect, it } from 'vitest'
import { shortNamer } from '../src/game/surname'

describe('shortNamer', () => {
  it('gives the initial where two on the pitch share a surname', () => {
    const f = shortNamer(['Fin Smith', 'Robbie Smith', 'Henry Pollock'])
    expect(f('Fin Smith')).toBe('F. Smith')
    expect(f('Robbie Smith')).toBe('R. Smith')
    expect(f('Henry Pollock')).toBe('Pollock')
  })
  it('keeps the plain surname, particles and all, when nobody shares it', () => {
    const f = shortNamer(['Fin Smith', 'Jack van Poortvliet', 'Fin Smith'])
    expect(f('Fin Smith')).toBe('Smith')
    expect(f('Jack van Poortvliet')).toBe('van Poortvliet')
  })
})
