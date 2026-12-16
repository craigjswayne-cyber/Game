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
// So two changes, both with the switch:
//   - THE SUMMER REVIEW. When the season is over (the rollover, after the
//     divisions have swapped) the board looks at the season it has had:
//       relegated, with confidence under DOWN_CONF: he goes;
//       a finish MISS_BY places or more below its target (a quarter of the
//       league, at least three), with confidence under MISS_CONF: he goes.
//   - THE LINE IN THE SEASON is FLOOR_FAIR (8) rather than 3 (season.ts),
//     for the same three weeks running, from his second season.
// FAIR TO A NEW MAN. Nothing here touches his first season at the club (the
// summer review waits a year, the line stays at 3 and the in-season honeymoon
// still holds), and a
// trophy at the club in the last two seasons buys a summer.
//
// Arithmetic only: no draw on any stream.
import type { GameState } from './model'
import { sortTable } from './schedule'
import { demandedFinish } from './chairman'
import { leagueTier } from './model'
import { sackManager } from './jobs'
import { R2 } from './release2'

/** with boardReview: confidence at or under this for three weeks in the season ends the job */
export const FLOOR_FAIR = 8
const DOWN_CONF = 50
const MISS_CONF = 25

export interface ReviewCtx { clubId: string; leagueId: string; pos: number; teams: number; target: number }

/** Before the board's verdict: where the season ended and what was asked. */
export function reviewBefore(state: GameState): ReviewCtx | null {
  if (!R2.boardReview || state.unemployed) return null
  const club = state.clubs[state.userClubId]
  const comp = club ? state.comps[club.leagueId] : null
  if (!club || !comp?.table.length) return null
  const pos = sortTable(comp.table).findIndex(r => r.teamId === club.id) + 1
  const teams = comp.table.length
  return { clubId: club.id, leagueId: club.leagueId, pos, teams, target: demandedFinish(state, club.id, teams).pos }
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
  const missBy = Math.max(3, Math.ceil(ctx.teams / 4))
  const missed = ctx.pos > 0 && ctx.pos >= ctx.target + missBy
  const why = down && club.boardConfidence < DOWN_CONF ? 'news.reviewWhyDown'
    : missed && club.boardConfidence < MISS_CONF ? 'news.reviewWhyTarget' : null
  if (!why) return false
  sackManager(state, 'news.sackedReview', { why_k: why } as unknown as Record<string, string>)
  return true
}
