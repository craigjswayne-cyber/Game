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
// "before" to compare with and every row shows a dash. The same goes for the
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
  for (const r of now) {
    const h = held.get(r.teamId)
    if (!h || h.p !== r.p || h.pts !== r.pts || h.pf !== r.pf || h.pa !== r.pa) return null
  }
  const prev = replay(state, comp, last)
  const out = new Map<string, number>()
  for (const group of tableGroups(comp)) {
    const was = sortedGroup(comp, prev, group).map(r => r.teamId)
    const is = sortedGroup(comp, comp.table, group).map(r => r.teamId)
    is.forEach((id, i) => out.set(id, was.indexOf(id) - i))
  }
  return out
}
