// A ban is served in the weeks after the card, not in the week it was given.
import { describe, expect, it } from 'vitest'
import { newGame } from '../src/game/newgame'
import { processWeekAndAdvance } from '../src/game/season'
import { beginMatch, playHalf } from '../src/game/matchEngine'
import { giveRed, giveYellow } from '../src/game/match/discipline'
import { mulberry32 } from '../src/game/rng'

function matchWeek() {
  const g = newGame('leicester', 'Bans', 7)
  const mine = () => g.fixtures.find(f => f.week === g.week && !f.played && !!g.comps[f.compId] && f.compId !== 'fr' &&
    (f.homeId === g.userClubId || f.awayId === g.userClubId))
  let fx = mine()
  while (!fx) { processWeekAndAdvance(g); fx = mine() }
  const ctx = beginMatch(g, fx, mulberry32(3), true)
  ctx.assistantSubs = true
  const side = ctx.home.teamId === g.userClubId ? ctx.home : ctx.away
  const man = g.players[side.lineup[10]!]
  return { g, ctx, side, man }
}
const finish = (m: ReturnType<typeof matchWeek>) => { playHalf(m.g, m.ctx); playHalf(m.g, m.ctx) }

describe('bans', () => {
  it('a red card ban is all still to serve after the week it was given', () => {
    const m = matchWeek()
    giveRed(m.g, m.ctx, m.side, m.man, 1, 'comm.redCard')
    const given = m.man.bans
    expect(given).toBeGreaterThanOrEqual(2)
    finish(m)
    processWeekAndAdvance(m.g)
    expect(m.man.bans).toBe(given)
  })

  it('a second yellow that carries a match is news and is served later', () => {
    const m = matchWeek()
    // the sanction is read off the man and the minute: pick an odd sum
    const min = (m.man.id + 30) % 2 ? 30 : 31
    m.side.yellowUntil.set(m.man.id, 20)
    giveYellow(m.g, m.ctx, m.side, m.man, min, 'comm.yellowCard')
    expect(m.man.bans).toBe(1)
    finish(m)
    expect(m.g.news.some(n => n.k === 'news.suspended' && n.playerId === m.man.id)).toBe(true)
    processWeekAndAdvance(m.g)
    expect(m.man.bans).toBe(1)
  })
})
