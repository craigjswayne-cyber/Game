// Bonus points by the competition's own rule (1.9.21, feedback of 8 Dec 2026:
// "Top 14 bonus points are wrong"). The LNR rule for the Top 14 and Pro D2: a
// win by at least three tries more than the opponent, and a defeat by five or
// fewer. Everywhere else: four tries, and seven or fewer. season/tables.ts.
import { describe, expect, it } from 'vitest'
import { newGame } from '../src/game/newgame'
import { processWeekAndAdvance } from '../src/game/season'
import { bonusPoints, bonusRule } from '../src/game/season/tables'
import { adminPenalty } from '../src/game/insolvency'
import type { GameState } from '../src/game/model'

describe('the LNR rule, case by case', () => {
  const lnr = bonusRule('top14')
  it('a win with three tries more earns the attacking bonus, two more does not', () => {
    expect(bonusPoints(lnr, 30, 10, 4, 1)).toBe(1)
    expect(bonusPoints(lnr, 30, 20, 4, 2)).toBe(0)
    // four tries is nothing on its own in the Top 14
    expect(bonusPoints(lnr, 28, 26, 4, 3)).toBe(0)
    // three more tries and still beaten (on penalties): no attacking bonus,
    // and the losing one if it was close
    expect(bonusPoints(lnr, 15, 18, 3, 0)).toBe(1)
  })
  it('a defeat by five or fewer earns the losing bonus, by six does not', () => {
    expect(bonusPoints(lnr, 20, 25, 2, 3)).toBe(1)
    expect(bonusPoints(lnr, 19, 25, 2, 3)).toBe(0)
    expect(bonusPoints(lnr, 20, 20, 2, 2)).toBe(0)
  })
  it('Super Rugby: three tries more, win or lose, and a defeat by seven (owner, 11 Dec)', () => {
    const sr = bonusRule('srp')
    expect(bonusPoints(sr, 30, 20, 5, 2)).toBe(1) // three more tries
    expect(bonusPoints(sr, 30, 20, 4, 2)).toBe(0) // two more
    expect(bonusPoints(sr, 25, 27, 5, 2)).toBe(2) // three more tries in a two-point defeat: both
    expect(bonusPoints(sr, 20, 27, 2, 2)).toBe(1) // seven down
    expect(bonusPoints(sr, 20, 28, 2, 2)).toBe(0)
  })
  it('Pro D2 plays the same rule, every other league keeps four tries and seven points', () => {
    expect(bonusRule('prod2')).toEqual(lnr)
    const std = bonusRule('prem')
    expect(bonusPoints(std, 28, 26, 4, 3)).toBe(1)
    expect(bonusPoints(std, 19, 25, 4, 3)).toBe(2)
    expect(bonusPoints(std, 18, 25, 3, 3)).toBe(1)
    expect(bonusRule('urc')).toEqual(std)
  })
})

/** the table, worked out by hand from the played fixtures */
function byHand(g: GameState, compId: string, rule: (s: number, o: number, t: number, ot: number) => number) {
  const rows = new Map<string, { p: number; pts: number; bp: number }>()
  for (const id of g.comps[compId].teamIds) rows.set(id, { p: 0, pts: 0, bp: 0 })
  for (const f of g.fixtures) {
    if (f.compId !== compId || !f.played || f.stage) continue
    const h = rows.get(f.homeId)!, a = rows.get(f.awayId)!
    h.p++; a.p++
    const res = (s: number, o: number) => (s > o ? 4 : s === o ? 2 : 0)
    const hb = rule(f.homeScore, f.awayScore, f.homeTries, f.awayTries)
    const ab = rule(f.awayScore, f.homeScore, f.awayTries, f.homeTries)
    h.pts += res(f.homeScore, f.awayScore) + hb; h.bp += hb
    a.pts += res(f.awayScore, f.homeScore) + ab; a.bp += ab
  }
  for (const [id, r] of rows) r.pts -= adminPenalty(g.clubs[id], g.season) ?? 0
  return rows
}

describe('a Top 14 season, the table recomputed by hand', () => {
  const g = newGame('bayonne', 'Bonus', 1921)
  for (let w = 0; w < 16; w++) processWeekAndAdvance(g)
  const played = g.fixtures.filter(f => f.compId === 'top14' && f.played && !f.stage)

  it('has played enough rugby to test', () => {
    expect(played.length).toBeGreaterThanOrEqual(42)
  })
  it('every row agrees with the LNR rule applied by hand', () => {
    const lnr = (s: number, o: number, t: number, ot: number) =>
      (s > o && t - ot >= 3 ? 1 : 0) + (s < o && o - s <= 5 ? 1 : 0)
    const hand = byHand(g, 'top14', lnr)
    for (const r of g.comps.top14.table) {
      const want = hand.get(r.teamId)!
      expect([r.teamId, r.p, r.pts, r.bp]).toEqual([r.teamId, want.p, want.pts, want.bp])
    }
  })
  it('the two rules really do disagree on this season (the test can tell them apart)', () => {
    const old = (s: number, o: number, t: number, ot: number) => (t >= 4 ? 1 : 0) + (s < o && o - s <= 7 ? 1 : 0)
    const hand = byHand(g, 'top14', old)
    const differs = g.comps.top14.table.some(r => hand.get(r.teamId)!.bp !== r.bp)
    expect(differs).toBe(true)
  })
  it('the Premiership table in the same world keeps the four-try rule', () => {
    const std = (s: number, o: number, t: number, ot: number) => (t >= 4 ? 1 : 0) + (s < o && o - s <= 7 ? 1 : 0)
    const hand = byHand(g, 'prem', std)
    for (const r of g.comps.prem.table) expect([r.teamId, r.pts]).toEqual([r.teamId, hand.get(r.teamId)!.pts])
  })
})
