import type { ReactNode } from 'react'
import { Crest, type CrestClub } from '../crest'
import type { Tone } from './Gauges'
import '../styles/kit.css'

export type TagTone = Exclude<Tone, 'action'>

/** A state or a trait in one or two words, a hairline round it. */
export function Tag({ tone, title, children }: { tone?: TagTone; title?: string; children: ReactNode }) {
  return <span className={`k-tag${tone ? ' ' + tone : ''}`} title={title}>{children}</span>
}

export interface TagItem { text: ReactNode; tone?: TagTone; title?: string; key?: string }

/** Tags in a row that wraps. */
export function TagRow({ tags, className }: { tags: TagItem[]; className?: string }) {
  return <div className={`k-tags${className ? ' ' + className : ''}`}>{tags.map((x, i) => <Tag key={x.key ?? i} tone={x.tone} title={x.title}>{x.text}</Tag>)}</div>
}

/** one mark in a row: tappable when the row has onPick, with a 44px target */
function Mark({ id, name, caption, onPick, children }: { id: string | number; name?: string; caption?: ReactNode; onPick?: (id: string | number) => void; children: ReactNode }) {
  const inner = <>{children}{caption != null && <small>{caption}</small>}</>
  return onPick
    ? <button type="button" className="k-mark" aria-label={name} title={name} onClick={() => onPick(id)}>{inner}</button>
    : <span className="k-mark" title={name}>{inner}</span>
}

/** A position code or a shirt number as plain figures (fix9: the kit
 *  discs left the menus, Craig 8 Dec: "keep things simple"). */
export function Code({ children, title, size }: { children: ReactNode; title?: string; size?: number }) {
  return <span className={`k-code${size ? ' slot' : ''}`} title={title} style={size ? { width: size } : undefined}>{children}</span>
}

export interface PlayerItem {
  /** what onPick is given (a player's id) */
  id: string | number
  /** his position code or shirt number, in figures over the caption */
  num?: string | number
  /** the man's name: read aloud and shown on a long press */
  name?: string
  /** a word under the code (a surname); leave out for a tight row */
  caption?: ReactNode
}

/** A group of players as their codes and surnames: the XV, the injured, the
 *  targets. No kit disc (fix9). */
export function PlayerRow({ items, max, onPick, className }: {
  items: PlayerItem[]
  /** show this many and write the rest as "+3" */
  max?: number
  onPick?: (id: string | number) => void
  className?: string
}) {
  const shown = max != null ? items.slice(0, max) : items
  return (
    <div className={`k-marks k-players${className ? ' ' + className : ''}`}>
      {shown.map(({ id, name, caption, num }) => (
        <Mark key={id} id={id} name={name} caption={caption} onPick={onPick}>{num != null && <Code>{num}</Code>}</Mark>
      ))}
      {items.length > shown.length && <span className="k-n k-mark-more">+{items.length - shown.length}</span>}
    </div>
  )
}

/** THE OLD NAME, kept for the screens other hands are working on this week
 *  (DayRoom, the development panel): it takes the old disc props and draws
 *  the same plain row. Move a caller to PlayerRow when its file is next
 *  touched, then delete this. */
export interface DiscItem extends PlayerItem { colors?: [string, string]; club?: { colors: [string, string] }; kit?: unknown; label?: string }
export function DiscRow({ items, max, onPick, className }: { items: DiscItem[]; size?: number; max?: number; onPick?: (id: string | number) => void; className?: string }) {
  return <PlayerRow items={items.map(({ id, num, name, caption }) => ({ id, num, name, caption }))} max={max} onPick={onPick} className={className} />
}

export interface CrestItem extends CrestClub {
  /** the club's name: read aloud and shown on a long press */
  name?: string
  /** a word or a figure under the crest (a score, a bid) */
  caption?: ReactNode
}

/** A group of clubs as their crests: a round of fixtures, the rivals, the bidders. */
export function CrestRow({ items, size = 28, max, onPick, className }: {
  items: CrestItem[]
  size?: number
  max?: number
  onPick?: (id: string) => void
  className?: string
}) {
  const shown = max != null ? items.slice(0, max) : items
  return (
    <div className={`k-marks${className ? ' ' + className : ''}`}>
      {shown.map(c => (
        <Mark key={c.id} id={c.id} name={c.name} caption={c.caption} onPick={onPick ? id => onPick(String(id)) : undefined}>
          <Crest club={c} size={size} mr={0} />
        </Mark>
      ))}
      {items.length > shown.length && <span className="k-n k-mark-more">+{items.length - shown.length}</span>}
    </div>
  )
}
