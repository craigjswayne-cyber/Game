import { describe, expect, it } from 'vitest'
import { cleanName, MANAGER_NAME_MAX } from '../src/ui/nameCase'

describe('cleanName (2.0.1, B-4 and B-5)', () => {
  it('caps the length', () => {
    expect([...cleanName('a'.repeat(300))]).toHaveLength(MANAGER_NAME_MAX)
  })
  it('strips invisible and direction-override characters', () => {
    expect(cleanName('\u200B\u200B')).toBe('')
    expect(cleanName('\u200D\u3164')).toBe('')
    expect(cleanName('Bob \u202Eevil\u200B')).toBe('Bob evil')
  })
  it('keeps emoji families, flags and other scripts', () => {
    for (const n of ['👨‍👩‍👧 Gaffer', '🏴\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067}\u{E007F} Sam', 'محمد', '田中 太郎', "Sean O'Brien"]) expect(cleanName(n)).toBe(n)
  })
})
