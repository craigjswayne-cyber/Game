// The loan-in market: borrow tomorrow's stars from the big clubs' benches.

import { proBlocksSigning } from './prochallenge'
import type { Club, GameState, Player } from './model'
import { absWeek, SEASON_WEEKS, fmtWage, leagueTier } from './model'
import { autoSelect } from './matchEngine'
import { t, tIn, type Vars } from './i18n'
import { clamp, mulberry32, cmpStr } from './rng'
import { isDerby } from './rivalries'
import { askingPrice, capBill, capBreak, capWage, embargoed, executeTransfer, squadFull, squadFullMsg, windowOpen } from './ai'
import { userWageBudget } from './grants'
import { playerWage } from './attributes'
import { scoutPa } from './scout'
import { noteBlocked } from './arcbook'
import { devHash } from './devproject'

/**
 * ---- WHO IS FREE TO BE LENT AT ALL ----
 *
 * Owner, round 183: "when a player is loaned out, he still appears in the
 * available loan list. A loaned player must be removed from that list
 * immediately and must not reappear until he returns or is eligible again."
 *
 * One gate for every door into a loan - the shop window, the unsolicited
 * approach and loanIn itself - so none of them can disagree about a man who
 * is already somebody's loan. He is out of the market while he is:
 *   - at this club, which includes every loan-in (his clubId is ours)
 *   - away on a loan of his own (onLoan), wherever his deed sits - the man
 *     left behind at an old club when the manager changed jobs included
 *   - on loan FROM somebody (loanFrom), whoever's books he is on
 * and back in it only when the loan has actually ended: returnLoanIn, the
 * rollover and a recall all clear those flags, and nothing else does. All of
 * it is read from the player, so a save carries it and the weekly settle
 * cannot rebuild a list that forgets it.
 */
export function loanFree(state: GameState, p: Player): boolean {
  if (!p.clubId || p.clubId === state.userClubId || !state.clubs[p.clubId]) return false
  return !p.onLoan && !p.loanFrom
}

/**
 * THE LOAN MARKET, AS THE TRANSFERS SCREEN SHOWS IT. The shop window, plus,
 * once three letters of a name are typed, anyone a manager may ring about.
 * Built here rather than in the screen so the rule is the engine's: the screen
 * once cached its own version of this list against the week, and a loan struck
 * mid-week left the man on it until Monday.
 */
export function loanMarket(state: GameState, query = ''): Player[] {
  const q = query.trim()
  const listed = loanTargets(state)
  const ids = new Set(listed.map(p => p.id))
  const asked = q.length >= 3
    ? Object.values(state.players).filter(p => !ids.has(p.id) && loanApproachable(state, p))
    : []
  return [...listed, ...asked]
}

/**
 * ---- HOW MANY, AND HOW GOOD (1.9.19) ----
 *
 * A feedback report read 52 loans against 28 bids, so it was measured. At
 * Sheffield and Dings on day one all twelve men on the list were better than
 * the club's best player (the list held nobody under 60; their best was 46 and
 * 51), eleven of the twelve said yes at full wages, and nothing counted how
 * many a club already had. A third-tier side could field half a team of
 * borrowed men fifteen points better than its own.
 *
 * Four at once (owner, 3 Dec 2026: "Both limits"), and the list is matched to
 * the club that is asking: from a little under its fifteenth man to a little
 * over its best. For a top-flight club that is the old 60 to 80, unchanged.
 */
export const MAX_LOANS_IN = 4

/** Players this club has in on loan now. */
export function loansIn(state: GameState, club: Club | undefined): number {
  return (club?.players ?? []).filter(id => !!state.players[id]?.loanFrom).length
}

/** The ability band a parent club will lend this club from. */
export function loanBand(state: GameState, club: Club | undefined): [number, number] {
  const cas = (club?.players ?? []).map(id => state.players[id]).filter(p => p && !p.acad).map(p => p.ca).sort((x, y) => y - x)
  if (!cas.length) return [60, 80]
  const lo = Math.min(60, (cas[14] ?? cas[cas.length - 1]) - 2)
  return [lo, Math.min(80, Math.max(cas[0] + 3, lo + 8))]
}

/** Young talent parked on big-club benches, available for a season's loan. */
export function loanTargets(state: GameState): Player[] {
  const user = state.clubs[state.userClubId]
  const [lo, hi] = loanBand(state, user)
  return Object.values(state.players)
    .filter(p => {
      if (!loanFree(state, p)) return false
      const parent = state.clubs[p.clubId!]
      if (!parent || parent.rep < user.rep + 4) return false
      // FROM ABOVE, WHERE THERE IS AN ABOVE (1.9.19). The 60 floor used to do
      // this by accident: nobody in a third tier was rated 60, so a third-tier
      // list was all Championship names. With the band matched to the
      // borrower, ten of twelve came from bigger clubs in his own division
      // (loanstep caught it), and a rival for the same table does not lend
      // you a player. A top-flight club has nobody above and borrows from its
      // own tier, as it did.
      if (leagueTier(user.leagueId) > 1 && leagueTier(parent.leagueId) >= leagueTier(user.leagueId)) return false
      if (p.age > 23 || p.ca < lo || p.ca > hi) return false
      if (p.injury || p.natSquad) return false
      // LOAN GRAVITY (user, at Esher: "ive been able to loan some huge
      // players... unrealistic that they would take such a step down. the odd
      // few may for game time but realistically it would be more championship
      // players"). The reputation test alone let a third-tier club borrow off
      // Premier Division benches - at rep 38 EVERY club in the world passed it, and
      // the top-12-by-potential sort handed Esher the biggest wonderkids in
      // the game. A player steps down at most one division freely; two is the
      // odd few - 21 or under, desperate for game time, behind a per-player
      // deterministic gate so the same save always meets the same odd few.
      const drop = leagueTier(user.leagueId) - leagueTier(parent.leagueId)
      if (drop >= 2) {
        if (p.age > 21) return false
        if (mulberry32(state.seed + p.id * 13 + state.season * 31)() >= 0.25) return false
      }
      // he's behind the queue at home: not in the parent's best XV
      return !parent.tactic.lineup.slice(0, 15).includes(p.id)
    })
    // ranked on the scouts' reading of the ceiling, not the ceiling itself
    // (1.8.2, scout.scoutPa): the shop window is the manager's list, and a
    // sort on the truth made it a free wonderkid ranking
    .sort((a, b) => scoutPa(state, b) - scoutPa(state, a) || a.id - b.id)
    // "the odd few" is a count, not just a filter: the potential sort ranks
    // any surviving top-flight kid above every Championship name, so without
    // a cap the list was still eleven wonderkids and one honest borrow. Two
    // big-drop names at a time; the rest of the room is the division above.
    .reduce<Player[]>((out, p) => {
      if (out.length >= 12) return out
      const drop = leagueTier(user.leagueId) - leagueTier(state.clubs[p.clubId!].leagueId)
      if (drop >= 2 && out.filter(q =>
        leagueTier(user.leagueId) - leagueTier(state.clubs[q.clubId!].leagueId) >= 2).length >= 2) return out
      out.push(p)
      return out
    }, [])
}

/** Bring him in until the end of the season. Parent pays half the wage. */
/** How long a loan-in runs: a quarter, a half, or the rest of the season. */
export type LoanLength = 'short' | 'half' | 'season'
export const LOAN_LENGTHS: LoanLength[] = ['short', 'half', 'season']
export const LOAN_SHARES = [0.25, 0.5, 0.75, 1] as const
const LOAN_LENGTH_WEEKS: Record<LoanLength, number> = { short: 13, half: 26, season: 0 }

/**
 * ---- A LOAN IS NEGOTIATED, NOT COLLECTED (owner, v1.2.8) ----
 *
 * "loan deals, you should have to negotiate. 3 months, 6 months or til the end
 * of the summer. How much of their wages will you pay. Variety on what would
 * be accepted."
 *
 * The parent club weighs three things: how much of the wage it is left paying,
 * how long it gets the man out of its own way, and how far above you it sits.
 * A season at full wages is nearly always yes; three months at a quarter of
 * the bill nearly always no; the middle is where the game is. One roll per
 * player per week, from the world's own seed, so asking the same question
 * twice in a week gets the same answer and a BETTER offer is what changes it.
 * A refusal names the lever that would have turned it.
 */
interface LoanVerdict {
  ok: boolean
  /** the reply's key */
  k: string
  /** the lever the parent would have needed, on a refusal */
  counter?: { length?: LoanLength; share?: number }
}

/**
 * ---- ASKING ABOUT A PLAYER WHO IS NOT FOR LOAN ----
 *
 * Owner, 7 Sep: "can you propose to loan players even if they dont have loan
 * available? So you can take younger players and develop them. Rival clubs
 * shouldn't accept this though."
 *
 * loanTargets() is the SHOP WINDOW - the kids a big club has already decided it
 * wants out getting rugby. This is the other conversation: you have watched a
 * nineteen-year-old at a club that never listed him, and you ring up anyway.
 *
 * It is a worse conversation on purpose. You are asking a club to give up a
 * player it had no plans to lose, so the odds start well under the shop window
 * and drop again if he is in their side. What makes it worth having is that the
 * shop window is picked by the game and this is picked by you.
 *
 * AND A RIVAL SIMPLY PUTS THE PHONE DOWN. Not a low chance - none. The game
 * already knows who your rivals are (rivalries.ts, the same map that names the
 * derbies), and no club strengthens the team it most wants to beat.
 */
export function loanApproachable(state: GameState, p: Player): boolean {
  const user = state.clubs[state.userClubId]
  if (!user || !loanFree(state, p)) return false
  if (p.injury || p.natSquad) return false
  // a development loan, so it is a young player or it is nothing, and not a
  // man far above the squad he would join (loanBand, 1.9.19)
  return p.age <= 23 && p.ca <= loanBand(state, user)[1]
}

/** Is this an unsolicited approach rather than a pick off the shop window? */
export function isApproach(state: GameState, playerId: number): boolean {
  return !loanTargets(state).some(t => t.id === playerId)
}

/** A rival never lends you anybody, at any price. */
export function loanRival(state: GameState, playerId: number): boolean {
  const p = state.players[playerId]
  if (!p?.clubId) return false
  return isDerby(state.userClubId, p.clubId)
}

function loanScore(state: GameState, playerId: number, length: LoanLength, share: number): number {
  const p = state.players[playerId]
  const user = state.clubs[state.userClubId]
  const parent = p?.clubId ? state.clubs[p.clubId] : null
  if (!p || !parent) return 0
  const gap = parent.rep - user.rep // the parent is always at least 4 above (loanTargets)
  return 0.32
    + (share - 0.5) * 0.9                                          // who pays: the biggest lever
    + (length === 'season' ? 0.16 : length === 'half' ? 0.04 : -0.14) // a long loan clears the wage bill longer
    + Math.min(0.12, Math.max(0, gap - 4) * 0.012)                  // a much bigger club farms out freely
    + (p.age <= 21 ? 0.05 : 0)                                      // a boy needs the rugby
    // ASKING ABOUT A MAN THEY NEVER OFFERED. Two separate costs: the approach
    // itself, and whether he is actually playing for them. A squad player they
    // had not thought about is a conversation; a starter is close to a no.
    + (isApproach(state, playerId)
        ? -0.30 - (parent.tactic.lineup.slice(0, 15).includes(p.id) ? 0.25 : 0)
        : 0)
}

export function loanTerms(state: GameState, playerId: number, length: LoanLength, share: number): LoanVerdict {
  const p = state.players[playerId]
  // already somebody's loan, ours included: nothing to negotiate (round 183)
  if (!p || !loanFree(state, p)) return { ok: false, k: 'reply.unavailable' }
  const parent = state.clubs[p.clubId!]
  if (!parent) return { ok: false, k: 'reply.unavailable' }
  // NOT ON THE SHOP WINDOW IS NO LONGER A CLOSED DOOR (owner, 7 Sep). It is a
  // harder conversation, priced in loanScore - except with a rival, which is
  // not a conversation at all.
  if (isApproach(state, playerId)) {
    if (!loanApproachable(state, p)) return { ok: false, k: 'reply.parentWontLoan' }
    if (loanRival(state, playerId)) return { ok: false, k: 'reply.loanRivalNo', counter: undefined }
  }
  if (p.pers === 'Mercenary' && p.morale < 5) return { ok: false, k: 'reply.agentWantsPermanent' }
  const score = clamp(loanScore(state, playerId, length, share), 0.04, 0.96)
  const roll = mulberry32(state.seed + p.id * 7 + state.season * 97 + state.week * 13)()
  if (roll < score) return { ok: true, k: 'reply.joinsOnLoan' }
  // which lever would have carried it? the cheapest one that clears the roll
  for (const s of LOAN_SHARES) if (s > share && clamp(loanScore(state, playerId, length, s), 0.04, 0.96) > roll) return { ok: false, k: 'reply.loanCounterShare', counter: { share: s } }
  for (const l of LOAN_LENGTHS) if (LOAN_LENGTH_WEEKS[l] === 0 || LOAN_LENGTH_WEEKS[l] > LOAN_LENGTH_WEEKS[length]) {
    if (l !== length && clamp(loanScore(state, playerId, l, share), 0.04, 0.96) > roll) return { ok: false, k: 'reply.loanCounterLength', counter: { length: l } }
  }
  return { ok: false, k: 'reply.loanRefused' }
}

export function loanIn(state: GameState, playerId: number, length: LoanLength = 'season', share = 0.5): string {
  const p = state.players[playerId]
  const user = state.clubs[state.userClubId]
  // out of work, userClubId is the club that let him go (1.9.4 audit)
  if (state.unemployed) return t('reply.noDesk')
  if (proBlocksSigning(state)) return t('reply.proAcademy') // Pro: Academy Only
  // A SHARE IS A SHARE (1.9.4 audit): the screen offers LOAN_SHARES, but the
  // engine took any number, and the four per cent floor on the parent's yes
  // let a negative one through - a negative wage, paid every week
  if (!Number.isFinite(share) || share < 0 || share > 1) return t('reply.notAFigure')
  if (!p || !loanFree(state, p)) return t('reply.unavailable')
  const parent = state.clubs[p.clubId!]
  if (!parent) return t('reply.unavailable')
  // the same count every signing reads, demoted seniors included (ai.ts)
  if (squadFull(state, user)) return squadFullMsg(state, user)
  if (loansIn(state, user) >= MAX_LOANS_IN) return t('reply.loanLimit')
  // A LOAN IS A SIGNING AS FAR AS THE RULES ARE CONCERNED (1.8.1). It walked
  // past the embargo, the salary cap and the wage budget, all three, so a club
  // barred from the market or pressed against the cap could borrow its way
  // round both. It is measured at the share the club will actually pay, which
  // is what the weekly ledger charges and what the cap bill now counts.
  if (embargoed(state, user.id)) { noteBlocked(state, p.id, 'emb'); return t('reply.embargoSign') }
  const paid = Math.round(p.wage * share)
  const capMsg = capBreak(state, user.id, paid, 0, 'none')
  if (capMsg) { noteBlocked(state, p.id, 'cap'); return capMsg }
  if (capBill(state, user) + paid > userWageBudget(state, user)) {
    return t('reply.wagesBreakBudget', { wage: fmtWage(paid) })
  }
  const verdict = loanTerms(state, playerId, length, share)
  if (!verdict.ok) {
    return t(verdict.k, {
      club: parent.short, player: p.name,
      share: Math.round((verdict.counter?.share ?? share) * 100),
      len_k: `transfers.loanLen${cap1(verdict.counter?.length ?? length)}`,
    })
  }
  const now = absWeek(state.season, state.week)
  parent.players = parent.players.filter(id => id !== p.id)
  parent.tactic.lineup = parent.tactic.lineup.map(id => (id === p.id ? null : id))
  user.players.push(p.id)
  p.loanFrom = parent.id
  // off his parent's list: a loanee cannot be sold by the club borrowing him,
  // and the chip on his page said he could (1.9.12)
  p.transferListed = false
  p.loanUntil = LOAN_LENGTH_WEEKS[length] ? now + LOAN_LENGTH_WEEKS[length] : undefined
  p.loanShare = share
  p.loanCa = p.ca   // what he was worth walking in: the buy option reads it
  // the option to buy is written into the deal or it is not (loanHasOption)
  p.loanOpt = loanHasOption(state, p)
  p.loanApps = 0
  // AND WHEN HE WALKED IN. Only executeTransfer stamped this, so a loan arrival
  // left it unset and the buy option's eight-week trial measured against week
  // zero of season zero - which is to say it was no gate at all. He did join
  // the club; the stamp is the truth as much for a loan as for a fee.
  p.joinedAt = now
  p.clubId = user.id
  p.morale = clamp(p.morale + 1, 1, 10)
  p.sc = 100
  p.avail = 0
  p.debutPending = 'signing'
  const pct = Math.round((1 - share) * 100)
  state.news.push({
    id: state.nextId++, week: state.week, season: state.season, type: 'transfer', read: false,
    subject: `Loan signing: ${p.name} arrives from ${parent.short}`,
    body: `${p.name} (${p.age}, ${p.pos}) joins on loan ${tIn('en', `transfers.loanLen${cap1(length)}`).toLowerCase()}. ${parent.short} cover ${pct}% of his wage - they want him playing, so play him.`,
    k: 'news.loanIn', v: { player: p.name, age: p.age, pos: p.pos, parent: parent.short, len_k: `transfers.loanLen${cap1(length)}`, share: pct },
    playerId: p.id,
  })
  parent.tactic.lineup = autoSelect(state, parent.players.map(id => state.players[id]).filter(Boolean))
  return t('reply.joinsOnLoan', { player: p.name, len_k: `transfers.loanLen${cap1(length)}`, share: Math.round(share * 100) })
}

const cap1 = (s: string) => s[0].toUpperCase() + s.slice(1)

/**
 * A loan-in goes home. Called at the rollover for every loan that ran to the
 * end of the season, and from the weekly settle for one struck to a date
 * (v1.2.8). The man grows a little from the rugby he got, and the inbox says
 * he has gone.
 */
export function returnLoanIn(state: GameState, p: Player, rng: () => number, week = state.week, early = false): void {
  if (!p.loanFrom || !state.clubs[p.loanFrom]) return
  // the club he is at: the manager's, or an AI borrower's (ailoans.ts)
  const user = state.clubs[p.clubId ?? ''] ?? state.clubs[state.userClubId]
  const mine = user.id === state.userClubId
  user.players = user.players.filter(id => id !== p.id)
  user.tactic.lineup = user.tactic.lineup.map(id => (id === p.id ? null : id))
  if (user.captain === p.id) user.captain = null
  if (user.vice === p.id) user.vice = null
  state.clubs[p.loanFrom].players.push(p.id)
  p.clubId = p.loanFrom
  p.loanFrom = null
  p.loanUntil = undefined
  p.loanShare = undefined
  p.loanOpt = undefined
  p.loanApps = undefined
  // an academy man lent between AI clubs goes back into his academy, unless
  // he has aged out of it while away (the summer sweep releases or graduates
  // scholars at 21 and he was not there for it): then he comes home a senior
  // (acadgate: no AI club carries a 22-year-old scholar)
  const backToAcademy = p.age <= 20
  if (p.loanAcad) { p.acad = backToAcademy; p.loanAcad = undefined }
  if (p.loanYouth) { p.youth = backToAcademy; p.loanYouth = undefined }
  // the growth is the payoff of a loan that ran its course; one cut short
  // pays none, and draws nothing from the stream
  if (!early && p.ca < p.pa) p.ca = clamp(p.ca + 1 + Math.floor(rng() * 3), 1, p.pa)
  // a loan between two AI clubs goes home without a word to the manager
  if (!mine) return
  if (early) {
    const v = { player: p.name, club: state.clubs[p.clubId]?.short ?? '' }
    state.news.push({
      id: state.nextId++, week, season: state.season, type: 'transfer', read: true,
      subject: tIn('en', 'news.loanSentBackSubj', v), body: tIn('en', 'news.loanSentBack', v),
      k: 'news.loanSentBack', v, playerId: p.id,
    })
    return
  }
  state.news.push({
    id: state.nextId++, week, season: state.season, type: 'transfer', read: false,
    subject: `${p.name} returns to ${state.clubs[p.clubId]?.short} after his loan`,
    body: `The loan is over. ${p.name} heads back to his parent club having grown from the rugby you gave him.`,
    k: 'news.loanEnds', v: { player: p.name, club: state.clubs[p.clubId]?.short ?? '' },
    playerId: p.id,
  })
}

/** The fewest weeks a loan-in stays before the manager can end it early: the
 *  same floor as recalling one of ours (loanRecall), so borrowing a man for a
 *  single match and handing him back is not a move. */
export const LOAN_SEND_BACK_MIN_WEEKS = 4

/**
 * END A LOAN-IN EARLY (1.9.12, player report: "il n'est pas possible de mettre
 * fin à un prêt en cours"). A loan in rugby can be cut short by agreement, and
 * the game could not do it: the man stayed, on the wage share, until his date.
 * He goes back to his parent club today, the share stops with him, and the
 * development a full loan pays (returnLoanIn) is not paid for a cut-short one.
 */
export function loanSendBack(state: GameState, playerId: number): LoanReply {
  const p = state.players[playerId]
  if (state.unemployed) return reply(false, 'reply.noDesk')
  if (!p || !p.loanFrom || p.clubId !== state.userClubId || !state.clubs[p.loanFrom]) {
    return reply(false, 'reply.unavailable')
  }
  const club = state.clubs[p.loanFrom].short
  const served = absWeek(state.season, state.week) - (p.joinedAt ?? 0)
  if (p.joinedAt != null && served < LOAN_SEND_BACK_MIN_WEEKS) {
    return reply(false, 'reply.sendBackTooSoon', { player: p.name, club, n: LOAN_SEND_BACK_MIN_WEEKS - served })
  }
  p.transferListed = false
  returnLoanIn(state, p, () => 0, state.week, true)
  return reply(true, 'reply.loanSentBack', { player: p.name, club })
}

/** The loan-ins whose date has come. Run from the weekly settle. */
export function expireLoans(state: GameState, rng: () => number): void {
  const now = absWeek(state.season, state.week)
  for (const p of Object.values(state.players)) {
    if (p.loanFrom && p.clubId === state.userClubId && p.loanUntil != null && now >= p.loanUntil) returnLoanIn(state, p, rng)
  }
}

/** What a loan button says back: the line in the reader's language for the
 *  screen, and the key and its variables for anything that files it in a save
 *  (media.ts puts a refusal into a press reaction), so a stored copy renders
 *  in whatever language the save is later read in. */
interface LoanReply { ok: boolean; msg: string; k: string; v: Vars }
const reply = (ok: boolean, k: string, v: Vars = {}): LoanReply => ({ ok, msg: t(k, v), k, v })

export function loanOut(state: GameState, playerId: number): LoanReply {
  const p = state.players[playerId]
  if (!p) return reply(false, 'reply.noSuchPlayer')
  // out of work, userClubId is the club that let him go (1.9.4 audit)
  if (state.unemployed) return reply(false, 'reply.noDesk')
  if (p.clubId !== state.userClubId) return reply(false, 'reply.loanNotYours')
  if (p.onLoan) return reply(false, 'reply.loanAlreadyOut', { player: p.name })
  if (p.loanFrom) return reply(false, 'reply.loanHereHimself', { player: p.name })
  if (p.age > 23) return reply(false, 'reply.loanTooOld', { player: p.name })
  const club = state.clubs[state.userClubId]
  if (club?.tactic.lineup.slice(0, 15).includes(p.id)) {
    return reply(false, 'reply.loanInXV', { player: p.name })
  }
  p.onLoan = true
  p.loanSince = absWeek(state.season, state.week)
  // his places in the week's individual work go with him (1.9.17)
  if (state.devFocus) state.devFocus = state.devFocus.filter(id => id !== p.id)
  if (state.plans) state.plans = state.plans.filter(x => x.id !== p.id)
  // a NAMED feeder club (round 25, user: "say what club they are playing
  // for"): a real lower-tier side, picked deterministically per player, so
  // every postcard about him can say where he is. Cosmetic - he does not
  // appear in their fixtures - but a loan to Bedford reads like a loan.
  const feeders = Object.values(state.clubs)
    .filter(c => c.rep <= (club?.rep ?? 60) - 15 && c.id !== state.userClubId)
    .sort((a, b) => cmpStr(a.id, b.id))
  const feeder = feeders.length ? feeders[Math.floor(mulberry32(state.seed + p.id * 7)() * feeders.length)] : null
  p.loanClub = feeder?.id
  state.news.push({
    id: state.nextId++, week: state.week, season: state.season, type: 'youth', read: true,
    subject: `${p.name} heads out on loan`,
    body: `${p.name} joins ${feeder ? feeder.name : 'a feeder club'} for the rest of the season. Regular first-team rugby should accelerate his development - expect him back sharper next summer.`,
    // A KEY, NOT A SENTENCE. When no feeder could be named this stored the
    // ENGLISH words "a feeder club" into the story's variables, and a stored
    // variable is not translated on the way out - so a French career read
    // "rejoint a feeder club pour le reste de la saison". Found by frliveprobe,
    // one line in 5,212. The unnamed case gets its own key, which is the same
    // sentence with the phrase already inside it, in six languages.
    //
    // Written as a plain ternary on the key and not as a spread of two
    // objects: newsprobe reads this file to check every story is FILED with a
    // key, and it reads it as text. A `k` it cannot see is a story it counts
    // as English for ever. Its sibling news.loanOutAnonSubj exists for the
    // same reason news.trainInjury needed one - newsSubject builds a headline
    // as `k + 'Subj'`.
    k: feeder ? 'news.loanOut' : 'news.loanOutAnon',
    v: feeder ? { player: p.name, club: feeder.name } : { player: p.name },
    playerId: p.id,
  })
  return feeder
    ? reply(true, 'reply.loanSentAt', { player: p.name, club: feeder.name })
    : reply(true, 'reply.loanSent', { player: p.name })
}

/**
 * What a season out on loan is worth at the summer (1.8.1).
 *
 * The rollover paid a full 2 to 4 points to any man still away, however long
 * he had been gone: sent out in week 44, he came back four weeks later with
 * the whole season's education. It was also seeded on the player alone, so a
 * lad sent out three summers running drew the identical number every time.
 *
 * Now it is keyed on the season, and it pays for time served on the same
 * scale the recall uses: most of a season (30 weeks and more) earns the full
 * bump, half of one (18 weeks, the recall's own mark) earns a point, and a
 * few weeks earn the rugby and nothing else. A loan from before the start was
 * stamped counts as a full season, which is what it was sold as.
 */
export const LOAN_FULL_WEEKS = 30
export function loanOutBoost(state: GameState, p: Player): number {
  return 2 + Math.floor(mulberry32(state.seed + p.id + state.season * 7919)() * 3)
}
export function loanOutSummerGain(state: GameState, p: Player): number {
  const served = p.loanSince == null ? SEASON_WEEKS : absWeek(state.season, SEASON_WEEKS) - p.loanSince
  if (served >= LOAN_FULL_WEEKS) return loanOutBoost(state, p)
  return served >= 18 ? 1 : 0
}

/**
 * Bring a loaned-out player home early (16B, user: "they should also be able
 * to be recalled at any point").
 *
 * He comes back match-fit - he has been playing every week - but the education
 * is cut short: the full summer development bonus only pays for a full season
 * served. Half a season or more earns a single point of it now; less earns
 * nothing but the body. Deterministic, no rng.
 */
export function loanRecall(state: GameState, playerId: number): LoanReply {
  const p = state.players[playerId]
  if (!p) return reply(false, 'reply.noSuchPlayer')
  if (state.unemployed) return reply(false, 'reply.noDesk')
  if (p.clubId !== state.userClubId) return reply(false, 'reply.recallNotYours')
  if (!p.onLoan) return reply(false, 'reply.recallNotOut', { player: p.name })
  // A LOAN IS WEEKS OF RUGBY, NOT A BUTTON.
  //
  // Out and straight back was a free reset of condition, sharpness and rust,
  // and past week 20 a free point of CA - with no cooldown and both buttons on
  // the same screen. Measured before this: 200 cycles took one under-23 from
  // 65 to his ceiling of 76, and cycling the under-23s in the 23 before every
  // match was worth +3.1 points a match and took the win rate from 49% to 62%.
  // It also bypassed the whole development pillar - academy, mentoring,
  // facilities, minutes - that the rest of the game is built on.
  //
  // So the recall now reads how long he was actually away.
  const served = (absWeek(state.season, state.week)) - (p.loanSince ?? 0)
  if (served < 4) {
    const left = 4 - served
    return reply(false, 'reply.recallTooSoon', { player: p.name, n: left })
  }
  p.onLoan = false
  p.loanClub = undefined
  p.loanSince = undefined
  // he comes back as fit as the rugby he played, not as fit as the tap
  const weeks = Math.min(20, served)
  p.cond = Math.max(p.cond, 60 + weeks * 1.5)
  p.sharp = Math.max(p.sharp ?? 60, 55 + weeks * 1.5)
  p.rust = Math.max(0, (p.rust ?? 0) - Math.floor(weeks / 4))
  // and the point of development needs most of a season served, not a date on
  // the calendar: week >= 20 paid a man sent out in week 19 for one week away
  const halfServed = served >= 18
  if (halfServed && p.ca < p.pa) p.ca += 1
  state.news.push({
    id: state.nextId++, week: state.week, season: state.season, type: 'youth', read: true,
    subject: `${p.name} recalled from loan`,
    body: halfServed
      ? `${p.name} (${p.pos}, ${p.age}) is back in the building, match-fit from weekly rugby and visibly improved by the months away. The feeder club are sorry to lose him, which is the best reference there is.`
      : `${p.name} (${p.pos}, ${p.age}) is back in the building, match-fit from weekly rugby. The move home this early cuts the education short - the development the loan promised needed the season to pay in full.`,
    k: halfServed ? 'news.recalledFull' : 'news.recalledEarly',
    v: { player: p.name, pos: p.pos, age: p.age },
    playerId: p.id,
  })
  return reply(true, 'reply.recallDone', { player: p.name })
}

/**
 * ---- LOAN TO BUY ----
 *
 * Owner, 7 Sep: "you should also do a loan to buy scheme where if things go
 * well you can offer to buy the player at the value. The team will likely sell
 * unless they think he is crucial to the team moving forward."
 *
 * The loan is the trial, and this is the option at the end of it. You have had
 * him in your building for months, you have seen him every week, and the fuzz
 * the scouting system puts over a stranger's rating is long gone - so the price
 * is his honest asking price rather than a negotiation. What you are buying is
 * the certainty, and you pay for it.
 *
 * THE PARENT USUALLY SAYS YES, because a club that lent a boy out for a season
 * has already told you what it thinks of him. It says no when he is CRUCIAL,
 * and crucial has to mean something specific or it means nothing:
 *
 *   - he is in their best fifteen, or
 *   - he has grown into a better player than the one they lent you, and is
 *     young enough that they would be selling their own future.
 *
 * "Grown" is measured against the rating he arrived with, which the loan
 * records. That is the honest version of the owner's "if things go well": a boy
 * who did nothing at your club is one they will happily cash in, and the one
 * who tore the league up is the one they suddenly remember they own.
 */
export const LOAN_BUY_MIN_WEEKS = 8

/**
 * ---- AN OPTION, OR A MOVE HE EARNS (1.9.13) ----
 *
 * Owner: "the option to buy should be with only a few loan players, most
 * should be on how many times they play and if the player is happy etc."
 * Every loan carried the option, so every good loanee was a signing waiting
 * for week eight. Now about one loan in five has an option to buy written
 * into it, shown on the loan sheet before you agree. The rest have none: the
 * parent club listens only once he has played LOAN_EARN_APPS games for you
 * and is happy here (morale LOAN_EARN_MORALE or more), which is the club
 * seeing a player who wants to stay. Everything after that is as it was:
 * the eight weeks, the window, crucial-to-them, the money and the wages.
 *
 * Whether a deal has the option is a hash of the seed, the player and the
 * season, so the sheet can say so before you sign and the stream is not
 * touched. A loan from before 1.9.13 keeps the option it was signed with.
 */
export const LOAN_OPTION_SHARE = 0.2
export const LOAN_EARN_APPS = 8
export const LOAN_EARN_MORALE = 7
const SALT_LOAN_OPTION = 74

export function loanHasOption(state: GameState, p: Player): boolean {
  if (p.loanFrom && p.loanOpt !== undefined) return p.loanOpt
  if (p.loanFrom) return true
  return devHash(state.seed, p.id, SALT_LOAN_OPTION, state.season) < LOAN_OPTION_SHARE
}

interface LoanBuy {
  /** what it would take, whether or not they would take it */
  fee: number
  /** WOULD THEY SELL? The parent club's own answer, and nothing to do with
   *  whether you can pay. Kept apart from `ok` because "they will not sell him"
   *  and "you cannot afford him" are opposite problems - one you plan around,
   *  the other you save up for - and a single no told the manager neither. */
  willing: boolean
  /** would they sell AND can you pay AND has he been here long enough */
  ok: boolean
  k: string
}

export function loanBuyOffer(state: GameState, playerId: number): LoanBuy | null {
  const p = state.players[playerId]
  const user = state.clubs[state.userClubId]
  if (!p || !user) return null
  if (!p.loanFrom || p.clubId !== user.id) return null
  const parent = state.clubs[p.loanFrom]
  if (!parent) return null
  const fee = askingPrice(state, p)
  // a trial is weeks of rugby, not a signature and a change of mind
  // CRUCIAL TO THEM, decided first and on its own. In the two ways that can be
  // checked rather than asserted: he is in their side, or the months here made
  // him into a player they would be selling their own future to let go.
  const inTheirXV = parent.tactic.lineup.slice(0, 15).includes(p.id)
  const outgrewThem = p.ca >= (p.loanCa ?? p.ca) + 4 && p.age <= 22 && p.pa >= 78
  const willing = !inTheirXV && !outgrewThem
  // an old save's loan carries no stamp, and the honest reading of "no record
  // of him arriving" is that the trial has not been served, not that it has
  if (p.joinedAt == null) return { fee, willing, ok: false, k: 'reply.loanBuyTooSoon' }
  const served = (absWeek(state.season, state.week)) - p.joinedAt
  if (served < LOAN_BUY_MIN_WEEKS) return { fee, willing, ok: false, k: 'reply.loanBuyTooSoon' }
  // no option in the deal: he has to have earned it, on the pitch and in the room
  if (!loanHasOption(state, p)) {
    if ((p.loanApps ?? 0) < LOAN_EARN_APPS) return { fee, willing, ok: false, k: 'reply.loanBuyNotEarned' }
    if (p.morale < LOAN_EARN_MORALE) return { fee, willing, ok: false, k: 'reply.loanBuyUnhappy' }
  }
  if (!willing) return { fee, willing, ok: false, k: 'reply.loanBuyCrucial' }
  // a purchase is a permanent transfer, so it waits for the window like any
  // other, and answers to the embargo like any other (1.8.1)
  if (!windowOpen(state.week)) return { fee, willing, ok: false, k: 'reply.loanBuyWindow' }
  if (embargoed(state, user.id)) return { fee, willing, ok: false, k: 'reply.embargoSign' }
  // and only once they have said yes does the money become the question
  if (user.budget < fee) return { fee, willing, ok: false, k: 'reply.loanBuyNoFunds' }
  // Bought outright he costs his whole wage, at least the scale (executeTransfer
  // lifts it), where on loan the bill carried only this club's share. The
  // difference has to fit under the cap and the wage budget, as a signing would.
  const full = Math.max(p.wage, playerWage(p.ca, p.age))
  const now = capWage(state, user, p)
  if (capBreak(state, user.id, full, now)) return { fee, willing, ok: false, k: 'reply.loanBuyCap' }
  if (capBill(state, user) - now + full > userWageBudget(state, user)) return { fee, willing, ok: false, k: 'reply.loanBuyWages' }
  return { fee, willing, ok: true, k: 'reply.loanBuyAgreed' }
}

/** Take up the option. The loan ends the moment the fee clears. */
export function loanBuy(state: GameState, playerId: number): { ok: boolean; k: string; fee: number } {
  const p = state.players[playerId]
  const offer = loanBuyOffer(state, playerId)
  if (state.unemployed) return { ok: false, k: 'reply.noDesk', fee: 0 }
  // Pro: Academy Only shuts this door with the other five (1.9.16)
  if (proBlocksSigning(state)) return { ok: false, k: 'reply.proAcademy', fee: 0 }
  if (!p || !offer) return { ok: false, k: 'reply.unavailable', fee: 0 }
  if (!offer.ok) return { ok: false, k: offer.k, fee: offer.fee }
  const parent = state.clubs[p.loanFrom!]
  // he is ALREADY on the user's roster while on loan, so the parent has to be
  // put back on the deed before the transfer moves him properly - otherwise
  // executeTransfer takes him off a squad he is not in and the fee goes
  // nowhere. The loan is unwound first, then the sale happens for real.
  const user = state.clubs[state.userClubId]
  user.players = user.players.filter(id => id !== p.id)
  user.tactic.lineup = user.tactic.lineup.map(id => (id === p.id ? null : id))
  parent.players.push(p.id)
  p.clubId = parent.id
  p.loanFrom = null
  p.loanUntil = undefined
  p.loanShare = undefined
  p.loanCa = undefined
  p.loanOpt = undefined
  p.loanApps = undefined
  executeTransfer(state, p, state.userClubId, offer.fee)
  return { ok: true, k: 'reply.loanBuyAgreed', fee: offer.fee }
}
