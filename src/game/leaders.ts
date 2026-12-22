import type { CompStats, GameState, Player } from './model'
import { kickRecord, tackleRecord, type KickLine } from './model'
import { compStatsOf, playedInComp } from './match/compstats'

/**
 * ---- THE SEASON'S STATS ----
 *
 * Owner, 1.9.13: "top tacklers appear but goal kickers are in a different
 * place. I also think this should be in its own section maybe in a tab to the
 * right of fixtures, league table." The boards lived under the Team of the
 * Week; they are now the Fixtures screen's Stats tab, with more on them.
 *
 * The figures are each player's season IN THE CHOSEN COMPETITION (1.9.21,
 * feedback of 8 Dec 2026: a cup's boards showed the league's tries, because
 * every board read the whole season). match/compstats.ts files each match
 * under its competition, and the season is their sum. Wiped at the summer
 * with every other season figure (rollover closeSeasonStats). The pool is
 * everybody who has played in the competition this season. Every board here
 * reads a count the game already keeps; nothing is drawn.
 */

/** Kicks at goal before a kicker is ranked on the rate, so one from one is
 *  not the best boot in the league. */
export const MIN_KICKS = 10
/** Tackles made and missed before the success rate ranks anybody. */
export const MIN_TACKLES = 30
/** Appearances before an average rating ranks anybody. */
export const MIN_APPS_RATED = 3
const TOP = 5

export interface StatRow { p: Player; n: number; line?: KickLine; y?: number; r?: number }
/** A man and his figures in the competition the boards are for. */
export interface Entry { p: Player; s: CompStats }
export interface TeamRow { teamId: string; n: number }

export interface SeasonBoards {
  rating: StatRow[]
  tries: StatRow[]
  points: StatRow[]
  tackles: StatRow[]
  tackleRate: StatRow[]
  kickers: StatRow[]
  motm: StatRow[]
  drops: StatRow[]
  cards: StatRow[]
  /** from the competition's own table: absent for a cup with no table */
  teamTries: TeamRow[]
  defence: TeamRow[]
}

const top = (rows: StatRow[], by: (a: StatRow, b: StatRow) => number) =>
  rows.filter(r => r.n > 0).sort((a, b) => by(a, b) || a.p.id - b.p.id).slice(0, TOP)

export function seasonBoards(state: GameState, compId: string): SeasonBoards {
  const comp = state.comps[compId]
  const pool: Entry[] = compPool(state, compId)
  const row = (p: Player, n: number): StatRow => ({ p, n })
  const desc = (a: StatRow, b: StatRow) => b.n - a.n

  const rating = top(pool.filter(e => e.s.apps >= MIN_APPS_RATED)
    .map(e => row(e.p, e.s.ratingSum / e.s.apps)), desc)
  const tries = top(pool.map(e => row(e.p, e.s.tries)), desc)
  const points = top(pool.map(e => row(e.p, e.s.points)), desc)
  const tackles = top(pool.map(e => row(e.p, e.s.tkl ?? 0)), desc)
  const tackleRate = top(pool.flatMap(({ p, s }) => {
    const t = tackleRecord(s)
    return t && t.att >= MIN_TACKLES ? [{ p, n: t.pct, line: t }] : []
  }), (a, b) => b.n - a.n || b.line!.made - a.line!.made)
  const kickers = top(pool.flatMap(({ p, s }) => {
    const k = kickRecord(s).all
    return k && k.att >= MIN_KICKS ? [{ p, n: k.pct, line: k }] : []
  }), (a, b) => b.n - a.n || b.line!.made - a.line!.made)
  const motm = top(pool.map(e => row(e.p, e.s.motm)), desc)
  const drops = top(pool.map(e => row(e.p, e.s.drops)), desc)
  // a red is worth two yellows on the discipline board, as on a citing list
  const cards = top(pool.map(({ p, s }) => ({ p, n: s.yc + s.rc * 2, y: s.yc, r: s.rc })), desc)

  const table = (comp?.table ?? []).filter(r => r.p > 0)
  const teamTries = [...table].sort((a, b) => b.tf - a.tf || a.teamId.localeCompare(b.teamId))
    .slice(0, TOP).map(r => ({ teamId: r.teamId, n: r.tf }))
  // the fewest conceded a game, so a side with a match in hand is not flattered
  const defence = [...table].sort((a, b) => a.pa / a.p - b.pa / b.p || a.teamId.localeCompare(b.teamId))
    .slice(0, TOP).map(r => ({ teamId: r.teamId, n: Math.round(r.pa / r.p * 10) / 10 }))

  return { rating, tries, points, tackles, tackleRate, kickers, motm, drops, cards, teamTries, defence }
}

/** Everybody who has played in this competition this season, with his
 *  figures in it alone (compstats.ts). A man who has since moved club keeps
 *  what he did here. */
export function compPool(state: GameState, compId: string): Entry[] {
  const out: Entry[] = []
  for (const p of Object.values(state.players)) {
    if (!playedInComp(state, p, compId)) continue
    out.push({ p, s: compStatsOf(state, p, compId) })
  }
  return out
}
