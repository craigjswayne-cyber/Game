// A man's season by competition (1.9.21, feedback of 8 Dec 2026: "If LBB has
// scored 30 tries in the Top 14, you go into the Champions Cup stats and he
// has 30 there too"). match/compstats.ts files each match under its
// competition; the boards read the competition's own; the season is the sum.
import { describe, expect, it } from 'vitest'
import { newGame } from '../src/game/newgame'
import { processWeekAndAdvance } from '../src/game/season'
import { seasonBoards, compPool } from '../src/game/leaders'
import { CS_KEYS, compStatsOf } from '../src/game/match/compstats'
import { simMatch } from '../src/game/matchEngine'
import { mulberry32 } from '../src/game/rng'

describe('a season of Top 14 and Continental Shield at Bayonne', () => {
  const g = newGame('bayonne', 'Split', 1921)
  for (let w = 0; w < 20; w++) processWeekAndAdvance(g)
  const shield = g.fixtures.filter(f => f.compId === 'chc' && f.played)

  it('has played league and cup rugby', () => {
    expect(shield.length).toBeGreaterThan(0)
    expect(g.fixtures.some(f => f.compId === 'top14' && f.played)).toBe(true)
  })
  it('every man\'s competitions add up to his season, figure by figure', () => {
    let checked = 0
    for (const p of Object.values(g.players)) {
      if (!p.cstats) continue
      for (const k of ['apps', 'starts', 'tries', 'points', 'cons', 'pens', 'drops', 'yc', 'rc', 'motm', 'mins', 'tkl', 'tklM', 'conA', 'penA'] as const) {
        const sum = Object.keys(p.cstats).reduce((s, c) => s + (compStatsOf(g, p, c)[k] ?? 0), 0)
        expect([p.id, k, sum]).toEqual([p.id, k, p.stats[k] ?? 0])
      }
      const r = Object.keys(p.cstats).reduce((s, c) => s + compStatsOf(g, p, c).ratingSum, 0)
      expect(Math.abs(r - p.stats.ratingSum)).toBeLessThan(0.01 * Object.keys(p.cstats).length)
      checked++
    }
    expect(checked).toBeGreaterThan(500)
  })
  it('the cup\'s try board counts cup tries only, the league\'s league tries only', () => {
    const cup = seasonBoards(g, 'chc').tries
    const league = seasonBoards(g, 'top14').tries
    expect(cup.length).toBeGreaterThan(0)
    for (const r of cup) expect(r.n).toBe(compStatsOf(g, r.p, 'chc').tries)
    for (const r of league) expect(r.n).toBe(compStatsOf(g, r.p, 'top14').tries)
    // and the season's leading try scorer's cup figure is not his season's
    const lead = Object.values(g.players).filter(p => p.cstats?.chc && p.cstats?.top14)
      .sort((a, b) => b.stats.tries - a.stats.tries)[0]
    expect(lead).toBeDefined()
    expect(compStatsOf(g, lead, 'chc').tries).toBeLessThan(lead.stats.tries)
  })
  it('nobody is on a cup board who has not played in the cup', () => {
    for (const e of compPool(g, 'chc')) expect(e.s.apps).toBeGreaterThan(0)
    const inCup = new Set(shield.flatMap(f => [f.homeId, f.awayId]))
    for (const e of compPool(g, 'chc')) expect(e.p.cstats?.chc).toBeDefined()
    expect(inCup.size).toBeGreaterThan(0)
  })
})

describe('thirty in the league and four in Europe', () => {
  const g = newGame('bayonne', 'LBB', 77)
  const lbb = Object.values(g.players).find(p => p.clubId === 'bayonne' && p.pos === 'WG')!
  const row = (vals: Partial<Record<typeof CS_KEYS[number], number>>) => CS_KEYS.map(k => vals[k] ?? 0)
  lbb.cstats = { top14: row({ apps: 20, tries: 30, points: 150 }), chc: row({ apps: 4, tries: 4, points: 20 }) }
  lbb.stats.apps = 24; lbb.stats.tries = 34; lbb.stats.points = 170

  it('shows 30 on the league board, 4 on the cup board and 34 for the season', () => {
    expect(seasonBoards(g, 'top14').tries.find(r => r.p.id === lbb.id)?.n).toBe(30)
    expect(seasonBoards(g, 'chc').tries.find(r => r.p.id === lbb.id)?.n).toBe(4)
    expect(lbb.stats.tries).toBe(34)
  })
})

describe('a season already under way when 1.9.21 arrives', () => {
  const g = newGame('bayonne', 'Old', 31)
  for (let w = 0; w < 6; w++) processWeekAndAdvance(g)
  // as a save from 1.9.20 reads: the season so far, never split
  for (const p of Object.values(g.players)) delete p.cstats
  const squad = Object.values(g.players).filter(p => p.clubId === 'bayonne')
  const before = new Map(squad.map(p => [p.id, { apps: p.stats.apps, tries: p.stats.tries }]))
  const man = squad.find(p => p.stats.apps > 0)!

  it('reads his season as his league\'s, and nothing in the cup', () => {
    expect(compStatsOf(g, man, 'top14').apps).toBe(before.get(man.id)!.apps)
    expect(compStatsOf(g, man, 'chc').apps).toBe(0)
  })
  it('files the earlier season under the league at his next match, and the match under its own competition', () => {
    const fx = g.fixtures.find(f => f.compId === 'chc' && !f.played && (f.homeId === 'bayonne' || f.awayId === 'bayonne'))!
    simMatch(g, fx, mulberry32(9), false)
    const played = squad.filter(p => compStatsOf(g, p, 'chc').apps > 0 && before.get(p.id)!.apps > 0)
    expect(played.length).toBeGreaterThan(10)
    for (const p of played) {
      const b = before.get(p.id)!
      expect([p.id, compStatsOf(g, p, 'top14').apps, compStatsOf(g, p, 'top14').tries]).toEqual([p.id, b.apps, b.tries])
      expect(compStatsOf(g, p, 'chc').apps).toBe(1)
      expect(p.stats.apps).toBe(b.apps + 1)
    }
  })
})
