import type { CSSProperties, ReactNode } from 'react'
import { t } from '../../game/i18n'
import { Help } from './Help'
import '../styles/kit.css'

/** the colour roles a mark may take; left out, it is the plain secondary ink */
export type Tone = 'action' | 'gold' | 'danger' | 'info'

const clamp01 = (x: number) => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))

export interface ReadingProps {
  /** the figure, or one word ("Good", "Long shot") */
  value: ReactNode
  /** the small label under it, sentence case */
  label: ReactNode
  /** the colour role of the value (and of the bar) */
  tone?: Tone
  /** the value is a word, not a figure: set in the text face */
  word?: boolean
  /** 0 to 100: one thin bar under the value. Only where the scale itself
   *  matters (fitness); everywhere else a reading is the figure alone */
  bar?: number
  /** a help entry (`help.<id>`): draws the "?" beside the label */
  help?: string
  title?: string
  className?: string
}

/** A READING AS PLAIN TYPE (12 Dec, fix 2): the figure or a status word in
 *  its colour, a quiet label under it, and at most one thin bar under that. It replaced
 *  the progress ring, which drew a circle round a number that said it all. */
export function Reading({ value, label, tone, word, bar, help, title, className }: ReadingProps) {
  return (
    <div className={`k-read${className ? ' ' + className : ''}`} title={title}>
      <b className={`k-n k-read-v${word ? ' w' : ''}${tone ? ' ' + tone : ''}`}>{value}</b>
      {help ? <span className="k-fig-lr"><span className="k-read-l">{label}</span><Help id={help} /></span> : <span className="k-read-l">{label}</span>}
      {bar != null && <span className="k-track k-read-bar" aria-hidden><i className={tone ?? ''} style={{ width: `${clamp01(bar / 100) * 100}%` }} /></span>}
    </div>
  )
}

/** Readings abreast (three by default), a hairline between them. */
export function ReadingRow({ cols, className, children }: { cols?: number; className?: string; children: ReactNode }) {
  return <div className={`k-reads${className ? ' ' + className : ''}`} style={cols ? { '--k-cols': cols } as CSSProperties : undefined}>{children}</div>
}

/** @deprecated fix 2 (12 Dec): use Reading; removed once no screen draws a ring */
export interface RingProps {
  /** the share filled, 0 to 1 */
  pct: number
  /** what is written in the middle: the figure, or one word */
  centre: ReactNode
  /** the small label under the ring */
  label: string
  tone?: Tone
  /** the middle is a word, not a figure: set smaller so it fits */
  word?: boolean
  /** on-screen size in CSS pixels (default 72) */
  size?: number
  title?: string
  /** a help entry (`help.<id>`): draws the "?" beside the label */
  help?: string
}

/** A ring filled to a share of the whole, the reading in the middle, a small label under it. */
export function Ring({ pct, centre, label, tone, word, size, title, help }: RingProps) {
  const r = 23
  const c = 2 * Math.PI * r
  const f = clamp01(pct)
  const say = typeof centre === 'string' || typeof centre === 'number' ? `${label}: ${centre}` : label
  return (
    <div className="k-ring-w" title={title}>
      <span className="k-ring" role="img" aria-label={say} style={size ? { '--k-ring': `${size}px` } as CSSProperties : undefined}>
        <svg viewBox="0 0 54 54" aria-hidden>
          <circle className="k-ring-t" cx="27" cy="27" r={r} />
          <circle className={`k-ring-f${tone ? ' ' + tone : ''}`} cx="27" cy="27" r={r}
            strokeDasharray={c} strokeDashoffset={c * (1 - f)} transform="rotate(-90 27 27)" />
        </svg>
        <b className={`k-n${word ? ' w' : ''}`}>{centre}</b>
      </span>
      {help ? <span className="k-fig-lr"><span className="k-ring-l">{label}</span><Help id={help} /></span> : <span className="k-ring-l">{label}</span>}
    </div>
  )
}

/** Rings abreast (three by default). */
export function RingRow({ cols, className, children }: { cols?: number; className?: string; children: ReactNode }) {
  return <div className={`k-rings${className ? ' ' + className : ''}`} style={cols ? { '--k-cols': cols } as CSSProperties : undefined}>{children}</div>
}

export interface BarProps {
  /** how full, 0 to 100 (or 0 to `max`) */
  value: number
  max?: number
  /** a range: the bar is solid to `value` and dashed on to `to` (an estimate) */
  to?: number
  /** a tick on the track at this value: a limit, a target, last season */
  tick?: number
  /** the label at the left; left out, the bar is the track alone */
  label?: ReactNode
  /** the figure at the right; by default the value, or "lo-hi" for a range */
  figure?: ReactNode
  tone?: Tone
  title?: string
  className?: string
}

/** A label, a track and a figure on one line. */
export function Bar({ value, max = 100, to, tick, label, figure, tone, title, className }: BarProps) {
  const pc = (v: number) => clamp01(v / (max || 1)) * 100
  const lo = pc(value), hi = to != null ? pc(to) : lo
  const range = hi > lo
  const shown = figure !== undefined ? figure : range ? `${Math.round(value)}-${Math.round(to!)}` : Math.round(value)
  const track = (
    <span className={`k-track${tick != null ? ' ticked' : ''}`}>
      <i className={range ? 'rng' : tone ?? ''} style={{ width: `${lo}%` }} />
      {range && <i className="rng-x" style={{ left: `${lo}%`, width: `${hi - lo}%` }} />}
      {tick != null && <u className="k-tick" style={{ left: `${pc(tick)}%` }} />}
    </span>
  )
  if (label == null) return <div className={`k-bar bare${className ? ' ' + className : ''}`} title={title}>{track}</div>
  return (
    <div className={`k-bar${className ? ' ' + className : ''}`} title={title}>
      <span className="k-bar-l">{label}</span>
      {track}
      <b className="k-n k-bar-n">{shown}</b>
    </div>
  )
}

export interface StripItem {
  /** the height of the bar, 0 to 1 */
  v: number
  /** the small figure under it */
  label?: ReactNode
  tone?: 'hi' | 'lo'
  title?: string
}

/** A strip of bars with a figure under each; empty places keep the strip's width. */
export function Strip({ items, slots = 10, label }: { items: StripItem[]; slots?: number; label: string }) {
  return (
    <div className="k-strip" role="img" aria-label={label}>
      {items.map((x, i) => (
        <span key={i} className={`k-strip-b${x.tone ? ' ' + x.tone : ''}`} title={x.title}>
          <i style={{ height: `${Math.max(8, clamp01(x.v) * 100)}%` }} />
          <small className="k-n">{x.label ?? ' '}</small>
        </span>
      ))}
      {Array.from({ length: Math.max(0, slots - items.length) }, (_, i) => <span key={`e${i}`} className="k-strip-b empty" aria-hidden><i /><small>&nbsp;</small></span>)}
    </div>
  )
}

/** The last ten match ratings (1 to 10), oldest first: green from `hi`, red under `lo`. */
export function RatingStrip({ ratings, label, places = 10, hi = 7.5, lo = 6 }: { ratings: number[]; label: string; places?: number; hi?: number; lo?: number }) {
  const items = ratings.slice(-places).map(r => ({
    v: (r - 3) / 7, label: r.toFixed(1), title: r.toFixed(1), tone: r >= hi ? 'hi' as const : r < lo ? 'lo' as const : undefined,
  }))
  return <Strip items={items} slots={places} label={`${label}: ${items.map(x => x.label).join(', ')}`} />
}

/** Pips: a level out of a few. `next` outlines the level being built. */
export function Pips({ n, of = 5, next, tone, label }: { n: number; of?: number; next?: boolean; tone?: Exclude<Tone, 'action'>; label?: string }) {
  const say = t('kit.level', { n, max: of })
  return (
    <span className={`k-pips${tone ? ' ' + tone : ''}`} role="img" aria-label={label ? `${label}: ${say}` : say}>
      {Array.from({ length: of }, (_, i) => <i key={i} className={i < n ? 'on' : next && i === n ? 'next' : ''} />)}
    </span>
  )
}

/** A meter: a label, the level as a figure, and the pips under them. */
export function Meter({ level, max = 5, label, next, tone, help }: { level: number; max?: number; label: string; next?: boolean; tone?: Exclude<Tone, 'action'>; help?: string }) {
  return (
    <div className="k-meter">
      <div className="k-meter-top">
        {help ? <span className="k-fig-lr"><span className="k-meter-l">{label}</span><Help id={help} /></span> : <span className="k-meter-l">{label}</span>}
        <b className="k-n k-meter-n" aria-hidden>{level}<small>/{max}</small></b>
      </div>
      <Pips n={level} of={max} next={next} tone={tone} label={label} />
    </div>
  )
}

export interface TimelinePoint {
  /** where on the line, 0 to 1 */
  at: number
  /** what it is: read aloud and shown on a long press; printed under the mark when `show` is set */
  label: string
  tone?: Tone
  /** a bigger mark: a final, a trophy, a signing */
  big?: boolean
  /** print the label under the mark (keep to three or four a line) */
  show?: boolean
}

/** A season, a contract or a career as marks on a line. */
export function Timeline({ points, now, from, to, label }: {
  points: TimelinePoint[]
  /** today, 0 to 1: the line is solid up to it and a ring marks the place */
  now?: number
  /** the words at the two ends (a year, a month) */
  from?: string
  to?: string
  /** what the line is, read aloud */
  label: string
}) {
  const pos = (x: number) => `${clamp01(x) * 100}%`
  const shown = points.filter(p => p.show)
  return (
    <div className="k-tl" role="img" aria-label={`${label}: ${points.map(p => p.label).join(', ')}`}>
      <div className="k-tl-line">
        {now != null && <span className="k-tl-done" style={{ width: pos(now) }} />}
        {points.map((p, i) => <span key={i} className={`k-tl-m${p.tone ? ' ' + p.tone : ''}${p.big ? ' big' : ''}`} style={{ left: pos(p.at) }} title={p.label} />)}
        {now != null && <span className="k-tl-now" style={{ left: pos(now) }} />}
      </div>
      {shown.length > 0 && (
        <div className="k-tl-txt" aria-hidden>
          {shown.map((p, i) => <span key={i} className={p.at < 0.14 ? 'l' : p.at > 0.86 ? 'r' : ''} style={{ left: pos(p.at) }}>{p.label}</span>)}
        </div>
      )}
      {(from || to) && <div className="k-tl-ends" aria-hidden><span>{from}</span><span>{to}</span></div>}
    </div>
  )
}
