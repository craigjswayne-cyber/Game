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
  /** a tap: the screen moves the setting on one step (and round to the first) */
  onStep: () => void
}

/** A setting that is a level: its name, three to five pips, one word. A tap steps it. */
export function StepMeter({ label, word, level, max = 5, mark, plain, onStep, className, ...rest }: StepMeterProps) {
  return (
    <button type="button" className={`ln-step ${plain ? 'calm' : heat(level, max)}${className ? ' ' + className : ''}`}
      aria-label={`${label}: ${word}. ${t('kit.level', { n: level, max })}`} onClick={onStep} {...rest}>
      <span className="ln-l">{label}</span>
      <span className="ln-pips" aria-hidden="true">
        {Array.from({ length: max }, (_, i) => <i key={i} className={`${i < level ? 'on' : ''}${mark === i + 1 ? ' mark' : ''}`} />)}
      </span>
      <span className="ln-v">{word}</span>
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

/** A half pitch as hairlines: touchlines, halfway, the dashed 10, the 22,
 *  the try line, the dead-ball line and the posts. No grass. Lay it under
 *  absolutely placed marks using pitchAt. */
export function HalfPitch({ className }: { className?: string }) {
  const across = (v: number) => { const a = pitchAt(0, v), b = pitchAt(1, v); return { x1: a.x, y1: a.y, x2: b.x, y2: b.y } }
  const ticks = [0.071, 0.214, 0.786, 0.929]
  const post = (u: number) => pitchAt(u, 0.94)
  return (
    <svg className={`ln-half${className ? ' ' + className : ''}`} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <rect x={4} y={0.94 * 100} width={92} height={5.5} className="ln-shade" />
      <g className="ln-chalk">
        <line {...across(0.004)} />
        <line x1={4} y1={0} x2={4} y2={99.5} /><line x1={96} y1={0} x2={96} y2={99.5} />
        <line {...across(0.64)} />
        <line {...across(0.94)} />
        <line {...across(0.995)} />
        <line {...across(0.165)} className="ln-dash" />
        {[0.64, 0.94].flatMap(v => ticks.map(u => { const a = pitchAt(u, v - 0.012), b = pitchAt(u, v + 0.012); return <line key={`${u}${v}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} /> }))}
      </g>
      <line x1={post(0.465).x} y1={post(0.465).y} x2={post(0.535).x} y2={post(0.535).y} className="ln-bar" />
    </svg>
  )
}
