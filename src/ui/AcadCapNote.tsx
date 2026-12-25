import { useStore } from '../store'
import { acadCapView } from '../game/acadcall'
import type { PressItem } from '../game/model'
import { fmtMoney, fmtWage } from '../game/model'
import { t } from '../game/i18n'

/** Under an academy decision: what a yes does to the wage bill and the salary
 *  cap, and the assistant's warning when it takes the club over. */
export default function AcadCapNote({ item }: { item: PressItem }) {
  const game = useStore(s => s.game)!
  const v = acadCapView(game, item)
  if (!v) return null
  const vars = { bill: fmtWage(v.bill), cap: fmtWage(v.cap), after: fmtWage(v.after), over: fmtWage(v.over), fine: fmtMoney(v.fine) }
  return (
    <div className="meta" data-acad-cap={v.over > 0 ? 'over' : 'under'} style={{ marginBottom: 8 }}>
      <div>{t('press.acadCapRoom', vars)}</div>
      {v.over > 0 && (
        <div role="alert" style={{ fontWeight: 700, color: 'var(--gold)', marginTop: 4 }}>
          {t(v.embargo ? 'press.acadCapEmbargo' : 'press.acadCapOver', vars)}
        </div>
      )}
    </div>
  )
}
