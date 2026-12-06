/**
 * ONE WAY FROM THE GAME TO THE GROUND (2.0 stage 5).
 *
 * Everything the 3D ground needs is already in the save: the seats, the nine
 * facilities, the kit colours, the sponsors the commercial department signed,
 * the state of the grass. This is the one function that reads them, so the
 * Infrastructure screen, the match and the test page all build the same
 * ground for the same club. It draws nothing from the world's random stream
 * and changes nothing in the save.
 *
 *   capacity         Club.capacity: the level (ground.ts tierOf)
 *   facilities       Club.facilities, 0 to 5 each (facilities.ts draws them)
 *   builders         GameState.facilityBuild or stadiumBuild, the manager's own club only
 *   colours          Club.colors: the seats and the flags. The discs follow
 *                    kit.ts (a green first colour plays in the second; the
 *                    pitch is always green): discKit below
 *   sponsors         sponsors.ts sponsorsFor
 *   pitch            season.ts pitchState, from the pitch facility
 *   a Test or a final at a neutral venue: level 6, the venue's seats, no campus
 */
import type { GameState, Fixture, Weather, FinalVenue } from '../game/model'
import type { SiteId } from './facilities'
import type { GroundSpec, PitchState } from './ground'
import { sponsorsFor } from './sponsors'
import { pitchState } from './season'
import { discKit, type Kit } from './kit'
import { hashString } from '../game/rng'
import { clubCode } from '../game/model/club'

export interface GroundOpts {
  /** the fixture being played here (its week, its venue, its attendance) */
  fixture?: Pick<Fixture, 'week' | 'homeId' | 'venue' | 'att'> & { awayId?: string }
  /** the weather on the day (the pitch's mud); dry if not given */
  weather?: Weather
  /** how full the ground is, 0..1; from the fixture's attendance, or empty on a training day */
  fill?: number
  /** a Test match: the national stadium, level 6 */
  international?: boolean
  /** a final at a neutral venue (fixture.venue is read too) */
  venue?: FinalVenue
  /** a pitch to show instead of the club's own (the test page's previews) */
  pitch?: PitchState
  /** facilities kept apart so the screen can raise them */
  reveal?: SiteId[]
}

/** the national stadium's seats when a Test names no venue */
const TEST_CAPACITY = 62_000

export function groundFor(state: GameState, clubId: string, opts: GroundOpts = {}): GroundSpec {
  const club = state.clubs[clubId]
  const venue = opts.venue ?? opts.fixture?.venue
  const neutral = !!venue || !!opts.international || !club
  const capacity = venue?.capacity ?? (opts.international || !club ? TEST_CAPACITY : club.capacity)
  const fx = opts.fixture ?? { week: state.week, homeId: clubId, venue }
  const pitch = opts.pitch ?? pitchState(state, fx, opts.weather ?? 'Dry', { international: !!opts.international })
  const att = opts.fixture?.att
  const fill = opts.fill ?? (att != null ? Math.min(1, Math.max(0.25, att / Math.max(1, capacity))) : 0)
  const colors = club?.colors ?? ['#f4f1ea', '#1b1f24']
  return {
    // every club its own layout of trees and houses, the same every time
    seed: hashString(neutral ? `venue|${venue?.name ?? clubId}` : `ground|${clubId}`) % 1_000_003,
    capacity,
    level: neutral ? 6 : undefined,
    seat: colors[0],
    trim: colors[1],
    // the visitors' supporters wear their side's first colour
    away: opts.fixture?.awayId ? state.clubs[opts.fixture.awayId]?.colors[0] : undefined,
    fill,
    pitch,
    sponsors: sponsorsFor(state, neutral ? `venue:${venue?.name ?? clubId}` : clubId),
    facilities: neutral ? undefined : { ...(club.facilities ?? {}) },
    // the builders: a facility the board has funded, or new seats going in
    building: !neutral && clubId === state.userClubId ? state.facilityBuild?.id ?? (state.stadiumBuild ? 'stadium' : null) : null,
    reveal: opts.reveal,
    // the clubhouse sign and the letters in the seats: the club's own, none at a neutral venue
    name: neutral ? undefined : club.short,
    code: neutral ? undefined : clubCode(club.short),
  }
}

/** the disc colours a club plays in (kit.ts): its first colour, or its second when the first is green */
export function clubKit(state: GameState, clubId: string): Kit | null {
  const c = state.clubs[clubId]
  return c ? discKit(c.colors) : null
}
