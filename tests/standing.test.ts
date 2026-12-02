// A CLUB'S NAME MOVES WITH ITS RESULTS (1.9.19). A player: Perpignan,
// favourites for the drop, won the league and nobody would sign for them any
// more readily than before.
import { describe, expect, it } from 'vitest'
import { newGame } from '../src/game/newgame'
import { applyStanding, standingShift, STANDING_MAX_DOWN, STANDING_MAX_UP } from '../src/game/standing'
import { transferInterest } from '../src/game/interest'
import { sortTable } from '../src/game/schedule'
import type { GameState } from '../src/game/model'

/** Put the manager's club at this place in its final table. */
function finish(g: GameState, pos: number, champion = false) {
  const club = g.clubs[g.userClubId]
  const comp = g.comps[club.leagueId]
  const others = comp.table.filter(r => r.teamId !== club.id)
  others.forEach((r, i) => { r.pts = 100 - i * 2 })
  const mine = comp.table.find(r => r.teamId === club.id)!
  // just above the man currently in that place
  mine.pts = pos <= 1 ? 200 : 100 - (pos - 1) * 2 + 1
  expect(sortTable(comp.table).findIndex(r => r.teamId === club.id) + 1).toBe(pos)
  if (champion) g.history.push({ season: g.season, compId: comp.id, champion: club.id })
}

describe('the manager\'s club\'s reputation', () => {
  it('Perpignan, expected thirteenth, win the Top 14: up six, and bigger clubs\' players take the call', () => {
    const g = newGame('perpignan', 'Standing', 5)
    const club = g.clubs[g.userClubId]
    const before = club.rep
    const s0 = standingShift(g)!
    expect(s0.expected).toBe(13)
    // a happy, unlisted man at a club ten to sixteen points above: will not talk today
    const target = Object.values(g.players).find(p => {
      const c = p.clubId ? g.clubs[p.clubId] : null
      return !!c && c.id !== club.id && c.rep - club.rep > 12 && c.rep - club.rep <= 16 && !p.transferListed && p.morale > 5 && p.pers !== 'Mercenary' && transferInterest(g, p) === 'no'
    })!
    expect(target).toBeTruthy()
    finish(g, 1, true)
    applyStanding(g)
    expect(club.rep).toBe(before + STANDING_MAX_UP)
    expect(transferInterest(g, target)).not.toBe('no')
    expect(g.news.filter(n => n.k === 'news.standingUpTitle').length).toBe(1)
  })

  it('a finish where it was expected moves nothing and says nothing', () => {
    const g = newGame('perpignan', 'Standing', 5)
    const club = g.clubs[g.userClubId]
    const before = club.rep
    finish(g, standingShift(g)!.expected)
    applyStanding(g)
    expect(club.rep).toBe(before)
    expect(g.news.filter(n => (n.k ?? '').startsWith('news.standing')).length).toBe(0)
  })

  it('a giant that finishes near the bottom slips, by no more than the floor', () => {
    const g = newGame('toulouse', 'Standing', 5)
    const club = g.clubs[g.userClubId]
    const before = club.rep
    finish(g, 12)
    applyStanding(g)
    expect(club.rep).toBe(before - 2)
    expect(before - club.rep).toBeLessThanOrEqual(-STANDING_MAX_DOWN)
    expect(g.news.filter(n => n.k === 'news.standingDown').length).toBe(1)
  })

  it('no other club\'s reputation moves', () => {
    const g = newGame('perpignan', 'Standing', 5)
    const others = Object.values(g.clubs).filter(c => c.id !== g.userClubId).map(c => [c.id, c.rep] as const)
    finish(g, 1, true)
    applyStanding(g)
    for (const [id, rep] of others) expect(g.clubs[id].rep).toBe(rep)
  })

  it('a manager without a club has no standing to move', () => {
    const g = newGame('perpignan', 'Standing', 5)
    g.unemployed = true
    expect(standingShift(g)).toBeNull()
  })
})
