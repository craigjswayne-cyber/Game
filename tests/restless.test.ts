// A MOOD THAT COSTS SOMETHING (1.9.18, restless.ts). Owner: "Can I check when
// they leave their mood changes, I want to also make sure the mood of players
// impacts the squad and games. Need to make sure its a challenge to balance
// everything." Three rules, held here one at a time on a real squad.
import { describe, expect, it } from 'vitest'
import { newGame } from '../src/game/newgame'
import { nudgeBond, seedBonds, bondOf } from '../src/game/bonds'
import {
  AGREED_HIT, AGREED_LIFT, DRAG, DRAG_BOND, DRAG_FLOOR, DRAG_FROM, MAX_OPEN, SOUR_WEEKS, WAIT_CAP, WAIT_FORM,
  restlessWeek, saleAgreedFelt,
} from '../src/game/restless'
import type { GameState, Player } from '../src/game/model'

function world() {
  const g: GameState = newGame('northampton', 'Restless', 1811)
  const club = g.clubs[g.userClubId]
  const buyer = Object.values(g.clubs).find(c => c.id !== club.id)!
  const seniors = club.players.map(id => g.players[id]).filter((p): p is Player => !!p && !p.acad && !p.onLoan && !p.injury)
    .sort((a, b) => b.ca - a.ca)
  for (const p of seniors) { p.morale = 7; p.form = 6; p.pers = 'Balanced' as Player['pers'] }
  return { g, club, buyer, seniors }
}
const stories = (g: GameState, k: string) => g.news.filter(n => n.k === k).length

describe('a sale agreed with the window shut', () => {
  it('a man who had not asked to go takes it badly, and the counter does not move', () => {
    const { g, buyer, seniors } = world()
    const p = seniors[0]; p.status = 'key'
    const id = g.nextId
    expect(saleAgreedFelt(g, p, buyer)).toBe('unwanted')
    expect(p.morale).toBeCloseTo(7 - AGREED_HIT)
    expect(stories(g, 'news.agreedUnwanted')).toBe(1)
    expect(g.nextId).toBe(id)
  })

  it('a loyal man takes it harder than a mercenary', () => {
    const { g, buyer, seniors } = world()
    const [a, b] = seniors; a.status = 'key'; b.status = 'key'
    a.pers = 'Loyal'; b.pers = 'Mercenary'
    saleAgreedFelt(g, a, buyer); saleAgreedFelt(g, b, buyer)
    expect(a.morale).toBeLessThan(b.morale)
  })

  it('a man who wanted out is lifted by it', () => {
    const { g, buyer, seniors } = world()
    const p = seniors[0]; p.status = 'key'; p.wantsOut = 3; p.morale = 3.5
    expect(saleAgreedFelt(g, p, buyer)).toBe('wanted')
    expect(p.morale).toBeCloseTo(3.5 + AGREED_LIFT)
    expect(stories(g, 'news.agreedWanted')).toBe(1)
  })

  it('while he waits, an unwanted sale holds his mood down and takes a little form each week', () => {
    const { g, club, buyer, seniors } = world()
    const p = seniors[0]; p.status = 'key'
    const felt = saleAgreedFelt(g, p, buyer)
    g.pendingDeals = [{ id: 1, kind: 'sell', playerId: p.id, clubId: buyer.id, myClubId: club.id, fee: 1, season: g.season, week: g.week, felt }]
    p.morale = 8 // a win, a team talk: it does not hold
    restlessWeek(g)
    expect(p.morale).toBe(WAIT_CAP)
    expect(p.form).toBeCloseTo(6 - WAIT_FORM)
    for (let i = 0; i < 30; i++) restlessWeek(g)
    expect(p.form).toBe(4)
  })

  it('a wanted sale leaves his form alone', () => {
    const { g, club, buyer, seniors } = world()
    const p = seniors[0]; p.status = 'key'; p.transferListed = true
    const felt = saleAgreedFelt(g, p, buyer)
    g.pendingDeals = [{ id: 1, kind: 'sell', playerId: p.id, clubId: buyer.id, myClubId: club.id, fee: 1, season: g.season, week: g.week, felt }]
    restlessWeek(g)
    expect(p.form).toBe(6)
    expect(p.morale).toBeCloseTo(7 + AGREED_LIFT)
  })
})

describe('a man left sour', () => {
  it(`asks to leave after ${SOUR_WEEKS} sour weeks, and not before`, () => {
    const { g, seniors } = world()
    const p = seniors[0]; p.status = 'key'
    for (let i = 1; i < SOUR_WEEKS; i++) { p.morale = 3.5; restlessWeek(g); expect(p.wantsOut ?? 0).toBe(0) }
    p.morale = 3.5; restlessWeek(g)
    expect(p.wantsOut ?? 0).toBeGreaterThan(0)
    expect(p.reqWhy).toBe('mood')
    expect(stories(g, 'news.moodRequest')).toBe(1)
  })

  it('one good week starts the count again', () => {
    const { g, seniors } = world()
    const p = seniors[0]; p.status = 'key'
    for (let i = 0; i < SOUR_WEEKS - 1; i++) { p.morale = 3.5; restlessWeek(g) }
    p.morale = 6; restlessWeek(g)
    for (let i = 0; i < SOUR_WEEKS - 1; i++) { p.morale = 3.5; restlessWeek(g) }
    expect(p.wantsOut ?? 0).toBe(0)
  })

  it('a man told he is not in the plans writes no letter', () => {
    const { g, seniors } = world()
    const p = seniors[0]; p.status = 'fringe'
    for (let i = 0; i < SOUR_WEEKS + 4; i++) { p.morale = 3; restlessWeek(g) }
    expect(p.wantsOut ?? 0).toBe(0)
  })

  it('the letter goes when the mood does', () => {
    const { g, seniors } = world()
    const p = seniors[0]; p.status = 'rotation'
    for (let i = 0; i < SOUR_WEEKS; i++) { p.morale = 3.5; restlessWeek(g) }
    p.morale = 5; restlessWeek(g)
    expect(p.wantsOut ?? 0).toBeGreaterThan(0)
    p.morale = 5.6; restlessWeek(g)
    expect(p.wantsOut ?? 0).toBe(0)
    expect(p.reqWhy).toBeUndefined()
    expect(stories(g, 'news.moodRequestWithdrawn')).toBe(1)
  })

  it(`no more than ${MAX_OPEN} mood letters are open at once`, () => {
    const { g, seniors } = world()
    const men = seniors.slice(0, 8)
    for (const p of men) p.status = 'key'
    for (let i = 0; i < SOUR_WEEKS + 3; i++) { for (const p of men) p.morale = 3.5; restlessWeek(g) }
    expect(men.filter(p => (p.wantsOut ?? 0) > 0).length).toBe(MAX_OPEN)
    // one of them is put right, and the next man's letter arrives
    const first = men.find(p => (p.wantsOut ?? 0) > 0)!
    for (const p of men) p.morale = p === first ? 6 : 3.5
    restlessWeek(g)
    for (const p of men) p.morale = p === first ? 6 : 3.5
    restlessWeek(g)
    expect(first.wantsOut ?? 0).toBe(0)
    expect(men.filter(p => (p.wantsOut ?? 0) > 0).length).toBe(MAX_OPEN)
  })

  it(`costs his best friends from week ${DRAG_FROM}, down to Okay and no further, and says so once`, () => {
    const { g, seniors } = world()
    g.bonds ??= seedBonds(g)
    const [p, friend, stranger] = seniors
    p.status = 'key'
    nudgeBond(g, p.id, friend.id, DRAG_BOND + 10 - bondOf(g, p.id, friend.id))
    expect(bondOf(g, p.id, friend.id)).toBeGreaterThanOrEqual(DRAG_BOND)
    const before = stranger.morale
    for (let i = 1; i < DRAG_FROM; i++) { p.morale = 3.5; restlessWeek(g) }
    expect(friend.morale).toBe(7)
    p.morale = 3.5; restlessWeek(g)
    expect(friend.morale).toBeCloseTo(7 - DRAG)
    for (let i = 0; i < 40; i++) { p.morale = 3.5; restlessWeek(g) }
    expect(friend.morale).toBe(DRAG_FLOOR)
    expect(stranger.morale).toBe(before)
    expect(stories(g, 'news.sourSpreads')).toBe(1)
  })
})
