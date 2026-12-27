// The play clock (2.0.3): time counts only while the game is on screen and in
// use, a running match needs no touch, and a sleeping phone adds nothing.
import { describe, expect, it } from 'vitest'
import { createPlayClock, type PlayNow } from '../src/ui/playclock'

function rig() {
  const state: PlayNow = { screen: 'squad', playing: false }
  const banked: Record<string, number> = {}
  const clock = createPlayClock(() => ({ ...state }), (from, to, s) => { banked[s] = (banked[s] ?? 0) + (to - from) / 1000 })
  let now = 1_000_000
  const run = (secs: number) => { for (let i = 0; i < secs; i += 5) { now += 5_000; clock.beat(now) } }
  clock.start(now)
  return { clock, state, banked, run, at: () => now, skip: (s: number) => { now += s * 1000 } }
}

describe('play clock', () => {
  it('stops two minutes after the last touch', () => {
    const r = rig(); r.run(600)
    expect(r.banked.squad).toBe(120)
  })
  it('counts a whole match watched hands-off', () => {
    const r = rig(); r.state.screen = 'matchday'; r.state.playing = true; r.clock.beat(r.at()); r.run(480)
    expect(r.banked.matchday).toBe(480)
  })
  it('counts nothing in the background', () => {
    const r = rig(); r.run(30); r.clock.stop(r.at()); r.skip(900); r.run(60); r.clock.start(r.at()); r.run(30)
    expect(r.banked.squad).toBe(60)
  })
  it('a phone that slept without saying so adds nothing', () => {
    const r = rig(); r.state.playing = true; r.clock.beat(r.at()); r.run(20); r.skip(1200); r.clock.beat(r.at()); r.run(20)
    expect(r.banked.squad).toBe(40)
  })
  it('a touch after an idle spell starts it again, without back pay', () => {
    const r = rig(); r.run(300); r.clock.touch(r.at()); r.run(50)
    expect(r.banked.squad).toBe(170)
  })
  it('time goes to the screen it was spent on', () => {
    const r = rig(); r.run(40); r.state.screen = 'tactics'; r.clock.touch(r.at()); r.run(20)
    expect(r.banked).toEqual({ squad: 40, tactics: 20 })
  })
})
