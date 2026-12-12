import { useState } from 'react'
import { useStore } from '../../store'
import { STAFF_INFO, fmtMoney, fmtWage, injuryDesc, type TrainLoad, type TrainingFocus, weeksBetween100 } from '../../game/model'
import { activeRetrains, loadOf, oddsWord, retrainProgress, stopRetrain } from '../../game/retrain'
import { noteUse } from '../../game/usage'
import { badgeLabel, appointBlock, appointStaff, backroomFund, courseBlock, courseFee, sackCost, sackStaff, sendToCourse, staffCandidates, staffInterest, type StaffRole } from '../../game/staff'
import DevelopmentPanel from './DevelopmentPanel'
import { Flag } from '../flags'
import { TwoStep } from '../components'
import '../styles/s9-common.css'
import '../styles/s9-training.css'
import { Choices, Line, Notes, Pips, Reading, ReadingRow, Section, Sheet } from '../kit/index'
import { t } from '../../game/i18n'
import { Glyph } from '../glyphs'
import { planOpen, planThisSeason } from '../../game/preseasonplan'
import { PreseasonPlan } from '../PreseasonPlan'
import { CampFocus } from '../CampFocus'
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

/** the mark each focus wears on the board */
const FOCUS_MARK: Record<TrainingFocus, string> = { balanced: 'scales', scrum: 'tight', lineout: 'target', attack: 'attack', defence: 'wall', fitness: 'gym', kicking: 'kicking' }

const LOADS: { id: TrainLoad; name: string; desc: string }[] = [
  { id: 'light', name: 'training.loadLight', desc: 'training.loadLightDesc' },
  { id: 'normal', name: 'training.loadNormal', desc: 'training.loadNormalDesc' },
  { id: 'hard', name: 'training.loadHard', desc: 'training.loadHardDesc' },
]

/** Who is learning a new shirt, how far along, and the coaches' read
 *  (retrain.ts). A row a man: his name, the progress and the odds under it,
 *  Stop as a word on the right. */
function RetrainPanel() {
  const game = useStore(s => s.game)!
  const touch = useStore(s => s.touch)
  const list = activeRetrains(game)
  return (
    <Section className="ln-group tr9-retrain" title={t('training.retrainTitle')}>
      {list.length === 0 ? <div className="tr9-none">{t('training.retrainNone')}</div> : (
        <div className="retrain-list">
          {list.map(r => {
            const p = game.players[r.id]
            if (!p) return null
            const { done, of } = retrainProgress(game, r)
            return (
              <div key={r.id} className="retrain-row tr9-row">
                <span className="tr9-text">
                  <b className="tr9-name">{p.name}</b>
                  <span className="tr9-sub">{t('training.retrainProgress', { pos_k: `pos.${r.to}`, done, of })} · {t(oddsWord(r.odds))}</span>
                </span>
                <button className="btn ghost tr9-act" onClick={() => { stopRetrain(game, r.id); touch() }}>{t('training.retrainStop')}</button>
              </div>
            )
          })}
        </div>
      )}
    </Section>
  )
}

/** The three bars of a training load, one to three lit (a small drawing). */
function LoadBars({ n }: { n: number }) {
  return <span className="tr9-bars" aria-hidden="true">{[0, 1, 2].map(k => <i key={k} className={k <= n ? 'on' : ''} />)}</span>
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
  // the lead's two rings: the senior squad's legs and edge, injured men left out
  const seniors = players.filter(p => !p.acad && !p.injury)
  const avgFit = seniors.length ? seniors.reduce((n, p) => n + p.cond, 0) / seniors.length : 0
  const avgSharp = seniors.length ? seniors.reduce((n, p) => n + p.sharp, 0) / seniors.length : 0
  const load = loadOf(game)

  /** one row of the seven focuses: a mark and a name each, the chosen one lit */
  const focusRow = (cur: TrainingFocus, pick: (f: TrainingFocus) => void, label: string, unit?: 'fwd' | 'bck') => (
    <Choices cols={4} className="tr9-focus" role="radiogroup" aria-label={label}>
      {FOCUSES.map(f => (
        <button key={f.id} type="button" role="radio" aria-checked={cur === f.id} className={`ln-choice tr9-choice${cur === f.id ? ' sel' : ''}`}
          data-unit={unit} data-focus={f.id} onClick={() => pick(f.id)}>
          <span className="tr9-ico" aria-hidden="true"><Glyph name={FOCUS_MARK[f.id]} /></span>
          <b>{t(f.name)}</b>
        </button>
      ))}
    </Choices>
  )

  return (
    <>
      <div className="tab-bar seg9">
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
      {tab === 'plan' && <div style={{ paddingTop: 4 }}><PreseasonPlan /></div>}
      {tab === 'camp' && <div style={{ padding: '12px 14px 0' }}><CampFocus /><NatStaffCard /></div>}
      {tab === 'training' && (
        /* THE WEEK ON ONE SHEET (2.0, the approved menu look): the squad's
           legs as two readings, then the focus as a board of seven marks, the
           load as three small drawings, who is retraining, and the
           development lists. No boxes: space and the group labels do the
           grouping; what each part means is behind its "?". */
        <Sheet className="tr9-sheet ln" data-tr="training">
          <Section className="tr9-lead">
            {/* the squad's legs as two plain readings (12 Dec, fix 2: they
                were rings); fitness keeps the one thin bar */}
            <ReadingRow cols={2}>
              <Reading value={Math.round(avgFit)} bar={avgFit} label={t('training.colFitness')} tone={avgFit < 70 ? 'danger' : avgFit < 85 ? 'gold' : 'action'} />
              <Reading value={Math.round(avgSharp)} label={t('training.colSharpness')} tone={avgSharp < 70 ? 'danger' : avgSharp < 85 ? 'gold' : 'action'} />
            </ReadingRow>
            {/* last week's session as a line under the rings, not two
                figures beside them (12 Dec, fix 1) */}
            {game.trainLog && (
              <div className="tr9-log" data-tr-log>
                {t('training.lastWeek', { load_k: LOADS.find(l => l.id === game.trainLog!.load)?.name ?? 'training.loadNormal', pts: game.trainLog.pts, inj: game.trainLog.inj })}
              </div>
            )}
          </Section>
          {/* UNIT SESSIONS (1.9.18): one word at the heading's right splits
              the session into forwards and backs, each with its own board */}
          <Section className="ln-group" title={t('training.weeklyFocus')} help="training.focus" right={
            <button className="tr9-split" data-unit-toggle aria-pressed={!!game.unitFocus}
              onClick={() => {
                noteUse('training')
                // splitting starts both units on what the squad was doing; joining
                // goes back to the forwards' session, so neither tap changes the
                // work until the manager chooses to
                if (game.unitFocus) { game.training = game.unitFocus.fwd; game.unitFocus = undefined }
                else game.unitFocus = { fwd: game.training, bck: game.training }
                touch()
              }}>{t(game.unitFocus ? 'training.unitOff' : 'training.unitOn')}</button>
          }>
            {game.unitFocus ? (
              <div data-unit-sessions>
                {(['fwd', 'bck'] as const).map(u => {
                  const label = t(u === 'fwd' ? 'training.unitFwd' : 'training.unitBck')
                  const cur = game.unitFocus![u]
                  return (
                    <div key={u} className="tr9-unit">
                      <div className="tr9-unit-l">{label}</div>
                      {focusRow(cur, f => { if (game.unitFocus![u] !== f) noteUse('training'); game.unitFocus = { ...game.unitFocus!, [u]: f }; touch() }, label, u)}
                      <Line>{t(FOCUSES.find(f => f.id === cur)!.desc)}</Line>
                    </div>
                  )
                })}
              </div>
            ) : <>
              {focusRow(game.training, f => { if (game.training !== f) noteUse('training'); game.training = f; touch() }, t('training.weeklyFocus'))}
              <Line>{t(FOCUSES.find(f => f.id === game.training)!.desc)}</Line>
            </>}
          </Section>
          {/* THE LOAD (1.9.10, retrain.ts): the trade the focus never had,
              as one, two or three bars */}
          <Section className="ln-group" title={t('training.loadTitle')} help="training.load">
            <Choices cols={3} className="tr9-load" role="radiogroup" aria-label={t('training.loadTitle')}>
              {LOADS.map((l, i) => (
                <button key={l.id} type="button" role="radio" aria-checked={load === l.id} data-load={l.id}
                  className={`ln-choice tr9-choice${load === l.id ? ' sel' : ''}${i === 2 ? ' hard' : ''}`}
                  onClick={() => { if (load !== l.id) noteUse('training'); game.trainLoad = l.id; touch() }}>
                  <LoadBars n={i} />
                  <b>{t(l.name)}</b>
                </button>
              ))}
            </Choices>
            <Line>{t(LOADS.find(l => l.id === load)!.desc)}</Line>
          </Section>
          <RetrainPanel />
          {/* every player who qualifies, not the ten or twelve the chips used to
              show (owner, 1.8.0); the rules live in game/development.ts */}
          <DevelopmentPanel />
          <Notes>
            <p><b>{t('training.retrainTitle')}.</b> {cap(t('training.retrainSub'))}.</p>
          </Notes>
        </Sheet>
      )}
      {tab === 'staff' && <StaffPanel />}
      {tab === 'cond' && (
        /* THE CONDITION REPORT AS A LIST (2.0): worst first, one line a man
           at the team sheet's density (Craig, 10 Dec: "tighter like other
           pages. More of a list"): his name, what is wrong with him after it
           when something is, and the two figures on the right */
        <Sheet className="tr9-sheet ln" data-tr="cond">
          {/* no heading: it would only say the tab's name again; the order
              ("worst first") heads the names column */}
          <Section className="tr9-condsec">
            <div className="tr9-cond" role="table" aria-label={t('training.conditionReport')}>
              <div className="tr9-row tr9-cond-h" role="row">
                <span className="tr9-text" role="columnheader" aria-label={t('squad.colName')}>{cap(t('training.conditionReportSub'))}</span>
                <span className="tr9-fig" role="columnheader">{t('training.colFitness')}</span>
                <span className="tr9-fig" role="columnheader">{t('training.colSharpness')}</span>
              </div>
              {players.map(p => {
                // "Available" on every other row was noise: as on the team
                // sheet, a status is written only when something is wrong
                const status = p.injury ? t('training.statusInjured', { desc: injuryDesc(p.injury), n: Math.max(1, p.injury.until - game.week) })
                  : p.natSquad ? t('training.statusIntl') : p.bans > 0 ? t('training.statusBanned', { n: p.bans }) : ''
                return (
                <div key={p.id} className="tr9-row" role="row">
                  <span className="tr9-text" role="cell">
                    <b className="tr9-name">{p.name}</b>
                    {status && <span className={`tr9-sub${p.injury || p.bans > 0 ? ' bad' : ' warn'}`}>{status}</span>}
                  </span>
                  <span className={`tr9-fig k-n${p.cond < 70 ? ' bad' : ''}`} role="cell">{Math.round(p.cond)}</span>
                  <span className="tr9-fig k-n" role="cell">{Math.round(p.sharp)}</span>
                </div>
                )
              })}
            </div>
          </Section>
        </Sheet>
      )}
      <div className="spacer" />
    </>
  )
}

/** a sentence's first letter up: a fact written to sit under a heading
 *  (lower case in the locale files) now opens a line in Notes */
const cap = (s: string) => s ? s[0].toLocaleUpperCase() + s.slice(1) : s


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
    /* THE BACKROOM ON ONE SHEET (2.0, the approved look): a post to a row.
       His flag, name and badge pips on the first line, the post and what he
       costs on the second, his doors as words on the right; a hairline
       between posts, no boxes and no discs. */
    <Sheet className="tr9-sheet ln" data-tr="staff">
      {/* THE BOARD'S FUND, IF THERE IS ONE (boardroom.ts). It is spent before
          the club's own balance, so without a line here a manager would see
          a coach he could not afford last week become affordable and have no
          idea why. Shown only when there is something in it. */}
      <Section className="ln-group" title={t('training.backroomStaff')} help="training.staff"
        right={backroomFund(game) > 0 ? <span className="tr9-fund">{t('training.boardFund')} <b className="k-n">{fmtMoney(backroomFund(game))}</b></span> : undefined}>
      <div className="staff9">
        {roles.map(role => {
          const info = STAFF_INFO[role]
          const p = game.staffPeople?.[role]
          const cands = open === role ? staffCandidates(game, role) : []
          const weeksLeft = p?.course ? Math.max(1, weeksBetween100(p.course.done, abs)) : 0
          // why the two buttons on this row would refuse, and what the last
          // tap on it said - both belong to the row, not to the page
          const courseNo = p ? courseBlock(game, role) : null
          const said = msg?.role === role ? msg.text : null
          return (
            <div className="staff9-row" key={role} data-role={role}>
              {/* A POST TO A ROW (Craig, 9 Dec: "a tighter list"): his name
                  over the post and what he costs on the left, his doors as
                  words on the right */}
              <div className="staff-card">
                <div className="staff-text">
                  {p ? (
                    <div className="staff-name">
                      <Flag code={p.nat} /> <span className="nm">{p.name}</span> <Pips n={p.tier} of={3} tone={p.tier >= 3 ? 'gold' : undefined} label={badgeLabel(p.tier)} />
                    </div>
                  ) : <div className="staff-name vacant">{t('training.vacant')}</div>}
                  <div className="staff-top">
                    <span className="staff-post">{t(info.name)}</span>
                    {p && <span className="staff-cost">
                      {' · '}{t('training.staffLine', { age: p.age, wage: fmtWage(p.wage) })}
                      {(p.passed ?? 0) > 0 ? t(p.passed === 1 ? 'training.badgeHere' : 'training.badgesHere', { n: p.passed ?? 0 }) : ''}
                    </span>}
                  </div>
                </div>
                <div className="staff-acts">
                  {/* the seat can be emptied without a replacement lined up
                      (owner, v1.2.7): eight weeks of his wage, asked twice */}
                  {p && !p.course && (
                    <TwoStep className="btn ghost staff-sack"
                      label={t('training.sack')} confirm={t('training.sackConfirm', { g: p.g ?? 'm', cost: fmtMoney(sackCost(game, role)) })}
                      title={t('training.sackTitle', { g: p.g ?? 'm', cost: fmtMoney(sackCost(game, role)) })}
                      onConfirm={() => { setMsg({ role, text: sackStaff(game, role) }); touch() }} />
                  )}
                  {p && p.tier < 3 && !p.course && (p.retakeAt ?? 0) <= abs && (
                    <button className="btn gold staff-assess"
                      disabled={!!courseNo} title={courseNo?.long}
                      onClick={() => { setMsg({ role, text: sendToCourse(game, role) }); touch() }}>
                      {t('training.assess')} <span className="staff-fee">{fmtMoney(courseFee(p.tier))}</span>
                    </button>
                  )}
                  <button className="btn ghost staff-market" aria-expanded={open === role}
                    onClick={() => { setOpen(open === role ? null : role); setMsg(null) }}>
                    {t(open === role ? 'training.close' : p ? 'training.market' : 'training.candidates')}
                  </button>
                </div>
              </div>
              {p?.course && <div className="staff-st warn">
                {t(weeksLeft === 1 ? 'training.onCourseOne' : 'training.onCourse', { badge: badgeLabel(p.course.toTier).toLowerCase(), n: weeksLeft })}
              </div>}
              {p && !p.course && (p.retakeAt ?? 0) > abs && (
                <div className="staff-st bad">
                  {t(weeksBetween100(p.retakeAt!, abs) === 1 ? 'training.failedRetakeOne' : 'training.failedRetake', { g: p.g ?? 'm', n: weeksBetween100(p.retakeAt!, abs) })}
                </div>
              )}
              {!p && <div className="staff-st">{t(info.desc)}</div>}
              {/* THE REASON THE BUTTON IS GREY, under the button. A disabled
                  control with nothing next to it is the same bug in a new
                  costume: the manager still cannot tell whether the game is
                  broken or he is skint. */}
              {courseNo && p && p.tier < 3 && !p.course && (p.retakeAt ?? 0) <= abs && (
                <div className="staff-st bad">{courseNo.short}</div>
              )}
              {said && <div className="staff-said" role="status">{said}</div>}
              {open === role && cands.map((c, i) => {
                const keen = staffInterest(game, c)
                // one predicate, shared with appointStaff (game/staff.ts)
                const no = appointBlock(game, c)
                return (
                  <div key={i} className="staff-cand">
                    <div className="staff-cand-t">
                      <div className="staff-cand-n">
                        <Flag code={c.nat} /> {c.name} <Pips n={c.tier} of={3} tone={c.tier >= 3 ? 'gold' : undefined} label={badgeLabel(c.tier)} />
                      </div>
                      <div className="staff-st">
                        {t('training.candLine', { age: c.age, wage: fmtWage(c.wage), fee: fmtMoney(c.fee) })}
                        {' · '}<span className={keen === 'keen' ? 'ok' : keen === 'persuadable' ? 'warn' : 'bad'}>
                          {t(keen === 'keen' ? 'training.keen' : keen === 'persuadable' ? 'training.listening' : 'training.notInterested')}
                        </span>
                      </div>
                      {/* the money truth, on his row, before the tap - this is
                          the line the user went looking for and never found */}
                      {no && <div className="staff-st bad">{no.short}</div>}
                    </div>
                    <button className="btn staff-appoint"
                      disabled={!!no} title={no?.long}
                      onClick={() => { setMsg({ role, text: appointStaff(game, role, i) }); setOpen(null); touch() }}>{t('training.appoint')}</button>
                  </div>
                )
              })}
            </div>
          )
        })}
      </div>
      </Section>
    </Sheet>
  )
}
