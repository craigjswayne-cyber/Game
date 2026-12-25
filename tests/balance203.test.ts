// QA 2.0.3: D-01 (the academy yes and the salary cap) and D-02 (no sacking
// without a final warning).
import { afterEach, describe, expect, it } from 'vitest'
import { newGame } from '../src/game/newgame'
import { processWeekAndAdvance } from '../src/game/season'
import { ACAD_CALL_WEEK, academyCalls, acadCapView } from '../src/game/acadcall'
import { answerPress } from '../src/game/media'
import { capBill, capPosition } from '../src/game/cap'
import { R2, setRelease2 } from '../src/game/release2'
import { DOWN_CONF, reviewAfter } from '../src/game/boardreview'
import { WARN_CLEAR_CONF } from '../src/game/finalwarn'
import type { GameState } from '../src/game/model'
import { sortTable } from '../src/game/schedule'

describe('D-01: what a yes does to the salary cap', () => {
  function asked() {
    const g = newGame('bath', 'Cap', 11)
    g.week = ACAD_CALL_WEEK
    const club = g.clubs[g.userClubId]
    const lad = club.players.map(id => g.players[id]).find(p => p.acad)!
    lad.age = 20
    academyCalls(g)
    return { g, club, item: g.press.find(q => q.playerId === lad.id)! }
  }

  it('shows the bill before and after, and it is what the yes then does', () => {
    const { g, club, item } = asked()
    const v = acadCapView(g, item)!
    expect(v.bill).toBe(capBill(g, club))
    answerPress(g, item.id, item.options.findIndex(o => o.acad === 'promote'))
    expect(capPosition(g, club.id).bill).toBe(v.after)
  })

  it('flags going over, and an embargo for a second breach, without refusing', () => {
    const { g, club, item } = asked()
    g.caps![club.leagueId] = capBill(g, club) + 1
    expect(acadCapView(g, item)!.over).toBeGreaterThan(0)
    expect(acadCapView(g, item)!.embargo).toBe(false)
    club.capBreaches = 1
    expect(acadCapView(g, item)!.embargo).toBe(true)
    expect(item.options.length).toBe(3)
  })

  it('says nothing for a first-year, who stays off the cap', () => {
    const g = newGame('bath', 'Cap', 11)
    g.week = ACAD_CALL_WEEK
    const lad = g.clubs[g.userClubId].players.map(id => g.players[id]).find(p => p.acad && p.age < 20)!
    lad.acadJoined = g.season
    academyCalls(g)
    expect(acadCapView(g, g.press.find(q => q.playerId === lad.id)!)).toBeNull()
  })
})

describe('D-02: no sacking without a final warning', () => {
  const was = R2.finalWarn203
  afterEach(() => { setRelease2({ finalWarn203: was }) })

  /** A board on the floor from the first week the sack is possible. */
  function collapse(weeks = 12) {
    const g = newGame('bath', 'Sack', 4)
    g.tenureStart = -1
    while (g.week < 9) processWeekAndAdvance(g)
    let warned: number | null = null
    for (let i = 0; i < weeks && !g.unemployed; i++) {
      g.clubs.bath.boardConfidence = 0
      g.press = []
      const week = g.week
      processWeekAndAdvance(g)
      if (warned == null && g.news.some(n => n.k?.startsWith('news.finalWarning'))) warned = week
      if (g.unemployed) return { warned, sacked: week }
    }
    return { warned, sacked: null }
  }

  it('warns the first week, and sacks no sooner than three weeks after', () => {
    const r = collapse()
    expect(r.warned).toBe(9)
    expect(r.sacked).not.toBeNull()
    expect(r.sacked! - r.warned!).toBeGreaterThanOrEqual(3)
  })

  it('a board that recovers warns afresh next time', () => {
    expect(WARN_CLEAR_CONF).toBe(DOWN_CONF)
    const g = newGame('bath', 'Sack', 4)
    g.clubs.bath.boardConfidence = 0
    processWeekAndAdvance(g)
    expect(g.finalWarn).toBeDefined()
    g.clubs.bath.boardConfidence = 70
    processWeekAndAdvance(g)
    expect(g.finalWarn).toBeUndefined()
  })

  /** Bath relegation is off (ringfenced), so the review is read in the
   *  Championship: the club has just come down a tier. */
  const review = (g: GameState) => reviewAfter(g, { clubId: g.userClubId, leagueId: 'prem' })
  function relegated() {
    const g = newGame('bath', 'Review', 4)
    g.season = 1
    g.tenureStart = 0
    g.week = 48
    g.clubs.bath.leagueId = 'champ'
    g.clubs.bath.boardConfidence = 15
    return g
  }

  it('the summer review needs the warning too', () => {
    const g = relegated()
    expect(review(g)).toBe(false)
    g.finalWarn = { club: 'bath', season: 1, week: 40 }
    expect(review(g)).toBe(true)
  })

  it('warns a club in the drop places while the board is very unhappy', () => {
    const g = newGame('bath', 'Drop', 4)
    g.clubs.bath.leagueId = 'champ'
    const comp = g.comps.champ
    comp.table[0].teamId = 'bath'
    for (const r of comp.table) { r.p = 6; r.pts = r.teamId === 'bath' ? 0 : 20 }
    expect(sortTable(comp.table).at(-1)!.teamId).toBe('bath')
    g.clubs.bath.boardConfidence = 18
    processWeekAndAdvance(g)
    expect(g.finalWarn?.club).toBe('bath')
  })
})
