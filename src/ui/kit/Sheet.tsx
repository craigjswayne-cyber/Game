import type { HTMLAttributes, ReactNode } from 'react'
import { Help } from './Help'
import '../styles/kit.css'

/**
 * THE ONE GLASS SHEET (2.0 menus; lifted from the Player page, stage 9).
 * A screen is one sheet of glass. Inside it nothing is a box: sections are
 * parted by space and a hairline, and any `.card` a shared part brings with
 * it is laid flat (kit.css).
 */
export function Sheet({ className, children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={`card k-sheet${className ? ' ' + className : ''}`} {...rest}>{children}</div>
}

export interface SectionProps extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  /** the heading, in sentence case; the capitals are CSS */
  title?: ReactNode
  /** a help entry (`help.<id>`): draws the "?" beside the heading */
  help?: string
  /** a short reading at the right of the heading (an average, a count) */
  right?: ReactNode
  /** a "more" link at the right of the heading */
  more?: { label: string; onClick: () => void }
  /** one quiet line under the heading: a fact, never an instruction */
  sub?: ReactNode
}

/** A section of the sheet: an optional heading with "?" and "more", then whatever it holds. */
export function Section({ title, help, right, more, sub, className, children, ...rest }: SectionProps) {
  const head = title != null || right != null || more != null
  return (
    <section className={`k-sec${className ? ' ' + className : ''}`} {...rest}>
      {head && (
        <div className="k-h">
          {help ? <span className="k-ht"><span>{title}</span><Help id={help} /></span> : <span>{title}</span>}
          {right != null && <span className="k-hx">{right}</span>}
          {more && <button type="button" className="k-hx k-more" onClick={more.onClick}>{more.label} ›</button>}
        </div>
      )}
      {sub != null && <div className="k-sub">{sub}</div>}
      {children}
    </section>
  )
}

/** the direction doc's name for Section */
export const Sec = Section
