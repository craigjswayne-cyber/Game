// The writing fixes of 2.0.3 (QA W1, W3, W4, W5, W6).
import { afterEach, describe, expect, it } from 'vitest'
import { newGame } from '../src/game/newgame'
import { processWeekAndAdvance } from '../src/game/season'
import { beginMatch, playHalf } from '../src/game/matchEngine'
import { generatePress } from '../src/game/media'
import { migrate } from '../src/game/save'
import { briefSaid } from '../src/game/match/subs'
import { RELEASE2_DEFAULTS, setRelease2 } from '../src/game/release2'
import { careerRows, type GameState, type MatchEvent } from '../src/game/model'
import { tIn } from '../src/game/i18n'
import { mulberry32 } from '../src/game/rng'
import en from '../src/locales/en.json'
import fr from '../src/locales/fr.json'
import es from '../src/locales/es.json'
import it_ from '../src/locales/it.json'
import ja from '../src/locales/ja.json'
import af from '../src/locales/af.json'

afterEach(() => setRelease2(RELEASE2_DEFAULTS))

/** twenty weeks of one club, every question answered and swept as season.ts
 *  sweeps it: the most often any once-a-season question came round about the
 *  same man, and how often each was asked at all */
function room(g: GameState): { most: number; asked: string[] } {
  const seen = new Map<number, string>()
  for (let week = 20; week < 40; week++) {
    g.week = week
    g.press = g.press.filter(q => !q.answered || week - q.week <= 2)
    generatePress(g, () => 0.7)
    for (const q of g.press) {
      const stem = /^press\.(referee|standoff|weather|oldboy|kidstart|seats|leak|century|bench|comeback|home|weight)Q/.exec(q.qk ?? '')?.[1]
      if (stem) seen.set(q.id, `${stem}|${q.playerId ?? ''}`)
      q.answered = true
    }
  }
  const n: Record<string, number> = {}
  for (const k of seen.values()) n[k] = (n[k] ?? 0) + 1
  return { most: Math.max(0, ...Object.values(n)), asked: Object.keys(n) }
}
/** a squad with one man in his last season */
function club(): { g: GameState; man: number } {
  const g = newGame('leicester', 'Press', 11)
  const c = g.clubs[g.userClubId]
  const man = c.tactic.lineup[9]!
  for (const id of c.players) g.players[id].contractEnds = id === man ? g.season : g.season + 3
  g.press = []
  return { g, man }
}

describe('W1: a once-a-season question is asked once a season', () => {
  it('is not asked again after the answered one is swept', () => {
    const r = room(club().g)
    expect(r.asked.length).toBeGreaterThan(1)
    expect(r.most).toBe(1)
  })
  it('came round again before (switch off)', () => {
    setRelease2({ writingFix203: false })
    expect(room(club().g).most).toBeGreaterThan(1)
  })
  it('an older save starts from what is still in its room, and keeps it through a load', () => {
    const { g, man } = club()
    g.week = 22
    g.press = [{ id: g.nextId++, week: 21, season: g.season, outlet: 'Oval Times', question: 'x', qk: 'press.standoffQ1', playerId: man, options: [], answered: true }]
    delete g.pressAsked
    generatePress(g, () => 0.7)
    const loaded = migrate(JSON.parse(JSON.stringify(g)) as GameState)
    expect(loaded.pressAsked).toContain(`${g.season}|press.standoffQ|${man}`)
    loaded.press = []
    expect(room(loaded).asked).not.toContain(`standoff|${man}`)
  })
})

/** detailed matches, their lines */
function matches(n: number): MatchEvent[][] {
  const out: MatchEvent[][] = []
  for (let seed = 1; seed <= n; seed++) {
    const g = newGame('leicester', 'Lines', 9000 + seed)
    const fx = g.fixtures.find(f => f.week >= 2 + seed % 5 && g.clubs[f.homeId] && g.clubs[f.awayId])!
    const ctx = beginMatch(g, fx, mulberry32(300 + seed), true)
    ctx.assistantSubs = true
    playHalf(g, ctx); playHalf(g, ctx)
    out.push(ctx.events)
  }
  return out
}
/** short sieges told as long ones, phase counts left in front of a siege, and
 *  "run the clock down" before the hour or not in front */
function faults(all: MatchEvent[][]) {
  let shortTries = 0, stale = 0, clock = 0
  for (const ev of all) for (let i = 0; i < ev.length; i++) {
    const e = ev[i]
    if (/^comm\.trySiege\d$/.test(e.k ?? '') && Number(e.v?.n) <= 4) shortTries++
    if (/^comm\.siegeStart/.test(e.k ?? '')) {
      for (let j = i - 1; j >= Math.max(0, i - 3); j--)
        if (/^comm\.pbpPhases/.test(ev[j].k ?? '') && ev[j].teamId === e.teamId && ev[j].min === e.min) stale++
    }
    if (e.v?.brief_k === 'comm.briefManage' && e.min < 60) clock++
  }
  return { shortTries, stale, clock }
}

describe('W3 and W4: match lines that fit the moment', () => {
  it('no long-siege words for a short one, no stray phase count, no early clock-running', () => {
    expect(faults(matches(60))).toEqual({ shortTries: 0, stale: 0, clock: 0 })
  }, 120_000)
  it('the same matches had them before (switch off)', () => {
    setRelease2({ writingFix203: false })
    const f = faults(matches(60))
    expect(f.shortTries).toBeGreaterThan(0)
    expect(f.stale).toBeGreaterThan(0)
    expect(f.clock).toBeGreaterThan(0)
  }, 120_000)
  it('run the clock down only from the hour and in front', () => {
    const side = { score: 10 }, other = { score: 3 }
    const ctx = { home: side, away: other } as never
    expect(briefSaid(ctx, side as never, 'comm.briefManage', 70)).toBe('comm.briefManage')
    expect(briefSaid(ctx, side as never, 'comm.briefManage', 45)).toBe('comm.briefControl')
    expect(briefSaid(ctx, other as never, 'comm.briefManage', 70)).toBe('comm.briefControl')
    expect(briefSaid(ctx, side as never, 'comm.briefShore', 45)).toBe('comm.briefShore')
  })
})

const LANGS = { en, fr, es, it: it_, ja, af }
describe('W5: the two milestone stories', () => {
  it('quote the count once and put nothing in front of the derby name', () => {
    for (const [lang, d] of Object.entries(LANGS)) {
      const news = (d as unknown as { news: Record<string, string> }).news
      expect(news.ledgerUnbeaten, lang).not.toMatch(/Ten |Dix |Diez |Dieci |Tien |10/)
      expect(news.ledgerFirstDerby.startsWith('{derby}'), lang).toBe(true)
    }
  })
})

describe('W6: a farewell does not quote a handful of appearances', () => {
  it('leaves the figures out under 50', () => {
    const g = newGame('leicester', 'Bow', 5)
    while (g.week < 12) processWeekAndAdvance(g)
    processWeekAndAdvance(g)
    const story = g.news.find(n => n.k === 'news.bowOne' || n.k === 'news.bowTwo')!
    expect(story).toBeDefined()
    const cvs = JSON.parse(String(story.v!.cvs_l)) as { k: string; name: string; apps: number }[]
    for (const c of cvs) {
      const p = Object.values(g.players).find(x => x.name === c.name)!
      expect(c.apps).toBeLessThanOrEqual(careerRows(p).reduce((s, r) => s + r.apps, 0) + p.stats.apps)
      expect(c.k === 'news.cvBare').toBe(c.apps < 50)
      for (const lang of ['en', 'fr', 'es', 'it', 'ja', 'af'] as const)
        if (c.apps < 50) expect(tIn(lang, c.k, c)).not.toContain('{')
    }
    expect(story.body).not.toMatch(/\b\d appearances?\b/)
  }, 120_000)
})
