// Sets of release2 switches the results checks turn off together (16 Dec 2026).
import type { Release2 } from '../../src/game/release2'

/** the QA audit's simulation fixes: each moves results (release2.ts, docs/release-2.0.0.md) */
export const AUDIT_SIM_OFF: Partial<Release2> = {
  premPlayoff: false, boardReview: false, philClashFair: false, pacificMoney: false, aiMarket: false,
  eliteFreeAgents: false, freeAgentPool: false, moraleDrift: false, midweekRearrange: false, longKicks: false, redWarning: false,
}

/** the 2.0.0 balance pass (17 Dec on, Craig's list after the overnight test):
 *  each moves results. Every later switch of the pass is added here, so the
 *  checks that hold the 16 Dec build hold it with the whole pass off */
export const BALANCE_PASS_OFF: Partial<Release2> = { talkReact: false, climateTable: false, counterCost: false, boardRaise: false, trainBalance: false, fringePrices: false, playoffHome: false, possCurve: false, storyGaps: false, aiLoans: false, chatsBite: false, estateValue: false, moodBite: false, openTries: false, retrainMix: false }

/** the 2.0.2 match fixes that move a seeded career (A-01, A-06, A-08) */
export const FIX_202_OFF: Partial<Release2> = { matchFix202: false }

/** the 2.0.3 fixes that move a seeded career or match: the final warning
 *  (QA D-02), which press question is asked (W1) and some match lines (W3, W4) */
export const FIX_203_OFF: Partial<Release2> = { finalWarn203: false, writingFix203: false }

/** 2.0.3's confidence (form, selection and call-ups on match day) */
export const CONF_203_OFF: Partial<Release2> = { confidence: false, socialFeed: false, lastYear203: false, tightBooks203: false, starGrowth203: false, absentBoss203: false }

/** every switch added to step 3 on 16 Dec that moves a result: the audit's
 *  simulation fixes, the goal-line siege and the press room's facts (MAJ-1,
 *  whose answers move morale and the board); commText moves words only. And
 *  the balance pass that came after them (BALANCE_PASS_OFF) and the 2.0.2
 *  match fixes (FIX_202_OFF). */
export const RESULT_SWITCHES_16DEC_OFF: Partial<Release2> = { ...AUDIT_SIM_OFF, goalSiege: false, pressFacts: false, ...BALANCE_PASS_OFF, ...FIX_202_OFF, ...FIX_203_OFF, ...CONF_203_OFF }
