// The momentum needle jumps (1.9.21, feedback of 4 Dec 2026: "quick turnovers
// and line breaks, maybe the needle gauge should show that and rapidly
// change"). Each line carries the needle where it moved (MatchEvent.mo); a
// turnover, an interception and a try put it over to that side at once, in
// the same tick, on the line itself (match/live.ts snapMomo).
import { describe, expect, it } from 'vitest'
import { newGame } from '../src/game/newgame'
import { simMatch } from '../src/game/matchEngine'
import { mulberry32 } from '../src/game/rng'
import type { MatchEvent } from '../src/game/model'

/** the needle as the screen reads it at line i: the last one written */
const needleAt = (ev: MatchEvent[], i: number) => {
  for (let j = i; j >= 0; j--) if (ev[j].mo != null) return ev[j].mo!
  return 0
}

describe('the needle', () => {
  const g = newGame('bayonne', 'Needle', 1921)
  const fxs = g.fixtures.filter(f => g.clubs[f.homeId] && g.clubs[f.awayId] && f.compId !== 'fr').slice(0, 60)
  const matches = fxs.map((fx, i) => ({ fx, ev: simMatch(g, fx, mulberry32(700 + i), true).events }))

  it('is over to the side that won a turnover on the turnover line itself', () => {
    let n = 0
    for (const { fx, ev } of matches) {
      ev.forEach((e, i) => {
        if (!(e.k ?? '').startsWith('styles.cTurn_')) return
        const dir = e.teamId === fx.homeId ? 1 : -1
        expect(needleAt(ev, i) * dir).toBeGreaterThanOrEqual(0.7)
        n++
      })
    }
    expect(n).toBeGreaterThan(20)
  })
  it('is over to the scorers on the try line, and a try marks a jump', () => {
    let n = 0, jumps = 0
    for (const { fx, ev } of matches) {
      ev.forEach((e, i) => {
        if (e.type !== 'TRY' || !e.teamId) return
        expect(needleAt(ev, i) * (e.teamId === fx.homeId ? 1 : -1)).toBeGreaterThanOrEqual(0.9)
        if (e.moSnap) jumps++
        n++
      })
    }
    expect(n).toBeGreaterThan(100)
    expect(jumps).toBeGreaterThan(n * 0.5)
  })
  it('still eases between the jumps: it is not stuck at either end', () => {
    const all = matches.flatMap(m => m.ev.filter(e => e.mo != null).map(e => e.mo!))
    const mid = all.filter(v => Math.abs(v) < 0.5).length
    expect(mid).toBeGreaterThan(all.length * 0.2)
  })
  it('carries where play is on every line, for the white mark', () => {
    for (const { ev } of matches.slice(0, 5)) for (const e of ev) expect(e.fld).toBeGreaterThanOrEqual(0)
  })
})
