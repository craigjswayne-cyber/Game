// WHERE EACH SIDE STOOD A ROUND AGO (2.0.0 tables page, Craig 16 Dec: "like
// the FM one", an arrow by every position for the move since last round).
//
// The game keeps no table history and the save does not grow one for this:
// the previous table is replayed from the season's own results, every played
// fixture of the competition from before the latest week it played in, through
// the same points rules the engine used (season/tables.ts applyToTable, the
// competition's bonus rule, the administration deduction). Nothing is stored
// and nothing is drawn, so an old save shows arrows the moment it loads.
//
// Honest or nothing: if replaying every result does not give back the table
// the save holds (a table repaired on load, a hand edit), there is no trusted
// "before" to compare with and every row shows a dash. Points alone may differ
// (a season begun under 1.9.20's bonus rules): the before is then the held
// table less the last round. The same goes for the
// first round of a season: there is no table before it.
import type { Competition, GameState, TableRow } from '../../game/model'
import { emptyRow, sortTable, tableRule } from '../../game/schedule'
import { applyAdminPenalties, applyToTable } from '../../game/season/tables'

/** The groups a table is shown in: a competition's pools, or the one table. */
export function tableGroups(comp: Competition): string[][] {
  const ids = comp.table.map(r => r.teamId)
  if (!comp.pools?.length) return [ids]
  return comp.pools.map(p => p.filter(id => ids.includes(id)))
}

/** A group's rows in table order. */
export function sortedGroup(comp: Competition, table: TableRow[], group: string[]): TableRow[] {
  return sortTable(table.filter(r => group.includes(r.teamId)), tableRule(comp.id))
}

function replay(state: GameState, comp: Competition, beforeWeek: number): TableRow[] {
  const rows = comp.table.map(r => emptyRow(r.teamId))
  const mini: Competition = { ...comp, table: rows }
  for (const fx of state.fixtures) {
    if (fx.compId !== comp.id || !fx.played || fx.week >= beforeWeek) continue
    applyToTable(mini, fx)
  }
  applyAdminPenalties(mini, state)
  return rows
}

/** The held table less what the last round added to each row (now less before,
 *  both replayed under today's rules). */
function heldLessLast(comp: Competition, now: TableRow[], before: TableRow[]): TableRow[] {
  const n = new Map(now.map(r => [r.teamId, r])), b = new Map(before.map(r => [r.teamId, r]))
  const keys = ['p', 'w', 'd', 'l', 'pf', 'pa', 'tf', 'ta', 'bp', 'pts'] as const
  return comp.table.map(h => {
    const row = { ...h }
    const x = n.get(h.teamId), y = b.get(h.teamId)
    if (x && y) for (const k of keys) row[k] = h[k] - ((x[k] ?? 0) - (y[k] ?? 0))
    return row
  })
}

/** Each side's move since the last round: positive is up the table, negative
 *  down, 0 the same place. Null when there is no honest answer (see above). */
export function tableMoves(state: GameState, comp: Competition): Map<string, number> | null {
  if (!comp.table?.length) return null
  // the weeks this competition's table games were played in (a knockout tie
  // never touches a table, so it never counts as a round here either)
  const weeks = new Set<number>()
  const probe: Competition = { ...comp, table: comp.table.map(r => emptyRow(r.teamId)) }
  for (const fx of state.fixtures) {
    if (fx.compId !== comp.id || !fx.played) continue
    const before = probe.table.reduce((n, r) => n + r.p, 0)
    applyToTable(probe, fx)
    if (probe.table.reduce((n, r) => n + r.p, 0) > before) weeks.add(fx.week)
  }
  if (weeks.size < 2) return null
  const last = Math.max(...weeks)
  // the whole season replayed must be the table the save holds
  const now = replay(state, comp, Infinity)
  const held = new Map(comp.table.map(r => [r.teamId, r]))
  let pointsOnly = false
  for (const r of now) {
    const h = held.get(r.teamId)
    if (!h || h.p !== r.p || h.pf !== r.pf || h.pa !== r.pa) return null
    if (h.pts !== r.pts) pointsOnly = true
  }
  // A SEASON CARRIED OVER FROM 1.9.20 (EDGE P1): its Elite 14, Elite 2 and Super
  // Rugby tables were scored under that version's bonus rules, so today's replay
  // agrees on every game and every score but not on the points, and the whole
  // season showed dashes. The games are the save's own, so the round before is
  // the table the save holds less the last round's results; the arrows then read
  // off the stored standings, as they were shown.
  const prev = pointsOnly ? heldLessLast(comp, now, replay(state, comp, last)) : replay(state, comp, last)
  const out = new Map<string, number>()
  for (const group of tableGroups(comp)) {
    const was = sortedGroup(comp, prev, group).map(r => r.teamId)
    const is = sortedGroup(comp, comp.table, group).map(r => r.teamId)
    is.forEach((id, i) => out.set(id, was.indexOf(id) - i))
  }
  return out
}
