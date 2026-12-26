import { describe, expect, it } from 'vitest'
import { needsReadyCheck } from '../src/ui/screens/matchday/readyCheck'

// C1-03: no empty "Are you ready?" after a team talk
describe('needsReadyCheck', () => {
  it('does not stop for the no-speech note alone', () => expect(needsReadyCheck([{ quiet: true }])).toBe(false))
  it('does not stop with nothing to say', () => expect(needsReadyCheck([])).toBe(false))
  it('stops for any other warning', () => expect(needsReadyCheck([{ quiet: true }, {}])).toBe(true))
})
