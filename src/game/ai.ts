import { cleanFee } from './bidstep'
import { starWage } from './stars'
import type { GameState, NewsItem, Player, TransferOffer } from './model'
import { proBlocksSigning } from './prochallenge'
import { MARQUEE_SLOTS, capBill, capWage } from './cap'
import { t, tIn, type Vars } from './i18n'
import { userCap, userWageBudget } from './grants'
import {absWeek, contractYear, pledgeDue, addGrudge, fmtMoney, fmtWage, isMyClub } from './model'
import { aiPayRate, aiWageRooms } from './aiecon'
import { rivalsOf } from './rivalries'
import { interestPremium, transferInterest } from './interest'
import { playerWage } from './attributes'
import { clamp, hashString, mulberry32, pick, type Rng } from './rng'
import { book } from './books'
import { agentTermsLift, talkPremium, unsettledFee, unsettledTerms } from './recruit'
import { chooseBetween, liveRivalBid, openRivalBid, rivalBidLine, rivalBidWon } from './rivalbids'
import { noteBlocked } from './arcbook'
import { requestLocked } from './handshake'
import { bidRefused, flattered } from './fallout'
import { saleAgreedFelt } from './restless'
import { isDeadlineWeek, nextOpening, nextWeek, openDate, windowOpen } from './window'

import { FREE_RESALE, INK_WEEKS, SQUAD_LIMIT, askingPrice, embargoed, seniorsOf, freeDeal, pendingDeal, promisedElsewhere, squadFull, needFactor } from './transferRules'

import { executeTransfer, realMoney } from './transfer'
import { hoardRefuses, topU21, topU21At } from './hoard'

/** ONE CLUB CANNOT HAVE THEM ALL (1.9.21, hoard.ts): one of the world's best
 *  under-21s may turn down a club that already holds some of them, more
 *  likely the more it holds (owner 11 Dec: a chance, not a hard rule). */
const hoardNo = (state: GameState, p: Player): { ok: false; msg: string } | null => {
  const top = topU21(state)
  return hoardRefuses(state, state.userClubId, p, top)
    ? { ok: false, msg: t('reply.hoardProspect', { name: p.name, n: topU21At(state, state.userClubId, top) }) } : null
}
import { aiShoppingTarget } from './aishop'

export { capWage, capBill } from './cap'
export { executeTransfer } from './transfer'
export { embargoed, pendingDeal, askingPrice, INK_WEEKS, SQUAD_LIMIT, squadFull, seniorsOf } from './transferRules'

/** "The squad is full", said so the count adds up (1.9.6). A senior moved
 *  down to the academy still takes a senior place (transferRules seniorsOf),
 *  but the Squad screen lists him under the academy, so a French manager with
 *  45 in his first team was told 46 was the limit and could not see why. When
 *  any are counted that way, the message says how many. */
export function squadFullMsg(state: GameState, club: { players: number[] }): string {
  const d = club.players.filter(id => { const p = state.players[id]; return !!p?.acad && !!p.demoted }).length
  return d ? t('reply.squadFullDemoted', { n: seniorsOf(state, club), d }) : t('reply.squadFull')
}

// ------------------------------------------------------------------
// Transfer market
// ------------------------------------------------------------------

/** The refusal a nonsense figure gets, in words a player can read. */
const notAFigure = () => ({ ok: false as const, msg: t('reply.notAFigure') })
/** NO DESK, NO DEALS (1.9.4 audit). Out of work, userClubId still names the
 *  club that let him go, and a player's page is a world screen the app leaves
 *  open: every door below signed, bought, renewed and pre-agreed for the old
 *  club on its money. The engine refuses, whichever screen asks. */
const noDesk = () => ({ ok: false as const, msg: t('reply.noDesk') })

/**
 * The division's weekly wage ceiling, or null where there is none.
 *
 * Read straight off the state rather than through game/cap.ts, because that
 * module reads capBill() from here and importing it back would be a cycle. The
 * ceiling itself is measured and stored there; this is only the lookup.
 */
function capOf(state: GameState, clubId: string): number | null {
  const lg = state.clubs[clubId]?.leagueId
  const cap = lg ? state.caps?.[lg] : null
  // userCap is the till's one adjustment (v1.1.0, grants.ts) - shared with
  // capPosition so the negotiating table and the Finances bar read the same
  // ceiling for a Charter or an injection's wage allowance, and the AI's own
  // law never moves
  return userCap(state, clubId, typeof cap === 'number' && Number.isFinite(cap) && cap > 0 ? cap : null)
}

/** Would this weekly wage break the cap? The sentence to show, or null. */
export function capBreak(state: GameState, clubId: string, wage: number, replacing = 0, marqueeOpen: boolean | 'none' = true): string | null {
  const cap = capOf(state, clubId)
  if (cap == null) return null
  const club = state.clubs[clubId]
  const after = capBill(state, club) - replacing + wage
  if (after <= cap) return null
  // only point at the marquee door when it is actually open, and not at all
  // for a deal that cannot use one (a loan: the man is not the club's to name)
  const k = marqueeOpen === 'none' ? 'reply.overCapPlain' : marqueeOpen ? 'reply.overCap' : 'reply.overCapNoMarquee'
  return t(k, { over: fmtMoney(after - cap), cap: fmtMoney(cap) })
}

/**
 * THE TRANSFER WINDOW, ONE RULE FOR EVERYBODY (1.8.1).
 *
 * Permanent signings for a fee are what it governs, as it is in the real
 * game. A clubless man can be signed whenever (there is no registration to
 * transfer), a development loan is a different door, a medical joker is the
 * league's own exception, and a pre-contract is an agreement for the summer
 * rather than a move today. The weeks themselves live in window.ts (1.8.12:
 * the summer window from the close season to early October, and January).
 */
export { windowOpen }

/** The refusal a shut window gives, naming when it opens again. */
export function windowShut(state: GameState): string {
  return t(nextOpening(state.week) === 'january' ? 'reply.windowShut' : 'reply.windowShutSummer', openDate(state))
}

/** What an AI club bids for one of the user's men. A listed man or one who
 *  has asked to leave comes in near value; anybody else at a premium, drawn,
 *  less the same graded slice for a low mood that askingPrice takes
 *  (recruit.ts unsettledFee). The draw is only taken on that last branch, as
 *  it always was, so the shared rng sequence is unchanged. */
export function aiBidFee(p: Player, rng: () => number, deadline: boolean): number {
  const f = p.transferListed ? 0.95 : (p.wantsOut ?? 0) > 0 ? 1.05 : (1.2 + rng() * 0.4) * unsettledFee(p)
  return Math.round((p.value * f * (deadline ? 1.15 : 1)) / 10_000) * 10_000
}

/**
 * How badly does his club want him off the wage bill, and why?
 *
 * Asked because of a live report: "trying to haggle with a team for a signing but
 * they keep saying asking price. Would they ever accept under?" They would not,
 * in any meaningful sense. The accept threshold was `counterPrice - 50_000` - a
 * FLAT fifty grand, whatever the size of the deal. That is 2.5% off a two-million
 * bid and 0.25% off a twenty-million one, so haggling was theatre.
 *
 * Circumstances did feed into the ASKING price already (transfer-listed knocked
 * 20% off, a miserable player 15%), but nothing fed into what a club would
 * SETTLE for. A man rotting in the reserves in the last year of his contract cost
 * the same to prise out as a happy first-choice starter.
 *
 * So: a discount a selling club will actually take, built from the things that
 * genuinely weaken a seller's hand, and REPORTED so haggling is informed rather
 * than a guessing game. The base case - a wanted man, playing, under contract, at
 * a solvent club - still gets you nothing off, which is what keeps the market and
 * the salary cap where they were calibrated.
 */
interface Willingness {
  /** fraction off the asking price the club would accept, 0 to MAX_HAGGLE */
  discount: number
  /** fraction ON TOP of the asking price before they will even nod (owner,
   *  v1.1.3: "signing players from the same league should be tricky as its a
   *  competitive edge"). Selling abroad loses a player; selling inside your
   *  own league arms the club you meet twice a season, and a derby rival is
   *  the club whose fans you answer to. So a same-league buyer pays over the
   *  odds and a derby rival pays silly money - the discount reasons still
   *  apply (a club in the red is in the red whoever is asking), which is why
   *  this is a separate term rather than a clamp on the discount. */
  premium: number
  /** why, in the READER's language, most persuasive first: a key and the vars
   *  it needs, because the player profile renders these straight to the screen
   *  and an English string here is an English line on a French page */
  reasons: { k: string; v?: Vars }[]
}

/** The most any club will ever come down, however desperate. A club that would
 *  take a third off is a club giving players away, and the squad you could
 *  assemble on those terms is not the squad the cap was balanced against. */
export const MAX_HAGGLE = 0.3

export function sellerWillingness(state: GameState, p: Player): Willingness {
  const club = p.clubId ? state.clubs[p.clubId] : null
  if (!club) return { discount: 0, premium: 0, reasons: [] }
  let d = 0
  const reasons: { k: string; v?: Vars }[] = []

  // OUT OF CONTRACT is the strongest hand a buyer has: lose him in the summer
  // and they get nothing at all, so a fee now is a fee they nearly lost.
  const yearsLeft = (p.contractEnds ?? state.season) - state.season
  if (yearsLeft <= 0) { d += 0.18; reasons.push({ k: 'player.sellOutOfContract' }) }
  else if (yearsLeft === 1) { d += 0.07; reasons.push({ k: 'player.sellYearLeft' }) }

  // NOT PLAYING. Compared with the rest of the senior squad rather than an
  // absolute, because a bit-part player at Toulouse still plays more rugby than
  // a starter in the Championship.
  const mins = p.stats.mins ?? 0
  const squad = club.players.map(id => state.players[id]).filter(x => x && !x.youth)
  const played = squad.map(x => x!.stats.mins ?? 0).sort((a, b) => b - a)
  const median = played.length ? played[Math.floor(played.length / 2)] : 0
  if (median > 200 && mins < median * 0.4) {
    d += 0.09
    reasons.push({ k: 'player.sellBarelyPlayed' })
  }

  // HE WANTS OUT, or at least is not enjoying himself
  if (p.transferListed) { d += 0.06; reasons.push({ k: 'player.sellListed' }) }
  if (p.morale <= 3.5) { d += 0.06; reasons.push({ k: 'player.sellUnhappy' }) }

  // THE CLUB NEEDS THE MONEY. A club in the red will take a deal it would
  // otherwise refuse, which is the oldest transfer-market truth there is.
  if (club.balance < 0) { d += 0.08; reasons.push({ k: 'player.sellInRed', v: { club: club.short } }) }

  // THEY HAVE PLENTY MORE. Three better men in his position and he is surplus.
  const better = squad.filter(x => x!.id !== p.id && x!.pos === p.pos && x!.ca >= p.ca).length
  if (better >= 3) { d += 0.06; reasons.push({ k: 'player.sellStocked' }) }

  // AN AGEING ASSET is worth less to them next year than this year
  if (p.age >= 33) { d += 0.05; reasons.push({ k: 'player.sellAgeing' }) }

  // SELLING INSIDE THE LEAGUE ARMS A RIVAL. This is the buyer's problem, not
  // the seller's - the discounts above are about the seller's own position and
  // stand whoever is asking - so it is a premium on top rather than a smaller
  // discount: a club in the red still needs the money, it just wants more of
  // it from a club it has to beat in April. A derby rival dearer again,
  // because that sale is the one the fans never forgive.
  let premium = 0
  const buyer = state.clubs[state.userClubId]
  if (buyer && club.id !== buyer.id && club.leagueId === buyer.leagueId) {
    premium = rivalsOf(club.id).includes(buyer.id) ? 0.35 : 0.2
  }

  return { discount: Math.min(MAX_HAGGLE, d), premium, reasons }
}

/** The lowest fee his club would shake hands on. Can sit ABOVE the asking
 *  price: a same-league buyer pays the rival premium on top of whatever the
 *  seller's own weaknesses take off (v1.1.3). */
export function floorPrice(state: GameState, p: Player): number {
  const ask = askingPrice(state, p)
  const { discount, premium } = sellerWillingness(state, p)
  // still rounded to a clean figure, because a counter of £1,847,300 reads like
  // a spreadsheet rather than a negotiation
  // sized to the fee (1.9.16, bidstep.ts): 50k rounding put a 30k man's floor above his ask
  return cleanFee(ask * (1 + premium - discount))
}

/** Weekly AI transfer activity + bids for user players. */
export function aiTransfers(state: GameState, rng: Rng) {
  const clubs = Object.values(state.clubs)

  // squad-building intent. Real moves happen in the windows (window.ts), and
  // deadline week is the busiest of all. Outside them the clubs still look
  // (the draws are taken as they always were, so the week's stream is the
  // same) but nothing is signed: the window is everybody's rule (1.8.12).
  const deadline = isDeadlineWeek(state.week)
  const window = windowOpen(state.week)
  // a bid on the manager's desk is answered in the week after the settle, so
  // it is made only when that week is a window week, and the frenzy comes the
  // settle before deadline week
  const bidNext = windowOpen(nextWeek(state.week))
  const bidDeadline = isDeadlineWeek(nextWeek(state.week))
  for (let k = 0; k < (deadline ? 5 : 2); k++) {
    if (rng() > (deadline ? 0.6 : window ? 0.35 : 0.1)) continue
    const buyer = pick(rng, clubs)
    // an embargo is the league's sanction on every club it lands on, not only
    // the manager's: an AI club serving one used to go on buying regardless
    if (buyer.id === state.userClubId || buyer.budget < 800_000 || embargoed(state, buyer.id)) continue
    // the choosing is aiShoppingTarget's, and it draws nothing: the scouting
    // report (recruit.ts) asks the same question to say who really wants whom
    const shop = aiShoppingTarget(state, buyer)
    if (!shop) continue
    const { intent, target: p } = shop
    if (p && rng() < (intent === 'allin' ? 0.75 : 0.6) && window) executeTransfer(state, p, buyer.id, askingPrice(state, p))
  }

  // unsettled/listed players move - mostly in the windows
  for (let k = 0; k < 2; k++) {
    if (rng() > (window ? 0.35 : 0.12)) continue
    const buyer = pick(rng, clubs)
    if (buyer.id === state.userClubId || buyer.budget < 200_000 || embargoed(state, buyer.id)) continue
    const targets = Object.values(state.players).filter(p =>
      p.clubId && p.clubId !== buyer.id && p.clubId !== state.userClubId &&
      !p.loanFrom && !p.retiring &&
      // a summer clear-out listing is for the manager to answer (rivalbids.ts
      // aiSummerMarket), not a new supply for this loop: it stays the market
      // it was, so the AI economy and the title race read as they did
      ((p.transferListed && !p.clearOut) || p.morale < 4 || p.contractEnds <= state.season) &&
      !promisedElsewhere(state, p.id) && // (1.8.14, as above; 1.8.15 agreed deals too)
      p.ca >= 62 && p.ca <= buyer.rep + 12 && askingPrice(state, p) <= buyer.budget)
    if (!targets.length) continue
    const p = pick(rng, targets)
    const fee = askingPrice(state, p)
    const seller = state.clubs[p.clubId!]
    if (seller && rng() < 0.75 && window) executeTransfer(state, p, buyer.id, fee)
  }

  // AI bids for user players: a trickle in normal weeks, a feeding frenzy
  // on deadline day - several bids can land at once, at panic premiums
  //
  // NOBODY BIDS THROUGH A SACKED MANAGER. state.userClubId still names the old
  // club after a dismissal, so this loop went on putting offers for his former
  // players on his desk - and sackManager empties the inbox precisely because
  // answering one from a new desk sold another club's player.
  // THE SAME INTEREST, IN THE WEEKS IT CAN LAND (1.8.12). A trickle of one
  // try a week across 48 weeks became one try a week across the thirteen
  // window weeks, and bids for the manager's men fell by two thirds (62 from
  // 172 across three careers). Three tries in a window week put the season's
  // bid count back where it was, gathered where a real one gathers; the shut
  // weeks keep their single draw, so their stream is unchanged.
  for (let k = 0; !state.unemployed && k < (bidDeadline ? 3 : bidNext ? 3 : 1); k++) {
    if (rng() > (bidDeadline ? 0.55 : 0.3)) continue
    const user = state.clubs[state.userClubId]
    const squad = user.players.map(id => state.players[id]).filter(Boolean)
    const wanted = squad.filter(p => !p.loanFrom).filter(p => p.transferListed || p.morale <= 4 ||
      // a handed-in transfer request is a flare over the training ground:
      // every agent in the league knows he is gettable (gametime.ts, 17A)
      (p.wantsOut ?? 0) > 0 ||
      ((p.wantsDeal ?? 0) > 0 && state.week - (p.wantsDeal ?? 0) >= 4 && rng() < 0.3) ||
      (p.ca >= 82 && rng() < (p.pers === 'Ambitious' || p.pers === 'Mercenary' ? 0.4 : 0.2)))
    if (!wanted.length) continue
    const p = pick(rng, wanted)
    if (state.offers.some(o => o.playerId === p.id && o.status === 'pending')) continue
    // THE INK IS STILL WET. Nobody bids for a man the manager signed less
    // than INK_WEEKS ago: signing free agents and selling them on at once
    // cleared about £22M a season (1.8.4 exploit hunt, E1/E2). Read after
    // the pick, so the draws are the ones they were.
    if (p.joinedAt != null && absWeek(state.season, state.week) - p.joinedAt < INK_WEEKS) continue
    const bidders = clubs.filter(c => c.id !== user.id && c.rep >= user.rep - 15 && c.budget >= p.value * 0.8)
    if (!bidders.length) continue
    const bidder = pick(rng, bidders)
    // a transfer request costs the seller the premium: the buyer knows the
    // player wants it, so the bid comes in near value rather than over it. A
    // low mood alone takes the same graded slice off as the asking price does
    // (unsettledFee); the rng draw is unchanged
    const fee = Math.round(aiBidFee(p, rng, bidDeadline) * (freeDeal(state, p) ? FREE_RESALE : 1) * needFactor(state, bidder.id, p) / 10_000) * 10_000
    // A BID LANDS WHENEVER IT IS MADE (1.8.15). It used to be drawn and held in
    // a week it could not be accepted; an accepted bid outside a window is now
    // an agreed sale that completes when the window opens (pendingDeals).
    if (promisedElsewhere(state, p.id)) continue
    const offerId = state.nextId++
    state.offers.push({
      id: offerId, playerId: p.id, fromClubId: bidder.id, toClubId: user.id,
      fee, week: state.week, forUser: true, status: 'pending',
    })
    state.news.push({
      id: state.nextId++, week: state.week, season: state.season, type: 'transfer', read: false,
      subject: bidDeadline ? `Deadline-day bid: ${p.name}` : `Bid received: ${p.name}`,
      body: bidDeadline
        ? `${bidder.name} have come in late for ${p.name} - ${fmtMoney(fee)}, and the panic premium is baked in. The window shuts within days, and the offer dies with it.`
        : `${bidder.name} have tabled a bid of ${fmtMoney(fee)} for ${p.name}. The offer will not stay open for long.`,
      k: bidDeadline ? 'news.bidDeadline' : 'news.bidIn',
      v: { player: p.name, bidder: bidder.name, fee: fmtMoney(fee) },
      playerId: p.id, offerId,
    })
  }

  // THE BIDDING WAR (18C, from the competitor assessment: their live
  // bidding is a monetisation loop, but the kernel - watching the price
  // climb while you hold the ball - is real drama). A pending bid for one
  // of the user's players can be topped by a rival before it is answered:
  // the new club takes over the offer at 8 to 15 percent more, at most
  // three raises, and the ousted bidder can rejoin next week if the money
  // is still there. Selling becomes as dramatic as buying.
  for (const o of state.offers) {
    if (!o.forUser || o.status !== 'pending') continue
    if ((o.raises ?? 0) >= 3) continue
    if (state.week - o.week < 1) continue // the opening bid gets its week on the table
    if (rng() > 0.3) continue
    const p = state.players[o.playerId]
    const user = state.clubs[state.userClubId]
    if (!p || !user) continue
    // the budget test is deliberately soft: stated transfer budgets in this
    // economy sit well under marquee fees (the top budget in a fresh world is
    // 6.5m against 9m stars), and the original bid generator already prices
    // at 1.2 to 1.6 times value - a club that wants a war finds the money
    const rivals = clubs.filter(c => c.id !== user.id && c.id !== o.fromClubId &&
      c.rep >= user.rep - 15 && c.budget >= o.fee * 0.25)
    if (!rivals.length) continue
    const rival = pick(rng, rivals)
    // the raise is drawn either way; the market only moves while it is open
    const raised = Math.round((o.fee * (1.08 + rng() * 0.07)) / 10_000) * 10_000
    if (!bidNext) continue
    const ousted = state.clubs[o.fromClubId]?.name ?? 'the first bidder'
    o.fromClubId = rival.id
    o.fee = raised
    o.week = state.week
    o.raises = (o.raises ?? 0) + 1
    o.countered = false // a fresh bidder can still be haggled once
    state.news.push({
      id: state.nextId++, week: state.week, season: state.season, type: 'transfer', read: false,
      subject: `Bidding war: ${rival.short} top the offer for ${p.name}`,
      body: `${rival.name} have gazumped ${ousted}: the bid on your desk for ${p.name} now reads ${fmtMoney(o.fee)}${(o.raises ?? 0) >= 3 ? ', and that is the market done bidding - answer it' : '. Hold your nerve and the price may climb again; wait too long and the window does what windows do'}. Respond from the Transfers screen.`,
      k: 'news.biddingWar',
      v: {
        player: p.name, rival: rival.name, short: rival.short, ousted, fee: fmtMoney(o.fee),
        tail_k: (o.raises ?? 0) >= 3 ? 'news.bidDone' : 'news.bidMore',
      },
      playerId: p.id, offerId: o.id,
    })
  }

  // expire stale offers
  for (const o of state.offers) {
    if (o.status === 'pending' && state.week - o.week >= 2) o.status = 'rejected'
  }
  // the window slamming shut kills every open bid on your players: deadline
  // week is settled, and the next week is shut
  if (isDeadlineWeek(state.week)) {
    const lapsed = state.offers.filter(o => o.status === 'pending' && o.forUser)
    for (const o of lapsed) o.status = 'rejected'
    if (lapsed.length) {
      const names = lapsed.map(o => state.players[o.playerId]?.name).filter(Boolean).join(', ')
      state.news.push({
        id: state.nextId++, week: state.week, season: state.season, type: 'transfer', read: false,
        subject: `Window shut - ${lapsed.length === 1 ? 'an offer lapses' : `${lapsed.length} offers lapse`}`,
        body: `The transfer window has closed and every unanswered bid is void. Offers for ${names} are off the table until it reopens.`,
        k: 'news.offersLapse', v: { n: lapsed.length, names },
      })
    }
  }
  if (state.offers.length > 30) state.offers = state.offers.slice(-30)
}

/** User bids for a player: returns a result message; executes if accepted. */
/** The wage the player's camp opens personal terms at. */
export function personalTermsDemand(state: GameState, p: Player): number {
  const user = state.clubs[state.userClubId]
  const seller = p.clubId ? state.clubs[p.clubId] : null
  // A step down costs 20% on top. A REAL step down - past the point where most
  // men stop taking the call - costs more again, and a mercenary charges most
  // of all, because the wage is the entire reason he is willing (interest.ts).
  const step = seller && user.rep < seller.rep ? 1.2 : 1
  // THE SCOUTING REPORT'S TWO CONSEQUENCES (recruit.ts): a camp with another
  // club to point at opens higher, genuine or not, and his agent's memory of
  // your dealings with their clients moves the number both ways. An unsettled
  // man drops the premium and asks for less (recruit.ts unsettledTerms)
  return Math.round(Math.max(playerWage(p.ca, p.age), starWage(p, state.season)) * step * interestPremium(state, p) * talkPremium(state, p) * agentTermsLift(state, p) * unsettledTerms(p))
}

/**
 * HOW LONG A BOUGHT MAN SIGNS FOR (1.9.18). A player, 2 Dec 2026: "Concernant
 * les contrats des joueurs achetés, pas de possibilité de choisir le nombre
 * d'années (comme pour les joueurs libres ou prolongations)". Every bought man
 * signed the length transfer.ts gave him: three seasons under thirty, two from
 * thirty on. That is still what he asks for, and what a one-tap bid signs; the
 * terms sheet now offers the same one, two or three as a free agent's and a
 * renewal's, and a length he would not have chosen costs 6% a year, exactly as
 * it does there (renewalDemandFor).
 */
export function buyTerm(p: Player): 1 | 2 | 3 {
  return p.age < 30 ? 3 : 2
}

/** What his camp opens at for a deal of this length. */
export function buyTermsDemand(state: GameState, p: Player, years: number): number {
  const base = personalTermsDemand(state, p)
  const f = 1 + 0.06 * Math.abs(years - buyTerm(p))
  return Math.max(Math.round((base * f) / 50) * 50, base)
}

/** Stage 1 of the 8D bid flow: agree the FEE only - nothing is signed
 *  until personal terms are done. */
export function agreeFee(state: GameState, playerId: number, fee: number): { ok: boolean; msg: string; counter?: number } {
  if (!realMoney(fee)) return notAFigure()
  if (state.unemployed) return noDesk()
  if (proBlocksSigning(state)) return { ok: false, msg: t('reply.proAcademy') } // Pro: Academy Only (prochallenge.ts)
  const p = state.players[playerId]
  const user = state.clubs[state.userClubId]
  if (!p || !p.clubId) return { ok: false, msg: t('reply.playerUnavailable') }
  if (p.clubId === user.id) return { ok: false, msg: t('reply.alreadyYours') }
  // a man on loan is not the borrower's to sell: the fee went to them and he
  // still went home to his own club at the rollover
  if (p.loanFrom) return { ok: false, msg: t('reply.onLoanParent') }
  { const no = hoardNo(state, p); if (no) return no }
  // OUTSIDE THE WINDOW A FEE CAN STILL BE AGREED (1.8.15): the move waits for
  // the window, and the money with it (signOnTerms, settlePendingDeals)
  if (pendingDeal(state, p.id)) return { ok: false, msg: t('reply.dealAlreadyAgreed', { name: p.name }) }
  if (fee > user.budget) return { ok: false, msg: t('reply.bidOverBudget') }
  // AN EMBARGO SHUTS THE FIRST DOOR TOO (1.8.5 career QA). Stage 2 refuses
  // every signing under one, but a fee could still be agreed here, which
  // opened a rival bid (rivalbids.ts) the manager could never answer: the
  // rival signed the man and the news said "you never put terms to him".
  if (embargoed(state, user.id)) { noteBlocked(state, p.id, 'emb'); return { ok: false, msg: t('reply.embargoSign') } }
  const ask = askingPrice(state, p)
  const seller = state.clubs[p.clubId]
  // THE INK IS STILL WET (user: "i just sold this player - i shouldn't
  // really be able to buy them back within 6 months... i can offer but it
  // should rarely be accepted as the club have invested in this player").
  // A club that just paid a fee and built plans around a man does not flip
  // him for his market price half a season later. While the arrival is fresh
  // the only door is an offer too big to argue with - double the ask - and
  // the refusal says so. joinedAt is stamped by the transfer executor;
  // players who moved before the stamp existed carry no gate.
  {
    const now = absWeek(state.season, state.week)
    const weeksIn = p.joinedAt != null ? now - p.joinedAt : null
    if (weeksIn != null && weeksIn < 22 && fee < ask * 2) {
      const door = cleanFee(ask * 2)
      return {
        ok: false,
        msg: t('reply.tooSoonToSell', { club: seller.short, name: p.name, n: weeksIn, ago_k: weeksIn < 2 ? 'reply.agoDays' : 'reply.agoWeeks', door: fmtMoney(door) }),
      }
    }
  }
  // WHAT WILL THEY ACTUALLY TAKE?
  //
  // This used to be `counterPrice - 50_000`, a flat fifty grand off whatever the
  // asking price was - 2.5% of a two-million deal and 0.25% of a twenty-million
  // one. Haggling could not work because there was nothing to haggle over, and a
  // man rotting in the reserves out of contract cost the same as a happy starter.
  //
  // Now the floor comes from the seller's actual position (sellerWillingness),
  // and the reasons are quoted back so a rejection teaches you something. A club
  // with no reason to sell still holds out for the full ask, which is what keeps
  // the market where the salary cap was calibrated against it.
  const { discount, premium, reasons } = sellerWillingness(state, p)
  const floor = floorPrice(state, p)
  // the counter sits between the floor and the ask: they will not open at their
  // own worst price, but they will not pretend the floor does not exist either
  const counterPrice = Math.max(floor, cleanFee(floor + (ask - floor) * 0.45))
  if (fee >= floor) {
    // THE SAME CALL THE INTERESTED FILTER MAKES (interest.ts). It used to be
    // spelled out here and nowhere else, which made it invisible: the only way
    // to learn that a man would not drop this far was to bid for him and lose
    // a week. The Transfer Centre asks the same function now, so the chip and
    // the negotiating table cannot disagree.
    if (transferInterest(state, p) === 'no') {
      return { ok: false, msg: t('reply.wontDropDown', { club: seller.short, name: p.name }) }
    }
    const under = ask - fee
    const agreed = under >= 50_000
      ? t('reply.feeAgreedUnder', { fee: fmtMoney(fee), under: fmtMoney(under), name: p.name })
      : t('reply.feeAgreed', { fee: fmtMoney(fee), name: p.name })
    // ANOTHER CLUB MAY HAVE AGREED THE SAME FEE (rivalbids.ts, 1.8.5): the
    // player then weighs both offers, and the manager is told who and what
    const rb = openRivalBid(state, p, fee)
    if (!rb) return { ok: true, msg: agreed }
    const line = rivalBidLine(state, rb)
    return { ok: true, msg: `${agreed} ${t(line.k, line.v)}` }
  }
  // A near miss names the number that would do it, and says what is weakening
  // their hand, so the next bid is judgement rather than guesswork.
  // (reasons[0] is a {k, v} pair for the translator - interpolating it raw
  // printed "[object Object]" into real rejections until v1.1.3. Found while
  // adding the rival premium; the probe that catches it now lives in
  // haggleprobe.)
  const whyText = reasons.length ? t(reasons[0].k, reasons[0].v) : ''
  const why = whyText ? ` ${t('reply.openToLess', { why: whyText })}` : ''
  // the rival premium is the one thing a rejection must always teach, because
  // the number it produces (a floor ABOVE the ask) reads as a bug until the
  // reason is on the page
  const rivalWhy = premium > 0
    ? ` ${t(premium >= 0.35 ? 'player.sellRival' : 'player.sellSameLeague', { club: seller.short })}`
    : ''
  if (fee >= floor * 0.8) {
    return {
      ok: false,
      msg: t('reply.rejectCounter', { club: seller.short, fee: fmtMoney(fee), counter: fmtMoney(counterPrice), tail: `${rivalWhy}${why}` }),
      counter: counterPrice,
    }
  }
  return {
    ok: false,
    msg: discount > 0 && premium === 0
      ? t('reply.rejectListen', { club: seller.short, ask: fmtMoney(ask), why: whyText })
      : premium > 0
        ? t('reply.rejectRival', { club: seller.short, tail: rivalWhy, floor: fmtMoney(floor) })
        : t('reply.rejectFlat', { club: seller.short, name: p.name, ask: fmtMoney(ask) }),
  }
}

/** Stage 2: personal terms. A signing bonus and a first-team promise both
 *  soften the wage his camp will take - the promise is a real pledge and
 *  he will hold you to it. */
export function signOnTerms(state: GameState, playerId: number, fee: number, wage: number, signOn: number, promiseMinutes: boolean, asMarquee = false, completing = false, years?: number): { ok: boolean; msg: string } {
  if (!realMoney(fee, wage, signOn)) return notAFigure()
  if (state.unemployed) return noDesk()
  if (proBlocksSigning(state)) return { ok: false, msg: t('reply.proAcademy') } // Pro: Academy Only (prochallenge.ts)
  const p = state.players[playerId]
  const user = state.clubs[state.userClubId]
  if (!p || !p.clubId) return { ok: false, msg: t('reply.playerUnavailable') }
  if (p.loanFrom) return { ok: false, msg: t('reply.onLoanParent') } // as in agreeFee
  // A SHUT WINDOW DEFERS THE MOVE, IT DOES NOT REFUSE IT (1.8.15). Every
  // check below still runs today; the terms are kept, and the deal completes
  // on the Monday the window opens if it can still be afforded then
  // (settlePendingDeals). `completing` is that Monday's call: the camp and any
  // rival already had their say when the terms were agreed.
  const later = !windowOpen(state.week) && !completing
  if (!completing && pendingDeal(state, p.id)) return { ok: false, msg: t('reply.dealAlreadyAgreed', { name: p.name }) }
  if (!completing) { const no = hoardNo(state, p); if (no) return no }
  const seller = state.clubs[p.clubId]
  // THE INK IS STILL WET, CHECKED AGAIN (owner, v1.1.3: "if a club signs a
  // player and the player tries to buy for their club the bid should be
  // rejected as theyve just signed him"). agreeFee runs this gate at stage 1,
  // but stage 2 is a separate call and the world can move between them - and
  // the fuzz probes call signOnTerms directly, with no stage 1 at all. A man
  // who arrived at his club within the half-season is not completed on any
  // terms short of the same too-big-to-argue-with door stage 1 quotes; without
  // this, a transfer that would be refused at the fee stage completes cleanly
  // if you only ever ask about wages.
  {
    const now = absWeek(state.season, state.week)
    const weeksIn = p.joinedAt != null ? now - p.joinedAt : null
    if (!completing && weeksIn != null && weeksIn < 22 && fee < askingPrice(state, p) * 2) {
      return { ok: false, msg: t('reply.inkWetTerms', { club: seller.short, name: p.name }) }
    }
  }
  if (fee + signOn > user.budget) return { ok: false, msg: t('reply.feeBonusOverBudget') }
  if (squadFull(state, user)) return { ok: false, msg: squadFullMsg(state, user) }
  if (embargoed(state, user.id)) {
    noteBlocked(state, p.id, 'emb')
    return { ok: false, msg: t('reply.embargoSign') }
  }
  // NAMED A MARQUEE MAN AT THE TABLE (owner, v1.2.8: the cap refusal said
  // "name him a marquee player" about a man who was not yet his to name).
  // With a slot free his wage sits outside the cap from the day he signs;
  // with none free the refusal says so instead of pointing at a door that
  // is not there.
  // a marquee man who has been sold or has retired gives his slot back
  // (1.6.3: the id stayed in the list for ever, scripts/qa/exploit.ts)
  user.marquee = (user.marquee ?? []).filter(id => state.players[id]?.clubId === user.id)
  const marqueeSlots = MARQUEE_SLOTS - user.marquee.length
  const capMsg = asMarquee && marqueeSlots > 0 ? null : capBreak(state, user.id, wage, 0, marqueeSlots > 0)
  // the season's tally of men the cap kept out, for the board's letter (repute.ts)
  if (capMsg) { noteBlocked(state, p.id, 'cap'); return { ok: false, msg: capMsg } }
  // the length on the table: his own choice unless the manager named one
  const term = years === 1 || years === 2 || years === 3 ? years : buyTerm(p)
  const demand = buyTermsDemand(state, p, term)
  const squadWages = capBill(state, user)
  if (squadWages + wage > userWageBudget(state, user)) {
    return { ok: false, msg: t('reply.wagesBreakBudget', { wage: fmtWage(wage) }) }
  }
  const sweet = signOn >= demand * 8 ? 0.06 : signOn >= demand * 4 ? 0.03 : 0
  const floor = Math.round(demand * (1 - sweet - (promiseMinutes ? 0.05 : 0)))
  if (!completing && wage < floor) {
    return {
      ok: false,
      msg: t('reply.campShakeHeads', { name: p.name, demand: fmtWage(demand), floor: fmtWage(floor), tail_k: signOn > 0 || promiseMinutes ? 'reply.campTailExtras' : 'reply.campTailBonus' }),
    }
  }
  // A RIVAL AT THE TABLE (rivalbids.ts, 1.8.5). He weighs both offers; if
  // theirs is better the manager can still improve his own this week
  const rb = completing ? null : liveRivalBid(state, p.id)
  let beat: ReturnType<typeof chooseBetween> | null = null
  if (rb) {
    rb.mine = { wage, signOn, promise: promiseMinutes }
    const choice = chooseBetween(state, p, rb, rb.mine)
    if (!choice.mine) {
      const rival = state.clubs[rb.clubId]
      return { ok: false, msg: t('reply.rivalBidPrefers', { name: p.name, club: rival?.short ?? '', wage: fmtWage(rb.wage), why_k: choice.why.k, ...choice.why.v }) }
    }
    beat = choice
  }
  if (later) {
    ;(state.pendingDeals ??= []).push({
      id: state.nextId++, kind: 'buy', playerId: p.id, clubId: p.clubId, myClubId: user.id,
      fee, wage, signOn, promise: promiseMinutes, marquee: asMarquee, years: term, season: state.season, week: state.week,
    })
    return { ok: true, msg: t('reply.dealAgreedBuy', { name: p.name, fee: fmtMoney(fee), ...openDate(state) }) }
  }
  executeTransfer(state, p, user.id, fee)
  if (rb && beat) rivalBidWon(state, p, rb, beat.why)
  p.wage = wage
  // executeTransfer signs him for buyTerm; the length agreed at the table stands
  p.contractEnds = state.season + term
  user.balance -= signOn
  // the bonus is transfer money: the check above was `fee + signOn <= budget`,
  // and only the fee came off it, so a large bonus was paid from the bank
  // while the budget carried on as if it had never been spent
  user.budget = Math.max(0, user.budget - signOn)
  book(state, 'buys', -signOn)
  if (asMarquee && marqueeSlots > 0) user.marquee = [...(user.marquee ?? []), p.id]
  if (promiseMinutes) {
    ;(state.pledges ??= []).push({
      playerId: p.id, kind: 'plans', week: state.week, season: state.season,
      due: pledgeDue(state.week, 6), baseApps: p.stats.apps, baseAvail: p.avail ?? 0,
    })
  }
  return { ok: true, msg: t('reply.signsFor', { name: p.name, club: user.name, fee: fmtMoney(fee), wage: fmtWage(wage), bonus: signOn > 0 ? t('reply.signsBonus', { bonus: fmtMoney(signOn) }) : '', promise: promiseMinutes ? t('reply.signsPromise') : '' }) }
}

/** Sign a clubless player at his asking wage on a two-year deal: the
 *  one-tap door, and what the probes sign with. The talks are offerFreeAgent. */
export function signFreeAgent(state: GameState, playerId: number): { ok: boolean; msg: string } {
  const p = state.players[playerId]
  if (!p) return { ok: false, msg: t('reply.notFreeAgent') }
  return offerFreeAgent(state, playerId, freeAgentDemand(p, 2), 2)
}

/** The deal lengths a free agent can be offered. */
export const FREE_TERMS = [1, 2, 3] as const
export type FreeTerm = typeof FREE_TERMS[number]

/** The length a free agent would choose: a young one keeps his options
 *  open, a man near thirty wants the security. */
export function freeAgentTerm(p: Player): FreeTerm {
  return p.age <= 23 ? 1 : p.age >= 29 ? 3 : 2
}

/**
 * WHAT A FREE AGENT ASKS, FOR A DEAL OF THIS LENGTH (1.9.14). Player feedback
 * (Instagram, 16 Nov 2026): "You currently can't negotiate with free agents on
 * wages. Be good to add in!" The two-year figure is the one the one-tap
 * signing always paid (renewalDemand), so nothing about the old door moves.
 * The length he would choose himself is 6% cheaper than that when it is not
 * two years; every year away from it costs 6% more.
 */
export function freeAgentDemand(p: Player, years: number): number {
  // a scholar let go by his academy signs as a senior: on the professional
  // scale and in the senior count (1.8.4 exploit hunt, E9)
  const base = renewalDemand(p.acad ? { ...p, acad: false } : p)
  const pref = freeAgentTerm(p)
  const f = 1 + 0.06 * (Math.abs(years - pref) - Math.abs(2 - pref))
  const floor = Math.round((Number.isFinite(p.wage) ? Math.max(0, p.wage) : 0) / 50) * 50
  return Math.max(Math.round((base * f) / 50) * 50, floor)
}

/**
 * Talks with a clubless player: offer a wage and a length (1.9.14). He has no
 * club to fall back on, so he is easier to talk down than one of your own at
 * renewal: anything from 95% of his asking signs, a lowball is under 80%, and
 * the close range in between is the same character roll. The roll is seeded
 * on the week, so asking again the same week gets the same answer, and a
 * quoted number is a promise. Never under what he last earned (a released
 * man's wage is already cut 30% by release.ts, and a pay-off is never bought
 * back with a lower wage: tests/econexploit). Every guard the one-tap door
 * had is kept: no desk, squad limit, embargo, the cap, the wage budget.
 */
export function offerFreeAgent(state: GameState, playerId: number, offer: number, years: number): { ok: boolean; msg: string; counter?: number } {
  if (!realMoney(offer)) return notAFigure()
  if (state.unemployed) return noDesk()
  if (proBlocksSigning(state)) return { ok: false, msg: t('reply.proAcademy') } // Pro: Academy Only (prochallenge.ts)
  const p = state.players[playerId]
  const user = state.clubs[state.userClubId]
  if (!p || p.clubId != null || !user) return { ok: false, msg: t('reply.notFreeAgent') }
  // A PRE-CONTRACT IS BINDING (QA, 1.9.14): released and signed back as a
  // free agent, a man who had announced his move stayed for a small pay-off,
  // and executeTransfer quietly voided the deal he had signed
  if ((state.preContracts ?? []).some(pc => pc.playerId === p.id)) return { ok: false, msg: t('reply.preContractElsewhere', { name: p.name }) }
  const term: FreeTerm = (FREE_TERMS as readonly number[]).includes(years) ? years as FreeTerm : 2
  { const no = hoardNo(state, p); if (no) return no }
  if (squadFull(state, user)) return { ok: false, msg: squadFullMsg(state, user) }
  if (embargoed(state, user.id)) {
    noteBlocked(state, p.id, 'emb')
    return { ok: false, msg: t('reply.embargoSign') }
  }
  const demand = freeAgentDemand(p, term)
  const capMsg = capBreak(state, user.id, offer)
  if (capMsg) { noteBlocked(state, p.id, 'cap'); return { ok: false, msg: capMsg } }
  if (capBill(state, user) + offer > userWageBudget(state, user)) {
    return { ok: false, msg: t('reply.wageDemandsExceed', { wage: fmtWage(offer) }) }
  }
  const earns = Math.round((Number.isFinite(p.wage) ? Math.max(0, p.wage) : 0) / 50) * 50
  const counterAt = Math.max(Math.round((demand * 0.95) / 50) * 50, earns)
  if (offer < counterAt) {
    const ratio = offer / Math.max(1, demand)
    if (ratio < 0.8) {
      if (p.pers === 'Mercenary' || p.pers === 'Temperamental') p.morale = clamp(p.morale - 0.6, 1, 10)
      return {
        ok: false,
        msg: p.pers === 'Mercenary'
          ? t('reply.agentLaughs', { offer: fmtWage(offer), name: p.name })
          : t('reply.someWayShort', { name: p.name }),
      }
    }
    const rng = mulberry32(state.seed ^ (playerId * 37 + state.week * 11 + state.season * 103 + term * 5))
    const acceptP =
      (p.pers === 'Loyal' ? 0.6 : p.pers === 'Professional' ? 0.45 : p.pers === 'Mercenary' ? 0.12 : 0.3)
      + (p.morale >= 7.5 ? 0.15 : 0) + (ratio - 0.8) * 1.5
    if (rng() >= acceptP || offer < earns) {
      return { ok: false, msg: t('reply.signTodayAt', { name: p.name, counter: fmtWage(counterAt) }), counter: counterAt }
    }
  }
  const wage = Math.floor(Math.min(offer, demand * 1.3) / 50) * 50 // no accidental silly money
  executeTransfer(state, p, user.id, 0)
  p.acad = false
  p.wage = wage
  p.contractEnds = state.season + term
  // the free deal's term, fixed now: a renewal does not wash it (freeDeal).
  // Never under two seasons, whatever the length: FREE_RESALE was measured
  // against a two-year hold, and a one-year deal must not halve it.
  p.freeUntil = Math.max(p.contractEnds, state.season + 2)
  return { ok: true, msg: t('reply.signsFreeFor', { name: p.name, wage: fmtWage(wage), n: term }) }
}

/** Legacy one-shot bid: agree the fee and sign at his demanded wage. */
export function userBid(state: GameState, playerId: number, fee: number): { ok: boolean; msg: string; counter?: number } {
  const agreed = agreeFee(state, playerId, fee)
  if (!agreed.ok) return agreed
  const p = state.players[playerId]!
  return { ...signOnTerms(state, playerId, fee, personalTermsDemand(state, p), 0, false) }
}

/** Demand more for a player an AI club has bid on. They may pay up or walk. */
export function counterIncomingOffer(state: GameState, offerId: number): string {
  const o = state.offers.find(x => x.id === offerId)
  if (!o || o.status !== 'pending') return t('reply.offerGone')
  // one round of haggling: the fee rises 10-20% on a 60% roll and the bid
  // stays pending, so an unlimited counter would be a money printer
  if (o.countered) return t('reply.alreadyCountered')
  o.countered = true
  const p = state.players[o.playerId]
  const bidder = state.clubs[o.fromClubId]
  if (!p || !bidder) { o.status = 'rejected'; return t('reply.offerWithdrawn') }
  // SIX TIMES IN TEN, TEN TO TWENTY PER CENT (owner, 18 Oct 2026: "about 60%
  // of the time this offer increases by 10-20%"). It was a 55% roll on a
  // raise of 6% to 22% anchored to how far under value they opened. The raise
  // is still steeper for a lowball (the top of the range) than for a bid at
  // full price (the bottom), and the two caps stay, because they are what
  // stop haggling being a money printer (user, earlier: "not crazy that it
  // makes the game easy"): NOTHING goes past 140% of his value or the
  // bidder's budget, so a bid already near the ceiling moves less, or not.
  const rng = mulberry32(state.seed ^ (o.id * 17))
  const rich = o.fee / Math.max(1, p.value)
  const lean = clamp(1.3 - rich, 0, 1)   // 1 for a bid at 30% of value, 0 at full price
  const uplift = 1.1 + 0.1 * clamp(lean * 0.6 + rng() * 0.4, 0, 1)
  const ceiling = Math.round((p.value * 1.4) / 10_000) * 10_000
  const newFee = Math.min(Math.round((o.fee * uplift) / 10_000) * 10_000, ceiling, bidder.budget)
  if (newFee <= o.fee) {
    // BEST AND FINAL, NOT A FLOUNCE (25D, live feedback: "they always walk
    // away"). Spontaneous bids for stars open at 1.2 to 1.6x value, so most
    // of the offers worth haggling were already past the 1.4x ceiling - and
    // the old code walked them 100% of the time, without even rolling. A
    // club that tabled big money does not tear the cheque up because you
    // asked; it just stops moving. Greed now costs the raise, not the sale.
    return t('reply.bidderFinal', { club: bidder.short, fee: fmtMoney(o.fee) })
  }
  if (rng() < 0.6) {
    o.fee = newFee
    o.raised = true
    return t('reply.bidderRaises', { club: bidder.short, fee: fmtMoney(newFee), last: p.name.split(' ').slice(-1)[0] })
  }
  o.status = 'rejected'
  return t('reply.bidderWalks', { club: bidder.short })
}

/** The bids for the manager's men, by the stories that bring them. */
const BID_STORIES = ['bidIn', 'bidDeadline', 'biddingWar', 'huntBid', 'rivalPushBid']

/** The open bid a story is about, or nothing once it has been answered, has
 *  lapsed or has gone (Inbox OfferAnswer). A story filed before stories named
 *  their bid finds it by the player, which is exact while a man can only have
 *  one open bid at a time. */
export function openBidFor(state: GameState, n: NewsItem): TransferOffer | undefined {
  const base = (n.k ?? '').replace(/^news\./, '').replace(/_[fw]+$/, '')
  if (!BID_STORIES.includes(base) || n.playerId == null || state.unemployed) return undefined
  const open = (o: TransferOffer) => o.status === 'pending' && o.forUser && o.playerId === n.playerId
  return n.offerId != null ? state.offers.find(o => o.id === n.offerId && open(o)) : state.offers.find(open)
}

export function respondToOffer(state: GameState, offerId: number, accept: boolean): string {
  const o = state.offers.find(x => x.id === offerId)
  if (!o || o.status !== 'pending') return t('reply.offerGone')
  const p = state.players[o.playerId]
  const bidder = state.clubs[o.fromClubId]
  if (!p || !bidder) { o.status = 'rejected'; return t('reply.offerWithdrawn') }
  if (accept) {
    // a bid for a man who is no longer yours - released, sold or retired since
    // it landed - cannot be accepted: it moved a free agent to the bidder and
    // burned the fee (1.6.3, scripts/qa/exploit.ts)
    if (p.clubId !== state.userClubId) { o.status = 'rejected'; return t('reply.offerWithdrawn') }
    // a sale is a permanent transfer: it waits for the window like a signing,
    // and from 1.8.15 an accepted bid outside one is agreed now and completes
    // when the window opens (settlePendingDeals)
    if (pendingDeal(state, p.id)) { o.status = 'rejected'; return t('reply.offerGone') }
    // a bid lodged before he announced a pre-contract: accepted, it sold a
    // man already leaving free and dropped the deal he signed (QA, 1.9.14)
    if ((state.preContracts ?? []).some(pc => pc.playerId === p.id)) { o.status = 'rejected'; return t('reply.preContractElsewhere', { name: p.name }) }
    // THE BOARD'S SQUAD FLOOR (chaos sweep finding). There is no release
    // button in this game, so accepting incoming bids is the one lever that
    // can drain a squad - and it had no floor at all: accept everything and
    // the club plays out its fixtures as a ghost XV of nulls, losing 43-8 to
    // sides that technically faced nobody. Selling half your squad is a legal,
    // stupid choice and stays one; selling past the point where a season can
    // physically be fulfilled is where a real board steps in. Eighteen
    // seniors is the floor: a full matchday 23 minus the five men a normal
    // week has in the physio room, i.e. still barely a club.
    const seniors = (state.clubs[state.userClubId]?.players ?? [])
      .map(id => state.players[id]).filter(x => x && !x.acad).length
    if (p.clubId === state.userClubId && !p.acad && seniors - 1 < 18) {
      o.status = 'rejected'
      return t('reply.boardVetoesSale', { n: seniors - 1 })
    }
    if (!windowOpen(state.week)) {
      o.status = 'agreed'
      ;(state.pendingDeals ??= []).push({
        id: state.nextId++, kind: 'sell', playerId: p.id, clubId: bidder.id, myClubId: state.userClubId,
        fee: o.fee, offerId: o.id, season: state.season, week: state.week,
        // how the man himself takes it, from today (1.9.18, restless.ts)
        felt: saleAgreedFelt(state, p, bidder),
      })
      // IN WRITING (1.9.19). The one line above was all a manager was told,
      // on a toast, and the man then stayed in his squad for weeks: "I sold a
      // player and he stayed in my team", twice from the same player (3 Dec
      // 2026). A letter says when he goes and that he can be picked until
      // then, and the Transfers screen lists the deal until it is done.
      const v = { player: p.name, club: bidder.name, fee: fmtMoney(o.fee), ...openDate(state) }
      state.news.push({
        id: state.nextId++, week: state.week, season: state.season, type: 'transfer', read: false,
        subject: tIn('en', 'news.saleAgreedSubj', v), body: tIn('en', 'news.saleAgreed', v),
        k: 'news.saleAgreed', v, playerId: p.id,
      })
      return t('reply.saleAgreed', v)
    }
    o.status = 'accepted'
    executeTransfer(state, p, bidder.id, o.fee)
    return t('reply.sold', { player: p.name, club: bidder.name, fee: fmtMoney(o.fee) })
  }
  o.status = 'rejected'
  // KEPT AGAINST HIS WILL (1.8.18). A man who wanted the move takes the
  // refusal hard, and a man the room follows takes some of it with him
  // (fallout.ts)
  const kept = bidRefused(state, o, p, bidder)
  if (kept) return kept
  const sulky = p.pers === 'Ambitious' || p.pers === 'Mercenary' || p.pers === 'Temperamental'
  // THE OTHER HALF OF THE HAGGLE. If you went back for more, got it, and then
  // turned the raised bid down anyway, the player knows a club valued him well
  // above his market price and his own manager used him to run up the number.
  // That is the dilemma the raise is meant to create: the money is real, and so
  // is the cost of refusing it.
  if (o.countered && o.fee >= p.value * 1.2) {
    p.morale = clamp(p.morale - (sulky ? 1.8 : 0.9), 1, 10)
    // "came back with more" only when they did (1.8.4 RC): a best-and-final
    // reply kept the fee where it was, and the line told the manager otherwise
    if (!o.raised) return t('reply.bidRejectedFrustrated', { player: p.name })
    return t('reply.bidRejectedKnew', { player: p.name, club: bidder.short, mood_k: sulky ? 'reply.bidRejectedFurious' : 'reply.bidRejectedSoured' })
  }
  if (p.morale <= 4 || (sulky && bidder.rep > (state.clubs[state.userClubId]?.rep ?? 0))) {
    p.morale = clamp(p.morale - (sulky ? 1.4 : 0.5), 1, 10)
    return t('reply.bidRejectedFrustrated', { player: p.name })
  }
  // a content man hears that he is wanted, and does not mind (fallout.ts)
  if (flattered(state, p)) return t('reply.bidRejectedFlattered', { player: p.name })
  return t('reply.bidRejectedStays', { player: p.name })
}

// ------------------------------------------------------------------
// Contracts
// ------------------------------------------------------------------

// talkToPlayer used to live here: the ORIGINAL one-to-one, per-player
// cooldown, no weekly budget. It and game/chats.ts were two economies for
// the same conversation, and the uncapped one made squad-wide praise a free
// morale faucet. Retired v1.1.4 - the office (chats.ts: two a week,
// deterministic, real costs) is the one way to talk to a player.

/** Agree a pre-contract with an out-of-contract player at another club:
 *  no fee, he arrives on a free when the season ends. Binding once signed. */
export function agreePreContract(state: GameState, playerId: number): { ok: boolean; msg: string } {
  const p = state.players[playerId]
  const user = state.clubs[state.userClubId]
  if (state.unemployed) return noDesk()
  if (proBlocksSigning(state)) return { ok: false, msg: t('reply.proAcademy') } // Pro: Academy Only (prochallenge.ts)
  if (embargoed(state, state.userClubId)) {
    return { ok: false, msg: t('reply.embargoPre') }
  }
  if (!p || !p.clubId || !user) return { ok: false, msg: t('reply.playerUnavailable') }
  if (p.clubId === user.id) return { ok: false, msg: t('reply.alreadyYours') }
  if (p.contractEnds > state.season) return { ok: false, msg: t('reply.underContractBeyond') }
  if (p.loanFrom || p.onLoan) return { ok: false, msg: t('reply.onLoanParent') }
  if (p.retiring) return { ok: false, msg: t('reply.retiringNothingToSign', { name: p.name }) }
  { const no = hoardNo(state, p); if (no) return no }
  if (state.week < 25) return { ok: false, msg: t('reply.preContractFromWeek', { n: 25 }) }
  state.preContracts ??= []
  if (state.preContracts.some(pc => pc.playerId === p.id)) return { ok: false, msg: t('reply.preContractAlready') }
  if (state.preContracts.filter(pc => pc.toClubId === user.id).length >= 3) {
    return { ok: false, msg: t('reply.preContractThree') }
  }
  const wage = preContractWage(p)
  // THE SAME DOORS A SIGNING PASSES (1.8.1). A pre-contract is a signing with
  // the date moved, and it skipped the salary cap and the 46-man limit. The
  // squad it is measured against is next season's: the men whose deals run on,
  // plus every pre-contract already agreed. The cap has no such forecast, so
  // it reads today's bill, the same one the wage-budget check below reads.
  const staying = user.players.filter(id => {
    const q = state.players[id]
    return q && (!q.acad || q.demoted) && q.contractEnds > state.season
  }).length
  const arriving = state.preContracts.filter(pc => pc.toClubId === user.id).length
  if (staying + arriving >= SQUAD_LIMIT) return { ok: false, msg: t('reply.squadFull') }
  // (no marquee door to point at: he is not the club's to name until he arrives)
  const capMsg = capBreak(state, user.id, wage, 0, 'none')
  if (capMsg) { noteBlocked(state, p.id, 'cap'); return { ok: false, msg: capMsg } }
  if (capBill(state, user) + wage > userWageBudget(state, user)) {
    return { ok: false, msg: t('reply.termsBreakBudget', { wage: fmtWage(wage) }) }
  }
  const seller = state.clubs[p.clubId]
  if (seller && user.rep < seller.rep - 12 && p.morale > 5) {
    return { ok: false, msg: t('reply.biggerStage', { name: p.name }) }
  }
  state.preContracts.push({ playerId: p.id, toClubId: user.id, week: state.week, wage })
  p.morale = clamp(p.morale + 0.5, 1, 10)
  if (seller && p.ca >= 80) addGrudge(state, seller.id, user.id, 'news.grudgePreContract', { player: p.name })
  state.news.push({
    id: state.nextId++, week: state.week, season: state.season, type: 'contract', read: false,
    subject: `Pre-contract agreed: ${p.name}`,
    body: `${p.name} (${p.pos}, ${p.age}) has signed a pre-contract with ${user.name}. He sees the season out at ${seller?.name ?? 'his club'}, then joins on a free at terms of ${fmtMoney(wage)}/week. ${seller ? `${seller.short} found out from the press release.` : ''}`,
    k: 'news.preAgreed',
    v: {
      player: p.name, pos: p.pos, age: p.age, club: user.name,
      seller: seller?.name ?? tIn('en', 'news.hisClub'), wage: fmtMoney(wage),
      tail_k: seller ? 'news.preSellerFound' : 'common.nothing', sellerShort: seller?.short ?? '',
    },
    playerId: p.id,
  })
  return { ok: true, msg: t('reply.joinsFreeSummer', { name: p.name, wage: fmtWage(wage) }) }
}

/** The weekly terms a pre-contract is agreed at: the scale plus the premium a
 *  man takes for walking out on a free. Quoted at the table and paid on
 *  arrival (rollover.ts handleContracts), so both read this one figure. */
export function preContractWage(p: Player): number {
  return Math.round((playerWage(p.ca, p.age) * 1.1) / 50) * 50
}

/** From week 25, rivals circle the user's own expiring players: neglect a
 *  renewal long enough and someone signs him for nothing. */
export function aiPreContractPoach(state: GameState, rng: Rng) {
  if (state.week < 25 || state.week > 38 || rng() > 0.12) return
  const user = state.clubs[state.userClubId]
  if (!user) return
  state.preContracts ??= []
  const exposed = user.players
    .map(id => state.players[id])
    .filter(Boolean)
    .filter(p => p.contractEnds <= state.season && p.ca >= 76 && !p.loanFrom && !p.retiring &&
      !state.preContracts!.some(pc => pc.playerId === p.id))
  if (!exposed.length) return
  const p = pick(rng, exposed)
  const suitors = Object.values(state.clubs).filter(c =>
    c.id !== user.id && c.rep >= user.rep - 10 && rng() < 0.5)
  // one of them, not always the first in the list (that was Bristol, career
  // after career), and one with a shirt for him. A hash, not a draw, so the
  // world's random stream is where it was
  const open = suitors.filter(c => !embargoed(state, c.id) && seniorsOf(state, c) < SQUAD_LIMIT)
  const to = open[hashString(`gazump|${state.seed}|${state.season}|${p.id}`) % (open.length || 1)]
  if (!to) return
  // NOBODY LEAVES WITHOUT A WORD (1.9.14, leaving.ts). A rival only takes a
  // man who has told you he is thinking of going. Checked after every draw
  // above, so the world's random stream is consumed exactly as before.
  if (p.leaveWarn?.s !== state.season) return
  state.preContracts.push({ playerId: p.id, toClubId: to.id, week: state.week })
  p.morale = clamp(p.morale + 0.5, 1, 10)
  state.news.push({
    id: state.nextId++, week: state.week, season: state.season, type: 'contract', read: false,
    subject: `GAZUMPED: ${p.name} signs pre-contract with ${to.short}`,
    body: `You left his renewal on the desk too long. ${p.name} has agreed a pre-contract with ${to.name} and will walk for nothing when the season ends. The deal is binding - there is no fee, no negotiation, and no way back.`,
    k: 'news.gazumped', v: { player: p.name, to: to.name, short: to.short },
    playerId: p.id,
  })
}

/** What the wage scale says a man asks for on renewal, his character included. */
function renewalScale(p: Player): number {
  const persF = p.pers === 'Mercenary' ? 1.35 : p.pers === 'Loyal' ? 0.9 : p.pers === 'Ambitious' ? 1.15 : 1
  // an academy player renews on the academy scale: the professional one was
  // quoted, signed, and then cut back by repriceAcademies at the next summer,
  // so the deal the manager agreed was not the deal the lad got
  return Math.round((playerWage(p.ca, p.age, !!p.acad && !p.demoted) * 1.1 * persF) / 50) * 50
}

export function renewalDemand(p: Player): number {
  const scale = renewalScale(p)
  // NO AGENT OPENS BY ASKING FOR LESS. The figure above is what the wage scale
  // says a man of his ability and age is worth, and for a loyal young player on
  // an early big contract, or anyone whose ability has slipped, it can land under
  // what he is already earning. The contract screen then printed "his camp wants
  // £9.2k/wk (he is on £9.3k)" and meeting that "demand" cut his pay, which he
  // cheerfully accepted. Found by scripts/renewprobe.ts.
  const floor = Math.round((Number.isFinite(p.wage) ? Math.max(0, p.wage) : 0) / 50) * 50
  return Math.max(scale, floor)
}

/**
 * ---- THE LENGTH OF A RENEWAL IS ON THE TABLE TOO (1.9.17) ----
 *
 * A player's report (French, 22 Nov 2026): opening talks with one of your own
 * men "ne permet de definir qu'un montant, pas de duree de contrat", unlike
 * the free agents 1.9.14 gave a length to. The term was decided for the
 * manager by the player's age and never shown.
 *
 * The same idiom as a free agent's deal: the length he would choose himself
 * (renewalTerm, the one every renewal used to get) at his ordinary demand, and
 * 6% more for every season away from it. Nothing moves for a manager who
 * leaves the length alone.
 */
export function renewalTerm(p: Player): FreeTerm {
  return p.age >= 32 ? 1 : p.age <= 26 ? 3 : 2
}

export function renewalDemandFor(p: Player, years: number): number {
  const base = renewalDemand(p)
  const f = 1 + 0.06 * Math.abs(years - renewalTerm(p))
  return Math.max(Math.round((base * f) / 50) * 50, base)
}

export function offerRenewal(state: GameState, playerId: number): { ok: boolean; msg: string } {
  const p = state.players[playerId]
  if (!p) return { ok: false, msg: t('reply.notYourPlayer') }
  return offerRenewalAt(state, playerId, renewalDemand(p))
}

/** Haggled renewal: offer any wage; the agent accepts, counters or walks. */
export function offerRenewalAt(state: GameState, playerId: number, offer: number, years?: number): { ok: boolean; msg: string; counter?: number } {
  if (!realMoney(offer)) return notAFigure()
  if (state.unemployed) return noDesk()
  const p = state.players[playerId]
  const user = state.clubs[state.userClubId]
  if (!p || p.clubId !== user.id) return { ok: false, msg: t('reply.notYourPlayer') }
  if (p.loanFrom) return { ok: false, msg: t('reply.onLoanParent') }
  if (p.retiring) return { ok: false, msg: t('reply.retiringMindMadeUp', { name: p.name }) }
  // one new deal a season (1.6.3): every accepted renewal below is a point of
  // morale, and with no gate a squad went from 7.0 to 10.0 in one week for
  // nothing (scripts/qa/exploit.ts)
  if (p.renewedSeason === state.season) return { ok: false, msg: t('reply.renewedThisSeason', { name: p.name }) }
  // a request over a broken handshake: he is leaving, not renewing (handshake.ts)
  if (requestLocked(p)) return { ok: false, msg: t('reply.requestLockedRenew', { name: p.name }) }
  if ((state.preContracts ?? []).some(pc => pc.playerId === p.id)) {
    return { ok: false, msg: t('reply.preContractElsewhere', { name: p.name }) }
  }
  // Both checks measure the renewal as the change it makes to the bill, so the
  // man's current wage comes off only where the bill actually holds it. An
  // academy player's never did (capBill leaves the academy out), and taking
  // his wage off anyway undercounted every academy renewal by exactly that.
  const onBill = capWage(state, user, p)
  const outsideBill = onBill === 0
  const capMsgR = (user.marquee ?? []).includes(p.id) ? null : capBreak(state, user.id, outsideBill ? 0 : offer, onBill)
  if (capMsgR) return { ok: false, msg: capMsgR }
  const term: FreeTerm = (FREE_TERMS as readonly number[]).includes(years as number) ? years as FreeTerm : renewalTerm(p)
  const demand = renewalDemandFor(p, term)
  const squadWages = capBill(state, user)
  if (!outsideBill && squadWages - onBill + offer > userWageBudget(state, user)) {
    return { ok: false, msg: t('reply.termsExceedBudget') }
  }
  if (p.pers === 'Ambitious' && p.ca >= 84 && user.rep < 82 && p.morale < 8) {
    return { ok: false, msg: t('reply.agentBlunt', { name: p.name }) }
  }
  const rng = mulberry32(state.seed ^ (playerId * 31 + state.week * 7 + state.season * 101))
  if (p.morale < 3.5 && p.pers !== 'Loyal' && rng() < 0.5) {
    return { ok: false, msg: t('reply.notInterestedExtending', { name: p.name }) }
  }
  let wage = offer
  // A QUOTED NUMBER IS A PROMISE (user, offering MORE than the number on the
  // card: "im offering 8.6k but he isnt accepting but says he'll accept
  // 8k?"). The counter is demand * 0.97, but the accept roll ran for any
  // offer under the full demand - and the roll is seeded on the week, so
  // inside one week the same refusal repeated forever, re-quoting a number
  // it would never honour. Anything at or above the counter now signs
  // without a roll, which is what "they'd sign today at X" has to mean.
  // And a wage is formatted as a wage: fmtMoney printed the same 8,400 the
  // button showed as "£8.4k/wk" back at the manager as "£8k/wk".
  // and never under what he already earns: a counter below his wage was a
  // pay cut he would sign for (1.8.4 exploit hunt, E3)
  const earns = Math.round((Number.isFinite(p.wage) ? p.wage : 0) / 50) * 50
  const counterAt = Math.max(Math.round((demand * 0.97) / 50) * 50, earns)
  if (offer < counterAt) {
    const ratio = offer / demand
    if (ratio < 0.85) {
      if (p.pers === 'Mercenary' || p.pers === 'Temperamental') p.morale = clamp(p.morale - 0.6, 1, 10)
      return {
        ok: false,
        msg: p.pers === 'Mercenary'
          ? t('reply.agentLaughs', { offer: fmtWage(offer), name: p.name })
          : t('reply.someWayShort', { name: p.name }),
      }
    }
    // close enough to talk: loyalty, mood and character decide
    const acceptP =
      (p.pers === 'Loyal' ? 0.6 : p.pers === 'Professional' ? 0.45 : p.pers === 'Mercenary' ? 0.12 : 0.3)
      + (p.morale >= 7.5 ? 0.15 : 0) + (ratio - 0.85) * 1.2
    // the roll is drawn either way; a pay cut is never the deal it lands on
    if (rng() >= acceptP || offer < earns) {
      return { ok: false, msg: t('reply.signTodayAt', { name: p.name, counter: fmtWage(counterAt) }), counter: counterAt }
    }
  }
  wage = Math.floor(Math.min(offer, demand * 1.3) / 50) * 50 // no accidental silly money
  p.wage = wage
  p.renewedSeason = state.season
  // A NEW DEAL IS NEVER SHORTER THAN THE OLD ONE. The term is counted from now,
  // so a 27-year-old with three years left was being handed a two-year extension
  // and losing a year for signing it. Nobody signs that. Found by
  // scripts/renewprobe.ts.
  p.contractEnds = Math.max(p.contractEnds, state.season + term)
  p.morale = clamp(p.morale + (wage >= demand * 1.12 ? 1.5 : 1), 1, 10) // generosity is remembered
  if ((p.wantsDeal ?? 0) > 0) { p.wantsDeal = 0; p.morale = clamp(p.morale + 0.5, 1, 10) } // demand settled
  state.news.push({
    id: state.nextId++, week: state.week, season: state.season, type: 'contract', read: false,
    subject: `${p.name} extends`,
    body: `${p.name} has signed a new deal at ${user.name} worth ${fmtMoney(wage)}/week, running until ${contractYear(p.contractEnds)}.`,
    k: 'news.extends',
    v: { player: p.name, club: user.name, wage: fmtMoney(wage), until: contractYear(p.contractEnds) },
    playerId: p.id,
  })
  return { ok: true, msg: t('reply.signsUntil', { name: p.name, year: contractYear(p.contractEnds), wage: fmtWage(wage) }) }
}

/**
 * What an AI club renews a man at (1.8.3): his demand, at the share of the
 * scale the club can pay (aiPayRate). At a club that can afford its bill
 * this is renewalDemand to the pound. At one that cannot, it is the demand
 * cut by the same share, and it can come in under what he is on now: a man
 * renewing at a club that is struggling to pay takes less to stay, which is
 * the only way a bill that has outgrown its income ever comes back down.
 */
export function aiRenewalWage(p: Player, rate: number): number {
  if (rate >= 1) return renewalDemand(p)
  const floor = Number.isFinite(p.wage) ? Math.max(0, p.wage) : 0
  return Math.round((Math.max(renewalScale(p), floor) * rate) / 50) * 50
}

/** The renewal rate a club runs when it can afford its bill. */
const AI_RENEW = 0.75

/** AI clubs renew their expiring key players (some slip through to free agency). */
export function aiRenewals(state: GameState, rng: Rng) {
  if (state.week !== 28 && state.week !== 36) return
  const rooms = aiWageRooms(state)
  for (const club of Object.values(state.clubs)) {
    // isMyClub, not userClubId: a sacked manager's old club is run by its
    // board, and its contracts ran down untouched while he was out of work
    // (the same fix aiWeeklyFinance had in 1.8.1)
    if (isMyClub(state, club.id)) continue
    const rate = aiPayRate(state, club, rooms.get(club.id))
    // A CLUB THAT CANNOT PAY LETS ITS DEAR MEN GO (1.8.3). Three in four were
    // renewed whatever the books said. Now a board that cannot afford its bill
    // keeps fewer of the expiring men earning above its middle, by its pay
    // rate; the cheap ones it keeps as before. Cutting those too cost the
    // lower leagues more of their quality than their books needed
    // (scripts/distressprobe.ts).
    // Still one draw a man, so the stream only moves where a decision does.
    const wages = club.players.map(id => state.players[id]).filter(p => p && !p.acad).map(p => p.wage).sort((a, b) => a - b)
    const middle = wages[Math.floor(wages.length / 2)] ?? 0
    for (const id of club.players) {
      const p = state.players[id]
      if (!p || p.contractEnds > state.season) continue
      const keep = AI_RENEW * (p.wage > middle ? rate : 1)
      if (rng() < keep && !p.retiring &&
        !(state.preContracts ?? []).some(pc => pc.playerId === p.id)) {
        p.contractEnds = state.season + 1 + Math.floor(rng() * 2)
        // a scholar is renewed on the academy scale, as the summer reprice
        // would put him: the senior or cut rate here paid him outside the
        // academy band until then (1.8.5 save audit). Same draws either way.
        p.wage = p.acad ? playerWage(p.ca, p.age, true) : Math.max(aiRenewalWage(p, rate), starWage(p, state.season))
      }
    }
  }
}


/**
 * ---- THE WINDOW OPENS, AND THE AGREED DEALS GO THROUGH (1.8.15) ----
 *
 * Owner: "you should be able to buy players outside of transfer window... BUT
 * they cant transfer until the window is open. The money doesnt leave your
 * account so you could buy many people and then not afford them once the
 * window opens. Those transfers should be cancelled." And sales the same way.
 *
 * Called on the Monday the window opens, before any AI club moves. Each deal
 * runs in the order it was agreed, through every check a signing or a sale
 * passes today: the budget, the squad limit, the cap, the wage budget, the
 * board's squad floor, the buyer's money. One that fails falls through and the
 * inbox says why. A deal made at a club the manager has since left is void.
 */
export function settlePendingDeals(state: GameState): void {
  const deals = state.pendingDeals ?? []
  if (!deals.length || !windowOpen(state.week)) return
  state.pendingDeals = []
  for (const d of deals) {
    const p = state.players[d.playerId]
    const other = state.clubs[d.clubId]
    if (state.unemployed || state.userClubId !== d.myClubId) continue
    let ok = false, why = ''
    if (!p || !other) why = t('reply.dealOffGone')
    else if (d.kind === 'buy') {
      if (p.clubId !== d.clubId) why = t('reply.dealOffMoved', { name: p.name })
      else {
        const r = signOnTerms(state, p.id, d.fee, d.wage ?? p.wage, d.signOn ?? 0, !!d.promise, !!d.marquee, true, d.years)
        ok = r.ok; why = r.msg
      }
    } else {
      const user = state.clubs[state.userClubId]
      const seniors = (user?.players ?? []).map(id => state.players[id]).filter(x => x && !x.acad).length
      if (p.clubId !== state.userClubId) why = t('reply.dealOffMoved', { name: p.name })
      else if (other.budget < d.fee) why = t('reply.dealOffBuyerShort', { club: other.short })
      else if (!p.acad && seniors - 1 < 18) why = t('reply.boardVetoesSale', { n: seniors - 1 })
      else {
        executeTransfer(state, p, other.id, d.fee)
        const o = state.offers.find(x => x.id === d.offerId)
        if (o) o.status = 'accepted'
        ok = true
        why = t('reply.sold', { player: p.name, club: other.name, fee: fmtMoney(d.fee) })
      }
    }
    if (!ok) {
      const o = d.offerId != null ? state.offers.find(x => x.id === d.offerId) : null
      if (o) o.status = 'rejected'
    }
    const name = p?.name ?? ''
    state.news.push({
      id: state.nextId++, week: state.week, season: state.season, type: 'transfer', read: false,
      subject: ok ? `Deal done: ${name}` : `Deal off: ${name}`,
      body: why,
      k: ok ? 'news.dealDone' : 'news.dealOff',
      v: { name, why },
      playerId: d.playerId,
    })
  }
}
