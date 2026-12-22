/**
 * ---- WHAT THE SKY DOES TO THE RUGBY, TICK BY TICK (2.0) ----
 *
 * elements.ts writes the day as a timeline; this reads it into the match:
 *
 *   the weather word   follows the sky (rain arriving, clearing, a squall,
 *                      the wind getting up), so every lever 1.9.20 already
 *                      pulls for a wet ball, a damp pitch, snow and wind
 *                      (units, goal kicking, the kicking styles, the hidden
 *                      mudlarks, commentary) changes when the sky does
 *   the light          dusk at a ground with poor floodlights: hands and
 *                      boots both go; a stadium's lights cost nothing
 *   the low sun        the side looking into it drops high balls
 *   fog                kicking for territory and at goal both worse
 *   mud                builds with the rain where the pitch does not drain:
 *                      handling suffers, legs go sooner, scrums and rucks
 *                      collapse into penalties
 *   the wind           down the pitch: territory and goal kicking for the
 *                      side that has it, the other way after half time
 *   frost              hard ground: more injuries, the old men feel it
 *
 * No draw on the match dice anywhere here (the timeline is hashed), and the
 * units are only rebuilt when what the sky does to them actually changes.
 */
import type { GameState } from '../model'
import { goalPenaltyOf } from '../conditions'
import { type DayPlan, type Sky, weatherAt } from './elements'
import { skyUnits } from './field'
import { clockOnly, type LiveCtx, pushLine } from './live'
import type { SideCtx } from './side'
import { teamShort } from './selection'
import { WX_TUNE, wxTuned } from './wxtune'
import { R2 } from '../release2'

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

/** which way the wind helps this side in this half: +1 behind them, -1 in their faces */
export function windFor(plan: DayPlan, home: boolean, secondHalf: boolean): number {
  const d = plan.windDir * (home ? 1 : -1) * (secondHalf ? -1 : 1)
  return d
}

/** the end of the ground this side attacks in this half: the home side
 *  attacks plan.homeFirst in the first half, the away side the other end, and
 *  both turn round at half time */
export function endAttacked(plan: Pick<DayPlan, 'homeFirst'>, home: boolean, secondHalf: boolean): 1 | -1 {
  return ((plan.homeFirst ?? 1) * (home ? 1 : -1) * (secondHalf ? -1 : 1)) as 1 | -1
}

/** the side looking into the low sun when the high ball comes down: whichever
 *  side attacks the end of the ground the sun sets behind, in this half */
export function inTheSun(plan: Pick<DayPlan, 'homeFirst' | 'sunEnd'>, home: boolean, secondHalf: boolean): boolean {
  return endAttacked(plan, home, secondHalf) === plan.sunEnd
}

/**
 * The sky on a side's units. Runs after applyModifiers on every rebuild
 * (field.ts recomputeSideUnits), so it starts from clean units each time and
 * a second call lands where the first did.
 */
export function applySky(state: GameState, ctx: LiveCtx, side: SideCtx) {
  const plan = ctx.sky, sky0 = ctx.skyAt
  if (!plan || !sky0) return
  // step 3 (wxtune.ts quantise): the step of sky the rebuild key reads, not
  // the exact levels of the tick it rebuilt on
  const qz = WX_TUNE.quantise && wxTuned(ctx)
  const sky = qz ? stepOf(sky0) : sky0
  const home = side === ctx.home
  const second = (ctx.skyTickNow ?? ctx.tick) >= 10
  const u = side.units
  // THE LIGHT. Below about four-fifths of a clear day the ball is harder to see
  if (sky.vis < 0.8) {
    const f = 0.8 - sky.vis
    u.attack *= 1 - f * 0.22
    u.kicking *= 1 - f * 0.1
  }
  // THE LOW SUN, in one side's eyes
  if (sky.sunLow > 0 && inTheSun(plan, home, second)) u.defence *= 1 - 0.035 * sky.sunLow
  // FOG
  if (sky.fog > 0) u.kicking *= 1 - 0.07 * sky.fog
  // DEW: a greasy ball on a dry evening, a touch of what rain does to hands
  if ((sky.dew ?? 0) > 0) u.attack *= 1 - 0.03 * (sky.dew ?? 0)
  // MUD
  const mud = qz ? q(ctx.mud ?? 0, 8) / 8 : ctx.mud ?? 0
  if (mud > 0) {
    u.attack *= 1 - 0.035 * mud
    side.penRisk *= 1 + 0.12 * mud
    side.drainF *= 1 + 0.06 * mud
  }
  // THE WIND, down the pitch: the side with it kicks its goals easier
  const w = sky.wind * plan.windAlong
  if (w > 0.15) side.goalBonus += 0.06 * w * windFor(plan, home, second)
  // THE COLD: frost or snow, and the old men in the side feel it first
  if (plan.frozen || sky.snow) {
    let n = 0, old = 0
    for (const id of side.onPitch) { const p = state.players[id]; if (!p) continue; n++; if (p.age >= 31) old++ }
    if (n) side.drainF *= 1 + 0.06 * (old / n)
  }
}

/** the territory the wind gives the home side this tick (into the line's push) */
export function windPush(ctx: LiveCtx): number {
  const plan = ctx.sky, sky = ctx.skyAt
  if (!plan || !sky) return 0
  return 2.0 * sky.wind * plan.windAlong * windFor(plan, true, (ctx.skyTickNow ?? ctx.tick) >= 10)
}

/** what the sky does to the injury roll this tick */
export function skyInjury(ctx: LiveCtx): number {
  const plan = ctx.sky
  if (!plan) return 1
  return plan.frozen ? 1.15 : 1
}

const q = (v: number, steps: number) => Math.round(v * steps)
/** the sky as the rebuild key sees it (keyOf): each level on its step */
function stepOf(sky: Sky): Sky {
  return {
    ...sky, dew: q(sky.dew ?? 0, 4) / 4, vis: sky.vis < 0.8 ? q(sky.vis, 10) / 10 : sky.vis,
    sunLow: q(sky.sunLow, 4) / 4, fog: q(sky.fog, 4) / 4, wind: q(sky.wind, 6) / 6,
  }
}
const WORD: Record<string, number> = { Dry: 0, Damp: 1, Rain: 2, Snow: 3, Wind: 4 }
/** WHAT THE SKY DOES TO THE UNITS, AS ONE NUMBER (step 3, perfprobe): the
 *  weather word and each quantised level packed in a mixed radix, so two
 *  ticks share a key exactly when the old string key ("Rain|2|8|0|...") was
 *  the same, without building a string on every tick of every match. Each
 *  digit's range: dew 0-4, light 0-8, low sun 0-4, fog 0-4, mud 0-8, wind
 *  0-6, the half 1-2, snow 0-1 (a radix of 16 each leaves room to spare). */
const keyOf = (w: string, ctx: LiveCtx, sky: Sky, tick: number) => {
  let k = WORD[w] ?? 5
  k = k * 16 + q(sky.dew ?? 0, 4)
  k = k * 16 + q(sky.vis < 0.8 ? sky.vis : 0.8, 10)
  k = k * 16 + q(sky.sunLow, 4)
  k = k * 16 + q(sky.fog, 4)
  k = k * 16 + q(ctx.mud ?? 0, 8)
  k = k * 16 + q(sky.wind, 6)
  k = k * 4 + (tick >= 10 ? 2 : 1)
  return k * 2 + (sky.snow ? 1 : 0)
}

/**
 * The top of every tick: move the sky on, rebuild what it changed, and say
 * so when a watcher would notice. Called from simTick before anything rolls.
 */
export function skyTick(state: GameState, ctx: LiveCtx, tick: number, min: number) {
  const plan = ctx.sky
  if (!plan) return
  ctx.skyTickNow = tick
  const sky = plan.ticks[Math.min(19, tick)]
  const was = ctx.skyAt
  ctx.skyAt = sky
  // the mud comes with the rain where the pitch cannot take it, and dries slowly
  ctx.mud = clamp((ctx.mud ?? 0) + sky.rain * (1 - plan.drains) * 0.07 - (sky.rain < 0.05 ? 0.006 : 0), 0, 1)
  // kept by tick for the world view, so the picture reads the engine's own mud
  ;(ctx.mudAt ??= [])[tick] = ctx.mud

  // what the sky is doing (the commentary's word), and what the pitch and the
  // ball are (the engine's word): the same, unless the step 3 tuning keeps
  // the surface wet after the rain stops (wxtune.ts dryRate)
  const w = weatherAt(sky)
  let wEng = w
  const tuned = wxTuned(ctx)
  if (tuned && WX_TUNE.dryRate > 0) {
    ctx.surfWet = ctx.surfWet == null ? sky.rain : Math.max(sky.rain, ctx.surfWet - WX_TUNE.dryRate)
    wEng = weatherAt(sky, ctx.surfWet)
  }
  const was0 = tuned ? ctx.skyWord ?? ctx.weather : ctx.weather
  const changed = w !== was0
  const said = (ctx.skySaid ??= {})
  // `quiet`: the line is not true of what the commentary has told the watcher,
  // so it is not written; its minute still moves the clock and its gate is
  // still stamped, exactly as if it had been said, so the match is the same
  // match to the minute (live.ts clockOnly, the silent match's rule)
  const say = (k: string, v?: Record<string, string | number>, quiet = false) => {
    if (said[k] == null || tick - said[k] >= 5) {
      said[k] = tick
      if (quiet) clockOnly(ctx, min)
      else pushLine(state, ctx, min, 'SUB', null, k, v)
    }
  }
  // WHAT THE WATCHER HAS BEEN TOLD ABOUT THE RAIN (QA audit N2, 16 Dec 2026).
  // The lines followed the sky's word from tick to tick, and the word "Damp"
  // covers both a wet pitch after the morning's rain and a drizzle falling,
  // so a Damp kick-off ("a greasy surface after the morning's rain") that
  // dried out was told "The rain has cleared" with no rain fallen, and rain
  // easing to Damp and back read "The heavens have opened" twice with no
  // clearing between. The commentary now keeps the last state it described:
  // rain is only said to start when it was not already falling as far as the
  // watcher knows, and only said to clear when rain or drizzle was described.
  const wet = (x: string) => x === 'Rain' || x === 'Snow'
  if (ctx.skyTold == null) ctx.skyTold = wet(was0) ? 'rain' : 'dry'
  if (changed && tick > 0) {
    // off (commText), every line is said as 1.9.22 said it
    const told = R2.commText ? ctx.skyTold : 'keep'
    if (wet(w) && !wet(was0)) { say(was0 === 'Damp' ? 'comm.skyRainHeavy' : 'comm.skyRainStart', undefined, told === 'rain'); ctx.skyTold = 'rain' }
    else if (w === 'Damp' && was0 !== 'Rain') { say('comm.skyDrizzle', undefined, told === 'rain' || told === 'drizzle'); if (ctx.skyTold === 'dry') ctx.skyTold = 'drizzle' }
    else if ((w === 'Dry' || w === 'Wind') && (was0 === 'Rain' || was0 === 'Damp')) { say('comm.skyRainClear', undefined, told === 'dry'); ctx.skyTold = 'dry' }
    if (w === 'Wind' && was0 !== 'Wind') say('comm.skyWindUp')
  }
  if (tuned) ctx.skyWord = w
  ctx.weather = wEng
  ctx.goalPenalty = goalPenaltyOf(wEng) + 0.04 * sky.fog + (sky.vis < 0.6 ? 0.02 : 0)

  // the moments a watcher sees coming
  if (tick === 0 && plan.frozen) say('comm.skyFrozen')
  if ((tick === 0 || tick === 10) && sky.wind * plan.windAlong > 0.4) {
    const withIt = windFor(plan, true, tick >= 10) > 0 ? ctx.home : ctx.away
    say(tick === 0 ? 'comm.skyWindFirst' : 'comm.skyWindSecond', { team: teamShort(state, withIt.teamId) })
  }
  if (was && was.day >= 0.75 && sky.day < 0.75) say(plan.floods < 0.6 ? 'comm.skyDarkPoor' : 'comm.skyLights')
  if (was && was.sunLow < 0.3 && sky.sunLow >= 0.3) {
    const into = inTheSun(plan, true, tick >= 10) ? ctx.home : ctx.away
    say('comm.skySunLow', { team: teamShort(state, into.teamId) })
  }
  if (was && was.fog < 0.3 && sky.fog >= 0.3) say('comm.skyFog')
  if (was && (was.dew ?? 0) < 0.4 && (sky.dew ?? 0) >= 0.4 && said['comm.skyDew'] == null) say('comm.skyDew')
  if ((ctx.mud ?? 0) >= 0.45 && said['comm.skyMud'] == null) say('comm.skyMud')

  // rebuild only when what the sky does to the units has moved
  const key = keyOf(wEng, ctx, sky, tick)
  if (key !== ctx.skyKey) {
    ctx.skyKey = key
    skyUnits(state, ctx, ctx.home)
    skyUnits(state, ctx, ctx.away)
  }
}
