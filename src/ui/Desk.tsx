/**
 * THE MANAGER'S DESK ON HOME (1.8.2, game/desk.ts).
 *
 * The desk model is built by a pure function; this file only draws its
 * decisions. Since 12 Dec (Craig's Home mockup, left option) each decision is
 * one plain row with a chevron, the most urgent one in the danger ink, and
 * every row opens the screen that deals with it. The rest of the desk (the
 * money, the room, the season) is drawn by Home as rows of its own list.
 */
import { useStore, type Screen } from '../store'
import { deskText, type DeskDecision, type DeskGo } from '../game/desk'
import { IcoChevron } from './icons'

/** A desk door: a screen and its parameter, or the inbox queue (served
 *  oldest unread first, as the rail's mail icon does). */
export function useDeskGo() {
  const go = useStore(s => s.go)
  return (to: DeskGo) => {
    if (to.inbox) { useStore.getState().openInbox(); return }
    go(to.screen as Screen, to.param)
  }
}

export const Chev = () => <span className="chev"><IcoChevron /></span>

/**
 * The decisions, one row each, in the order Continue stops on them. The
 * first is the one Continue will stop on next, so it is the urgent one and
 * wears the danger ink; unread mail is never urgent on its own (it holds only
 * on the way out of the week), so a desk with nothing but mail stays quiet.
 * The rows keep .desk-link and data-kind (e2e taps the mail row).
 */
export function DeskDecisions({ list }: { list: DeskDecision[] }) {
  const to = useDeskGo()
  return (
    <>
      {list.map((d, i) => (
        <button key={`${d.kind}-${d.pressId ?? i}`} className={`hm-row desk-link${i === 0 && d.kind !== 'mail' ? ' urgent' : ''}`}
          data-kind={d.kind} onClick={() => to(d.go)}>
          <span className="hm-l">{deskText(d.line)}</span>
          <Chev />
        </button>
      ))}
    </>
  )
}
