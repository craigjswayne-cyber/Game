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
//   top-20 under-21 weighs how many of them the club already holds: he
//   wants first-team rugby, and he can count. Not a hard rule (owner, 11 Dec:
//   "should be more random"): a chance that rises steeply with the count
//   (HOARD_ODDS: none at one, low at two, real at three, likely at four,
//   near-certain at five, certain from six), moved by the man himself. An
//   ambitious lad, a leader or a professional thinks harder about minutes, a
//   loyal one would rather stay where he is, a mercenary follows the money;
//   a lad ready to play now, or facing a crowded shirt at that club, says no
//   more often. The man's own lean counts fully up to three, half at four,
//   and not at all from five, so no lad walks into a hoard. The same for
//   every club, the manager's and the AI's.
//
// No rng drawn: the ranking is the true ceiling, sorted with the id as the
// tiebreak, and the answer is a coin hashed from the world, the man, the club,
// the season and the count, so asking twice gets the same answer until the
// count or the season changes.
import type { GameState, Personality, Player } from './model'
import { hashString, mulberry32 } from './rng'

/** the world's best under-21s, by ceiling */
export const TOP_U21 = 20
/** the chance he says no to a club already holding this many of them (index
 *  = the count; past the end, certain) */
export const HOARD_ODDS = [0, 0, 0.1, 0.4, 0.8, 0.99]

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
  // a man lent between AI clubs (ailoans.ts) is his parent club's, as the
  // manager's own loanees always were: count him where he belongs
  for (const id of top) { const p = state.players[id]; if (p && (p.loanFrom ?? p.clubId) === clubId) n++ }
  return n
}

/** his character's lean, in log-odds: more minded to want minutes, or less */
const PERS_LEAN: Record<Personality, number> = {
  Ambitious: 0.6, Leader: 0.3, Professional: 0.2, Loyal: 0, Mercenary: -0.7, Temperamental: 0,
}

/** The chance this man refuses this club for the number of the world's best
 *  young players it already holds. Only a man on the list asks the question. */
export function hoardChance(state: GameState, clubId: string, p: Player, top = topU21(state)): number {
  if (!top.has(p.id) || p.clubId === clubId) return 0
  const n = topU21At(state, clubId, top)
  if (n >= HOARD_ODDS.length) return 1
  const base = HOARD_ODDS[n]
  if (base <= 0 || base >= 0.99) return base
  let lean = PERS_LEAN[p.pers] ?? 0
  // a loyal lad with a club would rather stay than sit behind three others
  if (p.pers === 'Loyal' && p.clubId) lean += 0.3
  // ready to play now, he wants to play now
  if (p.ca >= 65) lean += 0.25
  // how crowded his shirt is there: the men in his position at least as good
  let ahead = 0
  for (const id of state.clubs[clubId]?.players ?? []) {
    const q = state.players[id]
    if (q && q.id !== p.id && q.pos === p.pos && q.ca >= p.ca) ahead++
  }
  lean += Math.max(-0.5, Math.min(0.75, 0.25 * (ahead - 2)))
  lean = Math.max(-1, Math.min(1, lean)) * (n <= 3 ? 1 : 0.5)
  const logit = Math.log(base / (1 - base)) + lean
  return 1 / (1 + Math.exp(-logit))
}

/** Will this man refuse this club because it already has too many of the
 *  world's best young players? A coin of the world, the man, the club, the
 *  season and the count, against hoardChance. */
export function hoardRefuses(state: GameState, clubId: string, p: Player, top = topU21(state)): boolean {
  const c = hoardChance(state, clubId, p, top)
  if (c <= 0) return false
  if (c >= 1) return true
  const n = topU21At(state, clubId, top)
  return mulberry32(hashString(`${state.seed}|${p.id}|${clubId}|${state.season}|${n}|hoard`))() < c
}
