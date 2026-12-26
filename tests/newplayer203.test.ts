// 2.0.3, the new player (NA-01, NA-02, NA-03) and the sound switch (AS-01).
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { HANDBOOK } from '../src/ui/handbook'
import { LANGS, ensureLang, tIn } from '../src/game/i18n'
import { SLIDER_INFO } from '../src/game/tactics'

const src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8')
const CODES = ['LP', 'HK', 'TP', 'LK', 'FL', 'N8', 'SH', 'FH', 'CE', 'WG', 'FB']

describe('new player', () => {
  it('the welcome card opens Rugby words, and every Handbook tab shows', () => {
    expect(src('ui/Tutorial.tsx')).toContain("t('report.tutNewToRugby')")
    expect(src('ui/Tutorial.tsx')).toContain('openRugbyWords')
    expect(src('store/slices/settings.ts')).toContain("handbookAsk: 'words'")
    expect(src('ui/screens/Handbook.tsx')).toContain('hb-tabs')
  })

  it('the Handbook lists every position code, in every language', async () => {
    expect(HANDBOOK.some(e => e.cat === 'words' && e.a === 'handbook.a110')).toBe(true)
    for (const { code } of LANGS) {
      await ensureLang(code)
      const a = tIn(code, 'handbook.a110')
      for (const c of CODES) {
        expect(a).toContain(c)
        expect(a).toContain(tIn(code, `pos.${c}`))
      }
      for (const k of ['report.tutNewToRugby', 'settings.sound', 'settings.soundLine', 'handbook.a109'])
        expect(tIn(code, k), `${code} ${k}`).not.toBe(k)
    }
  })

  it('every team sheet spells its codes out', () => {
    for (const f of ['Selection', 'TeamReport', 'matchday/Preview', 'matchday/NationPreview'])
      expect(src(`ui/screens/${f}.tsx`), f).toContain('<PosKey />')
    expect(src('ui/components.tsx')).toContain('aria-label={name}')
  })

  it('every in-match slider has a word at both ends, explained in the Handbook', () => {
    for (const s of SLIDER_INFO) {
      expect(tIn('en', s.lo)).not.toBe(s.lo)
      expect(tIn('en', s.hi)).not.toBe(s.hi)
      expect(tIn('en', 'handbook.q109')).toContain(tIn('en', s.label))
    }
    for (const f of ['ui/screens/matchday/Touchline.tsx', 'ui/screens/matchday/TestDay.tsx']) expect(src(f)).toContain('className="dial-ends"')
    // both sheets of the 3D touchline: the club's dials and a Test's
    expect(src('world/match/touchline.ts').match(/\$\{endsHtml\(s\)\}/g)).toHaveLength(2)
    expect(HANDBOOK.some(e => e.cat === 'match' && e.a === 'handbook.a109')).toBe(true)
  })

  it('Settings has a sound switch on the same stored value as the match', () => {
    const s = src('ui/screens/Settings.tsx')
    expect(s).toContain('toggleSound()')
    expect(s).toContain("t('settings.sound')")
  })
})
