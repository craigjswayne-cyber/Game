/**
 * ---- THE WORLD'S BEST ARE THE WORLD'S DEAREST (1.9.21, owner 11 Dec 2026) ----
 *
 * Owner: "Rugby World magazine's top 50 players in the world should be the
 * most expensive players in the game."
 *
 * The list is Rugby World's "Top 50 Men's Rugby Players in the World",
 * counted down online from 16 to 24 November 2026 and printed in the issue on
 * sale 24 November 2026 (Jack Willis, Player of the Year 2026):
 *   https://www.rugbyworld.com/news/the-rugby-world-top-50-mens-rugby-players-in-the-world-the-definitive-list-of-rugbys-50-best-players-right-now-186566
 * with the eight pages of the countdown (50-41, 40-31, 30-21, 20-11, 10-6,
 * 5-4, 3-2, 1) linked from it. Each man's club is the one the game builds
 * him at, checked against the club the magazine names (docs/working-1.9.21.md,
 * "Owner follow-ups, 11 Dec (data)", says where the two differ and why).
 *
 * HOW. Before this, a price knew ability, age, position, form, contract and
 * caps (attributes.ts playerValue), and the age curve is steep: Pieter-Steph
 * du Toit, sixth in the world at 34, was the 2,988th dearest man in the game,
 * behind squad players a decade younger. The list is the market's verdict on
 * standing, so it is read as one: each listed man carries his rank
 * (Player.star) and his price has a FLOOR on a ladder from #1 to #50. Nobody
 * else is touched, so the rest of the market and every budget are exactly as
 * they were. The ladder's foot sits clearly above the dearest unlisted man in
 * a new world (Tom Curry, about 10.4m), so the 50 open as the 50 dearest in
 * list order.
 *
 * AFTER THE START the price still lives. Form moves the floor the way it moves
 * every price (a 10 adds a quarter, a 1 takes 15% off), and the floor fades
 * with the seasons: whole in the opening season, three quarters in the
 * second, half in the third, a quarter in the fourth, then gone, so by then a
 * listed man is priced on age, ability and form like everyone else. The
 * normal price is never lowered: the floor only ever lifts.
 */
import type { GameState, Player } from './model/types'

/** Rugby World Top 50, 2026, in rank order (#1 first). `club` is the game's
 *  club id where he is built. Names as the game spells them. */
export const RW_TOP50: ReadonlyArray<{ name: string; club: string }> = [
  { name: 'Jack Willis', club: 'toulouse' },
  { name: 'Malcolm Marx', club: 'spears' },
  { name: 'Ardie Savea', club: 'blues' },
  { name: 'Louis Bielle-Biarrey', club: 'bordeaux' },
  { name: 'Antoine Dupont', club: 'toulouse' },
  { name: 'Pieter-Steph du Toit', club: 'verblitz' },
  { name: 'Jordie Barrett', club: 'hurricanes' },
  { name: 'Dan Sheehan', club: 'leinster' },
  { name: 'Finn Russell', club: 'bath' },
  { name: 'Thomas Ramos', club: 'toulouse' },
  { name: 'Thomas du Toit', club: 'sharks' },
  { name: 'Damian McKenzie', club: 'chiefs' },
  { name: 'Cheslin Kolbe', club: 'stormers' },
  { name: 'Will Jordan', club: 'crusaders' },
  { name: 'Cam Roigard', club: 'hurricanes' },
  { name: 'Jasper Wiese', club: 'drocks' },
  { name: 'Ox Nche', club: 'sharks' },
  { name: 'Maxime Lucu', club: 'bordeaux' },
  { name: 'Len Ikitau', club: 'brumbies' },
  { name: 'Tommy Freeman', club: 'northampton' },
  { name: 'Ollie Chessum', club: 'leicester' },
  { name: 'Jac Morgan', club: 'gloucester' },
  { name: 'Tom Willis', club: 'bordeaux' },
  { name: 'Damian Willemse', club: 'stormers' },
  { name: 'Damian de Allende', club: 'wildknights' },
  { name: 'Matthieu Jalibert', club: 'bordeaux' },
  { name: 'Sacha Feinberg-Mngomezulu', club: 'stormers' },
  { name: 'Fraser McReight', club: 'reds' },
  { name: 'Tadhg Beirne', club: 'munster' },
  { name: 'Tommaso Menoncello', club: 'toulouse' },
  { name: 'Emmanuel Meafou', club: 'toulouse' },
  { name: 'Codie Taylor', club: 'crusaders' },
  { name: 'Fin Smith', club: 'northampton' },
  { name: 'Eben Etzebeth', club: 'sharks' },
  // the magazine prints "Juita"; he is Jiuta Wainiqolo (Fiji, Lyon)
  { name: 'Jiuta Wainiqolo', club: 'lyon' },
  { name: 'Sione Tuipulotu', club: 'glasgow' },
  { name: 'Maro Itoje', club: 'saracens' },
  { name: 'Tomos Williams', club: 'saracens' },
  { name: 'Santiago Carreras', club: 'bath' },
  { name: 'Kyle Steyn', club: 'glasgow' },
  { name: 'Harry Wilson', club: 'reds' },
  { name: 'Jamison Gibson-Park', club: 'leinster' },
  { name: 'Warner Dearns', club: 'bravelupus' },
  { name: 'Andre Esterhuizen', club: 'sharks' },
  { name: 'Fabian Holland', club: 'highlanders' },
  { name: 'Charles Ollivon', club: 'toulon' },
  { name: 'Wilco Louw', club: 'stormers' },
  { name: 'Ellis Genge', club: 'bristol' },
  { name: 'Julien Marchand', club: 'toulouse' },
  { name: 'Pablo Matera', club: 'hondaheat' },
]

/** The price floor at #1 and at #50, in £. #50 is about 15% above the
 *  dearest unlisted man in a new world. */
export const STAR_TOP = 18_000_000
export const STAR_FOOT = 12_000_000

/** The floor for a rank, before form and the seasons: an even ratio per
 *  place from #1 to #50, so every place is worth a little more than the next. */
export function starLadder(rank: number): number {
  const r = Math.max(1, Math.min(RW_TOP50.length, Math.round(rank)))
  const v = STAR_TOP * Math.pow(STAR_FOOT / STAR_TOP, (r - 1) / (RW_TOP50.length - 1))
  return Math.round(v / 10_000) * 10_000
}

/** How much of the floor is left this many seasons after the list. */
export function starFade(seasons: number): number {
  const s = Math.max(0, Math.floor(Number.isFinite(seasons) ? seasons : 0))
  return Math.max(0, 1 - s * 0.25)
}

/** AGE (owner, 11 Dec): a listed man is still dearer and better paid than the
 *  rest, but cheaper as he gets older. Full to 28, then 7% less a year:
 *  0.86 at 30, 0.72 at 32, 0.58 at 34, never under 0.4. */
export function starAge(age: number): number {
  const a = Number.isFinite(age) ? age : 28
  return Math.max(0.4, Math.min(1, 1 - (a - 28) * 0.07))
}

/** The floor under this man's price in a season (0 when he is not listed or
 *  the list has faded), cheaper with age. playerValue applies form to it. */
export function starFloor(p: Pick<Player, 'star' | 'age'>, season: number): number {
  if (!p.star) return 0
  // older is cheaper, but never under the band's base in a season, so all 50
  // still open as the 50 dearest: the best unlisted man (Tom Curry, 10.43m)
  // stays about 10% under the cheapest listed one
  return Math.max(starLadder(p.star) * starAge(p.age), STAR_BASE) * starFade(season)
}
/** The cheapest a listed man can open at, whatever his age. */
export const STAR_BASE = 11_600_000

/** BEST PAID (owner, 11 Dec): the listed men's weekly wage floor, £16,000 at
 *  #1 down to £13,500 at #50, above the best unlisted wage (about £12,900 for
 *  a 92), with the same age discount (never under £13,500) and the same fade
 *  over the seasons as the price. Applied where a wage is set: the new world, renewals, the
 *  manager's terms and a transfer. Omitted (not listed, faded), 0. */
export const STAR_WAGE_TOP = 16_000
export const STAR_WAGE_FOOT = 13_500
export function starWage(p: Pick<Player, 'star' | 'age'>, season: number): number {
  if (!p.star) return 0
  const r = Math.max(1, Math.min(RW_TOP50.length, Math.round(p.star)))
  const w = STAR_WAGE_TOP * Math.pow(STAR_WAGE_FOOT / STAR_WAGE_TOP, (r - 1) / (RW_TOP50.length - 1))
  // the same shape as the price: cheaper with age, never under the band's base
  return Math.round((Math.max(w * starAge(p.age), STAR_WAGE_FOOT) * starFade(season)) / 50) * 50
}

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** Marks the listed men in a new men's world (name and club must both
 *  match, so a namesake elsewhere is never lifted). Returns the ranks it could
 *  not place, for the probe and the test. Draws nothing from any rng. */
export function markStars(state: GameState): number[] {
  const want = new Map(RW_TOP50.map((s, i) => [`${fold(s.name)}@${s.club}`, i + 1]))
  const found = new Set<number>()
  for (const p of Object.values(state.players)) {
    if (!p.clubId) continue
    const rank = want.get(`${fold(p.name)}@${p.clubId}`)
    if (!rank || found.has(rank)) continue
    p.star = rank
    found.add(rank)
  }
  return RW_TOP50.map((_, i) => i + 1).filter(r => !found.has(r))
}
