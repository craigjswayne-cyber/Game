/**
 * THE DAY A MATCH IS PLAYED ON, IN THE WORLD (owner, 5 Dec 2026: "now this is
 * built in 3D can we do different seasons and different points in the year?
 * Snow? Summer? Winter?").
 *
 * 1.9.20 already knows the day: conditions.ts gives every fixture its weather
 * (dry, damp, rain, wind, snow) and a hot afternoon from where the ground is
 * and the week of the season, northern and southern years the right way
 * round. This only reads that and picks the look, so the ground shows the day
 * the engine is playing: a snow match is a snow match, a hot September Saturday
 * is high summer, a dry January night is frost under the floodlights. Nothing
 * here draws a number or changes a result.
 */
import type { GameState, Fixture, Weather } from '../game/model'
import type { LightLook } from './light'
import type { PitchState } from './ground'
import { clubSurface, groundYear, pitchLevelOf } from '../game/conditions'
import { t as tr } from '../game/i18n'

export interface WorldDay {
  look: LightLook
  /** 0 at the height of that ground's summer, 1 in the depth of its winter */
  winter: number
  /** what to call it on screen */
  words: string
  rain: boolean
  wind: boolean
}

/** the ground's year: the game's own sum (conditions.ts groundYear) */
export function winterOf(state: GameState, fx: Pick<Fixture, 'week' | 'homeId' | 'venue'>): { winter: number; late: boolean; frosty: boolean } {
  const { winter, phase, clim, warming } = groundYear(state, fx)
  // a midwinter frost on the grass only where that month has frosts
  // (release2 climateTable, climate.ts): Auckland's July is wet, not white
  return { winter, late: warming ?? phase > 0.5, frosty: clim ? clim.frost >= 0.1 : true }
}

// the day's words in the player's language (review M-16): the match screen's own weather words
const WEATHER_KEY: Record<Weather, string> = { Dry: 'matchday.wxDry', Damp: 'matchday.wxDamp', Rain: 'matchday.wxRain', Wind: 'world.windy', Snow: 'matchday.wxSnow' }
const TIME_KEY = { Summer: 'world.summer', Midwinter: 'world.midwinter', Spring: 'world.spring', Autumn: 'world.autumn' } as const

export function worldDay(state: GameState, fx: Pick<Fixture, 'week' | 'homeId' | 'venue'>, weather: Weather, hot = false): WorldDay {
  const { winter, late, frosty } = winterOf(state, fx)
  const time = hot || winter < 0.2 ? 'Summer' : winter >= 0.75 ? 'Midwinter' : late ? 'Spring' : 'Autumn'
  let look: LightLook
  if (weather === 'Snow') look = 'snow'
  else if (weather === 'Rain' || weather === 'Damp') look = 'wet'
  else if (time === 'Summer') look = 'summer'
  else if (time === 'Midwinter') look = frosty ? 'frost' : late ? 'sun' : 'autumn'
  else if (time === 'Autumn') look = 'autumn'
  else look = 'sun'                                 // a spring evening: the concept's own light
  return { look, winter, words: `${tr(TIME_KEY[time])} · ${tr(hot ? 'world.hot' : WEATHER_KEY[weather])}`, rain: weather === 'Rain', wind: weather === 'Wind' }
}

/** THE PITCH ON THE DAY (owner, 5 Dec: "pitches to be in different
 *  conditions"), from what the game already holds: the club's pitch facility
 *  (0 to 5, which the board can fund), the real surface, how deep into the
 *  winter it is (grass stops growing; the spring pitch has had the whole
 *  winter on it) and the weather. A hybrid's fibres hold the grass together;
 *  an artificial pitch does not wear or churn at all. Picture only. */
export function pitchState(state: GameState, fx: Pick<Fixture, 'week' | 'homeId' | 'venue'>, weather: Weather,
  opts: { international?: boolean } = {}): PitchState {
  const club = state.clubs[fx.homeId]
  // a named venue, a Test or a side with no club ground (a nation) plays on
  // a national stadium's pitch: the best there is, and hybrid
  const venue = !!fx.venue || !!opts.international || !club
  const quality = venue ? 5 : Math.max(0, Math.min(5, pitchLevelOf(club)))
  const surface = venue ? 'hybrid' : clubSurface(club)
  const { winter, late } = winterOf(state, fx)
  const season = Math.min(1, 0.12 + winter * 0.7 + (late ? 0.2 : 0))
  const hold = surface === 'hybrid' ? 0.55 : 1
  const wear = Math.max(0, Math.min(1, season * (1.15 - quality * 0.17) * hold))
  const wet = weather === 'Rain' ? 0.85 : weather === 'Snow' ? 0.4 : weather === 'Damp' ? 0.35 : 0
  const mud = Math.max(0, Math.min(1, wet * (0.45 + wear) * (1.1 - quality * 0.1) * hold))
  return { quality, surface, wear, mud }
}
