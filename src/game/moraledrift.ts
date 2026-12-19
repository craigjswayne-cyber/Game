// ---- MORALE FINDS ITS LEVEL (release2 moraleDrift; QA M7, 16 Dec) ----
//
// A losing squad's morale sank to 1.1 to 1.3 out of 10 and stayed there for
// fifteen weeks and more, and kept falling through the close season when no
// match was played (Newcastle seed 202, Vannes 303, Exeter women 505). Every
// man at 1 in 10 for months reads as broken, not as a bad season. Three rules,
// each a rugby reason, applied at the end of every week to every club's men:
//
//   - A WEEK WITHOUT A MATCH settles a man: a quarter of the way back toward
//     NEUTRAL. Results move morale; a fortnight's break takes the edge off it.
//   - THE FLOOR. Below FLOOR a man is pulled half the way back up each week:
//     a squad that keeps losing stays low (2 to 3), it does not sit at 1.
//   - PRE-SEASON. At the rollover every man starts the new season most of
//     the way back to neutral (RESET keeps a third of where he was): a new
//     season, new faces, a clean slate, with the memory of the old one.
//
// Arithmetic only, no draw on any stream. Off: morale as before, exactly.
import type { GameState } from './model'
import { R2 } from './release2'

export const NEUTRAL = 6
export const FLOOR = 3
const SETTLE = 0.25
const LIFT = 0.5
const RESET_KEEP = 1 / 3

/** End of the week, before the advance: settle the men who did not play. */
export function moraleWeek(state: GameState): void {
  if (!R2.moraleDrift) return
  const played = new Set<string>()
  for (const f of state.fixtures) {
    if (f.played && f.week === state.week) { played.add(f.homeId); played.add(f.awayId) }
  }
  for (const club of Object.values(state.clubs)) {
    const rested = !played.has(club.id)
    for (const id of club.players) {
      const p = state.players[id]
      if (!p || !Number.isFinite(p.morale)) continue
      let m = p.morale
      if (rested) m += (NEUTRAL - m) * SETTLE
      if (m < FLOOR) m += (FLOOR - m) * LIFT
      p.morale = Math.round(m * 100) / 100
    }
  }
}

/** The rollover: every man most of the way back to neutral. */
export function moralePreseason(state: GameState): void {
  if (!R2.moraleDrift) return
  for (const p of Object.values(state.players)) {
    if (!Number.isFinite(p.morale)) continue
    p.morale = Math.round((NEUTRAL + (p.morale - NEUTRAL) * RESET_KEEP) * 100) / 100
  }
}
