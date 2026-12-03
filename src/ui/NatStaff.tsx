import { useState } from 'react'
import { useStore } from '../store'
import { t } from '../game/i18n'
import { nationName } from '../game/nations'
import { deskNat } from '../game/country'
import { NAT_POSTS, appointNatCoach, natStaffBlock, natStaffCandidates, natStaffOf, type NatPost } from '../game/natstaff'
import { Flag } from './flags'
import { acc } from './accent'

/**
 * THE NATIONAL COACHING TEAM (1.9.19, natstaff.ts). A player coaching South
 * Africa: "I don't think you can hire coaches". Three assistants the union
 * pays for, each with a badge that lifts his part of the side's game in every
 * Test. One post open at a time: three names, a reason on any that will not
 * come, and one change a post a season.
 */
export function NatStaffCard() {
  const game = useStore(s => s.game)
  const touch = useStore(s => s.touch)
  useStore(s => s.tick)
  const [open, setOpen] = useState<NatPost | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  // the tour has its own coaching team (TourOffice): this is his country's
  if (!game?.natTeam || deskNat(game) === 'LIO') return null
  const staff = natStaffOf(game)
  if (!staff) return null
  const nat = staff.nat
  return (
    <div className="card preplan" data-nat-staff style={{ ...acc('var(--primary)'), marginTop: 10 }}>
      <h3><Flag code={nat} size={16} /> {t('camp.staffTitle', { nat: nationName(nat) })}</h3>
      <div className="meta">{t('camp.staffSub')}</div>
      {NAT_POSTS.map(post => {
        const c = staff.posts[post]
        const changed = staff.changed?.[post] === game.season
        return (
          <div key={post} data-nat-post={post} style={{ borderTop: '1px solid var(--border)', padding: '8px 0', marginTop: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <div style={{ minWidth: 0 }}>
                <div className="fact-label">{t(`camp.post_${post}`)}</div>
                <div style={{ fontSize: '0.875rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  <b>{c?.name}</b> <span className="muted">· {t(`staff.badge${c?.tier ?? 2}`)}</span>
                </div>
                <div className="meta" style={{ fontSize: '0.6875rem' }}>{t(`camp.staffFx${c?.tier ?? 2}`)}</div>
              </div>
              {!changed && (
                <button type="button" className="btn ghost" data-nat-change={post} aria-expanded={open === post}
                  style={{ padding: '5px 10px', fontSize: '0.75rem', minHeight: 44, flexShrink: 0 }}
                  onClick={() => { setOpen(open === post ? null : post); setMsg(null) }}>
                  {t(open === post ? 'camp.staffClose' : 'camp.staffChange')}
                </button>
              )}
            </div>
            {changed && <div className="meta" style={{ fontSize: '0.6875rem', fontWeight: 700 }}>{t('camp.staffBlockSeason')}</div>}
            {open === post && !changed && (
              <div style={{ marginTop: 6 }}>
                {natStaffCandidates(game, post).map((cand, i) => {
                  const block = natStaffBlock(game, post, cand)
                  return (
                    <div key={i} data-nat-cand={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: '6px 0', borderTop: '1px solid var(--border)' }}>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: '0.8125rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          <Flag code={cand.nat} size={14} /> <b>{cand.name}</b> <span className="muted">· {cand.age} · {t(`staff.badge${cand.tier}`)}</span>
                        </div>
                        <div className="meta" style={{ fontSize: '0.6875rem' }}>{block ?? t(`camp.staffFx${cand.tier}`)}</div>
                      </div>
                      <button type="button" className="btn gold" disabled={!!block}
                        style={{ padding: '5px 10px', fontSize: '0.75rem', minHeight: 44, flexShrink: 0 }}
                        onClick={() => { setMsg(appointNatCoach(game, post, i)); setOpen(null); touch() }}>
                        {t('camp.staffAppoint')}
                      </button>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )
      })}
      {msg && <div className="meta" style={{ marginTop: 6, fontWeight: 700, color: 'var(--gold)' }}>{msg}</div>}
    </div>
  )
}
