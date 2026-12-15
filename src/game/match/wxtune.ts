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
  /** THE PITCH STAYS WET AFTER THE RAIN (favprobe). 2.0 dried the pitch and
   *  the ball the minute the rain stopped: the weather word the engine reads
   *  for a wet ball (the units, the levelled contest, the plans that suit the
   *  wet, the goal kicking) followed the rain itself, and rain clears far more
   *  often than it arrives in an afternoon. Over six worlds' seasons (24,000
   *  ticks) the engine played 25.3% of its minutes wet or damp against 35.0%
   *  of forecasts, and a wet day was rarely wet for the whole match, so the
   *  two things the 1.9.21 balance gives a wet day (a levelled contest and
   *  the plans that suit it, tick.ts wxLevel and styles.ts COND_K) lost their
   *  hold: favprobe read the weather adding +0.1 points of upsets (main +1.8)
   *  and the opposition plan +1.0 (main +2.3).
   *  Now the surface dries this much a four-minute tick once the rain stops:
   *  a pitch that has been rained on stays wet or damp for the rest of the
   *  afternoon, as a real one does. The rain itself, the mud, the commentary
   *  and the picture follow the sky as before. */
  dryRate: 0.01,
  /** AND RAIN ARRIVES IN A DRY-FORECAST MATCH LESS OFTEN, so the season stays
   *  as wet as its forecasts. With the pitch holding it, rain that arrives
   *  now changes the rest of the match, and at 2.0's rate (17% of dry
   *  forecasts saw some) the season's minutes went to 39.5% wet or damp and
   *  the world's scoring fell (1,200 seeded fixtures 50.0 points, step 2
   *  50.7; teamtalkprobe's world season under its 48 floor). At this share of
   *  2.0's rate 7% of dry forecasts see rain arrive, the minutes are 35.3%
   *  wet or damp (forecasts 35.0%) and the scoring is step 2's (50.8).
   *  Measured on favprobe's fixtures (four sets of dice, about 3,060 paired
   *  matches): the weather adds +2.1 points of upsets (2.0 as recorded +0.8,
   *  rules off with the forecast all match +2.6). */
  arrive: 0.35,
}

/** the tuning is on for this match */
export function wxTuned(ctx: Pick<LiveCtx, 'sky'>): boolean {
  return !!ctx.sky && R2.matchRules && R2.weatherTune
}
