import type { Club, GameState } from '../../../game/model'
import { repairSheet } from '../../../game/match/selection'
import { splitFor } from '../../../game/bench'

/** The one-tap rotation: the resting men's shirts are filled from the men not
 *  already named, on the club's own bench split, and every other man keeps the
 *  number he was given. A shirt nobody else can fill stays as it was. */
export function rotateSheet(state: GameState, club: Club, lineup: (number | null)[], rest: Set<number>): (number | null)[] {
  const kept = lineup.map(id => (id != null && rest.has(id) ? null : id))
  const fresh = repairSheet(state, { ...club, players: club.players.filter(id => !rest.has(id)) }, kept, splitFor(club))
  return fresh.map((id, i) => id ?? lineup[i])
}
