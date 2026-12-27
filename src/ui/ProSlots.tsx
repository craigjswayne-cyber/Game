import { lazy, Suspense, useState } from 'react'
import { t } from '../game/i18n'
import { canBuy, saveSlotLimit } from '../game/monetise'
import { Veil } from './Veil'

/**
 * ---- THE LOCKED SAVE SLOTS (2.0.3) ----
 *
 * A free store build keeps one career (monetise.saveSlotLimit), and the other
 * three slots used to be greyed out with nothing to say why. They are gold
 * now, and a tap says what opens them and offers the Store.
 *
 * Only an EMPTY slot B, C or D is ever locked, and only once the free career
 * is taken: a slot with a career in it keeps every button it had. Nowhere to
 * buy (web, the paid edition) means saveSlotLimit is four and nothing locks.
 */
const PRO_ONLY = ['slot2', 'slot3', 'slot4']

export function slotLocked(slot: string, saves: { slot: string }[]): boolean {
  return canBuy() && saves.length >= saveSlotLimit() && PRO_ONLY.includes(slot) && !saves.some(s => s.slot === slot)
}

const Store = lazy(() => import('./screens/Supporter'))

/** The Store opens inside the sheet, not as a page: the new career wizard
 *  keeps its choices in its own state, and leaving it would throw them away. */
export function ProSlotSheet({ onClose }: { onClose: () => void }) {
  const [store, setStore] = useState(false)
  const title = t('groups.becomePro')
  return (
    <Veil onClose={onClose} role="dialog" label={title} settleMs={300}>
      <div className="grab" />
      <div className="pro-slots" data-pro-slots={store ? 'store' : 'ask'}>
        <h3>{title}</h3>
        {store
          ? <Suspense fallback={null}><Store /></Suspense>
          : <div className="meta pro-slots-line">{t('slotPro.line')}</div>}
        <div className="btn-row sv-over-btns">
          <button type="button" className="btn ghost" data-pro-later onClick={onClose}>{store ? t('pro.close') : t('slotPro.later')}</button>
          {!store && <button type="button" className="btn gold" data-pro-store onClick={() => setStore(true)}>{t('slotPro.store')}</button>}
        </div>
      </div>
    </Veil>
  )
}
