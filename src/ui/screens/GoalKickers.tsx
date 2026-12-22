import { useState } from 'react'
import { useStore } from '../../store'
import type { Player } from '../../game/model'
import { PosBadge, SectionTitle } from '../components'
import { t } from '../../game/i18n'
import { IcoChevron } from '../icons'
import { rowNavTr } from '../rowNav'
import { Veil } from '../Veil'

/**
 * THE GOAL KICKERS ON SET PIECE, KICKING (2.0.0, Craig, 21 Dec 22:52: "First goal
 * kicker and second goal kicker should be in leadership - that should move to set
 * piece kicking"). They sat on the Team screen's leadership card from 11 Dec; the
 * same two rows and the same sheet, now with the rest of the kicking.
 */
export function GoalKickers() {
  const game = useStore(s => s.game)!
  const touch = useStore(s => s.touch)
  const [kickSlot, setKickSlot] = useState<number | null>(null)
  const club = game.clubs[game.userClubId]
  const tac = club.tactic
  const awayReason = (p: Player) =>
    p.injury ? t('selection.injured') : p.bans > 0 ? t('selection.suspended')
      : p.natSquad ? t('selection.onTestDuty') : p.onLoan ? t('selection.outOnLoan') : null
  const injCross = <span className="tele-inj" role="img" aria-label={t('selection.injured')} title={t('selection.injured')}>+</span>
  const awayNote = (p: Player) => {
    if (p.injury) return <> {injCross}</>
    const why = awayReason(p)
    return why ? t('selection.awaySuffix', { why }) : ''
  }
  /**
   * THE GOAL KICKERS, WITH THE CAPTAIN (player feedback, 11 Dec 2026: "put
   * kicking order in the team responsibilities bit with the captain"). They
   * lived on Tactics, Set Piece, Kicking since 1.8.2. Same data
   * (`tactic.kickers`), same rows and sheet as the armbands here.
   *
   * THE WHOLE SQUAD, not the fifteen (owner, v1.1.18: "you should be able to
   * pick anyone in the whole squad to be a back up kicker"). Naming a man who
   * is not on the pitch is safe: the engine only honours a named kicker it
   * finds on the field and uninjured (matchEngine: the named-kicker check
   * requires onPitch), so otherwise the assistant's best-boot pick stands,
   * same as a blank slot that day. A man who cannot play this week is marked
   * on his row, as the armbands are.
   */
  const kickLabel = (slot: number) => t(slot === 0 ? 'selection.kickerFirst' : 'selection.kickerSecond')
  const kickerButton = (slot: number) => {
    const cur = (tac.kickers ?? [])[slot] ?? null
    const p = cur != null ? game.players[cur] : undefined
    return (
      <button key={slot} className="lead-row lead-btn kick-btn" data-kicker={slot} onClick={() => setKickSlot(slot)} aria-haspopup="dialog">
        <span className="lead-tag">{slot + 1}</span>
        <span className="fact-label">{kickLabel(slot)}</span>
        <span className="lead-who">
          {p ? <>{p.name} <span className="muted">{p.pos} · {p.a.goa}</span>{awayNote(p)}</> : <span className="muted">{t('selection.assistantPicks')}</span>}
        </span>
        <span className="lead-chev"><IcoChevron /></span>
      </button>
    )
  }
  const kickSheetEl = () => {
    if (kickSlot == null) return null
    const setKicker = (v: number | null) => {
      const ks = [...(tac.kickers ?? [null, null])]
      ks[kickSlot] = v
      tac.kickers = ks
      setKickSlot(null)
      touch()
    }
    const squad = club.players.map(id => game.players[id])
      .filter((p): p is Player => !!p && !p.onLoan)
      .sort((a, b) => b.a.goa - a.a.goa)
    const cur = (tac.kickers ?? [])[kickSlot] ?? null
    const title = kickLabel(kickSlot)
    return (
      <Veil onClose={() => setKickSlot(null)} boxClassName="modal lead-sheet" role="dialog" label={title}>
        <div className="grab" />
        <SectionTitle sub={t('selection.kickerSheetSub')}>{title}</SectionTitle>
        {/* the rule, where the kicker is chosen: on the card it took the
            Team page past three screenfuls on a phone on its side */}
        <div className="meta" data-kicker-note style={{ margin: '0 14px 8px' }}>{t('selection.kickerNote')}</div>
        <div className="lead-list">
          <table className="dtable"><tbody>
            {squad.map(p => {
              const away = awayReason(p)
              return (
                <tr key={p.id} className={p.id === cur ? 'sel' : undefined} {...rowNavTr(() => setKicker(p.id))}>
                  <td><PosBadge pos={p.pos} /></td>
                  <td className="name">{p.name}{p.injury ? <> {injCross}</> : away && <div className="meta">{away}</div>}</td>
                  <td className="lead-bar"><span style={{ width: `${p.a.goa * 5}%` }} /></td>
                  <td className="num"><b>{p.a.goa}</b></td>
                </tr>
              )
            })}
          </tbody></table>
        </div>
        <button className="btn ghost block" onClick={() => setKicker(null)}>{t('selection.assistantPicks')}</button>
      </Veil>
    )
  }

  return (
    <div className="card lead-grid-card">
      <div className="lead-grid">
        <div>{kickerButton(0)}</div>
        <div>{kickerButton(1)}</div>
      </div>
      {kickSheetEl()}
    </div>
  )
}
