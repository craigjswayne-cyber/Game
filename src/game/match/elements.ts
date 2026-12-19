/**
 * ---- THE ELEMENTS: THE DAY CHANGES AS THE MATCH IS PLAYED (2.0) ----
 *
 * Owner, 5 Dec 2026: "think of all the circumstances that could be faced and
 * build those into the game with implications. It should be complex. A game
 * could start light and low winter sun in the winter but by the end finish
 * dark and raining. Random rain happens in games too." (Lightning was in the
 * first cut and was taken out, owner 6 Dec 2026: "Pull that lightning
 * feature. Not needed.")
 *
 * 1.9.20 gave each fixture one sky for eighty minutes (conditions.ts). That
 * sky is still the forecast and still how the afternoon STARTS; this module
 * turns it into a timeline, one entry per four-minute tick:
 *
 *   the clock    a kick-off time (15:00 most Saturdays, Friday and Saturday
 *                nights under lights, early and late slots), the halves and
 *                the interval on a real clock
 *   the light    sunset from the ground's latitude and the week (a 15:00
 *                kick-off in a northern December is dusk by the hour mark),
 *                then the floodlights, which a club field barely has
 *   the sun      low in the sky for the last stretch before sunset, and all
 *                afternoon in midwinter, straight down one end of the ground
 *   rain         arriving, easing, clearing, squalls; snow on the coldest days
 *   wind         a strength that gusts and a direction along the pitch, so
 *                one side has it in the first half and the other in the second
 *   fog          on still winter evenings
 *   frost        hard ground on the coldest dry days
 *
 * DETERMINISTIC AND OFF THE SHARED DICE. Everything here is a hash of the
 * world's seed, the season and the fixture, exactly as conditions.ts draws the
 * day, so a match replays the same and no other roll in the world moves
 * because the weather did. What each of these DOES to the rugby is in
 * applySky (units, through the one rebuild every side already has) and in the
 * tick (territory, injuries, energy, the stoppage).
 */
import type { Fixture, GameState, Weather } from '../model'
import { groundLevel, seasonStart } from '../model'
import { hashString, mulberry32 } from '../rng'
import { climateOf } from '../geo'
import { groundYear } from '../conditions'
import { R2 } from '../release2'
import { WX_TUNE } from './wxtune'

export interface Sky {
  /** 0 dry .. 1 a downpour (snow when `snow`) */
  rain: number
  snow: boolean
  /** 0 still .. 1 a gale */
  wind: number
  /** 0 clear .. 1 thick */
  fog: number
  /** dew on the grass after dark on a still, dry evening: a greasy ball with no rain, 0 .. 1 */
  dew?: number
  /** daylight on the pitch, 0 dark .. 1 full day (before the floodlights) */
  day: number
  /** what the players can actually see by: daylight or the floodlights, whichever is more */
  vis: number
  /** the sun low and in somebody's eyes, 0 .. 1 */
  sunLow: number
  /** the clock time this tick starts, hours (15.5 = half past three) */
  clock: number
}

export interface DayPlan {
  /** kick-off, local hours */
  ko: number
  sunset: number
  /** +1: the wind blows towards the away try line (home has it in the first half), -1 the other way */
  windDir: 1 | -1
  /** how much of the wind runs down the pitch rather than across it, 0..1 */
  windAlong: number
  /** THE END OF THE GROUND the sun sets behind, +1 or -1. Fixed for the ground
   *  (its orientation does not change from week to week): the same end at
   *  every match there. Whoever attacks that end in a half looks into it. */
  sunEnd: 1 | -1
  /** the end the home side attacks in the first half (the toss), +1 or -1; it
   *  turns round at half time. A plan saved before 2.0 review M-1 has none and
   *  reads as +1, which is exactly how it was played. */
  homeFirst?: 1 | -1
  /** the floodlights: 0 none .. 1 a stadium's */
  floods: number
  /** the ground is hard with frost */
  frozen: boolean
  /** how much the pitch drains: 1 artificial (no mud at all) .. 0 a bog */
  drains: number
  ticks: Sky[]
}

// a rearranged fixture (postpone.ts) is a new afternoon: its new week goes
// into the hash, so a called-off match does not meet the same sky again
const hashOf = (state: GameState, fx: Pick<Fixture, 'id' | 'week' | 'postponedFrom'>, salt: number) =>
  mulberry32(((state.seed ^ Math.imul((fx.id | 0) + 7 + (fx.postponedFrom != null ? Math.imul(fx.week | 0, 131) : 0), salt)
    ^ Math.imul(state.season | 0, 0x2F3A9D1)) >>> 0) || 1)

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

/** the floodlights a ground has, by its level: a club field has a few poles,
 *  a stadium is lit like day. The level is the Infrastructure screen's own
 *  ladder (groundLevel, 1,500 / 3,000 / 6,000 / 9,000 / 15,000 / 32,000 seats),
 *  the same one the world view draws (world/ground.ts tierOf). */
const FLOODS = [0.35, 0.55, 0.75, 0.88, 0.95, 1] as const
export function floodsOf(capacity: number): number {
  // training lights at a local club, poles at a small one, masts, then a
  // stadium rig, then a Test ground's
  return FLOODS[Math.max(0, Math.min(FLOODS.length - 1, groundLevel(capacity)))]
}

/**
 * The day for a fixture. `weather` is the 1.9.20 forecast (matchConditions),
 * which stays how the afternoon starts; `winter` 0 at the height of the
 * ground's summer to 1 in the depth of its winter.
 */
export function planDay(state: GameState, fx: Pick<Fixture, 'id' | 'week' | 'homeId' | 'venue' | 'midweek' | 'compId' | 'postponedFrom'>,
  weather: Weather, opts: { capacity: number; surface: 'grass' | 'hybrid' | 'artificial'; pitchLevel: number }): DayPlan {
  const { v, lat, winter, clim } = groundYear(state, fx)
  const climate = v ? climateOf(v) : 'temperate'

  // ---- THE CLOCK ----
  const r0 = hashOf(state, fx, 0x6A09E667)
  const small = opts.capacity < 3000 && !fx.venue
  const slotR = r0()
  const ko = fx.midweek ? 19.25
    : small ? (slotR < 0.85 ? 15 : 14.5)
    : fx.venue ? (slotR < 0.5 ? 16 : 17.5)
    : slotR < 0.45 ? 15 : slotR < 0.55 ? 13 : slotR < 0.72 ? 17.5 : 19.75
  // SUNSET from the real date (week 1 is a Saturday in mid-August) and the
  // ground's latitude: the sun's declination for the day, the hour angle at
  // which it sets, and noon on the local clock (an hour later in summer time).
  // London comes out within half an hour of the almanac all year.
  const date = new Date(seasonStart(state.season) + (fx.week - 1) * 7 * 86400000)
  const doy = Math.floor((date.getTime() - Date.UTC(date.getUTCFullYear(), 0, 1)) / 86400000)
  const decl = -23.44 * Math.cos((2 * Math.PI * (doy + 10)) / 365) * Math.PI / 180
  const phi = lat * Math.PI / 180
  const cosH = clamp(-Math.tan(phi) * Math.tan(decl), -1, 1)
  const dayLen = (2 * Math.acos(cosH) * 180 / Math.PI) / 15
  const summerTime = lat >= 0 ? doy >= 87 && doy < 300 : doy < 95 || doy >= 270
  const sunset = 12 + (summerTime ? 1 : 0) + dayLen / 2
  const floods = fx.venue ? 1 : floodsOf(opts.capacity)

  // ---- WIND: a direction for the day, a strength that gusts ----
  const rw = hashOf(state, fx, 0x3C6EF372)
  const windDir: 1 | -1 = rw() < 0.5 ? 1 : -1
  const windAlong = 0.35 + rw() * 0.65
  const exposed = Math.abs(lat) >= 40 ? 0.05 : 0
  let wind = weather === 'Wind' ? 0.68 + rw() * 0.25 : clamp(0.12 + rw() * 0.3 + winter * 0.12 + exposed, 0, 0.55)
  // THE SUN'S END IS THE GROUND'S (review M-1, owner 6 Dec 2026: "tie it to
  // one end of the ground"). It was a coin per fixture, so the end the sun
  // went down behind had nothing to do with the ground it went down over. Now
  // each ground has its own end, from the ground and nothing else (a neutral
  // final's venue, else the home side's ground), and the toss decides which
  // end the home side attacks first: whichever side attacks the sun's end in
  // a half has it in their eyes, home or away. The toss takes the draw the
  // old coin took, so the wind's gusts that follow are drawn as before.
  const homeFirst: 1 | -1 = rw() < 0.5 ? 1 : -1
  const sunEnd: 1 | -1 = ((hashString(`sun|${fx.venue?.name ?? fx.homeId}`) >>> 16) & 1) ? 1 : -1

  // ---- FROST, DRAINAGE ----
  const rf = hashOf(state, fx, 0x510E527F)
  // where the place has a table (climate.ts), the month's chance of a frost
  const cold = clim ? clim.frost > 0 : climate === 'temperate' && Math.abs(lat) >= 45 && winter > 0.82
  const frozen = cold && (weather === 'Dry' || weather === 'Wind') && rf() < (clim ? clim.frost : 0.35)
  const drains = opts.surface === 'artificial' ? 1 : clamp(0.15 + opts.pitchLevel * 0.13 + (opts.surface === 'hybrid' ? 0.2 : 0), 0, 0.95)

  // ---- RAIN THROUGH THE AFTERNOON ----
  // starts where the forecast says; arrives, eases and clears on the day's
  // own hash. Calibrated so the share of wet minutes in a season is close to
  // the 1.9.20 share of wet days: rain arriving is matched by rain clearing.
  const rr = hashOf(state, fx, 0x9B05688C)
  const wetClimate = climate === 'temperate' ? 1.1 : climate === 'tropical' ? 1.05 : 0.8
  let rain = weather === 'Rain' ? 0.62 + rr() * 0.3 : weather === 'Snow' ? 0.7 : weather === 'Damp' ? 0.32 + rr() * 0.15 : 0
  const snow = weather === 'Snow'
  const pArrive = (0.004 + 0.013 * (clim ? clim.wet : winter)) * wetClimate * (R2.matchRules && R2.weatherTune ? WX_TUNE.arrive : 1)
  const pClear = weather === 'Rain' || weather === 'Snow' ? 0.035 : 0.075
  // fog: still winter afternoons into evening, never in rain or a breeze
  const fogDay = !snow && weather !== 'Rain' && weather !== 'Wind' && winter > 0.6 && climate === 'temperate' && rr() < 0.05 * winter

  const ticks: Sky[] = []
  for (let t = 0; t < 20; t++) {
    const clock = ko + (t * 4 + (t >= 10 ? 15 : 0)) / 60     // the interval is fifteen minutes on the clock
    // the light: full until half an hour before sunset, gone 40 minutes after;
    // cloud and rain take some of it early
    const cloud = rain * 0.25 + (fogDay ? 0.1 : 0)
    const day = clamp((sunset + 0.65 - clock) / 1.15, 0, 1) * (1 - cloud)
    const lightsOn = day < 0.75
    const vis = Math.max(day, lightsOn ? floods : 0)
    // the low sun: the last ninety minutes before sunset, all afternoon in
    // midwinter, and only when the sky is clear
    const toSet = sunset - clock
    const lowWindow = dayLen < 9.5 ? 3.2 : dayLen < 11.5 ? 2.2 : 1.5
    const sunLow = rain > 0.15 || fogDay ? 0 : clamp(toSet > 0 ? (toSet < lowWindow ? 1 - toSet / (lowWindow * 1.6) : 0) : 0, 0, 1) * (toSet > 0.15 ? 1 : 0)
    // the rain moves on
    if (!snow) {
      if (rain <= 0.05) {
        if (rr() < pArrive) rain = 0.35 + rr() * 0.45
      } else {
        if (rr() < pClear) rain = 0
        else rain = clamp(rain + (rr() - 0.5) * 0.22, 0.12, 1)
      }
      // a squall: a minute of real rain out of a grey sky
      if (rain > 0 && rr() < 0.06) rain = clamp(rain + 0.35, 0, 1)
    } else rain = clamp(rain + (rr() - 0.55) * 0.12, 0.35, 1)
    wind = clamp(wind + (rw() - 0.5) * 0.12 + (rain > 0.6 ? 0.02 : 0), 0.05, 1)
    const fog = fogDay ? clamp((1 - day) * 0.9 + 0.2, 0, 0.9) : 0
    // DEW: on a still, dry evening in spring or autumn the grass is wet within
    // the hour after sunset, and the ball with it, rain or no rain
    const still = wind < 0.35 && rain < 0.05 && !snow
    const dew = still && winter > 0.2 && winter < 0.85 && climate !== 'tropical' ? clamp((clock - sunset - 0.2) / 1.3, 0, 1) : 0
    ticks.push({ rain, snow, wind, fog, dew, day, vis, sunLow, clock })
  }
  return { ko, sunset, windDir, windAlong, sunEnd, homeFirst, floods, frozen, drains, ticks }
}

/** The 1.9.20 weather word for one tick of the timeline, so every lever the
 *  engine already pulls for rain, damp, snow and wind follows the sky as it
 *  changes. `rain` is how wet it is, the sky's rain unless a caller reads
 *  the surface (sky.ts, step 3: the pitch stays wet after the rain). */
export function weatherAt(sky: Sky, rain: number = sky.rain): Weather {
  if (sky.snow) return 'Snow'
  if (rain >= 0.55) return 'Rain'
  if (rain >= 0.2) return 'Damp'
  if (sky.wind >= 0.62) return 'Wind'
  return 'Dry'
}

/** what to call the clock time on screen, 24-hour */
export function clockWord(h: number): string {
  const hh = Math.floor(h), mm = Math.round((h - hh) * 60)
  return `${String(hh).padStart(2, '0')}:${String(mm === 60 ? 0 : mm).padStart(2, '0')}`
}
