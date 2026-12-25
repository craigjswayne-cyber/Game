// A Test's plan changed mid-match is recorded, so a match played out from its
// record is the one the coach was watching.
import { describe, expect, it } from 'vitest'
import { newGame } from '../src/game/newgame'
import { beginMatch, openDressingRoom, stepTick, resolveDecision, type LiveCtx } from '../src/game/matchEngine'
import { matchRng } from '../src/game/season'
import { natPlanOf } from '../src/game/natcamp'
import { replayMatch, type MatchResume } from '../src/game/resume'
import { useStore } from '../src/store'
import type { Fixture, GameState } from '../src/game/model'

function testDay() {
  const g = newGame('leicester', 'Plan', 31)
  g.natTeam = 'ENG'
  for (const nat of ['ENG', 'FRA']) {
    g.natSquads[nat] = Object.values(g.players).filter(p => p.nat === nat && p.clubId && !p.acad)
      .sort((a, b) => b.ca - a.ca).slice(0, 30).map(p => p.id)
  }
  const fx: Fixture = {
    id: 900_001, compId: 'sn', round: 0, week: g.week, homeId: 'ENG', awayId: 'FRA', played: false,
    homeScore: 0, awayScore: 0, homeTries: 0, awayTries: 0,
  }
  g.fixtures.push(fx)
  return { g, fx }
}
const run = (g: GameState, ctx: LiveCtx, to: number) => {
  while (ctx.tick < to && ctx.seg < 3) {
    ctx.awaiting = null
    stepTick(g, ctx)
    if (ctx.decision) {
      useStore.getState().noteCmd({ kind: 'decide', choice: 'posts' })
      resolveDecision(g, ctx, 'posts')
    }
  }
}

describe('the national plan in a resumed Test', () => {
  it('a change made mid-match is replayed', () => {
    const { g, fx } = testDay()
    natPlanOf(g)
    const pre = structuredClone(g)
    const ctx = beginMatch(g, fx, matchRng(g), true, 'ENG')
    openDressingRoom(g, ctx, null)
    const rec: MatchResume = {
      v: 1, pre, stream: 'match', fxId: fx.id, userSideId: 'ENG', preTalk: null,
      mode: 'full', tick: 0, cursor: 0, cmds: [], season: g.season, week: g.week, savedAt: 0,
    }
    useStore.setState({
      game: g, matchRec: rec,
      liveMatch: { ctx, fixture: fx, events: ctx.events, cursor: 0, playing: false, speed: 1, mode: 'full', done: false, talkMsg: null, preTalkMsg: null },
    })
    run(g, ctx, 5)
    Object.assign(natPlanOf(g)!, { style: 100, tempo: 100, kicking: 0, aggression: 100 })
    useStore.getState().liveTactics()
    run(g, ctx, 20)
    const saved = { ...useStore.getState().matchRec!, tick: 20 }
    expect(saved.cmds.map(c => c.kind).filter(k => k !== 'decide')).toEqual(['natplan'])
    const again = replayMatch(structuredClone(pre), saved)!
    expect(again.ctx.events.map(e => e.text)).toEqual(ctx.events.map(e => e.text))
    expect([again.ctx.home.score, again.ctx.away.score]).toEqual([ctx.home.score, ctx.away.score])
  })
})
