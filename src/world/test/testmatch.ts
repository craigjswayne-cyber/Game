/**
 * ?intl=NZL-ENG PLAYS A REAL TEST (review, 6 Dec 2026). The preview used to put
 * the two nations' names, kits and ceremony over the club match underneath, so
 * the commentary and the full-time card named club players (an England try by a
 * Pretoria man) and the bars were the clubs' red and blue.
 *
 * Now the match itself is a Test, built the way the game builds one:
 *   the squads   each federation names its own, by the same call-up the season
 *                runs when a Test window opens (season/internationals.ts callUps:
 *                the best home-based men, a thin nation's pool topped up)
 *   the fixture  a Test fixture between the two nations in a national
 *                competition (the world's own one when the calendar has that
 *                pairing), on the club day's week and sky, so the ground, the
 *                light and the weather the page draws are the day the engine plays
 *   the match    beginMatch, which picks each nation's XV and bench from its
 *                squad (match/selection.ts lineupFor) exactly as for any Test
 */
import type { Fixture, GameState } from '../../game/model'
import { callUps } from '../../game/season/internationals'
import { squadSizeOf } from '../../game/nations'
import { matchConditions } from '../../game/conditions'
import { genderOf } from '../../game/gender'
import { mulberry32, hashString } from '../../game/rng'

/** the Test between `home` and `away` on the club fixture's day, with both
 *  squads named; the world is changed only by the call-ups themselves */
export function testFixture(g: GameState, home: string, away: string, day: Fixture): Fixture {
  const national = Object.entries(g.comps).filter(([, c]) => c.isNational)
  const pair = (f: Fixture) => f.homeId === home && f.awayId === away
  const either = (f: Fixture) => pair(f) || (f.homeId === away && f.awayId === home)
  const isNat = (f: Fixture) => !!g.comps[f.compId]?.isNational
  // the calendar's own Test between them where there is one, the right way round first
  const real = g.fixtures.find(f => isNat(f) && pair(f)) ?? g.fixtures.find(f => isNat(f) && either(f))
  // otherwise a competition both are in, or any Test competition of this game
  const compId = real?.compId
    ?? national.find(([, c]) => c.teamIds.includes(home) && c.teamIds.includes(away))?.[0]
    ?? national.find(([, c]) => c.teamIds.includes(home) || c.teamIds.includes(away))?.[0]
    ?? national[0]?.[0] ?? 'aut'
  // each federation names its squad for this window, as the season does when it opens
  callUps(g, { start: day.week, end: day.week, nations: [home, away], size: squadSizeOf(compId, genderOf(g)), id: compId },
    mulberry32(hashString(`${g.seed}:intl:${home}-${away}`)))
  return {
    id: pair(real ?? ({} as Fixture)) ? real!.id : 9_000_000 + (hashString(`${home}-${away}`) % 100_000),
    compId, round: real?.round ?? 0, week: day.week,
    homeId: home, awayId: away,
    played: false, homeScore: 0, awayScore: 0, homeTries: 0, awayTries: 0,
    // the club day's sky (conditions.ts hashes it from the fixture), so the world and the match agree
    weather: matchConditions(g, day),
    att: day.att,
  }
}
