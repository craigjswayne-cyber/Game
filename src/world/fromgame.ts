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
 *   style            Club.estateStyle (game/estatestyle.ts): how the ground is built
 *   pitch            season.ts pitchState, from the pitch facility
 *   a Test or a final at a neutral venue: level 6, the venue's seats, no campus
 *   a Test's crowd   the two nations' colours (data/natcolours.ts), never a club's:
 *                    mostly the host's, a share of the visitors' through the ground
 *                    and their own block in the away end; the seats and the boards
 *                    are the national stadium's own, the host's partners on them
 */
import type { GameState, Fixture, Weather, FinalVenue } from '../game/model'
import type { SiteId } from './facilities'
import type { GroundSpec, PitchState } from './ground'
import { sponsorsFor } from './sponsors'
import { pitchState } from './season'
import { discKit, type Kit } from './kit'
import { hashString } from '../game/rng'
import { clubCode } from '../game/model/club'
import { NAT_KIT_FALLBACK, NAT_KIT_FALLBACK_OPP, natKit } from '../data/natcolours'
import { estateStyleOf } from '../game/estatestyle'

export interface GroundOpts {
  /** the fixture being played here (its week, its venue, its attendance) */
  fixture?: Pick<Fixture, 'week' | 'homeId' | 'venue' | 'att'> & { awayId?: string }
  /** the weather on the day (the pitch's mud); dry if not given */
  weather?: Weather
  /** how full the ground is, 0..1; from the fixture's attendance, or empty on a training day */
  fill?: number
  /** a Test match: the national stadium, level 6 */
  international?: boolean
  /** the two nations of a Test (codes such as NZL), when the fixture does not name
   *  them itself (the test page plays a club match under a Test's colours). A
   *  fixture between two sides that are not clubs is read as a Test on its own. */
  nations?: { home: string; away: string }
  /** a final at a neutral venue (fixture.venue is read too) */
  venue?: FinalVenue
  /** a pitch to show instead of the club's own (the test page's previews) */
  pitch?: PitchState
  /** facilities kept apart so the screen can raise them */
  reveal?: SiteId[]
}

/** the national stadium's seats when a Test names no venue */
const TEST_CAPACITY = 62_000
/** a national stadium's seats at a Test, lower tier then upper: nobody's colours */
const TEST_SEATS: [string, string] = ['#353a41', '#5c636c']

/** a Test's two nations: given, or read off a fixture between two sides that are not clubs */
export function testNations(state: GameState, clubId: string, opts: GroundOpts = {}): { home: string; away: string } | null {
  if (opts.nations) return opts.nations
  const home = opts.fixture?.homeId ?? clubId, away = opts.fixture?.awayId
  return away && !state.clubs[home] && !state.clubs[away] ? { home, away } : null
}

export function groundFor(state: GameState, clubId: string, opts: GroundOpts = {}): GroundSpec {
  const nations = testNations(state, clubId, opts)
  // a Test is played at the host's national stadium, whoever's id the caller passed
  const club = nations ? undefined : state.clubs[clubId]
  const venue = opts.venue ?? opts.fixture?.venue
  const neutral = !!venue || !!opts.international || !club
  const capacity = venue?.capacity ?? (opts.international || !club ? TEST_CAPACITY : club.capacity)
  const fx = opts.fixture ?? { week: state.week, homeId: clubId, venue }
  const pitch = opts.pitch ?? pitchState(state, fx, opts.weather ?? 'Dry', { international: !!opts.international })
  const att = opts.fixture?.att
  const fill = opts.fill ?? (att != null ? Math.min(1, Math.max(0.25, att / Math.max(1, capacity))) : 0)
  // a national stadium's seats are its own, a dark slate that is nobody's colours, so
  // the two nations' shirts in them are what reads; a club's are its colours
  const colors = nations ? TEST_SEATS : club?.colors ?? ['#f4f1ea', '#1b1f24']
  // a named venue is itself; otherwise a Test is at the host's own stadium, with the
  // host's partners on the boards, the same every time it hosts
  const venueId = venue?.name ?? (nations ? nations.home : clubId)
  return {
    // every club its own layout of trees and houses, the same every time
    seed: hashString(neutral ? `venue|${venueId}` : `ground|${clubId}`) % 1_000_003,
    capacity,
    level: neutral ? 6 : undefined,
    seat: colors[0],
    trim: colors[1],
    // the visitors' supporters wear their side's first colour
    away: nations ? (natKit(nations.away) ?? NAT_KIT_FALLBACK_OPP)[0]
      : opts.fixture?.awayId ? state.clubs[opts.fixture.awayId]?.colors[0] : undefined,
    // and at a Test the home crowd wears the host nation's, not the seats'
    fans: nations ? natKit(nations.home) ?? NAT_KIT_FALLBACK : undefined,
    fill,
    pitch,
    sponsors: sponsorsFor(state, nations && !venue ? `nation:${nations.home}` : neutral ? `venue:${venueId}` : clubId),
    facilities: neutral ? undefined : { ...(club.facilities ?? {}) },
    // the builders: a facility the board has funded, or new seats going in
    building: !neutral && clubId === state.userClubId ? state.facilityBuild?.id ?? (state.stadiumBuild ? 'stadium' : null) : null,
    reveal: opts.reveal,
    // the clubhouse sign and the letters in the seats: the club's own, none at a neutral venue
    name: neutral ? undefined : club.short,
    code: neutral ? undefined : clubCode(club.short),
    // how the club built it (game/estatestyle.ts): a neutral venue is as built
    style: neutral ? undefined : estateStyleOf(state, clubId),
  }
}

/** the disc colours a club plays in (kit.ts): its first colour, or its second when the first is green */
export function clubKit(state: GameState, clubId: string): Kit | null {
  const c = state.clubs[clubId]
  return c ? discKit(c.colors) : null
}

