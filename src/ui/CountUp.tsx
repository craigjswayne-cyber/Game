import { useEffect, useRef, useState, type ReactNode } from 'react'
import { motionOn } from '../world/device'
import './styles/feel.css'

/**
 * COUNT-UPS AND THE SCORE LIFT (2.0, stage 8: interaction and feel).
 *
 * The art direction: "Money and ratings count up, never longer than a second.
 * Scores lift once." One hook and two small components for every place that
 * does it, so the timing and the switch-off live in one file.
 *
 *   useCountUp   the number to draw this frame, running from where it was to
 *                where it is now
 *   CountUp      a figure that counts, in tabular figures and in a box the
 *                size of the final figure, so nothing beside it shifts
 *   Lift         lifts its contents once each time `k` changes
 *
 * When does a figure count? When it changes while on screen; on its first
 * showing when the caller gives `from` (a full-time score from nil, a rating
 * from nothing); and when the caller gives `memo`, a name the hook remembers
 * the last figure under for the rest of the visit, so a league table opened
 * after a win counts the points on from what the manager saw last week.
 *
 * Off with the game's motion setting and the phone's reduced motion
 * (world/device.ts motionOn). Off, the figure is simply the figure; nothing
 * waits on a count to finish, so everything still works.
 */

const LONGEST = 1000
const DEFAULT_MS = 650
/** the last figure shown under each memo name, for this visit */
const seen = new Map<string, number>()

const easeOut = (x: number) => 1 - Math.pow(1 - x, 3)

export interface CountOpts {
  /** count from this on the first showing */
  from?: number
  /** remember the figure under this name, and count on from it next time */
  memo?: string
  /** how long, in ms; held to a second at most */
  ms?: number
}

export function useCountUp(value: number, { from, memo, ms = DEFAULT_MS }: CountOpts = {}): number {
  // where the first showing starts: what was seen last time, else `from`
  const [start] = useState<number | null>(() => {
    if (!Number.isFinite(value)) return null
    const before = memo != null ? seen.get(memo) : undefined
    if (before != null && before !== value) return before
    if (before == null && from != null && from !== value) return from
    return null
  })
  const [shown, setShown] = useState(() => (start != null && motionOn() ? start : value))
  const shownRef = useRef(shown)
  shownRef.current = shown

  useEffect(() => {
    if (memo != null && Number.isFinite(value)) seen.set(memo, value)
    const a = shownRef.current
    if (a === value || !Number.isFinite(value) || !Number.isFinite(a) || !motionOn()) {
      if (a !== value) setShown(value)
      return
    }
    const dur = Math.min(LONGEST, Math.max(0, ms))
    const t0 = performance.now()
    let raf = 0
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / dur)
      setShown(p >= 1 ? value : a + (value - a) * easeOut(p))
      if (p < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    // a change mid-count starts the next count from wherever this one got to
    return () => cancelAnimationFrame(raf)
  }, [value, memo, ms])

  // with motion off the figure is the figure from the first render: waiting
  // for the effect above drew one frame of the old figure as a count
  return motionOn() ? shown : value
}

export interface CountUpProps extends CountOpts {
  value: number
  /** how to print the figure (money, one decimal, a plain whole number) */
  format?: (v: number) => string
  /** whole numbers count in whole steps; set for a figure with decimals */
  exact?: boolean
  className?: string
  /** which way a running figure wider than the final one spills: 'end' for a
   *  right-aligned column, 'center' for a score, 'start' for running text */
  align?: 'start' | 'center' | 'end'
}

/**
 * A counting figure. While it runs, the final figure holds the box (and is
 * what a screen reader reads) and the running one is drawn over it, so the
 * row never changes width under the manager's eye.
 */
export function CountUp({ value, format = v => String(v), exact = false, className, align = 'end', ...opts }: CountUpProps) {
  const v = useCountUp(value, opts)
  const final = format(value)
  const cls = `cu${className ? ' ' + className : ''}`
  if (v === value) return <span className={cls}>{final}</span>
  const now = format(exact ? v : Math.round(v))
  return (
    <span className={`${cls} cu-run`} data-align={align}>
      <span className="cu-final">{final}</span>
      <span className="cu-live" aria-hidden="true">{now}</span>
    </span>
  )
}

/**
 * Lifts its contents once whenever `k` changes (not on the first showing):
 * a score that has just moved. The lift is CSS (styles/countup.css) under the
 * motion layer, so with motion off nothing moves.
 */
export function Lift({ k, children, className }: { k: string | number; children: ReactNode; className?: string }) {
  const [n, setN] = useState(0)
  const last = useRef(k)
  useEffect(() => {
    if (last.current === k) return
    last.current = k
    setN(x => x + 1)
  }, [k])
  return <span key={n} className={`lift${n > 0 ? ' lift-on' : ''}${className ? ' ' + className : ''}`}>{children}</span>
}

/** Lifts once on its first showing too: for a score that arrives, like the
 *  full-time card's, rather than one that changes in front of the manager. */
export function LiftIn({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={`lift lift-on lift-late${className ? ' ' + className : ''}`}>{children}</span>
}
