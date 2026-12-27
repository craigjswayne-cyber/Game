import { useState } from 'react'
import { useStore } from '../../store'
import { Veil } from '../Veil'
import { PosBadge, SectionTitle } from '../components'
import { FREE_TERMS, renewalDemandFor, renewalTerm } from '../../game/ai'
import { bulkRenew, expiringOwn, renewBlock, renewSum, type RenewPick, type RenewReply } from '../../game/bulkrenew'
import { wageRoom } from '../../game/cap'
import { contractYear, fmtWage, type Player } from '../../game/model'
import { userWageBudget } from '../../game/grants'
import { noteUse } from '../../game/usage'
import { t } from '../../game/i18n'

/** The lengths his page offers: never shorter than the deal he has. */
const lengths = (season: number, p: Player) => FREE_TERMS.filter(y => season + y > p.contractEnds || y === renewalTerm(p))

/**
 * RENEW SEVERAL AT ONCE (2.0.3). The expiring men, a tick each, a length and a
 * wage each, and the wage room that would be left, live. Nobody starts ticked
 * and nothing is offered until the button; a counter is written into the box
 * and unticked, for the manager to take or leave.
 */
export default function BulkRenew({ onClose }: { onClose: () => void }) {
  const game = useStore(s => s.game)!
  const touch = useStore(s => s.touch)
  const persist = useStore(s => s.persist)
  // the list as it stood when opened, so a man who signs stays with his answer
  const [men] = useState(() => expiringOwn(game).sort((a, b) => b.ca - a.ca))
  const [on, setOn] = useState<Record<number, boolean>>({})
  const [years, setYears] = useState<Record<number, number>>({})
  const [wages, setWages] = useState<Record<number, string>>({})
  const [replies, setReplies] = useState<Record<number, RenewReply>>({})

  const yearsOf = (p: Player) => years[p.id] ?? renewalTerm(p)
  const asks = (p: Player) => renewalDemandFor(p, yearsOf(p))
  const wageOf = (p: Player) => (wages[p.id] != null ? Number(wages[p.id]) : asks(p))
  const open = (p: Player) => !replies[p.id]?.ok && !renewBlock(game, p)

  const picks: RenewPick[] = men.filter(p => on[p.id] && open(p)).map(p => ({ id: p.id, wage: wageOf(p), years: yearsOf(p) }))
  const sum = renewSum(game, picks)
  const limited = Number.isFinite(userWageBudget(game, game.clubs[game.userClubId]))
  const roomNow = wageRoom(game, game.clubs[game.userClubId])
  const shownRoom = picks.length ? sum.roomAfter : roomNow
  const empty = picks.some(x => !(x.wage > 0))

  /** one length for everybody ticked, where his deal allows it */
  const setAll = (y: number) => {
    const ny = { ...years }, nw = { ...wages }
    for (const p of men) if (on[p.id] && lengths(game.season, p).includes(y as 1 | 2 | 3)) { ny[p.id] = y; delete nw[p.id] }
    setYears(ny); setWages(nw)
  }

  const send = () => {
    const out = bulkRenew(game, picks)
    if (!out) return
    const nextOn = { ...on }, nextW = { ...wages }
    for (const r of out) {
      noteUse('renew')
      nextOn[r.id] = false
      if (r.counter) nextW[r.id] = String(r.counter)
    }
    setReplies({ ...replies, ...Object.fromEntries(out.map(r => [r.id, r])) })
    setOn(nextOn); setWages(nextW)
    touch(); void persist()
  }

  return (
    <Veil onClose={onClose} boxClassName="modal bulk-sheet">
      <div className="grab" />
      <SectionTitle>{t('bulk.title')}</SectionTitle>
      <div className="bulk-sub">{t('bulk.sub')}</div>
      <div className="bulk-all">
        <span>{t('bulk.allLength')}</span>
        {FREE_TERMS.map(y => (
          <button key={y} type="button" className="btn ghost tiny" disabled={!picks.length} onClick={() => setAll(y)}>{t('player.faYears', { n: y })}</button>
        ))}
      </div>
      <div className="bulk-list">
        {men.map(p => {
          const block = replies[p.id] ? null : renewBlock(game, p)
          const r = replies[p.id]
          const ticked = !!on[p.id] && open(p)
          return (
            <div className="bulk-row" key={p.id} data-bulk={p.id}>
              <label className="bulk-who">
                <input type="checkbox" checked={ticked} disabled={!open(p)} onChange={() => setOn({ ...on, [p.id]: !on[p.id] })} />
                <PosBadge pos={p.pos} />
                <span><b>{p.name}</b><small>{r?.ok ? t('player.heIsOn', { wage: fmtWage(p.wage), year: String(contractYear(p.contractEnds)) })
                  : t('bulk.now', { now: fmtWage(p.wage), asks: fmtWage(asks(p)) })}</small></span>
              </label>
              {ticked && (
                <div className="bulk-terms">
                  <label><span>{t('bulk.length')}</span>
                  <select className="inline-input" aria-label={`${p.name}: ${t('bulk.length')}`} value={yearsOf(p)}
                    onChange={e => {
                      // a new length is a new asking figure, as on his page
                      setYears({ ...years, [p.id]: Number(e.target.value) })
                      const nw = { ...wages }; delete nw[p.id]; setWages(nw)
                    }}>
                    {lengths(game.season, p).map(y => <option key={y} value={y}>{t('player.faYears', { n: y })}</option>)}
                  </select></label>
                  <label><span>{t('bulk.wage')}</span>
                  <input className="inline-input" type="text" inputMode="numeric" aria-label={`${p.name}: ${t('bulk.wage')}`}
                    value={wages[p.id] ?? String(asks(p))}
                    onChange={e => setWages({ ...wages, [p.id]: e.target.value.replace(/[^0-9]/g, '') })} /></label>
                </div>
              )}
              {(r || block) && <div className={`meta bulk-said${r?.ok ? ' ok' : ''}`}>{r ? r.msg : block}</div>}
            </div>
          )
        })}
      </div>
      <div className="bulk-foot">
        <div className={`bulk-room${sum.blocked ? ' bad' : ''}`} data-bulk-room aria-live="polite">
          <span>{t('bulk.room')}</span>
          <b>{limited ? `${fmtWage(shownRoom)}${t('common.perWeek')}` : t('finances.noLimit')}</b>
          {picks.length > 0 && <small>{t('bulk.adds', { amount: fmtWage(sum.adds) })}</small>}
        </div>
        {sum.blocked && <div className="meta bulk-warn">{sum.cap ?? t('bulk.over', { amount: fmtWage(-sum.roomAfter) })}</div>}
        <div className="btn-row">
          <button className="btn ghost" onClick={onClose}>{t('bulk.close')}</button>
          <button className="btn gold" style={{ flex: 2 }} disabled={!picks.length || sum.blocked || empty} onClick={send}>
            {t('bulk.offer', { n: picks.length })}
          </button>
        </div>
      </div>
    </Veil>
  )
}
