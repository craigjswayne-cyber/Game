// A cup tie level at 80 is settled before the report, the room and the board
// are left with a draw.
import { describe, expect, it } from 'vitest'
import { newGame } from '../src/game/newgame'
import { processWeekAndAdvance } from '../src/game/season'
import { boardReaction } from '../src/game/season/board'
import { beginMatch, stepTick, resolveDecision } from '../src/game/matchEngine'
import { settleKnockout } from '../src/store/live'
import { mulberry32 } from '../src/game/rng'
import type { Fixture, GameState } from '../src/game/model'

const base = newGame('leicester', 'KO', 7)
const mine = (g: GameState) => g.fixtures.find(f => f.week === g.week && !f.played && !!g.comps[f.compId] && f.compId !== 'fr' &&
  (f.homeId === g.userClubId || f.awayId === g.userClubId))
while (!mine(base)) processWeekAndAdvance(base)

/** play a semi-final that is level when the whistle goes */
function levelTie() {
  for (let seed = 1; seed < 80; seed++) {
    const g = structuredClone(base)
    const fx = mine(g)!
    fx.stage = 'SF'
    const ctx = beginMatch(g, fx, mulberry32(seed), true)
    ctx.assistantSubs = true
    const play = () => {
      ctx.awaiting = null
      stepTick(g, ctx)
      if (ctx.decision) resolveDecision(g, ctx, 'posts')
    }
    while (ctx.tick < 19) play()
    ctx.home.score = ctx.away.score = 20
    play()
    if (ctx.seg === 3 && fx.homeScore === fx.awayScore) return { g, fx, ctx }
  }
  throw new Error('no level tie found')
}

describe('a knockout tie level at 80', () => {
  it('the report and the room hear who went through', () => {
    const { g, fx, ctx } = levelTie()
    const report = () => g.news.filter(n => n.k === 'news.matchReport').at(-1)!
    const morale = (side: typeof ctx.home) => [...side.ratings.keys()].reduce((s, id) => s + g.players[id].morale, 0)
    const before = [morale(ctx.home), morale(ctx.away)]
    settleKnockout(g, ctx)
    const homeWon = fx.homeScore > fx.awayScore || fx.decider?.winner === fx.homeId
    expect([report().v!.hs, report().v!.ascore]).toEqual([fx.homeScore, fx.awayScore])
    expect(String(report().v!.lines_ll)).toMatch(/comm\.et(Won|OnTries|KicksWon|KicksSudden)/)
    expect(String(report().v!.lines_ll)).not.toContain('news.mrDraw')
    const after = [morale(ctx.home), morale(ctx.away)]
    expect(after[homeWon ? 0 : 1]).toBeGreaterThan(before[homeWon ? 0 : 1])
    expect(after[homeWon ? 1 : 0]).toBe(before[homeWon ? 1 : 0])
  })

  it('the board reads a tie won on tries as a win', () => {
    const g = structuredClone(base)
    const fx: Fixture = { ...mine(g)!, stage: 'SF', played: true, homeScore: 20, awayScore: 20 }
    fx.decider = { by: 'tries', winner: g.userClubId }
    g.clubs[g.userClubId].boardConfidence = 50
    g.clubs[g.userClubId].tactic.userPicked = true
    boardReaction(g, fx)
    expect(g.clubs[g.userClubId].boardConfidence).toBeGreaterThan(50)
  })
})
