// The defence's moment in words (release2 defHighlights, game/defmoments.ts):
// its own line under the banner on the classic pitch and in the notice on the
// ground, in the language being played.
import { defLineKey, siegeLineKey, type DefMoment, type SiegeMoment } from '../../game/defmoments'

type Tr = (k: string, v?: Record<string, string | number>) => string

/** the line for moment m at line `at`, with the man and the side that stopped it */
export function defLineFor(tr: Tr, team: (id: string) => string): (m: DefMoment, at: number) => string {
  return (m, at) => tr(defLineKey(m, at), { player: m.player ?? '', team: team(m.defId) })
}

/** the goal-line siege's line (release2 goalSiege): the count of phases and the
 *  man who ended it (or, for a penalty to the attack, the side that won it) */
export function siegeLineFor(tr: Tr, team: (id: string) => string): (m: SiegeMoment) => string {
  return m => tr(siegeLineKey(m), { n: m.n, player: m.player ?? team(m.out === 'knock' || m.out === 'try' ? m.atkId : m.defId), team: team(m.atkId) })
}
