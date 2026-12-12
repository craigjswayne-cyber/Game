/**
 * THE MANAGER'S DESK ON HOME (1.8.2, game/desk.ts).
 *
 * The desk model is built by a pure function; this file only draws its
 * decisions. Since 12 Dec (Craig's Home mockup, left option) each decision is
 * one plain row with a chevron, the most urgent one in the danger ink, and
 * every row opens the screen that deals with it. The rest of the desk (the
 * money, the room, the season) is drawn by Home as rows of its own list.
 *
 * A QUESTION IS ANSWERED WHERE IT IS ASKED (Craig, 12 Dec 11:33, "Yes to
 * both"): the first question waiting is drawn as itself, the question as the
 * row's words and its answers under it as subtle boxes, and a tap answers it
 * through the press room's own action (answerPressOption), so the game does
 * exactly what the press room would have done. The row still opens the room.
 */
import { useStore, type Screen } from '../store'
import { deskText, type DeskDecision, type DeskGo } from '../game/desk'
import { pressLabel, pressQuestion } from '../game/model'
import { prose } from '../game/quotes'
import { OptionLabel } from './OptionLabel'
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
  const game = useStore(s => s.game)!
  const answer = useStore(s => s.answerPressOption)
  const to = useDeskGo()
  // one question open at a time, as the desk card had it: the first that can
  // be answered here; answering it opens the next
  const open = list.findIndex(d => d.pressId != null)
  return (
    <>
      {list.map((d, i) => {
        const cls = `hm-row desk-link${i === 0 && d.kind !== 'mail' ? ' urgent' : ''}`
        const q = i === open ? game.press.find(p => p.id === d.pressId && !p.answered && p.options.length > 0) : undefined
        if (q) {
          return (
            <div key={`${d.kind}-${d.pressId}`} className="hm-q desk-q" data-kind={d.kind} data-press={q.id}>
              <button className={`${cls} hm-qrow`} data-kind={d.kind} onClick={() => to(d.go)}>
                <span className="hm-l hm-qtext">{prose(pressQuestion(q))}</span>
                <Chev />
              </button>
              <div className="hm-opts desk-opts">
                {q.options.map((o, k) => (
                  <button key={k} className="hm-opt" onClick={() => answer(q.id, k)}><OptionLabel text={pressLabel(o)} say /></button>
                ))}
              </div>
            </div>
          )
        }
        return (
          <button key={`${d.kind}-${d.pressId ?? i}`} className={cls} data-kind={d.kind} onClick={() => to(d.go)}>
            <span className="hm-l">{deskText(d.line)}</span>
            <Chev />
          </button>
        )
      })}
    </>
  )
}
