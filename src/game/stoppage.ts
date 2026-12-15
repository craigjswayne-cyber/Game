import type { MatchEvent } from './model'

/**
 * ---- A STOPPAGE IN PLAY (2.0.0, release2 subsAtStoppage) ----
 *
 * Craig, 15 Dec 2026: "Substitutions should wait for a stoppage in play. You
 * shouldn't be able to make a sub while the pitch is shown." A replacement asked
 * for while the ball is in play waits for the next line that stops the game:
 * a try or its conversion, a penalty or a kick at goal, a drop goal, a card, an
 * injury or a head check, a scrum or a lineout (and the kick into touch that
 * makes one), a free kick, the TMO, half time, the hour and full time.
 *
 * Words only: it reads the lines the engine has written and changes nothing in
 * the match. A quick throw-in and a restart kick are play going on, not a stop.
 */
const STOP_TYPES = new Set<MatchEvent['type']>(['TRY', 'CON', 'PEN', 'DG', 'YC', 'RC', 'INJ', 'HT', 'BRK', 'FT'])
const STOP_FX = new Set<NonNullable<MatchEvent['fx']>>(['SCRUM', 'LINEOUT', 'TMO', 'MISS', 'NOTRY'])
const STOP_KEY = /^comm\.(pen|off_|fk_|kickTouch|outFull|subComesOn|injury|hia|tmo|scrum|lineout|yc|rc|halfTime|hourMark|fullTime)/

export function isStoppage(e: MatchEvent | undefined): boolean {
  if (!e) return false
  if (STOP_TYPES.has(e.type)) return true
  if (e.fx && STOP_FX.has(e.fx)) return true
  return STOP_KEY.test(e.k ?? '')
}
