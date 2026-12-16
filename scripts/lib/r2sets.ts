// Sets of release2 switches the results checks turn off together (16 Dec 2026).
import type { Release2 } from '../../src/game/release2'

/** the QA audit's simulation fixes: each moves results (release2.ts, docs/release-2.0.0.md) */
export const AUDIT_SIM_OFF: Partial<Release2> = {
  premPlayoff: false, boardReview: false, philClashFair: false, pacificMoney: false, aiMarket: false,
  eliteFreeAgents: false, freeAgentPool: false, moraleDrift: false, midweekRearrange: false, longKicks: false, redWarning: false,
}

/** every switch added to step 3 on 16 Dec that moves a result: the audit's
 *  simulation fixes, the goal-line siege and the press room's facts (MAJ-1,
 *  whose answers move morale and the board); commText moves words only */
export const RESULT_SWITCHES_16DEC_OFF: Partial<Release2> = { ...AUDIT_SIM_OFF, goalSiege: false, pressFacts: false }
