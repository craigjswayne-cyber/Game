/**
 * 3 Dec 2026: a player's six points, and three things the feedback reports
 * showed (loans, the summer wage budget, cancelled purchases). All 1.9.19.
 */
import { describe, expect, it } from 'vitest'
import { newGame } from '../src/game/newgame'
import { regenName } from '../src/game/nations'
import { KIN_MORE_RSA } from '../src/game/namepools'
import { mulberry32 } from '../src/game/rng'
import { loanBand, loanIn, loansIn, loanTargets, MAX_LOANS_IN } from '../src/game/loans'
import { summerWageBudget, SUMMER_ROOM_FLOOR, SUMMER_ROOM_TOP } from '../src/game/grants'
import { clubMatchesPlayed, defaultStatus } from '../src/game/gametime'
import { respondToOffer } from '../src/game/ai'
import { windowOpen } from '../src/game/window'
import { XV_SLOTS } from '../src/game/model'

const NGUNI_SOTHO = new Set(['Mbeki', 'Nkosi', 'Radebe', 'Sithole', 'Zulu', 'Buthelezi', 'Dlamini', 'Gxoyiya', 'Hlongwane', 'Khumalo', 'Ndlovu', 'Mahlangu', 'Mokoena', 'Ngcobo', 'Mthembu', 'Zungu', 'Cele', 'Mkhize', 'Ntuli', 'Shabalala', 'Mazibuko', 'Gumede', 'Molefe', 'Tshabalala', 'Ngubane', 'Mabuza',
  // 1.9.21: the Nguni, Sotho and Xhosa surnames namepools.ts added to the pool
  ...KIN_MORE_RSA.last])
const AFRIKAANS_FIRST = ['Gerhard', 'Pieter', 'Johan', 'Hendrik', 'Schalk', 'Kobus', 'Jaco', 'Barend']
const NGUNI_FIRST = ['Sibusiso', 'Thabo', 'Sipho', 'Lukhanyo', 'Mzwandile', 'Siyabonga', 'Bongani']

describe('a South African name comes from one tradition', () => {
  it('never pairs an Afrikaans first name with a Nguni or Sotho surname, or the reverse', () => {
    const rng = mulberry32(20261203)
    const seen = { a: 0, b: 0 }
    for (let i = 0; i < 4000; i++) {
      const [first, ...rest] = regenName(rng, 'RSA').split(' ')
      const last = rest.join(' ')
      if (AFRIKAANS_FIRST.includes(first)) { seen.a++; expect(NGUNI_SOTHO.has(last), `${first} ${last}`).toBe(false) }
      if (NGUNI_FIRST.includes(first)) { seen.b++; expect(NGUNI_SOTHO.has(last), `${first} ${last}`).toBe(true) }
    }
    expect(seen.a).toBeGreaterThan(200)
    expect(seen.b).toBeGreaterThan(200)
  })
  it('draws exactly twice for a name, as it always did', () => {
    let n = 0
    const rng = mulberry32(5); regenName(() => { n++; return rng() }, 'RSA')
    expect(n).toBe(2)
  })
})

describe('loans: four at once, and near the squad that borrows', () => {
  it('a third-tier club is offered nobody far above its best man', () => {
    const g = newGame('dings', 'T', 4242), u = g.clubs.dings
    const best = Math.max(...u.players.map(id => g.players[id]).filter(p => !p.acad).map(p => p.ca))
    const [lo, hi] = loanBand(g, u)
    expect(hi).toBeLessThanOrEqual(best + 8)
    expect(lo).toBeLessThan(60)
    for (const p of loanTargets(g)) expect(p.ca).toBeLessThanOrEqual(hi)
  })
  it('a top-flight club keeps the old band', () => {
    const g = newGame('leicester', 'T', 4242)
    expect(loanBand(g, g.clubs.leicester)).toEqual([60, 80])
  })
  it('the fifth loan is refused', () => {
    const g = newGame('dings', 'T', 4242), u = g.clubs.dings
    u.wageBudget = 10_000_000
    for (const p of loanTargets(g)) loanIn(g, p.id, 'season', 1)
    expect(loansIn(g, u)).toBe(MAX_LOANS_IN)
  })
})

describe("the manager's summer wage budget answers to the bank", () => {
  it('a club with nothing in the bank gets 5% over its bill, and a rich one 18%', () => {
    const g = newGame('leicester', 'T', 7), c = g.clubs.leicester
    const bill = c.players.reduce((s, id) => s + (g.players[id].acad ? 0 : g.players[id].wage), 0)
    c.balance = 0
    expect(Math.abs(summerWageBudget(g, c) - bill * (1 + SUMMER_ROOM_FLOOR))).toBeLessThanOrEqual(500)
    c.balance = 500_000_000
    expect(Math.abs(summerWageBudget(g, c) - bill * (1 + SUMMER_ROOM_TOP))).toBeLessThanOrEqual(500)
    c.balance = -3_000_000
    expect(Math.abs(summerWageBudget(g, c) - bill * (1 + SUMMER_ROOM_FLOOR))).toBeLessThanOrEqual(500)
  })
})

describe('game time: what a key player is owed', () => {
  it('a friendly is not a match he was owed', () => {
    const g = newGame('leicester', 'T', 3)
    const fr = g.fixtures.find(f => f.compId === 'fr' && (f.homeId === 'leicester' || f.awayId === 'leicester'))
    expect(fr).toBeTruthy()
    fr!.played = true; fr!.week = g.week
    expect(clubMatchesPlayed(g, 'leicester')).toBe(0)
  })
  it('no position has more key players than it has shirts', () => {
    for (const id of ['leicester', 'stormers', 'dings']) {
      const g = newGame(id, 'T', 3), c = g.clubs[id]
      const key: Record<string, number> = {}
      for (const pid of c.players) { const p = g.players[pid]; if (defaultStatus(g, c, p) === 'key') key[p.pos] = (key[p.pos] ?? 0) + 1 }
      for (const [pos, n] of Object.entries(key)) expect(n, `${id} ${pos}`).toBeLessThanOrEqual(XV_SLOTS.filter(s => s.pos === pos).length)
    }
  })
})

describe('a sale agreed while the window is shut', () => {
  it('writes to the manager, and the man stays until it opens', () => {
    const g = newGame('leicester', 'T', 9), c = g.clubs.leicester
    while (windowOpen(g.week)) g.week++
    const p = c.players.map(id => g.players[id]).filter(x => !x.acad).sort((a, b) => a.ca - b.ca)[0]
    g.offers.push({ id: 999001, playerId: p.id, fromClubId: 'bath', fee: 50_000, status: 'pending', week: g.week, season: g.season } as never)
    const before = g.news.length
    respondToOffer(g, 999001, true)
    expect(c.players.includes(p.id)).toBe(true)
    expect((g.pendingDeals ?? []).some(d => d.playerId === p.id && d.kind === 'sell')).toBe(true)
    const letter = g.news.slice(before).find(n => n.k === 'news.saleAgreed')
    expect(letter?.playerId).toBe(p.id)
    expect(letter?.body).toContain(p.name)
  })
})
