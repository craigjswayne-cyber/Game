// ---- ONE CLUB CANNOT HAVE THEM ALL (1.9.21, feedback 8 Dec) ----
//
// A French player's Wonderkid Watch had seven of the world's top thirteen
// under-21s at his own club, in his first season. Three things let it happen,
// all found in the code:
//
//   THE GEMS WERE HIS ALONE. Eight unattached teenagers with ceilings of 84
//   to 98 open every new world, and three more arrive each summer. Nothing in
//   the AI market ever signed one: the youth hunt (rivalbids.ts aiYouthHunt)
//   looks only at men with a club, and the free-agent boards (aiFreeAgents)
//   only at seniors rated 85 or more. They sat in the pool, free, until the
//   manager came for them. Now AI boards sign them too (aiProspectSignings).
//   THE LIST SEES THE MEN WHO PLAY. The agency ranks only under-21s who have
//   played senior rugby (agency.ts agencyCanSee). A manager who plays his
//   kids shows them; an AI academy's best boy, never picked, does not show.
//   That stays: it is the scouting fog the owner asked for.
//   NOTHING SAID NO. A teenager good enough to be on that list chose the club
//   with the most money and the biggest name, whoever else was there. Now a
//   top-20 under-21 will not join a club that already has HOARD_MAX of them:
//   he wants first-team rugby, and he can count. The same rule for every club.
//
// No rng: the ranking is the true ceiling, sorted with the id as the tiebreak.
import type { GameState, Player } from './model'

/** the world's best under-21s, by ceiling */
export const TOP_U21 = 20
/** and the most of them one club may hold before the next one says no */
export const HOARD_MAX = 3

/** The ids of the world's top TOP_U21 players aged 21 and under, by their
 *  true ceiling, at a club or free. */
export function topU21(state: GameState): Set<number> {
  return new Set(Object.values(state.players)
    .filter(p => p.age <= 21 && !p.retiring)
    .sort((a, b) => b.pa - a.pa || b.ca - a.ca || a.id - b.id)
    .slice(0, TOP_U21)
    .map(p => p.id))
}

/** How many of them this club holds (a man out on loan is still its own). */
export function topU21At(state: GameState, clubId: string, top = topU21(state)): number {
  let n = 0
  for (const id of top) if (state.players[id]?.clubId === clubId) n++
  return n
}

/** Will this man refuse this club because it already has too many of the
 *  world's best young players? Only a man on the list asks the question. */
export function hoardRefuses(state: GameState, clubId: string, p: Player, top = topU21(state)): boolean {
  if (!top.has(p.id) || p.clubId === clubId) return false
  return topU21At(state, clubId, top) >= HOARD_MAX
}
