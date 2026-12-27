import { describe, expect, it } from 'vitest'
import { newGame } from '../src/game/newgame'
import { beginMatch, matchStats, resolveDecision, stepTick } from '../src/game/matchEngine'
import { mulberry32 } from '../src/game/rng'
import { createRunner, snapAt } from '../src/world/match/runner'

// THE 3D PANEL'S COUNTS (2.0.3): taken after each tick, read at the line the
// story is on; counting them must not move the match

function setUp(seed: number) {
  const g = newGame('leicester', 'Stats3d', 7300 + seed)
  const fx = g.fixtures.find(f => f.week >= 3 && g.clubs[f.homeId] && g.clubs[f.awayId])!
  return { g, ctx: beginMatch(g, fx, mulberry32(60 + seed), true) }
}

/** the match with nothing reading it: the engine alone, posts at every penalty */
function bare(seed: number) {
  const { g, ctx } = setUp(seed)
  for (let guard = 0; guard < 400 && ctx.seg < 3; guard++) {
    if (ctx.decision) resolveDecision(g, ctx, 'posts')
    ctx.awaiting = null
    stepTick(g, ctx)
  }
  return { g, ctx }
}

/** the same match told a line at a time through the 3D screen's runner */
function told(seed: number) {
  const { g, ctx } = setUp(seed)
  const runner = createRunner(g, ctx, { watched: false })
  /** the engine's own sheet as each line was first played */
  const played: ReturnType<typeof matchStats>[] = []
  for (let guard = 0; guard < 2000; guard++) {
    runner.fill(ctx.events.length)
    const st = matchStats(ctx)
    while (played.length < ctx.events.length) played.push(st)
    const stop = runner.stop()
    if (stop === 'FT') break
    if (stop === 'decision') runner.decide('posts')
    else if (stop) runner.resume()
  }
  return { g, ctx, runner, played }
}

const whole = (m: ReturnType<typeof bare>) => JSON.stringify({
  events: m.ctx.events, sheet: matchStats(m.ctx), players: m.g.players,
})
const KEYS = ['scrumsWon', 'scrumsLost', 'lineoutsWon', 'lineoutsLost', 'turnoversWon', 'penaltiesConceded'] as const

describe('the 3D stats panel counts (2.0.3)', () => {
  it('leave the match exactly as the engine alone plays it', () => {
    for (let seed = 1; seed <= 12; seed++) expect(whole(told(seed))).toBe(whole(bare(seed)))
  })

  it('are never ahead of the line being told, and end on the full-time card', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const { ctx, runner, played } = told(seed)
      for (let i = 0; i < ctx.events.length; i++) {
        const shown = snapAt(runner.tkl, i).st
        // counts only rise, so none may pass the engine's own at the moment the line was played
        if (shown) for (const k of KEYS) for (const s of [0, 1] as const) expect(shown[k][s]).toBeLessThanOrEqual(played[i][k][s])
      }
      const end = snapAt(runner.tkl, ctx.events.length - 1).st!, card = matchStats(ctx)
      for (const k of [...KEYS, 'metres'] as const) expect(end[k]).toEqual(card[k])
    }
  })

  it('start at nothing and build through the match', () => {
    const { ctx, runner } = told(1)
    expect(snapAt(runner.tkl, -1).st).toBeUndefined()
    const half = snapAt(runner.tkl, ctx.events.findIndex(e => e.min >= 40)).st!
    const end = snapAt(runner.tkl, ctx.events.length - 1).st!
    const sum = (v: [number, number]) => v[0] + v[1]
    expect(sum(half.metres)).toBeGreaterThan(0)
    expect(sum(half.metres)).toBeLessThan(sum(end.metres))
    expect(sum(half.lineoutsWon)).toBeLessThan(sum(end.lineoutsWon))
  })
})
