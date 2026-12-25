import { useState } from 'react'
import { useStore } from '../../store'
import { STAFF_INFO, fmtMoney, fmtWage, injuryDesc, type TrainLoad, type TrainingFocus, weeksBetween100 } from '../../game/model'
import { activeRetrains, askedToStop, loadOf, oddsWord, pushOnRetrain, retrainProgress, stopRetrain } from '../../game/retrain'
import { noteUse } from '../../game/usage'
import { BADGE_COL, EXAM_PASS_PCT, badgeLabel, appointBlock, appointStaff, backroomFund, courseBlock, courseFee, sackCost, sackStaff, sendToCourse, staffCandidates, staffInterest, type StaffRole } from '../../game/staff'
import DevelopmentPanel from './DevelopmentPanel'
import { Flag } from '../flags'
import { SectionTitle, TwoStep } from '../components'
import { t } from '../../game/i18n'
import { Glyph } from '../glyphs'
import { acc } from '../accent'
import { planOpen, planThisSeason } from '../../game/preseasonplan'
import { PreseasonPlan } from '../PreseasonPlan'
import { CampFocus } from '../CampFocus'
import { R2 } from '../../game/release2'
import { NatStaffCard } from '../NatStaff'
import { campWindow } from '../../game/country'
import { campFocus } from '../../game/natcamp'

/* keys, not words - see docs/i18n.md */
const FOCUSES: { id: TrainingFocus; name: string; desc: string }[] = [
  { id: 'balanced', name: 'training.focusBalanced', desc: 'training.focusBalancedDesc' },
  { id: 'scrum', name: 'training.focusScrum', desc: 'training.focusScrumDesc' },
  { id: 'lineout', name: 'training.focusLineout', desc: 'training.focusLineoutDesc' },
  { id: 'attack', name: 'training.focusAttack', desc: 'training.focusAttackDesc' },
  { id: 'defence', name: 'training.focusDefence', desc: 'training.focusDefenceDesc' },
  { id: 'fitness', name: 'training.focusFitness', desc: 'training.focusFitnessDesc' },
  { id: 'kicking', name: 'training.focusKicking', desc: 'training.focusKickingDesc' },
]

const LOADS: { id: TrainLoad; name: string; desc: string }[] = [
  { id: 'light', name: 'training.loadLight', desc: 'training.loadLightDesc' },
  { id: 'normal', name: 'training.loadNormal', desc: 'training.loadNormalDesc' },
  { id: 'hard', name: 'training.loadHard', desc: 'training.loadHardDesc' },
]
/** the words for the load and for Balanced as release2 trainBalance plays them:
 *  a load is also the side's edge on the day, and Balanced moves nothing */
const tb = (k: string) => (R2.trainBalance && TB_KEYS.has(k) ? `${k}2` : k)
const TB_KEYS = new Set(['training.loadSub', 'training.loadLightDesc', 'training.loadHardDesc', 'training.focusBalancedDesc'])

/** Who is learning a new shirt, how far along, and the coaches' read (retrain.ts). */
function RetrainPanel() {
  const game = useStore(s => s.game)!
  const touch = useStore(s => s.touch)
  const list = activeRetrains(game)
  return <>
    <SectionTitle sub={t('training.retrainSub')}>{t('training.retrainTitle')}</SectionTitle>
    {list.length === 0 ? <div className="meta muted" style={{ padding: '0 14px' }}>{t('training.retrainNone')}</div> : (
      <div className="retrain-list">
        {list.map(r => {
          const p = game.players[r.id]
          if (!p) return null
          const { done, of } = retrainProgress(game, r)
          return (
            <div key={r.id} className="card retrain-row">
              <b>{p.name}</b>
              <div className="meta">{t('training.retrainProgress', { pos_k: `pos.${r.to}`, done, of })} · {t(oddsWord(r.odds))}</div>
              {askedToStop(r) && <div className="meta">{t('training.retrainAsked', { player: p.name })}</div>}
              <button className="btn ghost" onClick={() => { stopRetrain(game, r.id); touch() }}>{t('training.retrainStop')}</button>
              {askedToStop(r) && <button className="btn ghost" onClick={() => { pushOnRetrain(game, r.id); touch() }}>{t('training.retrainPushOn')}</button>}
            </div>
          )
        })}
      </div>
    )}
  </>
}

export default function Training() {
  const game = useStore(s => s.game)!
  const touch = useStore(s => s.touch)
  const club = game.clubs[game.userClubId]
  // the Season plan tab is there from the last game of a season to the first
  // league match of the next (1.9.14, preseasonplan.ts planOpen)
  const planTab = planOpen(game)
  // the Country tab: there while he also coaches a country (1.9.14, natcamp.ts)
  const campTab = !!game.natTeam
  const [ttab, setTtab] = useState<'training' | 'staff' | 'cond' | 'plan' | 'camp'>('training')
  const tab = (ttab === 'plan' && !planTab) || (ttab === 'camp' && !campTab) ? 'training' : ttab
  const players = club.players.map(id => game.players[id]).filter(Boolean)
    .sort((a, b) => a.cond - b.cond)

  return (
    <>
      <div className="tab-bar">
        <button className={tab === 'training' ? 'active' : ''} onClick={() => setTtab('training')}>{t('training.tabTraining')}</button>
        <button className={tab === 'staff' ? 'active' : ''} onClick={() => setTtab('staff')}>{t('training.tabStaff')}</button>
        <button className={tab === 'cond' ? 'active' : ''} onClick={() => setTtab('cond')}>{t('training.tabCondition')}</button>
        {planTab && (
          <button className={tab === 'plan' ? 'active' : ''} data-tab="plan" onClick={() => setTtab('plan')}>
            {t('preplan.title')}{!planThisSeason(game) && <span aria-hidden style={{ color: 'var(--gold)', marginLeft: 4 }}>•</span>}
          </button>
        )}
        {campTab && (
          <button className={tab === 'camp' ? 'active' : ''} data-tab="camp" onClick={() => setTtab('camp')}>
            {t('camp.tab')}{campWindow(game) && !campFocus(game) && <span aria-hidden style={{ color: 'var(--gold)', marginLeft: 4 }}>•</span>}
          </button>
        )}
      </div>
      {tab === 'plan' && <div style={{ padding: '12px 14px 0' }}><PreseasonPlan /></div>}
      {tab === 'camp' && <div style={{ padding: '12px 14px 0' }}><CampFocus /><NatStaffCard /></div>}
      {tab === 'training' && <>
      {/* UNIT SESSIONS (1.9.18). A player asked to split the squad into
          training groups; the owner chose forwards and backs. One button
          splits the session, and the split is two rows of chips, because two
          more lists of seven would have doubled a page the scroll audit
          already watches. */}
      <SectionTitle sub={t('training.weeklyFocusSub')} right={
        <button className="btn ghost tiny" data-unit-toggle aria-pressed={!!game.unitFocus}
          onClick={() => {
            noteUse('training')
            // splitting starts both units on what the squad was doing; joining
            // goes back to the forwards' session, so neither tap changes the
            // work until the manager chooses to
            if (game.unitFocus) { game.training = game.unitFocus.fwd; game.unitFocus = undefined }
            else game.unitFocus = { fwd: game.training, bck: game.training }
            touch()
          }}>{t(game.unitFocus ? 'training.unitOff' : 'training.unitOn')}</button>
      }>{t('training.weeklyFocus')}</SectionTitle>
      {game.unitFocus && (
        <div data-unit-sessions>
          {(['fwd', 'bck'] as const).map(u => (
            <div key={u}>
              <div className="fact-label" style={{ padding: '6px 16px 0' }}>{t(u === 'fwd' ? 'training.unitFwd' : 'training.unitBck')}</div>
              <div className="preset-row" role="radiogroup" aria-label={t(u === 'fwd' ? 'training.unitFwd' : 'training.unitBck')} style={{ padding: '0 16px 4px' }}>
                {FOCUSES.map(f => (
                  <button key={f.id} type="button" className={`preset-chip${game.unitFocus![u] === f.id ? ' on' : ''}`} role="radio"
                    aria-checked={game.unitFocus![u] === f.id} data-unit={u} data-focus={f.id}
                    onClick={() => { if (game.unitFocus![u] !== f.id) noteUse('training'); game.unitFocus = { ...game.unitFocus!, [u]: f.id }; touch() }}>
                    {t(f.name)}
                  </button>
                ))}
              </div>
              <div className="meta muted" style={{ padding: '0 16px' }}>{t(tb(FOCUSES.find(f => f.id === game.unitFocus![u])!.desc))}</div>
            </div>
          ))}
          <div className="meta muted" data-unit-rule style={{ padding: '8px 16px 0' }}>{t('training.unitRule')}</div>
        </div>
      )}
      {!game.unitFocus && <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: 4, padding: '0 14px' }}>
        {FOCUSES.map(f => (
          <button key={f.id} className={`club-pick${game.training === f.id ? ' sel' : ''}`} style={{ margin: 0 }}
            onClick={() => { if (game.training !== f.id) noteUse('training'); game.training = f.id; touch() }}>
            <span style={{ fontSize: '1rem' }}>{game.training === f.id ? '●' : '○'}</span>
            {/* the line under its name, both on one left edge (Craig, 23 Dec: alignment) */}
            <span style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
              <span className="cname" style={{ display: 'block' }}>{t(f.name)}</span>
              <span className="muted" style={{ display: 'block', fontSize: '0.6875rem' }}>{t(tb(f.desc))}</span>
            </span>
          </button>
        ))}
      </div>}
      {/* THE LOAD (1.9.10, retrain.ts): the trade the focus never had */}
      <SectionTitle sub={t(tb('training.loadSub'))}>{t('training.loadTitle')}</SectionTitle>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: 4, padding: '0 14px' }}>
        {LOADS.map(l => (
          <button key={l.id} className={`club-pick${loadOf(game) === l.id ? ' sel' : ''}`} style={{ margin: 0 }}
            onClick={() => { if (loadOf(game) !== l.id) noteUse('training'); game.trainLoad = l.id; touch() }}>
            <span style={{ fontSize: '1rem' }}>{loadOf(game) === l.id ? '●' : '○'}</span>
            <span style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
              <span className="cname" style={{ display: 'block' }}>{t(l.name)}</span>
              <span className="muted" style={{ display: 'block', fontSize: '0.6875rem' }}>{t(tb(l.desc))}</span>
            </span>
          </button>
        ))}
      </div>
      {game.trainLog && (
        <div className="meta muted train-log" style={{ padding: '6px 14px 0' }}>
          {t('training.lastWeek', { load_k: LOADS.find(l => l.id === game.trainLog!.load)!.name, pts: game.trainLog.pts, inj: game.trainLog.inj })}
        </div>
      )}
      <RetrainPanel />
      {/* every player who qualifies, not the ten or twelve the chips used to
          show (owner, 1.8.0); the rules live in game/development.ts */}
      <DevelopmentPanel />
      </>}
      {tab === 'staff' && <StaffPanel />}
      {tab === 'cond' && <>
      <SectionTitle sub={t('training.conditionReportSub')}>{t('training.conditionReport')}</SectionTitle>
      <div className="tblwrap"><table className="dtable">
        <thead><tr><th>{t('squad.colName')}</th><th className="num">{t('training.colFitness')}</th><th className="num">{t('training.colSharpness')}</th><th>{t('training.colStatus')}</th></tr></thead>
        <tbody>
          {players.map(p => (
            <tr key={p.id}>
              <td className="name">{p.name}</td>
              <td className="num" style={{ color: p.cond < 70 ? 'var(--text-negative)' : undefined }}>{Math.round(p.cond)}%</td>
              <td className="num">{Math.round(p.sharp)}%</td>
              <td className="muted" style={{ whiteSpace: 'normal', lineHeight: 1.2 }}>{p.injury ? t('training.statusInjured', { desc: injuryDesc(p.injury), n: Math.max(1, p.injury.until - game.week) })
                : p.natSquad ? t('training.statusIntl') : p.bans > 0 ? t('training.statusBanned', { n: p.bans }) : t('training.statusAvailable')}</td>
            </tr>
          ))}
        </tbody>
      </table></div>
      </>}
      <div className="spacer" />
    </>
  )
}


/**
 * The coaching department as people: a named man with a badge in every job,
 * a market of candidates, and courses that can be failed (8-batch feedback).
 */
function StaffPanel() {
  const game = useStore(s => s.game)!
  const touch = useStore(s => s.touch)
  const [open, setOpen] = useState<StaffRole | null>(null)
  // THE ANSWER BELONGS TO THE ROLE THAT WAS TAPPED, NOT TO THE PAGE.
  //
  // This was a single string rendered in a banner at the top of the panel, and
  // that one detail is the whole of the user's bug report: "ive tried to hire a
  // coach who is keen but no matter what I press when in market he won't sign
  // and no reason". There always WAS a reason - the eighth role card is simply
  // 786px below the banner that carried it (measured by hireprobe), so on a
  // phone the reply to your tap rendered off the top of the screen while the
  // market collapsed underneath your thumb. Keying it by role puts the sentence
  // on the card that produced it, where it is read.
  const [msg, setMsg] = useState<{ role: StaffRole; text: string } | null>(null)
  const abs = game.season * 100 + game.week
  const roles = Object.keys(STAFF_INFO) as StaffRole[]
  return (
    <>
      <SectionTitle sub={t('training.backroomStaffSub', { pct: EXAM_PASS_PCT })}>{t('training.backroomStaff')}</SectionTitle>
      {/* THE BOARD'S FUND, IF THERE IS ONE (boardroom.ts). It is spent before
          the club's own balance, so without a line here a manager would see
          a coach he could not afford last week become affordable and have no
          idea why. Shown only when there is something in it. */}
      {backroomFund(game) > 0 && (
        <div className="card" style={{ padding: '7px 10px', marginBottom: 6, ...acc('var(--gold)') }}>
          <div className="fact-label">{t('training.boardFund')}</div>
          <div style={{ fontWeight: 700, color: 'var(--gold)' }}>{fmtMoney(backroomFund(game))}</div>
        </div>
      )}
      {/* the page's 12px gutter: the cards ran edge to edge of the glass
          (UI QA, 1.8.0) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(330px, 100%), 1fr))', gap: 6, padding: '0 12px' }}>
        {roles.map(role => {
          const info = STAFF_INFO[role]
          const p = game.staffPeople?.[role]
          const cands = open === role ? staffCandidates(game, role) : []
          const weeksLeft = p?.course ? Math.max(1, weeksBetween100(p.course.done, abs)) : 0
          // why the two buttons on this card would refuse, and what the last
          // tap on it said - both belong to the card, not to the page
          const courseNo = p ? courseBlock(game, role) : null
          const said = msg?.role === role ? msg.text : null
          return (
            <div className="card" key={role} style={{ margin: 0, padding: '8px 10px' }}>
              {/* A STAFF CARD IS THREE SHORT LINES (1.9.16). Owner: "backroom
                  staff, far too much space". The three buttons were stacked
                  down the right edge, 136px of card for two lines of words, so
                  eight posts took three screens. The role and what he costs
                  share a line, his name has the next one to itself and is cut
                  with an ellipsis if it is long, and the buttons sit side by
                  side underneath (.staff-card, 14-club.css). */}
              <div className="staff-card">
                <div className="staff-info">
                  <div className="staff-top">
                    <span className="fact-label">{t(info.name)}</span>
                    {p && <span className="meta staff-cost">
                      {t('training.staffLine', { age: p.age, wage: fmtWage(p.wage) })}
                      {(p.passed ?? 0) > 0 ? t(p.passed === 1 ? 'training.badgeHere' : 'training.badgesHere', { n: p.passed ?? 0 }) : ''}
                    </span>}
                  </div>
                  {p ? (
                    <>
                      <h3 className="staff-name">
                        <Flag code={p.nat} /> <span className="nm">{p.name}</span> <b style={{ color: BADGE_COL[p.tier], fontSize: '0.75rem' }}>{badgeLabel(p.tier).toUpperCase()}</b>
                      </h3>
                      {p.course && <div className="meta" style={{ fontSize: '0.6875rem', color: 'var(--gold)', fontWeight: 700 }}>
                        {t(weeksLeft === 1 ? 'training.onCourseOne' : 'training.onCourse', { badge: badgeLabel(p.course.toTier).toLowerCase(), n: weeksLeft })}
                      </div>}
                      {!p.course && (p.retakeAt ?? 0) > abs && (
                        <div className="meta" style={{ fontSize: '0.6875rem', color: 'var(--danger)' }}>
                          {t(weeksBetween100(p.retakeAt!, abs) === 1 ? 'training.failedRetakeOne' : 'training.failedRetake', { g: p.g ?? 'm', n: weeksBetween100(p.retakeAt!, abs) })}
                        </div>
                      )}
                    </>
                  ) : (
                    <>
                      <h3 style={{ fontSize: '0.875rem', margin: 0, opacity: .75 }}>{t('training.vacant')}</h3>
                      <div className="meta" style={{ fontSize: '0.6875rem' }}>{t(info.desc)}</div>
                    </>
                  )}
                </div>
                <div className="staff-acts">
                  {/* the seat can be emptied without a replacement lined up
                      (owner, v1.2.7): eight weeks of his wage, asked twice */}
                  {p && !p.course && (
                    <TwoStep className="btn ghost" style={{ padding: '4px 8px', fontSize: '0.6875rem', lineHeight: 1.25, minHeight: 40 }}
                      label={t('training.sack')} confirm={t('training.sackConfirm', { g: p.g ?? 'm', cost: fmtMoney(sackCost(game, role)) })}
                      title={t('training.sackTitle', { g: p.g ?? 'm', cost: fmtMoney(sackCost(game, role)) })}
                      onConfirm={() => { setMsg({ role, text: sackStaff(game, role) }); touch() }} />
                  )}
                  {p && p.tier < 3 && !p.course && (p.retakeAt ?? 0) <= abs && (
                    <button className="btn gold" style={{ padding: '4px 8px', fontSize: '0.6875rem', lineHeight: 1.25, minHeight: 40 }}
                      disabled={!!courseNo} title={courseNo?.long}
                      onClick={() => { setMsg({ role, text: sendToCourse(game, role) }); touch() }}>
                      {t('training.assess')} <span style={{ fontSize: '0.6875rem', fontWeight: 600 }}>{fmtMoney(courseFee(p.tier))}</span>
                    </button>
                  )}
                  <button className="btn ghost" style={{ padding: '4px 8px', fontSize: '0.6875rem' }}
                    onClick={() => { setOpen(open === role ? null : role); setMsg(null) }}>
                    {t(open === role ? 'training.close' : p ? 'training.market' : 'training.candidates')}
                  </button>
                </div>
              </div>
              {/* THE REASON THE BUTTON IS GREY, under the button. A disabled
                  control with nothing next to it is the same bug in a new
                  costume: the manager still cannot tell whether the game is
                  broken or he is skint. */}
              {courseNo && p && p.tier < 3 && !p.course && (p.retakeAt ?? 0) <= abs && (
                <div className="meta" style={{ fontSize: '0.6875rem', color: 'var(--danger)', fontWeight: 600, marginTop: 3 }}>
                  <Glyph name="academy" /> {courseNo.short}
                </div>
              )}
              {said && (
                <div className="meta" style={{ fontSize: '0.75rem', fontWeight: 600, marginTop: 4, paddingTop: 4, borderTop: '1px solid var(--border)' }}>
                  {said}
                </div>
              )}
              {open === role && cands.map((c, i) => {
                const keen = staffInterest(game, c)
                // one predicate, shared with appointStaff (game/staff.ts)
                const no = appointBlock(game, c)
                return (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, borderTop: '1px solid var(--border)', paddingTop: 5, marginTop: 5 }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: '0.8125rem', fontWeight: 700 }}>
                        <Flag code={c.nat} /> {c.name} <span style={{ color: BADGE_COL[c.tier], fontSize: '0.6875rem' }}>{badgeLabel(c.tier).toUpperCase()}</span>
                      </div>
                      <div className="meta" style={{ fontSize: '0.6875rem' }}>
                        {t('training.candLine', { age: c.age, wage: fmtWage(c.wage), fee: fmtMoney(c.fee) })}
                      </div>
                      {/* the money truth, on his row, before the tap - this is
                          the line the user went looking for and never found */}
                      {no && (
                        <div className="meta" style={{ fontSize: '0.6875rem', color: 'var(--danger)', fontWeight: 700 }}>
                          {no.short}
                        </div>
                      )}
                    </div>
                    <span className="meta" style={{ fontSize: '0.6875rem', color: keen === 'keen' ? 'var(--text-positive)' : keen === 'persuadable' ? 'var(--border-strong)' : 'var(--text-negative)', fontWeight: 700, flexShrink: 0 }}>
                      {t(keen === 'keen' ? 'training.keen' : keen === 'persuadable' ? 'training.listening' : 'training.notInterested')}
                    </span>
                    {(() => {
                      const hire = () => { setMsg({ role, text: appointStaff(game, role, i) }); setOpen(null); touch() }
                      const look = { padding: '4px 9px', fontSize: '0.6875rem', flexShrink: 0 }
                      // over a sitting man it takes two taps, and the second says who leaves
                      return p ? (
                        <TwoStep className="btn" style={look} disabled={!!no} title={no?.long}
                          label={t('training.appoint')} confirm={t('training.appointConfirm', { name: p.name })} onConfirm={hire} />
                      ) : (
                        <button className="btn" style={look} disabled={!!no} title={no?.long} onClick={hire}>{t('training.appoint')}</button>
                      )
                    })()}
                  </div>
                )
              })}
            </div>
          )
        })}
      </div>
      <div className="spacer" />
    </>
  )
}
