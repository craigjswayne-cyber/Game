import { describe, expect, it } from 'vitest'
import { capitaliseName, normaliseName } from '../src/ui/nameCase'

// Craig, 16 Dec 2026 (Samsung keyboard): a name typed in capitals reads as a
// capital and lower case; a name typed with its own capitals keeps them.
describe('normaliseName', () => {
  it('turns a name typed all in capitals into a capital and lower case', () => {
    expect(normaliseName('CRAIG', 'en-GB')).toBe('Craig')
    expect(normaliseName('CRAIG SWAYNE', 'en-GB')).toBe('Craig Swayne')
    expect(normaliseName('  CRAIG   SWAYNE ', 'en-GB')).toBe('  Craig   Swayne ')
  })
  it('handles hyphens and a one-letter prefix with an apostrophe', () => {
    expect(normaliseName("SEAN O'BRIEN", 'en-GB')).toBe("Sean O'Brien")
    expect(normaliseName('SMITH-JONES', 'en-GB')).toBe('Smith-Jones')
    expect(normaliseName("SEAN O'BRIEN-SMITH", 'en-GB')).toBe("Sean O'Brien-Smith")
    expect(normaliseName('D’ARCY', 'en-GB')).toBe('D’Arcy')
    expect(normaliseName('ÉMILE NTAMACK', 'fr-FR')).toBe('Émile Ntamack')
  })
  it('keeps the old behaviour for anything not all in capitals', () => {
    expect(normaliseName('Craig McAllister', 'en-GB')).toBe('Craig McAllister')
    expect(normaliseName('craig mcallister', 'en-GB')).toBe('Craig Mcallister')
    expect(normaliseName('jean-luc', 'en-GB')).toBe('Jean-Luc')
    expect(normaliseName("o'brien", 'en-GB')).toBe("O'brien")
  })
  it('leaves a single capital or initials alone', () => {
    expect(normaliseName('J', 'en-GB')).toBe('J')
    expect(normaliseName('A. Gaffer', 'en-GB')).toBe('A. Gaffer')
    expect(normaliseName('', 'en-GB')).toBe('')
  })
  it('capitaliseName is unchanged', () => {
    expect(capitaliseName('craig mcAllister', 'en-GB')).toBe('Craig McAllister')
  })
})
