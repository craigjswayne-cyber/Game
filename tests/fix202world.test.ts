/** 2.0.2 world and career fixes (QA wave 3). */
import { describe, expect, it } from 'vitest'
import { newGame } from '../src/game/newgame'
import { agreeFee, aiPreContractPoach, signOnTerms } from '../src/game/ai'
import { aiLoans } from '../src/game/ailoans'
import { migrate } from '../src/game/save'
import { capBill } from '../src/game/cap'
import { mulberry32 } from '../src/game/rng'
import { clauseActive } from '../src/game/commercial'
import { handleContracts } from '../src/game/rollover/contracts'
import { youthIntake } from '../src/game/rollover/intake'
import { invinciblesCheck } from '../src/game/rollover/awards'
import { triedThisWeek } from '../src/game/gossip'
import { absWeek } from '../src/game/model'
import { rebuildSeason } from '../src/game/rollover'
import { seniorsOf } from '../src/game/transferRules'
import { generatePress } from '../src/game/media'

describe('B2-01: a man on loan between AI clubs', () => {
  it('cannot be bought from the borrower', () => {
    const g = newGame('bath', 'Loanee', 5)
    const made = aiLoans(g)
    const p = made.length ? made[0].p : Object.values(g.players).find(q => q.loanFrom)!
    g.clubs.bath.budget = 1e8
    expect(agreeFee(g, p.id, 5e6).ok).toBe(false)
    expect(signOnTerms(g, p.id, 5e6, 20_000, 0, false).ok).toBe(false)
    expect(g.clubs.bath.players).not.toContain(p.id)
  })
  it('a save where he was already bought keeps him', () => {
    const g = newGame('bath', 'Loanee', 5)
    const p = g.players[g.clubs.bath.players[0]]
    p.loanFrom = 'bristol'; p.loanShare = 0.5; p.joinedAt = absWeek(g.season, 9) // bought once the loans were out
    const lent = g.players[g.clubs.bath.players[2]]
    lent.loanFrom = 'bristol'; lent.loanShare = 0.5; lent.joinedAt = 1 // bought by his own club long ago, then lent
    const old = g.players[g.clubs.bath.players[1]]
    old.loanFrom = 'bristol'; old.loanShare = 0.5; old.joinedAt = undefined // a loan-in older than loanCa
    const m = migrate(g)
    expect(m.players[p.id].loanFrom).toBeNull()
    expect(m.players[old.id].loanFrom).toBe('bristol')
    expect(m.players[lent.id].loanFrom).toBe('bristol')
  })
})

describe('B2-02: nobody starts over the salary cap', () => {
  it.each(['toulouse', 'w:bristol'])('%s', id => {
    const g = id.startsWith('w:') ? newGame(id, 'Cap', 1, undefined, 'coach', 'w') : newGame(id, 'Cap', 1)
    for (const c of Object.values(g.clubs)) {
      const cap = c.leagueId ? g.caps?.[c.leagueId] : undefined
      if (typeof cap === 'number') expect(capBill(g, c), c.id).toBeLessThanOrEqual(cap)
    }
  })
})

describe('B2-03: a borrowed man is not asked about a new contract', () => {
  it('no contract question or promise about a loan-in', () => {
    const g = newGame('bath', 'Loanee', 5)
    g.week = 30
    for (const p of g.clubs.bath.players.map(id => g.players[id])) {
      Object.assign(p, { loanFrom: 'bristol', age: 33, contractEnds: g.season, stats: { ...p.stats, apps: 6 } })
    }
    let asked = 0
    for (let seed = 1; seed <= 150; seed++) {
      g.press = []
      g.asked = {}
      generatePress(g, mulberry32(seed))
      asked += g.press.filter(q => q.topic === 'deal' || /standoffQ|baroDealQ|dealQ/.test(q.qk ?? '')).length
    }
    expect(asked).toBe(0)
  })
})

describe("B2-04, B2-08: the women's world has no doubled names", () => {
  it('one Bridie O’Gorman and one Lisa Neumann', () => {
    const g = newGame('w:bristol', 'Names', 3, undefined, 'coach', 'w')
    const plain = (x: string) => x.replace(/[’'`]/g, '')
    const count = (n: string) => Object.values(g.players).filter(p => plain(p.name) === n).length
    expect(count('Bridie OGorman')).toBe(1)
    expect(count('Lisa Neumann')).toBe(1)
  })
})

describe('B2-05: a gazumped man does not always join the same club', () => {
  it('spreads over many suitors', () => {
    const g = newGame('bath', 'Poach', 7)
    g.week = 30
    const got = new Map<string, number>()
    for (let seed = 1; seed <= 1500; seed++) {
      g.preContracts = []
      for (const id of g.clubs.bath.players) Object.assign(g.players[id], { contractEnds: g.season, leaveWarn: { s: g.season } })
      aiPreContractPoach(g, mulberry32(seed))
      for (const pc of g.preContracts) got.set(pc.toClubId, (got.get(pc.toClubId) ?? 0) + 1)
    }
    const all = [...got.values()].reduce((a, b) => a + b, 0)
    expect(Math.max(...got.values()) / all).toBeLessThan(0.2)
    expect(got.size).toBeGreaterThan(15)
  })
})

describe('B2-06: silverware clauses', () => {
  it('do not pay for a cup won at another club', () => {
    const g = newGame('bath', 'Sponsor', 7)
    g.mgr.trophies = [{ compId: 'prem', season: g.season, clubId: 'bristol' }]
    expect(clauseActive(g, 'silverware')).toBe(false)
    g.mgr.trophies = [{ compId: 'prem', season: g.season, clubId: 'bath' }]
    expect(clauseActive(g, 'silverware')).toBe(true)
  })
})

describe('CAR-01, CAR-02: out of work, the old club is run like any other', () => {
  it('keeps its stars and sends no paperwork', () => {
    const g = newGame('bath', 'Sacked', 31)
    g.unemployed = true
    const best = g.clubs.bath.players.map(id => g.players[id]).filter(p => !p.acad).sort((a, b) => b.ca - a.ca).slice(0, 10)
    for (const p of best) p.contractEnds = g.season
    const before = g.news.length
    handleContracts(g, () => 0.6, new Map())
    youthIntake(g, mulberry32(1))
    for (const p of best) expect(p.clubId, p.name).toBe('bath')
    expect(g.news.slice(before).map(n => n.k)).not.toEqual(expect.arrayContaining(['news.contractsExpired']))
    expect(g.news.slice(before).map(n => n.k)).not.toContain('news.intakeDay')
  })
})

describe('CAR-03: a marquee man who leaves on a free gives his slot back', () => {
  it('at the rollover, and on load for a career already stuck', () => {
    const g = newGame('bath', 'Marquee', 31)
    const p = g.players[g.clubs.bath.marquee![0]]
    p.contractEnds = g.season
    p.morale = 1
    handleContracts(g, () => 0.99, new Map())
    expect(p.clubId).not.toBe('bath')
    expect(g.clubs.bath.marquee).not.toContain(p.id)
    g.clubs.bath.marquee = [p.id]
    expect(migrate(g).clubs.bath.marquee).toEqual([])
  })
})

describe('P-01: a sacked manager has no Invincibles', () => {
  it('for the club that sacked him', () => {
    const g = newGame('bath', 'Sacked', 31)
    g.unemployed = true
    g.fixtures = Array.from({ length: 20 }, (_, i) => ({ id: i, compId: 'prem', week: i + 1, homeId: 'bath', awayId: 'bristol', played: true, homeScore: 30, awayScore: 3 }) as never)
    invinciblesCheck(g)
    expect(g.celebration ?? null).toBeNull()
  })
})

describe('C1-05: a rift talked over last season', () => {
  it('can be talked over again', () => {
    const g = newGame('bath', 'Rift', 31)
    expect(triedThisWeek({ ...g, week: 6, season: 1 }, { tried: 40, triedS: 0 })).toBe(false)
    expect(triedThisWeek({ ...g, week: 40, season: 1 }, { tried: 40, triedS: 0 })).toBe(false)
    expect(triedThisWeek({ ...g, week: 40, season: 1 }, { tried: 40, triedS: 1 })).toBe(true)
  })
})

describe('G-04: a loan coming home does not leave an AI club over 46', () => {
  it('trims after the loans return', () => {
    const g = newGame('bath', 'Limit', 3)
    const c = g.clubs.bristol
    // forty-six seniors at home and one more five more out on loan
    for (const other of Object.values(g.clubs)) {
      if (other.id === 'bristol' || other.id === 'bath') continue
      while (seniorsOf(g, c) < 51) {
        const id = other.players.find(i => !g.players[i].acad && g.players[i].age > 24)
        if (id == null || seniorsOf(g, other) <= 30) break
        other.players = other.players.filter(i => i !== id)
        c.players.push(id)
        Object.assign(g.players[id], { clubId: 'bristol', contractEnds: g.season + 4 })
      }
    }
    for (const i of c.players) if (!g.players[i].acad) Object.assign(g.players[i], { age: 24, contractEnds: g.season + 4 })
    expect(seniorsOf(g, c)).toBe(51)
    for (const lent of c.players.filter(i => !g.players[i].acad).slice(0, 5).map(i => g.players[i])) {
      c.players = c.players.filter(i => i !== lent.id)
      g.clubs.hartpury.players.push(lent.id)
      Object.assign(lent, { clubId: 'hartpury', loanFrom: 'bristol' })
    }
    rebuildSeason(g)
    expect(seniorsOf(g, c)).toBeLessThanOrEqual(46)
  })
})
