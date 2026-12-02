// 1.9.20: a national coach's three assistants (natstaff.ts) and the monthly
// form book (natform.ts). A player coaching South Africa asked for both.
import { describe, expect, it } from 'vitest'
import { newGame } from '../src/game/newgame'
import { beginMatch } from '../src/game/matchEngine'
import { migrate } from '../src/game/save'
import { mulberry32 } from '../src/game/rng'
import { NAT_POSTS, appointNatCoach, natCoachFactor, natStaffBlock, natStaffCandidates, natStaffOf } from '../src/game/natstaff'
import { natFormBook, natFormReport } from '../src/game/natform'
import type { GameState } from '../src/game/model'

function withBoks(seed: number): GameState {
  const g = newGame('dings', 'Assistants', seed)
  g.natTeam = 'RSA'
  return g
}
const test = (g: GameState) => g.fixtures.find(f => g.comps[f.compId]?.isNational && (f.homeId === 'RSA' || f.awayId === 'RSA'))!
const boks = (g: GameState) => { const fx = test(g); const c = beginMatch(g, fx, mulberry32(7), false, 'RSA'); return fx.homeId === 'RSA' ? c.home : c.away }

describe('the national coaching team', () => {
  it('is three Silver men to begin with, and taking the job changes nothing on the pitch', () => {
    const a = withBoks(41)
    const before = boks(a).units
    const b = withBoks(41)
    const s = natStaffOf(b)!
    expect(NAT_POSTS.map(p => s.posts[p]?.tier)).toEqual([2, 2, 2])
    for (const p of NAT_POSTS) expect(natCoachFactor(b, 'RSA', p)).toBe(1)
    const after = boks(b).units
    expect(after.attack).toBe(before.attack)
    expect(after.defence).toBe(before.defence)
    expect(after.scrum).toBe(before.scrum)
  })

  it('a Gold defence coach tightens the defence and nothing else; a Bronze one loosens it', () => {
    const base = boks(withBoks(42)).units
    const g = withBoks(42)
    natStaffOf(g)!.posts.def!.tier = 3
    const gold = boks(g).units
    expect(gold.defence).toBeGreaterThan(base.defence)
    expect(gold.attack).toBe(base.attack)
    expect(gold.scrum).toBe(base.scrum)
    const b = withBoks(42)
    natStaffOf(b)!.posts.def!.tier = 1
    expect(boks(b).units.defence).toBeLessThan(base.defence)
  })

  it('never touches another nation, or his own club', () => {
    const g = withBoks(43)
    natStaffOf(g)!.posts.atk!.tier = 3
    expect(natCoachFactor(g, 'NZL', 'atk')).toBe(1)
    expect(natCoachFactor(g, 'dings', 'atk')).toBe(1)
    expect(natCoachFactor(g, 'RSA', 'atk')).toBe(1.25)
  })

  it('offers three names a post, the same ones on a second look, and one change a season', () => {
    const g = withBoks(44)
    const first = natStaffCandidates(g, 'fwd')
    expect(first).toHaveLength(3)
    expect(natStaffCandidates(g, 'fwd')).toEqual(first)
    const i = first.findIndex(c => !natStaffBlock(g, 'fwd', c))
    expect(i).toBeGreaterThanOrEqual(0)
    appointNatCoach(g, 'fwd', i)
    expect(natStaffOf(g)!.posts.fwd).toEqual(first[i])
    expect(g.news.some(n => n.k === 'news.natCoach')).toBe(true)
    // and the door is shut for the season
    expect(natStaffBlock(g, 'fwd', first[(i + 1) % 3])).toBeTruthy()
    g.season += 1
    expect(natStaffBlock(g, 'fwd', natStaffCandidates(g, 'fwd').find(c => c.tier < 3) ?? first[0])).toBeNull()
  })

  it('a Gold man will not come to a small union that does not yet trust its coach', () => {
    const g = newGame('dings', 'Assistants', 45)
    g.natTeam = 'ITA'
    g.natConfidence = 60
    const gold = { name: 'A Gold Man', g: 'm' as const, nat: 'ITA', age: 50, tier: 3 as const }
    expect(natStaffBlock(g, 'atk', gold)).toBeTruthy()
    g.natConfidence = 75
    expect(natStaffBlock(g, 'atk', gold)).toBeNull()
  })

  it('survives a save, and a damaged one is dropped', () => {
    const g = withBoks(46)
    natStaffOf(g)!.posts.def!.tier = 3
    expect(migrate(JSON.parse(JSON.stringify(g))).natStaff?.posts.def?.tier).toBe(3)
    ;(g as unknown as { natStaff: unknown }).natStaff = { nat: 'RSA', posts: { def: { name: 4, tier: 9 } } }
    expect(migrate(JSON.parse(JSON.stringify(g))).natStaff).toBeUndefined()
  })
})

describe('the form book', () => {
  it('goes out every fourth week between windows, once, and never in one', () => {
    const g = withBoks(47)
    // give the season some club rugby to read
    // give the season some club rugby to read, and one man worth writing about
    const boksPool = Object.values(g.players).filter(p => p.nat === 'RSA' && p.clubId).sort((a, b) => b.ca - a.ca)
    for (const p of boksPool) p.stats.apps = 5
    boksPool[0].form = 8.4
    g.week = 15
    const before = g.news.length
    natFormReport(g, true)
    expect(g.news.length).toBe(before)
    natFormReport(g, false)
    const sent = g.news.filter(n => n.k === 'news.natForm')
    expect(sent).toHaveLength(1)
    natFormReport(g, false)
    expect(g.news.filter(n => n.k === 'news.natForm')).toHaveLength(1)
    g.week = 16
    natFormReport(g, false)
    expect(g.news.filter(n => n.k === 'news.natForm')).toHaveLength(1)
  })

  it('reads the squad he last named, names injured men, and looks outside it for form', () => {
    const g = withBoks(48)
    const pool = Object.values(g.players).filter(p => p.nat === 'RSA' && p.clubId && !p.acad).sort((a, b) => b.ca - a.ca)
    const squad = pool.slice(0, 32)
    g.natPrevSquad = squad.map(p => p.id)
    for (const p of pool) { p.stats.apps = 6; p.form = 6; p.injury = null }
    squad[0].form = 8.6; squad[1].form = 4.2
    squad[2].injury = { desc: 'hamstring', until: g.week + 3 } as typeof squad[2]['injury']
    const outsider = pool[33]; outsider.form = 8.9
    const book = natFormBook(g)!
    expect(book.up[0].id).toBe(squad[0].id)
    expect(book.down[0].id).toBe(squad[1].id)
    expect(book.hurt.map(p => p.id)).toContain(squad[2].id)
    expect(book.push.map(p => p.id)).toContain(outsider.id)
    expect(book.up.some(p => p.id === outsider.id)).toBe(false)
  })

  it('a manager with no national job hears nothing', () => {
    const g = newGame('dings', 'Assistants', 49)
    g.week = 15
    natFormReport(g, false)
    expect(g.news.some(n => n.k === 'news.natForm')).toBe(false)
  })
})
