import { AdPlaceMark } from '../FloorAd'
import { hasSupporter } from '../../game/monetise'
import { useDeferredValue, useMemo, useState, type ReactNode } from 'react'
import { useVisitState } from '../visitState'
import { useStore } from '../../store'
import { ATTR_KEYS, clubCode, fmtMoney, fmtWage, POS_ORDER, contractYear, type Attrs, type Player, type Pos } from '../../game/model'
import { fineAttr } from '../../game/attributes'
import { counterIncomingOffer, renewalDemand, respondToOffer } from '../../game/ai'
import { askingPrice } from '../../game/transferRules'
import { openDate, shutDate } from '../../game/window'
import { LOAN_LENGTHS, LOAN_SHARES, loanHasOption, loanIn, loanMarket, loanTargets, loansIn, MAX_LOANS_IN, type LoanLength } from '../../game/loans'
import { noteUse } from '../../game/usage'
import { attrRange, knowledge, persKnown, reportStage, searchKey, seenValue, shownCa } from '../../game/scout'
import { CrestT, Mark, Nat, Stars, TwoStep } from '../components'
import { attrName, persName, posName, traitName, t, compLabel } from '../../game/i18n'
import { userWageBudget } from '../../game/grants'
import { wageRoom } from '../../game/cap'
import { transferInterest } from '../../game/interest'
import { ShortlistBody } from './Scouting'
import { rowNavTr } from '../rowNav'
import { DataTable, type Col, type SortState } from '../DataTable'
import { Veil } from '../Veil'
import { surname } from '../../game/surname'
import { feel } from '../audio'
import { Figure, FigureRow, Help, Meter, RadioRow, Section, Sheet, Tabs, Tag } from '../kit/index'
import { Door, MkHead, Steps, Who, WindowLine, windowClock } from '../marketParts'
import '../styles/s9-common.css'
import '../styles/s9-transfers.css'

/** The classic search screen's views (1.8.0): which columns the table shows. */
type SearchView = 'general' | 'contract' | 'physical' | 'setpiece' | 'handling' | 'mind'
const SEARCH_VIEWS: SearchView[] = ['general', 'contract', 'physical', 'setpiece', 'handling', 'mind']
/** four attributes a view, so a phone never scrolls sideways (sidescroll.mjs) */
const VIEW_ATTRS: Record<Exclude<SearchView, 'general' | 'contract'>, (keyof Attrs)[]> = {
  physical: ['pac', 'str', 'sta', 'agi'],
  setpiece: ['scr', 'lin', 'kic', 'goa'],
  handling: ['pas', 'han', 'tac', 'ruc'],
  mind: ['vis', 'dec', 'pos', 'lea'],
}
/** "Louis Bielle-Biarrey" as "L. Bielle-Biarrey": the search table's form of a
 *  name, as the classic manager games print it, so eight columns fit a phone
 *  without cutting anyone's surname. A single name stays whole. */
function initialName(name: string): string {
  const parts = name.trim().split(/\s+/)
  return parts.length < 2 ? name : `${parts[0][0]}. ${parts.slice(1).join(' ')}`
}

/** the filter's tick boxes, grouped as on the player's page */
const ATTR_GROUPS: [string, (keyof Attrs)[]][] = [
  ['player.grpSetPiece', ['scr', 'lin', 'ruc', 'tac', 'str']],
  ['player.grpSkills', ['han', 'pas', 'kic', 'goa']],
  ['player.grpPhysical', ['pac', 'agi', 'sta']],
  ['player.grpMental', ['vis', 'dec', 'pos', 'wor', 'agg', 'lea']],
]

/** The personalities and the signature traits, in the order the game names
 *  them (model Personality, attributes.ts deriveTrait). */
const PERSONALITIES = ['Professional', 'Loyal', 'Ambitious', 'Mercenary', 'Temperamental', 'Leader'] as const
const TRAIT_NAMES = ['The Step', 'Offload King', 'Siege Gun', 'Metronome', 'Jackal', 'Enforcer', 'Big-Game Player', 'Hot Head'] as const

export default function Transfers() {
  const game = useStore(s => s.game)!
  const touch = useStore(s => s.touch)
  /** bumped by touch() after every in-place change to the game: the lists
   *  below are cached, and a loan, a bid or a signing struck this week has to
   *  reach them this week (round 183) */
  const tick = useStore(s => s.tick)
  const go = useStore(s => s.go)
  const [pos, setPos] = useVisitState<Pos | 'ALL'>('pos', 'ALL')
  const [query, setQuery] = useVisitState('query', '')
  // THE BOX KEEPS UP WITH THE THUMB (1.9.1). Every letter filtered and sorted
  // every player in the world before the box could show it; the search now
  // runs on a deferred copy, so the letter lands first and the list follows.
  const search = useDeferredValue(query)
  const [maxVal, setMaxVal] = useVisitState('maxVal', 0)
  const [maxAge, setMaxAge] = useVisitState('maxAge', 0)
  const [league, setLeague] = useVisitState('league', 'ALL')
  const [listedOnly, setListedOnly] = useVisitState('listedOnly', false)
  /** the loan being negotiated: who, for how long, and who pays (v1.2.8) */
  const [loanDeal, setLoanDeal] = useState<{ id: number; length: LoanLength; share: number } | null>(null)
  /** TRANSFER OR LOAN (owner, 27 Sep 2026: "loans should be part of the
   *  transfer market with a loan option available in the filter section").
   *  Loan shows the men offered on loan, and, once three letters of a name are
   *  typed, anyone else a club might lend (the unsolicited approach): tapping
   *  either opens the loan sheet. */
  const [deal, setDeal] = useVisitState<'transfer' | 'loan'>('deal', 'transfer')
  // WHO WOULD ACTUALLY COME? The engine has always refused a bid from a club
  // far below a happy player's, and never said so until you had spent the bid
  // (interest.ts). This chip asks that same question up front.
  const [keenOnly, setKeenOnly] = useVisitState('keenOnly', false)
  // WITHIN MY BUDGET (1.9.13, social feedback: "maybe make players more
  // affordable"). The asking price the bid button is held to, against the
  // transfer budget: a free agent asks no fee. Transfers only; a loan has its
  // own terms.
  const [affordOnly, setAffordOnly] = useVisitState('affordOnly', false)
  // 1.8.0, the classic search screen: which columns you are looking at, one
  // attribute to filter on, the injured and the expiring
  const [view, setView] = useVisitState<SearchView>('view', 'general')
  // SEVERAL ATTRIBUTES, ON THE PAGE'S SCALE (player report, 1.9.8: "pouvoir
  // lancer une recherche en cochant plusieurs caractéristiques [...] et le
  // niveau [...] devrait être sur 100 comme sur les fiches joueurs et non sur
  // 20"). Every ticked attribute must reach the minimum, read as the number his
  // page prints: fineAttr of the scouts' midpoint, out of 100.
  const [attrKeys, setAttrKeys] = useVisitState<(keyof Attrs)[]>('attrKeys', [])
  const [attrMin, setAttrMin] = useVisitState('attrMin', 60)
  // WHO HE IS AND HOW HE PLAYS (1.9.13, owner's round:
  // character filters). Matched only where the scouts KNOW it: a personality needs the
  // full file (persKnown), a trait a detailed report (reportStage 2), as on
  // his page. A filter that read the hidden truth would be a free scout.
  const [persF, setPersF] = useVisitState<string>('persF', 'ALL')
  const [traitF, setTraitF] = useVisitState<string>('traitF', 'ALL')
  const [withInjured, setWithInjured] = useVisitState('withInjured', true)
  const [expiringOnly, setExpiringOnly] = useVisitState('expiringOnly', false)
  const [filtersOpen, setFiltersOpen] = useVisitState('filtersOpen', false)
  /** which row of the filter sheet has its short list open; the Position
   *  box's own list over the page */
  const [fsOpen, setFsOpen] = useState<string | null>(null)
  const [posOpen, setPosOpen] = useState(false)
  const [msort, setMsort] = useVisitState<'ca' | 'value' | 'age' | 'name' | 'form'>('msort', 'ca')
  const [mdesc, setMdesc] = useVisitState('mdesc', false)
  // KEYED TO THE ROW, not to the page. Same class of bug as the coach market:
  // a banner above the tab bar answers a Sign on loan tapped eleven rows down,
  // where the manager never sees it.
  const [msg, setMsg] = useState<{ key: string; text: string } | null>(null)
  // Market, Shortlist and Deals. Shortlist became Scouting and Loans moved into
  // the market's filters (owner, 27 Sep 2026); Scouting is Shortlist again,
  // because that is what a manager goes there for (Option A, Craig 9 Dec).
  // A visit kept from before may still say 'scouting': it opens Shortlist.
  const [xtabHeld, setXtab] = useVisitState<'market' | 'shortlist' | 'scouting' | 'deals'>('xtab', 'market')
  const xtab = xtabHeld === 'scouting' ? 'shortlist' : xtabHeld
  // ROWS, NOT PAGES (Option A). 25 men, then Show more adds 25, to the cap of
  // 120 the market has always kept; any change to the filters starts again at
  // 25. Was ten a page behind Prev and Next, twelve pages deep.
  const STEP = 25
  const [shown, setShown] = useVisitState('shown', STEP)
  const restart = () => setShown(STEP)

  const user = game.clubs[game.userClubId]

  // WHO YOU MAY RING ABOUT. The loan list is the shop window; beyond it, the
  // unsolicited approach finds anyone loanApproachable (the same gate the
  // engine applies), but only from a typed name: every under-23 in the world
  // is far too many rows to browse.
  //
  // KEYED ON THE TICK AS WELL AS THE WEEK (owner, round 183: "when a player is
  // loaned out, he still appears in the available loan list"). The game is
  // changed in place, so a loan struck on this screen left `game` and
  // `game.week` exactly as they were and both lists below kept serving the
  // man who had just signed, until the week turned or the screen was left.
  const listedLoans = useMemo(() => new Set(loanTargets(game).map(p => p.id)), [game, game.week, tick])
  const loanIds = useMemo(() => deal === 'loan' ? new Set(loanMarket(game, search).map(p => p.id)) : null,
    [game, game.week, tick, deal, search])
  const offers = game.offers.filter(o => o.status === 'pending' && o.forUser)

  const msortState: SortState = {
    key: msort, desc: mdesc,
    onSort: k => { if (msort === k) setMdesc(!mdesc); else { setMsort(k as typeof msort); setMdesc(false) } },
  }
  // THE POSITION (was a disc in his club's kit until 2.0's menus) (2.0 stage 9, the Transfers
  // mockup): the one place a club's colour belongs, and it says at a glance
  // whose man he is. A free agent wears the plain counter.
  //
  // 2.0 MENUS (7 Dec 2026). A row is the man: his disc, his name over his
  // flag and club, his last five marks as a strip, and ability and value as
  // figures in the display face. It is still a table underneath, so the
  // headings still sort it and a screen reader still reads it as one.
  const posCol: Col<Player> = {
    id: 'pos', head: t('squad.colPos'), td: () => ({ className: 'has-disc x9-pos' }),
    // the position as its letters, quiet (Craig, 8 Dec: no kit discs in the menus)
    cell: p => <span className="mk-pos" title={posName(p.pos)}>{p.pos}</span>,
  }
  const nameCol = (extra?: (p: Player) => ReactNode): Col<Player> => ({
    id: 'name', head: t('squad.colName'), className: 'name', sort: 'name', ascFirst: true,
    td: p => ({ title: p.name }),
    // THREE LETTERS (owner, v1.1.17): clubCode is what the crest draws and the
    // touchline paints; the search box above still matches the full name
    cell: p => <>
      <span className="mk-nm">{initialName(p.name)}{extra?.(p)}</span>
      <small className="mk-nm-sub"><Nat code={p.nat} />{p.clubId ? clubCode(game.clubs[p.clubId]?.short ?? '') : t('transfers.freeAgent')}</small>
    </>,
  })
  const injuredMark = (p: Player) => p.injury && <> <Mark name="medical" color="var(--danger)" title={t('selection.injured')} /></>
  const CONTRACT_COLS: Col<Player>[] = [
    posCol, nameCol(injuredMark),
    { id: 'until', head: t('search.colUntil'), align: 'right', td: () => ({ className: 'mk-fig' }), cell: p => (p.clubId ? contractYear(p.contractEnds) : '-') },
    { id: 'wage', head: t('search.colWage'), align: 'right', td: () => ({ className: 'mk-fig' }), cell: p => fmtWage(p.wage) },
    {
      id: 'status', head: t('search.colStatus'), td: () => ({ className: 'muted mk-status' }),
      cell: p => (p.transferListed ? t('search.listed') : p.clubId && p.contractEnds <= game.season ? t('search.expiringShort') : !p.clubId ? t('transfers.freeAgent') : ''),
    },
  ]
  const attrCols = (v: keyof typeof VIEW_ATTRS): Col<Player>[] => [
    posCol, nameCol(injuredMark),
    ...VIEW_ATTRS[v].map((k): Col<Player> => ({
      id: k, head: <span title={attrName(k)}>{t(`attrShort.${k}`)}</span>, align: 'right',
      td: () => ({ className: 'attr-cell mk-fig' }),
      cell: p => { const [lo, hi] = attrRange(game, p, k); return lo === hi ? lo : `${lo}-${hi}` },
    })),
  ]
  const GENERAL_COLS: Col<Player>[] = [
    posCol,
    nameCol(p => <>
      {deal === 'transfer' && p.transferListed && <> <Mark name="tag" color="var(--gold)" title={t('player.transferListed')} /></>}
      {deal === 'loan' && !listedLoans.has(p.id) ? <span className="muted"> {t('transfers.loanAskTag')}</span> : ''}
    </>),
    // position, name over flag and club, age, ability, value: the team
    // selection list's five (Option A). The form strip, which a phone never
    // showed (narrowHide), is gone with the paging.
    { id: 'age', head: t('squad.colAge'), align: 'right', sort: 'age', ascFirst: true, td: () => ({ className: 'mk-fig mk-age' }), cell: p => p.age },
    { id: 'ca', head: t('transfers.colAbility'), align: 'right', sort: 'ca', td: () => ({ className: 'mk-ca' }), cell: p => { const ca = shownCa(game, p); return <><Stars ca={ca} />{ca != null && knowledge(game, p) < 95 && !hasSupporter() && <span className="k-unsure">?</span>}</> } },
    { id: 'value', head: t('squad.colValue'), align: 'right', sort: 'value', td: () => ({ className: 'x9-val' }), cell: p => fmtMoney(seenValue(game, p)) },
  ]

  const results = useMemo(() => {
    const q = search.trim().toLowerCase()
    let list = Object.values(game.players).filter(p => p.clubId !== game.userClubId)
    // the engine's market (loans.loanMarket), not a second opinion of it
    if (loanIds) list = list.filter(p => loanIds.has(p.id))
    if (pos !== 'ALL') list = list.filter(p => p.pos === pos || p.alt.includes(pos))
    if (q) list = list.filter(p => p.name.toLowerCase().includes(q) || (p.clubId ? game.clubs[p.clubId]?.short.toLowerCase().includes(q) : false))
    // value and ability are read through the scouts (1.8.2): a filter or sort
    // on the true figures ranked hidden ceilings for free
    if (maxVal > 0) list = list.filter(p => seenValue(game, p) <= maxVal)
    if (maxAge > 0) list = list.filter(p => p.age <= maxAge)
    if (league === 'FA') list = list.filter(p => !p.clubId)
    else if (league !== 'ALL') list = list.filter(p => p.clubId && game.clubs[p.clubId]?.leagueId === league)
    if (listedOnly) list = list.filter(p => p.transferListed)
    if (keenOnly) list = list.filter(p => transferInterest(game, p) !== 'no')
    if (affordOnly && deal === 'transfer') { const budget = game.clubs[game.userClubId]?.budget ?? 0; list = list.filter(p => askingPrice(game, p) <= budget) }
    if (!withInjured) list = list.filter(p => !p.injury)
    if (expiringOnly) list = list.filter(p => p.clubId && p.contractEnds <= game.season)
    // an attribute filter reads what the scouts can see: the middle of the range
    if (attrKeys.length) list = list.filter(p => attrKeys.every(k => {
      const [lo, hi] = attrRange(game, p, k)
      return fineAttr(p.id, ATTR_KEYS.indexOf(k), Math.round((lo + hi) / 2)) >= attrMin
    }))
    if (persF !== 'ALL') list = list.filter(p => p.pers === persF && persKnown(game, p))
    if (traitF !== 'ALL') list = list.filter(p => p.trait === traitF && reportStage(game, p) >= 2)
    const dir = mdesc ? -1 : 1
    list.sort((a, b) => {
      switch (msort) {
        case 'value': return (searchKey(game, b, 'value') - searchKey(game, a, 'value')) * dir
        case 'age': return (a.age - b.age) * dir
        case 'name': return a.name.localeCompare(b.name) * dir
        case 'form': return (b.form - a.form) * dir
        default: return (searchKey(game, b, 'ca') - searchKey(game, a, 'ca')) * dir
      }
    })
    return list.slice(0, 120)
  }, [game, game.players, game.clubs, pos, search, maxVal, maxAge, league, listedOnly, keenOnly, withInjured, expiringOnly, affordOnly, attrKeys, attrMin, persF, traitF, msort, mdesc, game.week, tick, deal, loanIds])
  const rows = results.slice(0, Math.max(STEP, shown))
  // a row opens the player, or in Loan the loan sheet
  const openRow = (id: number) => deal === 'loan'
    ? (setLoanDeal({ id, length: 'season', share: 0.5 }), setMsg(null))
    : go('player', id)

  const clock = windowClock(game)
  const capped = Number.isFinite(userWageBudget(game, user))
  const found = t('transfers.foundN', { n: results.length === 120 ? t('transfers.best120') : results.length })
  /** a bid's state in three steps: it is in, you went back for more, your answer */
  const bidSteps = [t('transfers.stepBid'), t('transfers.stepAsked'), t('transfers.stepAnswer')]
  /** what the market shows: men to buy, men to borrow, or men without a club.
   *  One choice on the page (Option A, Craig 9 Dec 2026), the same state as
   *  ever underneath: Loan is the deal, Free is the League's Free agents. */
  const choice: 'buy' | 'loan' | 'free' = deal === 'loan' ? 'loan' : league === 'FA' ? 'free' : 'buy'
  const pickChoice = (c: typeof choice) => {
    setDeal(c === 'loan' ? 'loan' : 'transfer')
    if (c === 'free') setLeague('FA')
    else if (league === 'FA') setLeague('ALL')
    restart()
  }
  const money = (v: number) => fmtMoney(v).replace(/[.,]0(?=\D)/, '')
  const leagues = Object.values(game.comps).filter(c => c.type === 'league')
  /** THE FILTERS THAT ARE ON, SHOWN ON THE LIST (Baymard: a count alone sent
   *  people back into the sheet to see what it was). Each is a box with an x;
   *  a tap takes it off. Position and Can afford have boxes of their own, and
   *  Free agents is the Free choice, so none of them is said twice. */
  const chips: { key: string; label: string; clear: () => void }[] = []
  if (league !== 'ALL' && league !== 'FA') chips.push({ key: 'league', label: compLabel(game.comps[league]?.short ?? league), clear: () => setLeague('ALL') })
  if (maxVal > 0) chips.push({ key: 'value', label: `${t('transfers.filterValue')} ${t('transfers.toValue', { amount: money(maxVal) })}`, clear: () => setMaxVal(0) })
  if (maxAge > 0) chips.push({ key: 'age', label: `${t('transfers.filterAge')} ${t('transfers.ageOrUnder', { n: maxAge })}`, clear: () => setMaxAge(0) })
  for (const k of attrKeys) chips.push({ key: `attr-${k}`, label: `${attrName(k)} ${t('search.atLeast', { n: attrMin })}`, clear: () => setAttrKeys(attrKeys.filter(x => x !== k)) })
  if (persF !== 'ALL') chips.push({ key: 'pers', label: persName(persF), clear: () => setPersF('ALL') })
  if (traitF !== 'ALL') chips.push({ key: 'trait', label: traitName(traitF), clear: () => setTraitF('ALL') })
  if (listedOnly) chips.push({ key: 'listed', label: t('search.listed'), clear: () => setListedOnly(false) })
  if (keenOnly) chips.push({ key: 'keen', label: t('search.chipKeen'), clear: () => setKeenOnly(false) })
  if (expiringOnly) chips.push({ key: 'expiring', label: t('search.expiringShort'), clear: () => setExpiringOnly(false) })
  if (!withInjured) chips.push({ key: 'injured', label: t('search.chipNoInjured'), clear: () => setWithInjured(true) })

  /** the filter sheet's rows that open a short list: settings style, the
   *  name on the left and what is chosen on the right */
  type FsRow = { id: string; label: string; value: string; opts: [string, string][]; set: (v: string) => void; on?: boolean }
  const posOpts: [string, string][] = [['ALL', t('search.any')], ...POS_ORDER.map((p): [string, string] => [p, posName(p)])]
  const fsRows: FsRow[] = [
    { id: 'pos', label: t('transfers.filterPosition'), value: pos, opts: posOpts, set: v => setPos(v as Pos | 'ALL') },
    // a free agent's league is nowhere, which makes this the natural place to
    // find him (user: "you should be able to search for free agents on the
    // transfer centre"); it is the same state as the Free choice
    { id: 'league', label: t('transfers.filterLeague'), value: league, set: setLeague,
      opts: [['ALL', t('search.any')], ['FA', t('transfers.freeAgents')], ...leagues.map((c): [string, string] => [c.id, compLabel(c.short)])] },
    { id: 'value', label: t('transfers.filterValue'), value: String(maxVal), set: v => setMaxVal(Number(v)),
      opts: [['0', t('search.any')], ...[250000, 1000000, 3000000, 8000000].map((v): [string, string] => [String(v), t('transfers.toValue', { amount: money(v) })])] },
    { id: 'age', label: t('transfers.filterAge'), value: String(maxAge), set: v => setMaxAge(Number(v)),
      opts: [['0', t('search.any')], ...[21, 24, 28, 32].map((n): [string, string] => [String(n), t('transfers.ageOrUnder', { n })])] },
    { id: 'pers', label: t('search.persLabel'), value: persF, set: v => { setPersF(v); if (v !== 'ALL') noteUse('charFilter', true) },
      opts: [['ALL', t('search.any')], ...PERSONALITIES.map((x): [string, string] => [x, persName(x)])] },
    { id: 'trait', label: t('search.traitLabel'), value: traitF, set: v => { setTraitF(v); if (v !== 'ALL') noteUse('charFilter', true) },
      opts: [['ALL', t('search.any')], ...TRAIT_NAMES.map((x): [string, string] => [x, traitName(x)])] },
  ]
  // the attributes are what the scouts can see (scout.attrRange)
  const attrMinRow: FsRow = { id: 'attr-min', label: t('search.attrMin'), value: String(attrMin), set: v => setAttrMin(Number(v)),
    opts: [40, 50, 60, 70, 80, 90].map((n): [string, string] => [String(n), t('search.atLeast', { n })]),
    // it narrows nothing until an attribute is ticked
    on: attrKeys.length > 0 }
  const fsRow = (r: FsRow) => {
    const open = fsOpen === r.id
    return (
      <div key={r.id} className="fs-item">
        <button type="button" id={`fs-${r.id}`} className="fs-row" data-value={r.value} aria-expanded={open}
          onClick={() => setFsOpen(open ? null : r.id)}>
          <span className="fs-l">{r.label}</span>
          <span className={`fs-v${r.on ?? r.value !== r.opts[0][0] ? ' on' : ''}`}>{r.opts.find(o => o[0] === r.value)?.[1] ?? ''}</span>
        </button>
        {open && (
          <div className="fs-list" role="radiogroup" aria-label={r.label} data-fs-list={r.id}>
            {r.opts.map(([v, name]) => (
              <RadioRow key={v} on={v === r.value} name={name} data-v={v}
                onClick={() => { r.set(v); setFsOpen(null); restart() }} />
            ))}
          </div>
        )}
      </div>
    )
  }
  const resetAll = () => {
    setDeal('transfer'); setPos('ALL'); setLeague('ALL'); setMaxVal(0); setMaxAge(0); setAttrKeys([]); setPersF('ALL'); setTraitF('ALL')
    setListedOnly(false); setKeenOnly(false); setAffordOnly(false); setExpiringOnly(false); setWithInjured(true); restart()
  }
  const showN = t('search.show', { n: results.length === 120 ? t('transfers.best120') : results.length })
  return (
    <>
      {/* THE HEAD (2.0, as the Player page): the window's state in a word,
          three figures, the season's line, then the tabs as plain words. */}
      <MkHead data-x9-top
        state={<span className={`mk-state ${clock.deadline ? 'deadline' : clock.open ? 'open' : 'shut'}`}
          title={!clock.open ? t('transfers.windowClosed', openDate(game)) : t(clock.deadline ? 'transfers.deadlineWindow' : 'transfers.windowOpen', shutDate(game))}>
          {t(clock.deadline ? 'transfers.winDeadline' : clock.open ? 'transfers.winOpen' : 'transfers.winShut')}
        </span>}
        help={<Help id="transfers.window" />}
        figs={[
          { key: 'days', v: clock.days, tone: clock.deadline ? 'danger' : undefined, l: t(clock.open ? 'transfers.daysLeft' : 'transfers.daysToOpen') },
          { key: 'budget', v: fmtMoney(user.budget), tone: 'gold', l: t('transfers.budget') },
          { key: 'room', v: capped ? <>{fmtWage(Math.max(0, wageRoom(game, user)))}<small>{t('common.perWeek')}</small></> : t('finances.noLimit'),
            tone: 'gold', l: <>{t('transfers.wageRoom')} <Help id="finances.wageCap" /></> },
        ]}
        tabs={<Tabs value={xtab} onChange={setXtab} tabs={[
          { id: 'market', label: t('transfers.tabMarket') },
          { id: 'shortlist', label: t('transfers.tabShortlist') },
          // a bid for one of yours needs an answer: the tab says how many
          { id: 'deals', label: t('transfers.tabDeals'), n: offers.length },
        ]} />}>
        <WindowLine game={game} />
      </MkHead>

      {xtab === 'deals' && (() => {
        const committed = new Set((game.preContracts ?? []).map(pc => pc.playerId))
        const expiring = user.players
          .map(id => game.players[id])
          .filter(Boolean)
          .filter(p => p.contractEnds <= game.season || (p.wantsDeal ?? 0) > 0)
          .sort((a, b) => b.ca - a.ca)
        const waiting = (game.pendingDeals ?? [])
          .filter(d => d.myClubId === game.userClubId && game.players[d.playerId])
          .map(d => ({ d, p: game.players[d.playerId] }))
        const incoming = (game.preContracts ?? [])
          .filter(pc => pc.toClubId === game.userClubId)
          .map(pc => game.players[pc.playerId])
          .filter(Boolean)
        return (
          <Sheet className="mk-sheet ln">
            {/* BIDS FOR YOUR PLAYERS, ANSWERED HERE (Option A). They sat on
                top of the market, where two of them pushed the list off the
                first screen; Continue still stops on the Offers screen. */}
            {offers.length > 0 && (
              <Section className="ln-group" title={t('transfers.offersForYourPlayers')} right={<b className="k-n">{offers.length}</b>} data-bids>
                {offers.map(o => {
                  const p = game.players[o.playerId]
                  const bidder = game.clubs[o.fromClubId]
                  if (!p || !bidder) return null
                  return (
                    <div className="mk-bid" key={o.id} title={t('transfers.bidLine', { club: bidder.name, fee: fmtMoney(o.fee), player: p.name })}>
                      <span className="mk-line">
                        <Who game={game} p={p} sub={<><CrestT g={game} teamId={bidder.id} size={14} mr={4} />{bidder.short}</>} />
                        {[7, 26, 27].includes(game.week) && <Tag tone="danger">{t('transfers.tagDeadline')}</Tag>}
                        <b className="k-n mk-fee">{fmtMoney(o.fee)}</b>
                      </span>
                      <FigureRow>
                        <Figure size="sm" value={fmtMoney(p.value)} label={t('squad.colValue')} />
                        <Figure size="sm" still value={p.age} label={t('squad.colAge')} />
                        <Figure size="sm" value={p.morale.toFixed(0)} unit="/10" label={t('player.morale')} />
                      </FigureRow>
                      <Steps tone="gold" at={o.countered ? 2 : 1} labels={bidSteps} />
                      <div className="btn-row">
                        <TwoStep className="btn gold mk-go" label={t('transfers.accept')} confirm={t('common.confirmSell')}
                          onConfirm={() => { setMsg({ key: `offer:${o.id}`, text: respondToOffer(game, o.id, true) }); touch() }} />
                        {/* ghost, not plain: the plain button is surface-3 on a surface-1 card,
                            which on the light skins is the same colour twice, and the owner
                            could not tell Demand More was a button at all (v1.2.6) */}
                        <button className="btn ghost mk-out" onClick={() => { setMsg({ key: `offer:${o.id}`, text: counterIncomingOffer(game, o.id) }); touch() }}>{t('transfers.demandMore')}</button>
                        <button className="btn danger mk-quiet warn" onClick={() => { setMsg({ key: `offer:${o.id}`, text: respondToOffer(game, o.id, false) }); touch() }}>{t('transfers.reject')}</button>
                      </div>
                      {msg?.key === `offer:${o.id}` && <div className="mk-reply sheet-log">{msg.text}</div>}
                    </div>
                  )
                })}
              </Section>
            )}
            {/* AGREED AND WAITING ON THE WINDOW (1.9.19): a sale agreed while it
                is shut leaves the man in the squad until it opens, and this
                was the screen a manager looked on to find out why */}
            {waiting.length > 0 && (
              <Section className="ln-group" title={t('transfers.agreedWaiting')} data-agreed-waiting right={<b className="k-n">{waiting.length}</b>}>
                {waiting.map(({ d, p }) => (
                  <Door key={d.id} onGo={() => go('player', p.id)} className="mk-deal"
                    title={t(d.kind === 'sell' ? 'transfers.agreedSellLine' : 'transfers.agreedBuyLine', { club: game.clubs[d.clubId]?.short ?? '?', fee: fmtMoney(d.fee) })}>
                    <span className="mk-line">
                      <Who game={game} p={p} sub={<>{t(d.kind === 'sell' ? 'transfers.tagLeaves' : 'transfers.tagJoins')} · <CrestT g={game} teamId={d.clubId} size={14} mr={3} />{game.clubs[d.clubId]?.short ?? '?'}</>} />
                      <Figure size="sm" value={fmtMoney(d.fee)} tone="gold" label={t('transfers.fFee')} />
                    </span>
                    <Steps tone="gold" at={1} labels={[t('transfers.stepAgreed'), t('transfers.stepWindow'), t('transfers.stepDone')]} />
                  </Door>
                ))}
              </Section>
            )}
            {incoming.length > 0 && (
              <Section className="ln-group" title={t('transfers.arrivingSummer')} right={<b className="k-n">{incoming.length}</b>}>
                {incoming.map(p => (
                  <Door key={p.id} onGo={() => go('player', p.id)} className="mk-deal"
                    title={t('transfers.incomingLine', { age: p.age, from_k: p.clubId ? 'transfers.fromClub' : 'transfers.fromFree', club: p.clubId ? game.clubs[p.clubId]?.short ?? '?' : '' })}>
                    <span className="mk-line">
                      <Who game={game} p={p} sub={p.clubId
                        ? <><CrestT g={game} teamId={p.clubId} size={14} mr={3} />{game.clubs[p.clubId]?.short ?? '?'}</>
                        : t('transfers.fromFree')} />
                      <Figure size="sm" still value={p.age} label={t('squad.colAge')} />
                      <Tag tone="gold">{t('transfers.tagFree')}</Tag>
                    </span>
                    <Steps tone="gold" at={1} labels={[t('transfers.stepSigned'), t('transfers.stepSummer'), t('transfers.stepArrives')]} />
                  </Door>
                ))}
              </Section>
            )}
            {/* CONTRACT SITUATIONS: each man a door to his page, where the
                renewal is made; what he is on and what he asks as figures */}
            <Section className="ln-group" title={t('transfers.contractSituations')} help="transfers.renewals"
              right={expiring.length > 0 ? <b className="k-n">{expiring.length}</b> : undefined}>
              {expiring.length === 0 && <div className="mk-empty">{t('transfers.nothingUrgent')}</div>}
              {expiring.map(p => {
                const gazumped = committed.has(p.id)
                const demand = renewalDemand(p)
                return (
                  <Door key={p.id} onGo={() => go('player', p.id)} className="mk-deal">
                    <span className="mk-line">
                      <Who game={game} p={p} />
                      {/* THE NAME GIVES WAY, NOT THE VERDICT: "signed elsewhere" is the whole point of the row */}
                      {p.retiring ? <Tag tone="danger">{t('transfers.retiring')}</Tag>
                        : gazumped ? <Tag tone="danger">{t('transfers.signedElsewhere')}</Tag>
                        : (p.wantsDeal ?? 0) > 0 ? <Tag tone="gold">{t('transfers.wantsADeal')}</Tag>
                        : <Tag>{t('transfers.expiring')}</Tag>}
                    </span>
                    <FigureRow>
                      <Figure size="sm" still value={p.age} label={t('squad.colAge')} />
                      <Figure size="sm" value={fmtWage(p.wage)} label={t('search.colWage')} />
                      <Figure size="sm" value={fmtWage(demand)} tone="gold" label={t('transfers.fAsks')} />
                      <Figure size="sm" value={p.morale.toFixed(0)} unit="/10" label={t('player.morale')} />
                    </FigureRow>
                  </Door>
                )
              })}
            </Section>
          </Sheet>
        )
      })()}

      {/* THE SHORTLIST TAB: yours first, the scouts' five latest verdicts,
          then one door to the Hub's Scouting page (Scouting.tsx) */}
      {xtab === 'shortlist' && <ShortlistBody />}

      {loanDeal && (() => {
        const lp = game.players[loanDeal.id]
        const parent = lp?.clubId ? game.clubs[lp.clubId] : null
        const reply = msg?.key === `loan:${loanDeal.id}` ? msg.text : null
        const gone = !lp || lp.clubId === game.userClubId
        const lenWord = (l: LoanLength) => t(`transfers.loanLen${l[0].toUpperCase()}${l.slice(1)}W`)
        return (
          <Veil onClose={() => setLoanDeal(null)} boxClassName="modal loan-sheet ln mk-modal">
            <div className="grab" />
            <div className="mk-modal-head">
              <b className="mk-modal-name">{lp?.name ?? ''}</b>
              {parent && <small>{t('transfers.loanSheetSub', { club: parent.name })}</small>}
            </div>
            {/* HIS PAGE, FROM THE LOAN SHEET (player report, 1.9.7: "les
                joueurs étant sur la liste des prêts ne peuvent pas être
                observés, pas de dossier, et surtout il n'est pas possible
                d'accéder à leur fiche"). In Loan a row opens this sheet, so
                there was no road to his page, where the shortlist and the
                agency's file live. Back returns to the loan list as it was
                (visitState.ts). */}
            {lp && (
              <button className="btn ghost block mk-act"
                onClick={() => { setLoanDeal(null); go('player', lp.id) }}>
                {t('tacticsScreen.openProfile', { name: surname(lp.name) })}
              </button>
            )}
            {!gone && (
              <div className="loan-deal">
                {/* HOW LONG AND WHO PAYS: two rows of boxes, one tap each
                    (Option A), where there were two dropdowns */}
                <div className="loan-pick">
                  <span className="loan-pick-l" id="loan-len-l">{t('transfers.loanLength')}</span>
                  <div className="mk-boxes" role="radiogroup" aria-labelledby="loan-len-l">
                    {LOAN_LENGTHS.map(l => (
                      <button key={l} type="button" role="radio" aria-checked={loanDeal.length === l} data-loan-len={l}
                        className={`mk-box${loanDeal.length === l ? ' on' : ''}`}
                        title={t(`transfers.loanLen${l[0].toUpperCase()}${l.slice(1)}`)}
                        onClick={() => setLoanDeal({ ...loanDeal, length: l })}>{lenWord(l)}</button>
                    ))}
                  </div>
                </div>
                <div className="loan-pick">
                  <span className="loan-pick-l" id="loan-share-l">{t('transfers.loanShare')}</span>
                  <div className="mk-boxes" role="radiogroup" aria-labelledby="loan-share-l">
                    {LOAN_SHARES.map(sh => (
                      <button key={sh} type="button" role="radio" aria-checked={loanDeal.share === sh} data-loan-share={sh}
                        className={`mk-box${loanDeal.share === sh ? ' on' : ''}`}
                        title={t('transfers.loanSharePct', { n: Math.round(sh * 100) })}
                        onClick={() => setLoanDeal({ ...loanDeal, share: sh })}>{t('transfers.pctN', { n: Math.round(sh * 100) })}</button>
                    ))}
                  </div>
                </div>
                {lp && <div className="mk-fig mk-cost"><b className="k-n">{fmtWage(Math.round(lp.wage * loanDeal.share))}<small>{t('common.perWeek')}</small></b><span>{t('transfers.loanCostL')}</span></div>}
                {/* said before you sign (1.9.13, loans.ts loanHasOption) */}
                {lp && <div className="meta loan-opt">{t(loanHasOption(game, lp) ? 'transfers.loanOptYes' : 'transfers.loanOptNo')}</div>}
              </div>
            )}
            {reply && <div className="meta sheet-log mk-reply">{reply}</div>}
            <div className="btn-row mk-btns">
              <button className="btn ghost mk-quiet" onClick={() => setLoanDeal(null)}>{t(gone ? 'transfers.loanDone' : 'transfers.loanClose')}</button>
              {!gone && (
                <button className="btn gold mk-go"
                  onClick={() => {
                    const text = loanIn(game, loanDeal.id, loanDeal.length, loanDeal.share)
                    setMsg({ key: `loan:${loanDeal.id}`, text })
                    // 'Loan made' in the feedback report: a loan that happened, not every
                    // offer tapped and refused (1.9.13, report #2 read 24 attempts as 24 loans)
                    if (game.players[loanDeal.id]?.loanFrom) { noteUse('loan'); feel('signing') }
                    touch()
                  }}>
                  {t('transfers.loanOffer')}
                </button>
              )}
            </div>
          </Veil>
        )
      })()}

      {xtab === 'market' && (
      <Sheet className="mk-sheet ln">
      {/* ---- THE MARKET, OPTION A (Craig, 9 Dec 2026) ----
          The name search, full width; Buy, Loan or Free as one choice; one
          row of boxes: Position, Can afford, Filters, then whatever else is
          on, each with an x. The list follows at the team selection's
          density, 25 men and then Show more. Bids for your players are on
          Deals now. */}
      <section className="k-sec mk-find">
        <input className="inline-input mk-search" placeholder={t('transfers.nameOrClub')} aria-label={t('transfers.nameOrClub')} value={query}
          onChange={e => { setQuery(e.target.value); restart() }} />
        <div className="mk-boxes mk-deal-pick" role="radiogroup" aria-label={t('search.deal')}>
          {(['buy', 'loan', 'free'] as const).map(c => (
            <button key={c} type="button" role="radio" aria-checked={choice === c} data-deal={c}
              className={`mk-box${choice === c ? ' on' : ''}`} onClick={() => pickChoice(c)}>
              {t(c === 'buy' ? 'transfers.dealBuy' : c === 'loan' ? 'search.dealLoan' : 'transfers.dealFree')}
            </button>
          ))}
        </div>
        {/* EVERYONE, OR THE MEN WITHOUT A CLUB (1.9.16) is Free above. Owner:
            "there should be a filter option in transfer for free agents"; it
            was an entry in the League menu inside the filter sheet, and he
            never found it. */}
        <div className="mk-filters" data-mk-filter-row>
          <button type="button" className={`mk-box${pos !== 'ALL' ? ' on' : ''}`} data-mk-pos aria-haspopup="dialog"
            onClick={() => setPosOpen(true)}>{pos === 'ALL' ? t('transfers.filterPosition') : posName(pos)}<span className="mk-caret" aria-hidden="true" /></button>
          {/* WITHIN MY BUDGET: transfers only, a loan has its own terms */}
          {deal === 'transfer' && (
            <button type="button" className={`mk-box${affordOnly ? ' on' : ''}`} data-mk-afford aria-pressed={affordOnly}
              onClick={() => { setAffordOnly(!affordOnly); restart() }}>{t('transfers.canAfford')}</button>
          )}
          <button type="button" className="mk-box" data-mk-filters aria-haspopup="dialog" onClick={() => setFiltersOpen(true)}>{t('search.filters')}</button>
          {chips.map(c => (
            <button key={c.key} type="button" className="mk-box on mk-chip" data-chip={c.key} aria-label={t('search.removeFilter', { name: c.label })}
              onClick={() => { c.clear(); restart() }}>{c.label}<span className="mk-x" aria-hidden="true">×</span></button>
          ))}
        </div>
        {deal === 'loan' && <Meter label={t('transfers.onLoanNow')} level={loansIn(game, user)} max={MAX_LOANS_IN} tone="gold" />}
      </section>
      {posOpen && (
        <Veil onClose={() => setPosOpen(false)} boxClassName="modal pos-sheet ln mk-modal" role="dialog" label={t('transfers.filterPosition')}>
          <div className="grab" />
          <h3>{t('transfers.filterPosition')}</h3>
          <div className="fs-list" role="radiogroup" aria-label={t('transfers.filterPosition')} data-pos-list>
            {posOpts.map(([v, name]) => (
              <RadioRow key={v} on={v === pos} name={name} data-v={v}
                onClick={() => { setPos(v as Pos | 'ALL'); setPosOpen(false); restart() }} />
            ))}
          </div>
        </Veil>
      )}
      {/* ---- ONE ROW, THEN A SHEET (1.8.0) ----
          Owner, 26 Sep 2026, circling the four rows of dropdowns and chips:
          "tidy this section up. Make it so its a filter and you select what
          you want to see". 2.0: the sheet is settings rows, the value on the
          right, each opening a short list; the count and Reset stay at the
          foot. */}
      {filtersOpen && (
        <Veil onClose={() => { setFiltersOpen(false); setFsOpen(null) }} boxClassName="modal filter-sheet ln mk-modal" role="dialog" label={t('search.filters')}>
          <div className="grab" />
          <h3>{t('search.filters')}</h3>
          <div className="fs-rows">{fsRows.map(fsRow)}</div>
          <div className="fs-attrs">
            {(persF !== 'ALL' || traitF !== 'ALL') && <div className="meta muted">{t('search.charHint')}</div>}
            <div className="fs-sub">{t('search.attrsLabel')}</div>
            <div className="meta muted">{t('search.attrsHint')}</div>
            <div className="fs-rows">{fsRow(attrMinRow)}</div>
            {ATTR_GROUPS.map(([title, keys]) => (
              <fieldset key={title} className="fs-attr-group">
                <legend>{t(title)}</legend>
                <div className="fs-ticks">
                  {keys.map(k => (
                    <label key={k} className={`fs-toggle fs-tick${attrKeys.includes(k) ? ' on' : ''}`}>
                      <input type="checkbox" checked={attrKeys.includes(k)} onChange={() => {
                        setAttrKeys(attrKeys.includes(k) ? attrKeys.filter(x => x !== k) : [...attrKeys, k]); restart()
                      }} />
                      <span>{attrName(k)}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            ))}
          </div>
          <div className="fs-toggles">
            {([
              [listedOnly, () => setListedOnly(!listedOnly), 'search.onlyListed'],
              [keenOnly, () => setKeenOnly(!keenOnly), 'search.onlyInterested'],
              ...(deal === 'transfer' ? [[affordOnly, () => setAffordOnly(!affordOnly), 'search.onlyAffordable'] as [boolean, () => void, string]] : []),
              [expiringOnly, () => setExpiringOnly(!expiringOnly), 'search.onlyExpiring'],
              [withInjured, () => setWithInjured(!withInjured), 'search.includeInjured'],
            ] as [boolean, () => void, string][]).map(([on, flip, k]) => (
              <label key={k} className="fs-toggle">
                <span>{t(k)}</span>
                <input type="checkbox" checked={on} onChange={() => { flip(); restart() }} />
              </label>
            ))}
          </div>
          <div className="btn-row mk-btns fs-foot">
            <button className="btn ghost mk-quiet" data-fs-reset onClick={resetAll}>{t('search.reset')}</button>
            <button className="btn gold mk-go" data-fs-show onClick={() => { setFiltersOpen(false); setFsOpen(null) }}>{showN}</button>
          </div>
        </Veil>
      )}

      {/* "120 found (best 120)" said the cap twice and paid for it in width.
          The count is the list's heading, and "tap to bid" is behind the "?"
          with the rest of how the market works; the columns choice sits at
          the heading's right. */}
      <Section className="mk-market ln-group" title={<span data-mk-found>{found}</span>}
        help={deal === 'loan' ? 'transfers.loans' : 'transfers.market'}
        right={
          <select className="inline-input mk-cols" aria-label={t('search.view')} value={view} onChange={e => setView(e.target.value as SearchView)}>
            {SEARCH_VIEWS.map(v => <option key={v} value={v}>{t(`search.view_${v}`)}</option>)}
          </select>
        }>
      {rows.length === 0 ? (
        <div className="mk-empty">
          {t('transfers.noMatches', { listedHint: listedOnly ? t('transfers.listedHint') : '' })}
        </div>
      ) : (
        <div className="tblwrap x9-market">
          <DataTable<Player> className="codefirst" rows={rows} rowKey={p => p.id}
            rowProps={p => rowNavTr(() => openRow(p.id))}
            focusKey="tr" sort={msortState} cols={view === 'general' ? GENERAL_COLS : view === 'contract' ? CONTRACT_COLS : attrCols(view)} />
        </div>
      )}
      {results.length > rows.length && (
        <button type="button" className="btn ghost mk-quiet mk-more" data-mk-more onClick={() => setShown(rows.length + STEP)}>{t('transfers.showMore')}</button>
      )}
      </Section>
      </Sheet>
      )}
      <AdPlaceMark place="transfers-foot" />
      <div className="spacer" />
    </>
  )
}
