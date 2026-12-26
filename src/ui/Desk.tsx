/**
 * THE MANAGER'S DESK ON HOME (1.8.2, game/desk.ts).
 *
 * One card, top to bottom: what holds the week, the match, one line each on
 * the rest of the club and, when the memory has one live this week, the
 * question still to be answered. Every line is a button to the screen that
 * deals with it, and the masthead's Continue is the end of the chain. The
 * model is built by a pure function; this file only draws it.
 */
import type { ReactNode } from 'react'
import { useStore, type Screen } from '../store'
import { t } from '../game/i18n'
import { deskText, type Desk, type DeskDecision, type DeskGo, type DeskRow } from '../game/desk'
import { newsSubject, pressLabel, pressQuestion } from '../game/model'
import { prose } from '../game/quotes'
import { OptionLabel } from './OptionLabel'
import { IcoChevron } from './icons'
import AcadCapNote from './AcadCapNote'

function useGo() {
  const go = useStore(s => s.go)
  return (to: DeskGo) => {
    if (to.inbox) { useStore.getState().openInbox(); return }
    go(to.screen as Screen, to.param)
  }
}

const Chev = () => <span className="chev"><IcoChevron /></span>

/** A decision: answered here when the press room would answer it the same
 *  way, a question with its buttons; anything else is a door. */
function Decision({ d, open, row }: { d: DeskDecision; open: boolean; row?: boolean }) {
  const game = useStore(s => s.game)!
  const answer = useStore(s => s.answerPressOption)
  const to = useGo()
  const q = open && d.pressId != null ? game.press.find(p => p.id === d.pressId) : undefined
  if (q) {
    return (
      <div className="desk-q" data-kind={d.kind}>
        <button className="desk-link" onClick={() => to(d.go)}>
          <b>{deskText(d.line)}</b><Chev />
        </button>
        <div className="desk-qtext">{prose(pressQuestion(q))}</div>
        <AcadCapNote item={q} />
        <div className="desk-opts">
          {q.options.map((o, i) => (
            <button key={i} className="chip" onClick={() => answer(q.id, i)}><OptionLabel text={pressLabel(o)} say /></button>
          ))}
        </div>
      </div>
    )
  }
  const story = d.newsId != null ? game.news.find(n => n.id === d.newsId) : undefined
  return (
    <button className={`desk-link${row ? ' need-row' : ''}`} data-kind={d.kind} onClick={() => to(d.go)}>
      <span className={row ? 'need-text' : undefined}>
        {deskText(d.line)}
        {/* the headline the tap opens, as the old inbox cue showed it */}
        {row && d.kind === 'mail'
          ? <span className="desk-headline">{t('home.inbox')}</span>
          : story && <span className="desk-headline">{newsSubject(story)}</span>}
      </span>
      {row ? <span className="need-go">{t(d.kind === 'mail' ? 'home.actRead' : 'home.actOpen')} ›</span> : <Chev />}
    </button>
  )
}

function Row({ r }: { r: DeskRow }) {
  const to = useGo()
  return (
    <button className={`desk-row${r.alert ? ' alert' : ''}`} data-row={r.id} onClick={() => to(r.go)}>
      <span className="dr-l">{t(r.label)}</span>
      <span className="dr-t">{r.lines.map(deskText).join(' · ')}</span>
      <Chev />
    </button>
  )
}

/**
 * ---- A DESK ROW AS A HOME TILE (1.9.0) ----
 *
 * The same row, the same door and the same classes (.desk-row, data-row,
 * .dr-l, .dr-t: langprobe reads them), drawn as a tile in Home's status grid:
 * the label, the first line as the value, the rest as the short line under
 * it. Nothing is cut: a row with more to say than a tile holds takes the
 * grid's full width instead of an ellipsis.
 */
export function DeskTile({ r }: { r: DeskRow }) {
  const to = useGo()
  const [head, ...rest] = r.lines.map(deskText)
  return (
    <button className={`home-tile desk-row${r.alert ? ' alert' : ''}${rest.length > 1 ? ' wide' : ''}`} data-row={r.id} onClick={() => to(r.go)}>
      <span className="ht-l dr-l">{t(r.label)}</span>
      <span className="ht-v dr-t">{head}</span>
      {rest.length > 0 && <span className="ht-s">{rest.join(' · ')}</span>}
    </button>
  )
}

/** The desk's rows and its open thread, in the order the desk gives them. */
export const deskRows = (desk: Desk): DeskRow[] => desk.thread ? [...desk.rows, desk.thread] : desk.rows

/**
 * `hero` (1.9.0): the desk as Home's one hero card, the decisions and the
 * match and nothing else. Its rows go to the status grid as tiles (DeskTile),
 * and the gold edge goes on the hero only while something is waiting on the
 * manager, because that is the one thing on Home that genuinely needs him.
 */
export function DeskCard({ desk, match, hero, step, shelf }: {
  desk: Desk; match: ReactNode; hero?: boolean
  /** the first season's next step, a row under the decisions */
  step?: ReactNode
  /** the Store banner, which is never pushed off the first screen */
  shelf?: ReactNode
}) {
  const list = desk.decisions
  // two on show: the one Continue stops on first, and the first question
  // that can be answered here (or simply the next one). The count in the
  // heading says how many are waiting in all.
  const answerable = list.find(d => d.pressId != null)
  const shown = list.length && answerable && answerable !== list[0] ? [list[0], answerable] : list.slice(0, 2)
  const open = shown.findIndex(d => d.pressId != null)
  // ---- THE 2.0.0 HOME (Craig, 22 Dec) ----
  // The match card, then "Needs you" as rows of one size, then the Store. Two
  // rows at most, so the Store is on the first screen; a question answered
  // here is taller than a row, so the Store goes above it that week.
  if (hero) {
    const asked = open >= 0
    const some = !!step || shown.length > 0
    return (
      <div className={`desk-card home-hero d2${list.length ? ' attn' : ''}`} data-desk data-home-hero="">
        {match}
        {asked && shelf}
        {some && <div className="needs-head">{t('home.needsYou')}</div>}
        {(step ? shown.slice(0, asked ? 2 : 1) : shown).map((d, i) => <Decision key={`${d.kind}-${d.pressId ?? i}`} d={d} open={i === open} row />)}
        {step}
        {!asked && shelf}
      </div>
    )
  }
  const rows = hero ? [] : deskRows(desk)
  return (
    <div className={`card desk-card${hero ? ' home-hero' : ''}${hero && list.length ? ' attn' : ''}`} data-desk data-home-hero={hero ? '' : undefined}>
      {/* one column on a phone; beside each other from 640px, so the
          landscape phone and the tablet read the desk without scrolling.
          The heading rides in the first column so the rows start level
          with it rather than under it. */}
      <div className={`desk-body${rows.length ? '' : ' solo'}`}>
        <div className="desk-main">
          <div className="desk-head">
            <div className="desk-sub">
              <span className="desk-today">{t('desk.title')}</span>
              <span>{t('desk.decide')}</span>
              {list.length ? <b className="desk-n">{list.length}</b> : null}
            </div>
          </div>
          {list.length === 0 && <div className="meta muted desk-clear">{t('desk.clear')}</div>}
          {shown.map((d, i) => <Decision key={`${d.kind}-${d.pressId ?? i}`} d={d} open={i === open} />)}
          {match}
        </div>
        {rows.length > 0 && (
          <div className="desk-rows">
            {rows.map(r => <Row key={r.id} r={r} />)}
          </div>
        )}
      </div>
    </div>
  )
}
