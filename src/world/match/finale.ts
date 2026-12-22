/**
 * ---- THE TIGHT FINISH (Craig, 21 Dec 2026) ----
 *
 * "One thing I really liked in v1.9.21: if a game is tight in the last 10
 *  minutes then the game, even on Fast, slows down... try-saving tackles,
 *  turnovers won, knock-ons and such build the excitement, drop goal attempts.
 *  Both teams trying to win it, but 2.0.0 seemed to not have that?"
 *
 * Measured first (scripts/finishprobe.ts). The engine had not lost it: a third
 * of games are within seven at 70 minutes in both, and 2.0 writes as many late
 * tackles, turnovers, knock-ons and drop-goal attempts per tight finish as
 * 1.9.22, a few more. What changed was the telling:
 *
 *   - 1.9.21's clips ran at 1.25 times real time on Fast (Clip.tsx speed 0.8),
 *     the ground's at 1.78 (Fast's 1.6 times its 1/0.9), so on Fast every late
 *     moment went by 42% quicker; the close-finish stretch (x1.45) reached the
 *     commentary lines only, never the moments or the pause after them
 *   - at Key the defence's late moments were partly left out: a knock-on never
 *     came on, a goal-line stand only after four phases, and a missed drop goal
 *     was passed over by the Key Moments ticker
 *   - Skip from the hour ran straight through the finish to full time, the
 *     assistant taking every kick at goal on the way
 *
 * So, in the last ten minutes of a game within seven (the scorebug's own test,
 * screen.ts tenseAt), on the ground's screen: the pace is never quicker than
 * Normal, so Fast slows down too, and each moment gets a longer beat after it;
 * the finish is called when it starts; the defence's late moments and drop-goal
 * attempts all come on at Key (highlight/build.ts, highlights.ts, defmoments.ts,
 * behind release2 defHighlights); and Skip stops at the start of the finish,
 * then needs a second tap to go on to full time. Presentation only: the engine
 * plays the same match, and no result moves.
 */

/** the fastest the finish is told: Normal (Live3D PACE[1]) */
export const FINALE_PACE = 1
/** the game's own paces run 0.7 to 1.6 (Live3D PACE); a probe's ?m3dspeed is left alone */
const GAME_PACE_MAX = 2

/** The pace to tell the story at: `pace` normally, never quicker than Normal in
 *  a tight finish (Slow stays Slow). */
export function finalePace(pace: number, tense: boolean): number {
  return tense && pace > FINALE_PACE && pace < GAME_PACE_MAX ? FINALE_PACE : pace
}

/** the pause on the last frame of a moment: 0.3 s, and 0.9 s in a tight finish
 *  so the tackle, the knock-on or the kick that missed is taken in */
export const momentHold = (tense: boolean) => tense ? 0.9 : 0.3

/** each commentary line in a tight finish stays this much longer (unchanged since 6 Dec) */
export const FINALE_LINE = 1.45

/** how long a first tap of Skip in the finish waits for the second (ms) */
export const SKIP_CONFIRM_MS = 3500

/**
 * Where Skip stops: the first line from `from` on (before `to`) that is in the
 * tight finish, when the story was not in it yet; `to` otherwise. `tense` is
 * the screen's own test.
 */
export function skipStop(from: number, to: number, tense: (i: number) => boolean): number {
  if (from > 0 && tense(from - 1)) return to
  for (let i = Math.max(0, from); i < to; i++) if (tense(i)) return i
  return to
}
