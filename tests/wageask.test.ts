// 1.9.19, two player reports from National One: the wage budget could only be
// asked about through the transfer-funds door, the headroom on screen was
// counted differently from the rule, and a promoted club kept a third-tier
// ceiling.
import { describe, expect, it } from 'vitest'
import { newGame } from '../src/game/newgame'
import { requestWages, wageAsk } from '../src/game/season'
import { capBill, toggleMarquee, wageRoom } from '../src/game/cap'
import { userWageBudget } from '../src/game/grants'
import { swapDivisions } from '../src/game/rollover/competitions'
import { SEASON_WEEKS } from '../src/game/model'

const world = () => newGame('dings', 'Wage Ask', 1919)

describe('the board is asked for wages', () => {
  it('a club with money in the bank and the board onside gets a rise it can fund', () => {
    const g = world()
    const club = g.clubs.dings
    club.balance = 8_900_000
    club.boardConfidence = 60
    const before = club.wageBudget
    const bill = capBill(g, club)
    const ask = wageAsk(g)
    expect(ask.why).toBe('ok')
    // a quarter of the bill, to the thousand, and well inside half the balance
    expect(ask.rise).toBe(Math.ceil((bill * 0.25) / 1_000) * 1_000)
    expect(ask.rise * SEASON_WEEKS).toBeLessThanOrEqual(club.balance * 0.5)
    requestWages(g)
    expect(club.wageBudget).toBe(before + ask.rise)
    expect(g.wageAskedSeason).toBe(g.season)
  })

  it('is heard once a season', () => {
    const g = world()
    const club = g.clubs.dings
    club.balance = 8_900_000
    club.boardConfidence = 60
    requestWages(g)
    const after = club.wageBudget
    requestWages(g)
    expect(club.wageBudget).toBe(after)
  })

  it('the rise is cut to what half the balance pays for, and refused when that is nothing', () => {
    const g = world()
    const club = g.clubs.dings
    club.boardConfidence = 60
    club.balance = 200_000
    const cut = wageAsk(g)
    expect(cut.why).toBe('ok')
    expect(cut.rise).toBe(Math.floor((200_000 * 0.5) / SEASON_WEEKS / 1_000) * 1_000)
    club.balance = 40_000
    expect(wageAsk(g)).toEqual({ rise: 0, why: 'reserves' })
    const conf = club.boardConfidence
    const before = club.wageBudget
    requestWages(g)
    expect(club.wageBudget).toBe(before)
    // the books said no, not the board's opinion of the manager
    expect(club.boardConfidence).toBe(conf)
  })

  it('a board without faith says no whatever is in the bank, and it costs a little', () => {
    const g = world()
    const club = g.clubs.dings
    club.balance = 8_900_000
    club.boardConfidence = 40
    const before = club.wageBudget
    requestWages(g)
    expect(club.wageBudget).toBe(before)
    expect(club.boardConfidence).toBe(38)
  })

  it('a club over its ceiling is taken back under it when the money is there', () => {
    const g = world()
    const club = g.clubs.dings
    club.balance = 8_900_000
    club.boardConfidence = 60
    club.wageBudget = capBill(g, club) - 3_800
    expect(wageRoom(g, club)).toBe(-3_800)
    requestWages(g)
    expect(wageRoom(g, club)).toBeGreaterThan(0)
  })
})

describe('wage room is counted the way the rule counts it', () => {
  it('leaves out the academy and a marquee man', () => {
    const g = world()
    const club = g.clubs.dings
    const all = club.players.map(id => g.players[id])
    const payroll = all.reduce((s, p) => s + p.wage, 0)
    const academy = all.filter(p => p.acad && !p.demoted).reduce((s, p) => s + p.wage, 0)
    expect(academy).toBeGreaterThan(0)
    expect(wageRoom(g, club)).toBe(userWageBudget(g, club) - capBill(g, club))
    // the whole payroll, which four screens used to read, is at least the academy's wages worse
    expect(wageRoom(g, club) - (userWageBudget(g, club) - payroll)).toBeGreaterThanOrEqual(academy)
    // a marquee man sits outside it: take the status off him and his wage comes back in
    g.week = 1
    const star = g.players[(club.marquee ?? [])[0]]
    expect(star).toBeTruthy()
    const room = wageRoom(g, club)
    expect(toggleMarquee(g, star.id)).toBe(true)
    expect(wageRoom(g, club)).toBe(room - star.wage)
  })
})

describe('a promoted club budgets for the division it is joining', () => {
  it('goes up to four fifths of the median of its new neighbours', () => {
    const g = world()
    // Dings win National One; the Championship's bottom club comes down
    const low = g.comps.natl1
    low.champion = 'dings'
    const champ = g.comps.champ
    const before = g.clubs.dings.wageBudget
    swapDivisions(g)
    expect(g.clubs.dings.leagueId).toBe('champ')
    const peers = champ.teamIds.filter(id => g.clubs[id].leagueId === 'champ' && id !== 'dings')
      .map(id => g.clubs[id].wageBudget).sort((a, b) => a - b)
    const want = Math.round((peers[Math.floor(peers.length / 2)] * 0.8) / 1_000) * 1_000
    expect(want).toBeGreaterThan(before)
    expect(g.clubs.dings.wageBudget).toBe(want)
  })
})
