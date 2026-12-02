// UNIT SESSIONS (1.9.18). A player asked to split the squad into training
// groups; the owner chose forwards and backs, each with their own focus.
import { describe, expect, it } from 'vitest'
import { newGame } from '../src/game/newgame'
import { isForward, sessionFocus, weeklyTraining } from '../src/game/season/training'
import { healRetrains } from '../src/game/retrain'
import { mulberry32 } from '../src/game/rng'
import type { GameState, Player } from '../src/game/model'

function world() {
  const g: GameState = newGame('northampton', 'Units', 1811)
  const club = g.clubs[g.userClubId]
  const seniors = club.players.map(id => g.players[id]).filter((p): p is Player => !!p && !p.acad)
  return { g, fwd: seniors.filter(isForward), bck: seniors.filter(p => !isForward(p)) }
}

describe('who is in which session', () => {
  it('the six forward shirts are the forwards and the rest are the backs', () => {
    const { fwd, bck } = world()
    expect(new Set(fwd.map(p => p.pos))).toEqual(new Set(['LP', 'HK', 'TP', 'LK', 'FL', 'N8']))
    expect(new Set(bck.map(p => p.pos))).toEqual(new Set(['SH', 'FH', 'CE', 'WG', 'FB']))
  })

  it('unsplit, every man is on the squad session', () => {
    const { g, fwd, bck } = world()
    g.training = 'defence'
    for (const p of [...fwd, ...bck]) expect(sessionFocus(g, p)).toBe('defence')
  })

  it('split, each man is on his unit\'s', () => {
    const { g, fwd, bck } = world()
    g.training = 'defence'
    g.unitFocus = { fwd: 'scrum', bck: 'kicking' }
    for (const p of fwd) expect(sessionFocus(g, p)).toBe('scrum')
    for (const p of bck) expect(sessionFocus(g, p)).toBe('kicking')
  })

  it('while the pre-season plan is doing its work, the whole squad is on the plan\'s session', () => {
    const { g, fwd, bck } = world()
    g.training = 'fitness'
    g.unitFocus = { fwd: 'scrum', bck: 'kicking' }
    g.preplan = { season: g.season, style: 'balanced', work: 'fitness', over: false } as unknown as GameState['preplan']
    for (const p of [...fwd, ...bck]) expect(sessionFocus(g, p)).toBe('fitness')
    g.preplan!.over = true
    expect(sessionFocus(g, fwd[0])).toBe('scrum')
  })
})

describe('what the split does on the grass', () => {
  /** Total of these attributes across these men. */
  const sum = (ps: Player[], ks: (keyof Player['a'])[]) => ps.reduce((s, p) => s + ks.reduce((t, k) => t + p.a[k], 0), 0)

  /** A long block of training weeks on one setting, from the same squad. */
  function train(set: (g: GameState) => void) {
    const { g, fwd, bck } = world()
    g.staff.assistant = 3; g.staff.scrumCoach = 3; g.staff.kicking = 3
    set(g)
    const before = { fs: sum(fwd, ['scr', 'str']), bs: sum(bck, ['scr', 'str']), fk: sum(fwd, ['kic', 'goa']), bk: sum(bck, ['kic', 'goa']) }
    const rng = mulberry32(99)
    for (let w = 0; w < 120; w++) { g.week = 10 + (w % 20); weeklyTraining(g, rng) }
    return {
      fwdScrum: sum(fwd, ['scr', 'str']) - before.fs, bckScrum: sum(bck, ['scr', 'str']) - before.bs,
      fwdKick: sum(fwd, ['kic', 'goa']) - before.fk, bckKick: sum(bck, ['kic', 'goa']) - before.bk,
    }
  }

  it('forwards on the scrum and backs on kicking: each unit gains in its own work and not the other\'s', () => {
    const split = train(g => { g.unitFocus = { fwd: 'scrum', bck: 'kicking' } })
    expect(split.fwdScrum).toBeGreaterThan(0)
    expect(split.bckKick).toBeGreaterThan(0)
    expect(split.fwdScrum).toBeGreaterThan(split.bckScrum)
    expect(split.bckKick).toBeGreaterThan(split.fwdKick)
  })

  it('and the backs are spared the scrum machine a whole-squad scrum week puts them on', () => {
    const squad = train(g => { g.training = 'scrum' })
    const split = train(g => { g.training = 'scrum'; g.unitFocus = { fwd: 'scrum', bck: 'kicking' } })
    expect(squad.bckScrum).toBeGreaterThan(split.bckScrum)
  })
})

describe('a save', () => {
  it('keeps a good split and drops a broken one', () => {
    const { g } = world()
    g.unitFocus = { fwd: 'scrum', bck: 'kicking' }
    healRetrains(g)
    expect(g.unitFocus).toEqual({ fwd: 'scrum', bck: 'kicking' })
    ;(g as unknown as { unitFocus: unknown }).unitFocus = { fwd: 'scrum', bck: 'nonsense' }
    healRetrains(g)
    expect(g.unitFocus).toBeUndefined()
  })
})
