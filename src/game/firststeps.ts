// The pre-season checklist: the five things a new manager does to learn the
// game, shown on Home until they are done or he skips it (owner, 1.9.4: "yes,
// but there needs to be a skip option").
//
// Three of the five are read straight off the career, so they tick themselves
// whichever way he gets there: a team sheet he picked, a match managed, a man
// signed. The other two are visits (the Tactics and Academy screens note
// themselves), since looking is the whole of those steps.
//
// Only a career started on this version carries `firstSteps`; a save from
// before has no list, which is right - that manager already knows the game.
//
// PRE-SEASON ONLY (owner, 1.9.5: "hide it after the 3 pre-season games"). The
// list is for the run-in to the first league match; once the pre-season
// friendlies are played it goes, done or not.

import type { GameState } from './model'
import { proBlocksSigning } from './prochallenge'
import { R2 } from './release2'

export type StepId = 'pick' | 'plan' | 'match' | 'sign' | 'academy'

export interface FirstSteps {
  /** the steps done by visiting a screen */
  seen: StepId[]
  /** he chose not to be shown it again */
  skipped?: boolean
}

export interface Step {
  id: StepId
  done: boolean
  /** where the step's button goes (screen names as the store has them) */
  screen: 'squad' | 'tactics' | 'fixtures' | 'transfers' | 'academy'
}

/** Is the first pre-season behind him? True once the friendlies before his
 *  club's first competitive fixture are all played, once a competitive match
 *  has been played (a club with no friendlies), or once a season is finished. */
export function preseasonOver(state: GameState): boolean {
  if ((state.mgr?.finishes?.length ?? 0) > 0) return true
  const uid = state.userClubId
  const mine = state.fixtures.filter(f => f.homeId === uid || f.awayId === uid)
  const comp = mine.filter(f => f.compId !== 'fr')
  if (comp.some(f => f.played)) return true
  if (!comp.length) return false
  const first = Math.min(...comp.map(f => f.week))
  const pre = mine.filter(f => f.compId === 'fr' && f.week < first)
  return pre.length > 0 && pre.every(f => f.played)
}

/** The checklist as it stands, or null when there is nothing to show: no list
 *  on this career, skipped, every step done, or the pre-season over. */
export function firstSteps(state: GameState): Step[] | null {
  const fs = state.firstSteps
  if (!fs || fs.skipped || state.unemployed || preseasonOver(state)) return null
  // GONE AFTER THE FIRST FRIENDLY (Craig, 2.0.0: "your pre season should
  // disappear after the first friendly"): once the club has played a match the
  // checklist has done its job, whatever is left unticked on it
  const uc = state.userClubId
  if (state.fixtures.some(f => f.played && (f.homeId === uc || f.awayId === uc))) return null
  const club = state.clubs[state.userClubId]
  const seen = new Set(fs.seen)
  const steps: Step[] = [
    { id: 'pick', done: club?.tactic.userPicked === true, screen: 'squad' },
    { id: 'plan', done: seen.has('plan'), screen: 'tactics' },
    { id: 'match', done: (state.mgr?.m ?? 0) > 0, screen: 'fixtures' },
    // not under Academy only (prochallenge.ts): nobody can be signed, so the
    // step could never be ticked and the list would never clear (C1, 12 Dec;
    // in 1.9.21 too)
    ...(R2.fixAcademyStep && proBlocksSigning(state) ? [] : [{ id: 'sign' as const, done: (state.mgr?.signings ?? 0) > 0, screen: 'transfers' as const }]),
    { id: 'academy', done: seen.has('academy'), screen: 'academy' },
  ]
  return steps.every(s => s.done) ? null : steps
}

/** A visit that counts as a step done. Returns true when it changed anything,
 *  so the caller knows to save. */
export function noteStep(state: GameState, id: StepId): boolean {
  const fs = state.firstSteps
  if (!fs || fs.skipped || fs.seen.includes(id)) return false
  fs.seen.push(id)
  return true
}

/** He does not want the list: it goes for good on this career. */
export function skipFirstSteps(state: GameState): void {
  if (state.firstSteps) state.firstSteps.skipped = true
}
