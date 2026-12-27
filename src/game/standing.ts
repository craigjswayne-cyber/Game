// ---- A CLUB'S NAME MOVES WITH ITS RESULTS (1.9.18) ----
//
// A player, 2 Dec 2026: "Concernant l'attractivité des clubs, je ne sais pas
// quels en sont les paramètres mais surtout, évoluent-ils? Par exemple, je joue
// avec l'USAP (Perpignan) favori pour la relégation et la première saison je
// gagne le bouclier et l'USAP va donc jouer une saison européenne mais beaucoup
// de joueurs ne veulent toujours pas signer dans ce club..."
//
// They did not evolve. Who will take your call is the gap between his club's
// reputation and yours (interest.ts: twelve points), and a club's reputation
// moved on promotion (+5), on relegation (-4) and nowhere else. Perpignan, 68,
// won the league and was 68 the next morning.
//
// So, once a season, as the table is read for the last time:
//
//   THE FINISH  against where a club of this standing is expected to finish
//           (its place in the league by reputation). One to two places above:
//           +1. Three to five: +2. Six or more: +3. Three to five below: -1.
//           Six or more: -2. A name is slower to lose than to make.
//   A TITLE     the league in a top flight +3, in a second tier +1 (promotion
//           brings its own +5). The Continental Cup +3, the Shield +2, any
//           other cup +1.
//   BOUNDED     +6 at most in a season and -3 at worst, between 30 and 95.
//
// Perpignan, expected thirteenth and champions: +3 and +3, 68 to 74, and the
// men at every Top 14 club but the top two will now take the call.
//
// THE MANAGER'S CLUB ONLY. Every other club's reputation is what the leagues,
// the budgets (rollover/finance.ts) and the buying rules (ai.ts) were balanced
// against, and a rule that let winners grow richer every summer across 113
// clubs is a different game that has not been measured. This is the club the
// player is asking about, and the door it opens costs something: the board
// reads the same number when it sets next season's target.
import type { GameState } from './model'
import { sortTable } from './schedule'
import { tIn } from './i18n'
import { R2 } from './release2'

export const STANDING_MAX_UP = 6
export const STANDING_MAX_DOWN = -3
const SECOND_TIERS = ['champ', 'natl1', 'prod2']

export interface StandingShift {
  delta: number
  pos: number
  expected: number
  /** trophies won this season, the league included */
  titles: number
}

/** What this season did to the manager's club's name, or null when there is
 *  no club or no league table to read (a country-only coach, a sacked man). */
export function standingShift(state: GameState): StandingShift | null {
  if (state.unemployed) return null
  const club = state.clubs[state.userClubId]
  const comp = club ? state.comps[club.leagueId] : undefined
  if (!club || !comp?.table?.length) return null
  const order = sortTable(comp.table).map(r => r.teamId)
  const pos = order.indexOf(club.id) + 1
  if (pos <= 0) return null
  const expected = 1 + order.filter(id => id !== club.id && (state.clubs[id]?.rep ?? 0) > club.rep).length
  const over = expected - pos
  let delta = over >= 6 ? 3 : over >= 3 ? 2 : over >= 1 ? 1 : over <= -6 ? -2 : over <= -3 ? -1 : 0
  let titles = 0
  for (const h of state.history) {
    if (h.season !== state.season || h.champion !== club.id) continue
    titles++
    if (h.compId === club.leagueId) delta += SECOND_TIERS.some(t => h.compId.endsWith(t)) ? 1 : 3
    else if (h.compId.endsWith('chc')) delta += 2
    else if (h.compId.endsWith('cc')) delta += 3
    else delta += 1
  }
  delta = Math.max(STANDING_MAX_DOWN, Math.min(STANDING_MAX_UP, delta))
  return { delta, pos, expected, titles }
}

/** The summer's reckoning (rollover.ts, before the divisions swap): move the
 *  number and say so. */
export function applyStanding(state: GameState): void {
  const s = standingShift(state)
  if (!s || s.delta === 0) return
  const club = state.clubs[state.userClubId]
  const from = club.rep
  const to = Math.max(30, Math.min(95, from + s.delta))
  if (to === from) return
  club.rep = to
  const k = to > from ? (s.titles > 0 ? 'news.standingUpTitle' : 'news.standingUp') : 'news.standingDown'
  const v = { club: club.name, short: club.short, pos_o: s.pos, from, to }
  state.news.push({
    id: state.nextId++, week: state.week, season: state.season, type: 'board', read: false,
    subject: tIn('en', `${k}Subj`, v), body: tIn('en', k, v), k, v,
  })
}

/**
 * EVERY CLUB'S NAME MOVES A LITTLE (release2 aiMarket; QA M5, 16 Dec). Above,
 * only the manager's club moved, so across 123 clubs reputation changed by
 * 0.17 a season on average and the same clubs won year after year: a club
 * that overachieved could not attract better men, and one that collapsed kept
 * its pull. With the switch every other club moves too, more gently than the
 * manager's (the leagues and budgets were balanced against these numbers):
 * nine or more places better than its name +1, nine or more worse -1;
 * between 30 and 92. Run
 * where applyStanding runs, off the same final tables, no draw.
 */
export function applyWorldStanding(state: GameState): void {
  if (!R2.aiMarket) return
  for (const comp of Object.values(state.comps)) {
    if (comp.type !== 'league' || !comp.table?.length) continue
    const order = sortTable(comp.table).map(r => r.teamId).filter(id => state.clubs[id])
    order.forEach((id, i) => {
      if (id === state.userClubId && !state.unemployed) return
      const club = state.clubs[id]
      const pos = i + 1
      const expected = 1 + order.filter(o => o !== id && (state.clubs[o]?.rep ?? 0) > club.rep).length
      const over = expected - pos
      // 2.0.3: it was +-1 from three places, +-2 from six and +1 for a title.
      // A riser's income grew with his name while a faller's losses were caught
      // by the debt floor and the unions, so the world's money only went up
      // (scripts/aiecon.ts, distressprobe.ts). Now only a remarkable season
      // moves a name.
      const delta = over >= 9 ? 1 : over <= -9 ? -1 : 0
      club.rep = Math.max(30, Math.min(92, club.rep + delta))
    })
  }
}
