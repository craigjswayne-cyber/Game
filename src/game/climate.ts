import type { Venue } from './geo'

/**
 * ---- THE WEATHER BY PLACE AND TIME OF YEAR (release2 climateTable) ----
 *
 * Craig, 17 Dec 2026: "the weather should be more based on location at that
 * time of the year, so for example its not snowing in south Africa in the
 * height of summer."
 *
 * Until now one curve served the whole world: a ground's `winter` ran from 0
 * at the season's ends to 1 in the middle of it (the other way round south
 * of the equator), every place got the same wet season in its winter, and
 * the 3D ground showed a frosted midwinter wherever that curve was high. So
 * Durban in August, 24 degrees and dry, was drawn as a frosty midwinter;
 * Johannesburg's summer thunderstorms fell in its dry winter; Cape Town's
 * winter rain and Kanto's dry, bright winters were the wrong way round.
 *
 * Each climate below is a table by calendar month (January first), read off
 * the real date of the fixture and eased between the middles of the months:
 *
 *   cold   0 to 1, how wintry the month is there: the `winter` the rest of
 *          the game reads (the 3D ground's season and frost look, fog, dew,
 *          the wind's strength, the pitch inspections)
 *   wet    0 to 1, the rainy season: the share of wet and damp days, and
 *          rain arriving during a match, on the game's existing scale
 *   snow   the chance of a snow match that month (0 where it never snows)
 *   frost  the chance a dry day has frozen ground that month
 *   warm   how hot an afternoon is, on the scale conditions.ts hotDay reads
 *          (0.4 and below never needs a water break, 0.65 always does): from
 *          the month's average high, 24 degrees and under never hot, 32 and
 *          over always
 *   wind   extra windy days that month (Cape Town's summer south-easter)
 *
 * The figures are rounded from long-run climate normals (rain days, frost
 * days and snow days a month) for the cities named, scaled to the game's own
 * wet-day calibration. Britain, Ireland, France and Italy keep the game's
 * calibrated curve exactly ('north'): their seasons were already the right
 * way round and the world's scoring is tuned on them. So does any ground not
 * placed in a climate here.
 */
export type ClimateKey = 'north' | 'highveld' | 'natal' | 'cape' | 'nzNorth' | 'nzSouth' | 'ausEast' | 'ausWest'
  | 'canberra' | 'pacific' | 'japan' | 'usaCold' | 'usaMild' | 'usaWest' | 'usaNorthwest'

interface ClimateRow { cold: number[]; wet: number[]; snow: number[]; frost: number[]; warm: number[]; wind: number[] }

const Z = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]

/** month by month, January to December */
export const CLIMATES: Record<Exclude<ClimateKey, 'north'>, ClimateRow> = {
  // Johannesburg, Pretoria: summer afternoon thunderstorms, a bone-dry sunny
  // winter with frost on the highveld mornings, never snow in a match
  highveld: {
    cold: [0, 0, 0.05, 0.25, 0.5, 0.75, 0.8, 0.6, 0.3, 0.1, 0, 0],
    wet: [1, 0.9, 0.75, 0.4, 0.15, 0.02, 0, 0.05, 0.2, 0.5, 0.8, 0.95],
    snow: Z,
    frost: [0, 0, 0, 0, 0.05, 0.25, 0.3, 0.15, 0.02, 0, 0, 0],
    warm: [0.463, 0.431, 0.4, 0.35, 0.32, 0.27, 0.28, 0.33, 0.38, 0.431, 0.431, 0.463],
    wind: Z,
  },
  // Durban (and the Eastern Cape coast): warm and humid, rain in summer, a
  // mild dry winter, no frost or snow
  natal: {
    cold: [0, 0, 0, 0.1, 0.25, 0.35, 0.4, 0.3, 0.15, 0, 0, 0],
    wet: [0.8, 0.8, 0.7, 0.45, 0.25, 0.1, 0.1, 0.15, 0.3, 0.5, 0.6, 0.75],
    snow: Z,
    frost: Z,
    warm: [0.525, 0.525, 0.525, 0.463, 0.431, 0.38, 0.38, 0.38, 0.38, 0.4, 0.431, 0.494],
    wind: Z,
  },
  // Cape Town: Mediterranean, the rain in winter, the south-easter all summer
  cape: {
    cold: [0, 0, 0.05, 0.2, 0.4, 0.6, 0.65, 0.55, 0.35, 0.15, 0.05, 0],
    wet: [0.05, 0.05, 0.15, 0.35, 0.65, 0.9, 0.9, 0.8, 0.5, 0.3, 0.15, 0.05],
    snow: Z,
    frost: Z,
    warm: [0.494, 0.494, 0.463, 0.38, 0.35, 0.32, 0.3, 0.32, 0.33, 0.37, 0.4, 0.463],
    wind: [0.12, 0.1, 0.06, 0.02, 0, 0, 0, 0, 0.02, 0.06, 0.1, 0.12],
  },
  // Auckland, Hamilton, Wellington: rain all year, most in winter; a little
  // frost inland; Wellington's wind is in its own row below the region pick
  nzNorth: {
    cold: [0, 0, 0.1, 0.3, 0.55, 0.8, 0.9, 0.8, 0.6, 0.4, 0.2, 0.05],
    wet: [0.35, 0.35, 0.45, 0.55, 0.7, 0.85, 0.9, 0.85, 0.7, 0.6, 0.5, 0.45],
    snow: Z,
    frost: [0, 0, 0, 0, 0.03, 0.08, 0.1, 0.06, 0.02, 0, 0, 0],
    warm: [0.4, 0.4, 0.38, 0.33, 0.3, 0.27, 0.25, 0.25, 0.27, 0.3, 0.33, 0.37],
    wind: [0.02, 0.02, 0.02, 0.02, 0.02, 0.02, 0.02, 0.02, 0.03, 0.03, 0.03, 0.02],
  },
  // Christchurch, Dunedin: drier, colder winters, frost, the odd snow day in
  // the depth of winter
  nzSouth: {
    cold: [0, 0, 0.15, 0.4, 0.65, 0.9, 1, 0.9, 0.7, 0.45, 0.2, 0.05],
    wet: [0.35, 0.3, 0.35, 0.4, 0.5, 0.6, 0.65, 0.55, 0.45, 0.45, 0.4, 0.4],
    snow: [0, 0, 0, 0, 0.005, 0.02, 0.03, 0.02, 0.005, 0, 0, 0],
    frost: [0, 0, 0, 0.03, 0.12, 0.25, 0.3, 0.2, 0.08, 0.02, 0, 0],
    warm: [0.35, 0.35, 0.32, 0.27, 0.22, 0.17, 0.17, 0.18, 0.23, 0.27, 0.3, 0.33],
    wind: Z,
  },
  // Sydney, Brisbane: warm, the rain in late summer and autumn, mild winters
  ausEast: {
    cold: [0, 0, 0, 0.1, 0.25, 0.4, 0.45, 0.35, 0.2, 0.05, 0, 0],
    wet: [0.8, 0.85, 0.8, 0.6, 0.5, 0.45, 0.35, 0.3, 0.3, 0.4, 0.5, 0.65],
    snow: Z,
    frost: Z,
    warm: [0.525, 0.525, 0.494, 0.431, 0.37, 0.33, 0.32, 0.35, 0.38, 0.431, 0.463, 0.525],
    wind: Z,
  },
  // Perth: Mediterranean, almost all the rain from May to September
  ausWest: {
    cold: [0, 0, 0.05, 0.15, 0.35, 0.5, 0.55, 0.5, 0.35, 0.15, 0.05, 0],
    wet: [0.05, 0.05, 0.1, 0.3, 0.6, 0.9, 0.95, 0.85, 0.6, 0.35, 0.15, 0.05],
    snow: Z,
    frost: Z,
    warm: [0.619, 0.65, 0.588, 0.463, 0.38, 0.33, 0.32, 0.32, 0.35, 0.4, 0.494, 0.556],
    wind: Z,
  },
  // Canberra: inland and high, hard frosts all winter, snow almost never
  canberra: {
    cold: [0, 0, 0.1, 0.35, 0.6, 0.85, 0.95, 0.85, 0.6, 0.35, 0.15, 0],
    wet: [0.4, 0.4, 0.35, 0.35, 0.35, 0.4, 0.4, 0.4, 0.45, 0.5, 0.45, 0.4],
    snow: [0, 0, 0, 0, 0, 0.005, 0.01, 0.005, 0, 0, 0, 0],
    frost: [0, 0, 0, 0.05, 0.2, 0.35, 0.4, 0.3, 0.12, 0.03, 0, 0],
    warm: [0.525, 0.494, 0.4, 0.33, 0.27, 0.2, 0.18, 0.22, 0.27, 0.33, 0.38, 0.463],
    wind: Z,
  },
  // Suva and the tropics: a wet season from December to April, warm all year
  pacific: {
    cold: Z,
    wet: [1, 1, 1, 0.8, 0.6, 0.45, 0.4, 0.4, 0.45, 0.55, 0.7, 0.9],
    snow: Z,
    frost: Z,
    warm: [0.619, 0.619, 0.619, 0.588, 0.525, 0.494, 0.463, 0.463, 0.494, 0.525, 0.556, 0.588],
    wind: Z,
  },
  // Kanto and Kansai: dry, bright, cold winters (the League One season), the
  // plum rain in June, typhoons in September, the odd snow day in January
  japan: {
    cold: [0.9, 0.85, 0.55, 0.25, 0.05, 0, 0, 0, 0, 0.15, 0.45, 0.75],
    wet: [0.15, 0.2, 0.4, 0.5, 0.55, 0.9, 0.7, 0.5, 0.85, 0.6, 0.35, 0.15],
    snow: [0.02, 0.025, 0.005, 0, 0, 0, 0, 0, 0, 0, 0, 0.005],
    frost: [0.25, 0.2, 0.08, 0, 0, 0, 0, 0, 0, 0, 0.02, 0.15],
    warm: [0.17, 0.17, 0.23, 0.32, 0.38, 0.463, 0.588, 0.619, 0.494, 0.37, 0.28, 0.2],
    wind: Z,
  },
  // Chicago and Boston: real winters, snow and frozen ground December to March
  usaCold: {
    cold: [1, 0.95, 0.7, 0.4, 0.15, 0, 0, 0, 0.1, 0.35, 0.65, 0.9],
    wet: [0.35, 0.35, 0.5, 0.6, 0.6, 0.55, 0.45, 0.45, 0.45, 0.45, 0.45, 0.4],
    snow: [0.12, 0.1, 0.05, 0.01, 0, 0, 0, 0, 0, 0, 0.02, 0.08],
    frost: [0.4, 0.35, 0.2, 0.05, 0, 0, 0, 0, 0, 0.05, 0.2, 0.35],
    warm: [0, 0.03, 0.13, 0.23, 0.35, 0.463, 0.525, 0.494, 0.38, 0.27, 0.15, 0.05],
    wind: [0.03, 0.03, 0.04, 0.03, 0.02, 0, 0, 0, 0, 0.02, 0.03, 0.03],
  },
  // Charlotte and Washington: hot summers, short winters, a snow day or two
  usaMild: {
    cold: [0.85, 0.8, 0.55, 0.3, 0.1, 0, 0, 0, 0.05, 0.3, 0.55, 0.75],
    wet: [0.5, 0.5, 0.55, 0.5, 0.5, 0.5, 0.55, 0.5, 0.4, 0.35, 0.4, 0.5],
    snow: [0.03, 0.03, 0.01, 0, 0, 0, 0, 0, 0, 0, 0, 0.01],
    frost: [0.25, 0.2, 0.1, 0.02, 0, 0, 0, 0, 0, 0.02, 0.1, 0.2],
    warm: [0.17, 0.2, 0.28, 0.38, 0.494, 0.619, 0.65, 0.619, 0.494, 0.37, 0.28, 0.18],
    wind: Z,
  },
  // San Diego: dry and mild, a little winter rain
  usaWest: {
    cold: [0.3, 0.3, 0.2, 0.1, 0, 0, 0, 0, 0, 0, 0.1, 0.25],
    wet: [0.45, 0.45, 0.4, 0.2, 0.05, 0, 0, 0, 0.02, 0.1, 0.2, 0.35],
    snow: Z,
    frost: Z,
    warm: [0.32, 0.32, 0.32, 0.33, 0.35, 0.37, 0.4, 0.431, 0.431, 0.38, 0.35, 0.32],
    wind: Z,
  },
  // Seattle: grey and wet from October to April, dry summers
  usaNorthwest: {
    cold: [0.85, 0.8, 0.6, 0.4, 0.2, 0, 0, 0, 0.15, 0.4, 0.7, 0.85],
    wet: [0.95, 0.85, 0.8, 0.65, 0.5, 0.4, 0.15, 0.15, 0.3, 0.6, 0.95, 1],
    snow: [0.02, 0.015, 0.005, 0, 0, 0, 0, 0, 0, 0, 0.005, 0.015],
    frost: [0.2, 0.15, 0.1, 0.03, 0, 0, 0, 0, 0, 0.03, 0.12, 0.2],
    warm: [0.13, 0.17, 0.2, 0.25, 0.3, 0.35, 0.431, 0.431, 0.37, 0.27, 0.18, 0.13],
    wind: Z,
  },
}

/** Which climate a ground is in, from where it is. Britain, Ireland, France,
 *  Italy and anywhere not placed here keep the game's own curve ('north'). */
export function climateKeyOf(v: Venue | null | undefined): ClimateKey {
  if (!v) return 'north'
  const { lat, lon, alt } = v
  // the tropics, wherever they are (Suva, Apia, Nuku'alofa)
  if (Math.abs(lat) < 23.5) return 'pacific'
  // southern Africa
  if (lat < -22 && lat > -36 && lon > 15 && lon < 34) return alt > 900 ? 'highveld' : lon < 21 ? 'cape' : 'natal'
  // New Zealand
  if (lat < -33 && lat > -48 && lon > 165 && lon < 179.9) return lat < -42 ? 'nzSouth' : 'nzNorth'
  // Australia
  if (lat < -10 && lat > -44 && lon > 112 && lon < 155) return lon < 120 ? 'ausWest' : alt > 450 ? 'canberra' : 'ausEast'
  // Japan
  if (lat > 30 && lat < 46 && lon > 128 && lon < 146) return 'japan'
  // the United States
  if (lat > 24 && lat < 50 && lon > -126 && lon < -66) {
    if (lon < -120 && lat > 44) return 'usaNorthwest'
    if (lon < -114) return 'usaWest'
    return lat >= 40.5 ? 'usaCold' : 'usaMild'
  }
  return 'north'
}

/** A table's value on a date: eased between the middles of the months. */
export function monthValue(row: readonly number[], date: Date): number {
  const doy = (date.getTime() - Date.UTC(date.getUTCFullYear(), 0, 1)) / 86400000
  // the middle of month m is about day 30.4 * m + 15
  const x = (doy - 15.2) / 30.44
  const m0 = Math.floor(x)
  const f = x - m0
  const a = row[((m0 % 12) + 12) % 12], b = row[(((m0 + 1) % 12) + 12) % 12]
  return a + (b - a) * f
}

export interface ClimateDay {
  key: ClimateKey
  cold: number
  wet: number
  snow: number
  frost: number
  warm: number
  wind: number
}

/** The month's climate at a ground on a date, or null for the game's own curve. */
export function climateDay(v: Venue | null | undefined, date: Date): ClimateDay | null {
  const key = climateKeyOf(v)
  if (key === 'north') return null
  const c = CLIMATES[key]
  return {
    key,
    cold: monthValue(c.cold, date), wet: monthValue(c.wet, date), snow: monthValue(c.snow, date),
    frost: monthValue(c.frost, date), warm: monthValue(c.warm, date), wind: monthValue(c.wind, date),
  }
}
