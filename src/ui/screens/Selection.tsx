import { useEffect, useRef, useState } from 'react'
import { useStore } from '../../store'
import { POS_ORDER, XV_SLOTS, type Player, type Pos } from '../../game/model'
import { availablePlayers } from '../../game/matchEngine'
import { assistantSheet } from '../../game/seasonplan'
import { userFixtureThisWeek } from '../../game/season'
import { formTrend } from '../../game/formtraits'
import SeasonPlanCard from '../SeasonPlanCard'
import { effAt } from '../../game/attributes'
import { DataTable, type Col } from '../DataTable'
import { AvailTag, availabilityTag, CondPct, condColour, FormPill, LoanKey, LoanName, PosBadge, SectionTitle, Stars } from '../components'
import { surname } from '../../game/surname'
import '../styles/s9-common.css'
import '../styles/s9-selection.css'
import { Disc } from '../Disc'
import { benchSeats } from '../../game/bench'
import { getLang, posName, t } from '../../game/i18n'
import { condBand } from '../../game/condition'
import { IcoAttack, IcoChevron, IcoHandshake, IcoPack, IcoShield } from '../icons'
import { rowNav, rowNavTr } from '../rowNav'
import { Veil } from '../Veil'
import { BOARD_SPOTS, BoardGrass, boardAt, boardKit, GhostDisc, useDiscDrag } from '../PickBoard'

/* Keys, not words: this array is built once at module load and the language
   can change afterwards. The English wording is in src/locales/en.json. */
const PORTFOLIOS = [
  { id: 'pack' as const, icon: <IcoPack />, name: 'selection.pfPack' },
  { id: 'defence' as const, icon: <IcoShield />, name: 'selection.pfDefence' },
  { id: 'attack' as const, icon: <IcoAttack />, name: 'selection.pfAttack' },
  { id: 'culture' as const, icon: <IcoHandshake />, name: 'selection.pfCulture' },
]

/**
 * The team-picking pane: Starting XV, Replacements, Leadership.
 *
 * Lived for a long time as the first tab of Selection & Tactics, a screen away
 * from the Team button (user: "Selection should be the team section and
 * replace overview... The other tab should be called tactics"). Extracted so
 * the Team screen can open ON it - tap Team, land on the sheet - while the
 * Tactics screen keeps the how (roles, set piece, bench shape, prep, plan) and
 * stops needing the who. One component, one home, one team sheet.
 */
export default function SelectionPane() {
  const game = useStore(s => s.game)!
  const touch = useStore(s => s.touch)
  const go = useStore(s => s.go)
  const [pickSlot, setPickSlot] = useState<number | null>(null)
  const [sel, setSel] = useState<number | null>(null)
  /** a man picked up from the rest of the squad, waiting for a shirt (1.9.18) */
  const [selP, setSelP] = useState<number | null>(null)
  /**
   * SHUT UNTIL ASKED FOR (1.9.18, the Gate after the merge). Open, the list put
   * the team sheet at 4.31 screenfuls in landscape against the scroll audit's
   * three (owner, long before: "reduce scrolling across the whole game"). So
   * it is a button with a count on the Replacements heading until it is opened, and the choice is kept on
   * the device: the manager who wants his squad under the 23 opens it once.
   */
  const [restOpen, setRestOpen] = useState(() => {
    try { return localStorage.getItem('rm-rest-open') === '1' } catch { return false }
  })
  const toggleRest = () => {
    const v = !restOpen
    setRestOpen(v)
    setSelP(null)
    try { localStorage.setItem('rm-rest-open', v ? '1' : '0') } catch { /* private mode: the choice lasts the visit */ }
    // opened from a heading above it: bring the list to the manager
    if (v) setTimeout(() => document.querySelector('[data-rest-squad]')?.scrollIntoView({ block: 'nearest' }), 0)
  }
  /**
   * LIST OR BOARD (2.0, stages 8 and 9 together). The list is the default,
   * the 1.9.20 sheet (owner, 6 Dec: "Team sheet: I prefer 1.9.20"). The board
   * is the XV and the bench as discs, to tap or to drag (the drag is
   * PickBoard.tsx), behind the Board switch until it is redesigned. Both
   * move men through the same two functions below. Kept on the device, like
   * the rest list.
   */
  const [view, setView] = useState<'list' | 'pitch'>(() => {
    try { return localStorage.getItem('rm-sheet-view') === 'board' ? 'pitch' : 'list' } catch { return 'list' }
  })
  const pickView = (v: 'list' | 'pitch') => {
    setView(v)
    try { localStorage.setItem('rm-sheet-view', v === 'pitch' ? 'board' : 'list') } catch { /* private mode: the choice lasts the visit */ }
  }
  /** the list's groups fold; the XV and the bench start open, and the
   *  choice is kept on the device like the rest list's */
  const [fold, setFoldState] = useState<Record<string, boolean>>(() => {
    try { return JSON.parse(localStorage.getItem('rm-tl-fold') ?? '{}') as Record<string, boolean> } catch { return {} }
  })
  const xvOpen = !fold.xv, benchOpen = !fold.bench
  const setFold = (id: 'xv' | 'bench', open: boolean) => {
    const v = { ...fold, [id]: !open }
    setFoldState(v)
    setSel(null)
    try { localStorage.setItem('rm-tl-fold', JSON.stringify(v)) } catch { /* private mode: the choice lasts the visit */ }
  }
  /** the leadership job being filled: the armbands or a portfolio */
  const [roleSheet, setRoleSheet] = useState<'captain' | 'vice' | typeof PORTFOLIOS[number]['id'] | null>(null)
  /** the goal kicker being named: 0 the first, 1 the second */
  const [kickSlot, setKickSlot] = useState<number | null>(null)

  const club = game.clubs[game.userClubId]
  // `tac`, not `t`: t() is the translator now, and a shadow here would be
  // invisible to the typechecker and fatal on screen
  const tac = club.tactic

  /** This sheet is his now.
   *
   *  The engine used to re-pick a "stale" team sheet on the way to the pitch,
   *  which is how a manager ended up watching a side he had not chosen ("I'm not
   *  sure if you make changes to the match day 23 it's actually putting those
   *  players on the pitch"). Every edit on this screen stamps the sheet as the
   *  manager's, and the engine leaves a manager's sheet alone. */
  const claim = () => { tac.userPicked = true }

  /** Why a man in a leadership list cannot play this week. The armband is a
   *  season-long appointment, so a captain away with his country stays captain
   *  and the vice leads in his place - but the list should say so rather than
   *  leave the manager wondering ("petti hasn't been part of the squad for ages
   *  because of international duty but still captain"). */
  const awayReason = (p: Player) =>
    p.injury ? t('selection.injured') : p.bans > 0 ? t('selection.suspended')
      : p.natSquad ? t('selection.onTestDuty') : p.onLoan ? t('selection.outOnLoan') : null
  // INJURED IS A RED CROSS, NOT A WORD (1.9.1). "Beka Sheklashvili Ldr 12 -
  // injured" wrapped onto a second line in every role it held; the cross is
  // the one the live telemetry already uses, and it keeps its words for a
  // screen reader. The other reasons stay as text: nothing else reads at a glance.
  const injCross = <span className="tele-inj" role="img" aria-label={t('selection.injured')} title={t('selection.injured')}>+</span>
  const awayNote = (p: Player) => {
    if (p.injury) return <> {injCross}</>
    const why = awayReason(p)
    return why ? t('selection.awaySuffix', { why }) : ''
  }

  const setSlot = (slot: number, pid: number | null) => {
    // remove pid from any other slot first
    if (pid != null) {
      const other = tac.lineup.indexOf(pid)
      if (other >= 0) tac.lineup[other] = tac.lineup[slot]
    }
    tac.lineup[slot] = pid
    claim()
    setPickSlot(null)
    setSel(null)
    setSelP(null)
    touch()
  }

  // Touch interaction: tap a player to pick him up, tap another slot
  // to swap the two; tap the same slot again for the full squad picker.
  const tapSlot = (slot: number) => {
    // a man held from the rest of the squad takes the shirt that is tapped
    if (selP != null) { setSlot(slot, selP); return }
    if (sel == null) { setSel(slot); return }
    if (sel === slot) { setSel(null); setPickSlot(slot); return }
    swapSlots(sel, slot)
  }
  /** Two shirts change men: the second tap of a pair, or a disc dropped on
   *  another on the board. One move, so the board and the list obey the
   *  same rules. */
  const swapSlots = (a: number, b: number) => {
    const x = tac.lineup[a]
    tac.lineup[a] = tac.lineup[b]
    tac.lineup[b] = x
    claim()
    setSel(null)
    setSelP(null)
    touch()
  }

  // the bench seats depend on the split the manager named (F4)
  const seats = benchSeats(club)
  /** The position a slot is asking for. An open bench seat asks for whatever the
   *  man in it plays (user: "use players positions"), so a winger in the 21 shirt
   *  reads WG rather than being mislabelled a scrum-half. The front-row three are
   *  never open: Law 3 wants them covered. */
  const slotPos = (slot: number): Pos => {
    if (slot < 15) return XV_SLOTS[slot].pos
    const seat = seats[slot - 15]
    if (seat.open) {
      const id = tac.lineup[slot]
      const p = id != null ? game.players[id] : null
      if (p) return p.pos
    }
    return seat.pos[0]
  }

  const shirtOf = (slot: number) => slot < 15 ? XV_SLOTS[slot].shirt : seats[slot - 15].shirt
  /** one drag for the pitch and the bench, dropping through swapSlots */
  const drag = useDiscDrag(swapSlots, slot => <GhostDisc club={club} shirt={shirtOf(slot)} />)
  /** the sheet as last drawn: a man who was not in his shirt then has just
   *  arrived (a swap or a drop) and his name fades in; opening the screen is
   *  not an arrival, so nothing moves then */
  const drawn = useRef<(number | null)[]>(tac.lineup.slice())
  useEffect(() => { drawn.current = tac.lineup.slice() })

  const slotPlayer = (slot: number) => { const pid = tac.lineup[slot]; return pid != null ? game.players[pid] : null }
  /** the board's disc: the club's, a dark shirt lifted to read on grass */
  const kit = boardKit(club.colors)
  /** A man out of his position: not his own and not one of his others. An
   *  open bench seat takes anybody, so nobody is out of position in one. */
  const outOfPos = (slot: number, p: Player): boolean => {
    if (slot < 15) { const pos = XV_SLOTS[slot].pos; return p.pos !== pos && !p.alt.includes(pos) }
    const seat = seats[slot - 15]
    if (seat.open) return false
    return !seat.pos.includes(p.pos) && !seat.pos.some(x => p.alt.includes(x))
  }
  /** cannot play this week: injured, banned, away with his country, or gone */
  const unfit = (p: Player) => !!p.injury || p.bans > 0 || !!p.natSquad || p.clubId !== club.id
  /**
   * ONE MAN ON THE BOARD (the board redesign, 6 Dec 2026). A marker, not a
   * card: his disc, his surname, and a hairline of fitness under it. Two
   * flags, plain: out of position puts his own position in gold on the disc;
   * cannot play rings the disc in red and says why under the name. The rest
   * of the old row (ability, form, the fitness figure) is read aloud and
   * shown in the held bar. A tap holds him; the disc can be dragged onto
   * another shirt, here or on the bench.
   */
  const pitchMan = (slot: number) => {
    const p = slotPlayer(slot)
    const shirt = shirtOf(slot)
    const arrived = !!p && drawn.current[slot] !== p.id
    const problem = !!p && unfit(p)
    const off = !!p && outOfPos(slot, p)
    const cap = !!p && club.captain === p.id
    const ab = p ? Math.round(effAt(p, slotPos(slot))) : null
    const tag = p && problem ? availabilityTag(p, game.week)?.txt ?? t('selection.boardUnfit') : null
    const band = p ? condBand(p.cond) : null
    const label = p
      ? [t('common.discShirt', { n: shirt }), p.name, cap ? t('selection.captain') : '', slotPos(slot),
        off ? t('selection.boardPlays', { pos: p.pos }) : '', problem ? t('selection.boardUnfit') : '',
        t('selection.pitchNums', { ab: ab ?? '', form: p.form.toFixed(1), cond: Math.round(p.cond) })].filter(Boolean).join(', ')
      : `${t('common.discShirt', { n: shirt })}, ${t('selection.emptySlot')}`
    const at = slot < 15 ? boardAt(...BOARD_SPOTS[slot]) : null
    return (
      <button key={slot} type="button"
        className={`xvp-man${sel === slot ? ' held' : ''}${problem ? ' prob' : ''}${off ? ' off' : ''}${drag.from === slot ? ' lifted' : ''}${drag.over === slot ? ' target' : ''}`}
        style={at ? { left: `${at.x}%`, top: `${at.y}%` } : undefined}
        data-slot={slot} aria-pressed={sel === slot} aria-label={label}
        {...drag.bind(slot)} onClick={() => tapSlot(slot)}>
        <span className="xvp-disc" aria-hidden="true">
          {p ? <Disc kit={kit} num={shirt} size={32} label="" /> : <span className="xvp-empty">{shirt}</span>}
          {cap && <b className="xvp-cap">C</b>}
          {off && <b className="xvp-off">{p!.pos}</b>}
        </span>
        <span key={p?.id ?? 'none'} className={`xvp-name${arrived ? ' pb-new' : ''}`} aria-hidden="true">
          {p ? <LoanName p={{ ...p, name: surname(p.name) }} /> : t('selection.emptySlot')}
        </span>
        {p && (tag
          ? <span className="xvp-why" aria-hidden="true">{tag}</span>
          : <span className={`xvp-cond ${band}`} aria-hidden="true"><i style={{ width: `${Math.max(6, Math.min(100, p.cond))}%` }} /></span>)}
      </button>
    )
  }
  const holderOf = (role: NonNullable<typeof roleSheet>): number | null =>
    role === 'captain' ? club.captain ?? null : role === 'vice' ? club.vice ?? null : club.leaders?.[role] ?? null
  const appoint = (role: NonNullable<typeof roleSheet>, pid: number | null) => {
    if (role === 'captain') { if (pid != null) club.captain = pid }
    else if (role === 'vice') club.vice = pid
    // A MAN CAN HOLD MORE THAN ONE JOB (user: "players can play multiple
    // roles"): each portfolio is a trade in the engine - it lifts one unit
    // and taxes another - so a second job is a second trade, not a second
    // helping.
    else club.leaders = { ...(club.leaders ?? {}), [role]: pid }
    touch()
    setRoleSheet(null)
  }
  const roleButton = (role: NonNullable<typeof roleSheet>, tag: React.ReactNode, label: string, cur: number | null) => {
    const p = cur != null ? game.players[cur] : undefined
    return (
      <button className="lead-row lead-btn" onClick={() => setRoleSheet(role)} aria-haspopup="dialog">
        <span className="lead-tag">{tag}</span>
        <span className="fact-label">{label}</span>
        <span className="lead-who">
          {p ? <>{p.name} <span className="muted">{t('selection.ldrShort', { lea: p.a.lea })}</span>{awayNote(p)}</> : <span className="muted">{t('selection.nobodyHasIt')}</span>}
        </span>
        <span className="lead-chev"><IcoChevron /></span>
      </button>
    )
  }
  /** The sheet: the senior squad by leadership, a bar to read it at a glance,
   *  the men who cannot play this week marked rather than hidden (a portfolio
   *  is a season-long job, not a match-day label). */
  const roleSheetEl = () => {
    if (!roleSheet) return null
    const cur = holderOf(roleSheet)
    const title = roleSheet === 'captain' ? t('selection.captain') : roleSheet === 'vice' ? t('selection.vice')
      : t(PORTFOLIOS.find(x => x.id === roleSheet)!.name)
    const pool = club.players.map(id => game.players[id])
      .filter((x): x is Player => !!x && (roleSheet === 'captain' || !x.acad) && !(roleSheet === 'vice' && x.id === club.captain))
      .sort((a, b) => b.a.lea - a.a.lea)
    return (
      <Veil onClose={() => setRoleSheet(null)} boxClassName="modal lead-sheet" role="dialog" label={title}>
        <div className="grab" />
        <SectionTitle sub={t('selection.roleSheetSub')}>{title}</SectionTitle>
        <div className="lead-list">
          <table className="dtable"><tbody>
            {pool.map(p => {
              const away = awayReason(p)
              return (
                <tr key={p.id} className={p.id === cur ? 'sel' : undefined} {...rowNavTr(() => appoint(roleSheet, p.id))}>
                  <td><PosBadge pos={p.pos} /></td>
                  <td className="name">{p.name}{p.injury ? <> {injCross}</> : away && <div className="meta">{away}</div>}</td>
                  <td className="lead-bar"><span style={{ width: `${p.a.lea * 5}%` }} /></td>
                  <td className="num"><b>{p.a.lea}</b></td>
                </tr>
              )
            })}
          </tbody></table>
        </div>
        {roleSheet !== 'captain' && (
          <button className="btn ghost block" onClick={() => appoint(roleSheet, null)}>{t('selection.nobodyHasIt')}</button>
        )}
      </Veil>
    )
  }

  /**
   * THE GOAL KICKERS, WITH THE CAPTAIN (player feedback, 11 Dec 2026: "put
   * kicking order in the team responsibilities bit with the captain"). They
   * lived on Tactics, Set Piece, Kicking since 1.8.2. Same data
   * (`tactic.kickers`), same rows and sheet as the armbands here.
   *
   * THE WHOLE SQUAD, not the fifteen (owner, v1.1.18: "you should be able to
   * pick anyone in the whole squad to be a back up kicker"). Naming a man who
   * is not on the pitch is safe: the engine only honours a named kicker it
   * finds on the field and uninjured (matchEngine: the named-kicker check
   * requires onPitch), so otherwise the assistant's best-boot pick stands,
   * same as a blank slot that day. A man who cannot play this week is marked
   * on his row, as the armbands are.
   */
  const kickLabel = (slot: number) => t(slot === 0 ? 'selection.kickerFirst' : 'selection.kickerSecond')
  const kickerButton = (slot: number) => {
    const cur = (tac.kickers ?? [])[slot] ?? null
    const p = cur != null ? game.players[cur] : undefined
    return (
      <button key={slot} className="lead-row lead-btn kick-btn" data-kicker={slot} onClick={() => setKickSlot(slot)} aria-haspopup="dialog">
        <span className="lead-tag">{slot + 1}</span>
        <span className="fact-label">{kickLabel(slot)}</span>
        <span className="lead-who">
          {p ? <>{p.name} <span className="muted">{p.pos} · {p.a.goa}</span>{awayNote(p)}</> : <span className="muted">{t('selection.assistantPicks')}</span>}
        </span>
        <span className="lead-chev"><IcoChevron /></span>
      </button>
    )
  }
  const kickSheetEl = () => {
    if (kickSlot == null) return null
    const setKicker = (v: number | null) => {
      const ks = [...(tac.kickers ?? [null, null])]
      ks[kickSlot] = v
      tac.kickers = ks
      setKickSlot(null)
      touch()
    }
    const squad = club.players.map(id => game.players[id])
      .filter((p): p is Player => !!p && !p.onLoan)
      .sort((a, b) => b.a.goa - a.a.goa)
    const cur = (tac.kickers ?? [])[kickSlot] ?? null
    const title = kickLabel(kickSlot)
    return (
      <Veil onClose={() => setKickSlot(null)} boxClassName="modal lead-sheet" role="dialog" label={title}>
        <div className="grab" />
        <SectionTitle sub={t('selection.kickerSheetSub')}>{title}</SectionTitle>
        {/* the rule, where the kicker is chosen: on the card it took the
            Team page past three screenfuls on a phone on its side */}
        <div className="meta" data-kicker-note style={{ margin: '0 14px 8px' }}>{t('selection.kickerNote')}</div>
        <div className="lead-list">
          <table className="dtable"><tbody>
            {squad.map(p => {
              const away = awayReason(p)
              return (
                <tr key={p.id} className={p.id === cur ? 'sel' : undefined} {...rowNavTr(() => setKicker(p.id))}>
                  <td><PosBadge pos={p.pos} /></td>
                  <td className="name">{p.name}{p.injury ? <> {injCross}</> : away && <div className="meta">{away}</div>}</td>
                  <td className="lead-bar"><span style={{ width: `${p.a.goa * 5}%` }} /></td>
                  <td className="num"><b>{p.a.goa}</b></td>
                </tr>
              )
            })}
          </tbody></table>
        </div>
        <button className="btn ghost block" onClick={() => setKicker(null)}>{t('selection.assistantPicks')}</button>
      </Veil>
    )
  }

  /**
   * THE REST OF THE SQUAD, UNDER THE 23 (1.9.18).
   *
   * A player: "it would be cool if all the players in the match day squad is
   * listed below the playing 23 in order of position to swop out with. Going
   * to a seperate screen with sometimes a random order is not great." The
   * picker sheet ranks the whole squad by how good each man is in the one
   * shirt, which reads as no order at all to somebody looking for his spare
   * hooker. So the men outside the 23 are listed here in position order, on
   * the same grid as the sheet, and the same two taps move them: a name and
   * then a shirt, or a shirt and then a name. The picker sheet is still one
   * more tap on a held shirt away.
   *
   * A man who cannot play this week stays on the list with his reason beside
   * him, dimmed and not tappable: a hooker missing from it with no word why is
   * a worse answer than a hooker marked injured.
   *
   * The first team only. With the academy the list ran to 45 names on day one
   * at Northampton; the scholars are still in the picker sheet.
   */
  const in23 = new Set(tac.lineup.filter((id): id is number => id != null))
  const canPlay = new Set(availablePlayers(game, club.players).map(x => x.id))
  const rest = club.players.map(id => game.players[id])
    .filter((x): x is Player => !!x && !in23.has(x.id) && !x.onLoan && !x.acad)
    .sort((a, b) => POS_ORDER.indexOf(a.pos) - POS_ORDER.indexOf(b.pos) || b.ca - a.ca)
  const tapRest = (pid: number) => {
    if (!canPlay.has(pid)) return
    if (sel != null) { setSlot(sel, pid); return }
    setSelP(selP === pid ? null : pid)
  }
  const REST_COLS: Col<Player>[] = [
    { id: 'num', cell: () => '' },
    { id: 'pos', cell: p => <PosBadge pos={p.pos} /> },
    { id: 'name', className: 'name', cell: p => <><LoanName p={p} /> <AvailTag p={p} g={game} /></> },
    { id: 'stars', className: 'xv-ab', cell: p => <Stars ca={p.ca} /> },
    { id: 'form', cell: p => <FormPill v={p.form} trend={formTrend(p)} /> },
    { id: 'cond', align: 'right', cell: p => <CondPct v={p.cond} /> },
  ]
  const restRow = (p: Player) => canPlay.has(p.id)
    ? { ...rowNavTr(() => tapRest(p.id)), className: selP === p.id ? 'held-row' : undefined, 'data-rest': p.id }
    : { style: { opacity: .55 }, 'data-rest': p.id, 'aria-disabled': true }
  const restTable = (rows: Player[]) => (
    <DataTable<Player> noHead cols={REST_COLS} rows={rows} rowKey={p => p.id} rowProps={restRow} />
  )
  const FWD_END = POS_ORDER.indexOf('SH')

  // starters in the tired band, for the one-line hint under the XV
  const tiredXV = tac.lineup.slice(0, 15)
    .filter(id => id != null && game.players[id] && condBand(game.players[id].cond) === 'tired').length

  const picker = () => {
    if (pickSlot == null) return null
    const pos = slotPos(pickSlot)
    // an open bench seat will take anybody, so it is ranked on each man's own
    // best position rather than on a shirt number's opinion
    const openSeat = pickSlot >= 15 && !!seats[pickSlot - 15].open
    const pool = availablePlayers(game, club.players)
      .sort((a, b) => (openSeat ? effAt(b, b.pos) - effAt(a, a.pos) : effAt(b, pos) - effAt(a, pos)))
    return (
      <Veil onClose={() => setPickSlot(null)}>
        <div className="grab" />
        <div style={{ padding: '0 12px 10px' }}>
          <SectionTitle sub={t('selection.slot', { shirt: pickSlot < 15 ? XV_SLOTS[pickSlot].shirt : seats[pickSlot - 15].shirt })}>
            {openSeat ? t('selection.pickAnybody') : t('selection.pickA', { pos })}
          </SectionTitle>
          <table className="dtable">
            <tbody>
              {pool.map(p => (
                <tr key={p.id} {...rowNavTr(() => setSlot(pickSlot, p.id))}
                  style={tac.lineup.includes(p.id) ? { opacity: .55 } : undefined}>
                  <td><PosBadge pos={p.pos} /></td>
                  <td className="name">{p.name}{tac.lineup.includes(p.id) ? t('selection.selected') : ''}</td>
                  {/* an open seat rates each man where he plays, as the list is
                      sorted: it showed him at the seat's first position, so a
                      number eight read lower in the 20 shirt than on his own
                      page (player report, 3 Dec 2026) */}
                  <td><Stars ca={effAt(p, openSeat ? p.pos : pos)} /></td>
                  <td><FormPill v={p.form} trend={formTrend(p)} /></td>
                  <td className="num"><CondPct v={p.cond} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          <button className="btn ghost block" onClick={() => setSlot(pickSlot, null)}>{t('selection.clearSlot')}</button>
        </div>
      </Veil>
    )
  }

  /** the two notes under the XV: tired starters, an untouched sheet. Under
   *  the list as in 1.9.20; under the bench on the board, so the bench sits
   *  straight under the pitch. */
  const hints = () => <>
      {/* WHY THEY ARE TIRED, SAID ONCE (1.9.18). A player: "I feel the players
          tire too much, or maybe I didnt get the training setup right." The
          numbers are meant: a full eighty empties a man and a week gives part
          of it back, so the same XV cannot go every week. Nothing on the sheet
          said so. Three or more starters in the tired band (condition.ts) and
          the sheet now names the three ways out. */}
      {/* AND SAID SO IT IS SEEN (1.9.21, feedback 8 Dec: matches lost late on
          exhausted legs). From two tired starters, and in the risk colour
          rather than the grey of a footnote. */}
      {tiredXV >= 2 && (
        <div data-tired-hint style={{ padding: '4px 14px 0', color: 'var(--danger)', fontWeight: 600 }}>
          {t('selection.tiredHint', { n: tiredXV })}
        </div>
      )}
      {/* an unclaimed sheet is the assistant's, and the manager deserves to be
          told so BEFORE match day - the moment he touches a shirt this line
          goes away, because the sheet is his from then on */}
      {!tac.userPicked && (
        <div className="muted" style={{ padding: '4px 14px 0' }}>
          {/* with a season plan he does update it, every week (seasonplan.ts) */}
          {game.seasonPlan ? t('selection.untouchedPlan')
            : t('selection.untouched', { g: game.staffPeople?.assistant?.g ?? 'm' })}
        </div>
      )}
  </>

  /**
   * THE LIST, REDRAWN (2.0, the menu look Craig approved on 8 Dec, at the
   * 1.9.20 density he asked for the same night). Still a list, one line per
   * shirt, the same two taps and the same picker sheet: the shirt number,
   * the position code, the name, then ability, rating and fitness as
   * right-aligned figures under a small header, as 1.9.20 showed them. A unit
   * colour down the left edge, what is wrong with him in words after his
   * name, the held row outlined in gold, and under a held man one line to
   * his own page.
   */
  const unitOf = (pos: Pos): 'f5' | 'br' | 'hv' | 'bk' =>
    pos === 'FL' || pos === 'N8' ? 'br' : pos === 'SH' || pos === 'FH' ? 'hv'
      : pos === 'CE' || pos === 'WG' || pos === 'FB' ? 'bk' : 'f5'
  const lower = (s: string) => s.toLocaleLowerCase(getLang())
  /** what is wrong with him, in words, after his name */
  const statusOf = (p: Player, slot: number | null): { txt: string; tone: 'bad' | 'warn' }[] => {
    const out: { txt: string; tone: 'bad' | 'warn' }[] = []
    if (p.injury) out.push({ txt: t('selection.stInjured', { n: Math.max(1, p.injury.until - game.week) }), tone: 'bad' })
    else if (p.bans > 0) out.push({ txt: t('selection.stBanned', { n: p.bans }), tone: 'bad' })
    else if (p.natSquad) out.push({ txt: t('selection.onTestDuty'), tone: 'warn' })
    else if (p.clubId !== club.id) out.push({ txt: t('selection.outOnLoan'), tone: 'bad' })
    else if ((p.rust ?? 0) > 0) out.push({ txt: t('selection.stRusty'), tone: 'warn' })
    if (slot != null && outOfPos(slot, p)) out.push({ txt: t('selection.stPlays', { pos: lower(posName(p.pos)) }), tone: 'warn' })
    if (condBand(p.cond) === 'tired') out.push({ txt: t('selection.stTired'), tone: 'warn' })
    return out
  }
  /** the small header over a group's figures */
  const tlHead = () => (
    <div className="tl-head" aria-hidden="true">
      <span className="tl-no">{t('selection.colShirt')}</span>
      <span className="tl-pc">{t('squad.colPos')}</span>
      <span className="tl-nm" />
      <span className="tl-fig">{t('squad.colAbl')}</span>
      <span className="tl-fig">{t('mpanel.rating')}</span>
      <span className="tl-fig tl-fit">{t('selection.colFit')}</span>
    </div>
  )
  /** one line: the whole row picks; a held man gets a line to his page */
  const tlRow = (o: {
    key: number; p: Player | null; pos: Pos; shirt: number | null; held: boolean; slot: number | null
    onTap: (() => void) | null; data: Record<string, string | number>
  }) => {
    const { p, pos, shirt, held, slot, onTap } = o
    const st = p ? statusOf(p, slot) : []
    const cap = !!p && club.captain === p.id
    const arrived = slot != null && !!p && drawn.current[slot] !== p.id
    const ab = p ? (slot != null ? effAt(p, pos) : p.ca) : null
    const body = <>
      <span className="tl-no">{shirt ?? ''}</span>
      <span className="tl-pc">{pos}</span>
      <span className="tl-nm">
        <span key={p?.id ?? 'none'} className={`tl-name${arrived ? ' pb-new' : ''}`}>
          {p ? <LoanName p={p} /> : <span className="tl-empty">{t('selection.emptySlot')}</span>}
        </span>
        {cap && <span className="tl-cap">C</span>}
        {st.length > 0 && <span className="tl-st-run">{st.map(s => <span key={s.txt} className={`tl-st ${s.tone}`}>{s.txt}</span>)}</span>}
      </span>
      <span className="tl-fig">{ab != null ? Math.round(ab) : ''}</span>
      <span className="tl-fig">{p ? p.form.toFixed(1) : ''}</span>
      <span className="tl-fig tl-fit" style={p ? { color: condColour(p.cond) } : undefined}>{p ? `${Math.round(p.cond)}%` : ''}</span>
    </>
    const label = [shirt != null ? t('common.discShirt', { n: shirt }) : '', p ? p.name : t('selection.emptySlot'),
      posName(pos), cap ? t('selection.captain') : '', ...st.map(s => s.txt)].filter(Boolean).join(', ')
    return (
      <div key={o.key} className={`tl-item${held ? ' held' : ''}`}>
        <div className={`tl-row u-${unitOf(pos)}${held ? ' held' : ''}${onTap ? '' : ' off'}`} {...o.data}>
          {onTap
            ? <div className="tl-main" {...rowNav(onTap, label)} aria-pressed={held}>{body}</div>
            : <span className="tl-main" aria-label={label} aria-disabled="true" role="group">{body}</span>}
        </div>
        {held && p && (
          <button type="button" className="tl-open" onClick={() => go('player', p.id)}>
            {t('selection.openPlayer', { player: p.name })}<span aria-hidden="true"> ›</span>
          </button>
        )}
      </div>
    )
  }
  const slotRowTl = (slot: number) => {
    const p = slotPlayer(slot)
    return tlRow({ key: slot, p, pos: slotPos(slot), shirt: shirtOf(slot), held: sel === slot, slot, onTap: () => tapSlot(slot), data: { 'data-tl-slot': slot } })
  }
  const restRowTl = (p: Player) => tlRow({
    key: p.id, p, pos: p.pos, shirt: null, held: selP === p.id, slot: null,
    onTap: canPlay.has(p.id) ? () => tapRest(p.id) : null, data: { 'data-rest': p.id },
  })
  /** a group's label, which folds it */
  const groupHead = (id: string, label: string, open: boolean, toggle: () => void, n?: number, extra?: Record<string, unknown>) => (
    <button type="button" className="tl-group" aria-expanded={open} onClick={toggle} data-tl-group={id} {...extra}>
      <span>{label}{n != null && <span className="tl-n">{n}</span>}</span>
      <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" className="tl-caret"><path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </button>
  )
  /** the two halves of a group: forwards then backs, side by side in landscape */
  const halves = (rows: React.ReactNode[], at: number) => (
    <div className="xv-split tl-split">
      <div className="tl-col">{tlHead()}{rows.slice(0, at)}</div>
      <div className="tl-col">{tlHead()}{rows.slice(at)}</div>
    </div>
  )
  const listView = () => {
    const restF = rest.filter(p => POS_ORDER.indexOf(p.pos) < FWD_END)
    const restB = rest.filter(p => POS_ORDER.indexOf(p.pos) >= FWD_END)
    return (
      <div className="tl" data-team-list>
        {groupHead('xv', t('selection.startingXV'), xvOpen, () => setFold('xv', !xvOpen))}
        {xvOpen && halves(XV_SLOTS.map((_, i) => slotRowTl(i)), 8)}
        {hints()}
        {groupHead('bench', t('selection.grpBench'), benchOpen, () => setFold('bench', !benchOpen))}
        {benchOpen && halves(seats.map((_, k) => slotRowTl(15 + k)), 4)}
        {rest.length > 0 && groupHead('rest', t('selection.restOfSquad'), restOpen, toggleRest, rest.length, { 'data-rest-toggle': true })}
        {rest.length > 0 && restOpen && (
          <div data-rest-squad>
            {halves([...restF, ...restB].map(restRowTl), restF.length)}
          </div>
        )}
        <LoanKey show={tac.lineup.some(id => id != null && !!game.players[id]?.loanFrom)} />
        <div className="tl-legend" data-tl-legend>
          <span><i className="u-f5" />{t('selection.unitFront')}</span>
          <span><i className="u-br" />{t('selection.unitBackRow')}</span>
          <span><i className="u-hv" />{t('selection.unitHalves')}</span>
          <span><i className="u-bk" />{t('selection.unitBacks')}</span>
        </div>
      </div>
    )
  }

  return (
    <>
      {/* One line, all of it (user: "starting xv and best xv should be all on
          one line"). The heading, the hint and the auto-pick share the row;
          .sub stays on one line and ellipsises. */}
      <SectionTitle
        sub={selP != null ? t('selection.moving', { player: game.players[selP]?.name ?? '' })
          : sel != null ? t('selection.moving', { player: game.players[tac.lineup[sel] ?? -1]?.name ?? t('selection.emptySlot') })
          : t(view === 'pitch' ? 'selection.dragTwo' : 'selection.tapTwo')}
        right={
          /* One auto-pick, not two. In-Form XV is gone at the user's request:
             two buttons that both silently rewrite the whole team sheet is one
             too many, and the difference between them (form weighted over
             class) was never visible on the button. Best XV already weighs
             form; the Form column is there for anyone who wants to argue.

             The button is the ASSISTANT'S draft, not an answer key: it runs
             through assistantJudgement, the same imperfect eye that names the
             side when the manager never opens this screen. One tap a week was
             the honest optimiser for free, which is no game at all. Correct
             his shirts by hand and the corrections are yours; hire a better
             assistant and his drafts sharpen. */
          <>
          {/* one switch, pressed for the board: a pair of buttons pushed Best XV
              onto a second line on a 384px phone */}
          <button type="button" className="btn ghost tiny pick-view" data-sheet-view aria-pressed={view === 'pitch'}
            onClick={() => pickView(view === 'pitch' ? 'list' : 'pitch')}>{t('selection.viewBoard')}</button>
          <button className="btn gold tiny" onClick={() => {
            // and his draft follows the season plan (seasonplan.ts): with no
            // plan it is exactly the old assistant's pick
            club.tactic.lineup = assistantSheet(game, userFixtureThisWeek(game))
            // he asked for this side, so it is his: the engine must not
            // second-guess a sheet the manager put there on purpose
            claim()
            touch()
          }}>{t('selection.bestXV')}</button>
          </>
        }>{t(view === 'pitch' ? 'selection.startingXV' : 'selection.teamSheet')}</SectionTitle>
      {/* forwards left, backs right in landscape: 23 rows in one column was four
          swipes deep. They do NOT "stack identically" in portrait, which is what
          this comment used to claim: see the fixed .xv-split columns in theme.css
          for the step that assumption put in the list from number 9 down. */}
      {/* SIX PINNED COLUMNS, NOT TWO (owner, v1.2.8: "why do the player
          ratings from the fly half sit off alignment"). The two tables are
          laid out separately, and pinning only the shirt and badge columns
          left the stars, the form pill and the fitness to find their own
          widths in each - so from the 10 shirt down everything stepped right.
          table-layout: fixed with the same colgroup in both makes them one
          grid; the name column takes what is left. */}
      {view === 'list' ? listView() : <>
      {/* THE XV ON A PITCH (the board redesign, 6 Dec 2026). The fifteen
          stand where they play on a field seen from behind the posts, each a
          disc in the club's kit with his surname and his fitness under it.
          A tap holds him; a second shirt swaps the two; the held shirt tapped
          again opens the squad list. Or drag a disc onto another shirt, here
          or on the bench (PickBoard.tsx): the drop goes through swapSlots,
          the same move two taps make. */}
      <div className="xv-pitch" data-xv-pitch role="group" aria-label={t('selection.startingXV')}>
        <BoardGrass />
        {XV_SLOTS.map((_, slot) => pitchMan(slot))}
      </div>
      {(() => {
        // the key, only when there is something on the board to explain
        const men = tac.lineup.map((id, slot) => ({ slot, p: id != null ? game.players[id] : null }))
        const off = men.find(m => m.p && outOfPos(m.slot, m.p))?.p
        const bad = men.some(m => m.p && unfit(m.p))
        if (!off && !bad) return null
        return (
          <div className="xv-key" data-xv-key>
            {off && <span><b className="xvp-off">{off.pos}</b>{t('selection.boardOutPos')}</span>}
            {bad && <span><b className="xvk-ring" />{t('selection.boardUnfit')}</span>}
          </div>
        )
      })()}
      {sel != null && (() => {
        const p = slotPlayer(sel)
        const pos = slotPos(sel)
        return (
          <div className="xv-held" data-xv-held>
            <Disc kit={kit} num={shirtOf(sel)} size={30} />
            <span className="xvh-who">
              <b>{p ? p.name : t('selection.emptySlot')} <PosBadge pos={pos} /></b>
              {p && <span className="xvh-nums">{t('selection.pitchNums', { ab: Math.round(effAt(p, pos)), form: p.form.toFixed(1), cond: Math.round(p.cond) })}</span>}
              <span className="muted">{t('selection.heldHint')}</span>
            </span>
            <button className="btn ghost tiny" onClick={() => { setPickSlot(sel); setSel(null) }}>{t('selection.heldList')}</button>
            <button className="btn ghost tiny" onClick={() => setSel(null)}>{t('selection.heldCancel')}</button>
          </div>
        )
      })()}
      </>}
      {/* the bench and the armband sit side by side in landscape: stacked,
          they were a screenful of scrolling below a team sheet that already
          filled the screen. Portrait keeps them in order. */}
      <div className="sel-split">
      {view === 'pitch' && <div>
      {/* the way to the rest of the squad rides on this heading, so a shut list
          costs the sheet no height at all (a line of its own put the page at
          3.07 screenfuls against the scroll audit's three) */}
      <SectionTitle right={rest.length > 0 ? (
        <button className="btn ghost tiny" data-rest-toggle aria-expanded={restOpen} onClick={toggleRest}>
          {restOpen ? t('selection.restHide') : t('selection.restShow', { n: rest.length })}
        </button>
      ) : undefined}>{t('selection.replacements')}</SectionTitle>
      {/* the eight on the bench, a strip of four and four under the pitch
          (owner: the bench at the bottom), so a man can be dragged from
          here onto a position */}
      <div className="xv-bench" data-xv-bench role="group" aria-label={t('selection.replacements')}>
        {seats.map((_, k) => pitchMan(15 + k))}
      </div>
      <LoanKey show={tac.lineup.some(id => id != null && !!game.players[id]?.loanFrom)} />
      {hints()}
      </div>}
      <div>
      <SectionTitle sub={t('selection.leadershipSub')}>{t('selection.leadership')}</SectionTitle>
      {/* one card, two rows. As two cards in a half-width column each one
          wrapped its select onto a second line and the pair came to 447px,
          taller than the bench it was meant to sit beside. */}
      <div className="card-grid one">
      <div className="card">
        {/* A LEADERSHIP JOB IS A BUTTON THAT OPENS A SHEET (owner, 27 Sep
            2026: "when selecting a player for the leadership roles, the names
            fill the page"). These were native selects, and a phone draws a
            select of 40 names as a full-screen list of radio buttons. */}
        {/* The leadership group (F11) shares the skipper's card rather than
            taking a section of its own. As a separate block below the split it
            pushed the Selection page to 3.2 screenfuls, which is the same
            complaint as having too many squad pages. */}
        {/* ONE GRID FOR EVERY JOB (player feedback, 11 Dec 2026, the goal
            kickers joined the card): on a phone held up it is one column, the
            armbands, the tee, then the portfolios; on its side the jobs pair
            up, captain beside vice and first kicker beside second, so the two
            new rows cost the page nothing there (scrollaudit holds it under
            three screenfuls at 844x390). */}
        <div className="lead-grid">
        <div>{roleButton('captain', 'C', t('selection.captain'), club.captain ?? null)}</div>
        <div>{roleButton('vice', 'VC', t('selection.vice'), club.vice ?? null)}</div>
        <div>{kickerButton(0)}</div>
        <div>{kickerButton(1)}</div>
        {PORTFOLIOS.map(pf => {
          const cur = club.leaders?.[pf.id] ?? null
          /**
           * The whole senior squad, not this week's XV.
           *
           * Reported from live play: "the attack and standards holders reset
           * each match but the rest don't". Nothing was resetting. The options
           * were drawn from the starting XV, so when a portfolio holder was left
           * out - rested, injured, away with his country - the select had no
           * option matching its own value and the browser drew the first one
           * instead: "Nobody has it". The appointment was still there; the screen
           * was lying about it, and only for the men who happened to be out.
           *
           * A portfolio is a season-long job in a dressing room, not a match-day
           * label, so the list is the squad and the men who cannot play this week
           * are marked rather than hidden.
           */
          const squad = club.players
            .map(id => game.players[id])
            .filter((x): x is Player => !!x && !x.acad)
          void squad
          return <div key={pf.id}>{roleButton(pf.id, pf.icon, t(pf.name), cur)}</div>
        })}
        </div>
        <div className="meta" style={{ marginTop: 5 }}>
          {t('selection.leadershipNote')}
        </div>
      </div>
      </div>
      </div>
      </div>
      {view === 'pitch' && rest.length > 0 && restOpen && (
        <div data-rest-squad>
          <SectionTitle sub={t('selection.restSub')}>{t('selection.restOfSquad')}</SectionTitle>
          <div className="xv-split xv-fixed">
            {restTable(rest.filter(p => POS_ORDER.indexOf(p.pos) < FWD_END))}
            {restTable(rest.filter(p => POS_ORDER.indexOf(p.pos) >= FWD_END))}
          </div>
        </div>
      )}
      <SeasonPlanCard />
      {picker()}
      {roleSheetEl()}
      {drag.ghost}
      {kickSheetEl()}
    </>
  )
}
