// THE LEADERS OF ONE COMPETITION, AS FAR DOWN AS YOU LIKE (2.0.0 tables page).
//
// The same boards as game/leaders.ts seasonBoards (the Fixtures screen's Stats
// tab), on the same figures (each man's season in this competition alone,
// match/compstats.ts) and the same qualifying marks, but kept to any length:
// the page shows each board's leader and a tap opens the board in full. Every
// board reads a count the game already keeps; nothing is drawn. If a board or
// a mark changes in leaders.ts, change it here too.
import type { GameState, Player } from '../../game/model'
import { kickRecord, tackleRecord, type KickLine } from '../../game/model'
import { MIN_APPS_RATED, MIN_KICKS, MIN_TACKLES, compPool } from '../../game/leaders'

export type BoardId = 'rating' | 'tries' | 'points' | 'tackles' | 'tackleRate' | 'kickers' | 'motm' | 'drops' | 'cards' | 'teamTries' | 'defence'

export interface BoardRow {
  /** the player, or null on a team board */
  p: Player | null
  /** the club (a team board's team, or the man's club now) */
  teamId: string | null
  n: number
  line?: KickLine
  y?: number
  r?: number
}

export interface Board { id: BoardId; rows: BoardRow[] }

/** The page's order: the ones a manager looks for first. */
export const BOARD_ORDER: BoardId[] = ['rating', 'tries', 'points', 'tackles', 'motm', 'kickers', 'tackleRate', 'drops', 'cards', 'teamTries', 'defence']

export function compBoards(state: GameState, compId: string, limit = 25): Board[] {
  const comp = state.comps[compId]
  if (!comp) return []
  const pool = compPool(state, compId)
  const man = (p: Player, n: number, extra?: Partial<BoardRow>): BoardRow => ({ p, teamId: p.clubId ?? null, n, ...extra })
  const ranked = (rows: BoardRow[], by: (a: BoardRow, b: BoardRow) => number = (a, b) => b.n - a.n) =>
    rows.filter(r => r.n > 0).sort((a, b) => by(a, b) || (a.p?.id ?? 0) - (b.p?.id ?? 0)).slice(0, limit)
  const byRate = (a: BoardRow, b: BoardRow) => b.n - a.n || b.line!.made - a.line!.made

  const table = (comp.table ?? []).filter(r => r.p > 0)
  const boards: Record<BoardId, BoardRow[]> = {
    rating: ranked(pool.filter(e => e.s.apps >= MIN_APPS_RATED).map(e => man(e.p, e.s.ratingSum / e.s.apps))),
    tries: ranked(pool.map(e => man(e.p, e.s.tries))),
    points: ranked(pool.map(e => man(e.p, e.s.points))),
    tackles: ranked(pool.map(e => man(e.p, e.s.tkl ?? 0))),
    tackleRate: ranked(pool.flatMap(({ p, s }) => {
      const t = tackleRecord(s)
      return t && t.att >= MIN_TACKLES ? [man(p, t.pct, { line: t })] : []
    }), byRate),
    kickers: ranked(pool.flatMap(({ p, s }) => {
      const k = kickRecord(s).all
      return k && k.att >= MIN_KICKS ? [man(p, k.pct, { line: k })] : []
    }), byRate),
    motm: ranked(pool.map(e => man(e.p, e.s.motm))),
    drops: ranked(pool.map(e => man(e.p, e.s.drops))),
    // a red is worth two yellows, as on a citing list (leaders.ts)
    cards: ranked(pool.map(({ p, s }) => man(p, s.yc + s.rc * 2, { y: s.yc, r: s.rc }))),
    teamTries: [...table].sort((a, b) => b.tf - a.tf || a.teamId.localeCompare(b.teamId))
      .filter(r => r.tf > 0).slice(0, limit).map(r => ({ p: null, teamId: r.teamId, n: r.tf })),
    // the fewest conceded a game, so a side with a match in hand is not flattered
    defence: [...table].sort((a, b) => a.pa / a.p - b.pa / b.p || a.teamId.localeCompare(b.teamId))
      .slice(0, limit).map(r => ({ p: null, teamId: r.teamId, n: Math.round(r.pa / r.p * 10) / 10 })),
  }
  return BOARD_ORDER.map(id => ({ id, rows: boards[id] }))
}
