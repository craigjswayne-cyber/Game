// The match report's first line follows how the match went (QA audit MAJ-2).
import { describe, expect, it } from 'vitest'
import { reportFamily, reportOpener, scorePath } from '../src/game/match/scorepath'

/** a path as [minute, home, away] after each score */
const ev = (xs: [number, number, number][]) => xs.map(([min, homeScore, awayScore]) => ({ min, homeScore, awayScore }))
const rolls = Array.from({ length: 20 }, (_, i) => i / 20)

describe('report opener from the score path', () => {
  it('the QA match: Exeter 34-43 Northampton, 8-0 down, behind at 53, a point up at 71, is no "ahead early"', () => {
    const e = ev([[1, 3, 0], [13, 8, 0], [20, 8, 7], [30, 15, 7], [38, 15, 14], [45, 22, 14], [48, 22, 21], [50, 22, 28], [53, 29, 28], [60, 29, 35], [66, 34, 35], [76, 34, 42], [77, 34, 43]])
    const p = scorePath(e, false, 34, 43) // Northampton away
    expect(p.maxDef).toBe(8)
    expect(reportFamily(p)).toBe('comeback')
    for (const r of rolls) expect(reportOpener(p, r)).not.toBe('news.mrComfort2')
  })
  it('led from the first minute to the last: the led-throughout lines are allowed', () => {
    const p = scorePath(ev([[5, 7, 0], [20, 14, 0], [35, 21, 3], [60, 28, 3]]), true, 28, 3)
    expect(reportFamily(p)).toBe('rout')
    expect(new Set(rolls.map(r => reportOpener(p, r)))).toEqual(new Set(['news.mrRout1', 'news.mrRout2', 'news.mrRout3']))
  })
  it('a win that was behind early cannot read as control from the first minute', () => {
    const p = scorePath(ev([[3, 0, 5], [20, 7, 5], [50, 21, 5], [70, 31, 5]]), true, 31, 5)
    for (const r of rolls) expect(['news.mrRout1', 'news.mrRout2']).not.toContain(reportOpener(p, r))
  })
  it('the winning score inside the last ten minutes is a late winner', () => {
    const p = scorePath(ev([[10, 7, 0], [40, 7, 7], [74, 10, 7]]), true, 10, 7)
    expect(reportFamily(p)).toBe('lateWin')
  })
  it('a two-score lead lost is a lead thrown away, and a defeat after leading never reads "second to everything"', () => {
    const p = scorePath(ev([[10, 10, 0], [30, 10, 7], [50, 10, 14], [70, 10, 24]]), true, 10, 24)
    expect(reportFamily(p)).toBe('thrown')
    const q = scorePath(ev([[5, 3, 0], [30, 3, 14], [60, 3, 24]]), true, 3, 24)
    for (const r of rolls) expect(['news.mrBeaten2', 'news.mrBeaten3']).not.toContain(reportOpener(q, r))
  })
  it('draws: back from two scores down, or pegged back from two scores up', () => {
    expect(reportFamily(scorePath(ev([[10, 0, 10], [70, 10, 10]]), true, 10, 10))).toBe('drawBack')
    expect(reportFamily(scorePath(ev([[10, 10, 0], [70, 10, 10]]), true, 10, 10))).toBe('drawPegged')
  })
})
