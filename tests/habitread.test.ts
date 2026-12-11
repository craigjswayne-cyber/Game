// The league works out the manager's attack from what it could know (owner,
// 11 Dec: "it should be worked out"), and a top prospect's no is a chance
// that rises with the count (owner, 11 Dec: "should be more random").
// oppcoach.ts habitRead, hoard.ts hoardChance.
import { describe, expect, it } from 'vitest'
import { newGame } from '../src/game/newgame'
import type { GameState } from '../src/game/model'
import { archetypeOf, habitRead, readBand } from '../src/game/oppcoach'
import { recordTendency } from '../src/game/tendency'
import { applyAtkStyle, type AtkStyle } from '../src/game/styles'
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
  it('the words say how well they have read you', () => {
    expect(readBand(0.05)).toBe('readLight')
    expect(readBand(0.3)).toBe('readWell')
    expect(readBand(0.7)).toBe('readFull')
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
