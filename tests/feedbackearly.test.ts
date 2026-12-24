// 2.0.1 (I-1): the feedback card is offered after the third match as well as
// after the first season, each once.
import { describe, expect, it } from 'vitest'
import { feedbackDue, freshUsage, withOffered } from '../src/game/usage'

const at = (matches: number, finished = 0) => ({ ...freshUsage(), matches, finished })

describe('when the feedback card is offered', () => {
  it('not before the third match', () => {
    expect(feedbackDue(at(2))).toBe(false)
    expect(feedbackDue(at(3))).toBe(true)
  })
  it('once early, then again after season one', () => {
    const shown = withOffered(at(3))
    expect(feedbackDue(shown)).toBe(false)
    expect(feedbackDue({ ...shown, matches: 30 })).toBe(false)
    const season = { ...shown, matches: 30, finished: 1 }
    expect(feedbackDue(season)).toBe(true)
    // the mark moves with that offer, so no Pro card shares its match flow
    const again = withOffered(season)
    expect(again.offeredAt).toBe(30)
    expect(feedbackDue(again)).toBe(false)
  })
  it('opening it by hand later leaves the mark where it was', () => {
    const shown = withOffered(at(3))
    expect(withOffered({ ...shown, matches: 9 }).offeredAt).toBe(3)
  })
  it('a player who opened it from the menu is not asked again early', () => {
    expect(feedbackDue({ ...withOffered(at(1)), matches: 5 })).toBe(false)
  })
})
