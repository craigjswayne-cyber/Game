import { useStore } from '../store'
import { t } from '../game/i18n'
import { firstSteps } from '../game/firststeps'

/** The first season's checklist on Home (firststeps.ts), one step at a time
 *  (2.0.0, Craig: less on the screen): the next thing to do, as a row under
 *  "Needs you" with a button to the screen that does it. */
export function FirstSteps() {
  const game = useStore(s => s.game)
  const go = useStore(s => s.go)
  useStore(s => s.tick)
  const steps = game ? firstSteps(game) : null
  const next = steps?.find(s => !s.done)
  if (!steps || !next) return null
  const n = steps.filter(s => s.done).length + 1

  return (
    <button type="button" className="need-row fs-row" onClick={() => go(next.screen)}>
      <span className="need-text">
        <b>{t(`home.fs_${next.id}`)}</b>
        <span>{t('home.fsStep', { n, of: steps.length })}</span>
      </span>
      <span className="need-go">{t(next.id === 'pick' ? 'home.actPick' : 'home.actOpen')} ›</span>
    </button>
  )
}
