import { AdSlot } from '../AdSlot'
import { hasSupporter } from '../../game/monetise'
import { useDeferredValue, useMemo, useState, type ReactNode } from 'react'
import { useVisitState } from '../visitState'
import { useStore } from '../../store'
import { ATTR_KEYS, clubCode, fmtMoney, fmtWage, POS_ORDER, contractYear, type Attrs, type Player, type Pos } from '../../game/model'
import { fineAttr } from '../../game/attributes'
import { counterIncomingOffer, freeAgentDemand, freeAgentTerm, respondToOffer, windowOpen } from '../../game/ai'
import { R2 } from '../../game/release2'
import { askingPrice } from '../../game/transferRules'
import { openDate, windowDays } from '../../game/window'
import { today } from '../../game/days'
import { ShortlistRows } from './Scouting'
import { LOAN_LENGTHS, LOAN_SHARES, loanHasOption, loanIn, loanMarket, loanTargets, type LoanLength } from '../../game/loans'
import { noteUse } from '../../game/usage'
import { seenPotential, POT_MAX_AGE } from '../../game/scoutknow'
import { attrRange, knowledge, persKnown, reportStage, searchKey as scoutKey, seenValue, shownCa } from '../../game/scout'
import { Mark, Nat, PosBadge, SectionTitle, Stars, TwoStep } from '../components'
import { attrName, persName, posName, traitName, t, compLabel } from '../../game/i18n'
import { userWageBudget } from '../../game/grants'
import { wageRoom } from '../../game/cap'
import { transferInterest } from '../../game/interest'
import { rowNav, rowNavTr } from '../rowNav'
import { DataTable, type Col, type SortState } from '../DataTable'
import { Veil } from '../Veil'
import { accLine } from '../accent'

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

/**
 * THE LIST IS KEPT BETWEEN VISITS (2.0.0, snappy pass). useMemo lives and dies
 * with the screen, so every visit filtered and sorted every player in the world
 * again before the first row could draw, even with nothing changed since the
 * last one: 126 ms at a 4x CPU throttle before the r2 screens moved into the
 * background preload, 314 ms after. The last answer is kept here with what it
 * was worked out from (the career, its week, day and story count, the store's
 * tick, which every change in place bumps, and every filter), and handed back
 * when all of them are the same. Anything different works it out as before.
 */
type Kept<T> = { deps: unknown[] | null; value: T | null }
const KEPT = {
  results: { deps: null, value: null } as Kept<Player[]>,
  loans: { deps: null, value: null } as Kept<Set<number>>,
  loanIds: { deps: null, value: null } as Kept<Set<number>>,
}
function keptAcross<T>(k: Kept<T>, deps: unknown[], make: () => T): T {
  if (k.deps && k.value !== null && k.deps.length === deps.length && k.deps.every((d, i) => Object.is(d, deps[i]))) return k.value
  const value = make()
  k.deps = deps
  k.value = value
  return value
}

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
  const [maxAsk, setMaxAsk] = useVisitState('maxAsk', 0)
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
  const [msort, setMsort] = useVisitState<'ca' | 'pot' | 'value' | 'age' | 'name' | 'form'>('msort', 'ca')
  /** 0 is any; above it, the middle of the scouts' band must reach it */
  const [minPot, setMinPot] = useVisitState('minPot', 0)
  const [mdesc, setMdesc] = useVisitState('mdesc', false)
  // KEYED TO THE ROW, not to the page. Same class of bug as the coach market:
  // a banner above the tab bar answers a Sign on loan tapped eleven rows down,
  // where the manager never sees it.
  const [msg, setMsg] = useState<{ key: string; text: string } | null>(null)
  // Market, Scouting and Deals. Shortlist became Scouting and Loans moved into
  // the market's filters (owner, 27 Sep 2026)
  const [xtabRaw, setXtab] = useVisitState<string>('xtab', 'market')
  // TWO TABS (2.0.0): Market and Shortlist. A visit remembered on a tab that
  // is gone opens on the market.
  const xtab: 'market' | 'shortlist' = xtabRaw === 'shortlist' ? 'shortlist' : 'market'
  const [page, setPage] = useVisitState('page', 0)
  const PER_PAGE = 10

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
  const listedLoans = useMemo(() => keptAcross(KEPT.loans, [game, game.week, game.day, game.nextId, tick],
    () => new Set(loanTargets(game).map(p => p.id))), [game, game.week, tick])
  const loanIds = useMemo(() => deal === 'loan'
    ? keptAcross(KEPT.loanIds, [game, game.week, game.day, game.nextId, tick, search], () => new Set(loanMarket(game, search).map(p => p.id)))
    : null, [game, game.week, tick, deal, search])
  const offers = game.offers.filter(o => o.status === 'pending' && o.forUser)

  const msortState: SortState = {
    key: msort, desc: mdesc,
    onSort: k => { if (msort === k) setMdesc(!mdesc); else { setMsort(k as typeof msort); setMdesc(false) } },
  }
  const faPriced = (p: Player) => !p.clubId && R2.fixFreeAgent
  const faAsk = (p: Player) => freeAgentDemand(p, freeAgentTerm(p))
  const posCol: Col<Player> = { id: 'pos', head: t('squad.colPos'), cell: p => <PosBadge pos={p.pos} /> }
  const nameCol = (extra?: (p: Player) => ReactNode): Col<Player> => ({
    id: 'name', head: t('squad.colName'), className: 'name', sort: 'name', ascFirst: true,
    td: p => ({ title: p.name }),
    cell: p => <>{initialName(p.name)}{extra?.(p)}</>,
  })
  const injuredMark = (p: Player) => p.injury && <> <Mark name="medical" color="var(--danger)" title={t('selection.injured')} /></>
  // NO STATUS COLUMN (2.0.0, Craig, 21 Dec 2026: "Status doesnt need to be in
  // there, it should just be on their profile"): listed, expiring and free
  // are on his page, and the listed tag still sits by his name
  const CONTRACT_COLS: Col<Player>[] = [
    posCol, nameCol(injuredMark),
    { id: 'until', head: t('search.colUntil'), align: 'right', cell: p => (p.clubId ? contractYear(p.contractEnds) : '-') },
    { id: 'wage', head: t('search.colWage'), align: 'right', cell: p => fmtWage(p.wage) },
  ]
  const attrCols = (v: keyof typeof VIEW_ATTRS): Col<Player>[] => [
    posCol, nameCol(injuredMark),
    ...VIEW_ATTRS[v].map((k): Col<Player> => ({
      id: k, head: <span title={attrName(k)}>{t(`attrShort.${k}`)}</span>, align: 'right',
      td: () => ({ className: 'attr-cell' }),
      cell: p => { const [lo, hi] = attrRange(game, p, k); return lo === hi ? lo : `${lo}-${hi}` },
    })),
  ]
  // FLAG AND CLUB BESIDE THE AGE (Craig, 23 Dec: "club and country are next to
  // age not under name"): one narrow column of their own, the name on its line
  const GENERAL_COLS: Col<Player>[] = [
    posCol,
    {
      id: 'name', head: t('squad.colName'), className: 'name', sort: 'name', ascFirst: true,
      td: p => ({ title: p.name }),
      cell: p => <>
        <span className="xf-name">{initialName(p.name)}
          {deal === 'transfer' && p.transferListed && <> <Mark name="tag" color="var(--gold)" title={t('player.transferListed')} /></>}
          {deal === 'loan' && !listedLoans.has(p.id) ? <span className="muted"> {t('transfers.loanAskTag')}</span> : ''}
        </span>
      </>,
    },
    { id: 'club', head: t('player.colClub'), cell: p => <span className="xf-club"><Nat code={p.nat} /> {p.clubId ? clubCode(game.clubs[p.clubId]?.short ?? '') : '-'}</span> },
    { id: 'age', head: t('squad.colAge'), align: 'right', sort: 'age', ascFirst: true, cell: p => p.age },
    { id: 'ca', head: t('transfers.colAbility'), align: 'right', sort: 'ca', cell: p => { const ca = shownCa(game, p); return <><Stars ca={ca} />{ca != null && knowledge(game, p) < 95 && !hasSupporter() && <span className="muted">?</span>}</> } },
    // POTENTIAL, AS THE SCOUTS READ IT (2.0.3): 23 and under only, a band and
    // never the number behind it; "?" is a young man nobody has read, "-" one
    // too old for the question
    { id: 'pot', head: t('transfers.colPot'), align: 'right', sort: 'pot', td: () => ({ className: 'attr-cell' }), cell: p => {
      if (p.age > POT_MAX_AGE) return <span className="muted">-</span>
      const r = seenPotential(game, p)
      return r ? (r[0] === r[1] ? r[0] : `${r[0]}-${r[1]}`) : <span className="muted">?</span>
    } },
    // NO WAGE ASK ON THE LIST (2.0.0, Craig, 21 Dec 2026). A free agent has no
    // fee, so his value cell is a dash; what he asks is a filter.
    ...(league === 'FA' && R2.fixFreeAgent ? [] : [{
      id: 'value', head: t('squad.colValue'), align: 'right', sort: 'value',
      cell: (p: Player) => (faPriced(p) ? <span className="muted">-</span> : fmtMoney(seenValue(game, p))),
    } as Col<Player>]),
  ]

  const results = useMemo(() => keptAcross(KEPT.results, [game, game.players, game.clubs, pos, search, maxVal, maxAsk, maxAge, league, listedOnly, keenOnly,
    withInjured, expiringOnly, affordOnly, attrKeys.join(','), attrMin, persF, traitF, minPot, msort, mdesc, game.week, game.day, game.nextId, tick, deal, loanIds], () => {
    const q = search.trim().toLowerCase()
    let list = Object.values(game.players).filter(p => p.clubId !== game.userClubId)
    // the engine's market (loans.loanMarket), not a second opinion of it
    if (loanIds) list = list.filter(p => loanIds.has(p.id))
    if (pos !== 'ALL') list = list.filter(p => p.pos === pos || p.alt.includes(pos))
    if (q) list = list.filter(p => p.name.toLowerCase().includes(q) || (p.clubId ? game.clubs[p.clubId]?.short.toLowerCase().includes(q) : false))
    // value and ability are read through the scouts (1.8.2): a filter or sort
    // on the true figures ranked hidden ceilings for free
    const askFilter = league === 'FA' && R2.fixFreeAgent
    if (!askFilter && maxVal > 0) list = list.filter(p => seenValue(game, p) <= maxVal)
    if (askFilter && maxAsk > 0) list = list.filter(p => faAsk(p) <= maxAsk)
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
    const potMemo = new Map<number, number | null>()
    const potMid = (p: Player) => {
      let v = potMemo.get(p.id)
      if (v === undefined) { const r = seenPotential(game, p); v = r ? (r[0] + r[1]) / 2 : null; potMemo.set(p.id, v) }
      return v
    }
    if (minPot > 0) list = list.filter(p => (potMid(p) ?? -1) >= minPot)
    const dir = mdesc ? -1 : 1
    // A FREE AGENT THE SCOUTS HAVE NOT SEEN IS NO BARGAIN ON PAGE 1 (Craig, 17 Dec:
    // "it should be hard to find good free players"). His wage ask is drawn from
    // his true ability, so on Value and Ability he sits after every row the
    // scouts can read, by name, whichever way the column is turned.
    // each man's sort keys worked out once, not on every comparison: the
    // same pure reads, so the same order (2.0.0, repeat visits)
    const hidMemo = new Map<number, boolean>()
    const hiddenFa = (p: Player) => {
      let h = hidMemo.get(p.id)
      if (h === undefined) { h = !p.clubId && shownCa(game, p) == null; hidMemo.set(p.id, h) }
      return h
    }
    const keyMemo = new Map<number, number>()
    const searchKey = (st: typeof game, p: Player, k: 'ca' | 'value') => {
      let v = keyMemo.get(p.id)
      if (v === undefined) { v = scoutKey(st, p, k); keyMemo.set(p.id, v) }
      return v
    }
    list.sort((a, b) => {
      if (msort === 'value' || msort === 'ca') {
        const ha = hiddenFa(a), hb = hiddenFa(b)
        if (ha && hb) return a.name.localeCompare(b.name)
        if (ha || hb) return ha ? 1 : -1
      }
      switch (msort) {
        // no reading sorts after every reading, either way up, and by name:
        // unscouted young men first of those, then men too old for it
        case 'pot': {
          const x = potMid(a), y = potMid(b)
          if (x != null && y != null) return (y - x) * dir || a.name.localeCompare(b.name)
          if (x != null || y != null) return x != null ? -1 : 1
          return Number(a.age > POT_MAX_AGE) - Number(b.age > POT_MAX_AGE) || a.name.localeCompare(b.name)
        }
        // free agents (all £0) among themselves by the wage they ask; below
        // anyone who costs a fee, as £0 always sorted
        case 'value': return (faPriced(a) && faPriced(b) ? faAsk(b) - faAsk(a) : searchKey(game, b, 'value') - searchKey(game, a, 'value')) * dir
        case 'age': return (a.age - b.age) * dir
        case 'name': return a.name.localeCompare(b.name) * dir
        case 'form': return (b.form - a.form) * dir
        default: {
          // UNSCOUTED ROWS BY NAME (overnight play test, Major 1): every "?" keyed -1,
          // so the stable sort kept creation order and the world's first-made
          // prospects, the hidden wonderkids, led page 1. Unknowns stay below the
          // scouted and sort alphabetically among themselves, which says nothing.
          const ka = searchKey(game, a, 'ca'), kb = searchKey(game, b, 'ca')
          if (ka < 0 && kb < 0) return a.name.localeCompare(b.name)
          if (ka < 0 || kb < 0) return ka < 0 ? 1 : -1
          return (kb - ka) * dir
        }
      }
    })
    return list.slice(0, 120)
  }), [game, game.players, game.clubs, pos, search, maxVal, maxAsk, maxAge, league, listedOnly, keenOnly, withInjured, expiringOnly, affordOnly, attrKeys, attrMin, persF, traitF, minPot, msort, mdesc, game.week, tick, deal, loanIds])
  const activeFilters = [deal === 'loan', pos !== 'ALL', league !== 'ALL', league === 'FA' && R2.fixFreeAgent ? maxAsk > 0 : maxVal > 0, maxAge > 0, attrKeys.length > 0,
    persF !== 'ALL', traitF !== 'ALL', minPot > 0, listedOnly, keenOnly, expiringOnly, affordOnly && deal === 'transfer', !withInjured].filter(Boolean).length
  const pages = Math.max(1, Math.ceil(results.length / PER_PAGE))
  const pageSafe = Math.min(page, pages - 1)
  const pageRows = results.slice(pageSafe * PER_PAGE, (pageSafe + 1) * PER_PAGE)
  // a row opens the player, or in Loan the loan sheet
  const openRow = (id: number) => deal === 'loan'
    ? (setLoanDeal({ id, length: 'season', share: 0.5 }), setMsg(null))
    : go('player', id)

  const room = Number.isFinite(userWageBudget(game, user)) ? fmtWage(Math.max(0, wageRoom(game, user))) : t('finances.noLimit')
  const open = windowOpen(game.week)
  return (
    <div className="xfer-d2">
      <div className="stat-three">
        <div><b className="gold">{fmtMoney(user.budget)}</b><span>{t('transfers.budget')}</span></div>
        <div><b>{room}</b><span>{t('transfers.wageRoomWk')}</span></div>
        <div title={open ? undefined : t('transfers.windowClosed', openDate(game))}>
          <b className={open ? 'good' : ''}>{windowDays(game, today(game))}</b><span>{t(open ? 'transfers.daysLeft' : 'transfers.daysToOpen')}</span>
        </div>
      </div>

      <div className="tab-bar">
        <button className={xtab === 'market' ? 'active' : ''} onClick={() => setXtab('market')}>{t('transfers.tabMarket')}</button>
        <button className={xtab === 'shortlist' ? 'active' : ''} onClick={() => setXtab('shortlist')}>{t('transfers.shortlist')}</button>
      </div>

      {xtab === 'shortlist' && (game.shortlist.length
        ? <ShortlistRows onOpen={id => go('player', id)} />
        : <div className="muted" style={{ padding: 14 }}>{t('transfers.shortlistEmpty')}</div>)}

      {/* agreed deals waiting on the window, shown only when there are some */}
      {xtab === 'market' && (() => {
        const waiting = (game.pendingDeals ?? [])
          .filter(d => d.myClubId === game.userClubId && game.players[d.playerId])
          .map(d => ({ d, p: game.players[d.playerId] }))
        const incoming = (game.preContracts ?? [])
          .filter(pc => pc.toClubId === game.userClubId)
          .map(pc => game.players[pc.playerId])
          .filter(Boolean)
        return (
          <>
            {/* AGREED AND WAITING ON THE WINDOW (1.9.19): a sale agreed while it
                is shut leaves the man in the squad until it opens, and this
                was the screen a manager looked on to find out why */}
            {waiting.length > 0 && (
              <div data-agreed-waiting>
                <SectionTitle sub={t('transfers.agreedWaitingSub')}>{t('transfers.agreedWaiting')}</SectionTitle>
                {waiting.map(({ d, p }) => (
                  <div key={d.id} className="row-item" {...rowNav(() => go('player', p.id))}
                    style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 14px', borderBottom: '1px solid var(--border)', cursor: 'pointer' }}>
                    <PosBadge pos={p.pos} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 700 }}>{p.name}</div>
                      <div className="muted" style={{ fontSize: '0.75rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {t(d.kind === 'sell' ? 'transfers.agreedSellLine' : 'transfers.agreedBuyLine', { club: game.clubs[d.clubId]?.short ?? '?', fee: fmtMoney(d.fee) })}
                      </div>
                    </div>
                    <span className="chip" style={{ borderColor: 'var(--gold)', fontWeight: 700, whiteSpace: 'nowrap', flexShrink: 0 }}>{t('transfers.agreed')}</span>
                  </div>
                ))}
              </div>
            )}
            {incoming.length > 0 && (
              <>
                <SectionTitle sub={t('transfers.arrivingSummerSub')}>{t('transfers.arrivingSummer')}</SectionTitle>
                {incoming.map(p => (
                  <div key={p.id} className="row-item" {...rowNav(() => go('player', p.id))}
                    style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 14px', borderBottom: '1px solid var(--border)', cursor: 'pointer' }}>
                    <PosBadge pos={p.pos} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 700 }}>{p.name}</div>
                      <div className="muted" style={{ fontSize: '0.75rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {t('transfers.incomingLine', { age: p.age, from_k: p.clubId ? 'transfers.fromClub' : 'transfers.fromFree', club: p.clubId ? game.clubs[p.clubId]?.short ?? '?' : '' })}
                      </div>
                    </div>
                    <span className="chip" style={{ borderColor: 'var(--gold)', fontWeight: 700, whiteSpace: 'nowrap', flexShrink: 0 }}>{t('transfers.agreed')}</span>
                  </div>
                ))}
              </>
            )}
          </>
        )
      })()}

      {xtab === 'market' && offers.length > 0 && (
        <>
          <SectionTitle>{t('transfers.offersForYourPlayers')}</SectionTitle>
          {offers.map(o => {
            const p = game.players[o.playerId]
            const bidder = game.clubs[o.fromClubId]
            if (!p || !bidder) return null
            return (
              <div className="card" key={o.id}>
                <h3>{t('transfers.bidLine', { club: bidder.name, fee: fmtMoney(o.fee), player: p.name })}</h3>
                <div className="meta">
                  {t('transfers.bidMeta', { value: fmtMoney(p.value), age: p.age, morale: p.morale.toFixed(0) })}
                  {[7, 26, 27].includes(game.week) && <b style={{ color: 'var(--danger)' }}>{t('transfers.diesAtDeadline')}</b>}
                </div>
                <div className="btn-row" style={{ margin: '10px 0 0' }}>
                  <TwoStep className="btn gold" label={t('transfers.accept')} confirm={t('common.confirmSell')}
                    onConfirm={() => { setMsg({ key: `offer:${o.id}`, text: respondToOffer(game, o.id, true) }); touch() }} />
                  {/* ghost, not plain: the plain button is surface-3 on a surface-1 card,
                      which on the light skins is the same colour twice, and the owner
                      could not tell Demand More was a button at all (v1.2.6) */}
                  <button className="btn ghost" onClick={() => { setMsg({ key: `offer:${o.id}`, text: counterIncomingOffer(game, o.id) }); touch() }}>{t('transfers.demandMore')}</button>
                  <button className="btn danger" onClick={() => { setMsg({ key: `offer:${o.id}`, text: respondToOffer(game, o.id, false) }); touch() }}>{t('transfers.reject')}</button>
                </div>
                {msg?.key === `offer:${o.id}` && (
                  <div className="meta" style={{ fontSize: '0.75rem', fontWeight: 600, marginTop: 6 }}>{msg.text}</div>
                )}
              </div>
            )
          })}
        </>
      )}

      {loanDeal && (() => {
        const lp = game.players[loanDeal.id]
        const parent = lp?.clubId ? game.clubs[lp.clubId] : null
        const reply = msg?.key === `loan:${loanDeal.id}` ? msg.text : null
        const gone = !lp || lp.clubId === game.userClubId
        return (
          <Veil onClose={() => setLoanDeal(null)} boxClassName="modal loan-sheet">
            <div className="grab" />
            <SectionTitle sub={parent ? t('transfers.loanSheetSub', { club: parent.name }) : ''}>{lp?.name ?? ''}</SectionTitle>
            {/* HIS PAGE, FROM THE LOAN SHEET (player report, 1.9.7: "les
                joueurs étant sur la liste des prêts ne peuvent pas être
                observés, pas de dossier, et surtout il n'est pas possible
                d'accéder à leur fiche"). In Loan a row opens this sheet, so
                there was no road to his page, where the shortlist and the
                agency's file live. Back returns to the loan list as it was
                (visitState.ts). */}
            {lp && (
              <button className="btn ghost block" style={{ margin: '4px 14px 0', width: 'calc(100% - 28px)' }}
                onClick={() => { setLoanDeal(null); go('player', lp.id) }}>
                {t('tacticsScreen.openProfile', { name: lp.name.split(' ').slice(-1)[0] })}
              </button>
            )}
            {!gone && (
              <div className="loan-deal">
                <label className="meta">{t('transfers.loanLength')}
                  <select className="inline-input" value={loanDeal.length}
                    onChange={e => setLoanDeal({ ...loanDeal, length: e.target.value as LoanLength })}>
                    {LOAN_LENGTHS.map(l => <option key={l} value={l}>{t(`transfers.loanLen${l[0].toUpperCase()}${l.slice(1)}`)}</option>)}
                  </select>
                </label>
                <label className="meta">{t('transfers.loanShare')}
                  <select className="inline-input" value={loanDeal.share}
                    onChange={e => setLoanDeal({ ...loanDeal, share: Number(e.target.value) })}>
                    {LOAN_SHARES.map(sh => <option key={sh} value={sh}>{t('transfers.loanSharePct', { n: Math.round(sh * 100) })}</option>)}
                  </select>
                </label>
                {lp && <div className="meta muted">{t('transfers.loanCostLine', { wage: fmtWage(Math.round(lp.wage * loanDeal.share)) })}</div>}
                {/* said before you sign (1.9.13, loans.ts loanHasOption) */}
                {lp && <div className="meta loan-opt">{t(loanHasOption(game, lp) ? 'transfers.loanOptYes' : 'transfers.loanOptNo')}</div>}
              </div>
            )}
            {reply && <div className="meta sheet-log" style={{ ...accLine('var(--gold)'), paddingLeft: 8, margin: '8px 14px 0', whiteSpace: 'normal' }}>{reply}</div>}
            <div className="btn-row" style={{ margin: '12px 14px 4px' }}>
              <button className="btn ghost" onClick={() => setLoanDeal(null)}>{t(gone ? 'transfers.loanDone' : 'transfers.loanClose')}</button>
              {!gone && (
                <button className="btn gold" style={{ flex: 1.6 }}
                  onClick={() => {
                    const text = loanIn(game, loanDeal.id, loanDeal.length, loanDeal.share)
                    setMsg({ key: `loan:${loanDeal.id}`, text })
                    // 'Loan made' in the feedback report: a loan that happened, not every
                    // offer tapped and refused (1.9.13, report #2 read 24 attempts as 24 loans)
                    if (game.players[loanDeal.id]?.loanFrom) noteUse('loan')
                    touch()
                  }}>
                  {t('transfers.loanOffer')}
                </button>
              )}
            </div>
          </Veil>
        )
      })()}

      {xtab === 'market' && <>
      <div className="filter-line">
        <input className="inline-input" placeholder={t('transfers.nameOrClub')} aria-label={t('transfers.nameOrClub')} value={query}
          onChange={e => { setQuery(e.target.value); setPage(0) }}
          style={{ flex: '1 1 0' }} />
        <button className={`inline-input filter-btn${activeFilters ? ' on' : ''}`} onClick={() => setFiltersOpen(true)}>
          {activeFilters ? t('search.filtersOn', { n: activeFilters }) : t('search.filters')}
        </button>
      </div>
      <div className="deal-two">
        {(['transfer', 'loan'] as const).map(k => (
          <button key={k} data-deal={k} aria-pressed={deal === k} className={deal === k ? 'on' : ''}
            onClick={() => { setDeal(k); setPage(0) }}>{t(k === 'transfer' ? 'transfers.buy' : 'transfers.loan')}</button>
        ))}
      </div>
      {filtersOpen && (
        <Veil onClose={() => setFiltersOpen(false)} boxClassName="modal filter-sheet">
          <div className="grab" />
          <h3>{t('search.filters')}</h3>
          <div className="fs-grid">
            <label htmlFor="fs-view">{t('search.view')}</label>
            <select id="fs-view" className="inline-input" value={view} onChange={e => setView(e.target.value as SearchView)}>
              {SEARCH_VIEWS.map(v => <option key={v} value={v}>{t(`search.view_${v}`)}</option>)}
            </select>
            <label htmlFor="fs-deal">{t('search.deal')}</label>
            <select id="fs-deal" className="inline-input" value={deal} onChange={e => { setDeal(e.target.value as 'transfer' | 'loan'); setPage(0) }}>
              <option value="transfer">{t('search.dealTransfer')}</option>
              <option value="loan">{t('search.dealLoan')}</option>
            </select>
            <label htmlFor="fs-pos">{t('transfers.filterPosition')}</label>
            <select id="fs-pos" className="inline-input" value={pos} onChange={e => { setPos(e.target.value as Pos | 'ALL'); setPage(0) }}>
              <option value="ALL">{t('search.any')}</option>
              {POS_ORDER.map(p => <option key={p} value={p}>{posName(p)}</option>)}
            </select>
            <label htmlFor="fs-league">{t('transfers.filterLeague')}</label>
            <select id="fs-league" className="inline-input" value={league} onChange={e => { setLeague(e.target.value); setPage(0) }}>
              <option value="ALL">{t('search.any')}</option>
              {/* a free agent's league is nowhere, which makes this the natural
                  place to find him (user: "you should be able to search for free
                  agents on the transfer centre") */}
              <option value="FA">{t('transfers.freeAgents')}</option>
              {Object.values(game.comps).filter(c => c.type === 'league').map(c => (
                <option key={c.id} value={c.id}>{compLabel(c.short)}</option>
              ))}
            </select>
            {league === 'FA' && R2.fixFreeAgent ? <>
            <label htmlFor="fs-value" title={t('transfers.faAskTitle')}>{t('transfers.colWageAsk')}</label>
            <select id="fs-value" className="inline-input" value={maxAsk} onChange={e => { setMaxAsk(Number(e.target.value)); setPage(0) }}>
              <option value={0}>{t('search.any')}</option>
              {[3000, 4000, 5000, 6000].map(n => <option key={n} value={n}>{t('transfers.toValue', { amount: t('transfers.faAskCell', { wage: fmtWage(n) }) })}</option>)}
            </select>
            </> : <>
            <label htmlFor="fs-value">{t('transfers.filterValue')}</label>
            <select id="fs-value" className="inline-input" value={maxVal} onChange={e => { setMaxVal(Number(e.target.value)); setPage(0) }}>
              <option value={0}>{t('search.any')}</option>
              <option value={250000}>{t('transfers.toValue', { amount: fmtMoney(250000).replace(/[.,]0(?=\D)/, '') })}</option>
              <option value={1000000}>{t('transfers.toValue', { amount: fmtMoney(1000000).replace(/[.,]0(?=\D)/, '') })}</option>
              <option value={3000000}>{t('transfers.toValue', { amount: fmtMoney(3000000).replace(/[.,]0(?=\D)/, '') })}</option>
              <option value={8000000}>{t('transfers.toValue', { amount: fmtMoney(8000000).replace(/[.,]0(?=\D)/, '') })}</option>
            </select>
            </>}
            <label htmlFor="fs-age">{t('transfers.filterAge')}</label>
            <select id="fs-age" className="inline-input" value={maxAge} onChange={e => { setMaxAge(Number(e.target.value)); setPage(0) }}>
              <option value={0}>{t('search.any')}</option>
              {[21, 24, 28, 32].map(n => <option key={n} value={n}>{t('transfers.ageOrUnder', { n })}</option>)}
            </select>
            <label htmlFor="fs-pot">{t('search.potLabel')}</label>
            <select id="fs-pot" className="inline-input" value={minPot} onChange={e => { setMinPot(Number(e.target.value)); setPage(0) }}>
              <option value={0}>{t('search.any')}</option>
              {[60, 70, 75, 80, 85, 90].map(n => <option key={n} value={n}>{t('search.atLeast', { n })}</option>)}
            </select>
            <label htmlFor="fs-pers">{t('search.persLabel')}</label>
            <select id="fs-pers" className="inline-input" value={persF} onChange={e => { setPersF(e.target.value); if (e.target.value !== 'ALL') noteUse('charFilter', true); setPage(0) }}>
              <option value="ALL">{t('search.any')}</option>
              {PERSONALITIES.map(x => <option key={x} value={x}>{persName(x)}</option>)}
            </select>
            <label htmlFor="fs-trait">{t('search.traitLabel')}</label>
            <select id="fs-trait" className="inline-input" value={traitF} onChange={e => { setTraitF(e.target.value); if (e.target.value !== 'ALL') noteUse('charFilter', true); setPage(0) }}>
              <option value="ALL">{t('search.any')}</option>
              {TRAIT_NAMES.map(x => <option key={x} value={x}>{traitName(x)}</option>)}
            </select>
            {/* the attributes are what the scouts can see (scout.attrRange) */}
            <label htmlFor="fs-attr-min">{t('search.attrsLabel')}</label>
            <select id="fs-attr-min" className="inline-input" aria-label={t('search.attrMin')} value={attrMin} onChange={e => { setAttrMin(Number(e.target.value)); setPage(0) }}>
              {[40, 50, 60, 70, 80, 90].map(n => <option key={n} value={n}>{t('search.atLeast', { n })}</option>)}
            </select>
          </div>
          <div className="fs-attrs">
            {(minPot > 0 || msort === 'pot') && <div className="meta muted">{t('search.potHint')}</div>}
            {(persF !== 'ALL' || traitF !== 'ALL') && <div className="meta muted">{t('search.charHint')}</div>}
            <div className="meta muted">{t('search.attrsHint')}</div>
            {ATTR_GROUPS.map(([title, keys]) => (
              <fieldset key={title} className="fs-attr-group">
                <legend>{t(title)}</legend>
                {keys.map(k => (
                  <label key={k} className="fs-toggle">
                    <input type="checkbox" checked={attrKeys.includes(k)} onChange={() => {
                      setAttrKeys(attrKeys.includes(k) ? attrKeys.filter(x => x !== k) : [...attrKeys, k]); setPage(0)
                    }} />
                    <span>{attrName(k)}</span>
                  </label>
                ))}
              </fieldset>
            ))}
          </div>
          <div className="fs-toggles">
            {([
              // the same switch as League: Free agents, said where he looks for it (1.9.16)
              [league === 'FA', () => setLeague(league === 'FA' ? 'ALL' : 'FA'), 'search.onlyFree'],
              [listedOnly, () => setListedOnly(!listedOnly), 'search.onlyListed'],
              [keenOnly, () => setKeenOnly(!keenOnly), 'search.onlyInterested'],
              ...(deal === 'transfer' ? [[affordOnly, () => setAffordOnly(!affordOnly), 'search.onlyAffordable'] as [boolean, () => void, string]] : []),
              [expiringOnly, () => setExpiringOnly(!expiringOnly), 'search.onlyExpiring'],
              [withInjured, () => setWithInjured(!withInjured), 'search.includeInjured'],
            ] as [boolean, () => void, string][]).map(([on, flip, k]) => (
              <label key={k} className="fs-toggle">
                <input type="checkbox" checked={on} onChange={() => { flip(); setPage(0) }} />
                <span>{t(k)}</span>
              </label>
            ))}
          </div>
          <div className="btn-row" style={{ marginTop: 10 }}>
            <button className="btn ghost" onClick={() => {
              setDeal('transfer'); setPos('ALL'); setLeague('ALL'); setMaxVal(0); setMaxAsk(0); setMaxAge(0); setAttrKeys([]); setPersF('ALL'); setTraitF('ALL'); setMinPot(0)
              setListedOnly(false); setKeenOnly(false); setAffordOnly(false); setExpiringOnly(false); setWithInjured(true); setPage(0)
            }}>{t('search.reset')}</button>
            <button className="btn gold" style={{ flex: 2 }} onClick={() => setFiltersOpen(false)}>
              {t('search.show', { n: results.length === 120 ? t('transfers.best120') : results.length })}
            </button>
          </div>
        </Veil>
      )}
      {/* codefirst: the leading column is a position code, so it forgoes the
          16px first-column gutter - eight columns already fill a 412px phone */}
      {pageRows.length === 0 ? (
        <div className="muted" style={{ padding: 12 }}>
          {t('transfers.noMatches', { listedHint: listedOnly ? t('transfers.listedHint') : '' })}
        </div>
      ) : (
        <div className="tblwrap">
          <DataTable<Player> className="codefirst" rows={pageRows} rowKey={p => p.id}
            rowProps={p => rowNavTr(() => openRow(p.id))}
            focusKey="tr" sort={msortState} cols={view === 'general' ? GENERAL_COLS : view === 'contract' ? CONTRACT_COLS : attrCols(view)} />
        </div>
      )}
      {pages > 1 && (
        <div className="pager">
          <button className="btn ghost" disabled={pageSafe === 0} onClick={() => setPage(pageSafe - 1)}>{t('transfers.prev')}</button>
          <span className="meta" style={{ fontFamily: 'var(--cond)', fontWeight: 700, letterSpacing: 1 }}>
            {t('transfers.page', { n: pageSafe + 1, total: pages })}
          </span>
          <button className="btn ghost" disabled={pageSafe >= pages - 1} onClick={() => setPage(pageSafe + 1)}>{t('transfers.next')}</button>
        </div>
      )}
      </>}
      <AdSlot place="transfers-foot" />
      <div className="spacer" />
    </div>
  )
}
