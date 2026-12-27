import { describe, expect, it } from 'vitest'
import { newGame } from '../src/game/newgame'
import { beginMatch, matchStats, playHalf } from '../src/game/matchEngine'
import { mulberry32 } from '../src/game/rng'

function play(seed: number) {
  const g = newGame('leicester', 'Stats', 7100 + seed)
  const fx = g.fixtures.find(f => f.week >= 3 && g.clubs[f.homeId] && g.clubs[f.awayId])!
  const ctx = beginMatch(g, fx, mulberry32(40 + seed), true)
  playHalf(g, ctx); playHalf(g, ctx)
  return ctx
}

describe('match stats sheet (2.0.3)', () => {
  it('counts set pieces, turnovers, penalties and metres that read like a match', () => {
    let metres = 0, turnovers = 0, pens = 0
    for (let seed = 1; seed <= 6; seed++) {
      const ctx = play(seed)
      const st = matchStats(ctx)
      for (const i of [0, 1] as const) {
        const scrums = st.scrumsWon[i] + st.scrumsLost[i], lineouts = st.lineoutsWon[i] + st.lineoutsLost[i]
        expect(scrums).toBeGreaterThan(0)
        expect(scrums).toBeLessThanOrEqual(20)
        expect(lineouts).toBeGreaterThan(3)
        expect(lineouts).toBeLessThanOrEqual(30)
        expect(st.metres[i]).toBeGreaterThan(100)
        expect(st.metres[i]).toBeLessThan(1100)
        expect(st.penaltiesConceded[i]).toBe((i ? ctx.away : ctx.home).consPens)
        // their lost throws are inside our turnovers
        expect(st.turnoversWon[i]).toBeGreaterThanOrEqual(st.lineoutsLost[i ? 0 : 1])
        metres += st.metres[i]; turnovers += st.turnoversWon[i]; pens += st.penaltiesConceded[i]
      }
    }
    expect(metres / 12).toBeGreaterThan(300)
    expect(metres / 12).toBeLessThan(700)
    expect(turnovers).toBeGreaterThan(0)
    expect(pens).toBeGreaterThan(0)
  })

  it('reading the sheet changes nothing: the same seed plays the same match', () => {
    const lines = (ctx: ReturnType<typeof play>) => JSON.stringify(ctx.events.map(e => [e.min, e.type, e.teamId, e.text, e.fld]))
    const a = play(3)
    matchStats(a); matchStats(a)
    expect(lines(play(3))).toBe(lines(a))
  })

  it('estimates the set piece for a match with no count, and it still reads sensibly', () => {
    const ctx = play(2)
    delete ctx.home.sp; delete ctx.away.sp
    const st = matchStats(ctx)
    for (const i of [0, 1] as const) {
      expect(st.scrumsWon[i] + st.scrumsLost[i]).toBeGreaterThanOrEqual(4)
      expect(st.scrumsWon[i] + st.scrumsLost[i]).toBeLessThanOrEqual(10)
      expect(st.lineoutsWon[i] + st.lineoutsLost[i]).toBeGreaterThanOrEqual(8)
      expect(st.lineoutsWon[i] + st.lineoutsLost[i]).toBeLessThanOrEqual(18)
      expect(st.turnoversWon[i]).toBeGreaterThanOrEqual(0)
    }
  })
})
