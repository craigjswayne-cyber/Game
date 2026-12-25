// Friendly and Test cards stay off the club season tally, as tries do.
import { describe, expect, it } from 'vitest'
import { newGame } from '../src/game/newgame'
import { beginMatch, stepTick } from '../src/game/matchEngine'
import { giveRed, giveYellow } from '../src/game/match/discipline'
import { mulberry32 } from '../src/game/rng'

function match(friendly: boolean) {
  const g = newGame('leicester', 'Cards', 7)
  const fx = g.fixtures.find(f => !f.played && g.clubs[f.homeId] && g.clubs[f.awayId] && (f.compId === 'fr') === friendly)!
  const ctx = beginMatch(g, fx, mulberry32(3), true)
  stepTick(g, ctx)
  const men = [...ctx.home.onPitch].filter(id => !ctx.home.yellowUntil.has(id)).map(id => g.players[id])
  return { g, ctx, side: ctx.home, men }
}

describe('cards on the season tally', () => {
  for (const friendly of [true, false]) {
    it(friendly ? 'a friendly card is not counted' : 'a league card is counted', () => {
      const m = match(friendly)
      const [a, b] = [m.men[14], m.men[13]]
      const had = [a.stats.yc, b.stats.rc]
      giveYellow(m.g, m.ctx, m.side, a, 10, 'comm.yellowCard')
      giveRed(m.g, m.ctx, m.side, b, 11, 'comm.redCard')
      expect([a.stats.yc - had[0], b.stats.rc - had[1]]).toEqual(friendly ? [0, 0] : [1, 1])
    })
  }
})
