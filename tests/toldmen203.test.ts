import { describe, expect, it } from 'vitest'
import { newGame } from '../src/game/newgame'
import { beginMatch, matchStats } from '../src/game/matchEngine'
import { mulberry32 } from '../src/game/rng'
import { createRunner, menOf, toldCtx, type Men } from '../src/world/match/runner'

// THE 3D MATCH MENU (2.0.3): line-ups, condition, ratings and tackles as at the
// line told, not as the engine has them

/** maps and sets written out, so two states can be compared */
const key = (m: Men) => JSON.stringify(m, (_, v) => v instanceof Map || v instanceof Set ? [...v] : v)

function told(seed: number) {
  const g = newGame('leicester', 'Toldmen', 7400 + seed)
  const fx = g.fixtures.find(f => f.week >= 3 && g.clubs[f.homeId] && g.clubs[f.awayId])!
  const ctx = beginMatch(g, fx, mulberry32(70 + seed), true)
  const runner = createRunner(g, ctx, { watched: false })
  /** every state the engine stood in between steps, with the lines played by then */
  const states: { lines: number; men: string }[] = [{ lines: 0, men: key(menOf(ctx)) }]
  for (let guard = 0; guard < 2000; guard++) {
    runner.fill(ctx.events.length)
    states.push({ lines: ctx.events.length, men: key(menOf(ctx)) })
    const stop = runner.stop()
    if (stop === 'FT') break
    if (stop === 'decision') runner.decide('posts')
    else if (stop) runner.resume()
  }
  return { g, ctx, runner, states }
}

const tackles = (m?: Map<number, number>) => [...(m?.values() ?? [])].reduce((a, b) => a + b, 0)

describe('the 3D match menu is never ahead of the line told (2.0.3)', () => {
  it('shows at each line only what the engine held with no later line played', () => {
    let behind = 0
    for (let seed = 1; seed <= 6; seed++) {
      const { ctx, runner, states } = told(seed)
      for (let i = 0; i < ctx.events.length - 1; i++) {
        const c = toldCtx(runner.tkl, ctx, i)!
        const shown = key({ home: menOf(c).home, away: menOf(c).away, min: c.lastMin })
        expect(states.some(s => s.lines <= i + 1 && s.men === shown)).toBe(true)
        if (shown !== key(menOf(ctx))) behind++
      }
    }
    expect(behind).toBeGreaterThan(0)
  })

  it('starts at kick-off, ends on the engine and moves nothing', () => {
    const { ctx, runner } = told(1)
    const before = JSON.stringify([ctx.events, matchStats(ctx)])
    expect(tackles(toldCtx(runner.tkl, ctx, -1)!.home.tackles)).toBe(0)
    expect(toldCtx(runner.tkl, ctx, ctx.events.length - 1)).toBe(ctx)
    expect(JSON.stringify([ctx.events, matchStats(ctx)])).toBe(before)
  })

  it('gives nothing where nothing was kept', () => {
    const { ctx } = told(2)
    expect(toldCtx([{ ev: 0, h: 0, a: 0, ph: 0, pa: 0 }], ctx, 3)).toBeNull()
  })
})
