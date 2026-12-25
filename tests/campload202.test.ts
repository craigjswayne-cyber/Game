/**
 * ---- THE CAMP'S TRAINING LOAD (2.0.2, natcamp.ts) ----
 *
 * Owner: "how you set a team up is crucial". A light, normal or hard week for
 * each week of a camp:
 *   normal is the game without it     the same units, to the bit
 *   hard sharpens and tires, light freshens; light after hard keeps the edge
 *   three hard weeks, or one for a tired squad, leave them flat and likelier hurt
 *   the switch off reads nothing
 *   a damaged save drops it
 */
import { afterEach, describe, expect, it } from 'vitest'
import { newGame } from '../src/game/newgame'
import { beginMatch } from '../src/game/matchEngine'
import { activeWindows, matchRng } from '../src/game/season'
import { campSquadTired, setCampLoad } from '../src/game/country'
import { campWeek } from '../src/game/natcamp'
import { migrate } from '../src/game/save'
import { RELEASE2_DEFAULTS, setRelease2 } from '../src/game/release2'
import type { Fixture, GameState } from '../src/game/model'

afterEach(() => setRelease2(RELEASE2_DEFAULTS))

/** England, at the start of the autumn camp, everybody fresh */
function camp(seed: number, cond = 95) {
  const g = newGame('leicester', 'Camp', seed)
  g.natTeam = 'ENG'
  const w = activeWindows(g).find(w => w.nations.includes('ENG'))!
  g.week = w.start
  for (const nat of ['ENG', 'FRA']) {
    const men = Object.values(g.players).filter(p => p.nat === nat && p.clubId && !p.acad)
      .sort((a, b) => b.ca - a.ca).slice(0, 30)
    for (const p of men) { p.cond = cond; p.injury = null }
    g.natSquads[nat] = men.map(p => p.id)
  }
  return { g, w }
}
const kickoff = (g: GameState) => {
  const f: Fixture = {
    id: 900_002, compId: 'sn', round: 0, week: g.week, homeId: 'ENG', awayId: 'FRA', played: false,
    homeScore: 0, awayScore: 0, homeTries: 0, awayTries: 0,
  }
  return beginMatch(g, f, matchRng(g), false, 'ENG').home
}
/** choose a load for each week from the camp's first, ending on the last listed */
function weeks(g: GameState, start: number, loads: ('light' | 'normal' | 'hard')[]) {
  loads.forEach((l, i) => { g.week = start + i; expect(setCampLoad(g, l)).toBe(true) })
}

describe('the camp training load', () => {
  it('normal is exactly the game without it', () => {
    const a = camp(41), b = camp(41)
    expect(setCampLoad(b.g, 'normal')).toBe(true)
    const x = kickoff(a.g), y = kickoff(b.g)
    expect(y.units).toEqual(x.units)
    expect(y.drainF).toBe(x.drainF)
    expect(y.campInjF).toBe(1)
  })

  it('hard is sharper and tires sooner, light is fresher and a touch blunter', () => {
    const base = kickoff(camp(42).g)
    const h = camp(42); setCampLoad(h.g, 'hard')
    const l = camp(42); setCampLoad(l.g, 'light')
    const hard = kickoff(h.g), light = kickoff(l.g)
    expect(hard.units.attack).toBeGreaterThan(base.units.attack)
    expect(hard.drainF).toBeGreaterThan(base.drainF)
    expect(light.units.attack).toBeLessThan(base.units.attack)
    expect(light.drainF).toBeLessThan(base.drainF)
  })

  it('a light week after a hard one keeps the edge', () => {
    const { g, w } = camp(43)
    weeks(g, w.start, ['hard', 'light'])
    expect(campWeek(g)).toMatchObject({ tapered: true, over: false, before: ['hard'] })
    const plain = camp(43)
    plain.g.week = g.week
    expect(kickoff(g).units.attack).toBeGreaterThan(kickoff(plain.g).units.attack)
  })

  it('a third hard week running leaves them flat, and easing off brings them back', () => {
    const { g, w } = camp(44)
    weeks(g, w.start, ['hard', 'hard', 'hard'])
    expect(campWeek(g)!.over).toBe(true)
    const side = kickoff(g)
    expect(side.campInjF).toBeGreaterThan(1)
    expect(side.units.defence).toBeLessThan(kickoff(camp(44).g).units.defence)
    g.week = w.start + 3
    setCampLoad(g, 'light')
    expect(campWeek(g)!.over).toBe(false)
  })

  it('a squad that arrives tired cannot take a hard week', () => {
    const { g } = camp(45, 45)
    expect(campSquadTired(g)).toBe(true)
    setCampLoad(g, 'hard')
    expect(campWeek(g)!.over).toBe(true)
    setCampLoad(g, 'light')
    expect(campWeek(g)!.over).toBe(false)
  })

  it('the tour party has its own loads, and another camp starts clean', () => {
    const { g, w } = camp(46)
    weeks(g, w.start, ['hard', 'hard', 'hard'])
    g.natTeam = 'FRA'
    expect(campWeek(g)).toBeNull()
    g.natTeam = 'ENG'
    g.season += 1
    expect(campWeek(g)).toBeNull()
  })

  it('switched off, nothing is chosen or read', () => {
    const { g } = camp(47)
    setCampLoad(g, 'hard')
    setRelease2({ campLoad202: false })
    expect(campWeek(g)).toBeNull()
    expect(setCampLoad(g, 'light')).toBe(false)
    expect(kickoff(g).units).toEqual(kickoff(camp(47).g).units)
  })

  it('survives a save; damage is dropped, and an old save has none', () => {
    const { g, w } = camp(48)
    expect(migrate(JSON.parse(JSON.stringify(g))).natLoad).toBeUndefined()
    setCampLoad(g, 'hard')
    expect(migrate(JSON.parse(JSON.stringify(g))).natLoad).toEqual(g.natLoad)
    const bad = JSON.parse(JSON.stringify(g))
    bad.natLoad.weeks[w.start] = { load: 'brutal' }
    expect(migrate(bad).natLoad!.weeks).toEqual({})
    const worse = JSON.parse(JSON.stringify(g))
    worse.natLoad = { nat: 'ENG', season: 'x', weeks: 3 }
    expect(migrate(worse).natLoad).toBeUndefined()
  })
})
