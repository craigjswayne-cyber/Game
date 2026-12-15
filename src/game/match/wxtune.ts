/**
 * ---- STEP 3: 2.0'S WEATHER, TUNED (release2.ts weatherTune) ----
 *
 * Craig's launch week, 15 Dec 2026: step 3 turns on 2.0's match rules (the
 * conditions engine, match/elements.ts and match/sky.ts). Played as recorded,
 * the weather moved a few of the 1.9.21 balance checks out of their bands.
 * Each change below is small, has one reason, and acts only with matchRules
 * and weatherTune both on and a day plan in the match (ctx.sky); with the
 * switch off the engine is 2.0's exactly as recorded on 15 Dec.
 *
 * An object so a probe can try other values; the game never writes it.
 */
import { R2 } from '../release2'
import type { LiveCtx } from './live'

export const WX_TUNE = {
  /** THE SKY'S HOLD ON THE UNITS MOVES IN STEPS (creditprobe). sky.ts rebuilds
   *  a side's units only when a quantised level moves (the light in tenths,
   *  the mud in eighths, the wind in sixths...), but laid the exact levels of
   *  the tick it happened to rebuild on, so the same men under the same step
   *  of sky could carry units a little different from a fresh build a tick
   *  later. The units now read the step itself: any rebuild under the same
   *  sky lands on the same numbers. */
  quantise: true,
}

/** the tuning is on for this match */
export function wxTuned(ctx: Pick<LiveCtx, 'sky'>): boolean {
  return !!ctx.sky && R2.matchRules && R2.weatherTune
}
