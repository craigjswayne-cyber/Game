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
 *   lightning          play stops; legs get some rest and go cold
 *
 * No draw on the match dice anywhere here (the timeline is hashed), and the
 * units are only rebuilt when what the sky does to them actually changes.
 */
import type { GameState } from '../model'
import { goalPenaltyOf } from '../conditions'
import { type DayPlan, type Sky, weatherAt } from './elements'
import { recomputeSideUnits } from './field'
import { type LiveCtx, pushLine } from './live'
import type { SideCtx } from './side'

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

/** which way the wind helps this side in this half: +1 behind them, -1 in their faces */
export function windFor(plan: DayPlan, home: boolean, secondHalf: boolean): number {
  const d = plan.windDir * (home ? 1 : -1) * (secondHalf ? -1 : 1)
  return d
}

/** the side looking into the low sun when the high ball comes down */
function inTheSun(plan: DayPlan, home: boolean, secondHalf: boolean): boolean {
  return (plan.sunEnd === 1) === (home !== secondHalf)
}

/**
 * The sky on a side's units. Runs after applyModifiers on every rebuild
 * (field.ts recomputeSideUnits), so it starts from clean units each time and
 * a second call lands where the first did.
 */
export function applySky(state: GameState, ctx: LiveCtx, side: SideCtx) {
  const plan = ctx.sky, sky = ctx.skyAt
  if (!plan || !sky) return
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
  const mud = ctx.mud ?? 0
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
  return (plan.frozen ? 1.15 : 1) * (ctx.coldRestart === (ctx.skyTickNow ?? ctx.tick) ? 1.3 : 1)
}

const q = (v: number, steps: number) => Math.round(v * steps)
const keyOf = (ctx: LiveCtx, sky: Sky, tick: number) =>
  `${q(sky.dew ?? 0, 4)}|${q(sky.vis < 0.8 ? sky.vis : 0.8, 10)}|${q(sky.sunLow, 4)}|${q(sky.fog, 4)}|${q(ctx.mud ?? 0, 8)}|${q(sky.wind, 6)}|${tick >= 10 ? 2 : 1}|${sky.snow ? 1 : 0}`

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

  const w = weatherAt(sky)
  const changed = w !== ctx.weather
  const said = (ctx.skySaid ??= {})
  const say = (k: string, v?: Record<string, string | number>) => { if (!said[k] || tick - said[k] >= 5) { said[k] = tick; pushLine(state, ctx, min, 'SUB', null, k, v) } }
  if (changed && tick > 0) {
    const wet = (x: string) => x === 'Rain' || x === 'Snow'
    if (wet(w) && !wet(ctx.weather)) say(ctx.weather === 'Damp' ? 'comm.skyRainHeavy' : 'comm.skyRainStart')
    else if (w === 'Damp' && ctx.weather !== 'Rain') say('comm.skyDrizzle')
    else if ((w === 'Dry' || w === 'Wind') && (ctx.weather === 'Rain' || ctx.weather === 'Damp')) say('comm.skyRainClear')
    if (w === 'Wind' && ctx.weather !== 'Wind') say('comm.skyWindUp')
  }
  ctx.weather = w
  ctx.goalPenalty = goalPenaltyOf(w) + 0.04 * sky.fog + (sky.vis < 0.6 ? 0.02 : 0)

  // the moments a watcher sees coming
  if (tick === 0 && plan.frozen) say('comm.skyFrozen')
  if ((tick === 0 || tick === 10) && sky.wind * plan.windAlong > 0.4) {
    const withIt = windFor(plan, true, tick >= 10) > 0 ? ctx.home : ctx.away
    say(tick === 0 ? 'comm.skyWindFirst' : 'comm.skyWindSecond', { team: state.clubs[withIt.teamId]?.short ?? state.clubs[withIt.teamId]?.name ?? '' })
  }
  if (was && was.day >= 0.75 && sky.day < 0.75) say(plan.floods < 0.6 ? 'comm.skyDarkPoor' : 'comm.skyLights')
  if (was && was.sunLow < 0.3 && sky.sunLow >= 0.3) {
    const into = inTheSun(plan, true, tick >= 10) ? ctx.home : ctx.away
    say('comm.skySunLow', { team: state.clubs[into.teamId]?.short ?? state.clubs[into.teamId]?.name ?? '' })
  }
  if (was && was.fog < 0.3 && sky.fog >= 0.3) say('comm.skyFog')
  if (was && (was.dew ?? 0) < 0.4 && (sky.dew ?? 0) >= 0.4 && !said['comm.skyDew']) say('comm.skyDew')
  if ((ctx.mud ?? 0) >= 0.45 && !said['comm.skyMud']) say('comm.skyMud')

  // LIGHTNING: the players are taken off; they rest, and they go cold
  if (sky.lightning) {
    say('comm.skyLightning')
    // THE STORM THAT DOES NOT MOVE ON: play never restarts. The tick stops
    // here (tick.ts) and the whistle is finalize.ts blowAbandoned's.
    if (ctx.abandonable && plan.abandonTick === tick) {
      ctx.abandoned = min
      return
    }
    for (const s of [ctx.home, ctx.away]) for (const id of s.onPitch) s.energy.set(id, Math.min(100, (s.energy.get(id) ?? 70) + 12))
    say('comm.skyResume')
    ctx.coldRestart = tick
  }

  // rebuild only when what the sky does to the units has moved
  const key = `${w}|${keyOf(ctx, sky, tick)}`
  if (key !== ctx.skyKey) {
    ctx.skyKey = key
    recomputeSideUnits(state, ctx, ctx.home)
    recomputeSideUnits(state, ctx, ctx.away)
  }
}
