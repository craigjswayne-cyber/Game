// Moving the club's cash into the transfer budget (user: "should be able to
// transfer balance into transfer money").
//
// THE RESERVE WAS A WALL AND IT IS A LINE (owner, v1.1.13: "when moving money
// it doesnt let me transfer everything?").
//
// The board's rule is that a club keeps a season of wages plus a four million
// float - the exact reserve boardReinvests protects before it sweeps surplus
// into the estate - and the first version of this simply refused to move
// anything below it. Measured at Northampton on day one: a reserve of £17.0m
// against a balance of £2.4m, so the bar had NO TRAVEL AT ALL and the feature
// read as broken from the first week of every career. Even at £132m it locked
// £17m away for ever.
//
// A manager may now move the lot. The reserve stops being a wall and becomes
// the line the readout draws: above it this is housekeeping, below it he is
// spending the wage bill on players and the screen says so before he commits.
// The board mind - dipping under costs confidence in proportion, once, at the
// moment of the decision - and insolvency.ts is still there for a club that
// takes it to the floor. That is the difference between a rule and a lecture:
// the game states the risk, prices it, and lets the manager decide.
//
// The trade is unchanged in every other respect: cash moved to the budget is
// cash the summer sweep can no longer turn into facilities.

import type { Fixture, GameState } from './model'
import { proBlocksMoney } from './prochallenge'
import {absWeek, SEASON_WEEKS, LEDGER_WEEKS, boardObjective, facLevel, fmtMoney, logDecision, operatingCost, weeklyCentral } from './model'
import { staffWageBill } from './staff'
import { commercialWeekly } from './commercial'
import { leaguePos } from './schedule'
import { t, tIn } from './i18n'
import { R2 } from './release2'

export const RELEASE_STEP = 500_000

/** The bank the board will not let the club dip under: a season of wages
 *  plus a float. Kept in lockstep with boardReinvests' reserve. */
export function cashReserve(state: GameState): number {
  const club = state.clubs[state.userClubId]
  if (!club) return 0
  const weekly = club.players.reduce((s, id) => s + (state.players[id]?.wage ?? 0), 0)
  return Math.round(weekly * SEASON_WEEKS + 4_000_000)
}

/**
 * THE MOST THAT COULD MOVE TODAY, in pounds, rounded to a tidy step.
 *
 * Owner, v1.1.12: "board finances - it should be a sliding bar for money in the
 * club/transfer money." A slider needs a top end, and the top end is the whole
 * of the cash above the board's reserve - so the bar's right-hand stop IS the
 * floor, drawn rather than explained. Zero when there is nothing to move, which
 * is what makes the control honest at a skint club: the bar has no travel and
 * the reason is written under it.
 */
/**
 * ---- THE BUDGET IS AN ALLOWANCE, NOT A SECOND ACCOUNT (1.6.3) ----
 *
 * executeTransfer (ai.ts) charges a fee to the balance AND takes it off the
 * budget: the budget is how much of the club's cash the board lets the manager
 * spend on fees, and the cash leaves once, when the fee is paid. Until 1.6.3
 * this file treated the budget as a separate pot and moved cash INTO it, so a
 * manager who released £1m and then spent it paid £2m of cash for a £1m
 * signing (scripts/qa/p1_treasury.ts: "extra cash gone = £1.0m"). The board
 * injections the store sells landed in the same trap.
 *
 * So releasing money raises the allowance and leaves the balance alone. What
 * can be released over a season is the cash in the account, once: the running
 * total lives in state.releasedThisSeason, and a club cannot release more than
 * it holds, so the allowance can never be pumped past the money behind it. The
 * reserve is measured against the balance as it always was: the manager can
 * still take the club below its reserve, and still pays for it in confidence.
 */
function releasedSoFar(state: GameState): number {
  return state.releasedThisSeason ?? 0
}

export function releasable(state: GameState): number {
  if (state.unemployed) return 0
  const club = state.clubs[state.userClubId]
  if (!club) return 0
  const free = club.balance - releasedSoFar(state)
  if (free < RELEASE_STEP) return 0
  // to the step, so the slider lands on round numbers a manager can read
  return Math.floor(free / RELEASE_STEP) * RELEASE_STEP
}

/** How much of a move sits UNDER the board's reserve - nothing at all when the
 *  club stays comfortable, which is the ordinary case. The screen draws this
 *  and the board charges for it. */
export function belowReserve(state: GameState, amount: number): number {
  const club = state.clubs[state.userClubId]
  if (!club) return 0
  const after = club.balance - releasedSoFar(state) - amount
  return Math.max(0, Math.min(amount, cashReserve(state) - after))
}

/**
 * ---- THE FLOAT IS HIS, THE RED IS THE BOARD'S (Craig, 12 Dec, M12) ----
 *
 * "Club fine taking money out of the float, but should be mindful if
 * accounts go red." Until now the board charged confidence for any move
 * that dipped under the wage float (a season of wages plus £4m), which at
 * most clubs is more than the bank holds, so nearly every move was frowned
 * on. The float is now only a figure on the page. What the board minds is
 * the accounts going red: the cash after the move, and the cash projected
 * over the next eight weeks of bills.
 *
 * EIGHT WEEKS, THE FINANCE DIRECTOR'S HORIZON (debtWeek's runway letter).
 * The projection is the weekly settlement read forward (season/finance.ts):
 * wages, staff and upkeep out; central money, the three deals and the shop
 * in; and a gate for each home match in those weeks at this season's average
 * crowd (three quarters of the ground before the first). A season-end
 * horizon was tried first and cried wolf: the money that is not booked week
 * by week (cup and international payments, prize money, events) is about
 * £2.4m a season at Leicester, so on day one every club with a weekly loss
 * read as heading for the red when it finished the season in credit. Over
 * eight weeks the same gap is a few hundred thousand, on the careful side.
 * The money moved is counted as spent, because that is what it is for.
 */
export const OUTLOOK_WEEKS = 8

export interface Outlook {
  /** cash in the bank once this move's money has been spent */
  now: number
  /** the same after the next eight weeks of bills */
  ahead: number
  /** how far into the red the move takes the accounts (0 when it does not) */
  red: number
  /** the red is today's (true) or only projected (false) */
  actual: boolean
}

/** The steady weekly flow and the home gates over the next eight weeks of
 *  the season's ledger, this week's included (its bills are paid on
 *  Continue). Mirrors weeklyFinance line for line. */
export function flowAhead(state: GameState): number {
  const club = state.clubs[state.userClubId]
  if (!club || state.unemployed) return 0
  const last = Math.min(LEDGER_WEEKS, state.week + OUTLOOK_WEEKS - 1)
  const weeks = Math.max(0, last - state.week + 1)
  if (!weeks && !nextSeasonWeeks(state)) return 0
  const wages = club.players.reduce((s, id) => {
    const p = state.players[id]
    return s + (!p ? 0 : p.loanFrom ? Math.round(p.wage * (p.loanShare ?? 0.5)) : p.wage)
  }, 0)
  const shopLvl = facLevel(state, 'shop')
  const shop = shopLvl > 0 ? Math.round(shopLvl * 9_000 * (0.6 + (state.fanMood ?? 60) / 100)) : 0
  const weekly = weeklyCentral(club) + commercialWeekly(state) + shop - wages - staffWageBill(state) - operatingCost(state)
  const homeGate = (f: Fixture) => f.homeId === club.id && f.compId !== 'fr' && !f.venue
  const played = state.fixtures.filter(f => f.played && f.att && homeGate(f))
  const crowd = played.length ? played.reduce((s, f) => s + (f.att ?? 0), 0) / played.length : club.capacity * 0.75
  const toCome = state.fixtures.filter(f => !f.played && homeGate(f) && f.week >= state.week && f.week <= last).length
  const gates = toCome * Math.round(crowd * 30 * (1 + facLevel(state, 'hospitality') * 0.04))
  return Math.round(weekly * (weeks + nextSeasonWeeks(state)) + gates)
}

/** ACROSS THE SEASON'S END (release2 redWarning; QA O2, 16 Dec). The eight
 *  weeks used to stop at the ledger's last week, so a move in week 44 saw
 *  one week of bills and none of the next season's: the summer dip every
 *  club has (the close season earns little, then pre-season pays wages with
 *  no gate) was out of sight. With the switch on the eight weeks are
 *  calendar weeks: the close season counts as nothing, and whatever is left
 *  runs on into next season's first weeks at the same weekly flow, with no
 *  gate (pre-season). Off: 0, the outlook as before. */
export function nextSeasonWeeks(state: GameState): number {
  if (!R2.redWarning) return 0
  return Math.max(0, state.week + OUTLOOK_WEEKS - 1 - SEASON_WEEKS)
}

/** What moving `amount` does to the accounts, now and over the next eight
 *  weeks. The red is the lower of the two below zero. */
export function releaseOutlook(state: GameState, amount: number): Outlook {
  const club = state.clubs[state.userClubId]
  if (!club) return { now: 0, ahead: 0, red: 0, actual: false }
  const now = club.balance - releasedSoFar(state) - amount
  const ahead = now + flowAhead(state)
  const low = Math.min(now, ahead)
  return { now, ahead, red: Math.max(0, -low), actual: now < 0 }
}

/** Why nothing can move, or null if something can. Read by the CONTROL (to
 *  disable itself and say the shortfall) and by the ACTION (to refuse) - the
 *  reason sits in front of the decision, through one predicate both sides share
 *  (the Training.tsx lesson: a row that offers a button and a handler that
 *  refuses it is the bug written twice). */
export function releaseBlock(state: GameState): string | null {
  if (state.unemployed) return t('finances.treasuryNoClub')
  const club = state.clubs[state.userClubId]
  if (!club) return t('finances.treasuryNoClub')
  // Shoestring and Fire Sale (prochallenge.ts): the reserve does not feed the
  // budget either, or the halved purse and the sold squad's fees come straight
  // back through this slider (QA, 1.9.14)
  if (proBlocksMoney(state)) return t('reply.proNoFunds')
  // the only thing that stops a move now is having nothing to move
  if (releasable(state) <= 0) return t('finances.treasuryEmpty', { step: fmtMoney(RELEASE_STEP) })
  return null
}

/**
 * Move cash into the transfer budget.
 *
 * `amount` is what the slider is sitting on; omitting it moves one step, which
 * is what the old button did and what every caller written before the slider
 * still means. Whatever is asked for is clamped to what is actually there, so
 * a stale control cannot overdraw the reserve - the engine decides, not the
 * screen.
 */
export function releaseToBudget(state: GameState, amount?: number): { ok: boolean; msg: string } {
  const block = releaseBlock(state)
  if (block) return { ok: false, msg: block }
  // only a real, positive amount moves: a NaN reached `budget +=` and poisoned
  // the allowance, a negative one moved money the wrong way (scripts/qa2/fuzz.ts, 1.6.5)
  if (amount != null && (!Number.isFinite(amount) || amount <= 0)) return { ok: false, msg: t('finances.treasuryBadAmount') }
  const club = state.clubs[state.userClubId]
  const most = releasable(state)
  const want = amount == null ? RELEASE_STEP : Math.round(amount)
  const move = Math.max(RELEASE_STEP, Math.min(most, want))
  // 1.9.22's rule (release2.ts fixFloat off): any move under the wage float
  // costs confidence, in proportion and capped
  if (!R2.fixFloat) {
    const under = belowReserve(state, move)
    club.budget += move
    state.releasedThisSeason = releasedSoFar(state) + move
    if (under > 0) {
      const reserve = Math.max(1, cashReserve(state))
      club.boardConfidence = Math.max(0, club.boardConfidence - Math.min(12, (under / reserve) * 14))
    }
    logDecision(state, 'dec.movedToTransferBudget', { amount: fmtMoney(move) }, true)
    return {
      ok: true,
      msg: under > 0
        ? t('finances.treasuryMovedDeep', { step: fmtMoney(move), balance: fmtMoney(club.balance), budget: fmtMoney(club.budget) })
        : t('finances.treasuryMoved', { step: fmtMoney(move), balance: fmtMoney(club.balance), budget: fmtMoney(club.budget) }),
    }
  }
  // read before the move: the outlook counts this move as spent
  const out = releaseOutlook(state, move)
  // the allowance rises; the cash leaves when a fee is paid (see releasedSoFar)
  club.budget += move
  state.releasedThisSeason = releasedSoFar(state) + move
  // THE BOARD MINDS THE RED, NOT THE FLOAT (Craig, 12 Dec, M12). Taking the
  // float down is the manager's call and costs nothing. Taking the accounts
  // into the red, today or by the season's end, costs confidence once, here,
  // in proportion to how deep against a season of wages, capped as before
  // (12): disquiet, not a sacking. The weekly debt bite (debtWeek) and
  // insolvency.ts still own what happens if the red becomes real.
  if (out.red > 0) {
    const yearWages = Math.max(1, cashReserve(state) - 4_000_000)
    club.boardConfidence = Math.max(0, club.boardConfidence - Math.min(12, 3 + (out.red / yearWages) * 18))
    state.news.push({
      id: state.nextId++, week: state.week, season: state.season, type: 'board', read: false,
      subject: tIn('en', 'news.treasuryRedSubj'),
      body: tIn('en', 'news.treasuryRed', { amount: fmtMoney(move), red: fmtMoney(out.red) }),
      k: 'news.treasuryRed', v: { amount: fmtMoney(move), red: fmtMoney(out.red) },
    })
  }
  logDecision(state, 'dec.movedToTransferBudget', { amount: fmtMoney(move) }, true)
  return {
    ok: true,
    msg: out.red > 0
      ? t('finances.treasuryMovedRed', { step: fmtMoney(move), budget: fmtMoney(club.budget), red: fmtMoney(out.red) })
      : t('finances.treasuryMoved', { step: fmtMoney(move), balance: fmtMoney(club.balance), budget: fmtMoney(club.budget) }),
  }
}

/**
 * ---- THE BOARD, WHILE THE CLUB IS OVERDRAWN ----
 *
 * v1.1.13 turned the reserve from a wall into a line: a manager may move the
 * whole balance into the transfer budget, and dipping under the reserve costs
 * board confidence once, at the moment he decides. The owner's answer to that
 * named the half that was still missing:
 *
 *   "if tou spend it all then yes - if you take the club into debt then the
 *    pressure is on to fix it and the board grows the longer is stays in debt."
 *
 * A one-off charge prices the DECISION. It does not price the CONSEQUENCE, and
 * the consequence is the interesting part: an overdrawn club is a boardroom
 * that gets less patient every week nobody fixes it. Without this, going into
 * the red costs you twelve points of confidence and then nothing at all, for
 * ever, which makes it a toll rather than a risk.
 *
 * HOW HARD IT BITES
 *
 *   It starts almost gently and does not stay that way. Week one in the red is
 *   a raised eyebrow; by the end of a season in the red it is most of a
 *   boardroom. That shape - patient at first, then not - is the whole point: a
 *   short overdraft to buy a player in January is a fair gamble, and living
 *   there is not.
 *
 *   Priced in the club's own money, like everything else in the ledger. Being
 *   £2m down on a £40m turnover is a cashflow wobble; being £2m down at Esher
 *   is the end. The bite scales with how deep the hole is against a week of
 *   upkeep, so the same story reads the same at both ends of the game.
 *
 *   NO FLOOR. terraceWeek deliberately cannot push a board through the danger
 *   zone, because a manager cannot directly control what the terraces think.
 *   This one can go all the way down, because he can: the money is his to fix,
 *   and insolvency.ts is waiting at the bottom if he does not.
 *
 *   It says so. Silent drains are the worst thing a management game does. The
 *   first week in the red files a letter, and so does every fourth week after
 *   it, and clearing the debt files the relief.
 */

/** The most confidence a single week in the red may take. */
const DEBT_MAX_WEEKLY = 3.5

/** How much of that a club is charged, per week overdrawn and per week of
 *  upkeep it is down. Small on purpose - the escalation does the work. */
const DEBT_BITE = 0.18

export function debtWeek(state: GameState): void {
  const club = state.clubs[state.userClubId]
  if (!club || state.unemployed) return
  const now = absWeek(state.season, state.week)

  if (club.balance >= 0) {
    // THE WARNING BEFORE THE RED (1.8.14). The first letter used to arrive on
    // the day the club went overdrawn. Now the finance director writes when
    // the money is falling and will be gone within about eight weeks at this
    // rate, at most once in twelve weeks - time to cut the bill or sell.
    const hist = state.finHist ?? []
    if (hist.length >= 5 && state.debtSince == null) {
      const burn = (hist[hist.length - 5].b - club.balance) / 4
      if (burn > 0 && club.balance / burn < 8 && (state.cashWarnAt == null || now - state.cashWarnAt >= 12)) {
        state.cashWarnAt = now
        const v = { amount: fmtMoney(club.balance), burn: fmtMoney(burn) }
        state.news.push({
          id: state.nextId++, week: state.week, season: state.season, type: 'board', read: false,
          subject: tIn('en', 'news.cashRunwaySubj'),
          body: tIn('en', 'news.cashRunway', v),
          k: 'news.cashRunway', v,
        })
      }
    }
    // OUT OF IT. The relief is filed only if there was something to be
    // relieved about - a club that has never been overdrawn says nothing.
    if (state.debtSince != null) {
      const weeks = Math.max(1, now - state.debtSince)
      state.debtSince = null
      state.news.push({
        id: state.nextId++, week: state.week, season: state.season, type: 'board', read: false,
        subject: tIn('en', 'news.debtClearedSubj'),
        body: tIn('en', 'news.debtCleared', { weeks }),
        k: 'news.debtCleared', v: { weeks },
      })
    }
    return
  }

  state.debtSince ??= now
  const weeks = now - state.debtSince + 1
  // How deep, in weeks of upkeep. A club that is one week's upkeep down is
  // barely overdrawn; one that is ten weeks down is in trouble whatever its
  // size.
  const upkeep = Math.max(1, operatingCost(state))
  const depth = Math.min(10, -club.balance / upkeep)
  // A BOARD READS THE TABLE AS WELL AS THE BANK (1.8.14): a side on course for
  // the finish it was asked for buys half the patience back
  const comp = state.comps[club.leagueId]
  const pos = leaguePos(comp?.table, club.id)
  const onCourse = pos > 0 && pos <= boardObjective(club.rep, comp?.table?.length ?? 14).pos
  const bite = Math.min(DEBT_MAX_WEEKLY, DEBT_BITE * weeks * (0.5 + depth / 4)) * (onCourse ? 0.5 : 1)
  club.boardConfidence = Math.max(0, club.boardConfidence - bite)

  if (weeks === 1 || weeks % 4 === 0) {
    const v = { weeks, amount: fmtMoney(-club.balance) }
    state.news.push({
      id: state.nextId++, week: state.week, season: state.season, type: 'board', read: false,
      subject: tIn('en', weeks === 1 ? 'news.debtOpenedSubj' : 'news.debtPressureSubj'),
      body: tIn('en', weeks === 1 ? 'news.debtOpened' : 'news.debtPressure', v),
      k: weeks === 1 ? 'news.debtOpened' : 'news.debtPressure', v,
    })
  }
}
