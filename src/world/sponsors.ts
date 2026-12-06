/**
 * WHO IS ON THE BOARDS (owner, 5 Dec 2026: "needs advertising boardings -
 * these should relate to the sponsors the player gets deals with in the game
 * and should change").
 *
 * Pure and deterministic: no rng, nothing stored. The manager's own club shows
 * the deals actually signed in the commercial department (state.deals), so a
 * new shirt sponsor is on the boards at the next home match and a lapsed one
 * is gone. Every other club has no deals stored, so its partners are picked
 * from the same invented brand lists, hashed on the club and the season, so
 * they hold all season and change at the rollover.
 *
 * The game has no competition title sponsors, so none is added.
 *
 * THE DEALS FIRST, AND THE INVENTED NAMES ONLY FOR A GAP (bug audit, 6 Dec
 * 2026). The manager's run always took one or two invented partners on top
 * of the signed deals, so a club with all four slots sold still showed brands
 * it had never signed, and the stadium sponsor went up last as a bare place
 * name. The boards now carry the save's deals in the order a ground shows
 * them (the shirt, the stadium, the kit, the sleeve), the stadium sponsor
 * as the ground's name ("Stanmoor Stadium"), and the generated names fill
 * only the boards the deals do not.
 */
import type { GameState } from '../game/model'
import { NAMES, hash, type SlotId } from '../game/commercial'

/** the order the manager's deals go up: the front of the shirt, then the
 *  name over the ground, then the kit maker and the sleeve */
const ORDER: SlotId[] = ['shirt', 'naming', 'kit', 'sleeve']
/** how many different names a run of boards carries before it repeats */
export const BOARD_NAMES = 4
/** the brands a board can carry (the naming list is place names, not brands) */
const POOL = [...NAMES.shirt, ...NAMES.kit, ...NAMES.sleeve]

/** pick `n` different names from the pool, hashed on the key, skipping any already in `have` */
function pick(seed: number, key: string, n: number, have: string[]): string[] {
  const out: string[] = []
  for (let i = 0; out.length < n && i < 60; i++) {
    const name = POOL[hash(seed, `${key}|${i}`) % POOL.length]
    if (!have.includes(name) && !out.includes(name)) out.push(name)
  }
  return out
}

export function sponsorsFor(state: GameState, clubId: string): string[] {
  const key = `${clubId}|${state.season}|boards`
  if (clubId === state.userClubId && state.deals) {
    const mine: string[] = []
    for (const slot of ORDER) {
      const d = state.deals[slot]
      // a slot whose term has run and nobody has signed is an empty board, not an old name
      if (!d || d.until < state.season || d.from > state.season) continue
      // naming rights buy the ground's name, so that is what the board says
      const name = slot === 'naming' ? `${d.sponsor} Stadium` : d.sponsor
      if (!mine.includes(name)) mine.push(name)
    }
    // invented local partners only for the boards the deals leave empty
    return [...mine, ...pick(state.seed, `${key}|filler`, Math.max(0, BOARD_NAMES - mine.length), mine)]
  }
  const n = BOARD_NAMES + (hash(state.seed, `${key}|n`) % 3)
  return pick(state.seed, key, n, [])
}

/** A SPONSOR'S LOOK: a background and an ink, the same for that name in every
 *  ground and every season, so a brand reads as itself wherever it turns up. */
const LOOKS: [string, string][] = [
  ['#0b3d91', '#ffffff'], ['#d71920', '#ffffff'], ['#ffd200', '#14171a'], ['#00843d', '#ffffff'],
  ['#14171a', '#f5c400'], ['#ffffff', '#c8102e'], ['#ff6a13', '#ffffff'], ['#4b2a7b', '#ffffff'],
  ['#0091d0', '#ffffff'], ['#ffffff', '#003b71'], ['#1d1d1b', '#ffffff'], ['#e4002b', '#ffd100'],
  ['#00594f', '#e8d27a'], ['#f4f1ea', '#14171a'], ['#7a1f3d', '#ffffff'], ['#2a6ebb', '#ffe14d'],
]
export function brandLook(name: string): { bg: string; ink: string; mark: number } {
  const h = hash(7, name.toLowerCase())
  const [bg, ink] = LOOKS[h % LOOKS.length]
  return { bg, ink, mark: Math.floor(h / LOOKS.length) % 4 }
}
