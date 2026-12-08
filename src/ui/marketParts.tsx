import type { ReactNode } from 'react'
import { SEASON_WEEKS, seasonStart, monthName, type GameState, type Player } from '../game/model'
import { JANUARY_OPEN, JANUARY_SHUT, SUMMER_OPEN, SUMMER_SHUT, isDeadlineWeek, nextOpening, openDate, shutDate, windowOpen } from '../game/window'
import { today } from '../game/days'
import { posName, t } from '../game/i18n'
import { Pips, Strip, Timeline, type TimelinePoint } from './kit/index'
import './styles/s9-transfers.css'

/**
 * THE MARKET'S PARTS (2.0 menus). What Transfers, Offers, the Agency and the
 * Job centre share and the kit does not have: the window on the season's
 * line, a man on a line (disc, name, a small fact), a small form strip, a
 * state in three steps, and two marks with a figure between them.
 *
 * Views only: every figure here is read from state the screens already read.
 */

/** Where the window stands today: open or shut, deadline week, and the days
 *  to the Saturday it shuts on or the Monday it opens on (window.ts). */
export function windowClock(game: GameState): { open: boolean; deadline: boolean; days: number } {
  const w = game.week, d = today(game)
  const open = windowOpen(w)
  if (open) {
    const shut = w >= SUMMER_OPEN ? SEASON_WEEKS + SUMMER_SHUT : w <= SUMMER_SHUT ? SUMMER_SHUT : JANUARY_SHUT
    return { open, deadline: isDeadlineWeek(w), days: Math.max(0, (shut - w) * 7 + (5 - d)) }
  }
  const opens = nextOpening(w) === 'january' ? JANUARY_OPEN : SUMMER_OPEN
  return { open, deadline: false, days: Math.max(0, (opens - w) * 7 - d) }
}

/** the date the chip used to print, in the reader's language ("Sat 3 Oct") */
function eventDate(game: GameState, open: boolean): string {
  const v = open ? shutDate(game) : openDate(game)
  try {
    const frag = JSON.parse(v.date_j) as { k: string } & Record<string, string | number>
    return t(frag.k, frag)
  } catch { return v.date }
}

/** The season as a line with the two windows on it: the open weeks as a
 *  band over the line, today as the ring, the next shut or opening as the
 *  gold mark with its date. */
export function WindowLine({ game }: { game: GameState }) {
  const { open } = windowClock(game)
  const w = game.week
  const at = (week: number) => week / SEASON_WEEKS
  const month = (week: number, day: number) =>
    monthName(new Date(seasonStart(game.season) + ((week - 1) * 7 + (day - 5)) * 86400000).getUTCMonth())
  // the four turns of the year: summer shuts, January opens, January shuts, summer opens
  const turns = [
    { x: at(SUMMER_SHUT), kind: 'shut', word: month(SUMMER_SHUT, 5), next: open && (w <= SUMMER_SHUT || w >= SUMMER_OPEN) },
    { x: at(JANUARY_OPEN - 1), kind: 'open', word: month(JANUARY_OPEN, 0), next: !open && nextOpening(w) === 'january' },
    { x: at(JANUARY_SHUT), kind: 'shut', word: month(JANUARY_SHUT, 5), next: open && w >= JANUARY_OPEN && w <= JANUARY_SHUT },
    { x: at(SUMMER_OPEN - 1), kind: 'open', word: month(SUMMER_OPEN, 0), next: !open && nextOpening(w) === 'summer' },
  ]
  // in the close season the window shuts next October: the mark is the first one, a season on
  const nextX = turns.find(x => x.next)?.x ?? -1
  const points: TimelinePoint[] = turns.map(x => ({
    at: x.x,
    label: x.next ? eventDate(game, open) : x.word,
    tone: x.next ? 'gold' as const : x.kind === 'open' ? 'action' as const : undefined,
    big: x.next,
    // the next turn always says its date; the others their month, where there is room
    show: x.next || (x.kind === 'open' || x.x < 0.2) && Math.abs(x.x - nextX) > 0.16,
  }))
  const spans: [number, number][] = [[0, at(SUMMER_SHUT)], [at(JANUARY_OPEN - 1), at(JANUARY_SHUT)], [at(SUMMER_OPEN - 1), 1]]
  return (
    <div className="mk-win">
      <div className="mk-win-open" aria-hidden>
        {spans.map(([a, b], i) => <i key={i} style={{ left: `${a * 100}%`, width: `${(b - a) * 100}%` }} />)}
      </div>
      <Timeline label={t('transfers.winLine')} now={(w - 1 + today(game) / 6) / SEASON_WEEKS} points={points} />
    </div>
  )
}

/** One man on a line: his name in bold, and under it his position and a
 *  small fact. No kit disc (Craig, 8 Dec: the menus lose the colour discs);
 *  the position is said in words on the quiet line. */
export function Who({ p, sub, name }: { game?: GameState; p: Player; sub?: ReactNode; name?: string }) {
  return (
    <span className="mk-who">
      <span className="mk-who-n"><b title={p.name}>{name ?? p.name}</b>
        <small>{posName(p.pos)}{sub != null && <> · {sub}</>}</small></span>
    </span>
  )
}

/** The page's head (2.0, as the Player page): up to four figures, condensed,
 *  a quiet label under each, then the tabs as plain words. */
export function MkHead({ state, help, figs, tabs, children, className, ...rest }: {
  className?: string; state?: ReactNode; help?: ReactNode; figs?: { v: ReactNode; l: ReactNode; tone?: 'gold' | 'danger'; title?: string; key?: string }[]
  tabs?: ReactNode; children?: ReactNode
} & Record<`data-${string}`, unknown>) {
  return (
    <div className={`ln mk-head${className ? ' ' + className : ''}`} {...rest}>
      {(state != null || help != null) && <div className="mk-head-top">{state != null && <span className="mk-head-state">{state}</span>}{help}</div>}
      {figs && figs.length > 0 && (
        <div className="mk-figs">
          {figs.map((f, i) => (
            <div className="mk-fig" key={f.key ?? i} title={f.title}>
              <b className={`k-n${f.tone ? ' ' + f.tone : ''}`}>{f.v}</b><span>{f.l}</span>
            </div>
          ))}
        </div>
      )}
      {children}
      {tabs}
    </div>
  )
}

/** His last five marks as small bars, the form figure beside them. */
export function FormStrip({ p }: { p: Player }) {
  const last = (p.ratings ?? []).slice(-5)
  return (
    <span className="mk-form">
      <Strip slots={5} label={`${t('transfers.colForm')} ${p.form.toFixed(1)}`}
        items={last.map(r => ({ v: Math.max(0.12, Math.min(1, (r - 3) / 6)), tone: r >= 7.5 ? 'hi' as const : r < 6 ? 'lo' as const : undefined, title: r.toFixed(1) }))} />
      <b className="k-n" aria-hidden>{p.form.toFixed(1)}</b>
    </span>
  )
}

/** A state in three steps: the bar fills to the step reached, the words under it. */
export function Steps({ labels, at, tone }: { labels: string[]; at: number; tone?: 'gold' | 'info' | 'danger' }) {
  return (
    <div className="mk-steps">
      <Pips n={at} of={labels.length} tone={tone} label={labels[Math.max(0, Math.min(labels.length, at) - 1)]} />
      <div className="mk-steps-l" aria-hidden>
        {labels.map((l, i) => <span key={i} className={i < at ? 'on' : i === at ? 'next' : ''}>{l}</span>)}
      </div>
    </div>
  )
}

/** Two marks with a figure between them: the bidder's crest, the fee, the
 *  club or the man it is for. As the match's scoreboard sets two sides. */
export function Versus({ left, right, mid, sub, big }: { left: ReactNode; right: ReactNode; mid: ReactNode; sub?: ReactNode; big?: boolean }) {
  return (
    <div className={`mk-vs${big ? ' big' : ''}`}>
      <span className="mk-vs-side">{left}</span>
      <span className="mk-vs-mid"><b className="k-n">{mid}</b>{sub != null && <small>{sub}</small>}</span>
      <span className="mk-vs-side">{right}</span>
    </div>
  )
}

/** A row that is a door: what it holds, and a chevron. */
export function Door({ onGo, title, className, children }: { onGo: () => void; title?: string; className?: string; children: ReactNode }) {
  return (
    <button type="button" className={`mk-door${className ? ' ' + className : ''}`} onClick={onGo} title={title}>
      <span className="mk-door-b">{children}</span>
      <span className="mk-chev" aria-hidden>›</span>
    </button>
  )
}
