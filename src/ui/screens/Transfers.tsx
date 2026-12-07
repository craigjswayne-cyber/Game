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
import { CrestT, Mark, Nat, SectionTitle, Stars, TwoStep } from '../components'
import { attrName, persName, posName, traitName, t, compLabel } from '../../game/i18n'
import { userWageBudget } from '../../game/grants'
import { wageRoom } from '../../game/cap'
import { transferInterest } from '../../game/interest'
import { ScoutingBody } from './Scouting'
import { rowNavTr } from '../rowNav'
import { DataTable, type Col, type SortState } from '../DataTable'
import { Veil } from '../Veil'
import { accLine } from '../accent'
import { surname } from '../../game/surname'
import { feel } from '../audio'
import { Disc } from '../Disc'
import { Figure, FigureRow, Help, Meter, Section, Sheet, Tabs, Tag } from '../kit/index'
import { Door, FormStrip, Steps, Who, WindowLine, windowClock } from '../marketParts'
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
  const [msort, setMsort] = useVisitState<'ca' | 'value' | 'age' | 'name' | 'form'>('msort', 'ca')
  const [mdesc, setMdesc] = useVisitState('mdesc', false)
  // KEYED TO THE ROW, not to the page. Same class of bug as the coach market:
  // a banner above the tab bar answers a Sign on loan tapped eleven rows down,
  // where the manager never sees it.
  const [msg, setMsg] = useState<{ key: string; text: string } | null>(null)
  // Market, Scouting and Deals. Shortlist became Scouting and Loans moved into
  // the market's filters (owner, 27 Sep 2026)
  const [xtab, setXtab] = useVisitState<'market' | 'scouting' | 'deals'>('xtab', 'market')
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
  const listedLoans = useMemo(() => new Set(loanTargets(game).map(p => p.id)), [game, game.week, tick])
  const loanIds = useMemo(() => deal === 'loan' ? new Set(loanMarket(game, search).map(p => p.id)) : null,
    [game, game.week, tick, deal, search])
  const offers = game.offers.filter(o => o.status === 'pending' && o.forUser)

  const msortState: SortState = {
    key: msort, desc: mdesc,
    onSort: k => { if (msort === k) setMdesc(!mdesc); else { setMsort(k as typeof msort); setMdesc(false) } },
  }
  // THE POSITION ON A DISC IN HIS CLUB'S KIT (2.0 stage 9, the Transfers
  // mockup): the one place a club's colour belongs, and it says at a glance
  // whose man he is. A free agent wears the plain counter.
  //
  // 2.0 MENUS (7 Dec 2026). A row is the man: his disc, his name over his
  // flag and club, his last five marks as a strip, and ability and value as
  // figures in the display face. It is still a table underneath, so the
  // headings still sort it and a screen reader still reads it as one.
  const posCol: Col<Player> = {
    id: 'pos', head: t('squad.colPos'), td: () => ({ className: 'has-disc x9-pos' }),
    cell: p => <Disc colors={p.clubId ? game.clubs[p.clubId]?.colors : undefined} num={p.pos} size={34} label={posName(p.pos)} />,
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
    { id: 'age', head: t('squad.colAge'), align: 'right', sort: 'age', ascFirst: true, td: () => ({ className: 'mk-fig mk-age' }), cell: p => p.age },
    { id: 'form', head: t('transfers.colForm'), align: 'right', sort: 'form', narrowHide: true, cell: p => <FormStrip p={p} /> },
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
  const activeFilters = [deal === 'loan', pos !== 'ALL', league !== 'ALL', maxVal > 0, maxAge > 0, attrKeys.length > 0,
    persF !== 'ALL', traitF !== 'ALL', listedOnly, keenOnly, expiringOnly, affordOnly && deal === 'transfer', !withInjured].filter(Boolean).length
  const pages = Math.max(1, Math.ceil(results.length / PER_PAGE))
  const pageSafe = Math.min(page, pages - 1)
  const pageRows = results.slice(pageSafe * PER_PAGE, (pageSafe + 1) * PER_PAGE)
  // a row opens the player, or in Loan the loan sheet
  const openRow = (id: number) => deal === 'loan'
    ? (setLoanDeal({ id, length: 'season', share: 0.5 }), setMsg(null))
    : go('player', id)

  const freeCount = Object.values(game.players).filter(p => !p.clubId).length
  const clock = windowClock(game)
  const capped = Number.isFinite(userWageBudget(game, user))
  const found = t('transfers.foundN', { n: results.length === 120 ? t('transfers.best120') : results.length })
  /** a bid's state in three steps: it is in, you went back for more, your answer */
  const bidSteps = [t('transfers.stepBid'), t('transfers.stepAsked'), t('transfers.stepAnswer')]
  return (
    <>
      {/* THE LEAD (2.0 menus): the window on the season's line with the days
          left, and the money as gold figures. It was three chips of words. */}
      <Sheet className="mk-sheet mk-top" data-x9-top>
        <Section className="mk-lead">
          <div className="mk-lead-top">
            <span className={`mk-state ${clock.deadline ? 'deadline' : clock.open ? 'open' : 'shut'}`}
              title={!clock.open ? t('transfers.windowClosed', openDate(game)) : t(clock.deadline ? 'transfers.deadlineWindow' : 'transfers.windowOpen', shutDate(game))}>
              {t(clock.deadline ? 'transfers.winDeadline' : clock.open ? 'transfers.winOpen' : 'transfers.winShut')}
            </span>
            <Help id="transfers.window" />
          </div>
          <FigureRow>
            <Figure size="lg" still value={clock.days} tone={clock.deadline ? 'danger' : undefined} label={t(clock.open ? 'transfers.daysLeft' : 'transfers.daysToOpen')} />
            <Figure value={user.budget} format={fmtMoney} memo="mk-budget" tone="gold" label={t('transfers.budget')} />
            {capped
              ? <Figure value={Math.max(0, wageRoom(game, user))} format={fmtWage} unit={t('common.perWeek')} memo="mk-room" tone="gold" label={t('transfers.wageRoom')} help="finances.wageCap" />
              : <Figure value={t('finances.noLimit')} tone="gold" label={t('transfers.wageRoom')} help="finances.wageCap" />}
          </FigureRow>
          <WindowLine game={game} />
        </Section>
      </Sheet>

      <Tabs value={xtab} onChange={setXtab} tabs={[
        { id: 'market', label: t('transfers.tabMarket') },
        { id: 'scouting', label: t('transfers.tabScouting') },
        { id: 'deals', label: t('transfers.tabDeals') },
      ]} />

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
          <Sheet className="mk-sheet">
            {/* CONTRACT SITUATIONS: each man a door to his page, where the
                renewal is made; what he is on and what he asks as figures */}
            <Section title={t('transfers.contractSituations')} help="transfers.renewals"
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
            {/* AGREED AND WAITING ON THE WINDOW (1.9.19): a sale agreed while it
                is shut leaves the man in the squad until it opens, and this
                was the screen a manager looked on to find out why */}
            {waiting.length > 0 && (
              <Section title={t('transfers.agreedWaiting')} data-agreed-waiting right={<b className="k-n">{waiting.length}</b>}>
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
              <Section title={t('transfers.arrivingSummer')} right={<b className="k-n">{incoming.length}</b>}>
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
          </Sheet>
        )
      })()}

      {/* THE SCOUTING TAB IS THE SCOUTING PAGE (owner: "It should have a
          list and you click in for a scout report"). One body, Scouting.tsx,
          with the verdicts cut to a short preview here and the whole list on
          the Hub's own Scouting page. */}
      {xtab === 'scouting' && <ScoutingBody preview />}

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
                {t('tacticsScreen.openProfile', { name: surname(lp.name) })}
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
      <Sheet className="mk-sheet">
        {offers.length > 0 && (
          <Section title={t('transfers.offersForYourPlayers')} right={<b className="k-n">{offers.length}</b>}>
            {offers.map(o => {
              const p = game.players[o.playerId]
              const bidder = game.clubs[o.fromClubId]
              if (!p || !bidder) return null
              return (
                <div className="mk-bid" key={o.id} title={t('transfers.bidLine', { club: bidder.name, fee: fmtMoney(o.fee), player: p.name })}>
                  <span className="mk-line">
                    <CrestT g={game} teamId={bidder.id} size={34} mr={0} />
                    <span className="mk-go" aria-hidden>›</span>
                    <Who game={game} p={p} sub={bidder.name} />
                    {[7, 26, 27].includes(game.week) && <Tag tone="danger">{t('transfers.tagDeadline')}</Tag>}
                  </span>
                  <FigureRow>
                    <Figure size="sm" value={fmtMoney(o.fee)} tone="gold" label={t('transfers.stepBid')} />
                    <Figure size="sm" value={fmtMoney(p.value)} label={t('squad.colValue')} />
                    <Figure size="sm" still value={p.age} label={t('squad.colAge')} />
                    <Figure size="sm" value={p.morale.toFixed(0)} unit="/10" label={t('player.morale')} />
                  </FigureRow>
                  <Steps tone="gold" at={o.countered ? 2 : 1} labels={bidSteps} />
                  <div className="btn-row">
                    <TwoStep className="btn gold" label={t('transfers.accept')} confirm={t('common.confirmSell')}
                      onConfirm={() => { setMsg({ key: `offer:${o.id}`, text: respondToOffer(game, o.id, true) }); touch() }} />
                    {/* ghost, not plain: the plain button is surface-3 on a surface-1 card,
                        which on the light skins is the same colour twice, and the owner
                        could not tell Demand More was a button at all (v1.2.6) */}
                    <button className="btn ghost" onClick={() => { setMsg({ key: `offer:${o.id}`, text: counterIncomingOffer(game, o.id) }); touch() }}>{t('transfers.demandMore')}</button>
                    <button className="btn danger" onClick={() => { setMsg({ key: `offer:${o.id}`, text: respondToOffer(game, o.id, false) }); touch() }}>{t('transfers.reject')}</button>
                  </div>
                  {msg?.key === `offer:${o.id}` && <div className="mk-reply sheet-log">{msg.text}</div>}
                </div>
              )
            })}
          </Section>
        )}

      {/* "120 found (best 120)" said the cap twice and paid for it in width:
          the device matrix clipped "tap to bid" clean off at 360px. Once.
          2.0: the count is the heading's reading, and "tap to bid" is behind
          the "?" with the rest of how the market works. */}
      <Section className="mk-market" title={t(deal === 'loan' ? 'transfers.loanMarket' : 'transfers.scoutTheMarket')}
        help={deal === 'loan' ? 'transfers.loans' : 'transfers.market'}
        right={<span data-mk-found>{found}</span>}>
      {deal === 'loan' && <Meter label={t('transfers.onLoanNow')} level={loansIn(game, user)} max={MAX_LOANS_IN} tone="gold" />}
      {/* EVERYONE, OR THE MEN WITHOUT A CLUB (1.9.16). Owner: "there should be a
          filter option in transfer for free agents". It existed as an entry in
          the League menu inside the filter sheet, and he never found it. Its
          first home was a gold chip beside Budget and Wage room, and he called
          that "a weird random place": those are facts, and this is a choice.
          So it sits here, as the first choice of what to look at, above the
          search it narrows. */}
      {deal !== 'loan' && (
        <div className="fa-switch" role="radiogroup" aria-label={t('transfers.scoutTheMarket')}>
          <button type="button" role="radio" aria-checked={league !== 'FA'} className={league !== 'FA' ? 'on' : ''}
            onClick={() => { setLeague('ALL'); setPage(0) }}>{t('squad.everyone')}</button>
          <button type="button" role="radio" aria-checked={league === 'FA'} className={league === 'FA' ? 'on' : ''} data-fa-chip
            onClick={() => { setLeague('FA'); setPage(0) }}>{t('transfers.freeAgents')}&nbsp;<b>{freeCount}</b></button>
        </div>
      )}
      {/* ---- ONE ROW, THEN A SHEET (1.8.0) ----
          Owner, 26 Sep 2026, circling the four rows of dropdowns and chips:
          "tidy this section up. Make it so its a filter and you select what
          you want to see". The name search stays on the page because it is
          the one thing typed every time; every other filter lives in a sheet
          behind one button that says how many are on, and the columns are a
          single View menu. */}
      <div className="filter-line">
        <input className="inline-input" placeholder={t('transfers.nameOrClub')} aria-label={t('transfers.nameOrClub')} value={query}
          onChange={e => { setQuery(e.target.value); setPage(0) }}
          style={{ flex: '2 1 0' }} />
        <button className={`inline-input filter-btn${activeFilters ? ' on' : ''}`} onClick={() => setFiltersOpen(true)}>
          {activeFilters ? t('search.filtersOn', { n: activeFilters }) : t('search.filters')}
        </button>
        <select className="inline-input" aria-label={t('search.view')} value={view} onChange={e => setView(e.target.value as SearchView)}>
          {SEARCH_VIEWS.map(v => <option key={v} value={v}>{t(`search.view_${v}`)}</option>)}
        </select>
      </div>
      {filtersOpen && (
        <Veil onClose={() => setFiltersOpen(false)} boxClassName="modal filter-sheet">
          <div className="grab" />
          <h3>{t('search.filters')}</h3>
          <div className="fs-grid">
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
            <label htmlFor="fs-value">{t('transfers.filterValue')}</label>
            <select id="fs-value" className="inline-input" value={maxVal} onChange={e => { setMaxVal(Number(e.target.value)); setPage(0) }}>
              <option value={0}>{t('search.any')}</option>
              <option value={250000}>{t('transfers.toValue', { amount: fmtMoney(250000).replace(/[.,]0(?=\D)/, '') })}</option>
              <option value={1000000}>{t('transfers.toValue', { amount: fmtMoney(1000000).replace(/[.,]0(?=\D)/, '') })}</option>
              <option value={3000000}>{t('transfers.toValue', { amount: fmtMoney(3000000).replace(/[.,]0(?=\D)/, '') })}</option>
              <option value={8000000}>{t('transfers.toValue', { amount: fmtMoney(8000000).replace(/[.,]0(?=\D)/, '') })}</option>
            </select>
            <label htmlFor="fs-age">{t('transfers.filterAge')}</label>
            <select id="fs-age" className="inline-input" value={maxAge} onChange={e => { setMaxAge(Number(e.target.value)); setPage(0) }}>
              <option value={0}>{t('search.any')}</option>
              {[21, 24, 28, 32].map(n => <option key={n} value={n}>{t('transfers.ageOrUnder', { n })}</option>)}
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
              setDeal('transfer'); setPos('ALL'); setLeague('ALL'); setMaxVal(0); setMaxAge(0); setAttrKeys([]); setPersF('ALL'); setTraitF('ALL')
              setListedOnly(false); setKeenOnly(false); setAffordOnly(false); setExpiringOnly(false); setWithInjured(true); setPage(0)
            }}>{t('search.reset')}</button>
            <button className="btn gold" style={{ flex: 2 }} onClick={() => setFiltersOpen(false)}>
              {t('search.show', { n: results.length === 120 ? t('transfers.best120') : results.length })}
            </button>
          </div>
        </Veil>
      )}
      {pageRows.length === 0 ? (
        <div className="mk-empty">
          {t('transfers.noMatches', { listedHint: listedOnly ? t('transfers.listedHint') : '' })}
        </div>
      ) : (
        <div className="tblwrap x9-market">
          <DataTable<Player> className="codefirst" rows={pageRows} rowKey={p => p.id}
            rowProps={p => rowNavTr(() => openRow(p.id))}
            focusKey="tr" sort={msortState} cols={view === 'general' ? GENERAL_COLS : view === 'contract' ? CONTRACT_COLS : attrCols(view)} />
        </div>
      )}
      {pages > 1 && (
        <div className="pager">
          <button className="btn ghost" disabled={pageSafe === 0} onClick={() => setPage(pageSafe - 1)}>{t('transfers.prev')}</button>
          <span className="k-n mk-page">{t('transfers.page', { n: pageSafe + 1, total: pages })}</span>
          <button className="btn ghost" disabled={pageSafe >= pages - 1} onClick={() => setPage(pageSafe + 1)}>{t('transfers.next')}</button>
        </div>
      )}
      </Section>
      </Sheet>
      )}
      <AdPlaceMark place="transfers-foot" />
      <div className="spacer" />
    </>
  )
}
