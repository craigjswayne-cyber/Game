// ---- THE DEVELOPMENT TARGET (2.0.3) ----
//
// What a young man of the manager's own needs from him, read off the rules that
// really grow him and nothing else:
//   the summer (rollover/ageing.ts devFactor): TARGET_STARTS starts and the
//     growth roll is at its best, FEW_STARTS or fewer and it is dragged back.
//     The age there is read after the birthday, so it is this season's starts
//     for a man of 22 or under now;
//   the week (devproject.driveParts): played in the last PLAYED_WEEKS and the
//     weekly chance is up, IDLE_WEEKS without a match and it is down;
//   too much of it (devproject.heavyLoad), a loan (loans.loanOutSummerGain),
//   a personal plan's summer point, and the academy's last year.
// It never reads his potential: "if he still has room" is as much as it says.
import type { GameState, Player } from './model'
import { absWeek, SEASON_WEEKS } from './model'
import { heavyLoad, IDLE_FROM_WEEK, IDLE_WEEKS, PLAYED_WEEKS } from './devproject'
import { LOAN_FULL_WEEKS } from './loans'
import { FEW_STARTS, TARGET_STARTS } from './rollover/ageing'
import { activePlan } from './season/training'

export interface TargetLine {
  k: string
  v?: Record<string, number>
  tone?: 'good' | 'warn'
}

export interface DevTarget {
  /** the starts counter, only for a man whose summer still reads it */
  starts: { n: number; of: number } | null
  lines: TargetLine[]
}

/** Oldest age (now) at which this season's starts still move his summer. */
export const STARTS_AGE = 22
/** Too few starts is only shown red from this week: on day one all have none. */
const WARN_WEEK = 12

export function devTarget(state: GameState, p: Player): DevTarget | null {
  if (state.unemployed || p.clubId !== state.userClubId || p.loanFrom || p.age > 23) return null
  const lines: TargetLine[] = []
  if (p.acad) {
    lines.push(p.age >= 20 && !p.demoted ? { k: 'devTarget.acadLast', tone: 'warn' } : { k: 'devTarget.academy' })
    return { starts: null, lines }
  }
  if (p.onLoan) {
    const served = p.loanSince == null ? SEASON_WEEKS : absWeek(state.season, SEASON_WEEKS) - p.loanSince
    lines.push(served >= LOAN_FULL_WEEKS ? { k: 'devTarget.loanFull', tone: 'good' }
      : served >= 18 ? { k: 'devTarget.loanHalf' } : { k: 'devTarget.loanShort', tone: 'warn' })
    return { starts: null, lines }
  }
  let starts: DevTarget['starts'] = null
  if (p.age <= STARTS_AGE) {
    const n = p.stats.starts
    starts = { n, of: TARGET_STARTS }
    lines.push(n >= TARGET_STARTS ? { k: 'devTarget.startsMet', tone: 'good' }
      : n > FEW_STARTS ? { k: 'devTarget.startsMid', v: { n: TARGET_STARTS - n } }
        : { k: 'devTarget.startsFew', v: { n: TARGET_STARTS - n, few: FEW_STARTS }, tone: state.week >= WARN_WEEK ? 'warn' : undefined })
    const since = p.lastWk == null ? Infinity : state.week - p.lastWk
    lines.push(since <= PLAYED_WEEKS ? { k: 'devTarget.weekPlayed', tone: 'good' }
      : since >= IDLE_WEEKS && state.week >= IDLE_FROM_WEEK ? { k: 'devTarget.weekIdle', tone: 'warn' }
        : { k: 'devTarget.weekKeep' })
    if (heavyLoad(p)) lines.push({ k: 'devTarget.heavy', tone: 'warn' })
  } else {
    lines.push({ k: 'devTarget.pastStarts' })
  }
  // the plan's point is read after the birthday too: 26 then, 25 now
  lines.push({ k: activePlan(state, p.id) ? 'devTarget.onPlan' : 'devTarget.addPlan' })
  return { starts, lines }
}
