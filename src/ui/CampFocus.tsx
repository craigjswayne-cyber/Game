import { useStore } from '../store'
import { t } from '../game/i18n'
import { nationName } from '../game/nations'
import { campWindow, setCampFocus, setCampLoad, campSquadTired, weeksToSquad, deskNat } from '../game/country'
import { CAMP_FOCI, CAMP_LOADS, STRAIN_MAX, campFocus, campWeek } from '../game/natcamp'
import { R2 } from '../game/release2'
import { Flag } from './flags'
import { acc } from './accent'

/**
 * THE CAMP (1.9.14, natcamp.ts): the Country tab of Training & Staff, there
 * while the manager holds a national job (player feedback: "Couldn't see
 * training for my international team"). While the window is open, three
 * answers, one tap; between windows it says when the next camp opens.
 */
export function CampFocus() {
  const game = useStore(s => s.game)
  const touch = useStore(s => s.touch)
  useStore(s => s.tick)
  if (!game?.natTeam) return null
  // the tour party's camp on an Isles tour (1.9.16), not his country's
  const nat = deskNat(game) ?? game.natTeam
  const open = campWindow(game)
  const on = campFocus(game)
  return (
    <div className="card preplan" data-camp={open ? 'open' : 'closed'} style={{ ...acc('var(--primary)') }}>
      <h3><Flag code={nat} size={16} /> {t('camp.title', { nat: nationName(nat) })}</h3>
      {open ? (
        <>
          <div className="meta">{t('camp.sub')}</div>
          <div className="pp-opts" role="radiogroup" aria-label={t('camp.title', { nat: nationName(nat) })}>
            {CAMP_FOCI.map(f => (
              <button key={f} type="button" className={`pp-opt${on === f ? ' sel' : ''}`} role="radio" aria-checked={on === f} data-camp-focus={f}
                onClick={() => { setCampFocus(game, f); touch() }}>
                <b>{t(`camp.f_${f}`)}</b><small>{t(`camp.f_${f}Desc`)}</small>
              </button>
            ))}
          </div>
          <div className="meta" style={{ marginTop: 8 }}>{t(on ? 'camp.set' : 'camp.none')}</div>
          {R2.campLoad202 && <CampLoadPick />}
        </>
      ) : (
        <div className="meta">{(() => {
          const wks = weeksToSquad(game)
          return wks == null ? t('camp.noneLeft') : t('camp.opensIn', { n: Math.max(0, wks) * 7 })
        })()}</div>
      )}
    </div>
  )
}

/** THIS WEEK'S TRAINING (2.0.2, natcamp.ts): light, normal or hard, a choice
 *  for each week of the camp, and a plain warning before and after it is too
 *  much. */
function CampLoadPick() {
  const game = useStore(s => s.game)!
  const touch = useStore(s => s.touch)
  const open = campWindow(game)!
  const week = campWeek(game)
  const on = week?.load ?? 'normal'
  const tired = campSquadTired(game)
  const prior = week?.prior ?? 0
  const warn = week?.over ? 'camp.loadOver'
    : on === 'hard' ? ((week?.strain ?? 0) + 1 > STRAIN_MAX ? 'camp.loadEase' : null)
    : tired ? 'camp.loadTired'
    : prior + 1 > STRAIN_MAX ? 'camp.loadOneMore'
    : null
  const n = open.end - open.start + 1
  return (
    <div data-camp-loads style={{ marginTop: 12, borderTop: '1px solid var(--border)' }}>
      <div className="pp-q">{t('camp.loadTitle', { week: game.week - open.start + 1, n })}</div>
      <div className="meta">{t('camp.loadSub')}</div>
      <div className="pp-opts" role="radiogroup" aria-label={t('camp.loadTitle', { week: game.week - open.start + 1, n })}>
        {CAMP_LOADS.map(l => (
          <button key={l} type="button" className={`pp-opt${on === l ? ' sel' : ''}`} role="radio" aria-checked={on === l} data-camp-load={l}
            onClick={() => { setCampLoad(game, l); touch() }}>
            <b>{t(`camp.l_${l}`)}</b><small>{t(`camp.l_${l}Desc`)}</small>
          </button>
        ))}
      </div>
      {warn && <div className="meta" data-camp-warn={warn.slice(5)} role="status" style={{ marginTop: 8, color: 'var(--gold)', fontWeight: 700 }}>{t(warn)}</div>}
      {!week?.over && week?.tapered && <div className="meta" style={{ marginTop: 8 }}>{t('camp.loadTaper')}</div>}
      {!!week?.before.length && <div className="meta" style={{ marginTop: 8 }}>{t('camp.loadSoFar', { list: week.before.map(l => t(`camp.l_${l}`)).join(', ') })}</div>}
    </div>
  )
}
