// A PLAYER'S THREE ANOMALIES (1.9.18, 2 Dec 2026). Two of them come down to the
// game asking the wrong man: a lad who is here on loan asking to be loaned out,
// and a man away with his country complaining he has been dropped.
import { describe, expect, it } from 'vitest'
import { newGame } from '../src/game/newgame'
import { generatePress } from '../src/game/media'
import { flushMemoryNews, memoryWeek, rememberPromise } from '../src/game/memory'
import { mulberry32 } from '../src/game/rng'
import type { GameState, Player } from '../src/game/model'

const loanAsks = (g: GameState) => g.press.filter(q => q.topic === 'loan')

/** Every week of the asking window, a hundred draws each: who asks for a loan? */
function askers(mark: (p: Player) => void): Set<number> {
  const out = new Set<number>()
  const g = newGame('northampton', 'Away', 1811)
  const club = g.clubs[g.userClubId]
  // make the academy's best lads the kind who ask
  const kids = club.players.map(id => g.players[id]).filter(p => p.acad).slice(0, 4)
  for (const p of kids) { p.age = 19; p.pa = 80; p.stats.apps = 0; p.injury = null; mark(p) }
  for (let seed = 1; seed <= 100; seed++) {
    for (const week of [10, 16, 22, 28]) {
      g.week = week
      g.press = []
      generatePress(g, mulberry32(seed * 7919 + week))
      for (const q of loanAsks(g)) if (q.playerId != null) out.add(q.playerId)
    }
  }
  return out
}

describe('a lad here on loan', () => {
  it('the control: an academy prospect of the club does ask to go out', () => {
    expect(askers(() => {}).size).toBeGreaterThan(0)
  })

  it('does not ask the club borrowing him to lend him out', () => {
    const g = newGame('northampton', 'Away', 1811)
    const other = Object.keys(g.clubs).find(id => id !== g.userClubId)!
    const loanees = new Set<number>()
    const asked = askers(p => { p.loanFrom = other; loanees.add(p.id) })
    for (const id of asked) expect(loanees.has(id)).toBe(false)
  })
})

describe('a broken promise comes back when he is left out, not when he is away', () => {
  function world() {
    const g = newGame('northampton', 'Away', 1811)
    const club = g.clubs[g.userClubId]
    const p = club.players.map(id => g.players[id]).find(x => !x.acad && !x.injury)!
    g.week = 4
    rememberPromise(g, p, false, 'minutes')
    g.week = 12
    p.lastWk = 2 // he has not played for weeks
    const grudges = () => { flushMemoryNews(g); return g.news.filter(n => n.k === 'mem.grudge').length }
    return { g, p, grudges }
  }

  it('the control: here, fit and not picked, he says so', () => {
    const { g, grudges } = world()
    memoryWeek(g)
    expect(grudges()).toBe(1)
  })

  it('away with his country, he says nothing, and it waits for him', () => {
    const { g, p, grudges } = world()
    p.natSquad = true
    memoryWeek(g)
    expect(grudges()).toBe(0)
    // back from the Test window and still not picked: now it lands
    p.natSquad = false
    g.week = 14
    memoryWeek(g)
    expect(grudges()).toBe(1)
  })

  it('injured, he says nothing either', () => {
    const { g, p, grudges } = world()
    p.injury = { desc: 'hamstring', until: g.week + 4 } as Player['injury']
    memoryWeek(g)
    expect(grudges()).toBe(0)
  })
})
