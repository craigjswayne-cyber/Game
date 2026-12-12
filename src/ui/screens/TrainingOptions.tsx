/**
 * STAFF AND TRAINING, TWO OPTIONS EACH (Craig, 12 Dec night, M6 and M7).
 *
 * Craig picks a design before it is built, so both options live behind a
 * dev flag and the default screen is untouched:
 *   ?trainv=a | b   the Training tab
 *   ?staffv=a | b   the Staff tab
 * Option A keeps the 1.9.20 order, cut down. Option B keeps only the weekly
 * choices on the page and puts the rest one tap away. Every action of the
 * current screens is reachable in both: nothing is lost or hidden.
 * Everything tappable is a subtle box (.nx-box); type is 24/18/15/13 only.
 * Prefix nx- (nxs- for staff). The write-up is
 * shared/N12-STAFF-TRAINING-OPTIONS.md.
 */
import { useState, type ReactNode } from 'react'
import { useStore } from '../../store'
import { STAFF_INFO, fmtMoney, fmtWage, weeksBetween100, type GameState, type TrainingFocus } from '../../game/model'
import { activeRetrains, loadOf, oddsWord, retrainProgress, stopRetrain } from '../../game/retrain'
import { noteUse } from '../../game/usage'
import { planCap } from '../../game/season'
import { focusBlock, focusIds, focusSlots, planIds } from '../../game/development'
import { badgeLabel, appointBlock, appointStaff, backroomFund, courseBlock, courseFee, sackCost, sackStaff, sendToCourse, staffCandidates, staffInterest, type StaffRole } from '../../game/staff'
import DevelopmentPanel from './DevelopmentPanel'
import { Flag } from '../flags'
import { TwoStep } from '../components'
import { Pips, Section, Sheet } from '../kit/index'
import { Glyph } from '../glyphs'
import { t } from '../../game/i18n'
import { FOCUSES, FOCUS_MARK, LOADS } from './trainingData'
import '../styles/s9-n12opts.css'

/** the option a dev flag asks for (?trainv=a, ?staffv=b), or null for today's screen */
export function optionFlag(name: 'trainv' | 'staffv'): 'a' | 'b' | null {
  try {
    const v = new URLSearchParams(location.search).get(name)
    return v === 'a' || v === 'b' ? v : null
  } catch { return null }
}

/* ------------------------------------------------------------------ */
/* shared parts                                                        */
/* ------------------------------------------------------------------ */

/** the squad's session, or forwards and backs each with their own */
function useFocus() {
  const game = useStore(s => s.game)!
  const touch = useStore(s => s.touch)
  const split = () => {
    noteUse('training')
    if (game.unitFocus) { game.training = game.unitFocus.fwd; game.unitFocus = undefined }
    else game.unitFocus = { fwd: game.training, bck: game.training }
    touch()
  }
  const pickAll = (f: TrainingFocus) => { if (game.training !== f) noteUse('training'); game.training = f; touch() }
  const pickUnit = (u: 'fwd' | 'bck', f: TrainingFocus) => { if (game.unitFocus![u] !== f) noteUse('training'); game.unitFocus = { ...game.unitFocus!, [u]: f }; touch() }
  return { game, split, pickAll, pickUnit }
}

function SplitBox({ game, onClick }: { game: GameState; onClick: () => void }) {
  return (
    <button type="button" className="nx-box nx-mini" data-unit-toggle aria-pressed={!!game.unitFocus} onClick={onClick}>
      {t(game.unitFocus ? 'training.unitOff' : 'training.unitOn')}
    </button>
  )
}

/** last week's session as one quiet line */
function LastWeek({ game }: { game: GameState }) {
  if (!game.trainLog) return null
  return (
    <div className="nx-line" data-tr-log>
      {t('training.lastWeek', { load_k: LOADS.find(l => l.id === game.trainLog!.load)?.name ?? 'training.loadNormal', pts: game.trainLog.pts, inj: game.trainLog.inj })}
    </div>
  )
}

/** who is learning a new shirt; Stop is a box */
function RetrainRows() {
  const game = useStore(s => s.game)!
  const touch = useStore(s => s.touch)
  const list = activeRetrains(game)
  if (!list.length) return <div className="nx-line">{t('training.retrainNone')}</div>
  return (
    <div className="nx-list">
      {list.map(r => {
        const p = game.players[r.id]
        if (!p) return null
        const { done, of } = retrainProgress(game, r)
        return (
          <div key={r.id} className="nx-row">
            <span className="nx-text">
              <b className="nx-name">{p.name}</b>
              <span className="nx-sub">{t('training.retrainProgress', { pos_k: `pos.${r.to}`, done, of })} · {t(oddsWord(r.odds))}</span>
            </span>
            <button type="button" className="nx-box nx-act" onClick={() => { stopRetrain(game, r.id); touch() }}>{t('training.retrainStop')}</button>
          </div>
        )
      })}
    </div>
  )
}

/** a back box and a title: the head of a page one tap away */
function SubHead({ title, onBack }: { title: ReactNode; onBack: () => void }) {
  return (
    <div className="nx-subhead">
      <button type="button" className="nx-box nx-back" data-tr-back onClick={onBack} aria-label={t('common.backLabel')}>‹ {t('common.backLabel')}</button>
      <span className="nx-subtitle">{title}</span>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* TRAINING                                                            */
/* ------------------------------------------------------------------ */

/**
 * OPTION A: the 1.9.20 page, cut down. Focus, load, retraining and the
 * development lists in 1.9.20's order. The focus is seven boxes in two
 * columns (name only, the chosen one's line under them); the load three
 * boxes; the lists show only the men already chosen, "+ Add" opens the rest.
 */
export function TrainingA() {
  const { game, split, pickAll, pickUnit } = useFocus()
  const touch = useStore(s => s.touch)
  const load = loadOf(game)
  const board = (cur: TrainingFocus, pick: (f: TrainingFocus) => void, label: string, unit?: 'fwd' | 'bck') => (
    <div className="nx-grid nx-c2" role="radiogroup" aria-label={label}>
      {FOCUSES.map(f => (
        <button key={f.id} type="button" role="radio" aria-checked={cur === f.id} data-focus={f.id} data-unit={unit}
          className={`nx-box nx-opt${cur === f.id ? ' sel' : ''}`} onClick={() => pick(f.id)}>
          <span className="nx-ring" aria-hidden="true"><i /></span>{t(f.name)}
        </button>
      ))}
    </div>
  )
  return (
    <Sheet className="tr9-sheet ln nx" data-tr="training" data-trv="a">
      <Section className="ln-group" title={t('training.weeklyFocus')} help="training.focus" right={<SplitBox game={game} onClick={split} />}>
        {game.unitFocus ? (['fwd', 'bck'] as const).map(u => {
          const label = t(u === 'fwd' ? 'training.unitFwd' : 'training.unitBck')
          return (
            <div key={u} className="nx-unit" data-unit-sessions>
              <div className="nx-unit-l">{label}</div>
              {board(game.unitFocus![u], f => pickUnit(u, f), label, u)}
            </div>
          )
        }) : <>
          {board(game.training, pickAll, t('training.weeklyFocus'))}
          <div className="nx-line">{t(FOCUSES.find(f => f.id === game.training)!.desc)}</div>
        </>}
      </Section>
      <Section className="ln-group" title={t('training.loadTitle')} help="training.load">
        <div className="nx-grid nx-c3" role="radiogroup" aria-label={t('training.loadTitle')}>
          {LOADS.map(l => (
            <button key={l.id} type="button" role="radio" aria-checked={load === l.id} data-load={l.id}
              className={`nx-box nx-opt nx-center${load === l.id ? ' sel' : ''}`}
              onClick={() => { if (load !== l.id) noteUse('training'); game.trainLoad = l.id; touch() }}>{t(l.name)}</button>
          ))}
        </div>
        <div className="nx-line">{t(LOADS.find(l => l.id === load)!.desc)}</div>
        <LastWeek game={game} />
      </Section>
      {activeRetrains(game).length > 0 && (
        <Section className="ln-group" title={t('training.retrainTitle')}><RetrainRows /></Section>
      )}
      <Section className="ln-group nx-dev">
        <DevelopmentPanel collapse />
      </Section>
    </Sheet>
  )
}

/**
 * OPTION B: this week only. The focus as seven small boxes with their marks,
 * the load as three, last week's line, and the development work as three
 * rows that each open their own page (focus places, personal plans,
 * retraining). What each choice does is behind the heading's "?".
 */
export function TrainingB() {
  const { game, split, pickAll, pickUnit } = useFocus()
  const touch = useStore(s => s.touch)
  const [sub, setSub] = useState<null | 'focus' | 'plans' | 'retrain'>(null)
  const load = loadOf(game)
  if (sub) {
    return (
      <Sheet className="tr9-sheet ln nx" data-tr="training" data-trv="b">
        <SubHead onBack={() => setSub(null)} title={t(sub === 'retrain' ? 'training.retrainTitle' : 'player.development')} />
        {sub === 'retrain' ? <Section className="ln-group"><RetrainRows /></Section>
          : <Section className="ln-group nx-dev"><DevelopmentPanel startView={sub} /></Section>}
      </Sheet>
    )
  }
  const board = (cur: TrainingFocus, pick: (f: TrainingFocus) => void, label: string, unit?: 'fwd' | 'bck') => (
    <div className="nx-grid nx-c4" role="radiogroup" aria-label={label}>
      {FOCUSES.map(f => (
        <button key={f.id} type="button" role="radio" aria-checked={cur === f.id} data-focus={f.id} data-unit={unit}
          className={`nx-box nx-tile${cur === f.id ? ' sel' : ''}`} onClick={() => pick(f.id)}>
          <span className="nx-ico" aria-hidden="true"><Glyph name={FOCUS_MARK[f.id]} /></span>
          <span className="nx-tile-l">{t(f.name)}</span>
        </button>
      ))}
    </div>
  )
  const focusN = focusIds(game).filter(id => !focusBlock(game.players[id])).length
  const plansN = planIds(game).length + activeRetrains(game).length
  const retrainN = activeRetrains(game).length
  const door = (id: 'focus' | 'plans' | 'retrain', label: string, value: string) => (
    <button type="button" className="nx-box nx-door" data-tr-open={id === 'focus' ? 'dev' : id} onClick={() => setSub(id)}>
      <span className="nx-door-l">{label}</span>
      <span className="nx-door-v">{value}</span>
      <span className="nx-chev" aria-hidden="true">›</span>
    </button>
  )
  return (
    <Sheet className="tr9-sheet ln nx" data-tr="training" data-trv="b">
      <Section className="ln-group" title={t('training.weeklyFocus')} help="training.focus" right={<SplitBox game={game} onClick={split} />}>
        {game.unitFocus ? (['fwd', 'bck'] as const).map(u => {
          const label = t(u === 'fwd' ? 'training.unitFwd' : 'training.unitBck')
          return (
            <div key={u} className="nx-unit" data-unit-sessions>
              <div className="nx-unit-l">{label}</div>
              {board(game.unitFocus![u], f => pickUnit(u, f), label, u)}
            </div>
          )
        }) : board(game.training, pickAll, t('training.weeklyFocus'))}
      </Section>
      <Section className="ln-group" title={t('training.loadTitle')} help="training.load">
        <div className="nx-grid nx-c3" role="radiogroup" aria-label={t('training.loadTitle')}>
          {LOADS.map((l, i) => (
            <button key={l.id} type="button" role="radio" aria-checked={load === l.id} data-load={l.id}
              className={`nx-box nx-tile${load === l.id ? ' sel' : ''}${i === 2 ? ' hard' : ''}`}
              onClick={() => { if (load !== l.id) noteUse('training'); game.trainLoad = l.id; touch() }}>
              <span className="nx-bars" aria-hidden="true">{[0, 1, 2].map(k => <i key={k} className={k <= i ? 'on' : ''} />)}</span>
              <span className="nx-tile-l">{t(l.name)}</span>
            </button>
          ))}
        </div>
        <LastWeek game={game} />
      </Section>
      <Section className="ln-group" title={t('player.development')}>
        <div className="nx-doors">
          {door('focus', t('training.devFocus'), `${focusN}/${focusSlots(game)}`)}
          {door('plans', t('training.personalPlans'), `${plansN}/${planCap(game)}`)}
          {retrainN > 0 && door('retrain', t('training.retrainTitle'), String(retrainN))}
        </div>
      </Section>
    </Sheet>
  )
}

/** the squad's average legs as the condition list's first row (both
 *  options: the two readings left the Training tab) */
export function CondSquadRow({ fit, sharp }: { fit: number; sharp: number }) {
  return (
    <div className="tr9-row nx-squad" role="row">
      <span className="tr9-text" role="cell"><b className="tr9-name">{t('club.squad')}</b></span>
      <span className={`tr9-fig k-n${fit < 70 ? ' bad' : ''}`} role="cell">{Math.round(fit)}</span>
      <span className="tr9-fig k-n" role="cell">{Math.round(sharp)}</span>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* STAFF                                                               */
/* ------------------------------------------------------------------ */

/** everything one post needs: its man, the state of his badge, his doors */
function usePost(role: StaffRole) {
  const game = useStore(s => s.game)!
  const abs = game.season * 100 + game.week
  const p = game.staffPeople?.[role]
  const resitIn = p && !p.course && (p.retakeAt ?? 0) > abs ? weeksBetween100(p.retakeAt!, abs) : 0
  const courseIn = p?.course ? Math.max(1, weeksBetween100(p.course.done, abs)) : 0
  const canAssess = !!p && p.tier < 3 && !p.course && !resitIn
  const courseNo = p ? courseBlock(game, role) : null
  return { game, p, resitIn, courseIn, canAssess, courseNo }
}

/** the long status line (on a course, failed and waiting) */
function postStatus(role: StaffRole, game: GameState): { text: string; tone: 'warn' | 'bad' } | null {
  const abs = game.season * 100 + game.week
  const p = game.staffPeople?.[role]
  if (!p) return null
  if (p.course) {
    const n = Math.max(1, weeksBetween100(p.course.done, abs))
    return { text: t(n === 1 ? 'training.onCourseOne' : 'training.onCourse', { badge: badgeLabel(p.course.toTier).toLowerCase(), n }), tone: 'warn' }
  }
  if ((p.retakeAt ?? 0) > abs) {
    const n = weeksBetween100(p.retakeAt!, abs)
    return { text: t(n === 1 ? 'training.failedRetakeOne' : 'training.failedRetake', { g: p.g ?? 'm', n }), tone: 'bad' }
  }
  return null
}

/** the Assess button: a paid action, so a tinted box with its fee */
function AssessBtn({ role, onSaid, wide }: { role: StaffRole; onSaid: (s: string) => void; wide?: boolean }) {
  const touch = useStore(s => s.touch)
  const { game, p, canAssess, courseNo } = usePost(role)
  if (!p || !canAssess) return null
  return (
    <button type="button" className={`nxs-assess${wide ? ' wide' : ''}`} data-staff-assess disabled={!!courseNo} title={courseNo?.long}
      onClick={e => { e.stopPropagation(); onSaid(sendToCourse(game, role)); touch() }}>
      {t('training.assess')} <span className="nxs-fee">{fmtMoney(courseFee(p.tier))}</span>
    </button>
  )
}

/** the candidates for a post, a row each, Appoint as a box */
function Candidates({ role, onSaid }: { role: StaffRole; onSaid: (s: string) => void }) {
  const game = useStore(s => s.game)!
  const touch = useStore(s => s.touch)
  const cands = staffCandidates(game, role)
  return (
    <div className="nx-list nxs-cands" data-staff-cands>
      {cands.map((c, i) => {
        const keen = staffInterest(game, c)
        const no = appointBlock(game, c)
        return (
          <div key={i} className="nx-row">
            <span className="nx-text">
              <span className="nx-name nxs-n"><Flag code={c.nat} /> <span className="nm">{c.name}</span> <Pips n={c.tier} of={3} tone={c.tier >= 3 ? 'gold' : undefined} label={badgeLabel(c.tier)} /></span>
              <span className="nx-sub">
                {t('training.candLine', { age: c.age, wage: fmtWage(c.wage), fee: fmtMoney(c.fee) })}
                {' · '}<span className={keen === 'keen' ? 'ok' : keen === 'persuadable' ? 'warn' : 'bad'}>
                  {t(keen === 'keen' ? 'training.keen' : keen === 'persuadable' ? 'training.listening' : 'training.notInterested')}
                </span>
              </span>
              {no && <span className="nx-sub bad">{no.short}</span>}
            </span>
            <button type="button" className="nx-box nx-act" disabled={!!no} title={no?.long}
              onClick={() => { onSaid(appointStaff(game, role, i)); touch() }}>{t('training.appoint')}</button>
          </div>
        )
      })}
    </div>
  )
}

/** Market (or Candidates) and Sack, as two boxes side by side */
function PostDoors({ role, market, setMarket, onSaid }: { role: StaffRole; market: boolean; setMarket: (b: boolean) => void; onSaid: (s: string) => void }) {
  const touch = useStore(s => s.touch)
  const { game, p } = usePost(role)
  return (
    <div className="nxs-doors">
      {p && (
        <button type="button" className={`nx-box nx-act${market ? ' sel' : ''}`} data-staff-market aria-expanded={market}
          onClick={() => setMarket(!market)}>{t(market ? 'training.close' : 'training.market')}</button>
      )}
      {p && !p.course && (
        <TwoStep className="nx-box nx-act nxs-sack" label={t('training.sack')}
          confirm={t('training.sackConfirm', { g: p.g ?? 'm', cost: fmtMoney(sackCost(game, role)) })}
          title={t('training.sackTitle', { g: p.g ?? 'm', cost: fmtMoney(sackCost(game, role)) })}
          onConfirm={() => { onSaid(sackStaff(game, role)); touch() }} />
      )}
    </div>
  )
}

function FundLine({ game }: { game: GameState }) {
  return backroomFund(game) > 0
    ? <span className="tr9-fund">{t('training.boardFund')} <b className="k-n">{fmtMoney(backroomFund(game))}</b></span>
    : null
}

/**
 * OPTION A: the 1.9.20 card a post, as a row. The post over the man's name
 * and badge, a tap on the row opens the rest (age, wage, what the post does,
 * Market and Sack); Assess stays on the row as a button because it is the
 * one paid thing a manager does here often.
 */
export function StaffA() {
  const game = useStore(s => s.game)!
  const [open, setOpen] = useState<StaffRole | null>(null)
  const [market, setMarket] = useState(false)
  const [msg, setMsg] = useState<{ role: StaffRole; text: string } | null>(null)
  const roles = Object.keys(STAFF_INFO) as StaffRole[]
  return (
    <Sheet className="tr9-sheet ln nx" data-tr="staff" data-staffv="a">
      <Section className="ln-group" title={t('training.backroomStaff')} help="training.staff" right={<FundLine game={game} />}>
        <div className="nxs-list">
          {roles.map(role => <PostA key={role} role={role} open={open === role}
            toggle={() => { setOpen(open === role ? null : role); setMarket(false); setMsg(null) }}
            market={market} setMarket={setMarket}
            said={msg?.role === role ? msg.text : null} onSaid={text => { setMsg({ role, text }); setMarket(false) }} />)}
        </div>
      </Section>
    </Sheet>
  )
}

function PostA({ role, open, toggle, market, setMarket, said, onSaid }: {
  role: StaffRole; open: boolean; toggle: () => void; market: boolean; setMarket: (b: boolean) => void
  said: string | null; onSaid: (s: string) => void
}) {
  const { game, p, canAssess, courseNo } = usePost(role)
  const info = STAFF_INFO[role]
  const st = postStatus(role, game)
  return (
    <div className="nxs-post" data-post={role}>
      <div className="nxs-line">
        <button type="button" className={`nx-box nxs-main${open ? ' sel' : ''}`} data-role={role} aria-expanded={open} onClick={toggle}>
          <span className="nxs-postname">{t(info.name)}</span>
          {p ? <span className="nxs-n"><Flag code={p.nat} /> <span className="nm">{p.name}</span> <Pips n={p.tier} of={3} tone={p.tier >= 3 ? 'gold' : undefined} label={badgeLabel(p.tier)} /></span>
            : <span className="nxs-n vacant">{t('training.vacant')}</span>}
          {st && <span className={`nx-sub ${st.tone}`}>{st.text}</span>}
        </button>
        <AssessBtn role={role} onSaid={onSaid} />
      </div>
      {courseNo && canAssess && <div className="nx-sub bad nxs-why">{courseNo.short}</div>}
      {said && <div className="nxs-said" role="status">{said}</div>}
      {open && (
        <div className="nxs-more">
          {p && <div className="nx-sub">
            {t('training.staffLine', { age: p.age, wage: fmtWage(p.wage) })}
            {(p.passed ?? 0) > 0 ? t(p.passed === 1 ? 'training.badgeHere' : 'training.badgesHere', { n: p.passed ?? 0 }) : ''}
          </div>}
          <div className="nx-sub">{t(info.desc)}</div>
          {p && <PostDoors role={role} market={market} setMarket={setMarket} onSaid={onSaid} />}
          {(!p || market) && <Candidates role={role} onSaid={onSaid} />}
        </div>
      )}
    </div>
  )
}

/**
 * OPTION B: a list of the eight posts and nothing else: the post, the man
 * and his badge, and a word on the right only when something needs a look
 * (vacant, on a course, failed). Every door is on the post's own page, one
 * tap away: Assess, the market, Sack, and what the post does.
 */
export function StaffB() {
  const game = useStore(s => s.game)!
  const [open, setOpen] = useState<StaffRole | null>(null)
  const roles = Object.keys(STAFF_INFO) as StaffRole[]
  if (open) return <PostB role={open} onBack={() => setOpen(null)} />
  return (
    <Sheet className="tr9-sheet ln nx" data-tr="staff" data-staffv="b">
      <Section className="ln-group" title={t('training.backroomStaff')} help="training.staff" right={<FundLine game={game} />}>
        <div className="nxs-list">
          {roles.map(role => {
            const p = game.staffPeople?.[role]
            const abs = game.season * 100 + game.week
            const flag = !p ? { w: t('training.vacant'), tone: 'warn' }
              : p.course ? { w: t('staff.stOnCourse'), tone: 'warn' }
              : (p.retakeAt ?? 0) > abs ? { w: t('staff.stFailed'), tone: 'bad' } : null
            return (
              <button key={role} type="button" className="nx-box nxs-main nxs-b" data-role={role} onClick={() => setOpen(role)}>
                <span className="nxs-b-t">
                  <span className="nxs-postname">{t(STAFF_INFO[role].name)}</span>
                  {p ? <span className="nxs-n"><Flag code={p.nat} /> <span className="nm">{p.name}</span> <Pips n={p.tier} of={3} tone={p.tier >= 3 ? 'gold' : undefined} label={badgeLabel(p.tier)} /></span>
                    : <span className="nxs-n vacant">{t('training.vacant')}</span>}
                </span>
                {flag && p && <span className={`nxs-flag ${flag.tone}`}>{flag.w}</span>}
                <span className="nx-chev" aria-hidden="true">›</span>
              </button>
            )
          })}
        </div>
      </Section>
    </Sheet>
  )
}

function PostB({ role, onBack }: { role: StaffRole; onBack: () => void }) {
  const { game, p, canAssess, courseNo } = usePost(role)
  const [market, setMarket] = useState(false)
  const [said, setSaid] = useState<string | null>(null)
  const info = STAFF_INFO[role]
  const st = postStatus(role, game)
  const onSaid = (s: string) => { setSaid(s); setMarket(false) }
  return (
    <Sheet className="tr9-sheet ln nx" data-tr="staff" data-staffv="b">
      <SubHead onBack={onBack} title={t(info.name)} />
      <Section className="ln-group nxs-page" data-post={role}>
        {p ? <>
          <div className="nxs-big"><Flag code={p.nat} /> <span className="nm">{p.name}</span></div>
          <div className="nxs-badge"><Pips n={p.tier} of={3} tone={p.tier >= 3 ? 'gold' : undefined} label={badgeLabel(p.tier)} /> <span>{badgeLabel(p.tier)}</span></div>
          <div className="nx-sub">
            {t('training.staffLine', { age: p.age, wage: fmtWage(p.wage) })}
            {(p.passed ?? 0) > 0 ? t(p.passed === 1 ? 'training.badgeHere' : 'training.badgesHere', { n: p.passed ?? 0 }) : ''}
          </div>
        </> : <div className="nxs-big vacant">{t('training.vacant')}</div>}
        <div className="nx-sub">{t(info.desc)}</div>
        {st && <div className={`nx-sub ${st.tone}`}>{st.text}</div>}
        {said && <div className="nxs-said" role="status">{said}</div>}
        {p && canAssess && <AssessBtn role={role} onSaid={onSaid} wide />}
        {courseNo && canAssess && <div className="nx-sub bad">{courseNo.short}</div>}
        {p && <PostDoors role={role} market={market} setMarket={setMarket} onSaid={onSaid} />}
      </Section>
      {(!p || market) && (
        <Section className="ln-group" title={t('training.candidates')}>
          <Candidates role={role} onSaid={onSaid} />
        </Section>
      )}
    </Sheet>
  )
}
