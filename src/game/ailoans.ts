/**
 * ---- LOANS BETWEEN AI CLUBS (release2 aiLoans, owner 18 Dec) ----
 *
 * "Fix them loaning to each other. Never the best players, always under 23
 * tops and rarely in the same league." Before this, loans only ran between
 * the manager and the world (loans.ts): 123 clubs never lent a man to each
 * other, so a big club's young bench sat a whole season without a game.
 *
 * Once a summer, the week the window shuts (after the market has moved), each
 * AI club looks at its young men who would not get a game at home and lends
 * some of them out for the season:
 *
 *   WHO      23 or under, outside the club's best 23 and behind enough men in
 *            his position that he would not play (rivalbids.minutesAt 0).
 *            The academy can be lent (owner, 18 Dec): he plays as a senior at
 *            the borrower (selection skips the academy) and goes back into his
 *            academy when he comes home. Never an injured
 *            man, a national squad man, a man listed for sale or one whose
 *            deal ends this season.
 *   WHERE    an AI club of lower reputation in the same country that would
 *            play him (minutes 1 or more), in the same tier or a tier below. The same league only
 *            rarely (SAME_LEAGUE_P), on a hash, so the same save always makes
 *            the same exceptions.
 *   HOW MANY at most two out from a club and two in to a club, and a share of
 *            the eligible men (LEND_P), on a hash.
 *
 * The borrower pays half his wage, as the manager does (loanShare 0.5), and
 * he goes home at the rollover with the manager's loans (rollover.ts,
 * loans.returnLoanIn), a little better for the rugby. Every choice is a hash
 * of the seed, the season and the ids, so the shared stream does not move
 * here; only the matches he plays in do.
 */
import type { Club, GameState, Player } from './model'
import { isMyClub } from './model/club'
import { leagueTier } from './model/competition'
import { minutesAt } from './rivalbids'
import { embargoed, seniorsOf, SQUAD_LIMIT } from './transferRules'
import { capBill } from './cap'
import { hashString, mulberry32 } from './rng'
import { tIn } from './i18n'

/** the oldest man lent between AI clubs */
export const AI_LOAN_AGE = 23
/** the share of eligible men a club lends in a summer */
export const LEND_P = 0.4
/** the chance a man may be lent inside his own league */
export const SAME_LEAGUE_P = 0.1
/** the most a club lends, and the most it borrows */
export const MAX_OUT = 2
export const MAX_IN = 2
/** a man worth lending: below this he is a squad filler, not a prospect */
const LOAN_FLOOR = 50

const rand = (s: string): number => mulberry32(hashString(s))()

/** The young men a club would lend: never one of its best. */
export function lendable(state: GameState, c: Club): Player[] {
  // the best 23 is read off the seniors; the academy can be lent (owner, 18 Dec)
  const all = c.players.map(id => state.players[id]).filter((p): p is Player => !!p)
  const cut = all.filter(p => !p.acad).map(p => p.ca).sort((a, b) => b - a)[22] ?? -1
  return all
    .filter(p => p.age <= AI_LOAN_AGE && p.ca < cut && p.ca >= LOAN_FLOOR &&
      !p.onLoan && !p.loanFrom && !p.retiring && !p.injury && !p.natSquad && !p.transferListed &&
      p.contractEnds > state.season && c.captain !== p.id && c.vice !== p.id &&
      minutesAt(state, c, p) === 0)
    .sort((a, b) => a.id - b.id)
}

/** Lend the summer's young men between AI clubs. Returns the moves made. */
export function aiLoans(state: GameState): { p: Player; from: Club; to: Club }[] {
  const key = `${state.seed}|${state.season}`
  const clubs = Object.values(state.clubs).filter(c => !isMyClub(state, c.id) && !!c.leagueId)
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  const inCount = new Map<string, number>()
  for (const c of clubs) inCount.set(c.id, c.players.filter(id => !!state.players[id]?.loanFrom).length)
  const made: { p: Player; from: Club; to: Club }[] = []
  for (const from of clubs) {
    let out = 0
    for (const p of lendable(state, from)) {
      if (out >= MAX_OUT) break
      if (rand(`ailend|${key}|${p.id}`) >= LEND_P) continue
      const tier = leagueTier(from.leagueId)
      // one draw a man, not one a club: with twenty clubs to try, a per-club
      // gate let a fifth of loans stay inside one league
      const sameOk = rand(`aisame|${key}|${p.id}`) < SAME_LEAGUE_P
      let best: Club | null = null, bestKeen = -Infinity
      for (const to of clubs) {
        // the same country: a young man is lent down his own pyramid, not abroad
        if (to.id === from.id || to.rep >= from.rep || to.country !== from.country) continue
        const tt = leagueTier(to.leagueId)
        if (tt < tier || tt > tier + 1) continue
        if (to.leagueId === from.leagueId && !sameOk) continue
        if ((inCount.get(to.id) ?? 0) >= MAX_IN || embargoed(state, to.id) || seniorsOf(state, to) >= SQUAD_LIMIT) continue
        const mins = minutesAt(state, to, p)
        if (mins < 1) continue
        const cap = state.caps?.[to.leagueId!]
        if (typeof cap === 'number' && cap > 0 && capBill(state, to) + p.wage * 0.5 > cap) continue
        const keen = mins + to.rep / 50 + rand(`aikeen|${key}|${p.id}|${to.id}`)
        if (keen > bestKeen) { bestKeen = keen; best = to }
      }
      if (!best) continue
      lend(p, from, best)
      inCount.set(best.id, (inCount.get(best.id) ?? 0) + 1)
      made.push({ p, from, to: best })
      out++
    }
  }
  noteLoans(state, made)
  return made
}

function lend(p: Player, from: Club, to: Club): void {
  from.players = from.players.filter(id => id !== p.id)
  from.tactic.lineup = from.tactic.lineup.map(id => (id === p.id ? null : id))
  if (from.tactic.kickers) from.tactic.kickers = from.tactic.kickers.map(id => (id === p.id ? null : id))
  to.players.push(p.id)
  p.clubId = to.id
  p.loanFrom = from.id
  p.loanShare = 0.5
  p.loanUntil = undefined
  if (p.acad) { p.acad = false; p.loanAcad = true }
  if (p.youth) { p.youth = false; p.loanYouth = true }
}

/** One line in the manager's inbox for the loans that touch his league. */
function noteLoans(state: GameState, made: { p: Player; from: Club; to: Club }[]): void {
  const lg = state.clubs[state.userClubId]?.leagueId
  if (!lg || state.unemployed) return
  const near = made.filter(m => m.from.leagueId === lg || m.to.leagueId === lg)
  if (!near.length) return
  const shown = near.slice(0, 3)
  const v = {
    n: near.length, more: near.length - shown.length,
    moves_l: JSON.stringify(shown.map(m => ({ k: 'news.aiLoanMove', player: m.p.name, from: m.from.short, to: m.to.short }))),
  }
  const k = near.length > shown.length ? 'news.aiLoansMore' : 'news.aiLoans'
  state.news.push({
    id: state.nextId++, week: state.week, season: state.season, type: 'transfer', read: true,
    subject: tIn('en', 'news.aiLoansSubj', v), body: tIn('en', k, v), k, v,
  })
}
