// The front-row cover who came on for a binned man: when the ten minutes end,
// the head count and the man who leaves are right whatever happened to him.
import { describe, expect, it } from 'vitest'
import { newGame } from '../src/game/newgame'
import { beginMatch, resolveDecision, stepTick, swapShirts } from '../src/game/matchEngine'
import { giveRed, giveYellow } from '../src/game/match/discipline'
import { mulberry32 } from '../src/game/rng'

const base = newGame('northampton', 'QA', 11)
const fx0 = base.fixtures.find(f => !f.played && base.clubs[f.homeId] && base.clubs[f.awayId] &&
  (f.homeId === 'northampton' || f.awayId === 'northampton'))!

/** bin the hooker, do something to his cover, play until the bin empties;
 *  only runs where nothing else happened to the side count */
function run(act: (m: any) => void) {
  for (let seed = 1; seed < 60; seed++) {
    const g = structuredClone(base)
    const fx = g.fixtures.find(f => f.id === fx0.id)!
    const ctx = beginMatch(g, fx, mulberry32(seed), true)
    const s = ctx.home.teamId === 'northampton' ? ctx.home : ctx.away
    stepTick(g, ctx)
    const hk = g.players[s.lineup[1]!]
    if (!s.onPitch.has(hk.id)) continue
    giveYellow(g, ctx, s, hk, ctx.lastMin, 'comm.yellowCard')
    const rec = s.frCover?.[0]
    if (!rec) continue
    const m = { g, ctx, s, hk, cover: rec.on, nom: rec.off, wing: s.lineup[10]! }
    act(m)
    const before = [s.sent, s.short]
    while (s.binned.has(hk.id) && ctx.seg < 3) {
      ctx.awaiting = null
      if (ctx.decision) resolveDecision(g, ctx, 'posts')
      stepTick(g, ctx)
    }
    if (s.sent !== before[0] || s.short !== before[1] || s.binned.size) continue
    return m
  }
  throw new Error('no seed gave a clean run')
}

describe('front-row cover while the carded man sits', () => {
  it('cover sent off: no extra man when the bin ends', () => {
    const m = run(x => {
      // no other front-rower left on the bench, so nobody else can come on
      for (const id of x.s.lineup.slice(15)) if (id != null && id !== x.hk.id) x.g.players[id].injury = { weeks: 3, desc: 'x' }
      giveRed(x.g, x.ctx, x.s, x.g.players[x.cover], x.ctx.lastMin, 'comm.redCard')
    })
    expect(m.s.onPitch.size).toBe(15 - m.s.sent - m.s.short)
    expect(m.s.onPitch.has(m.hk.id)).toBe(true)
    expect(m.s.onPitch.has(m.nom)).toBe(false)
  })

  it('cover swapped with the winger: the cover leaves, not the winger', () => {
    const m = run(x => { swapShirts(x.g, x.ctx, x.cover, x.wing) })
    expect(m.s.onPitch.has(m.wing)).toBe(true)
    expect(m.s.onPitch.has(m.cover)).toBe(false)
    expect(m.s.onPitch.has(m.nom)).toBe(true)
    expect(m.s.lineup[1]).toBe(m.hk.id)
    expect(m.s.lineup[10]).toBe(m.wing)
  })
})
