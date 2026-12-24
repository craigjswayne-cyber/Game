// A-1/A-2 (2.0.1): sponsorship deals stay with the club, and a save that
// already carried them over is put right on load without touching a sound one.
import { describe, expect, it } from 'vitest'
import { newGame } from '../src/game/newgame'
import { processWeekAndAdvance } from '../src/game/season'
import { answerJobOffer, resignJob } from '../src/game/jobs'
import { marketRate, offersFor, signOffer, SLOTS } from '../src/game/commercial'
import { readImport } from '../src/game/save'
import type { GameState } from '../src/game/model'

const copy = (g: GameState) => JSON.parse(JSON.stringify(g)) as GameState
const load = (g: GameState) => readImport(JSON.stringify(g))!

function moveTo(g: GameState, clubId: string) {
  resignJob(g)
  g.vacancies = g.vacancies.filter(v => v.clubId !== clubId).concat({ clubId, week: g.week })
  g.jobOffer = { clubId } as GameState['jobOffer']
  answerJobOffer(g, true)
  expect(g.userClubId).toBe(clubId)
}

/** A bath career a season in, with a naming deal signed by the manager. */
function atBath() {
  const g = newGame('bath', 'S', 2)
  g.boardGrace = 1e9
  for (let w = 0; w < 60; w++) processWeekAndAdvance(g)
  g.deals!.naming!.auto = true
  signOffer(g, offersFor(g, 'naming')[0])
  return g
}

describe('sponsors and a job move', () => {
  const bath = atBath()

  it('gives the new club its own deals', () => {
    const g = copy(bath)
    const before = g.deals!
    moveTo(g, 'ealing')
    const rep = g.clubs.ealing.rep
    for (const { id } of SLOTS) {
      expect(g.deals![id]!.repAt).toBe(rep)
      expect(g.deals![id]!.weekly).toBe(marketRate(rep, id))
    }
    expect(g.deals!.naming!.sponsor).not.toBe(before.naming!.sponsor)
    expect(load(g).clubs.ealing.stadium).toBe(g.clubs.ealing.stadium)
  })

  it('repairs a save that carried the old deals over', () => {
    const g = copy(bath)
    const carried = copy(g).deals!
    const ground = g.clubs.ealing.stadium
    moveTo(g, 'ealing')
    g.deals = carried // what 2.0.0 left behind
    const r = load(g)
    const rep = r.clubs.ealing.rep
    for (const { id } of SLOTS) expect(r.deals![id]!.weekly).toBe(marketRate(rep, id))
    expect(r.clubs.ealing.stadium).toBe(ground)
    // and a second load changes nothing more
    expect(load(r).deals).toEqual(r.deals)
  })

  it('takes the old sponsor back off a ground already painted with it', () => {
    const g = copy(bath)
    const carried = copy(g).deals!
    const ground = g.clubs.ealing.stadium
    moveTo(g, 'ealing')
    g.deals = carried
    g.clubs.ealing.stadiumBase = ground
    g.clubs.ealing.stadium = `${carried.naming!.sponsor} Stadium at ${ground}`
    expect(load(g).clubs.ealing.stadium).toBe(ground)
  })

  it('leaves deals signed at the new club alone, the season he arrives and after', () => {
    const g = copy(bath)
    moveTo(g, 'ealing')
    g.deals!.shirt!.auto = true
    signOffer(g, offersFor(g, 'shirt')[1])
    expect(load(g).deals).toEqual(g.deals)
    for (let w = 0; w < 60; w++) processWeekAndAdvance(g)
    expect(load(g).deals).toEqual(g.deals)
  })

  it('leaves a career that never moved alone', () => {
    expect(load(bath).deals).toEqual(bath.deals)
    const g = copy(bath)
    resignJob(g)
    expect(load(g).deals).toEqual(g.deals)
  })
})
