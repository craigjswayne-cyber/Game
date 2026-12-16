// WHAT A PLACE IN THE TABLE IS WORTH (2.0.0 tables page, Craig 16 Dec: the
// coloured bars down the left edge, with a key under the table).
//
// Read from the game's own rules, never painted on: the European places are
// rollover/competitions.ts cupQualifiers (the men's world only: the women's
// Hemispheric Championship is drawn on reputation, not on the table), the
// trapdoors are RELEGATES and the pyramid in swapDivisions, and the play-off
// cut is the competition's own playoffTeams. A pool competition's cut is the
// two who go through from each pool (season/tables.ts maybeCreateKnockouts).
// If the rule changes there, change it here: a key that promises a place the
// rollover does not give is worse than no key.
import type { GameState } from '../../game/model'
import { RELEGATES } from '../../game/model'
import { R2 } from '../../game/release2'

export type Zone = 'cup' | 'shield' | 'up' | 'down' | 'downPlayoff'

/** the pyramid as swapDivisions has it: top flight, the tier under it */
const PYRAMID: [string, string][] = [['prem', 'champ'], ['champ', 'natl1'], ['top14', 'prod2'], ['w:pwr', 'w:champ'], ['w:e1', 'w:e2']]
/** cupQualifiers: Continental Cup places, and the Shield's [from, to) */
const CUP_PLACES: Record<string, number> = { prem: 5, top14: 6, urc: 5 }
const SHIELD_PLACES: Record<string, [number, number]> = { champ: [0, 2], prem: [5, 9], top14: [6, 11], urc: [5, 10] }

export interface ZoneKey { zone: Zone | 'cut'; label: string }
export interface Zones {
  /** the zone of each place, by index in its group (0 is top) */
  at: (i: number, n: number) => Zone | null
  /** the gold line under this many places in each group (0 for none) */
  cut: number
  /** what the cut leads to: 'playoffs', 'playoffsUp' (the winner goes up),
   *  'playoffsBar' (the winner to the promotion play-off) or a stage key */
  cutKind: 'playoffs' | 'playoffsUp' | 'playoffsBar' | 'playoffsAcc' | 'R16' | 'QF' | 'SF' | null
  /** the zones that occur in this table, in key order */
  present: Zone[]
}

export function zonesFor(state: GameState, compId: string): Zones {
  const comp = state.comps[compId]
  const none: Zones = { at: () => null, cut: 0, cutKind: null, present: [] }
  if (!comp || !comp.table?.length) return none
  if (comp.pools?.length) {
    // pool cups: the top two of each pool go through
    if (!comp.playoffTeams) return none
    const n = comp.pools.length
    return { at: () => null, cut: 2, cutKind: n >= 6 ? 'R16' : n >= 4 ? 'QF' : 'SF', present: [] }
  }
  if (comp.type !== 'league') return none
  // a men's world, where Europe is drawn from the tables (the Shield is only built there)
  const europe = !!state.comps['chc']
  const cup = europe ? CUP_PLACES[compId] ?? 0 : 0
  const shield = europe ? SHIELD_PLACES[compId] : undefined
  const below = PYRAMID.find(([top]) => top === compId)
  const above = PYRAMID.find(([, low]) => low === compId)
  const relegates = RELEGATES.includes(compId) && !!below && !!state.comps[below[1]]
  // the English trapdoor is a play-off (season.ts, the relegation play-off)
  const barDown = relegates && compId === 'prem'
  // and the French one is an access match for 13th (season.ts, release2
  // eliteAccess); the bottom club still goes straight down
  const access = R2.eliteAccess && relegates && compId === 'top14' && !!state.comps['prod2']
  const promotes = !!above && RELEGATES.includes(above[0]) && !!state.comps[above[0]]
  // with a play-off the champion is the final's winner, not the table's top
  const upByTable = promotes && !comp.playoffTeams
  const at = (i: number, n: number): Zone | null => {
    if (relegates && i === n - 1) return barDown ? 'downPlayoff' : 'down'
    if (access && i === n - 2) return 'downPlayoff'
    if (upByTable && i === 0) return 'up'
    if (i < cup) return 'cup'
    if (shield && i >= shield[0] && i < shield[1]) return 'shield'
    return null
  }
  const present: Zone[] = []
  if (upByTable) present.push('up')
  if (cup) present.push('cup')
  if (shield) present.push('shield')
  if (access) present.push('downPlayoff')
  if (relegates) present.push(barDown ? 'downPlayoff' : 'down')
  const lowAccess = R2.eliteAccess && compId === 'prod2' && !!state.comps['top14'] && RELEGATES.includes('top14')
  const cutKind = !comp.playoffTeams ? null
    : promotes ? (above![0] === 'prem' ? 'playoffsBar' : lowAccess ? 'playoffsAcc' : 'playoffsUp') : 'playoffs'
  return { at, cut: comp.playoffTeams || 0, cutKind, present }
}
