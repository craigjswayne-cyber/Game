// ---- THE ROOM'S MOOD, AS ONE NUMBER (1.9.21, feedback 8 Dec) ----
//
// A French player: "They're happy all the time... the group gets on fine even
// though you get emails all the time saying there are tensions." Owner, 1 Dec:
// mood must impact the squad and the games, it must be a challenge to balance,
// and unhappy players bite harder.
//
// Two faults, both found in the code:
//   THE PITCH READ ONLY THE FIFTEEN. The engine took the starting XV's mean
//   morale as about 3% either way (match/setup.ts), and nothing else: a squad
//   of thirty sulking reserves cost the side on the field nothing, so long as
//   the fifteen picked were content. Now the whole senior squad's harmony
//   counts too, below HARMONY_OK, and a sour XV costs more than a happy one
//   gains (moodF).
//   THE EMAILS DID NOT READ THE ROOM. The tabloid feud (gossip.ts) sparked at
//   random between two clashing personalities, whatever their mood, and its
//   "still frosty" sequel ran on the same dice. Now two unhappy men
//   (FEUD_MOOD) fall out far more often than a content room does, which
//   still has the odd clash (owner 11 Dec: "occasional"), every feud is a
//   rift the room carries until it heals, and the sequel needs one of the
//   two still to be unhappy.
//
// The manager's club only, like the rest of the dressing-room systems: the AI
// squads' moods are not run week to week, so reading them would only move the
// world's calibration. No rng anywhere.
import { R2 } from './release2'
import type { GameState } from './model'
import { RIFT } from './bonds'

/** off switch for the probe that measures before and after (scripts/moodbite.ts) */
export const moodSwitch = { on: true }

/** harmony at or above this costs nothing */
export const HARMONY_OK = 5.5
/** and each point under it takes this much off attack and defence */
export const HARMONY_K = 0.015
/** an open rift between two seniors, or a live feud, costs the room this */
export const RIFT_COST = 0.2
/** the starting XV's mood: a point above 6.5 is worth MOOD_UP, a point under
 *  it costs MOOD_DOWN (it was 0.009 both ways) */
export const MOOD_UP = 0.009
export const MOOD_DOWN = 0.015
/** 2.0 (release2 moodBite): the 2.0 match spreads the result less on the
 *  same edge, and a sour room's cost had fallen from 10 points of win rate to
 *  7 (moodbite.ts, CI 18 Dec) */
export const MOOD_DOWN_2 = 0.025
/** a feud between two men at or under this mood is the room's mood talking,
 *  and its "still frosty" sequel only runs while one of them is */
export const FEUD_MOOD = 5.5
/** the weekly chance of a new feud when two clashing men are unhappy, and
 *  when nobody is (owner 11 Dec: "occasional", about one or two a season in
 *  a content room; gossip.ts dressingRoomFallout) */
export const SPARK_SOUR = 0.12
export const SPARK_CONTENT = 0.05
/** new feuds a season in a content room, at most (13 Dec, owner-approved:
 *  0.05 a week alone made about 2.2 and some worlds four or five in two
 *  seasons). A sour room is not capped. gossip.ts dressingRoomFallout */
export const CONTENT_FEUDS_A_SEASON = 2

/** The senior squad's harmony, 1..10: its mean mood, less the open rifts and
 *  feuds. NaN-free: an empty squad reads as content. */
export function squadHarmony(state: GameState, clubId = state.userClubId): number {
  const club = state.clubs[clubId]
  if (!club) return 7
  let sum = 0, n = 0
  const here = new Set<number>()
  for (const id of club.players) {
    const p = state.players[id]
    if (!p || p.acad || p.onLoan) continue
    sum += Number.isFinite(p.morale) ? p.morale : 6.5
    n++
    here.add(id)
  }
  if (!n) return 7
  let rifts = 0
  const bs = state.bonds
  if (bs && bs.club === clubId) for (const pr of bs.pairs) if (pr[2] <= RIFT && here.has(pr[0]) && here.has(pr[1])) rifts++
  const feuds = (state as GameState & { feuds?: { a: number; b: number }[] }).feuds ?? []
  for (const f of feuds) if (here.has(f.a) && here.has(f.b)) rifts++
  return Math.max(1, sum / n - rifts * RIFT_COST)
}

/** What the room's harmony does to the side: 1 at HARMONY_OK and above. */
export const harmonyF = (h: number): number => (!moodSwitch.on || h >= HARMONY_OK ? 1 : 1 - HARMONY_K * (HARMONY_OK - h))

/** What the starting XV's mean mood does to the side. */
export const moodF = (avg: number, user: boolean): number =>
  1 + (avg - 6.5) * (moodSwitch.on && user && avg < 6.5 ? (R2.moodBite ? MOOD_DOWN_2 : MOOD_DOWN) : MOOD_UP)

/** Is this man unhappy enough to feud, and for its sequel to run? With the
 *  rules off (the probes' before), anyone is. */
export const feudMood = (m: number): boolean => !moodSwitch.on || m <= FEUD_MOOD
