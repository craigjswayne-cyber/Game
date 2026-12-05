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
import { SEASON_WEEKS } from '../game/model'
import { venueOf } from '../game/geo'
import type { LightLook } from './light'

export interface WorldDay {
  look: LightLook
  /** 0 at the height of that ground's summer, 1 in the depth of its winter */
  winter: number
  /** what to call it on screen */
  words: string
  rain: boolean
  wind: boolean
}

/** the ground's year: the same sum conditions.ts uses */
export function winterOf(state: GameState, fx: Pick<Fixture, 'week' | 'homeId' | 'venue'>): { winter: number; late: boolean } {
  const home = state.clubs[fx.homeId]
  const v = fx.venue ? venueOf(fx.venue.city, undefined) : venueOf(home?.city, home?.country ?? fx.homeId)
  const lat = v?.lat ?? 50
  const phase = (fx.week - 1) / Math.max(1, SEASON_WEEKS - 1)
  const north = 0.5 - 0.5 * Math.cos(phase * 2 * Math.PI)
  return { winter: lat >= 0 ? north : 1 - north, late: phase > 0.5 }
}

const WEATHER_WORD: Record<Weather, string> = { Dry: 'Dry', Damp: 'Damp', Rain: 'Rain', Wind: 'Windy', Snow: 'Snow' }

export function worldDay(state: GameState, fx: Pick<Fixture, 'week' | 'homeId' | 'venue'>, weather: Weather, hot = false): WorldDay {
  const { winter, late } = winterOf(state, fx)
  const time = hot || winter < 0.2 ? 'Summer' : winter >= 0.75 ? 'Midwinter' : late ? 'Spring' : 'Autumn'
  let look: LightLook
  if (weather === 'Snow') look = 'snow'
  else if (weather === 'Rain' || weather === 'Damp') look = 'wet'
  else if (time === 'Summer') look = 'summer'
  else if (time === 'Midwinter') look = 'frost'
  else if (time === 'Autumn') look = 'autumn'
  else look = 'sun'                                 // a spring evening: the concept's own light
  return { look, winter, words: `${time} · ${hot ? 'Hot' : WEATHER_WORD[weather]}`, rain: weather === 'Rain', wind: weather === 'Wind' }
}
