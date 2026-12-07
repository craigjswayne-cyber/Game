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
import { acc, accLine } from '../accent'
import { surname } from '../../game/surname'
import { Bar, Section, Sheet, Tag } from '../kit/index'
import { BOARD_SPOTS, BoardGrass, boardAt, boardKit } from '../PickBoard'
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

  const slider = (info: typeof SLIDER_INFO[number]) => (
    <div className="slider-row" key={info.key}>
      <div className="lbls"><span>{t(info.lo)}</span><b style={{ color: 'var(--info)' }}>{t(info.label)}</b><span>{t(info.hi)}</span></div>
      <input type="range" min={0} max={100} value={tac[info.key]}
        aria-label={t(info.label)} aria-valuetext={`${tac[info.key]}: ${sliderReadout(info.key, tac[info.key])}`}
        onChange={e => { tac[info.key] = Number(e.target.value); touch() }} />
      <div className="meta" style={{ fontSize: '0.6875rem', marginTop: 2 }}>{sliderReadout(info.key, tac[info.key])}</div>
    </div>
  )

  // The without-ball dials (18D). Same row shell, but these live off the
  // preset system and default to 50 when a save predates them.
  // the breakdown dials (1.7.3): the same row shell, 50 when a save predates them
  const brkSlider = (info: typeof BRK_SLIDER_INFO[number]) => (
    <div className="slider-row" key={info.key}>
      <div className="lbls"><span>{t(info.lo)}</span><b style={{ color: 'var(--info)' }}>{t(info.label)}</b><span>{t(info.hi)}</span></div>
      <input type="range" min={0} max={100} value={tac[info.key] ?? 50}
        aria-label={t(info.label)} aria-valuetext={`${tac[info.key] ?? 50}: ${brkSliderReadout(info.key, tac[info.key] ?? 50)}`}
        onChange={e => { tac[info.key] = Number(e.target.value); touch() }} />
      <div className="meta" style={{ fontSize: '0.6875rem', marginTop: 2 }}>{brkSliderReadout(info.key, tac[info.key] ?? 50)}</div>
    </div>
  )

  const defSlider = (info: typeof DEF_SLIDER_INFO[number]) => (
    <div className="slider-row" key={info.key}>
      {/* t(), like its sibling above. DEF_SLIDER_INFO's strings became KEYS in
          the translation sweep and this one render site was left reading them
          raw, so the live screen showed "tactics.sliderDefLineLo" to anybody
          who scrolled to Without the Ball (owner screenshot, 25 Aug). */}
      <div className="lbls"><span>{t(info.lo)}</span><b style={{ color: 'var(--info)' }}>{t(info.label)}</b><span>{t(info.hi)}</span></div>
      <input type="range" min={0} max={100} value={tac[info.key] ?? 50}
        aria-label={t(info.label)} aria-valuetext={`${tac[info.key] ?? 50}: ${defSliderReadout(info.key, tac[info.key] ?? 50)}`}
        onChange={e => { tac[info.key] = Number(e.target.value); touch() }} />
      <div className="meta" style={{ fontSize: '0.6875rem', marginTop: 2 }}>{defSliderReadout(info.key, tac[info.key] ?? 50)}</div>
    </div>
  )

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
        <Sheet className="tq-sheet" data-tq="word">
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
        <Sheet className="tq-sheet" data-tq="roles">
          <Section title={t('tacticsScreen.tabRoles')} help="tactics.roles"
            right={<><b>{tac.lineup.slice(0, 15).filter((_, i) => tac.roles?.[i] != null).length}</b> / 15</>}>
            {/* THE BOARD (2.0 menus): the team sheet board's field and the
                match's discs, the fifteen where they stand. A tap on a man
                opens his roles. */}
            <div className="form-pitch tq-pitch" role="group" aria-label={t('tacticsScreen.tabRoles')}>
              <BoardGrass />
              {BOARD_SPOTS.map(([u, v], i) => {
                const pid = tac.lineup[i]
                const p = pid != null ? game.players[pid] : null
                const role = tac.roles?.[i] != null ? ROLE_BY_ID[tac.roles![i]!] : null
                const at = boardAt(u, v)
                return (
                  <button key={i} className="form-chip" data-slot={i}
                    style={{ '--fx': `${at.x}%`, '--fy': `${at.y}%` } as React.CSSProperties}
                    aria-label={`${XV_SLOTS[i].shirt} ${p ? p.name : t('tacticsScreen.emptySlot')}${role ? `, ${t(role.name)}` : ''}`}
                    onClick={() => setRoleSlot(i)}>
                    <Disc kit={kit} num={XV_SLOTS[i].shirt} size={32} />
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
        {/* THE CALL ON THE PITCH (2.0 menus). Each of the two questions leads
            with the chosen call drawn large on the grass, how well drilled it
            is as a bar and what that is worth today as a tag; the other calls
            are small drawings under it, a tap away. The rule that sat in a
            gold card is the "?" (help.tactics.setPiece), and a call's line is
            shown for the chosen one only. */}
        <Sheet className="tq-sheet" data-tq="calls">
        {([['lineout', 'tacticsScreen.lineoutCall', DEFAULT_LINEOUT, 'lineoutCall'],
           ['scrum', 'tacticsScreen.scrumCall', DEFAULT_SCRUM, 'scrumCall']] as const).map(([kind, heading, dflt, key]) => {
          const cur = ROUTINES.find(r => r.kind === kind && (tac[key] ?? dflt) === r.id)
          const ce = cur ? routineEffect(club, cur.id) : null
          return (
          <Section key={kind} title={t(heading)} help={kind === 'lineout' ? 'tactics.setPiece' : undefined}>
            {cur && ce && (
              <div className="tq-lead" data-lead={cur.id}>
                <div className="tq-lead-art">{kind === 'lineout' ? <LineoutDiagram call={cur.id} /> : <ScrumDiagram call={cur.id} />}</div>
                <div className="tq-lead-txt">
                  <b className="tq-lead-name">{t(cur.name)}</b>
                  <span className="tq-lead-n">{t('tacticsScreen.drilled', { pct: Math.round(ce.drilled) })}</span>
                  <Bar value={Math.round(ce.drilled)} tone="action" />
                  <Tag tone={ce.mult >= 1.02 ? 'gold' : ce.mult <= 0.98 ? 'danger' : undefined}>
                    {(ce.mult >= 1.02 ? t('tacticsScreen.worth', { pct: Math.round((ce.mult - 1) * 100) })
                      : ce.mult <= 0.98 ? t('tacticsScreen.costing', { pct: Math.round((1 - ce.mult) * 100) }) : t('tacticsScreen.aboutLevel')).replace(/^[,\u3001\uff0c\s]+/, '')}
                  </Tag>
                </div>
                <div className="tq-lead-d">{t(cur.desc)}</div>
              </div>
            )}
            <div className={`routine-grid sp-routines sp-${kind} tq-tiles`}>
              {ROUTINES.filter(r => r.kind === kind).map(r => {
                const on = (tac[key] ?? dflt) === r.id
                const e = routineEffect(club, r.id)
                return (
                  <button key={r.id} className={`speech-tile sp-call${on ? ' sel' : ''}`} aria-pressed={on}
                    data-call={r.id} title={t(r.desc)}
                    onClick={() => { tac[key] = r.id; noteUse('playbook'); touch() }}>
                    {kind === 'lineout' ? <LineoutDiagram call={r.id} /> : <ScrumDiagram call={r.id} />}
                    <span className="sp-txt">
                      <b>{t(r.name)}</b>
                      <span className="rt-bar" role="img" aria-label={t('tacticsScreen.drilled', { pct: Math.round(e.drilled) })}><i style={{ width: `${e.drilled}%` }} /></span>
                    </span>
                  </button>
                )
              })}
            </div>
          </Section>
          )
        })}
        </Sheet>
        <div className="spacer" />
      </>}

      {/* the attacking moves off that platform (1.8.1, game/moves.ts) */}
      {ttab === 'setp' && spSub === 'moves' && <>
        <MovesSection game={game} club={club} touch={touch} />
        <div className="spacer" />
      </>}

      {ttab === 'setp' && spSub === 'kicking' && <>
        <Sheet className="tq-sheet" data-tq="kicking">
        {/* THE KICKERS, UNDER THE POSTS (2.0 menus): the two jobs as two discs
            on the grass, first and second, each a door to the squad in
            goal-kicking order. THE WHOLE SQUAD, not the fifteen (owner,
            v1.1.18). Naming a man who is not on the pitch is safe: the engine
            only honours a named kicker it finds on the field and uninjured,
            so otherwise the assistant's best-boot pick stands. The rule is
            the "?" (help.tactics.kickers). */}
        <Section title={t('tacticsScreen.goalKickers')} help="tactics.kickers">
          <div className="tq-posts">
            <svg className="tq-posts-g" viewBox="0 0 120 40" preserveAspectRatio="none" aria-hidden="true" focusable="false">
              {[0, 1, 2, 3, 4, 5].map(i => <rect key={i} x={i * 20} y={0} width={20.5} height={40} style={{ fill: i % 2 ? 'var(--hl-grass-b)' : 'var(--hl-grass-a)' }} />)}
              <line x1={0} y1={9} x2={120} y2={9} style={{ stroke: 'var(--dg-chalk-soft)', strokeWidth: 0.6 }} />
              <g style={{ stroke: 'var(--dg-chalk)', strokeWidth: 1.1, fill: 'none', strokeLinecap: 'round' }}>
                <line x1={55} y1={1.5} x2={55} y2={9} /><line x1={65} y1={1.5} x2={65} y2={9} /><line x1={55} y1={6} x2={65} y2={6} />
              </g>
            </svg>
            {[0, 1].map(slot => {
              const cur = (tac.kickers ?? [])[slot] ?? null
              const p = cur != null ? game.players[cur] : undefined
              const at = cur != null ? tac.lineup.indexOf(cur) : -1
              return (
                <button key={slot} className="kick-btn tq-kicker" onClick={() => setKickSlot(slot)} aria-haspopup="dialog">
                  <span className="tq-kicker-ord">{t(slot === 0 ? 'tacticsScreen.first' : 'tacticsScreen.second')}</span>
                  {p ? <Disc kit={kit} num={at >= 0 ? at + 1 : undefined} size={36} label={p.name} />
                    : <span className="tq-kicker-none" aria-hidden="true">{slot + 1}</span>}
                  <span className="tq-kicker-nm">{p ? surname(p.name) : t('tacticsScreen.assistantPicks')}</span>
                  {p && <span className="tq-kicker-n">{p.pos} · {p.a.goa}</span>}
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
            <div className="sp-grid tq-tiles tq-four">
              {opts.map(([id, label, desc]) => {
                const on = cur === id
                return (
                  <button key={id} className={`speech-tile sp-card${on ? ' sel' : ''}`} aria-pressed={on} data-opt={`${g}-${id}`} title={t(desc)}
                    onClick={() => { set(id); touch() }}>
                    {g === 'exit' ? <ExitDiagram id={id} /> : g === 'kick' ? <KickStyleDiagram id={id} /> : <PenaltyDiagram id={id} />}
                    <b>{t(label)}</b>
                  </button>
                )
              })}
            </div>
            {cur && <div className="tq-lead-d" data-opt-line={g}>{t(opts.find(o => o[0] === cur)?.[2] ?? '')}</div>}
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
        <Sheet className="tq-sheet" data-tq="bench">
        {(() => {
          const want = splitFor(club)
          const got = actualSplit(game, club)
          const legal = benchFrontRow(game, club)
          if (legal && want === got) return null
          return (
            <Section data-bench-warn={legal ? 'split' : 'law3'} help={legal ? undefined : 'tactics.law3'}
              title={<Tag tone={legal ? 'gold' : 'danger'}>{legal ? t(SPLITS.find(x => x.id === got)?.name ?? '') : t('tacticsScreen.noFrontRow').trim().replace(/[.\u3002]$/, '')}</Tag>}>
              {legal && <div className="tq-lead-d" style={{ marginTop: 0 }}>{t('tacticsScreen.splitMismatch', {
                want: t(SPLITS.find(x => x.id === want)?.name ?? '').toLowerCase(),
                got: t(SPLITS.find(x => x.id === got)?.name ?? '').toLowerCase(),
              })}</div>}
            </Section>
          )
        })()}
        <Section title={t('tacticsScreen.benchSplit')} help="tactics.bench">
          <div className="routine-grid split-grid tq-tiles">
            {SPLITS.map(sp => {
              const on = splitFor(club) === sp.id
              const fw = sp.seats.filter(x => ['LP', 'HK', 'TP', 'LK', 'FL', 'N8'].includes(x.pos[0])).length
              return (
                <button key={sp.id} className={`speech-tile${on ? ' sel' : ''}`} aria-pressed={on} data-split={sp.id} title={t(sp.desc)}
                  onClick={() => {
                    tac.bench = sp.id as BenchSplit
                    // the seats changed shape, so the men in them are re-chosen
                    refillBench(game, club)
                    touch()
                  }}>
                  <span className="tq-split-n k-n" aria-hidden="true">{fw}<i>:</i>{8 - fw}</span>
                  {/* the pips say the count; the words stay for a screen reader */}
                  <SplitPips seats={sp.seats} label={t('tacticsScreen.splitCount', { fw, bk: 8 - fw })} />
                  <b>{t(sp.name)}</b>
                </button>
              )
            })}
          </div>
          <div className="tq-lead-d">{t(SPLITS.find(x => x.id === splitFor(club))?.desc ?? '')}</div>
          {/* when the bench counts: the two rules the engine has, on the match's clock */}
          <div className="tq-clock" role="img" aria-label={t('tacticsScreen.bclockTitle')}>
            <div className="bclock-bar"><span className="bclock-late" /><span className="bclock-ht" /><span className="bclock-mark" /></div>
            <div className="bclock-axis">
              <span style={{ left: '0%' }}>0'</span><span style={{ left: '50%' }}>40'</span>
              <span style={{ left: '80%' }}>64'</span><span style={{ left: '100%' }}>80'</span>
            </div>
          </div>
        </Section>
        <Section title={t('tacticsScreen.b23Bench')}>
          <div className="tq-bench">
            <svg className="tq-posts-g" viewBox="0 0 120 40" preserveAspectRatio="none" aria-hidden="true" focusable="false">
              {[0, 1, 2, 3, 4, 5].map(i => <rect key={i} x={i * 20} y={0} width={20.5} height={40} style={{ fill: i % 2 ? 'var(--hl-grass-b)' : 'var(--hl-grass-a)' }} />)}
              <line x1={0} y1={1.2} x2={120} y2={1.2} style={{ stroke: 'var(--dg-chalk)', strokeWidth: 0.7 }} />
            </svg>
            <TheReplacements game={game} club={club} />
          </div>
        </Section>
        <Section title={t('tacticsScreen.finisherBriefs')} help="tactics.briefs">
        {/* Folded until asked for (1.8.0): the drawing is the reading; this
            is the changing, and a full-width row keeps the 44px tap floor. */}
        <button className="btn ghost block" aria-expanded={briefsOpen} data-briefs-toggle
          onClick={() => setBriefsOpen(v => !v)}>
          {t(briefsOpen ? 'tacticsScreen.closeBriefs' : 'tacticsScreen.changeBriefs')}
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
          return <Sheet className="tq-sheet" data-tq="prep">
            {opp && theirs && (
              <Section title={t('tacticsScreen.prepVs', { club: opp.short })} data-prep-lead>
                <div className="tq-lead">
                  <div className="tq-lead-art"><DiscScope colors={opp.colors}><StyleDiagram id={theirs.atk} /></DiscScope></div>
                  <div className="tq-lead-txt">
                    <b className="tq-lead-name">{t(atkName(theirs.atk))}</b>
                    <Tag>{t(defName(theirs.def))}</Tag>
                    {read && <Tag tone="gold">{unitLabel(read.unit)}</Tag>}
                  </div>
                  {read && <div className="tq-lead-d">{analystClaim(read)}</div>}
                </div>
              </Section>
            )}
            <Section title={t('tacticsScreen.matchPrep')} help="training.prep">
              <div className="prep-grid tq-tiles tq-five" role="radiogroup" aria-label={t('tacticsScreen.matchPrep')}>
                {(['attack', 'defence', 'setpiece', 'fitness', 'recovery'] as const).map(k => {
                  const on = game.matchPrep === k
                  const I = PREP_ICON[k]
                  return (
                    <button key={k} className={`speech-tile prep-card${on ? ' sel' : ''}`} role="radio" aria-checked={on} data-prep={k}
                      onClick={() => { game.matchPrep = game.matchPrep === k ? undefined : k; touch() }}>
                      <span className="prep-ico"><I /></span>
                      <b>{prepLabel(k)}</b>
                      {read?.prep === k && <span className="prep-tag tq-pick" data-analyst-pick role="img" aria-label={t('tacticsScreen.prepAnalystPick')} title={t('tacticsScreen.prepAnalystPick')} />}
                    </button>
                  )
                })}
              </div>
              <div className="tq-lead-d prep-line" data-prep-line>
                {t(game.matchPrep ? {
                  attack: 'tacticsScreen.prepAttackLong',
                  defence: 'tacticsScreen.prepDefenceLong',
                  setpiece: 'tacticsScreen.prepSetpieceLong',
                  fitness: 'tacticsScreen.prepFitnessLong',
                  recovery: 'tacticsScreen.prepRecoveryLong',
                }[game.matchPrep] : 'tacticsScreen.prepNone')}
              </div>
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
        {(() => {
          const sty = stylesOf(game, club)!
          return <div className="card" style={{ marginTop: 4 }} data-tune-note>
            <div className="meta">{t('styles.tuneNote', { atk: t(atkName(sty.atk)), def: t(defName(sty.def)) })}</div>
          </div>
        })()}
        <div className="card" style={{ marginTop: 4, ...acc('var(--gold)') }}>
          <div className="meta">{assistantAdvice(game)}</div>
        </div>
        <SectionTitle sub={t('tacticsScreen.quickGamePlansSub')}>{t('tacticsScreen.quickGamePlans')}</SectionTitle>
        <div className="preset-row" style={{ padding: '0 14px' }}>
          {PRESETS.map(p => (
            <button key={p.id} className="preset-chip" title={t(p.desc)}
              onClick={() => { Object.assign(tac, p.values); setPlanMsg(dialLine(tac)); touch() }}>
              <Glyph name={p.icon} /> {t(p.name)}
            </button>
          ))}
        </div>
        {/* THE MANAGER'S OWN PLANS (owner, v1.2.7: "your own four sliders,
            set-piece calls and kicker order have to be re-dialled by hand every
            time you switch plan"). Two slots, and two is now the whole of it
            for everyone (store.ts). An empty one saves what is on the dials
            now - everything on this screen except the team sheet - and a full
            one puts it back; the small button beside it overwrites.

            There was a greyed ⭐ chip on the end offering the Pro slots. It is
            gone with them: an invitation to unlock a number that no longer
            differs would be a chip that looks pressable and sells nothing. */}
        <div className="plan-slots">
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
                <button key={letter} className="preset-chip plan-empty" onClick={snapshot} title={t('tacticsScreen.planSaveTitle')}>
                  <Glyph name="save" /> {t('tacticsScreen.planSave', { n: letter })}
                </button>
              )
            }
            return (
              <span key={letter} className="plan-slot">
                <button className="preset-chip plan-load" title={dialLine({ ...tac, ...slot.values })}
                  onClick={() => { Object.assign(tac, JSON.parse(JSON.stringify(slot.values))); setPlanMsg(dialLine(tac)); touch() }}>
                  <Glyph name="tactics" /> {t('tacticsScreen.planLoad', { n: slot.name })}
                </button>
                <button className="preset-chip plan-over" title={t('tacticsScreen.planOverTitle', { n: slot.name })} aria-label={t('tacticsScreen.planOverTitle', { n: slot.name })}
                  onClick={snapshot}>⟳</button>
              </span>
            )
          })}
        </div>
        {/* the quick plans move the same four dials from the same distance, so
            they get the same answer */}
        {planMsg && (
          <div className="meta sheet-log" style={{ margin: '6px 16px 0', ...accLine('var(--gold)'), paddingLeft: 8 }}>
            {t('tacticsScreen.planSet', { dials: planMsg })}
          </div>
        )}
        <SectionTitle sub={t('tacticsScreen.withTheBallSub')}>{t('tacticsScreen.withTheBall')}</SectionTitle>
        {/* .dial-grid: one column on a phone held upright, two once there is
            room for them. The Game Plan tab is six dials, three zones and a
            defence by name, which is 1112px of page on a landscape phone -
            3.41 screenfuls, and scripts/scrollaudit.mjs fails anything at
            three. Pairing them up on a wide screen is the honest fix; nothing
            is hidden and portrait is untouched. */}
        <div className="dial-grid">{SLIDER_INFO.map(slider)}</div>
        {/* ---- WHAT YOU DO WHERE (v1.8.0) ----
            Three zones, one choice each, because the four dials above are the
            whole-match plan and this is the one decision a coach makes in a
            particular part of the pitch. It could not exist before the engine
            had a field position for it to refer to. */}
        <SectionTitle sub={t('tacticsScreen.byZoneSub')}>{t('tacticsScreen.byZone')}</SectionTitle>
        <div className="dial-grid">
        {(['own22', 'middle', 'opp22'] as ZoneId[]).map(z => {
          const cur = zonePlan(z, tac.zones?.[z])
          return (
            <div key={z} className="zone-row" style={{ padding: '0 14px 6px' }}>
              <div className="fact-label zone-label" style={{ marginBottom: 3 }}>{t(`tacticsScreen.zone_${z}`)}</div>
              <div style={{ display: 'flex', gap: 5 }}>
                {ZONE_PLANS[z].map(pl => (
                  <button key={pl.id} className="preset-chip" title={t(pl.desc)}
                    style={{ flex: '1 1 0', minWidth: 0,
                      ...(cur.id === pl.id ? { background: 'var(--primary)', color: 'var(--on-primary)' } : {}) }}
                    onClick={() => { tac.zones = { ...(tac.zones ?? {}), [z]: pl.id }; touch() }}>
                    {t(pl.name)}
                  </button>
                ))}
              </div>
              <div className="meta" style={{ fontSize: '0.6875rem', marginTop: 3 }}>{t(cur.desc)}</div>
            </div>
          )
        })}
        </div>
        <SectionTitle sub={t('tacticsScreen.withoutTheBallSub')}>{t('tacticsScreen.withoutTheBall')}</SectionTitle>
        {/* THE SYSTEM, BY NAME (v1.7.0) became the defence STYLES (1.8.2):
            a defence is picked by name on the Styles view, drawn, and these
            two dials fine-tune it, so the row of five system names that sat
            here would have been a second, different set of names for the
            same choice. */}
        <div className="dial-grid">{DEF_SLIDER_INFO.map(defSlider)}</div>
        {/* THE BREAKDOWN, BOTH WAYS (1.7.3). Attack and defence dials, but one
            row: each sat alone at the foot of its own section and took the tab
            past three screenfuls on a landscape phone (scrollaudit). */}
        <SectionTitle sub={t('tacticsScreen.atBreakdownSub')}>{t('tacticsScreen.atBreakdown')}</SectionTitle>
        <div className="dial-grid">{BRK_SLIDER_INFO.map(brkSlider)}</div>
      </>}

      {roleSheet()}
      <div className="spacer" />
      </div>
    </DiscScope>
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
