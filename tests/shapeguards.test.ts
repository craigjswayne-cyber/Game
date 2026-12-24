// 2.0.1, from the overnight break-it pass. A-4: a lad with no club is nobody's
// academy graduate. A-5: a list a few names past the cap survives a reload.
// A-6: a field of the wrong kind is healed on load instead of throwing later.
import { beforeAll, describe, expect, it } from 'vitest'
import { newGame } from '../src/game/newgame'
import { migrate } from '../src/game/save'
import { processWeekAndAdvance } from '../src/game/season'
import { RETIRED_NAMES_KEPT } from '../src/game/nations'
import type { GameState } from '../src/game/model'

const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x))
let base: GameState

beforeAll(() => {
  const g = newGame('bath', 'Test', 77)
  for (let i = 0; i < 6; i++) processWeekAndAdvance(g)
  base = copy(g)
}, 60_000)

describe('A-4: graduates without a club', () => {
  it('loses the flag on a save that already has it, however he signed since', () => {
    const s = copy(base)
    const [a, b] = s.clubs[s.userClubId].players.map(id => s.players[id])
    a.homegrown = true; a.gradS = 2; delete a.gradClub
    b.homegrown = true; b.gradS = 2; b.gradClub = s.userClubId
    const m = migrate(s)
    expect(m.players[a.id].homegrown).toBe(false)
    expect(m.players[a.id].gradClub).toBeUndefined()
    expect(m.players[b.id].homegrown).toBe(true)
    expect(m.players[b.id].gradClub).toBe(s.userClubId)
  })
})

describe('A-5: retired names', () => {
  it('leaves a list just past the cap as it was', () => {
    const s = copy(base)
    s.retiredNames = Array.from({ length: RETIRED_NAMES_KEPT + 40 }, (_, i) => `old man ${i}`)
    expect(migrate(s).retiredNames?.length).toBe(RETIRED_NAMES_KEPT + 40)
  })
})

describe('A-6: fields of the wrong kind', () => {
  const league = () => Object.values(base.comps).find(c => c.type === 'league' && c.teamIds.includes(base.userClubId))!.id
  const mine = (g: any) => g.clubs[g.userClubId]
  const first = (g: any) => g.players[mine(g).players[0]]
  const cases: [string, (g: any) => void][] = [
    ['mgr', g => { g.mgr = {} }],
    ['staffPeople', g => { g.staffPeople = 'x' }],
    ['natRank', g => { g.natRank = -1 }],
    ['feuds', g => { g.feuds = {} }],
    ['agency', g => { g.agency = {} }],
    ['tendency', g => { g.tendency = 'x' }],
    ['identity', g => { g.identity = 1e308 }],
    ['player.ratings', g => { for (const id of mine(g).players) g.players[id].ratings = 'x' }],
    ['player.cstats', g => { for (const id of mine(g).players) g.players[id].cstats = 'x' }],
    ['club.id', g => { delete mine(g).id }],
    ['club.players', g => { mine(g).players = -1 }],
    ['club.playbook', g => { mine(g).playbook = {} }],
    ['comp.table', g => { g.comps[league()].table = null }],
    ['comp.teamIds', g => { g.comps[league()].teamIds = 'x' }],
    ['player.ratings object', g => { first(g).ratings = {} }],
  ]

  it.each(cases)('%s loads and plays on', (_name, damage) => {
    const s = copy(base)
    damage(s)
    const m = migrate(s)
    expect(() => { for (let i = 0; i < 4; i++) processWeekAndAdvance(m) }).not.toThrow()
    expect(mine(m).players.length).toBeGreaterThan(20)
    expect(m.comps[league()].table.length).toBe(base.comps[league()].teamIds.length)
  })

  it('changes nothing in an undamaged save', () => {
    expect(migrate(copy(base))).toEqual(migrate(migrate(copy(base))))
    const m = migrate(copy(base))
    expect(m.clubs[m.userClubId].players).toEqual(base.clubs[base.userClubId].players)
    expect(m.comps[league()].table).toEqual(base.comps[league()].table)
    expect(m.identity).toEqual(base.identity)
  })
})
