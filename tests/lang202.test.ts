/**
 * ---- 2.0.2 LANGUAGE FIXES ----
 * Counts of one (E1-01), gendered ordinals (E1-02), Japanese counts that are
 * not ranks (E2-01) and French elision before a name (E1-07).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { ensureLang, setLang, t, type Lang } from '../src/game/i18n'

const LANGS: Lang[] = ['en', 'fr', 'es', 'it', 'ja', 'af']
beforeAll(async () => { for (const l of LANGS) await ensureLang(l) })
afterAll(() => setLang('en'))
const say = (l: Lang, k: string, v?: Record<string, string | number>) => { setLang(l); return t(k, v) }

describe('a count of one takes the singular (E1-01)', () => {
  it('rounds played, starts, the suspension subject', () => {
    expect(say('en', 'fixtures.roundsPlayed', { n: 1 })).toBe('1 round played')
    expect(say('fr', 'fixtures.roundsPlayed', { n: 1 })).toBe('1 journée jouée')
    expect(say('es', 'fixtures.roundsPlayed', { n: 1 })).toBe('1 jornada disputada')
    expect(say('it', 'fixtures.roundsPlayed', { n: 1 })).toBe('1 giornata giocata')
    expect(say('af', 'fixtures.roundsPlayed', { n: 1 })).toBe('1 ronde gespeel')
    expect(say('en', 'player.appsStarts', { n: 1 })).toBe('(1 start)')
    expect(say('fr', 'player.appsStarts', { n: 1 })).toBe('(1 titularisation)')
    expect(say('en', 'news.suspendedSubj', { n: 1, player: 'X' })).toBe('X suspended 1 match')
    expect(say('fr', 'news.suspendedSubj', { n: 1, player: 'X' })).toBe('X suspendu 1 match')
    expect(say('es', 'news.suspendedSubj', { n: 1, player: 'X' })).toBe('X, sancionado 1 partido')
    expect(say('it', 'news.suspendedSubj', { n: 1, player: 'X' })).toBe('X squalificato per 1 giornata')
    expect(say('es', 'fixtures.roundsPlayed', { n: 3 })).toBe('3 jornadas disputadas')
  })
  it('"and one more of yours"', () => {
    expect(say('fr', 'news.campBlockRest', { n: 1 })).toContain('1 autre des vôtres')
    expect(say('es', 'news.capsMore', { n: 1, rows_ll: '[]' })).toContain('otro de los tuyos salió')
    expect(say('it', 'news.capsMore', { n: 1, rows_ll: '[]' })).toContain('un altro dei tuoi ne è uscito')
    expect(say('fr', 'news.capsMore', { n: 1, rows_ll: '[]' })).toContain('1 autre des vôtres s\'en est sorti')
  })
})

describe('ordinals agree with their noun (E1-02)', () => {
  it('feminine nouns in es, it and fr', () => {
    expect(say('es', 'news.tenure', { n_o: 5, w: 1, l: 1, cups: 1, cup_k: 'news.trophyOne' })).toContain('tu 5.ª temporada')
    expect(say('es', 'news.capMilestone', { n_o: 50, player: 'X', nationThe_k: 'x' })).toContain('50.ª internacionalidad')
    expect(say('es', 'news.careerTries', { n_o: 100, player: 'X' })).toContain('100.º ensayo')
    expect(say('it', 'news.tenure', { n_o: 5, w: 1, l: 1, cups: 1, cup_k: 'news.trophyOne' })).toContain('la tua 5ª stagione')
    expect(say('it', 'matchday.msApps', { n_o: 100 })).toContain('100ª presenza')
    expect(say('fr', 'news.aLeaguePosV2', { pos_o: 1, comp: 'X', coach_k: 'x', rows_ll: '[]', tail_k: 'x' })).toContain('à la 1re place')
    expect(say('fr', 'news.careerTries', { n_o: 1, player: 'X' })).toContain('le 1er essai')
  })
  it('no doubled ending on the next league title', () => {
    for (const l of LANGS) expect(say(l, 'legacy.hzNthTitle', { n_o: 3 }), l).not.toMatch(/(º|°|e|de|rd|位)\s?(º|°|位)/)
  })
  it('Afrikaans minute is not doubled (E2-03)', () => {
    expect(say('af', 'news.tryOfSeason', { min_o: 67, player: 'X', opp: 'Y', club: 'Z', text: '', tail_k: 'x' })).toContain('die 67ste minuut')
    expect(say('af', 'news.tryOfSeason', { min_o: 67, player: 'X', opp: 'Y', club: 'Z', text: '', tail_k: 'x' })).not.toContain('steste')
  })
})

describe('Japanese counts carry no rank mark (E2-01)', () => {
  const v = { player: 'X', n_o: 100, min_o: 67, w: 1, l: 1, cups: 1, cup_k: 'news.trophyOne', opp: 'Y', club: 'Z', text: '', tail_k: 'x', nationThe_k: 'x' }
  it.each(['news.careerTries', 'news.tryOfSeason', 'news.tenure', 'news.capMilestone', 'news.guardA', 'matchday.msApps', 'legacy.hzNthTitle'])('%s', k => {
    const s = say('ja', k, v)
    expect(s).not.toContain('位')
    expect(s).toMatch(/100|67/)
  })
  it('a league place still says 位', () => {
    expect(say('ja', 'news.memoTable', { pos_o: 3 })).toContain('3位')
  })
})

describe('French elides before a vowel (E1-07)', () => {
  it('de and que before a name', () => {
    expect(say('fr', 'news.careerTries', { n_o: 100, player: 'Antoine' })).toContain('carrière d\'Antoine')
    expect(say('fr', 'news.careerTries', { n_o: 100, player: 'Élodie' })).toContain('carrière d\'Élodie')
    expect(say('fr', 'news.careerTries', { n_o: 100, player: 'Hugo' })).toContain('carrière de Hugo')
    expect(say('fr', 'news.careerTries', { n_o: 100, player: 'Louis' })).toContain('carrière de Louis')
  })
  it('leaves other languages alone', () => {
    expect(say('es', 'news.careerTries', { n_o: 100, player: 'Antoine' })).toContain('de Antoine')
  })
})
