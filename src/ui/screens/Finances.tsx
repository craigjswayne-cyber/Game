import { useState, type PointerEvent as ReactPointerEvent } from 'react'
import { useStore } from '../../store'
import { SEASON_WEEKS, contractYear, facLevel, fmtMoney, fmtWage, operatingCost, pressAnswer, pressLabel, pressQuestion, weeklyCentral } from '../../game/model'
import { CountUp } from '../CountUp'
import type { GameState } from '../../game/model'
import {
  CHARTER_SKU, buyOwnable, hasEntitlement,
  rewardedAvailable, tillOpen,
} from '../../game/monetise'
import { endingText, type Ending } from '../purchase'
import { canTownCollection } from '../../game/rewarded'
import { staffWageBill } from '../../game/staff'
import { OBJECTIVE_DEFS } from '../../game/objectives'
import { boardTarget, chairWish } from '../../game/chairman'
import { leaguePos } from '../../game/schedule'
import { Crest } from '../crest'
import { MARQUEE_SLOTS, capBill, capPosition, capWord, marqueeOpen, wageRoom } from '../../game/cap'
import { SectionTitle, RewardedButton, spotNote } from '../components'
import { AdPlaceMark } from '../FloorAd'
import { IcoClock, IcoOpen, IcoTick } from '../icons'
import { ord, t } from '../../game/i18n'
import { bookEvent, bookedThisWeek, eventFee, eventSlate, isCloseSeason } from '../../game/closeseason'
import {
  CLAUSES, SLOTS, clauseActive, commercialWeekly, dealWeekly, endDealEarly, marketRate,
  offersFor,
} from '../../game/commercial'
import {
  MAX_MOVES, STRUCTURES, acceptTalk, breakOff, leverage, moodOf, openTalk, perfTerms, pushTalk,
  restructure, slotOpen, talksOf, walkChance, type Structure,
} from '../../game/sponsortalks'
import { sheetOf } from '../../game/books'
import { RELEASE_STEP, belowReserve, cashReserve, releasable, releaseBlock, releaseToBudget } from '../../game/treasury'
import { requestFunds } from '../../game/season'
import { optionParts, prose } from '../../game/quotes'
import { isBoardroom } from '../../game/media'
import { INJECT_TIERS, injectionsLeft, userWageBudget, type InjectTier } from '../../game/grants'
import { acc } from '../accent'
import { proBlocksMoney } from '../../game/prochallenge'
import '../styles/s9-common.css'
import '../styles/s9-finances.css'
import { FAN_CAUSES } from '../../game/fans'
import { Disc } from '../Disc'
import { Bar, Figure, FigureRow, Help, Meter, Notes, Ring, Section, Sheet, StatGrid, Tag, TagRow, Timeline, type TagItem } from '../kit/index'
import { brandLook } from '../../world/sponsors'

/** a wage with its sign: room is a plus, over the limit a minus */
const signedWage = (v: number) => `${v < 0 ? '−' : '+'}${fmtWage(Math.abs(v))}`

export default function Finances() {
  // two pages rather than one long scroll
  // a decision waiting for the board opens the page on it
  const [ftab, setFtab] = useState<'money' | 'deals' | 'cap' | 'board'>(
    () => useStore.getState().game?.press.some(p => !p.answered && isBoardroom(p)) ? 'board' : 'money')
  const [dealMsg, setDealMsg] = useState<string | null>(null)
  const [endArm, setEndArm] = useState<string | null>(null)
  const game = useStore(s => s.game)!
  const touch = useStore(s => s.touch)
  const go = useStore(s => s.go)
  /** the reply to the last thing booked into the summer diary */
  const [diaryMsg, setDiaryMsg] = useState<string | null>(null)
  const rewardTown = useStore(s => s.rewardTown)
  const [askMsg, setAskMsg] = useState<string | null>(null)
  // five earners by default: ten rows was a screenful on a phone (scrollaudit)
  const [allEarners, setAllEarners] = useState(false)
  // the ledger opens on its bottom line; the six lines behind it are a tap away
  const [ledgerOpen, setLedgerOpen] = useState(false)
  // the balance sheet shows this season's books, or last season's closed ones
  const [sheetWhich, setSheetWhich] = useState<'now' | 'prev'>('now')
  const [relMsg, setRelMsg] = useState<string | null>(null)
  /** where the treasury slider is sitting; 0 means "not touched yet", which
   *  falls back to one step so the control is useful before it is dragged */
  const [relAmt, setRelAmt] = useState(0)
  const club = game.clubs[game.userClubId]
  // The ask itself lives in the engine now (requestFunds, season.ts) where
  // the escalation ledger can see it. The button stays LIVE inside a refusal
  // on purpose: asking again is a real choice with a real price - warning
  // and halved respect, then the sack - and the replies say so before the
  // second tap. It only greys out once this season's ask ended in a yes.
  const fundsDenied = game.boardAsks?.funds != null &&
    Math.floor(game.boardAsks.funds.deniedAt / 100) === game.season
  const asked = game.fundsAskedSeason === game.season && !fundsDenied
  // what the weekly settle actually charges: a borrowed man at the share struck
  // for him (weeklyFinance, season.ts), not his whole wage, or the preview and
  // the wage bill disagree with the balance by the parent's half (1.8.1)
  const wages = club.players.reduce((s, id) => {
    const p = game.players[id]
    return s + (!p ? 0 : p.loanFrom ? Math.round(p.wage * (p.loanShare ?? 0.5)) : p.wage)
  }, 0)
  const topEarners = club.players.map(id => game.players[id]).filter(Boolean)
    .sort((a, b) => b.wage - a.wage).slice(0, 10)

  return (
    <>
      {/* ---- THE SUMMER DIARY ----
          Owner, 7 Sep: "in the extra weeks, club can put on events... it
          shouldnt be completely impossible for them to make some money."
          It only exists in the weeks with no rugby in them, and it is the only
          money that moves in those weeks - so it sits above the ledger rather
          than buried in a tab, because for three weeks a year it IS the ledger. */}
      {isCloseSeason(game.week) && (() => {
        const booked = bookedThisWeek(game)
        return (
          <>
            <SectionTitle sub={t('close.slateSub')}>{t('close.title')}</SectionTitle>
            {booked ? (
              <div className="card"><div className="meta" style={{ padding: 10 }}>
                {t('close.alreadyBooked')} ({t(`close.${booked}`)})
              </div></div>
            ) : (
              /* THREE, DRAWN FROM WHAT THE GROUND CAN HOLD (owner, 1.5.8:
                 "three options, an explainer each"). All seven were listed
                 every week with the unavailable ones greyed out, which is a
                 price list rather than a decision - and the greyed rows were
                 an advert for an upgrade the Infrastructure page already
                 sells properly. eventSlate picks the week's three and holds
                 them steady, so the diary does not reshuffle under a thumb. */
              <div className="tblwrap"><table className="dtable"><tbody>
                {eventSlate(game).map(ev => (
                  <tr key={ev.id}>
                    <td className="name">
                      {t(`close.${ev.id}`)}
                      <div className="muted" style={{ fontSize: '0.6875rem' }}>{t(`close.${ev.id}D`)}</div>
                      {/* the risk is named but never priced: which events can
                          bite is knowledge worth having, and whether THIS one
                          will is the part you are being asked to gamble on */}
                      {ev.mishap > 0 && (
                        <div className="muted" style={{ fontSize: '0.6875rem', color: 'var(--text-negative)' }}>{t('close.risk')}</div>
                      )}
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <button className="btn ghost" style={{ fontSize: '0.75rem', padding: '12px 14px', minHeight: 44 }}
                        onClick={() => { setDiaryMsg(bookEvent(game, ev.id)); touch() }}>
                        {t('close.fee', { fee: fmtMoney(eventFee(game, ev)) })}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody></table></div>
            )}
            {diaryMsg && <div className="card"><div className="meta" style={{ padding: 10 }}>{diaryMsg}</div></div>}
          </>
        )
      })()}
      <div className="tab-bar seg9">
        <button className={ftab === 'money' ? 'active' : ''} onClick={() => setFtab('money')}>{t('finances.tabFinances')}</button>
        <button className={ftab === 'deals' ? 'active' : ''} onClick={() => setFtab('deals')}>{t('finances.tabCommercial')}</button>
        <button className={ftab === 'cap' ? 'active' : ''} onClick={() => setFtab('cap')}>{t('finances.tabCapSquad')}</button>
        <button className={ftab === 'board' ? 'active' : ''} onClick={() => setFtab('board')}>{t('finances.tabBoard')}</button>
      </div>
      {/* The other tabs used to open on three chips of the money (cash, budget,
          wage bill). Each tab now leads with its own figures, and the money
          is the Finances tab's lead, so the chips said it twice (2.0 menus). */}
      {ftab === 'money' && <>
      {/* ---- THE BALANCE SHEET (1.8.0) ----
          Owner: "Can we make the financial page more clear and like a balance
          sheet. Balance in big at top, transfer money, wage bill with a + or
          negative if over spending in red. Needs to be more a list. Attendance
          isn't needed in this." The balance is the cash in the bank; then the
          budgets as a list of label and amount; then the season's money in and
          out, read from the books the engine keeps as it moves it (books.ts),
          so the bottom line is the bank and never an estimate of it. The
          actions that lived on this page sit under the sheet. */}
      {/* two columns in landscape (scrollaudit: one column of sheet, ledger,
          chart, treasury and earners measured 4.15 screenfuls at 844x390);
          display:contents in portrait, where it is one list top to bottom */}
      <div className="fin-cols"><div className="fin-col">
      {/* THE TOP OF THE SHEET (2.0 stage 9, the Finances mockup): the cash in
          gold, big, with the transfer budget beside it; then the week's wages
          drawn against the budget and the cap, every figure the old list
          carried still written under the bar. */}
      {(() => {
        const wb = userWageBudget(game, club)
        const cap = capPosition(game, club.id)
        const signed = (v: number, fmt: (x: number) => string, suffix = '') => (
          <span className={`lg-amt ${v < 0 ? 'bs-neg' : 'bs-pos'}`}>{v < 0 ? '−' : '+'}{fmt(Math.abs(v))}{suffix}</span>
        )
        // the bar: the bill against whichever of budget and cap is higher
        const top = Math.max(wages, Number.isFinite(wb) ? wb : 0, cap.cap ?? 0) || 1
        const pct = (v: number) => `${Math.min(100, Math.max(0, v / top * 100)).toFixed(1)}%`
        return (
          <div className="card f9-top" data-fin-top>
            <div className="f9-cashrow">
              <div className="bs-cash">
                <div className="f9-l">{t('finances.cashInBank')}</div>
                {/* the bank counts on from the figure this visit last showed (stage 8,
                    CountUp.tsx): back from a week with a home gate, the gate goes in */}
                <div className={`bs-cash-amt f9-cash${club.balance < 0 ? ' neg' : ''}`}><CountUp value={club.balance} format={fmtMoney} memo={`bal:${game.seed}`} /></div>
              </div>
              <div className="f9-budget">
                <div className="f9-l">{t('finances.transferLeft')}</div>
                <div className="f9-big n9"><CountUp value={club.budget} format={fmtMoney} memo={`budget:${game.seed}`} /></div>
              </div>
            </div>
            <div className="f9-wages">
              <div className="f9-whead">
                <span className="f9-h">{t('finances.wageBill')}</span>
                {Number.isFinite(wb) && (
                  <span className="f9-room">{t('finances.wageHeadroom')} {signed(wageRoom(game, club), fmtWage, t('common.perWeek'))}</span>
                )}
              </div>
              <div className="f9-bar" role="img" aria-label={`${t('finances.wageBill')} ${fmtWage(wages)}${t('common.perWeek')}`}>
                <i className="f9-fill" style={{ width: pct(wages) }} />
                {Number.isFinite(wb) && <i className="f9-tick budget" style={{ left: pct(wb) }} />}
                {cap.cap != null && <i className="f9-tick cap" style={{ left: pct(cap.cap) }} />}
              </div>
              <div className="f9-keys">
                <span><b className="n9">{fmtWage(wages)}</b>{t('common.perWeek')}</span>
                <span className="f9-k budget">{t('finances.wageBudget')} <b className="n9">{Number.isFinite(wb) ? `${fmtWage(wb)}${t('common.perWeek')}` : t('finances.noLimit')}</b></span>
                {cap.cap != null && <span className="f9-k cap">{t('finances.salaryCapRow')} <b className="n9">{fmtWage(cap.cap)}{t('common.perWeek')}</b></span>}
              </div>
              {/* the headroom counts what the rule counts (cap.ts wageRoom): the
                  bill above is the whole payroll, so say why the two differ */}
              {Number.isFinite(wb) && capBill(game, club) !== wages && (
                <div className="meta f9-note">{t('finances.headroomNote')}</div>
              )}
              {cap.cap != null && (
                <div className="ledger-row bs-strong f9-caproom">
                  <span className="lg-what">{t('finances.capHeadroom')}</span>
                  {signed(cap.headroom, fmtWage, t('common.perWeek'))}
                </div>
              )}
            </div>
          </div>
        )
      })()}
      {(() => {
        const which = sheetWhich === 'prev' && game.booksPrev ? 'prev' : 'now'
        const sh = sheetOf(game, which)
        if (!sh) return null
        const net = sh.totalIn - sh.totalOut
        const LABEL: Record<string, string> = {
          deals: 'finances.bkDeals', bonus: 'finances.bkBonus', central: 'finances.lgBroadcast',
          gate: 'finances.bkGate', shop: 'finances.lgShop', sales: 'finances.bkSales', prize: 'finances.bkPrize',
          wages: 'finances.lgWages', staff: 'finances.lgStaff', upkeep: 'finances.lgUpkeep',
          works: 'finances.bkWorks', buys: 'finances.bkBuys', other: 'finances.bkOther',
        }
        // a line that has not moved this season is left off: a sheet of
        // zeroes in August is a list of things that have not happened
        const rows = (xs: { line: string; amount: number }[]) => xs.filter(x => x.amount !== 0).map(x => (
          <div className="ledger-row" key={x.line}>
            <span className="lg-what">{t(LABEL[x.line])}</span>
            <span className="lg-amt">{fmtMoney(x.amount)}</span>
          </div>
        ))
        const hasOther = [...sh.income, ...sh.spend].some(x => x.line === 'other' && x.amount !== 0)
        return (
          <>
            <SectionTitle sub={sh.fromWeek > 1 ? t('finances.sheetFrom', { w: sh.fromWeek }) : undefined}
              right={game.booksPrev ? (
                <span className="bs-seg" role="group">
                  <button className={which === 'now' ? 'on' : ''} aria-pressed={which === 'now'} onClick={() => setSheetWhich('now')}>{t('finances.sheetThis')}</button>
                  <button className={which === 'prev' ? 'on' : ''} aria-pressed={which === 'prev'} onClick={() => setSheetWhich('prev')}>{t('finances.sheetPrev')}</button>
                </span>
              ) : undefined}>
              {t(which === 'prev' ? 'finances.sheetPrev' : 'finances.sheetThis')}
            </SectionTitle>
            <div className="card bs">
              <div className="ledger-row">
                <span className="lg-what">{t('finances.openingBal')}</span>
                <span className="lg-amt">{fmtMoney(sh.opening)}</span>
              </div>
              <div className="bs-head">{t('finances.income')}</div>
              {rows(sh.income)}
              <div className="ledger-row bs-sub">
                <span className="lg-what">{t('finances.totalIncome')}</span>
                <span className="lg-amt">{fmtMoney(sh.totalIn)}</span>
              </div>
              <div className="bs-head">{t('finances.spending')}</div>
              {rows(sh.spend)}
              <div className="ledger-row bs-sub">
                <span className="lg-what">{t('finances.totalSpending')}</span>
                <span className="lg-amt">{fmtMoney(sh.totalOut)}</span>
              </div>
              <div className="ledger-row bs-strong bs-net">
                <span className="lg-what">{t('finances.netSeason')}</span>
                <span className={`lg-amt ${net < 0 ? 'bs-neg' : 'bs-pos'}`}>{net < 0 ? '−' : '+'}{fmtMoney(Math.abs(net))}</span>
              </div>
              <div className="ledger-row bs-close">
                <span className="lg-what">{t('finances.cashInBank')}</span>
                <span className={`lg-amt${sh.closing < 0 ? ' bs-neg' : ''}`}>{fmtMoney(sh.closing)}</span>
              </div>
              {hasOther && <div className="meta bs-note">{t('finances.sheetOtherNote')}</div>}
            </div>
          </>
        )
      })()}
      </div><div className="fin-col">
      {/* ---- the week ahead ----
          Every line below is read from the same functions the weekly
          settlement uses - see weeklyFinance in season.ts - so the bottom line
          here is the number that will hit the balance on Continue, not an
          estimate of it, less the one line nobody can know in advance: a home
          week's gate, which depends on the crowd on the day. The total says
          so in words ("before gate receipts"). */}
      <SectionTitle sub={t('finances.weeklyLedgerSub')}>{t('finances.weeklyLedger')}</SectionTitle>
      <div className="card bs">
        {(() => {
          const staff = staffWageBill(game)
          const upkeep = operatingCost(game)
          const central = weeklyCentral(club)
          const deals = commercialWeekly(game)
          const shopLvl = facLevel(game, 'shop')
          const shop = shopLvl > 0 ? Math.round(shopLvl * 9_000 * (0.6 + (game.fanMood ?? 60) / 100)) : 0
          const net = central + deals + shop - wages - staff - upkeep
          const line = (label: string, amount: number, note?: string) => (
            <div className="ledger-row" key={label}>
              <span className="lg-what">{label}{note ? <span className="muted"> {note}</span> : null}</span>
              <span className="lg-amt">{amount < 0 ? '−' : ''}{fmtMoney(Math.abs(amount))}</span>
            </div>
          )
          return (
            <>
              {ledgerOpen && <>
                {line(t('finances.lgCommercialDeals'), deals, t('finances.lgSlotsSold', { n: SLOTS.filter(x => { const d = game.deals?.[x.id]; return !!d && d.until >= game.season }).length }))}
                {line(t('finances.lgBroadcast'), central)}
                {shop > 0 && line(t('finances.lgShop'), shop, t('finances.lgShopLevel', { n: shopLvl }))}
                {line(t('finances.lgWages'), -wages, t('finances.lgMen', { n: club.players.length }))}
                {line(t('finances.lgStaff'), -staff)}
                {line(t('finances.lgUpkeep'), -upkeep)}
              </>}
              <div className="ledger-row bs-strong">
                <span className="lg-what">{t('finances.lgTotal')}</span>
                <span className={`lg-amt ${net < 0 ? 'bs-neg' : 'bs-pos'}`}>{net < 0 ? '−' : '+'}{fmtMoney(Math.abs(net))}</span>
              </div>
              <div className="meta" style={{ marginTop: 6 }}>{t(net >= 0 ? 'finances.paysItsWay' : 'finances.losesMoney')}</div>
              {/* a full-width row, not an inline chip: the tap floor is 44px (tapsize, geosweep) */}
              <button className="btn ghost block" style={{ marginTop: 6 }} onClick={() => setLedgerOpen(v => !v)}>
                {t(ledgerOpen ? 'finances.hideLedgerLines' : 'finances.showLedgerLines')}
              </button>
            </>
          )
        })()}
      </div>
      <BalanceChart game={game} />
      {/* THE TREASURY (user: "should be able to transfer balance into
          transfer money"). The button and the engine read one predicate
          (releaseBlock), so when the move is off the button says why - the
          reason in front of the decision, not a refusal after it. */}
      {(() => {
        // A SLIDING BAR, NOT A BUTTON YOU PRESS EIGHT TIMES (owner, v1.1.12:
        // "board finances - it should be a sliding bar for money in the
        // club/transfer money"). Moving £4m used to be eight taps of a fixed
        // £500k button, and the reserve - the thing that actually governs how
        // much you have - was a sentence underneath rather than a stop on the
        // control. The bar's right-hand end IS the reserve: it is drawn now
        // instead of explained, and at a skint club it simply has no travel.
        const block = releaseBlock(game)
        const most = releasable(game)
        const amount = Math.max(RELEASE_STEP, Math.min(most, relAmt || RELEASE_STEP))
        return (
          <>
            {relMsg && <div className="card" style={{ ...acc('var(--gold)') }}>{relMsg}</div>}
            <div className="card">
              <div className="fact-label">{t('finances.treasurySlide')}</div>
              {most > 0 && (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '8px 0 2px' }}>
                    <input type="range" style={{ flex: 1 }}
                      min={RELEASE_STEP} max={most} step={RELEASE_STEP}
                      value={amount} aria-label={t('finances.treasurySlide')} aria-valuetext={fmtMoney(amount)}
                      onChange={e => setRelAmt(Number(e.target.value))} />
                    <b style={{ minWidth: 74, textAlign: 'right' }}>{fmtMoney(amount)}</b>
                  </div>
                  {/* THE RESERVE IS A LINE ON THE BAR NOW, NOT ITS FAR END
                      (owner, v1.1.13: "when moving money it doesnt let me
                      transfer everything?"). It used to stop the slider dead,
                      which at Northampton's opening balance of £2.4m against a
                      £17.0m reserve meant no travel at all - the control read
                      as broken from the first week of every career. The whole
                      balance moves now, and the readout says which side of the
                      line the manager is standing on before he commits. */}
                  {(() => {
                    const under = belowReserve(game, amount)
                    const safe = Math.max(0, club.balance - cashReserve(game))
                    return (
                      <div className="meta" style={{ fontSize: '0.75rem', marginBottom: 8, color: under > 0 ? 'var(--text-negative)' : undefined }}>
                        {under > 0
                          ? t('finances.treasuryDeep', { under: fmtMoney(under) })
                          : t('finances.treasurySafe', { safe: fmtMoney(safe) })}
                      </div>
                    )
                  })()}
                </>
              )}
              <button className="btn ghost block" disabled={!!block}
                onClick={() => { const r = releaseToBudget(game, amount); setRelMsg(r.msg); setRelAmt(0); touch() }}>
                {most > 0 ? t('finances.treasuryMove', { amount: fmtMoney(amount) }) : t('finances.moveMoney', { amount: fmtMoney(RELEASE_STEP) })}
              </button>
              <div className="meta" style={{ paddingTop: 6, fontSize: '0.75rem' }}>
                {block ?? t('finances.reserveNote', { reserve: fmtMoney(cashReserve(game)), step: fmtMoney(RELEASE_STEP) })}
              </div>
            </div>
          </>
        )
      })()}
      {/* ---- THE BOARD'S OWN CHEQUE, WHERE THE MONEY MOVES ----
          Owner, 1.5.8: the injections belong on Finances, under the transfer
          of money. A manager who has just dragged the treasury slider to its
          stop and still cannot afford the signing has answered the question
          this card asks, and the only place it was offered was the Store.

          It is a SIGNPOST, not a second till. An injection is a consumable:
          buy, land, consume the receipt, survive a throw in the middle (see
          landInjection and the v1.1.17 note above it). Two copies of that
          flow is two places for a receipt to be eaten, so this one points at
          the door rather than cutting a new one. */}
      {tillOpen() && !game.unemployed && !proBlocksMoney(game) && (() => {
        const tiers = Object.keys(INJECT_TIERS) as InjectTier[]
        const left = tiers.reduce((n, tr) => n + injectionsLeft(game, tr), 0)
        if (left <= 0) return null
        return (
          <button className="card" onClick={() => go('supporter')}
            style={{ ...acc('var(--gold)'), width: 'calc(100% - 24px)', boxSizing: 'border-box', textAlign: 'left', display: 'block' }}>
            <div className="fact-label">{t('store.funding')}</div>
            <div className="meta" style={{ marginTop: 2 }}>{t('store.fundingLine')}</div>
            <div className="meta" style={{ marginTop: 6, color: 'var(--gold)', fontWeight: 700 }}>{t('store.title')}</div>
          </button>
        )
      })()}
      <SectionTitle>{t('finances.topEarners')}</SectionTitle>
      <div className="tblwrap"><table className="dtable">
        <thead><tr><th>{t('squad.colName')}</th><th className="num">{t('finances.colWage')}</th><th className="num">{t('squad.colUntil')}</th><th className="num">{t('squad.colValue')}</th></tr></thead>
        <tbody>
          {(allEarners ? topEarners : topEarners.slice(0, 5)).map(p => (
            <tr key={p.id}>
              <td className="name">{p.name}</td>
              <td className="num">{fmtWage(p.wage)}</td>
              <td className="num">{contractYear(p.contractEnds)}</td>
              <td className="num">{fmtMoney(p.value)}</td>
            </tr>
          ))}
        </tbody>
      </table></div>
      {topEarners.length > 5 && (
        <button className="btn ghost block" onClick={() => setAllEarners(v => !v)}>
          {t(allEarners ? 'finances.showFewerEarners' : 'finances.showAllEarners', { n: topEarners.length })}
        </button>
      )}
      </div></div>
      </>}
      {/* ---- the commercial department (F30; the negotiating table, 1.8.0) ----
          Four things to sell, and what is in each slot right now. An offer is
          the sponsor's opening position, not a price: tapping Negotiate sits
          the manager down with them (sponsortalks.ts). The odds of a push are
          never printed, only the sponsor's mood, because the owner asked for a
          gamble and a printed percentage is a calculation. */}
      {ftab === 'deals' && (() => {
        // SPONSORS AS THEIR BOARDS (2.0 menus). Each slot is one row: the
        // sponsor as the advert board the ground wears for it (world/sponsors
        // brandLook, the same look as pitch-side), what it pays in gold, and
        // the term on a line every row shares, so the longest deal is the
        // longest line. The small print is in the Notes at the foot.
        const talks = talksOf(game)
        const liveOf = (id: typeof SLOTS[number]['id']) => { const d = game.deals?.[id]; return d && d.until >= game.season ? d : null }
        const sold = SLOTS.filter(x => liveOf(x.id)).length
        const ends = SLOTS.map(x => liveOf(x.id)?.until).filter((x): x is number => x != null)
        // the line runs from this summer to at least five summers on
        const horizon = Math.max(5, ...ends.map(u => u + 1 - game.season))
        const nowAt = Math.min(1, game.week / SEASON_WEEKS) / horizon
        const years = (n: number) => n === 1 ? t('finances.oneSeason') : t('finances.seasons', { n })
        const print: { slot: string; lines: string[] }[] = []
        return (
          <Sheet className="f9-sheet" data-fin-deals>
            <Section title={t('finances.commercialDept')} help="finances.deals">
              <FigureRow>
                <Figure size="lg" tone="gold" value={commercialWeekly(game)} format={fmtMoney} unit={t('common.perWeek')} label={t('finances.sponsorIncome')} memo={`deals:${game.seed}`} />
                <Figure value={<>{sold}<small>/{SLOTS.length}</small></>} label={t('finances.slotsSold')} />
                {ends.length > 0 && <Figure value={2026 + Math.min(...ends)} still label={t('finances.nextToEnd')} />}
              </FigureRow>
              {dealMsg && <div className="f9-said" role="status">{dealMsg}</div>}
            </Section>
            {/* v1.1.5, "the commercial page is very messy, too much text": the
                slot blurbs and the advice card are gone. The early exit stays:
                end a live deal and three new parties present themselves at
                once, on wider terms than the season's standard three
                (offersFor, dealReroll). */}
            {SLOTS.map(slot => {
              const live = liveOf(slot.id)
              const mkt = marketRate(club.rep, slot.id)
              const ending = endArm === slot.id
              const talk = talks.open[slot.id]
              const gone = talks.gone[slot.id] ?? []
              const ended = talks.ended?.[slot.id]
              const tags: TagItem[] = []
              const lines: string[] = []
              if (live) {
                if (live.auto) tags.push({ text: t('finances.tagStopgap') })
                if (live.perf) {
                  const line = t('finances.dealPerfBonus', { amount: fmtMoney(live.perf.league + live.perf.title + live.perf.final + live.perf.tries), n: live.perf.target })
                  tags.push({ text: t('finances.tagBonuses'), tone: 'gold', title: line }); lines.push(line)
                }
                if (live.clause !== 'none') {
                  const paying = clauseActive(game, live.clause)
                  const line = `${t(CLAUSES[live.clause].text)} ${t(paying ? 'finances.payingNow' : 'finances.notPaying')}`
                  tags.push({ text: t(`finances.clauseTag_${live.clause}`), tone: paying ? 'gold' : undefined, title: line }); lines.push(line)
                }
                if (!live.perf && live.weekly < mkt * 0.92) {
                  const line = t('finances.underMarket', { rate: fmtMoney(mkt) })
                  tags.push({ text: t('finances.tagUnderMarket'), tone: 'info', title: line }); lines.push(line)
                }
                if (!live.auto && game.dealEndedSeason?.[slot.id] === game.season) lines.push(t('finances.endedThisSeason'))
              }
              if (lines.length) print.push({ slot: t(slot.name), lines })
              const canEnd = !!live && !live.auto && game.dealEndedSeason?.[slot.id] !== game.season
              return (
                <Section key={slot.id} className="f9-deal" data-deal={slot.id}>
                  <div className="f9-deal-top">
                    <span className="f9-deal-l">{t(slot.name)}</span>
                    {live
                      ? <b className="k-n f9-deal-v">{fmtMoney(dealWeekly(game, live))}<small>{t('common.perWeek')}</small></b>
                      : <span className="f9-deal-rate"><Tag tone="danger">{t('finances.unsold').replace(/[.。]$/, '')}</Tag><b className="k-n">{fmtMoney(mkt)}<small>{t('common.perWeek')}</small></b><small>{t('finances.goingRate')}</small></span>}
                  </div>
                  {live && (
                    <div className="f9-deal-mid">
                      <SponsorBoard name={live.sponsor} />
                      <Timeline label={t('finances.dealLive', { sponsor: live.sponsor, weekly: fmtMoney(dealWeekly(game, live)), year: String(2026 + live.until) })}
                        now={nowAt} points={[{ at: (live.until + 1 - game.season) / horizon, label: String(2026 + live.until), tone: 'gold', big: true, show: true }]} />
                    </div>
                  )}
                  {live && (tags.length > 0 || canEnd) && (
                    <div className="f9-deal-foot">
                      <TagRow tags={tags} />
                      {canEnd && !ending && <button type="button" className="f9-link" onClick={() => setEndArm(slot.id)}>{t('finances.endShort')}</button>}
                    </div>
                  )}
                  {canEnd && ending && (
                    <div className="btn-row f9-acts">
                      <button className="btn danger" onClick={() => { setEndArm(null); setDealMsg(endDealEarly(game, slot.id)); touch() }}>{t('finances.endConfirm')}</button>
                      <button className="btn ghost" onClick={() => setEndArm(null)}>{t('till.charterStay')}</button>
                    </div>
                  )}
                  {slotOpen(game, slot.id) && talk && (() => {
                    // ---- a negotiation in progress ----
                    const p = walkChance(talk, 'ask', mkt, leverage(game))
                    const mood = moodOf(p)
                    const terms = perfTerms(game, talk.fee, talk.structure)
                    const final = talk.moves >= MAX_MOVES
                    // the sponsor's reply is on the talk itself (talk.last), so the
                    // tap only has to clear the last handshake and redraw
                    const act = () => { setDealMsg(null); touch() }
                    return (
                      <div className="f9-talk" data-talk={slot.id}>
                        <div className="f9-deal-mid">
                          <SponsorBoard name={talk.sponsor} />
                          <span className="f9-mood"><small>{t('finances.talkMood')}</small><Tag tone={mood === 'wary' ? 'gold' : mood === 'impatient' ? 'danger' : undefined}>{t(`finances.mood_${mood}`)}</Tag></span>
                        </div>
                        {talk.last && <div className="f9-said">{t(talk.last.k, talk.last.v)}</div>}
                        <div className="f9-sub"><span>{t('finances.talkStructure')}</span><Help id="finances.talks" /></div>
                        <div className="talk-struct" role="group" aria-label={t('finances.talkStructure')}>
                          {(Object.keys(STRUCTURES) as Structure[]).map(st => (
                            <button key={st} className={talk.structure === st ? 'on' : ''} aria-pressed={talk.structure === st}
                              disabled={final && talk.structure !== st}
                              onClick={() => { restructure(game, slot.id, st); act() }}>{t(STRUCTURES[st].label)}</button>
                          ))}
                        </div>
                        <div className="f9-sub"><span>{t('finances.talkOnTable')}</span></div>
                        <FigureRow>
                          <Figure tone="gold" value={terms.weekly} format={fmtWage} unit={t('common.perWeek')} label={t('finances.talkGuaranteed')} />
                          <Figure value={years(talk.years)} label={t('finances.term')} />
                          {terms.perf && <Figure value={terms.perf.league + terms.perf.title + terms.perf.final + terms.perf.tries} format={fmtMoney} label={t('finances.talkBonusMax')} />}
                        </FigureRow>
                        {terms.perf && (
                          <StatGrid cols={2} className="f9-bonus" items={[
                            { n: fmtMoney(terms.perf.league), l: t('finances.bonusLeague', { n: terms.perf.target }) },
                            { n: fmtMoney(terms.perf.title), l: t('finances.bonusTitle') },
                            { n: fmtMoney(terms.perf.final), l: t('finances.bonusFinal') },
                            { n: fmtMoney(terms.perf.tries), l: t('finances.bonusTries', { n: terms.perf.target }) },
                          ]} />
                        )}
                        {talk.clause !== 'none' && talk.structure === 'flat' && <div className="f9-line">{t(CLAUSES[talk.clause].text)}</div>}
                        <div className="f9-moves">
                          {final ? <Tag tone="gold">{t('finances.talkFinalTag')}</Tag> : <Meter label={t('finances.movesLeft')} level={MAX_MOVES - talk.moves} max={MAX_MOVES} tone="gold" />}
                        </div>
                        <div className="talk-acts">
                          <button className="btn gold" onClick={() => { setDealMsg(acceptTalk(game, slot.id)); touch() }}>{t('finances.talkAccept')}</button>
                          <button className="btn ghost" disabled={final} onClick={() => { pushTalk(game, slot.id, 'ask'); act() }}>{t('finances.talkAsk')}</button>
                          <button className="btn ghost" disabled={final} onClick={() => { pushTalk(game, slot.id, 'demand'); act() }}>{t('finances.talkDemand')}</button>
                          <button className="btn ghost" onClick={() => { breakOff(game, slot.id); act() }}>{t('finances.talkBreak')}</button>
                        </div>
                      </div>
                    )
                  })()}
                  {slotOpen(game, slot.id) && !talk && (() => {
                    const offers = offersFor(game, slot.id)
                    const left = offers.filter(o => !gone.includes(o.sponsor)).length
                    return (
                      <>
                        {ended && <div className="f9-said">{t(ended.k, ended.v)}</div>}
                        {offers.map((o, i) => {
                          const walked = gone.includes(o.sponsor)
                          return (
                            <div className={`f9-offer${walked ? ' gone' : ''}`} key={i}>
                              <SponsorBoard name={o.sponsor} />
                              <span className="f9-offer-v">
                                <b className="k-n">{fmtMoney(o.weekly)}<small>{t('common.perWeek')}</small></b>
                                <small>{t('finances.offerTerms', { years: years(o.years), pct: Math.round(o.vsMarket * 100) })}</small>
                              </span>
                              {walked
                                ? <Tag tone="danger">{t('finances.walkedTag')}</Tag>
                                : <button className="btn gold f9-neg" data-negotiate onClick={() => { setDealMsg(null); openTalk(game, slot.id, i); touch() }}>{t('finances.negotiate')}</button>}
                              {o.clause !== 'none' && <div className="f9-line f9-offer-c">{t(CLAUSES[o.clause].text)}</div>}
                            </div>
                          )
                        })}
                        {left === 0 && <div className="f9-line">{t('finances.allGone')}</div>}
                      </>
                    )
                  })()}
                </Section>
              )
            })}
            {print.length > 0 && (
              <Notes title={t('finances.smallPrint')}>
                {print.map(x => <p key={x.slot}><b>{x.slot}.</b> {x.lines.join(' ')}</p>)}
              </Notes>
            )}
          </Sheet>
        )
      })()}

      {ftab === 'cap' && (() => {
        // THE CAP AS ONE BAR (2.0 menus): the counted wages run along a track
        // to the limit, the room left is the figure, and the marquee slots
        // are the men's own discs. With no cap in the division the limit is
        // the board's wage budget, which is then the only ceiling there is.
        const pos = capPosition(game, club.id)
        const marquee = pos.marquee.map(id => game.players[id]).filter(Boolean)
        const wb = userWageBudget(game, club)
        const limit = pos.cap ?? (Number.isFinite(wb) ? wb : null)
        const bill = pos.cap != null ? pos.bill : capBill(game, club)
        const room = limit == null ? 0 : limit - bill
        // the track runs a little past the limit, so a bill over it shows as over
        const span = Math.max((limit ?? bill) * 1.12, bill * 1.04, 1)
        const tone = limit == null ? undefined : room < 0 ? 'danger' as const : bill / (limit || 1) > 0.9 ? 'gold' as const : 'action' as const
        const tags: TagItem[] = []
        if (pos.cap == null) tags.push({ text: t('finances.capNoCap') })
        if (pos.embargo > 0) tags.push({ text: t('finances.capEmbargoTag'), tone: 'danger', title: t('finances.capEmbargo') })
        else if (pos.cap != null && !pos.over && pos.used > 0.96) tags.push({ text: t('finances.capRightUp'), tone: 'gold' })
        return (
          <Sheet className="f9-sheet" data-fin-cap>
            <Section title={t(pos.cap != null ? 'finances.salaryCap' : 'finances.wageBudget')} help={pos.cap != null ? 'finances.salaryCap' : 'finances.wageCap'}>
              <FigureRow>
                {limit != null && (
                  <Figure size="lg" value={room} format={signedWage} unit={t('common.perWeek')} tone={room < 0 ? 'danger' : undefined}
                    label={t(pos.cap != null ? 'finances.capHeadroom' : 'finances.wageHeadroom')} memo={`caproom:${game.seed}`} />
                )}
              </FigureRow>
              {limit == null && <FigureRow><Figure value={bill} format={fmtWage} still label={t('finances.countedWages')} /><Figure value={t('finances.noLimit')} label={t('finances.wageBudget')} /></FigureRow>}
              {limit != null && (
                <div className="f9-capbar" role="img" aria-label={`${t('finances.countedWages')} ${fmtWage(bill)}${t('common.perWeek')}, ${capWord(pos)}`}>
                  <Bar value={bill} max={span} tick={limit} tone={tone} />
                  <FigureRow className="f9-capkey">
                    <Figure size="sm" value={bill} format={fmtWage} still label={t('finances.countedWages')} />
                    <Figure size="sm" value={limit} format={fmtWage} still label={t(pos.cap != null ? 'finances.salaryCapRow' : 'finances.wageBudget')} />
                  </FigureRow>
                </div>
              )}
              {tags.length > 0 && <TagRow tags={tags} className="f9-tags" />}
              {pos.embargo > 0 && <div className="f9-line danger">{t('finances.embargoLine')}</div>}
            </Section>
            <Section title={t('finances.marqueePlayers')} help="finances.marquee" right={<><b className="k-n">{marquee.length}</b> / {MARQUEE_SLOTS}</>}>
              <div className="f9-slots">
                {Array.from({ length: Math.max(MARQUEE_SLOTS, marquee.length) }, (_, i) => {
                  const p = marquee[i]
                  // a tap opens him, where the designation is removed or swapped (1.9.14)
                  return p ? (
                    <button key={p.id} type="button" className="f9-slot" data-marquee-row={p.id} onClick={() => go('player', p.id)}>
                      <Disc club={club} num={p.pos} size={52} label={p.pos} />
                      <span className="f9-slot-n">{p.name}</span>
                      <b className="k-n f9-slot-w">{fmtWage(p.wage)}<small>{t('common.perWeek')}</small></b>
                    </button>
                  ) : (
                    <div key={`free${i}`} className="f9-slot free">
                      <span className="f9-slot-o" aria-hidden />
                      <span className="f9-slot-n">{t('finances.marqueeFree')}</span>
                    </div>
                  )
                })}
              </div>
              {!marqueeOpen(game) && <TagRow className="f9-tags" tags={[{ text: t('finances.marqueeShut'), title: t('player.marqueeLocked') }]} />}
            </Section>
            {/* NO SQUAD COVER TABLE (1.9.14, owner: "hide this from the user, not
                sure its needed. But worth keeping in background to provide inbox
                messages"). The grid still exists (cap.ts rosterGrid) and the club
                writes to you when next season looks light (season.ts, lightNext). */}
          </Sheet>
        )
      })()}
      {ftab === 'board' && (() => {
        // THE BOARD ON ONE SHEET (2.0 menus). The lead is the aim drawn on
        // the league's own ladder with the club's crest where it stands
        // today, beside the board's confidence as a ring. The chairman gets
        // one line; what the board expects in words, and his wish, are in
        // the Notes. The confidence also stays on Club information, where
        // the board's doors are (owner, 1.8.0).
        const aim = boardTarget(game, club.id)
        const table = game.comps[club.leagueId]?.table
        const size = table?.length ?? 0
        const now = leaguePos(table, club.id)
        const conf = Math.round(club.boardConfidence)
        const wish = chairWish(game)
        const objs = (game.objectives ?? []).map(id => OBJECTIVE_DEFS.find(o => o.id === id)).filter((d): d is NonNullable<typeof d> => !!d && d.applies(game))
        return (
          <Sheet className="f9-sheet" data-fin-board>
            <Section title={t('finances.seasonObjectives')} help="finances.boardAim">
              <div className="f9-boardlead">
                <Ring pct={conf / 100} centre={conf} label={t('finances.boardConfidence')} size={88}
                  tone={conf > 60 ? 'action' : conf > 30 ? 'gold' : 'danger'} />
                <div className="f9-aim">
                  <FigureRow>
                    <Figure tone="gold" value={ord(aim.pos)} label={t('finances.aim')} />
                    <Figure value={now ? ord(now) : '-'} tone={now > aim.pos ? 'danger' : undefined} label={t('finances.placeNow')} />
                  </FigureRow>
                  {size > 1 && (
                    <div className="f9-ladder" role="img" aria-label={t('finances.boardExpects', { objective: t(aim.text) })}>
                      {Array.from({ length: size }, (_, i) => (
                        <i key={i} className={`${i < aim.pos ? 'aim' : ''}${i + 1 === now ? ' me' : ''}`}>
                          {i + 1 === now && <Crest club={club} size={20} mr={0} />}
                        </i>
                      ))}
                    </div>
                  )}
                  {size > 1 && <div className="f9-ladder-k" aria-hidden><span>1</span><span>{size}</span></div>}
                </div>
              </div>
              <div className="f9-said">
                {t(conf > 75 ? 'finances.boardDelighted' : conf > 50 ? 'finances.boardSatisfied' : conf > 30 ? 'finances.boardExpectsBetter' : 'finances.boardImpatient')}
              </div>
              {objs.length > 0 && (
                <div className="f9-objs">
                  {objs.map(def => {
                    const ok = def.met(game)
                    // banked means it cannot be lost, so a tick is honest. A standing
                    // condition only settles in May (see ObjectiveDef.banked and the
                    // Bedford report behind it), so it reads as on course until then.
                    const done = ok && def.banked
                    return (
                      <div key={def.id} className={`f9-obj${done ? ' done' : ok ? ' on' : ''}`}>
                        <span className="obj-mark">{done ? <IcoTick /> : ok ? <IcoClock /> : <IcoOpen />}</span>
                        {/* what it is worth is said once, in the message the day it is
                            met (owner, round 5; season.ts and rollover.ts news.objPaid) */}
                        <span>{t(def.textKey(game))}</span>
                      </div>
                    )
                  })}
                </div>
              )}
            </Section>
            <BoardDecisions />
            {SHOW_FAN_SENTIMENT && <FanSentiment />}
            {/* asking the board for transfer funds is a boardroom matter (1.6.5);
                the budget it would add to is the figure beside the ask */}
            <Section title={t('finances.transferLeft')}>
              <div className="f9-ask">
                <Figure value={club.budget} format={fmtMoney} label={t('finances.transferLeft')} memo={`budget:${game.seed}`} />
                <button className="btn ghost" disabled={asked} onClick={() => {
                  if (asked) return
                  setAskMsg(requestFunds(game))
                  touch()
                }}>
                  {t(asked ? 'finances.askedThisSeason' : 'finances.askBoard')}
                </button>
              </div>
              {askMsg && <div className="f9-said" role="status">{askMsg}</div>}
            </Section>
            {rewardedAvailable('collection') && canTownCollection(game) && (
              <Section title={t('till.townTitle')} help="finances.town">
                <RewardedButton place="collection" label={t('till.watchTown')}
                  onDone={out => {
                    if (out === 'completed') {
                      const amt = rewardTown()
                      setAskMsg(amt != null ? t('till.townDone', { amount: fmtMoney(amt) }) : t('till.favourGone'))
                    } else setAskMsg(spotNote(out))
                  }} />
              </Section>
            )}
            <BoardFunds />
            <Notes>
              <p>{t('finances.boardExpects', { objective: t(aim.text) })}</p>
              {wish && <p>{t('arc.chairWish', { wish_k: `arc.wish.${wish}` })}</p>}
            </Notes>
          </Sheet>
        )
      })()}
      {/* the floor of every Finances tab carries a banner (owner, 1.8.7:
          "On the bottom of all financial tabs"). Below the last control on
          the page, so it never sits between a tap and what the tap was for. */}
      <AdPlaceMark place="finance-foot" />
    </>
  )
}

/**
 * A SPONSOR AS ITS BOARD (2.0 menus). The advert board the ground wears for
 * this name, drawn small: the same background, ink and mark as pitch-side
 * (world/sponsors.ts brandLook, world/boards.ts drawBrand), so a deal on this
 * page is the board behind the posts on Saturday. An SVG, like the crests.
 */
function SponsorBoard({ name }: { name: string }) {
  const { bg, ink, mark } = brandLook(name)
  const words = name.toUpperCase()
  const room = 152
  // a long name is squeezed sideways to the board, as the painted ones are
  const wide = words.length * 9.4 > room
  return (
    <svg className="f9-board" viewBox="0 0 200 34" role="img" aria-label={name}>
      <rect width="200" height="34" rx="2" fill="#121518" />
      <rect x="2" y="2" width="196" height="30" fill={bg} />
      {mark === 0 ? <circle cx="20" cy="17" r="8" fill={ink} />
        : mark === 1 ? <path d="M12 25 L20 9 L28 25 Z" fill={ink} />
          : mark === 2 ? <path d="M12 12 L20 22 L28 12" fill="none" stroke={ink} strokeWidth="3.5" />
            : <rect x="13" y="10" width="14" height="14" fill={ink} />}
      <text x={38 + room / 2} y="23.5" textAnchor="middle" fill={ink} fontSize="18" fontWeight="700"
        style={{ fontFamily: 'var(--cond)' }} textLength={wide ? room : undefined} lengthAdjust="spacingAndGlyphs">{words}</text>
    </svg>
  )
}

/**
 * The Boardroom desk (v1.1.0; thinned in v1.1.5). The four board injections
 * sold here until the owner moved all board funding to the Store - what
 * remains is the Charter, because signing it is club business done at the
 * club: bought once for the account (here or at the Store), then signed per
 * save behind a two-step confirm, because there is no way back. Rendered
 * ONLY where a store bridge exists; the web build never mounts a row of
 * this, so the free game reads as complete (storeprobe holds that).
 */
function BoardFunds() {
  const game = useStore(s => s.game)!
  const signCharter = useStore(s => s.signCharter)
  const claim = useStore(s => s.claimSupporter)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ key: string; text: string } | null>(null)
  const [confirmCharter, setConfirmCharter] = useState(false)

  // This desk used to fetch the charter's live price and print it on the
  // button. v1.2.3 stopped showing prices anywhere in the game ("just a buy
  // button"), so there is nothing to fetch: the payment sheet quotes the
  // figure, in the currency of whoever is holding the phone.
  const open = tillOpen()
  if (!open || game.unemployed) return null

  const sayOutcome = (key: string, out: string) => setMsg({
    key,
    // a refusal names itself here too - the Charter desk is the one shelf row
    // that did not move to the Store, so it needs the same diagnosis
    // the same outcome-and-cause mapping as every other till (purchase.ts)
    text: out === 'pending' ? t('till.pending') : endingText(out as Ending),
  })

  const buyCharter = async () => {
    setBusy(true)
    const out = await buyOwnable(CHARTER_SKU)
    if (out === 'owned') { claim(); setMsg({ key: 'charter', text: t('till.charterOwned') }) }
    else sayOutcome('charter', out)
    setBusy(false)
  }

  const said = msg?.key === 'charter' && <div className="f9-said sheet-log" role="status">{msg.text}</div>
  return (
    <Section title={t('till.charterTitle')} help="finances.charter" right={t('till.boardTitle')}>
      {game.uncapped ? (
        <>
          <div className="f9-line">{t('till.charterSigned')}</div>
          {/* the signing tap's own answer renders HERE, because the branch it
              belonged to just changed into this one - dropping it is the
              vanishing-reply bug replyreach.mjs polices, met again one screen
              over (storeprobe caught this one) */}
          {said}
        </>
      ) : (
        <>
          {hasEntitlement(CHARTER_SKU) ? (
            !confirmCharter ? (
              <button className="btn ghost block" disabled={busy}
                onClick={() => setConfirmCharter(true)}>{t('till.charterApply')}</button>
            ) : (
              <div className="btn-row f9-acts">
                <button className="btn danger" disabled={busy}
                  onClick={() => { setConfirmCharter(false); if (signCharter()) setMsg({ key: 'charter', text: t('till.charterDone') }) }}>
                  {t('till.charterConfirm')}
                </button>
                <button className="btn ghost" onClick={() => setConfirmCharter(false)}>{t('till.charterStay')}</button>
              </div>
            )
          ) : (
            <button className="btn gold block" disabled={busy} onClick={() => { void buyCharter() }}>
              {busy ? t('till.asking') : t('till.buy')}
            </button>
          )}
          {said}
        </>
      )}
      <div className="f9-fine">{t('till.fineprint')}</div>
    </Section>
  )
}

/**
 * THE SEASON'S CASH, WEEK BY WEEK. The QA sweep had the old chart as a row of
 * near-identical bars with no axis, which said nothing. This is a line over
 * the cash in the bank at the end of every settled week (state.finHist,
 * written by weeklyFinance), starting from the balance the books opened on,
 * against a labelled zero line: the club's money is measured from nothing,
 * not from wherever the chart happened to start, so a fall that looks big is
 * big. Anything under zero is drawn in the danger colour.
 *
 * No projection. The weekly settle is the only week the game can call in
 * advance, and gates, prize money, transfers and the board all land in lumps
 * it cannot see, so a straight line to May would be a guess drawn as a fact.
 *
 * The plot is an SVG in a 0-100 box stretched to the card (the strokes do not
 * stretch), and every word on it is HTML placed by percentage, so the text
 * stays crisp and the same size on a 360px phone and a tablet. A tap or a drag
 * across it reads any week out in the header.
 */
type BalPt = { w: number; b: number }

function balancePoints(game: GameState): { pts: BalPt[]; fromStart: boolean } {
  const club = game.clubs[game.userClubId]
  const books = game.books
  const own = books && club && books.season === game.season && books.clubId === club.id ? books : undefined
  // a manager who changed jobs mid-season: the weeks before the books opened
  // were another club's money
  const from = own?.fromWeek ?? 1
  const hist = (game.finHist ?? []).filter(h => Number.isFinite(h.b) && h.w >= from)
  const pts: BalPt[] = []
  if (own && Number.isFinite(own.opening) && (!hist.length || hist[0].w === from)) pts.push({ w: from - 1, b: own.opening })
  for (const h of hist) if (!pts.length || h.w > pts[pts.length - 1].w) pts.push(h)
  // and where it stands today. A week's money does not all wait for the
  // settle - a sale, a sponsor's cheque, a board injection land on the day -
  // so the line ends on the cash in the bank the page quotes above it, not
  // on last week's close.
  if (hist.length && club && Number.isFinite(club.balance) && game.week > pts[pts.length - 1].w) {
    pts.push({ w: game.week, b: club.balance })
  }
  return { pts: hist.length ? pts : [], fromStart: from === 1 && pts[0]?.w === 0 }
}

/** A round step for the money gridlines: 1, 2 or 5 times a power of ten. */
function niceStep(span: number, lines: number): number {
  const raw = Math.max(span, 1) / lines
  const mag = Math.pow(10, Math.floor(Math.log10(raw)))
  const f = raw / mag
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * mag
}

function BalanceChart({ game }: { game: GameState }) {
  const { pts, fromStart } = balancePoints(game)
  const [sel, setSel] = useState<number | null>(null)
  if (pts.length < 2) return null
  const first = pts[0], last = pts[pts.length - 1]
  const lo = Math.min(0, ...pts.map(p => p.b)), hi = Math.max(0, ...pts.map(p => p.b))
  const step = niceStep(hi - lo, 3)
  // the scale runs from zero (or the lowest point, when the club has been in
  // the red) to the gridline just above the highest week
  const yMax = hi > 0 ? Math.ceil((hi * 1.04) / step) * step : 0
  const yMin = lo < 0 ? Math.floor((lo * 1.04) / step) * step : 0
  const span = yMax - yMin || 1
  const w0 = first.w, w1 = last.w
  const X = (w: number) => ((w - w0) / Math.max(1, w1 - w0)) * 100
  const Y = (b: number) => ((yMax - b) / span) * 100
  const zeroY = Y(0)

  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.w).toFixed(3)} ${Y(p.b).toFixed(3)}`).join(' ')
  const area = `${line} L${X(w1).toFixed(3)} ${zeroY.toFixed(3)} L${X(w0).toFixed(3)} ${zeroY.toFixed(3)} Z`
  const grid: number[] = []
  for (let v = yMin; v <= yMax + 1; v += step) grid.push(v)
  const tickStep = w1 - w0 <= 6 ? 1 : w1 - w0 <= 14 ? 2 : w1 - w0 <= 30 ? 5 : 10
  const ticks: number[] = []
  for (let w = Math.ceil(w0 / tickStep) * tickStep; w <= w1; w += tickStep) if (w > w0) ticks.push(w)
  // the last tick is the current week, always, and nothing crowds it
  if (ticks[ticks.length - 1] !== w1) {
    if (ticks.length && (w1 - ticks[ticks.length - 1]) < tickStep * 0.6) ticks.pop()
    ticks.push(w1)
  }
  const red = pts.filter(p => p.w > w0 && p.b < 0).length
  const low = pts.reduce((m, p) => p.b < m.b ? p : m, first)

  const shown = sel != null && pts[sel] ? pts[sel] : last
  const cap = sel == null || sel === pts.length - 1 ? t('finances.balNow', { w: last.w })
    : sel === 0 && fromStart ? t('finances.balAtStart') : t('finances.balWeekLong', { w: shown.w })
  const delta = last.b - first.b
  const deltaTxt = `${delta >= 0 ? '+' : '-'}${fmtMoney(Math.abs(delta)).replace(/^-/, '')}`

  // a tap or a drag picks the nearest week
  const pick = (e: ReactPointerEvent<HTMLDivElement>, toggle = false) => {
    // measured on the plot itself, not the gutter the money labels sit in
    const r = (e.currentTarget.querySelector('.bal-area') ?? e.currentTarget).getBoundingClientRect()
    const x = Math.min(1, Math.max(0, (e.clientX - r.left) / Math.max(1, r.width)))
    const w = w0 + x * (w1 - w0)
    let best = 0
    pts.forEach((p, i) => { if (Math.abs(p.w - w) < Math.abs(pts[best].w - w)) best = i })
    // a second tap on the week already read out goes back to today
    setSel(toggle && best === sel ? null : best)
  }
  const place = (p: BalPt) => ({ left: `${X(p.w)}%`, top: `${Y(p.b)}%` })
  // the start and end values sit above their point unless it is near the top
  const pill = (p: BalPt, side: 'start' | 'end') => (
    <span className={`bal-pill ${side}${p.b < 0 ? ' neg' : ''}${Y(p.b) < 30 ? ' below' : ''}`} style={place(p)}>
      {side === 'start' && fromStart ? `${t('finances.balStart')} ` : ''}{fmtMoney(p.b)}
    </span>
  )
  const aria = t('finances.balAria', {
    start: fmtMoney(first.b), end: fmtMoney(last.b), w: last.w, low: fmtMoney(low.b),
  })

  return (
    <>
      <SectionTitle>{t('finances.seasonBalance')}</SectionTitle>
      <div className="card bal">
        <div className="bal-head">
          <div>
            <div className="bal-cap">{cap}</div>
            <div className={`bal-now${shown.b < 0 ? ' neg' : ''}`}>{fmtMoney(shown.b)}</div>
          </div>
          <div className={`bal-delta ${delta < 0 ? 'down' : 'up'}`}>
            {t(fromStart ? 'finances.balSinceStart' : 'finances.sinceWeek', { delta: deltaTxt, week: first.w })}
          </div>
        </div>
        <div className="bal-plot" role="img" aria-label={aria}
          onPointerDown={e => pick(e, true)} onPointerMove={e => { if (e.buttons || e.pointerType === 'mouse') pick(e) }}
          onPointerLeave={e => { if (e.pointerType === 'mouse') setSel(null) }}>
          <div className="bal-area">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              <defs>
                <clipPath id="bal-above"><rect x="-1" y="-1" width="102" height={Math.max(0, zeroY + 1)} /></clipPath>
                <clipPath id="bal-below"><rect x="-1" y={zeroY} width="102" height={Math.max(0, 101 - zeroY)} /></clipPath>
              </defs>
              {grid.filter(v => v !== 0).map(v => (
                <line key={v} className="bal-grid" x1="0" x2="100" y1={Y(v)} y2={Y(v)} />
              ))}
              <path className="bal-fill" d={area} clipPath="url(#bal-above)" />
              <path className="bal-fill neg" d={area} clipPath="url(#bal-below)" />
              <line className="bal-zero" x1="0" x2="100" y1={zeroY} y2={zeroY} />
              {sel != null && <line className="bal-cross" x1={X(shown.w)} x2={X(shown.w)} y1="0" y2="100" />}
              <path className="bal-line" d={line} clipPath="url(#bal-above)" />
              <path className="bal-line neg" d={line} clipPath="url(#bal-below)" />
            </svg>
            {grid.map(v => (
              <span key={v} className={`bal-gl${v === 0 ? ' zero' : ''}`} style={{ top: `${Y(v)}%` }}>
                {v === 0 ? '0' : fmtMoney(v)}
              </span>
            ))}
            {pill(first, 'start')}
            {sel == null && pill(last, 'end')}
            <span className={`bal-dot${shown.b < 0 ? ' neg' : ''}`} style={place(shown)} />
          </div>
          <div className="bal-x">
            {fromStart && <span style={{ left: '0%' }} className="first">{t('finances.balStart')}</span>}
            {ticks.map(w => (
              <span key={w} style={{ left: `${X(w)}%` }} className={w === w1 ? 'last' : undefined}>
                {t('finances.balWeekShort', { w })}
              </span>
            ))}
          </div>
        </div>
        {red > 0 && (
          <div className="bal-note"><i className="bal-key neg" />{t('finances.balRed', { n: red })}</div>
        )}
      </div>
    </>
  )
}

/**
 * BOARDROOM DECISIONS (owner, 28 Sep 2026). The pre-season camp, the pitch
 * for the season and the sponsor slot deals were asked in the press room,
 * among the journalists, when they are money and targets: the board's
 * business. They are asked here now (media.isBoardroom), answered through
 * the same store action, and what was decided stays on the page for as long
 * as the press room keeps its coverage.
 */
function BoardDecisions() {
  const game = useStore(s => s.game)!
  const answer = useStore(s => s.answerPressOption)
  /** the question opened to its full length */
  const [wide, setWide] = useState<number | null>(null)
  const open = game.press.filter(p => !p.answered && isBoardroom(p))
  const done = game.press
    .filter(p => p.answered && isBoardroom(p) && p.season === game.season)
    .reverse()
  if (!open.length && !done.length) return null
  const answered = done.filter(item => optionParts(pressAnswer(item)).main)
  return (
    <Section title={t('finances.boardDecisions')} right={open.length ? <b className="k-n">{open.length}</b> : undefined} data-board-decisions>
      {open.map(item => {
        const full = wide === item.id
        return (
          <div key={item.id} className="f9-dec">
            {/* the question is the board's voice: two lines of it, the rest on a tap */}
            <button type="button" className={`f9-q${full ? ' open' : ''}`} aria-expanded={full} onClick={() => setWide(full ? null : item.id)}>
              {prose(pressQuestion(item))}
            </button>
            {item.options.map((o, i) => {
              const { main, detail } = optionParts(pressLabel(o))
              return (
                <button key={i} type="button" className="f9-opt" onClick={() => answer(item.id, i)}>
                  <span>{main}</span>
                  {detail && <b className={`k-n${/^[−-]/.test(detail) ? ' neg' : ''}`}>{detail}</b>}
                </button>
              )
            })}
          </div>
        )
      })}
      {/* WHAT WAS DECIDED, ONE LINE EACH (owner, 1.8.3: "too much text on
          here"). The question and the reaction were the story of the choice;
          once it is made, the page only needs the choice and its figure. */}
      {/* A DECISION WITH NO ANSWER ON IT IS SAID ONCE (bug audit, 6 Dec
          2026). An item can be settled with nothing filed against it (the UI
          sweep, scripts/uiqa.mjs, marks every question answered to walk the
          weeks; an old or hand-mended save can do the same). Answered rows
          keep one line each; the ones with nothing to show share a single
          line. */}
      {done.length > 0 && (
        <div className="f9-done board-done">
          {answered.map(item => {
            const { main, detail } = optionParts(pressAnswer(item))
            return (
              <div key={item.id} className="f9-obj done board-done-row">
                <span className="obj-mark" role="img" aria-label={t('finances.boardDecided')}><IcoTick /></span>
                <span>{main}</span>
                {detail && <b className={`k-n${/^[−-]/.test(detail) ? ' neg' : ''}`}>{detail}</b>}
              </div>
            )
          })}
          {done.length > answered.length && (
            <div className="f9-obj board-done-row">
              <span className="obj-mark" role="img" aria-label={t('finances.boardDecided')}><IcoTick /></span>
              <span>{t('world.prNoAnswer')}</span>
            </div>
          )}
        </div>
      )}
    </Section>
  )
}

/**
 * WHAT THE FANS THINK, AND WHY (1.9.13, game/fans.ts; owner's
 * round). Fan mood, and what moved it this season by
 * cause: results, the squad, club decisions and the manager. The four are the
 * moves themselves, booked as they happened, so they add up to the season's
 * change rather than estimating it.
 */
/** WHAT THE FANS THINK stays in the game but off the screen (owner, 1.9.14:
 *  "Remove the visual what the fans think - this should be in the game but
 *  hidden"). fans.ts still books every move by cause (state.fanWhy) and fan
 *  mood still does everything it did; only this card is not drawn. */
const SHOW_FAN_SENTIMENT = false

function FanSentiment() {
  const game = useStore(s => s.game)!
  const m = game.fanMood ?? 60
  const word = t(m >= 80 ? 'club.fanBouncing' : m >= 62 ? 'club.fanBehind' : m >= 45 ? 'club.fanWatching' : m >= 30 ? 'club.fanRestless' : 'club.fanMutinous')
  const w = game.fanWhy?.season === game.season ? game.fanWhy : null
  const rows = FAN_CAUSES.map(c => ({ c, v: w ? w[c] : 0 }))
  const sign = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(Math.round(v))}`
  return (
    <div className="card fan-sentiment" data-testid="fan-sentiment">
      <div className="fact-label">{t('finances.fansTitle')}</div>
      <div className="meta" style={{ margin: '2px 0 8px' }}>
        <b style={{ color: m >= 62 ? 'var(--text-positive)' : m <= 30 ? 'var(--text-negative)' : undefined }}>{word}</b>
        {' · '}{t('finances.fansSub')}
      </div>
      {rows.every(r => Math.round(r.v) === 0)
        ? <div className="meta muted">{t('finances.fansNone')}</div>
        : rows.map(r => (
          <div key={r.c} className="ledger-row">
            <span className="lg-what">{t(`finances.fan_${r.c}`)}</span>
            <span className="lg-amt" style={{ color: r.v >= 1 ? 'var(--text-positive)' : r.v <= -1 ? 'var(--text-negative)' : 'var(--text-muted)' }}>{sign(r.v)}</span>
          </div>
        ))}
    </div>
  )
}
