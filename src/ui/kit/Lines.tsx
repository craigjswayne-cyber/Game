import type { ButtonHTMLAttributes, CSSProperties, HTMLAttributes, ReactNode } from 'react'
import { t } from '../../game/i18n'
import '../styles/lines.css'

/**
 * THE DECLUTTERED PARTS (2.0, the Tactics trial; Craig, 8 Dec 2026: "the
 * clean vibe to this, it looks decluttered"). The rules are in
 * /home/claude/shared/DECLUTTER-PATTERN.md; the look is styles/lines.css.
 *
 * A screen opts in by putting the class `ln` on its Sheet. Inside it every
 * drawing (`svg.dg`) is a thin line drawing in the page's own inks, type
 * keeps to six sizes (--t-h1 to --t-b3), and the parts below are the
 * controls: a level is a StepMeter, a choice from a set is a row of Choices
 * with one Line under it for the chosen one. A yes or no is the Toggle the
 * game already has (components.tsx).
 */

/** how hot a level is: calm, warm at the step before the top, hot at the top */
const heat = (level: number, max: number) => (level >= max ? 'hot' : level === max - 1 && max > 3 ? 'warm' : 'calm')

export interface StepMeterProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick'> {
  /** the setting's name, above the pips */
  label: string
  /** ONE word (two at most) for the value, under the pips */
  word: string
  /** the level, 1 to max */
  level: number
  max?: number
  /** a level to mark in gold (an adviser's pick) */
  mark?: number
  /** `plain` keeps every level green: a choice with no intensity */
  plain?: boolean
  /** the meaning colour of the pips (the approved look, 8 Dec 22:17):
   *  action, info, gold or danger; left out, they warm as the level climbs */
  tone?: 'action' | 'info' | 'gold' | 'danger'
  /** a small line icon above the name (22px, aria-hidden) */
  icon?: ReactNode
  /** a tap: the screen moves the setting on one step (and round to the first) */
  onStep: () => void
}

/** A setting that is a level: an icon, its name, one word, three to five pips. A tap steps it. */
export function StepMeter({ label, word, level, max = 5, mark, plain, tone, icon, onStep, className, ...rest }: StepMeterProps) {
  return (
    <button type="button" className={`ln-step ${tone ? 't-' + tone : plain ? 'calm' : heat(level, max)}${className ? ' ' + className : ''}`}
      aria-label={`${label}: ${word}. ${t('kit.level', { n: level, max })}`} onClick={onStep} {...rest}>
      {icon && <span className="ln-ico" aria-hidden="true">{icon}</span>}
      <span className="ln-l">{label}</span>
      <span className="ln-v">{word}</span>
      <span className="ln-pips" aria-hidden="true">
        {Array.from({ length: max }, (_, i) => <i key={i} className={`${i < level ? 'on' : ''}${mark === i + 1 ? ' mark' : ''}`} />)}
      </span>
    </button>
  )
}

/** StepMeters abreast: three by default. */
export function StepGrid({ cols = 3, className, style, children, ...rest }: HTMLAttributes<HTMLDivElement> & { cols?: number }) {
  return <div className={`ln-steps${className ? ' ' + className : ''}`} style={{ '--n': cols, ...style } as CSSProperties} {...rest}>{children}</div>
}

/** One row of choices: the screen's own buttons, each with the class
 *  `ln-choice` (and `sel` when chosen), a small drawing and a short label. */
export function Choices({ cols = 4, className, style, children, ...rest }: HTMLAttributes<HTMLDivElement> & { cols?: number }) {
  return <div className={`ln-choices${className ? ' ' + className : ''}`} style={{ '--n': cols, ...style } as CSSProperties} {...rest}>{children}</div>
}

/** The one line under a row of choices: what the chosen one does. */
export function Line({ className, children, ...rest }: HTMLAttributes<HTMLDivElement> & { children?: ReactNode }) {
  return <div className={`ln-line${className ? ' ' + className : ''}`} {...rest}>{children}</div>
}

/** Where a spot on the half pitch is drawn: flat, top-down, halfway at the
 *  top and our own posts at the foot. u is across (0 to 1), v is down. In
 *  percent of the drawing, for the lines and the men alike. */
export const pitchAt = (u: number, v: number) => ({ x: 4 + u * 92, y: v * 100 })

/** THE HALF PITCH'S MARKINGS, to scale (fix9, Craig 8 Dec: "fix the
 *  lines"). Down the drawing, in the v that pitchAt takes: halfway at the
 *  top, the try line at TRY_V, and the fifty metres between them laid out
 *  in proportion, so the 10 is a fifth of the way down, the 22 sits 22
 *  metres short of the try line and the dashed 5 just in front of it. The
 *  in-goal is a narrow band under the try line (its depth is not to scale:
 *  nobody stands in it). Across, the touch to touch is seventy metres, so
 *  the 5 and 15 metre dashes sit at 5/70 and 15/70 in from each touchline. */
const TRY_V = 0.955
const M = TRY_V / 50
export const PITCH_LINES = {
  halfway: 0.002,
  ten: 10 * M,
  twentyTwo: (50 - 22) * M,
  five: (50 - 5) * M,
  tryLine: TRY_V,
  deadBall: 0.995,
} as const
/** where the fifteen stand on the roles board: in the bands between the
 *  lines, so no line runs under a disc or a name (shirt order, 1 to 15) */
export const ROLE_SPOTS: [number, number][] = [
  [0.25, 0.045], [0.5, 0.045], [0.75, 0.045], // 1 2 3, between halfway and the 10
  [0.385, 0.23], [0.615, 0.23], // 4 5
  [0.15, 0.3], [0.85, 0.3], [0.5, 0.365], // 6 7 8, all short of the 22
  [0.4, 0.57], [0.64, 0.6], // 9 10, behind the 22
  [0.12, 0.645], [0.3, 0.7], [0.7, 0.7], [0.88, 0.645], // 11 12 13 14, names inside the touchlines
  [0.5, 0.78], // 15, short of the dashed 5
]

/** A half pitch as hairlines, to scale: touchlines, halfway with its centre
 *  mark, the dashed 10, the 22, the dashed 5, the try line with the posts
 *  and the dead-ball line, and the 5 and 15 metre dashes across halfway,
 *  the 10, the 22 and the 5. One weight for every line; the crossbar is the
 *  one heavier mark. No grass. Lay it under absolutely placed marks using
 *  pitchAt and ROLE_SPOTS. */
export function HalfPitch({ className }: { className?: string }) {
  const L = PITCH_LINES
  const across = (v: number) => { const a = pitchAt(0, v), b = pitchAt(1, v); return { x1: a.x, y1: a.y, x2: b.x, y2: b.y } }
  const tick = (u: number, v: number, h = 0.012) => { const a = pitchAt(u, Math.max(0, v - h)), b = pitchAt(u, v + h); return { x1: a.x, y1: a.y, x2: b.x, y2: b.y } }
  const dashes = [5 / 70, 15 / 70, 55 / 70, 65 / 70]
  const post = (u: number) => pitchAt(u, L.tryLine)
  return (
    <svg className={`ln-half${className ? ' ' + className : ''}`} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <rect x={4} y={L.tryLine * 100} width={92} height={(L.deadBall - L.tryLine) * 100} className="ln-shade" />
      <g className="ln-chalk">
        <line {...across(L.halfway)} />
        <line x1={4} y1={L.halfway * 100} x2={4} y2={L.deadBall * 100} />
        <line x1={96} y1={L.halfway * 100} x2={96} y2={L.deadBall * 100} />
        <line {...across(L.ten)} className="ln-dash" />
        <line {...across(L.twentyTwo)} />
        <line {...across(L.five)} className="ln-dash" />
        <line {...across(L.tryLine)} />
        <line {...across(L.deadBall)} />
        <line {...tick(0.5, L.halfway, 0.016)} />
        {[L.halfway, L.ten, L.twentyTwo, L.five].flatMap(v => dashes.map(u => <line key={`${u}-${v}`} {...tick(u, v)} />))}
      </g>
      <line x1={post(0.46).x} y1={post(0.46).y} x2={post(0.54).x} y2={post(0.54).y} className="ln-bar" />
    </svg>
  )
}

/** A small reading of a level: a word over five dots (a preview, not a control). */
export function DotMeter({ label, level, max = 5, tone = 'action' }: { label: string; level: number; max?: number; tone?: 'action' | 'info' | 'gold' | 'danger' }) {
  return (
    <span className={`ln-dots t-${tone}`} role="img" aria-label={`${label}: ${t('kit.level', { n: level, max })}`}>
      <span className="ln-l">{label}</span>
      <span className="ln-dot-row" aria-hidden="true">{Array.from({ length: max }, (_, i) => <i key={i} className={i < level ? 'on' : ''} />)}</span>
    </span>
  )
}

/** One row of a radio list: a ring, the name, a one-line tag under it. The
 *  chosen row's ring is filled and its name bright; the others are quiet. */
export function RadioRow({ on, name, tag, className, ...rest }: Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'name'> & { on: boolean; name: ReactNode; tag?: ReactNode }) {
  return (
    <button type="button" role="radio" aria-checked={on} className={`ln-radio${on ? ' on' : ''}${className ? ' ' + className : ''}`} {...rest}>
      <span className="ln-ring" aria-hidden="true"><i /></span>
      <span className="ln-radio-t"><span className="ln-radio-n">{name}</span>{tag != null && <span className="ln-radio-g">{tag}</span>}</span>
    </button>
  )
}
