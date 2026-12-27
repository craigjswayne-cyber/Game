// ---- RENEWING SEVERAL EXPIRING MEN AT ONCE (2.0.3) ----
//
// Not a second set of contract rules: every offer goes through
// offerRenewalAt, one man at a time, so he signs, counters or turns it down
// exactly as he would on his own page. What this adds is the sum: the wage
// room and the cap are checked for everything ticked BEFORE anybody is
// offered anything, and an offer sheet that does not fit is not sent at all.
// Nothing is picked or sent without the manager.
import type { GameState, Player } from './model'
import { capBreak, offerRenewalAt } from './ai'
import { capBill, capWage } from './cap'
import { userWageBudget } from './grants'
import { requestLocked } from './handshake'
import { t } from './i18n'

export interface RenewPick { id: number; wage: number; years: number }

/** The manager's senior men in the last year of their deals: the ones his
 *  page would open talks with. */
export function expiringOwn(state: GameState): Player[] {
  if (state.unemployed) return []
  return state.clubs[state.userClubId].players
    .map(id => state.players[id])
    .filter((p): p is Player => !!p && !p.acad && !p.onLoan && !p.loanFrom && p.contractEnds <= state.season)
}

/** Why talks cannot be opened at all, in the words the offer would get. */
export function renewBlock(state: GameState, p: Player): string | null {
  if (p.retiring) return t('reply.retiringMindMadeUp', { name: p.name })
  if (p.renewedSeason === state.season) return t('reply.renewedThisSeason', { name: p.name })
  if (requestLocked(p)) return t('reply.requestLockedRenew', { name: p.name })
  if ((state.preContracts ?? []).some(pc => pc.playerId === p.id)) return t('reply.preContractElsewhere', { name: p.name })
  return null
}

export interface RenewSum {
  /** what every ticked offer would add to the weekly bill that counts */
  adds: number
  /** wage room left if all of them sign; Infinity with no limit */
  roomAfter: number
  /** the salary cap's refusal for the lot together, or null */
  cap: string | null
  blocked: boolean
}

export function renewSum(state: GameState, picks: RenewPick[]): RenewSum {
  const user = state.clubs[state.userClubId]
  let now = 0, next = 0
  for (const x of picks) {
    const p = state.players[x.id]
    if (!p) continue
    // a marquee man's wage is outside the bill, so his new one is too
    const onBill = capWage(state, user, p)
    if (!onBill) continue
    now += onBill
    // the figure as offered, which is what offerRenewalAt holds to the budget
    next += x.wage
  }
  const budget = userWageBudget(state, user)
  const roomAfter = budget - capBill(state, user) - (next - now)
  const cap = next ? capBreak(state, user.id, next, now) : null
  // the budget line is offerRenewalAt's: only a man on the bill is held to it
  const overBudget = next > 0 && roomAfter < 0
  return { adds: next - now, roomAfter, cap, blocked: overBudget || !!cap }
}

export interface RenewReply { id: number; ok: boolean; msg: string; counter?: number }

/** Offer every ticked man his terms, or nobody if the lot does not fit. */
export function bulkRenew(state: GameState, picks: RenewPick[]): RenewReply[] | null {
  const mine = new Set(expiringOwn(state).map(p => p.id))
  const live = picks.filter(x => mine.has(x.id) && !renewBlock(state, state.players[x.id]))
  if (renewSum(state, live).blocked) return null
  return live.map(x => ({ id: x.id, ...offerRenewalAt(state, x.id, x.wage, x.years) }))
}
