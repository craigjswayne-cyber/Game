// ---- THE BOARD'S SEASON REVIEW (release2 boardReview; QA M1, 16 Dec) ----
//
// No manager was sacked in 30 autopilot career-seasons. Vannes went down from
// the Elite 14 and the board sat under 10 for fifteen weeks of the next
// season, at 3.1 at its lowest, and kept him: the only sacking was in the
// season, at confidence 3 or less for three weeks running, and a board that
// hovered between 3 and 15 never got there. Real clubs very often change
// their coach after relegation, and after a season far below what the board
// asked for.
//
// So, with the switch, THE SUMMER REVIEW (Craig, 16 Dec: "very unhappy
// board"). When the season is over (the rollover, after the divisions have
// swapped) a board whose club went down, and which is very unhappy with him
// (confidence under DOWN_CONF, where the game's own bar turns red and the
// boardroom is "losing patience"), lets him go. Nothing else: a season under
// target is the in-season rule's business, as before (confidence 3 or less
// for three weeks running), so sackings stay rare and each one is a
// relegated club or a club in real meltdown.
// FAIR TO A NEW MAN. His first season at the club is never reviewed (the
// board waits a year; the in-season honeymoon still holds), and a trophy at
// the club in the last two seasons buys a summer.
//
// Arithmetic only: no draw on any stream.
import type { GameState } from './model'
import { leagueTier } from './model'
import { sackManager } from './jobs'
import { warnedInTime } from './finalwarn'
import { R2 } from './release2'

/** relegated with confidence under this ends the job at the summer review */
export const DOWN_CONF = 25

export interface ReviewCtx { clubId: string; leagueId: string }

/** Before the divisions swap: the league the season was played in. */
export function reviewBefore(state: GameState): ReviewCtx | null {
  if (!R2.boardReview || state.unemployed) return null
  const club = state.clubs[state.userClubId]
  if (!club) return null
  return { clubId: club.id, leagueId: club.leagueId }
}

/** After the divisions have swapped: the review. True when he was let go. */
export function reviewAfter(state: GameState, ctx: ReviewCtx | null): boolean {
  if (!ctx || !R2.boardReview || state.unemployed || state.userClubId !== ctx.clubId) return false
  const club = state.clubs[ctx.clubId]
  if (!club) return false
  // his first season at the club: the board waits a year
  if ((state.tenureStart ?? -1) >= state.season) return false
  // silverware at the club in the last two seasons buys a summer
  if ((state.mgr?.trophies ?? []).some(x => x.clubId === club.id && x.season >= state.season - 1)) return false
  const down = leagueTier(club.leagueId) > leagueTier(ctx.leagueId)
  if (!down || club.boardConfidence >= DOWN_CONF) return false
  // and never without the final warning and time to act on it (finalwarn.ts)
  if (R2.finalWarn203 && !warnedInTime(state)) return false
  sackManager(state, 'news.sackedReview', { why_k: 'news.reviewWhyDown' })
  return true
}
