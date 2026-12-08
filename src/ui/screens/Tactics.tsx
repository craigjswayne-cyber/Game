import { AdPlaceMark } from '../FloorAd'
import { useState } from 'react'
import { useVisitState } from '../visitState'
import { noteStep } from '../../game/firststeps'
import { planSlots, useStore } from '../../store'
import { XV_SLOTS, type Player } from '../../game/model'
import { DEF_SLIDER_INFO, PRESETS, SLIDER_INFO, ZONE_PLANS, defSliderReadout, sliderReadout, zonePlan, type ZoneId, BRK_SLIDER_INFO, brkSliderReadout } from '../../game/tactics'
import { ROLE_BY_ID, rolesForSlot } from '../../game/roles'
import { PosBadge, SectionTitle } from '../components'
import { Disc, DiscScope } from '../Disc'
import { analystClaim, analystForm, analystRead, prepLabel, unitLabel } from '../../game/analyst'
import { assistantAdvice } from '../../game/analysis'
import { userFixtureThisWeek } from '../../game/season'
import { counterTo, dialLine, philosophyOf } from '../../game/philosophy'
import { repetitionFatigue } from '../../game/oppcoach'
import { ROUTINES, DEFAULT_LINEOUT, DEFAULT_SCRUM, routineEffect } from '../../game/playbook'
import { noteUse } from '../../game/usage'
import { BRIEFS, SPLITS, actualSplit, benchFrontRow, benchSeats, briefForSeat, refillBench, splitFor, type BenchSplit, type Brief } from '../../game/bench'
import { t } from '../../game/i18n'
import { subjectVar } from '../../game/gender'
import { BriefIcon, StyleDiagram, ExitDiagram, KickStyleDiagram, LineoutDiagram, PREP_ICON, PenaltyDiagram, ScrumDiagram, SplitPips, TheReplacements } from '../tacticsArt'
import { Glyph } from '../glyphs'
import { OppReportCard, ResponsePlans, usePrepOpponent } from '../OppReport'
import MovesSection from '../MovesSection'
import StylesSection from '../StylesSection'
import { atkName, defName, stylesOf } from '../../game/styles'
import { rowNavTr } from '../rowNav'
import { Veil } from '../Veil'
import { acc } from '../accent'
import { surname } from '../../game/surname'
import { Choices, HalfPitch, Help, Line, Notes, Section, Sheet, StepGrid, StepMeter, Tag, pitchAt } from '../kit/index'
import { BOARD_SPOTS, boardKit } from '../PickBoard'
import '../styles/s9-tactics.css'

/** The Tactics screen: HOW the side plays. Roles on a pitch, the set-piece
 *  playbook, the bench shape, the week's preparation and the game plan.
 *
 *  WHO plays moved out (user: "Selection should be the team section and
 *  replace overview... The other tab should be called tactics"): the team
 *  sheet is the Team screen's opening tab now (screens/Selection.tsx), and
 *  this screen dropped both the Selection tab and the "& Tactics" half of its
 *  old name. */

/** THE SET PIECE TAB, IN THREE (owner, 1.8.2: split it up). With the
 *  attacking moves card added in 1.8.1 the tab ran to four and a half
 *  screenfuls on a portrait phone and nearly seven in landscape: the lineout
 *  and scrum calls, the moves, and everything a boot decides, one under the
 *  other. It is now three views behind a segmented control, the same track
 *  the new-career screen uses to pick a game (.game-pick in theme.css), so
 *  it reads as a view of this tab rather than a second row of tabs. */
type SpSub = 'calls' | 'moves' | 'kicking'
const SP_SUBS: [SpSub, string][] = [
  ['calls', 'tacticsScreen.spSubCalls'],
  ['moves', 'tacticsScreen.spSubMoves'],
  ['kicking', 'tacticsScreen.spSubKicking'],
]
/** Which view was open is kept for the session (sessionStorage, as the store
 *  keeps its own "same session" mark), so going to the Team screen to change
 *  the fly-half and opening Set Piece again lands on the kicking view you left, and a
 *  fresh launch opens on the calls. The try/catch is the store's too: a
 *  sandboxed frame can refuse storage outright. */
const SP_SUB_KEY = 'rm-sp-sub'
const readSpSub = (): SpSub => {
  try {
    const v = sessionStorage.getItem(SP_SUB_KEY)
    return v === 'moves' || v === 'kicking' ? v : 'calls'
  } catch { return 'calls' }
}

/** THE GAME PLAN TAB, IN TWO (1.8.2, styles): the attack and defence styles
 *  by name and drawn, and the dials that fine-tune them. The same segmented
 *  track as the Set Piece tab, remembered for the session the same way. */
type PlanSub = 'styles' | 'tune'
const PLAN_SUB_KEY = 'rm-plan-sub'
const readPlanSub = (): PlanSub => {
  try { return sessionStorage.getItem(PLAN_SUB_KEY) === 'tune' ? 'tune' : 'styles' } catch { return 'styles' }
}

type DialKey = 'style' | 'tempo' | 'kicking' | 'aggression' | 'defLine' | 'defWidth' | 'ruckCommit' | 'ruckContest'
/** each dial's meaning colour and small line icon (the approved board, TuneB) */
const DIAL_TONE: Record<DialKey, 'action' | 'info' | 'gold' | 'danger'> = {
  style: 'info', tempo: 'danger', kicking: 'action', aggression: 'gold',
  defLine: 'danger', defWidth: 'info', ruckCommit: 'action', ruckContest: 'gold',
}
const ico = (d: string) => <svg viewBox="0 0 24 24"><path d={d} /></svg>
const DIAL_ICON: Record<DialKey, React.ReactNode> = {
  style: ico('M4 12h16M7 9l-3 3 3 3M17 9l3 3-3 3'),
  tempo: <svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="7" /><path d="M12 13V9M10 3h4" /></svg>,
  kicking: <svg viewBox="0 0 24 24"><path d="M5 18c4-10 10-12 14-12" /><circle cx="19" cy="6" r="2" /></svg>,
  aggression: ico('M7 11V7a2 2 0 0 1 4 0v4M11 9a2 2 0 0 1 4 0v2M15 10a2 2 0 0 1 4 0v4a6 6 0 0 1-6 6h-1a5 5 0 0 1-5-5v-3'),
  defLine: ico('M3 12h18M7 8v8M12 8v8M17 8v8'),
  defWidth: ico('M12 5v14M5 9l-3 3 3 3M19 9l3 3-3 3'),
  ruckCommit: <svg viewBox="0 0 24 24"><circle cx="7" cy="14" r="2.5" /><circle cx="12" cy="10" r="2.5" /><circle cx="17" cy="14" r="2.5" /><path d="M4 20h16" /></svg>,
  ruckContest: ico('M3 12h6M6 9l3 3-3 3M21 12h-6M18 9l-3 3 3 3'),
}
const ZONE_ICON: Record<ZoneId, React.ReactNode> = {
  own22: <svg viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="12" /><path d="M8 6v12" /><path d="M3.8 7h3.4v10H3.8z" style={{ fill: 'currentColor', stroke: 'none', opacity: .5 }} /></svg>,
  middle: <svg viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="12" /><path d="M8 6v12M16 6v12" /><path d="M8.8 7h6.4v10H8.8z" style={{ fill: 'currentColor', stroke: 'none', opacity: .5 }} /></svg>,
  opp22: <svg viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="12" /><path d="M16 6v12" /><path d="M16.8 7h3.4v10h-3.4z" style={{ fill: 'currentColor', stroke: 'none', opacity: .5 }} /></svg>,
}

type TTab = 'tactics' | 'setp' | 'bench' | 'prep' | 'plan'
const TTABS: TTab[] = ['tactics', 'setp', 'bench', 'prep', 'plan']

/** `initial` (1.8.6): the tab a link means. The desk's "they have changed
 *  their plan" line opened on Roles, two taps from the plan it was about. */
export default function Tactics({ initial }: { initial?: string } = {}) {
  const game = useStore(s => s.game)!
  const storeTouch = useStore(s => s.touch)
  // every change on this board goes through here, so the feedback report's
  // count is one line: once per visit, so a dragged slider is one change
  // and the first change made here is the first season checklist's "set your
  // game plan" (firststeps.ts): a look is not a plan (QA, 6 Dec 2026)
  const touch = () => { noteUse('tactics', true); noteStep(game, 'plan'); storeTouch() }
  const [ttab, setTtab] = useVisitState<TTab>('ttab', TTABS.includes(initial as TTab) ? initial as TTab : 'tactics')
  const [spSub, setSpSubState] = useState<SpSub>(readSpSub)
  const [planSub, setPlanSubState] = useState<PlanSub>(readPlanSub)
  const setPlanSub = (v: PlanSub) => {
    setPlanSubState(v)
    try { sessionStorage.setItem(PLAN_SUB_KEY, v) } catch { /* the choice lasts this visit only */ }
  }
  const setSpSub = (v: SpSub) => {
    setSpSubState(v)
    try { sessionStorage.setItem(SP_SUB_KEY, v) } catch { /* the choice lasts this visit only */ }
  }
  const [roleSlot, setRoleSlot] = useState<number | null>(null)
  const [kickSlot, setKickSlot] = useState<number | null>(null)
  /** what the last one-tap plan set, so a control whose sliders are three
   *  screenfuls away still answers the tap that pressed it */
  const [planMsg, setPlanMsg] = useState<string | null>(null)
  /** the eight brief rows open on a tap: the drawn 23 above already says what
   *  each replacement has been told, so the controls are for changing it */
  const [briefsOpen, setBriefsOpen] = useState(false)
  /** the Prep tab's reading (the analyst, the report, their style) opens on
   *  the info button; the choices sit above it */
  const [prepInfo, setPrepInfo] = useState(false)
  const prepOpp = usePrepOpponent()

  const club = game.clubs[game.userClubId]
  // `tac`, not `t`: t() is the translator (src/game/i18n.ts)
  const tac = club.tactic
  // the board's discs: a dark kit lifted as the match lifts it (PickBoard boardKit)
  const kit = boardKit(club.colors)

  // the bench seats depend on the split the manager named (F4)
  const seats = benchSeats(club)

  /** THE DIAL IS A METER (the decluttered trial, 8 Dec 2026). Each of the
   *  eight was a slider with a figure, two end labels and a line of reading:
   *  a long list. Now it is the setting's name, five pips and one word, and a
   *  tap steps it on (0, 25, 50, 75, 100, then round to 0). The pips warm as
   *  the level climbs. A gold line under a pip is where the assistant's
   *  counter to this week's opponent would put it. The whole reading shows
   *  on one line for the meter last tapped; what each end means is in Notes. */
  const [dialOpen, setDialOpen] = useState<DialKey | null>(null)
  const ctrDials: Record<string, number> | undefined = (() => {
    const fx = userFixtureThisWeek(game)
    const opp = fx ? game.clubs[fx.homeId === game.userClubId ? fx.awayId : fx.homeId] : undefined
    return counterTo(opp?.philosophy)?.dials
  })()
  const levelOf = (v: number) => Math.max(0, Math.min(4, Math.round(v / 25))) + 1
  const dial = (key: DialKey, info: { label: string; lo: string; hi: string }, read: string) => {
    const v = tac[key] ?? 50
    // the word is the reading up to its colon, or its first full stop
    const cut = read.search(/[:\uff1a\u3002]/)
    const word = (cut > 0 ? read.slice(0, cut) : read).trim()
    const tick = ctrDials?.[key]
    const level = levelOf(v)
    return (
      <StepMeter key={key} className="slider-row tq-dial" data-dial={key} data-v={v}
        icon={DIAL_ICON[key]} tone={DIAL_TONE[key]}
        label={t(info.label)} word={word} level={level} mark={tick != null ? levelOf(tick) : undefined}
        title={tick != null ? `${t('tacticsScreen.assistant')} ${tick}` : undefined}
        onStep={() => { tac[key] = (level % 5) * 25; setDialOpen(key); touch() }} />
    )
  }
  // the four with the ball; the two without it (18D) and the two at the
  // breakdown (1.7.3) read 50 when a save predates them
  const slider = (info: typeof SLIDER_INFO[number]) => dial(info.key, info, sliderReadout(info.key, tac[info.key]))
  const brkSlider = (info: typeof BRK_SLIDER_INFO[number]) => dial(info.key, info, brkSliderReadout(info.key, tac[info.key] ?? 50))
  const defSlider = (info: typeof DEF_SLIDER_INFO[number]) => dial(info.key, info, defSliderReadout(info.key, tac[info.key] ?? 50))
  const dialRead = (k: DialKey) => k === 'defLine' || k === 'defWidth' ? defSliderReadout(k, tac[k] ?? 50)
    : k === 'ruckCommit' || k === 'ruckContest' ? brkSliderReadout(k, tac[k] ?? 50) : sliderReadout(k, tac[k])

  const go = useStore.getState().go
  const roleSheet = () => {
    if (roleSlot == null) return null
    const pid = tac.lineup[roleSlot]
    const p = pid != null ? game.players[pid] : null
    const roles = rolesForSlot(roleSlot)
    const current = tac.roles?.[roleSlot] ?? null
    return (
      <Veil onClose={() => setRoleSlot(null)}>
        <div className="grab" />
        <div style={{ padding: '0 14px 10px' }}>
          <SectionTitle sub={t('tacticsScreen.roleSheetSub', { shirt: XV_SLOTS[roleSlot].shirt, n: roles.length + 1 })}>
            {p ? p.name : t('tacticsScreen.emptySlot')}
          </SectionTitle>
          <button className="club-pick" onClick={() => { (tac.roles ??= [])[roleSlot] = null; setRoleSlot(null); touch() }}>
            <span style={{ fontSize: '1rem' }}>{current == null ? '●' : '○'}</span>
            <span className="cname">{t('tacticsScreen.natural')}</span>
            <span className="muted" style={{ maxWidth: '55%', textAlign: 'right' }}>{t('tacticsScreen.noInstruction')}</span>
          </button>
          {roles.map(r => (
            <button key={r.id} className="club-pick" onClick={() => { (tac.roles ??= [])[roleSlot] = r.id; setRoleSlot(null); touch() }}>
              <span style={{ fontSize: '1rem' }}>{current === r.id ? '●' : '○'}</span>
              <span className="cname">{t(r.name)}</span>
              <span className="muted" style={{ maxWidth: '55%', textAlign: 'right' }}>{t(r.desc)}</span>
            </button>
          ))}
          {p && (
            <button className="btn ghost block" style={{ marginTop: 8 }}
              onClick={() => { setRoleSlot(null); go('player', p.id) }}>
              {t('tacticsScreen.openProfile', { name: surname(p.name) })}
            </button>
          )}
        </div>
      </Veil>
    )
  }

  // YOU ARE BECOMING READABLE, said out loud, on the screen that fixes it.
  //
  // repetitionFatigue charges up to 12% extra energy drain for holding a dial
  // at an extreme five weeks running, and tendencyProfile lets an opposing
  // analyst set up against a manager who repeats himself. Neither had a word
  // anywhere in the UI: the squad tired faster every week with no cause on any
  // page, and the first news of being read was one commentary line at kick-off,
  // and only against one coach archetype. A cost the player cannot see is not a
  // trade-off, it is a bug with a spreadsheet behind it.
  const streaks = game.dialStreak ?? {}
  const worstDial = (['tempo', 'aggression', 'defLine'] as const)
    .map(k => ({ k, n: streaks[k] ?? 0 }))
    .sort((a, b) => b.n - a.n)[0]
  const repPct = Math.round((repetitionFatigue(game) - 1) * 100)

  return (
    <DiscScope colors={club.colors}>
      <div className="tq">
      <div className="tab-bar">
        {/* named for what is on it: role chips on a pitch (user: "change the
            tactics to roles") */}
        <button className={ttab === 'tactics' ? 'active' : ''} onClick={() => setTtab('tactics')}>{t('tacticsScreen.tabRoles')}</button>
        <button className={ttab === 'setp' ? 'active' : ''} onClick={() => setTtab('setp')}>{t('tacticsScreen.tabSetPiece')}</button>
        <button className={ttab === 'bench' ? 'active' : ''} onClick={() => setTtab('bench')}>{t('tacticsScreen.tabBench')}</button>
        <button className={ttab === 'prep' ? 'active' : ''} onClick={() => setTtab('prep')}>{t('tacticsScreen.tabPrep')}</button>
        <button className={ttab === 'plan' ? 'active' : ''} onClick={() => setTtab('plan')}>{t('tacticsScreen.tabPlan')}</button>
      </div>

      {repPct > 0 && worstDial && (
        /* THE PHYSIO SAYS IT (player report, 1.9.8): there is no conditioning
           coach on the staff; the physio, who owns condition and recovery,
           signs the warning by name, as on the Medical screen. One line on
           the sheet since 2.0: the cost as a figure, the reason beside it. */
        <Sheet className="tq-sheet ln" data-tq="word">
          <Section title={t('tacticsScreen.condCoach', {
            who: game.staffPeople?.physio ? t('medical.physioNamed', { name: game.staffPeople.physio.name }) : t('medical.headPhysio'),
          })} help="tactics.repeat">
            <div className="tq-word">
              <span className="k-n">+{repPct}%</span>
              <span className="tq-word-l">{t('tacticsScreen.condLine', {
                n: worstDial.n,
                dial: t(worstDial.k === 'defLine' ? 'tacticsScreen.dialDefLine'
                  : worstDial.k === 'tempo' ? 'tacticsScreen.dialTempo' : 'tacticsScreen.dialAggression'),
                pct: repPct,
              })}</span>
            </div>
          </Section>
        </Sheet>
      )}

      {ttab === 'tactics' && <>
        <Sheet className="tq-sheet ln" data-tq="roles">
          {/* no heading: it would only say the tab's name again. The count of
              roles set and the "?" are the whole of it. */}
          <Section>
            <div className="tq-count">
              <span><b className="k-n">{tac.lineup.slice(0, 15).filter((_, i) => tac.roles?.[i] != null).length}</b> / 15</span>
              <Help id="tactics.roles" />
            </div>
            {/* THE BOARD (2.0 menus): the team sheet board's field and the
                match's discs, the fifteen where they stand. A tap on a man
                opens his roles. */}
            <div className="form-pitch tq-pitch ln-pitch" role="group" aria-label={t('tacticsScreen.tabRoles')}>
              <HalfPitch />
              {BOARD_SPOTS.map(([u, v], i) => {
                const pid = tac.lineup[i]
                const p = pid != null ? game.players[pid] : null
                const role = tac.roles?.[i] != null ? ROLE_BY_ID[tac.roles![i]!] : null
                const at = pitchAt(u, v)
                return (
                  <button key={i} className="form-chip" data-slot={i}
                    style={{ '--fx': `${at.x}%`, '--fy': `${at.y}%` } as React.CSSProperties}
                    aria-label={`${XV_SLOTS[i].shirt} ${p ? p.name : t('tacticsScreen.emptySlot')}${role ? `, ${t(role.name)}` : ''}`}
                    onClick={() => setRoleSlot(i)}>
                    <Disc kit={kit} num={XV_SLOTS[i].shirt} size={28} />
                    <span className="fc-name">{p ? surname(p.name) : '-'}</span>
                    {role && <span className="fc-role">{t(role.short)}</span>}
                  </button>
                )
              })}
            </div>
          </Section>
        </Sheet>
        {/* under the roles, never beside a dial (owner, 1.9.17) */}
        <AdPlaceMark place="roles-foot" />
      </>}

      {ttab === 'setp' && <div className="game-pick sp-sub" role="tablist" aria-label={t('tacticsScreen.tabSetPiece')}>
        {SP_SUBS.map(([id, label]) => (
          <button key={id} role="tab" aria-selected={spSub === id} className={spSub === id ? 'sel' : ''}
            data-sp-sub={id} onClick={() => setSpSub(id)}>{t(label)}</button>
        ))}
      </div>}

      {ttab === 'setp' && spSub === 'calls' && <>
        {/* THE CALLS, AS LINE DRAWINGS (the decluttered trial). Each question
            is its drawings in rows and nothing else: the chosen one green over
            a line, its one line of reading under the row, how well drilled it
            is at the right of the heading and a tag only when that is worth
            or costing something today. How well the other calls are drilled
            is in Notes; the rule is the "?" (help.tactics.setPiece). */}
        <Sheet className="tq-sheet ln" data-tq="calls">
        {([['lineout', 'tacticsScreen.lineoutCall', DEFAULT_LINEOUT, 'lineoutCall'],
           ['scrum', 'tacticsScreen.scrumCall', DEFAULT_SCRUM, 'scrumCall']] as const).map(([kind, heading, dflt, key]) => {
          const cur = ROUTINES.find(r => r.kind === kind && (tac[key] ?? dflt) === r.id)
          const ce = cur ? routineEffect(club, cur.id) : null
          return (
          <Section key={kind} title={t(heading)} help={kind === 'lineout' ? 'tactics.setPiece' : undefined}
            right={ce ? t('tacticsScreen.drilled', { pct: Math.round(ce.drilled) }) : undefined}>
            <Choices cols={kind === 'lineout' ? 3 : 4} className={`routine-grid sp-routines sp-${kind}`}>
              {ROUTINES.filter(r => r.kind === kind).map(r => {
                const on = (tac[key] ?? dflt) === r.id
                return (
                  <button key={r.id} className={`speech-tile sp-call ln-choice${on ? ' sel' : ''}`} aria-pressed={on}
                    data-call={r.id} title={t(r.desc)}
                    onClick={() => { tac[key] = r.id; noteUse('playbook'); touch() }}>
                    {kind === 'lineout' ? <LineoutDiagram call={r.id} /> : <ScrumDiagram call={r.id} />}
                    <span className="sp-txt"><b>{t(r.name)}</b></span>
                  </button>
                )
              })}
            </Choices>
            {cur && ce && (
              <Line data-lead={cur.id}>
                {t(cur.desc)}
                {(ce.mult >= 1.02 || ce.mult <= 0.98) && <>{' '}<Tag tone={ce.mult >= 1.02 ? 'gold' : 'danger'}>
                  {(ce.mult >= 1.02 ? t('tacticsScreen.worth', { pct: Math.round((ce.mult - 1) * 100) })
                    : t('tacticsScreen.costing', { pct: Math.round((1 - ce.mult) * 100) })).replace(/^[,\u3001\uff0c\s]+/, '')}
                </Tag></>}
              </Line>
            )}
          </Section>
          )
        })}
        <Notes>
          {(['lineout', 'scrum'] as const).map(kind => (
            <p key={kind} data-drilled={kind}><b>{t(kind === 'lineout' ? 'tacticsScreen.lineoutCall' : 'tacticsScreen.scrumCall')}.</b>{' '}
              {ROUTINES.filter(r => r.kind === kind).map(r => `${t(r.name)}: ${t('tacticsScreen.drilled', { pct: Math.round(routineEffect(club, r.id).drilled) })}`).join(' · ')}</p>
          ))}
        </Notes>
        </Sheet>
        <div className="spacer" />
      </>}

      {/* the attacking moves off that platform (1.8.1, game/moves.ts) */}
      {ttab === 'setp' && spSub === 'moves' && <>
        <MovesSection game={game} club={club} touch={touch} />
        <div className="spacer" />
      </>}

      {ttab === 'setp' && spSub === 'kicking' && <>
        <Sheet className="tq-sheet ln" data-tq="kicking">
        {/* THE KICKERS, UNDER THE POSTS (2.0 menus): the two jobs as two discs
            on the grass, first and second, each a door to the squad in
            goal-kicking order. THE WHOLE SQUAD, not the fifteen (owner,
            v1.1.18). Naming a man who is not on the pitch is safe: the engine
            only honours a named kicker it finds on the field and uninjured,
            so otherwise the assistant's best-boot pick stands. The rule is
            the "?" (help.tactics.kickers). */}
        <Section title={t('tacticsScreen.goalKickers')} help="tactics.kickers">
          {/* the two jobs as rows (board Kicking): a disc, the job, who has
              it or the assistant's pick, and a chevron to the squad */}
          <div className="tq-kick-rows">
            {[0, 1].map(slot => {
              const cur = (tac.kickers ?? [])[slot] ?? null
              const p = cur != null ? game.players[cur] : undefined
              const at = cur != null ? tac.lineup.indexOf(cur) : -1
              return (
                <button key={slot} className="kick-btn tq-kicker" onClick={() => setKickSlot(slot)} aria-haspopup="dialog">
                  {p ? <Disc kit={kit} num={at >= 0 ? at + 1 : undefined} size={36} label={p.name} />
                    : <span className="tq-kicker-none" aria-hidden="true">{slot + 1}</span>}
                  <span className="tq-kicker-job">{t(slot === 0 ? 'tacticsScreen.firstKicker' : 'tacticsScreen.secondKicker')}</span>
                  <span className="tq-kicker-nm">{p ? `${surname(p.name)} · ${p.a.goa}` : t('tacticsScreen.assistantPicks')}</span>
                  <svg className="tq-chev" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3l5 5-5 5" /></svg>
                </button>
              )
            })}
          </div>
        </Section>
        {/* THREE CHOICES, EACH DRAWN: getting out of the 22, the kind of
            kick, and the kickable penalty. Four drawings abreast on the
            grass; the chosen one's line under them. Unset is no exit plan,
            Balanced and Ask, on the screen and in the engine alike. */}
        {([
          ['exit', 'tacticsScreen.exiting', tac.exit ?? null, (id: string) => { tac.exit = id as typeof tac.exit },
            [['box', 'tacticsScreen.exitBox', 'tacticsScreen.exitBoxDesc'], ['long', 'tacticsScreen.exitLong', 'tacticsScreen.exitLongDesc'],
             ['counter', 'tacticsScreen.exitCounter', 'tacticsScreen.exitCounterDesc'], ['fifty22', 'tacticsScreen.exitFifty22', 'tacticsScreen.exitFifty22Desc']]],
          ['kick', 'tacticsScreen.kickStyle', tac.kickStyle ?? 'balanced', (id: string) => { tac.kickStyle = id as typeof tac.kickStyle },
            [['territory', 'tacticsScreen.kickTerritory', 'tacticsScreen.kickTerritoryDesc'], ['contest', 'tacticsScreen.kickContest', 'tacticsScreen.kickContestDesc'],
             ['attack', 'tacticsScreen.kickAttack', 'tacticsScreen.kickAttackDesc'], ['balanced', 'tacticsScreen.kickBalanced', 'tacticsScreen.kickBalancedDesc']]],
          ['pen', 'tacticsScreen.kickablePenalty', tac.penaltyCall ?? 'ask', (id: string) => { tac.penaltyCall = id as typeof tac.penaltyCall },
            [['ask', 'tacticsScreen.penAsk', 'tacticsScreen.penAskDesc'], ['posts', 'tacticsScreen.penPosts', 'tacticsScreen.penPostsDesc'],
             ['corner', 'tacticsScreen.penCorner', 'tacticsScreen.penCornerDesc'], ['tap', 'tacticsScreen.penTap', 'tacticsScreen.penTapDesc']]],
        ] as [string, string, string | null, (id: string) => void, [string, string, string][]][]).map(([g, heading, cur, set, opts]) => (
          <Section key={g} title={t(heading)}>
            <Choices cols={4} className="sp-grid">
              {opts.map(([id, label, desc]) => {
                const on = cur === id
                return (
                  <button key={id} className={`speech-tile sp-card ln-choice${on ? ' sel' : ''}`} aria-pressed={on} data-opt={`${g}-${id}`} title={t(desc)}
                    onClick={() => { set(id); touch() }}>
                    {g === 'exit' ? <ExitDiagram id={id} /> : g === 'kick' ? <KickStyleDiagram id={id} /> : <PenaltyDiagram id={id} />}
                    <b>{t(label)}</b>
                  </button>
                )
              })}
            </Choices>
            {cur && <Line data-opt-line={g}>{t(opts.find(o => o[0] === cur)?.[2] ?? '')}</Line>}
          </Section>
        ))}
        </Sheet>
        {kickSlot != null && (() => {
          const setKicker = (v: number | null) => {
            const ks = [...(tac.kickers ?? [null, null])]
            ks[kickSlot] = v
            tac.kickers = ks
            setKickSlot(null)
            touch()
          }
          const club = game.clubs[game.userClubId]
          const squad = club.players.map(id => game.players[id])
            .filter((p): p is Player => !!p && !p.onLoan)
            .sort((a, b) => b.a.goa - a.a.goa)
          const cur = (tac.kickers ?? [])[kickSlot] ?? null
          const title = t(kickSlot === 0 ? 'tacticsScreen.first' : 'tacticsScreen.second')
          return (
            <Veil onClose={() => setKickSlot(null)} boxClassName="modal lead-sheet" role="dialog" label={title}>
              <div className="grab" />
              <SectionTitle sub={t('tacticsScreen.kickerSheetSub')}>{t('tacticsScreen.goalKickers')}: {title}</SectionTitle>
              <div className="lead-list">
                <table className="dtable"><tbody>
                  {squad.map(p => (
                    <tr key={p.id} className={p.id === cur ? 'sel' : undefined} {...rowNavTr(() => setKicker(p.id))}>
                      <td><PosBadge pos={p.pos} /></td>
                      <td className="name">{p.name}</td>
                      <td className="lead-bar"><span style={{ width: `${p.a.goa * 5}%` }} /></td>
                      <td className="num"><b>{p.a.goa}</b></td>
                    </tr>
                  ))}
                </tbody></table>
              </div>
              <button className="btn ghost block" onClick={() => setKicker(null)}>{t('tacticsScreen.assistantPicks')}</button>
            </Veil>
          )
        })()}

        <div className="spacer" />
      </>}


      {ttab === 'bench' && <>
        {/* The bench economy (F4): a modern 23 is an argument about the last
            twenty minutes, so it is a page. One sheet since 2.0, in the
            owner's order (round 5): the split as three sets of pips, the
            eight on the grass with what each has been told, then the briefs
            that change them. The two paragraphs under the clock and the key
            to the briefs are the "?" (help.tactics.bench, help.tactics.briefs). */}
        <Sheet className="tq-sheet ln" data-tq="bench">
        {(() => {
          const want = splitFor(club)
          const got = actualSplit(game, club)
          const legal = benchFrontRow(game, club)
          if (legal && want === got) return null
          return (
            <Section data-bench-warn={legal ? 'split' : 'law3'} help={legal ? undefined : 'tactics.law3'}
              title={<Tag tone={legal ? 'gold' : 'danger'}>{legal ? t(SPLITS.find(x => x.id === got)?.name ?? '') : t('tacticsScreen.noFrontRow').trim().replace(/[.\u3002]$/, '')}</Tag>}>
              {legal && <Line style={{ marginTop: 0 }}>{t('tacticsScreen.splitMismatch', {
                want: t(SPLITS.find(x => x.id === want)?.name ?? '').toLowerCase(),
                got: t(SPLITS.find(x => x.id === got)?.name ?? '').toLowerCase(),
              })}</Line>}
            </Section>
          )
        })()}
        <Section title={t('tacticsScreen.benchSplit')} help="tactics.bench">
          <Choices cols={3} className="routine-grid split-grid">
            {SPLITS.map(sp => {
              const on = splitFor(club) === sp.id
              const fw = sp.seats.filter(x => ['LP', 'HK', 'TP', 'LK', 'FL', 'N8'].includes(x.pos[0])).length
              return (
                <button key={sp.id} className={`speech-tile ln-choice${on ? ' sel' : ''}`} aria-pressed={on} data-split={sp.id} title={t(sp.desc)}
                  onClick={() => {
                    tac.bench = sp.id as BenchSplit
                    // the seats changed shape, so the men in them are re-chosen
                    refillBench(game, club)
                    touch()
                  }}>
                  {/* the pips are the drawing: forwards filled, backs open */}
                  <SplitPips seats={sp.seats} label={t('tacticsScreen.splitCount', { fw, bk: 8 - fw })} />
                  <b>{t(sp.name)}</b>
                </button>
              )
            })}
          </Choices>
          <Line>{t(SPLITS.find(x => x.id === splitFor(club))?.desc ?? '')}</Line>
          {/* when the bench counts (64 minutes, three on) is the "?" */}
        </Section>
        <Section title={t('tacticsScreen.b23Bench')} help="tactics.briefs">
          <div className="tq-bench ln-pitch">
            <TheReplacements game={game} club={club} />
          </div>
        {/* The briefs fold until asked for (1.8.0): the drawing is the reading;
            this is the changing, and a full-width row keeps the 44px tap floor. */}
        <button className="tq-fold" aria-expanded={briefsOpen} data-briefs-toggle
          onClick={() => setBriefsOpen(v => !v)}>
          <span>{t(briefsOpen ? 'tacticsScreen.closeBriefs' : 'tacticsScreen.changeBriefs')}</span><span aria-hidden="true">›</span>
        </button>
        {briefsOpen && <>
        <div className="brief-list">
          {seats.map((seat, i) => {
            const pid = tac.lineup[15 + i]
            const p = pid != null ? game.players[pid] : null
            const cur = briefForSeat(club, i)
            return (
              <div className="brief-row" key={i}>
                <div className="brief-who">
                  <span className="num has-disc"><Disc kit={kit} num={seat.shirt} size={24} /></span>
                  <span className="nm">{p ? surname(p.name) : <span className="muted">{t('tacticsScreen.emptySeat')}</span>}</span>
                </div>
                <div className="preset-row">
                  {BRIEFS.map(b => (
                    <button key={b.id} className={`preset-chip${cur === b.id ? ' on' : ''}`} title={`${t(b.name)}. ${t(b.desc)}`}
                      aria-label={t(b.name)} aria-pressed={cur === b.id} data-brief={b.id}
                      onClick={() => {
                        const arr = [...(tac.briefs ?? new Array(8).fill(null))]
                        while (arr.length < 8) arr.push(null)
                        arr[i] = b.id as Brief
                        tac.briefs = arr
                        touch()
                      }}><BriefIcon brief={b.id} /> {t(b.short)}</button>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
        </>}
        </Section>
        </Sheet>
        <div className="spacer" />
      </>}

      {ttab === 'prep' && <>
        {/* A FEW OPTIONS TO SELECT (owner, 1.8.3: "Prep page - simplify, too
            much text, just a few options to select"), on one sheet since 2.0.

            THE LEAD is who is coming: their attack drawn on the grass in
            their own kit, their two styles as tags, and the soft spot the
            analyst names, with his claim in one line.

            THE WEEK'S FOCUS: five icons abreast and one line for what the
            chosen one buys and costs. The analyst's pick wears a gold mark;
            a second tap still clears a focus.

            THE PLAN FOR THIS OPPONENT: the response plans by name, stacked.

            Everything the manager reads rather than picks (the analyst's
            record, the report, their style, what each plan is for) is behind
            the one info button, closed by default. */}
        {(() => {
          const fx = userFixtureThisWeek(game)
          const oppId = fx ? (fx.homeId === game.userClubId ? fx.awayId : fx.homeId) : null
          const read = oppId ? analystRead(game, oppId) : null
          const opp = oppId ? game.clubs[oppId] : undefined
          const theirs = opp ? stylesOf(game, opp) : null
          return <Sheet className="tq-sheet ln" data-tq="prep">
            {opp && theirs && (
              <Section title={t('tacticsScreen.prepVs', { club: opp.short })} data-prep-lead>
                {/* who is coming: their attack drawn small, their two styles
                    by name and the soft spot the analyst names. The analyst's
                    own words are behind the info button with his record. */}
                <div className="tq-lead">
                  <div className="tq-lead-art"><DiscScope colors={opp.colors}><StyleDiagram id={theirs.atk} /></DiscScope></div>
                  <div className="tq-lead-txt">
                    <b className="tq-lead-name">{t(atkName(theirs.atk))}</b>
                    <span className="tq-lead-tags"><Tag>{t(defName(theirs.def))}</Tag>{read && <Tag tone="gold">{unitLabel(read.unit)}</Tag>}</span>
                  </div>
                </div>
              </Section>
            )}
            <Section title={t('tacticsScreen.matchPrep')} help="training.prep">
              <Choices cols={5} className="prep-grid" role="radiogroup" aria-label={t('tacticsScreen.matchPrep')}>
                {(['attack', 'defence', 'setpiece', 'fitness', 'recovery'] as const).map(k => {
                  const on = game.matchPrep === k
                  const I = PREP_ICON[k]
                  return (
                    <button key={k} className={`speech-tile prep-card ln-choice${on ? ' sel' : ''}`} role="radio" aria-checked={on} data-prep={k}
                      onClick={() => { game.matchPrep = game.matchPrep === k ? undefined : k; touch() }}>
                      <span className="prep-ico"><I /></span>
                      <b>{prepLabel(k)}</b>
                      {read?.prep === k && <span className="prep-tag tq-pick" data-analyst-pick role="img" aria-label={t('tacticsScreen.prepAnalystPick')} title={t('tacticsScreen.prepAnalystPick')} />}
                    </button>
                  )
                })}
              </Choices>
              {/* one line, and only once a focus is chosen */}
              {game.matchPrep && <Line className="prep-line" data-prep-line>
                {t({
                  attack: 'tacticsScreen.prepAttackLong',
                  defence: 'tacticsScreen.prepDefenceLong',
                  setpiece: 'tacticsScreen.prepSetpieceLong',
                  fitness: 'tacticsScreen.prepFitnessLong',
                  recovery: 'tacticsScreen.prepRecoveryLong',
                }[game.matchPrep])}
              </Line>}
            </Section>
            {prepOpp && (
              <Section title={t('oppreport.planTitle')} right={
                <button className={`prep-info${prepInfo ? ' on' : ''}`} data-prep-info aria-expanded={prepInfo}
                  aria-label={t('tacticsScreen.prepInfo')} title={t('tacticsScreen.prepInfo')}
                  onClick={() => setPrepInfo(!prepInfo)}>i</button>
              }>
                <ResponsePlans />
                {prepInfo && <div className="prep-detail">
                  <AnalystCard />
                  <OppReportCard />
                  <TheirStyle />
                </div>}
              </Section>
            )}
          </Sheet>
        })()}
      </>}

      {ttab === 'plan' && <div className="game-pick sp-sub" role="tablist" aria-label={t('tacticsScreen.tabPlan')}>
        {([['styles', 'styles.viewStyles'], ['tune', 'styles.viewTune']] as const).map(([id, label]) => (
          <button key={id} role="tab" aria-selected={planSub === id} className={planSub === id ? 'sel' : ''}
            data-plan-sub={id} onClick={() => setPlanSub(id)}>{t(label)}</button>
        ))}
      </div>}

      {ttab === 'plan' && planSub === 'styles' && <>
        {/* TWO KINDS OF ATTACK, ONE LINE APART (owner, 1.8.3: "why am I
            selecting attack on playbook page and then again on this page").
            They are different levers: the style here is how the side plays
            every phase (its dials), the Playbook's calls are named moves run
            off particular ball. So the view is named for what it is, and the
            other half is one tap away rather than explained at length. */}
        <StylesSection game={game} club={club} touch={touch} toPlaybook={() => { setSpSub('moves'); setTtab('setp') }} />
        <div className="spacer" />
      </>}

      {ttab === 'plan' && planSub === 'tune' && <>
        {/* FINE TUNE, ON ONE SHEET (2.0 menus). The lead is the pitch in its
            three zones with what the side does in each (v1.8.0: the one
            decision a coach makes in a particular part of the field); then
            the one-tap plans and the manager's own two; then the dials, each
            a bar with a clear mark. The subheadings that explained are "?"
            entries (help.tactics.zones, quickPlans, dials) and each zone
            plan's line is in Notes. */}
        <Sheet className="tq-sheet ln" data-tq="tune">
        {/* THE LEAD (approved board TuneB, 8 Dec): the pitch upright in
            hairlines, our defensive line as a dashed green line with the
            fifteen behind it, the width as a bar at the foot. It stands
            further up as line speed rises and spreads as width does; the
            two readings sit beside it. */}
        <Section className="tq-lead-pitch" data-shape={`${tac.defLine ?? 50} ${tac.defWidth ?? 50}`}>
          <TunePitch line={tac.defLine ?? 50} width={tac.defWidth ?? 50} />
          <div className="tq-lead-reads">
            {DEF_SLIDER_INFO.map(i => {
              const r = defSliderReadout(i.key, tac[i.key] ?? 50)
              const cut = r.search(/[:\uff1a\u3002]/)
              return <div key={i.key}><b>{t(i.label)}</b><span>{(cut > 0 ? r.slice(0, cut) : r).trim()}</span></div>
            })}
          </div>
        </Section>
        {/* THE EIGHT DIALS, THREE ABREAST: with the ball, without it (the
            physicality dial cuts both ways, so it leads the second row, as
            the board has it), and the two at the breakdown */}
        <Section className="ln-group" title={t('tacticsScreen.withTheBall')} help="tactics.dials"
          right={(() => { const sty = stylesOf(game, club); return sty ? t(atkName(sty.atk)) : undefined })()}>
          <StepGrid cols={3} className="dial-grid">{SLIDER_INFO.filter(i => i.key !== 'aggression').map(slider)}</StepGrid>
        </Section>
        <Section className="ln-group" title={t('tacticsScreen.withoutTheBall')}
          right={(() => { const sty = stylesOf(game, club); return sty ? t(defName(sty.def)) : undefined })()}>
          <StepGrid cols={3} className="dial-grid">{SLIDER_INFO.filter(i => i.key === 'aggression').map(slider)}{DEF_SLIDER_INFO.map(defSlider)}</StepGrid>
        </Section>
        {/* THE BREAKDOWN, BOTH WAYS (1.7.3) */}
        <Section className="ln-group" title={t('tacticsScreen.atBreakdown')}>
          <StepGrid cols={3} className="dial-grid">{BRK_SLIDER_INFO.map(brkSlider)}</StepGrid>
        </Section>
        {/* the whole reading, for the meter last tapped */}
        {dialOpen && <Line className="tq-dial-read" role="status" data-dial-read={dialOpen}>{dialRead(dialOpen)}</Line>}
        {/* one choice of three for each zone: the zone's name, the plan's
            name and three pips; a tap steps to the next plan */}
        <Section className="ln-group" title={t('tacticsScreen.byZone')} help="tactics.zones">
          <StepGrid cols={3} className="tq-zone-cols">
          {(['own22', 'middle', 'opp22'] as ZoneId[]).map(z => {
            const cur = zonePlan(z, tac.zones?.[z])
            const at = ZONE_PLANS[z].findIndex(pl => pl.id === cur.id)
            const next = ZONE_PLANS[z][(at + 1) % ZONE_PLANS[z].length]
            return (
              <StepMeter key={z} className="tq-zone" tone="action" icon={ZONE_ICON[z]} data-zone={`${z}-${cur.id}`} title={t(cur.desc)}
                label={t(`tacticsScreen.zone_${z}`)} word={t(cur.name)} level={at + 1} max={ZONE_PLANS[z].length}
                onStep={() => { tac.zones = { ...(tac.zones ?? {}), [z]: next.id }; touch() }} />
            )
          })}
          </StepGrid>
        </Section>
        <Section className="ln-group" title={t('tacticsScreen.quickGamePlans')} help="tactics.quickPlans">
        <div className="preset-row tq-chips">
          {PRESETS.map(p => (
            <button key={p.id} className="preset-chip" title={t(p.desc)}
              onClick={() => { Object.assign(tac, p.values); setPlanMsg(dialLine(tac)); touch() }}>
              {t(p.name)}
            </button>
          ))}
        {/* THE MANAGER'S OWN PLANS (owner, v1.2.7). Two slots (store.ts). An
            empty one saves what is on the dials now - everything on this
            screen except the team sheet - and a full one puts it back; the
            small button beside it overwrites. */}
          {(['A', 'B'] as const).map((letter, i) => {
            if (i >= planSlots()) return null
            const slot = game.gamePlans?.[i]
            const snapshot = () => {
              const { lineup: _lineup, ...values } = tac
              const next = [...(game.gamePlans ?? [])]
              while (next.length < i) next.push(undefined as unknown as NonNullable<typeof game.gamePlans>[number])
              next[i] = { name: letter, values: JSON.parse(JSON.stringify(values)) }
              game.gamePlans = next
              setPlanMsg(dialLine(tac)); touch()
            }
            if (!slot) {
              return (
                <button key={letter} className="preset-chip plan-empty" onClick={snapshot} title={t('tacticsScreen.planSaveTitle')}
                  aria-label={t('tacticsScreen.planSave', { n: letter })}>
                  <Glyph name="save" /> {letter}
                </button>
              )
            }
            return (
              <span key={letter} className="plan-slot">
                <button className="preset-chip plan-load" title={dialLine({ ...tac, ...slot.values })}
                  onClick={() => { Object.assign(tac, JSON.parse(JSON.stringify(slot.values))); setPlanMsg(dialLine(tac)); touch() }}>
                  {t('tacticsScreen.planLoad', { n: slot.name })}
                </button>
                <button className="preset-chip plan-over" title={t('tacticsScreen.planOverTitle', { n: slot.name })} aria-label={t('tacticsScreen.planOverTitle', { n: slot.name })}
                  onClick={snapshot}><Glyph name="save" /></button>
              </span>
            )
          })}
        </div>
        {/* the quick plans move the same four dials, so they get an answer */}
        {planMsg && (
          <Line className="sheet-log" role="status">
            {t('tacticsScreen.planSet', { dials: planMsg })}
          </Line>
        )}
        </Section>
        <Notes>
          <p data-tune-note>{(() => { const sty = stylesOf(game, club)!; return t('styles.tuneNote', { atk: t(atkName(sty.atk)), def: t(defName(sty.def)) }) })()}</p>
          {/* the assistant's one line on the plan: the voice stays, in Notes */}
          <p className="tq-voice">{assistantAdvice(game)}</p>
          {(['own22', 'middle', 'opp22'] as ZoneId[]).map(z => {
            const cur = zonePlan(z, tac.zones?.[z])
            return <p key={z}><b>{t(`tacticsScreen.zone_${z}`)}: {t(cur.name)}.</b> {t(cur.desc)}</p>
          })}
          {/* what each end of a meter means */}
          {[...SLIDER_INFO, ...DEF_SLIDER_INFO, ...BRK_SLIDER_INFO].map(i => (
            <p key={i.key} data-ends={i.key}><b>{t(i.label)}.</b> {t(i.lo)} · {t(i.hi)}</p>
          ))}
        </Notes>
        </Sheet>
      </>}

      {roleSheet()}
      <div className="spacer" />
      </div>
    </DiscScope>
  )
}

/** The Fine tune lead (board TuneB): a whole pitch upright in hairlines, we
 *  attack up the page. Our defence is the dashed green line with six on it
 *  and three behind; it stands higher as line speed rises and spreads as
 *  width does. The bar at the foot is the width. */
function TunePitch({ line, width }: { line: number; width: number }) {
  const y = 150 - line * 0.4
  const spread = 50 + width * 0.3
  const xs = Array.from({ length: 6 }, (_, i) => 85 - spread + (i * 2 * spread) / 5)
  const hair = { fill: 'none', stroke: 'var(--dg-chalk-soft)' }
  const faint = { fill: 'none', stroke: 'var(--dg-chalk-faint)', strokeDasharray: '3 5' }
  return (
    <svg className="tq-tune-pitch" viewBox="0 0 170 210" aria-hidden="true" focusable="false">
      <rect x={1} y={1} width={168} height={208} rx={2} style={hair} />
      <line x1={1} y1={105} x2={169} y2={105} style={hair} />
      <line x1={1} y1={24} x2={169} y2={24} style={hair} /><line x1={1} y1={186} x2={169} y2={186} style={hair} />
      <line x1={1} y1={62} x2={169} y2={62} style={faint} /><line x1={1} y1={148} x2={169} y2={148} style={faint} />
      <line x1={8} y1={y} x2={162} y2={y} style={{ stroke: 'var(--primary)', strokeDasharray: '4 4' }} />
      <g style={{ fill: 'var(--primary)' }}>
        {xs.map((x, i) => <circle key={i} cx={x} cy={y} r={5} />)}
        <circle cx={85 - spread * 0.5} cy={y + 22} r={5} /><circle cx={85 + spread * 0.5} cy={y + 22} r={5} /><circle cx={85} cy={Math.min(y + 48, 176)} r={5} />
      </g>
      <line x1={85 - spread} y1={196} x2={85 + spread} y2={196} style={{ stroke: 'var(--primary)', strokeWidth: 2 }} />
      <circle cx={85 - spread} cy={196} r={3} style={{ fill: 'var(--primary)' }} /><circle cx={85 + spread} cy={196} r={3} style={{ fill: 'var(--primary)' }} />
    </svg>
  )
}

/**
 * The analyst's read on the next opponent (8-batch feedback). He names a soft
 * spot and the week's work to exploit it. Follow him and a sound read is worth
 * a few percent on the day; he is right most of the time, not every time, and
 * his record is on the card so you can judge him yourself.
 *
 * Reading only since 1.8.3: following him is tapping the focus chip that
 * wears his tag, on the Prep tab above the info panel this card sits in.
 */
function AnalystCard() {
  const game = useStore(s => s.game)!
  const fx = userFixtureThisWeek(game)
  if (!fx) {
    return (
      <div className="card" style={{ ...acc('var(--gold)') }}>
        <div className="fact-label">{t('analyst.theAnalyst')}</div>
        <div className="meta">{t('analyst.noMatchToStudy', subjectVar(game.analystGender))}</div>
      </div>
    )
  }
  const oppId = fx.homeId === game.userClubId ? fx.awayId : fx.homeId
  const opp = game.clubs[oppId]
  const read = analystRead(game, oppId)
  if (!read || !opp) return null
  return (
    <div className="card" style={{ ...acc('var(--gold)') }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <div className="fact-label">{t('analyst.analystOn', { club: opp.short })}</div>
        <div className="meta" style={{ fontSize: '0.6875rem' }}>{analystForm(game)}</div>
      </div>
      <div className="meta" style={{ marginTop: 2 }}>
        <b style={{ color: 'var(--gold)' }}>{unitLabel(read.unit)}.</b> {analystClaim(read)}
      </div>
    </div>
  )
}

/**
 * The opposition's standing instruction and the assistant's answer to it (F23,
 * moved to Prep in 1.6.5). Reading only since 1.8.3: the answer is set with
 * the Counter their style plan chip, which carries the same four dials.
 */
function TheirStyle() {
  const game = useStore(s => s.game)!
  const fx = userFixtureThisWeek(game)
  if (!fx) return null
  const opp = game.clubs[fx.homeId === game.userClubId ? fx.awayId : fx.homeId]
  const ph = philosophyOf(opp)
  const ctr = counterTo(opp?.philosophy)
  if (!ph || !ctr) return null
  return (
    <div className="card">
      <div className="fact-label">{t('tacticsScreen.theyPlay', { club: opp.short, style: t(ph.name).toLowerCase() })}</div>
      <div className="meta">{t(ph.blurb)}</div>
      <div className="meta muted">{dialLine(opp.tactic)}</div>
      <div className="meta" style={{ marginTop: 6 }}>
        <b>{t('tacticsScreen.assistant')}</b> {t(ctr.line)}
      </div>
    </div>
  )
}
