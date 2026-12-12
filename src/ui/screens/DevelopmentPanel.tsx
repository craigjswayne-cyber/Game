import { useState } from 'react'
import { useStore } from '../../store'
import type { Player, TrainingFocus } from '../../game/model'
import { planCap, activePlan, activeEntry } from '../../game/season'
import { isForward } from '../../game/bench'
import { FOCUS_MAX_AGE, focusBlock, focusIds, focusSlots, planBlock, planIds, setFocus, setPlan, setPlan2 } from '../../game/development'
import { activeRetrains, retrainOf } from '../../game/retrain'
import { monthKey } from '../../game/devproject'
import { scoutPa } from '../../game/scout'
import { Section } from '../kit/index'
import { IcoSearch } from '../icons'
import { t } from '../../game/i18n'

/* the six programmes a man can be put on; balanced is the squad session */
const KINDS: { id: TrainingFocus; name: string }[] = [
  { id: 'scrum', name: 'training.focusScrum' },
  { id: 'lineout', name: 'training.focusLineout' },
  { id: 'attack', name: 'training.focusAttack' },
  { id: 'defence', name: 'training.focusDefence' },
  { id: 'fitness', name: 'training.focusFitness' },
  { id: 'kicking', name: 'training.focusKicking' },
]

type Unit = 'all' | 'fwd' | 'back'

/**
 * Development focus and personal plans, as two full lists (owner, 1.8.0: "they
 * need to be more so I can select any player who reaches the criteria").
 *
 * The old screen showed ten names for one and twelve for the other and
 * nothing else, so the choice was the screen's before it was the manager's.
 * Now every man in the squad is here: the ones who qualify first, each with
 * why he is worth a place, and the ones who do not behind a toggle, each with
 * why not. The rules and the places are the game's (game/development.ts),
 * stated above the list, with the count of free places in the title.
 */
export default function DevelopmentPanel({ startView = 'focus', collapse = false }: {
  /** which list opens first (the 12 Dec options open either from a row) */
  startView?: 'focus' | 'plans'
  /** the 12 Dec option A: only the chosen men until "Add" opens the rest */
  collapse?: boolean
} = {}) {
  const game = useStore(s => s.game)!
  const touch = useStore(s => s.touch)
  // a pick is a career decision: it goes to disk, not only to the screen
  const persist = useStore(s => s.persist)
  const save = () => { touch(); void persist() }
  const [view, setView] = useState<'focus' | 'plans'>(startView)
  const [q, setQ] = useState('')
  const [unit, setUnit] = useState<Unit>('all')
  const [showAll, setShowAll] = useState(false)
  // the refusal belongs to the row that was tapped (the StaffPanel lesson)
  const [said, setSaid] = useState<number | null>(null)
  const [adding, setAdding] = useState(false)
  const short = collapse && !adding
  const club = game.clubs[game.userClubId]
  const squad = club.players.map(id => game.players[id]).filter((p): p is Player => !!p)

  const focusOn = focusIds(game)
  const planOn = planIds(game)
  const cap = view === 'focus' ? focusSlots(game) : planCap(game)
  // places that count: a focused man who no longer qualifies holds nothing
  // a retrain (retrain.ts) holds a plan place for its weeks
  const retraining = activeRetrains(game).length
  const used = view === 'focus' ? focusOn.filter(id => !focusBlock(game.players[id])).length : planOn.length + retraining
  const free = Math.max(0, cap - used)
  const block = (p: Player) => (view === 'focus' ? focusBlock(p) : planBlock(p) ?? (retrainOf(game, p.id) ? 'training.retrainWhyBusy' : null))
  const isOn = (p: Player) => (view === 'focus' ? focusOn.includes(p.id) : planOn.includes(p.id))

  const needle = q.trim().toLowerCase()
  const match = (p: Player) => (!needle || p.name.toLowerCase().includes(needle))
    && (unit === 'all' || (unit === 'fwd') === isForward(p.pos))
  // the room the STAFF see (1.8.2: a young man's ceiling is their estimate,
  // scout.ts paRange), not the hidden number
  const room = (p: Player) => Math.max(0, Math.round(scoutPa(game, p)) - p.ca)
  const order = (a: Player, b: Player) => view === 'focus' ? room(b) - room(a) : b.ca - a.ca
  const chosen = squad.filter(p => isOn(p)).sort(order)
  const eligible = squad.filter(p => !isOn(p) && !block(p)).sort(order)
  const ineligible = squad.filter(p => !isOn(p) && block(p)).sort(order)
  const rows = short ? chosen : [...chosen, ...eligible.filter(match), ...(showAll ? ineligible.filter(match) : [])]
  const hiddenIneligible = ineligible.filter(match).length

  const roomKey = (p: Player) => room(p) >= 12 ? 'training.roomLots' : room(p) >= 5 ? 'training.roomSome' : 'training.roomLittle'
  const absorbKey = (p: Player) => p.age <= 23 ? 'training.absorbFull' : p.age <= 28 ? 'training.absorbNormal' : 'training.absorbLess'

  return (
    <div className="dev9" data-dev-anchor>
      {/* the two lists as two words, the chosen one green (the approved
          look's views under a tab), each with its places taken */}
      <div className="dev9-views" role="tablist">
        <button role="tab" aria-selected={view === 'focus'} className={view === 'focus' ? 'sel' : ''} onClick={() => { setView('focus'); setSaid(null) }}>
          {t('training.devFocus')} <b className="k-n">{focusOn.filter(id => !focusBlock(game.players[id])).length}/{focusSlots(game)}</b>
        </button>
        <button role="tab" aria-selected={view === 'plans'} className={view === 'plans' ? 'sel' : ''} onClick={() => { setView('plans'); setSaid(null) }}>
          {t('training.personalPlans')} <b className="k-n">{planOn.length + retraining}/{planCap(game)}</b>
        </button>
      </div>
      {/* the places as the heading, the rule behind its "?" (the list's name
          is the word above, so it is not said twice); the men already chosen
          lead the list, each marked in gold */}
      <Section className="dev9-head" help={view === 'focus' ? 'training.dev' : 'training.plans'}
        title={free > 0 ? t('training.placesFree', { n: free, cap }) : t('training.placesNone', { cap })}>
      {!short && <div className="dev9-filter">
        <label className="dev9-search">
          <span className="dev9-search-i" aria-hidden="true"><IcoSearch /></span>
          <input value={q} onChange={e => setQ(e.target.value)} placeholder={t('training.searchName')}
            aria-label={t('training.searchName')} />
        </label>
        {(['all', 'fwd', 'back'] as Unit[]).map(u => (
          <button key={u} className={`filter-btn${unit === u ? ' on' : ''}`} aria-pressed={unit === u} onClick={() => setUnit(u)}>
            {t(u === 'all' ? 'training.unitAll' : u === 'fwd' ? 'training.unitFwd' : 'training.unitBack')}
          </button>
        ))}
      </div>}
      <div className="dev9-list">
        {rows.length === 0 && !short && <div className="dev9-none">{t('training.noMatch')}</div>}
        {rows.map(p => {
          const on = isOn(p)
          const no = block(p)
          const cur = view === 'plans' ? activePlan(game, p.id) : null
          // why he is worth a place, or why he cannot have one
          const why = no ? t(no, { age: FOCUS_MAX_AGE })
            : view === 'focus' ? t(roomKey(p)) : t(absorbKey(p))
          const full = !on && free === 0
          return (
            <div key={p.id} data-dev-row={p.id} className={`dev9-row${on ? ' on' : ''}${no && !on ? ' off' : ''}`}>
              <div className="dev9-main">
                <div className="dev9-text">
                  <div className="dev9-name">{p.name}</div>
                  <div className={`dev9-sub${no ? ' bad' : ''}`}>
                    {p.pos} · {p.age}{p.acad ? ` · ${t('training.tagAcademy')}` : ''}{p.onLoan ? ` · ${t('training.tagLoan')}` : ''} · {why}
                  </div>
                </div>
                {view === 'focus' ? (
                  <button className={on || full ? 'btn ghost dev-act' : 'btn dev-act'}
                    disabled={!on && !!no}
                    onClick={() => {
                      if (!on && full) { setSaid(p.id); return }
                      setFocus(game, p.id, !on); setSaid(null); save()
                    }}>
                    {t(on ? 'training.remove' : 'training.add')}
                  </button>
                ) : (
                  <select className="dev9-select"
                    value={cur ?? ''} disabled={!on && !!no}
                    aria-label={t('training.planFor', { name: p.name })}
                    onChange={e => {
                      const v = (e.target.value || null) as TrainingFocus | null
                      if (v && !on && full) { setSaid(p.id); return }
                      setPlan(game, p.id, v); setSaid(null); save()
                    }}>
                    <option value="">{t('training.planNone')}</option>
                    {KINDS.map(k => <option key={k.id} value={k.id}>{t(k.name)}</option>)}
                  </select>
                )}
              </div>
              {/* THE DEVELOPMENT PLAN (1.8.2): how the month is going for a man
                  on a programme or a focus place, and a second programme that
                  splits his week (devproject.ts, season.ts rollPlan) */}
              {on && (
                <div className="dev9-sub">
                  {view === 'plans' && (activeEntry(game, p.id)?.pts ?? 0) > 0 && <>{t('dev.planOne', { plan: t(KINDS.find(k => k.id === cur)?.name ?? 'training.planNone'), n: activeEntry(game, p.id)?.pts ?? 0 })} </>}
                  {t(monthKey(game, p))}
                </div>
              )}
              {on && view === 'plans' && cur && (
                <div className="dev9-main dev9-plan2">
                  <span className="dev9-sub">{t('dev.plan2Hint')}</span>
                  <select className="dev9-select"
                    value={activeEntry(game, p.id)?.plan2 ?? ''}
                    aria-label={t('dev.plan2For', { name: p.name })}
                    onChange={e => {
                      setPlan2(game, p.id, (e.target.value || null) as TrainingFocus | null); save()
                    }}>
                    <option value="">{t('dev.plan2None')}</option>
                    {KINDS.filter(k => k.id !== cur).map(k => <option key={k.id} value={k.id}>{t(k.name)}</option>)}
                  </select>
                </div>
              )}
              {said === p.id && full && (
                <div className="dev9-sub bad" role="status">{t('training.bookFull', { cap })}</div>
              )}
            </div>
          )
        })}
      </div>
      {collapse && (
        <button type="button" className="dev9-add" data-tr-open="dev" aria-expanded={adding} onClick={() => { setAdding(!adding); setShowAll(false); setQ('') }}>
          {adding ? t('common.hide') : `+ ${t('training.add')}`}
        </button>
      )}
      {!short && (hiddenIneligible > 0 || showAll) ? (
        <button className="btn ghost dev-act dev9-more" onClick={() => setShowAll(!showAll)}>
          {showAll ? t('training.hideIneligible') : t('training.showIneligible', { n: hiddenIneligible })}
        </button>
      ) : null}
      </Section>
    </div>
  )
}
