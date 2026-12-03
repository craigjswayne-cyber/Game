// The coaching an AI side turns up with, in one place: setup.ts applies it to
// the units at kick-off and selection.ts reads the same figure for strength on
// paper, so the room the manager reads is the one the engine hears.
import type { GameState } from '../model'

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

/**
 * THE DIVISION'S SHARE OF A COACHING DEPARTMENT (1.9.19, player report).
 *
 * "Whenever you take over a team the defence is really bad." He was at a
 * National One club, and the cause was arithmetic. Every AI club carried the
 * same flat baseline, 2.6% to 4.0% on every unit, which is two to three badge
 * levels of the manager's own staff (1.3% a level). A top-flight manager
 * inherits about that. A National One manager inherits empty posts, and no
 * coach above level one will join a club of that reputation: the best he
 * could ever hire was half of what the weakest side in his league was given.
 *
 * The baseline is still flat WITHIN a league, with the same light tilt for
 * reputation: every club in a division is coached about as well as its
 * neighbours. What moves is the division. It is scaled by the league's median
 * reputation, 1 from 65 up (every top flight but the American one, so no
 * top-flight figure changes) down to 0.35 at the foot:
 *
 *   English Premier Division  median 81   x1.00   3.4% to 4.0%   unchanged
 *   Championship              median 52   x0.63   1.7% to 2.1%   was 2.7% to 3.3%
 *   National One              median 41   x0.35   0.9% to 1.0%   was 2.6% to 2.9%
 *
 * So a level-one coach (1.3%) is worth having in National One, and level two
 * (2.6%) puts a Championship manager in front of his division, which is the
 * relation the top flight always had. A national side has no league and keeps
 * the figure it had.
 *
 * Deterministic: reputations only, nothing drawn.
 */
export function leagueCoachScale(state: GameState, teamId: string): number {
  const club = state.clubs[teamId]
  const ids = club ? state.comps[club.leagueId]?.teamIds : undefined
  if (!ids || !ids.length) return 1
  const reps = ids.map(id => state.clubs[id]?.rep).filter((r): r is number => typeof r === 'number').sort((a, b) => a - b)
  if (!reps.length) return 1
  const median = reps[Math.floor(reps.length / 2)]
  return clamp((median - 30) / 35, 0.35, 1)
}

/** What an AI side's coaching adds to attack and defence, as a fraction. */
export function clubCoaching(state: GameState, teamId: string): number {
  const rep = state.clubs[teamId]?.rep ?? 60
  // 0 at rep 40, 1 at rep 90, so the tilt is gentle and bounded at both ends
  const tilt = clamp((rep - 40) / 50, 0, 1)
  return (0.026 + 0.014 * tilt) * leagueCoachScale(state, teamId)
}
