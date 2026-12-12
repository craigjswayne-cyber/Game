import type { CSSProperties, HTMLAttributes, ReactNode } from 'react'
import { CountUp } from '../CountUp'
import { Help } from './Help'
import '../styles/kit.css'

export type FigureTone = 'gold' | 'danger' | 'action'

export interface FigureProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** a number counts up (under a second, off with motion off); anything else is drawn as given */
  value: number | ReactNode
  /** the small label under it: three words at most */
  label: ReactNode
  /** how to print a number (money, one decimal) */
  format?: (v: number) => string
  /** a small unit after the figure ("/wk", "%") */
  unit?: ReactNode
  /** which way it is heading */
  trend?: 'up' | 'down' | 'flat'
  /** gold for value, danger for loss or risk, action for good; plain otherwise */
  tone?: FigureTone
  /** 'lg' is the one lead figure of a header; 'sm' is a figure in a grid */
  size?: 'sm' | 'md' | 'lg'
  /** the direction doc's name for size="lg" */
  big?: boolean
  /** a number that does not count (a year, a shirt number) */
  still?: boolean
  /** count from this on the first showing (default 0) */
  from?: number
  /** remember the figure under this name and count on from it next visit (CountUp) */
  memo?: string
  /** an estimate: a small "?" mark after the figure (not a help button) */
  unsure?: boolean
  /** a help entry (`help.<id>`): draws the "?" beside the label */
  help?: string
}

/** A big number in the display face with a small label under it. */
export function Figure({ value, label, format, unit, trend, tone, size = 'md', big, still, from = 0, memo, unsure, help, className, ...rest }: FigureProps) {
  const sz = big ? 'lg' : size
  const exact = typeof value === 'number' && !Number.isInteger(value)
  return (
    <div className={`k-fig${sz !== 'md' ? ' ' + sz : ''}${className ? ' ' + className : ''}`} {...rest}>
      <b className={`k-n${tone ? ' ' + tone : ''}`}>
        {typeof value === 'number'
          ? still ? (format ? format(value) : String(value))
            : <CountUp value={value} format={format} exact={exact} from={from} memo={memo} align="start" />
          : value}
        {unsure && <span className="k-unsure">?</span>}
        {unit != null && <small>{unit}</small>}
        {trend && <i className={`k-arrow ${trend}`} aria-hidden>{trend === 'up' ? '▲' : trend === 'down' ? '▼' : '■'}</i>}
      </b>
      {help ? <span className="k-fig-lr"><span className="k-fig-l">{label}</span><Help id={help} /></span> : <span className="k-fig-l">{label}</span>}
    </div>
  )
}

export interface FigureRowProps extends HTMLAttributes<HTMLDivElement> {
  /** 'row' parts the figures with hairlines; 'grid' sets them in columns */
  layout?: 'row' | 'grid'
  /** columns of the grid (default 4) */
  cols?: number
}

/** Figures abreast: a row of two to four, or a grid for a page of them. */
export function FigureRow({ layout = 'row', cols, className, style, children, ...rest }: FigureRowProps) {
  const st = cols ? { ...style, '--k-cols': cols } as CSSProperties : style
  return <div className={`k-figs${layout === 'grid' ? ' grid' : ''}${className ? ' ' + className : ''}`} style={st} {...rest}>{children}</div>
}

/** A grid of small figures from a list (the direction doc's StatGrid). */
export function StatGrid({ items, cols, className }: { items: { n: number | ReactNode; l: ReactNode; tone?: FigureTone }[]; cols?: number; className?: string }) {
  return (
    <FigureRow layout="grid" cols={cols} className={className}>
      {items.map((x, i) => <Figure key={i} size="sm" value={x.n} label={x.l} tone={x.tone} still />)}
    </FigureRow>
  )
}
