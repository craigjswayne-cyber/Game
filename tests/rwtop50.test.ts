// Owner, 11 Dec 2026: "Rugby World magazine's top 50 players in the world
// should be the most expensive players in the game." The list is Rugby
// World's Top 50 Men's Rugby Players in the World, 16-24 Nov 2026 (stars.ts
// has the URL). A new men's world opens with those 50 as its 50 dearest men,
// in the magazine's order, the 51st clearly below, and the prices still move
// with form and fade with the seasons afterwards. Owner, 11 Dec, later: they
// should be the best paid too, and "age should be a factor - cheaper as
// older": the order is the magazine's rank discounted for age.
import { describe, expect, it } from 'vitest'
import { newGame } from '../src/game/newgame'
import { playerValue } from '../src/game/attributes'
import { RW_TOP50, STAR_BASE, STAR_WAGE_FOOT, starAge, starFloor, starLadder, starWage } from '../src/game/stars'

const g = newGame('leicester', 'Top 50', 11)
const men = Object.values(g.players)
const byValue = [...men].sort((a, b) => b.value - a.value || a.id - b.id)

/** Spearman's rank correlation, no ties */
function spearman(a: number[], b: number[]): number {
  const n = a.length
  const d2 = a.reduce((s, x, i) => s + (x - b[i]) ** 2, 0)
  return 1 - (6 * d2) / (n * (n * n - 1))
}

describe("Rugby World's Top 50 are the game's 50 dearest men", () => {
  it('every listed man is in the world at his club, once, marked with his rank', () => {
    RW_TOP50.forEach((s, i) => {
      const at = men.filter(p => p.star === i + 1)
      expect(at.length, s.name).toBe(1)
      expect(at[0].clubId, s.name).toBe(s.club)
    })
  })
  it('the 50 dearest men in a new world are exactly the 50 listed', () => {
    const top = byValue.slice(0, 50)
    expect(top.every(p => p.star != null)).toBe(true)
    expect(new Set(top.map(p => p.star)).size).toBe(50)
  })
  it('in the magazine order, discounted for age (rank correlation)', () => {
    const top = byValue.slice(0, 50)
    // the order the floor alone gives: rank, then age, never under the base
    const want = [...top].sort((a, b) => Math.max(starLadder(b.star!) * starAge(b.age), STAR_BASE) - Math.max(starLadder(a.star!) * starAge(a.age), STAR_BASE) || a.star! - b.star!)
    const rho = spearman(top.map((_, i) => i + 1), top.map(p => want.indexOf(p) + 1))
    expect(rho).toBeGreaterThanOrEqual(0.95)
    expect(top[0].name).toBe('Jack Willis')
  })
  it('older is cheaper: a listed man of 33 or more opens below one of 27 or under with a lower rank', () => {
    const old = men.filter(p => p.star && p.age >= 33)
    const young = men.filter(p => p.star && p.age <= 27)
    expect(old.length).toBeGreaterThan(0)
    for (const o of old) for (const y of young) if (y.star! > o.star!) expect(o.value, `${o.name} v ${y.name}`).toBeLessThanOrEqual(y.value * 1.0 + 1)
  })
  it('the listed men are the best paid, cheaper with age', () => {
    const paid = [...men].filter(p => p.clubId && !p.acad).sort((a, b) => b.wage - a.wage)
    const unlistedTop = Math.max(...paid.filter(p => !p.star).map(p => p.wage))
    for (const p of men.filter(m => m.star && m.clubId)) {
      expect(p.wage, p.name).toBeGreaterThanOrEqual(STAR_WAGE_FOOT)
      expect(p.wage, p.name).toBeGreaterThan(unlistedTop)
    }
    expect(starWage({ star: 10, age: 34 }, 0)).toBeLessThan(starWage({ star: 10, age: 26 }, 0))
    expect(starWage({ star: 10, age: 26 }, 4)).toBe(0)
  })
  it('the next dearest man is clearly below #50', () => {
    const fifty = byValue[49].value, next = byValue[50].value
    expect(byValue[50].star).toBeUndefined()
    expect(next).toBeLessThanOrEqual(fifty * 0.9)
  })
  it('every listed man is rated among the very best (87 or more)', () => {
    for (const p of men.filter(m => m.star)) expect(p.ca, p.name).toBeGreaterThanOrEqual(87)
    const willis = men.find(p => p.star === 1)!
    const flankers = men.filter(p => p.pos === 'FL' && p.id !== willis.id)
    expect(Math.max(...flankers.map(p => p.ca))).toBeLessThanOrEqual(willis.ca)
  })
  it('the price still moves with form, and the floor fades over four seasons', () => {
    const p = men.find(m => m.star === 50)!
    const v = (form: number | undefined, season: number) =>
      playerValue(p.ca, p.age, p.pa, p.pos, form, 2, p.caps, starFloor(p, season))
    expect(v(10, 0)).toBeGreaterThan(v(6, 0))
    expect(v(1, 0)).toBeLessThan(v(6, 0))
    expect(v(6, 1)).toBeLessThan(v(6, 0))
    expect(v(6, 3)).toBeLessThan(v(6, 1))
    // gone by the fifth season: priced like anyone else
    expect(v(6, 4)).toBe(playerValue(p.ca, p.age, p.pa, p.pos, 6, 2, p.caps))
    // and an unlisted man is untouched
    const q = men.find(m => !m.star && !m.acad && m.clubId)!
    expect(q.value).toBe(playerValue(q.ca, q.age, q.pa, q.pos, undefined, undefined, q.caps))
  })
  it('the ladder runs down every place', () => {
    for (let r = 1; r < 50; r++) expect(starLadder(r)).toBeGreaterThan(starLadder(r + 1))
  })
})
