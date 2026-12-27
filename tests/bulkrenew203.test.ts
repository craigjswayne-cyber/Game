// Renewing several expiring men at once (2.0.3): the page's own rules, the
// wage room summed first, and nobody offered anything the manager did not tick.
import { describe, expect, it } from 'vitest'
import { newGame } from '../src/game/newgame'
import { offerRenewalAt, renewalDemandFor, renewalTerm } from '../src/game/ai'
import { wageRoom } from '../src/game/cap'
import { bulkRenew, expiringOwn, renewSum, type RenewPick } from '../src/game/bulkrenew'

function setup() {
  const g = newGame('bath', 'Bulk', 3)
  const club = g.clubs[g.userClubId]
  const men = club.players.map(id => g.players[id]).filter(p => !p.acad && !p.onLoan && !p.loanFrom).slice(0, 4)
  for (const p of men) { p.contractEnds = g.season; p.morale = 7; p.pers = 'Loyal' }
  // room to spare, and no cap in the way unless a test says so
  g.uncapped = false
  club.wageBudget = 10_000_000
  const picks: RenewPick[] = men.map(p => ({ id: p.id, years: renewalTerm(p), wage: renewalDemandFor(p, renewalTerm(p)) }))
  return { g, club, men, picks }
}

describe('bulk renewals', () => {
  it('lists only your own senior men in their last year', () => {
    const { g, men } = setup()
    const ids = expiringOwn(g).map(p => p.id)
    for (const p of men) expect(ids).toContain(p.id)
    expect(expiringOwn(g).every(p => p.contractEnds <= g.season && !p.acad && p.clubId === g.userClubId)).toBe(true)
  })
  it('signs the ticked men as their own pages would, and nobody else', () => {
    const a = setup(), b = setup()
    const got = bulkRenew(a.g, a.picks.slice(0, 3))!
    const one = b.picks.slice(0, 3).map(x => offerRenewalAt(b.g, x.id, x.wage, x.years))
    expect(got.map(r => r.ok)).toEqual(one.map(r => r.ok))
    for (const p of a.men) {
      const q = b.g.players[p.id]
      expect([p.wage, p.contractEnds, p.morale]).toEqual([q.wage, q.contractEnds, q.morale])
    }
    expect(a.men[3].contractEnds).toBe(a.g.season)
  })
  it('works out the wage room the signatures then leave', () => {
    const { g, club, picks } = setup()
    const sum = renewSum(g, picks)
    expect(bulkRenew(g, picks)!.every(r => r.ok)).toBe(true)
    expect(wageRoom(g, club)).toBe(sum.roomAfter)
  })
  it('sends nothing when the lot is over budget, though each man alone would fit', () => {
    const { g, club, men, picks } = setup()
    const dear = picks.map(x => ({ ...x, wage: Math.round(x.wage * 1.25 / 50) * 50 }))
    const extra = dear.map(x => x.wage - g.players[x.id].wage)
    expect(Math.min(...extra)).toBeGreaterThan(0)
    // room for the dearest single rise, not for all four
    club.wageBudget += -wageRoom(g, club) + Math.max(...extra)
    for (const x of dear) expect(renewSum(g, [x]).blocked).toBe(false)
    expect(renewSum(g, dear).blocked).toBe(true)
    const before = JSON.stringify(men)
    expect(bulkRenew(g, dear)).toBeNull()
    expect(JSON.stringify(men)).toBe(before)
  })
  it('blocks a figure the budget cannot carry, however silly', () => {
    const { g, picks } = setup()
    expect(renewSum(g, [{ ...picks[0], wage: 100_000_000 }]).blocked).toBe(true)
  })
  it('never offers a man who was not expiring', () => {
    const { g, men, picks } = setup()
    men[0].contractEnds = g.season + 2
    const got = bulkRenew(g, picks)!
    expect(got.map(r => r.id)).not.toContain(men[0].id)
  })
})
