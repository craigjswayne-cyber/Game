// Confidence (2.0.3, release2 confidence) and the social feed (socialFeed).
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { newGame } from '../src/game/newgame'
import { processWeekAndAdvance } from '../src/game/season'
import { RELEASE2_DEFAULTS, setRelease2 } from '../src/game/release2'
import { NAT_CALLED, NAT_LEFT, confDayF, confKick, confReport, natCalled, natLeft, natOmitted, noteGame, noteSelection } from '../src/game/confidence'
import { socialFeed } from '../src/game/social'
import { formTraits } from '../src/game/formtraits'
import { migrate } from '../src/game/save'
import { t, setLang } from '../src/game/i18n'

beforeEach(() => setRelease2(RELEASE2_DEFAULTS))
afterAll(() => setRelease2(RELEASE2_DEFAULTS))

const world = () => newGame('leicester', 'Test', 4321)
/** a man with no confidence trait, so the numbers are the plain ones */
const plain = (g: ReturnType<typeof world>) =>
  g.clubs[g.userClubId].players.map(id => g.players[id]).find(p => !formTraits(g.seed, p.id).conf && !p.injury)!

describe('confidence', () => {
  it('a call-up lifts it, being left out knocks it, good games wear the knock off', () => {
    const g = world(), p = plain(g)
    expect(confReport(g, p).value).toBe(50)
    natCalled(g, p)
    expect(p.cfNat).toBe(NAT_CALLED)
    expect(confReport(g, p).value).toBeGreaterThan(55)
    expect(confDayF(g, p)).toBeGreaterThan(1)
    natLeft(g, p)
    expect(p.cfNat).toBe(NAT_LEFT)
    expect(confDayF(g, p)).toBeLessThan(1)
    expect(confKick(g, p)).toBeLessThan(0)
    expect(confReport(g, p).reasons.map(r => r.k)).toContain('conf.natDown')
    noteGame(p, 7.5)
    expect(p.cfNat).toBeCloseTo(-0.45)
    noteGame(p, 7.5); noteGame(p, 7.5)
    expect(p.cfNat).toBeUndefined()
    expect(confDayF(g, p)).toBe(1)
  })

  it('only the men who were in the last squad are knocked, once', () => {
    const g = world(), p = plain(g)
    natCalled(g, p)
    natOmitted(g, p.nat, new Set(), () => true)
    expect(p.cfNat).toBe(NAT_LEFT)
    expect(p.natIn).toBeUndefined()
    p.cfNat = -0.1
    natOmitted(g, p.nat, new Set(), () => true)
    expect(p.cfNat).toBe(-0.1)
  })

  it('starting lifts it and being left out lowers it; the injured are not marked', () => {
    const g = world()
    const [a, b, c] = g.clubs[g.userClubId].players.map(id => g.players[id])
    b.injury = null; c.injury = { weeks: 3 } as never
    for (let i = 0; i < 4; i++) noteSelection(g, g.userClubId, new Set([a.id]), new Set([a.id]))
    expect(a.cfSel).toBeGreaterThan(0.5)
    expect(b.cfSel).toBeLessThan(-0.3)
    expect(c.cfSel).toBeUndefined()
  })

  it('switched off it writes nothing and counts for nothing', () => {
    const g = world(), p = plain(g)
    p.cfNat = -0.8
    setRelease2({ ...RELEASE2_DEFAULTS, confidence: false })
    expect(confDayF(g, p)).toBe(1)
    expect(confKick(g, p)).toBe(0)
    delete p.cfNat
    natCalled(g, p)
    expect(p.cfNat).toBeUndefined()
    for (let w = 0; w < 6; w++) processWeekAndAdvance(g)
    expect(Object.values(g.players).some(q => q.cfSel != null || q.cfNat != null || q.natIn)).toBe(false)
  })

  it('a save with no confidence fields, and one with bad ones, both load', () => {
    const g = world(), p = plain(g)
    p.cfNat = NaN
    const loaded = migrate(JSON.parse(JSON.stringify(g)))!
    expect(loaded.players[p.id].cfNat).toBeUndefined()
    processWeekAndAdvance(loaded)
  })
})

describe('the social feed', () => {
  it('only posts about things in the save, in every language, and reads the save without writing', () => {
    const g = world()
    for (let w = 0; w < 14; w++) processWeekAndAdvance(g)
    const before = JSON.stringify(g)
    const feed = socialFeed(g)
    expect(JSON.stringify(g)).toBe(before)
    expect(feed.length).toBeGreaterThan(0)
    for (const post of feed) {
      if (post.playerId != null) expect(g.players[post.playerId]).toBeTruthy()
    }
    for (const lang of ['en', 'fr', 'es', 'it', 'af', 'ja'] as const) {
      setLang(lang)
      for (const post of feed) {
        const s = t(post.k, post.v)
        expect(s).not.toBe(post.k)
        expect(s).not.toMatch(/[{}]/)
      }
    }
    setLang('en')
  })

  it('is empty when switched off', () => {
    const g = world()
    for (let w = 0; w < 6; w++) processWeekAndAdvance(g)
    setRelease2({ ...RELEASE2_DEFAULTS, socialFeed: false })
    expect(socialFeed(g)).toEqual([])
  })
})
