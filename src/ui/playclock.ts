/**
 * ---- THE PLAY CLOCK (2.0.3) ----
 *
 * Play time used to be guessed from the gaps between actions, capped at five
 * minutes, so a long match watched hands-off was cut short and time in the
 * background could be counted. This measures it: the clock runs only while the
 * game is on screen, stops after two minutes with no touch unless a match is
 * playing, and writes every five seconds so little is lost if the app is closed.
 *
 * Counts only, on the device (game/usage.ts). Nothing here reads or writes the
 * career, so the simulation cannot move.
 */
import { IDLE_CAP, countPlay, setScreenSource } from '../game/usage'
import { useStore } from '../store'

export const BEAT = 5_000
/** A beat this late means the phone slept without saying so: not play. */
export const STALL = 60_000

export interface PlayNow { screen: string; playing: boolean }

export function createPlayClock(read: () => PlayNow, save: (from: number, to: number, screen: string) => void) {
  let running = false
  let last = 0
  let touched = 0
  let screen = 'other'
  let playing = false
  /** bank the time since the last beat onto the screen it was spent on */
  const beat = (now: number) => {
    if (!running) return
    const stalled = now - last > STALL
    if (playing && !stalled) touched = now
    const end = Math.min(now, touched + IDLE_CAP)
    const secs = stalled ? 0 : Math.floor((end - last) / 1000)
    if (secs > 0) save(last, last + secs * 1000, screen)
    // whole seconds are banked; the remainder carries to the next beat
    last = stalled || end < now ? now : last + Math.max(0, secs) * 1000
    ;({ screen, playing } = read())
  }
  return {
    start(now: number) {
      if (running) return
      running = true
      last = touched = now
      ;({ screen, playing } = read())
    },
    beat,
    // a scroll fires many times a second: once a second is enough
    touch(now: number) { if (now - touched < 1000) return; beat(now); touched = now },
    stop(now: number) { beat(now); running = false },
  }
}

const read = (): PlayNow => {
  const s = useStore.getState()
  const lm = s.liveMatch
  return { screen: s.nav[s.nav.length - 1]?.screen ?? 'menu', playing: !!lm && lm.playing && !lm.done }
}

export function installPlayClock(): void {
  if (typeof document === 'undefined') return
  setScreenSource(() => read().screen)
  const clock = createPlayClock(read, countPlay)
  const now = () => Date.now()
  const shown = () => { if (document.visibilityState !== 'hidden') clock.start(now()) }
  const hidden = () => clock.stop(now())
  shown()
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') hidden(); else shown() })
  for (const e of ['pagehide', 'freeze']) window.addEventListener(e, hidden)
  document.addEventListener('pause', hidden)
  for (const e of ['pageshow', 'resume']) window.addEventListener(e, shown)
  for (const e of ['pointerdown', 'keydown', 'touchmove', 'wheel', 'scroll']) {
    window.addEventListener(e, () => clock.touch(now()), { capture: true, passive: true })
  }
  // a change of screen or of the match running banks the time before it
  useStore.subscribe(() => {
    const n = read()
    if (n.screen !== was.screen || n.playing !== was.playing) { was = n; clock.beat(now()) }
  })
  let was = read()
  window.setInterval(() => clock.beat(now()), BEAT)
}
