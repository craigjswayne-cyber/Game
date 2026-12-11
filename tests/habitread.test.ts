// The league works out the manager's attack from what it could know (owner,
// 11 Dec: "it should be worked out"), and a top prospect's no is a chance
// that rises with the count (owner, 11 Dec: "should be more random").
// oppcoach.ts habitRead, hoard.ts hoardChance.
import { describe, expect, it } from 'vitest'
import { newGame } from '../src/game/newgame'
import type { GameState } from '../src/game/model'
import { archetypeOf, facetRead, formDamp, habitRead, setUpForUser } from '../src/game/oppcoach'
import { buildReport } from '../src/game/oppreport'
import { recordTendency } from '../src/game/tendency'
import { applyAtkStyle, applyDefStyle, type AtkStyle, type DefStyle } from '../src/game/styles'
import { hoardChance, hoardRefuses, topU21 } from '../src/game/hoard'

const g0 = newGame('toulouse', 'Read', 7)
const rivals = Object.values(g0.clubs).filter(c => c.leagueId === g0.clubs.toulouse.leagueId && c.id !== 'toulouse')

/** a season of club matches: each attack in turn, each with this margin */
function season(attacks: AtkStyle[], margin: number, opp = rivals[0].id): GameState {
  const g = structuredClone(g0)
  for (const atk of attacks) {
    applyAtkStyle(g.clubs.toulouse.tactic, atk)
    recordTendency(g, { homeId: 'toulouse', awayId: opp, homeScore: 20 + margin, awayScore: 20 })
    g.week++
  }
  return g
}
const read = (g: GameState, id = rivals[1].id) => habitRead(g, id)?.read ?? 0
const many = (atk: AtkStyle, n: number) => Array<AtkStyle>(n).fill(atk)

describe('the league reads a habit from the evidence', () => {
  it('reads nothing with no tape, and nothing from a manager who varies', () => {
    expect(read(g0)).toBe(0)
    const varied = (['width', 'pods', 'direct', 'kick', 'offload', 'width', 'pods', 'direct', 'kick', 'offload'] as AtkStyle[])
    expect(read(season(varied, 15))).toBe(0)
  })
  it('a coach who has seen little reads little, and more tape reads more', () => {
    const a = read(season(many('width', 3), 12)), b = read(season(many('width', 10), 12)), c = read(season(many('width', 25), 12))
    expect(a).toBeGreaterThan(0)
    expect(a).toBeLessThan(b)
    expect(b).toBeLessThan(c)
    expect(c).toBeLessThanOrEqual(1)
  })
  it('a habit that is not working is not worth the homework', () => {
    expect(read(season(many('width', 15), -8))).toBe(0)
    expect(read(season(many('width', 15), 3))).toBeLessThan(read(season(many('width', 15), 15)))
  })
  it('a change of attack clears it at once', () => {
    expect(read(season([...many('width', 15), 'pods'], 12))).toBe(0)
  })
  it('a new season is a clean tape', () => {
    const g = season(many('width', 20), 12)
    g.season++
    expect(read(g)).toBe(0)
  })
  it('a coach who met him saw it up close', () => {
    const g = season(many('width', 6), 12, rivals[0].id)
    expect(read(g, rivals[0].id)).toBeGreaterThan(0)
    // the same club, read as if he had not met it
    const h = season(many('width', 6), 12, 'nobody')
    expect(read(g, rivals[0].id)).toBeGreaterThan(read(h, rivals[0].id))
  })
  it('an analyst reads more than a stubborn coach on the same tape', () => {
    const g = season(many('width', 20), 12, 'nobody')
    const of = (arch: string) => rivals.filter(c => archetypeOf(c.id, c.rep) === arch)
    const an = of('analyst'), st = of('stubborn')
    if (!an.length || !st.length) return
    const best = (list: typeof rivals) => Math.max(...list.map(c => read(g, c.id)))
    expect(best(an)).toBeGreaterThan(best(st))
  })
})

// The rest of his game on the same rules (owner, 11 Dec 10:41), and none of
// it said in words (owner, 11 Dec 10:47). oppcoach.ts facetRead, formDamp.
describe('the league reads the rest of his game, and does not say so', () => {
  /** a season with one defence, kicking game, penalty call and 10, or varied */
  function plan(n: number, margin: number, vary = false, opp = rivals[0].id): GameState {
    const g = structuredClone(g0)
    const tac = g.clubs.toulouse.tactic
    const tens = g.clubs.toulouse.players.slice(0, 5)
    for (let i = 0; i < n; i++) {
      applyAtkStyle(tac, vary ? (['width', 'pods', 'direct', 'kick', 'offload'] as AtkStyle[])[i % 5] : 'width')
      applyDefStyle(tac, vary ? (['drift', 'blitz', 'pendulum', 'man', 'choke'] as DefStyle[])[i % 5] : 'drift')
      tac.lineup[9] = vary ? tens[i % 5] : tens[0]
      const penCalls = vary ? { [(['corner', 'tap', 'posts'] as const)[i % 3]]: 1 } : { corner: 2 }
      recordTendency(g, { homeId: 'toulouse', awayId: opp, homeScore: 20 + margin, awayScore: 20, penCalls })
      g.week++
    }
    return g
  }
  const fr = (g: GameState, f: 'def' | 'kick' | 'pen' | 'key', id = rivals[1].id) => facetRead(g, id, f)?.read ?? 0
  const facets = ['def', 'kick', 'pen', 'key'] as const
  it('a one-plan winner is read on every facet, more with more tape, never past 1', () => {
    const a = plan(4, 12), b = plan(20, 12)
    for (const f of facets) {
      expect(fr(a, f)).toBeGreaterThan(0)
      expect(fr(b, f)).toBeGreaterThan(fr(a, f))
      expect(fr(b, f)).toBeLessThanOrEqual(1)
    }
  })
  it('a manager who varies gives nothing to read', () => {
    const g = plan(20, 12, true)
    for (const f of facets) expect(fr(g, f)).toBe(0)
  })
  it('a losing habit is not read, and a side in a losing run is read less', () => {
    for (const f of facets) expect(fr(plan(15, -8), f)).toBe(0)
    const g = plan(15, 12)
    const before = fr(g, 'def')
    // three defeats in the last five club matches: half the read
    for (const e of (g.tendency ?? []).slice(-3)) e.res = 'L'
    expect(formDamp(g)).toBe(0.5)
    expect(fr(g, 'def')).toBeCloseTo(before / 2, 2)
  })
  it('a change clears it, and a new season is a clean tape', () => {
    const g = plan(15, 12)
    applyDefStyle(g.clubs.toulouse.tactic, 'blitz')
    recordTendency(g, { homeId: 'toulouse', awayId: rivals[0].id, homeScore: 30, awayScore: 20 })
    expect(fr(g, 'def')).toBe(0)
    const h = plan(15, 12)
    h.season++
    for (const f of facets) expect(fr(h, f)).toBe(0)
  })
  it('the posts and a mixed kicking game are no habit', () => {
    const g = plan(15, 12)
    g.gameTape!.f.pen = { run: { s: 'posts', n: 15 }, by: { posts: { n: 15, w: 15, pd: 180, vs: [] } } }
    expect(fr(g, 'pen')).toBe(0)
  })
  it('nothing in the pre-match report says they have read him', () => {
    const g = plan(25, 15)
    const fx = g.fixtures.find(f => !f.played && f.compId === g.clubs.toulouse.leagueId && (f.homeId === 'toulouse' || f.awayId === 'toulouse'))!
    g.week = fx.week
    const news = g.news.length
    setUpForUser(g, fx)
    const opp = fx.homeId === 'toulouse' ? fx.awayId : fx.homeId
    const lines = buildReport(g, opp).lines
    expect(lines.some(l => /^oppreport\.(read(Light|Well|Full|Def|Kick|Pen|Key)|counter)/.test(l.k))).toBe(false)
    expect(g.news.length).toBe(news)
    expect(g.clubs[opp].vsUser?.reads).toBeTruthy()
  })
})

describe('a top prospect weighs the count, not a wall', () => {
  it('rises steeply with the count, and the answer does not change on asking again', () => {
    const top = topU21(g0)
    const ids = [...top]
    const chanceAt = (n: number) => {
      const g = structuredClone(g0)
      for (const id of ids.slice(0, n)) {
        const p = g.players[id]
        if (p.clubId) g.clubs[p.clubId].players = g.clubs[p.clubId].players.filter(x => x !== id)
        p.clubId = 'clermont'
        g.clubs.clermont.players.push(id)
      }
      const p = g.players[ids[6]]
      return { c: hoardChance(g, 'clermont', p, top), r1: hoardRefuses(g, 'clermont', p, top), r2: hoardRefuses(g, 'clermont', p, top) }
    }
    const at = [1, 2, 3, 4, 5, 6].map(chanceAt)
    expect(at[0].c).toBe(0)
    for (let i = 1; i < at.length; i++) expect(at[i].c).toBeGreaterThan(at[i - 1].c)
    expect(at[5].c).toBe(1)
    for (const x of at) expect(x.r1).toBe(x.r2)
  })
})
