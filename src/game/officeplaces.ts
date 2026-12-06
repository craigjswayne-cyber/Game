/**
 * WHERE EACH EARNED THING SITS IN THE OFFICE (2.0, proposal 1: the office kept
 * with the career). No Three.js here: the room (office.ts), the game's office
 * screen and the save all read the same table, so a place has one name.
 *
 * The room has fixed places for earned things, in three kinds:
 *
 *   shelf   five places on the sideboard: the trophies and the Test caps
 *   frame   two big frames right of the window: a shirt per club managed
 *   small   four small frames: the cuttings under the shirts and the record
 *           gate ticket over the first shirt
 *
 * An earned thing goes only into a place of its own kind. The save keeps the
 * manager's choices by the thing's id (state.office.placements): a place id,
 * or OFF for a thing taken down. Anything the save does not name is put up
 * on its own, in the room's default order, wherever there is a free place, so
 * an old save (no choices at all) is the room exactly as it was, and a new
 * trophy finds a place without being asked.
 */

export type PlaceKind = 'shelf' | 'frame' | 'small'
export type ItemKind = 'trophy' | 'cap' | 'shirt' | 'cutting' | 'ticket'

/** a thing the manager has taken down: kept, not on show */
export const OFF = 'off'

/** every place in the room, by kind, in the room's default order */
export const PLACES: Record<PlaceKind, string[]> = {
  shelf: ['shelf-1', 'shelf-2', 'shelf-3', 'shelf-4', 'shelf-5'],
  frame: ['frame-1', 'frame-2'],
  small: ['small-1', 'small-2', 'small-3', 'small-4'],
}
export const ALL_PLACES: string[] = [...PLACES.shelf, ...PLACES.frame, ...PLACES.small]

export const KIND_OF: Record<ItemKind, PlaceKind> = { trophy: 'shelf', cap: 'shelf', shirt: 'frame', cutting: 'small', ticket: 'small' }

/** where each kind goes first when nobody has said: the caps in the sideboard's front row,
 *  the ticket over the first shirt, the rest left to right */
const PREFER: Record<ItemKind, string[]> = {
  trophy: PLACES.shelf,
  cap: ['shelf-5', 'shelf-4', 'shelf-3', 'shelf-2', 'shelf-1'],
  shirt: PLACES.frame,
  cutting: PLACES.small,
  ticket: ['small-4', 'small-1', 'small-2', 'small-3'],
}
/** the order the free places are handed out: the ticket and the caps first, so they keep their own corners */
const ORDER: ItemKind[] = ['ticket', 'cap', 'trophy', 'shirt', 'cutting']

export const placeKind = (place: string): PlaceKind | null =>
  (Object.keys(PLACES) as PlaceKind[]).find(k => PLACES[k].includes(place)) ?? null

/** what the save keeps (GameState.office) */
export interface OfficePrefs {
  style: 'timber' | 'painted' | 'modern'
  /** the club jacket on the coat hook */
  jacket: boolean
  /** a thing's id to a place id, or OFF; a thing not named is placed on its own */
  placements: Record<string, string>
}
export const OFFICE_STYLES: OfficePrefs['style'][] = ['timber', 'painted', 'modern']
export const defaultOffice = (): OfficePrefs => ({ style: 'timber', jacket: true, placements: {} })

/** a save's office, healed: anything missing or not understood is the default (timber,
 *  the jacket up, everything placed on its own) */
export function normaliseOffice(v: unknown): OfficePrefs {
  const d = defaultOffice()
  if (!v || typeof v !== 'object') return d
  const o = v as Partial<OfficePrefs>
  const placements: Record<string, string> = {}
  if (o.placements && typeof o.placements === 'object') {
    for (const [k, p] of Object.entries(o.placements)) if (typeof p === 'string' && (p === OFF || ALL_PLACES.includes(p))) placements[k] = p
  }
  return {
    style: OFFICE_STYLES.includes(o.style as OfficePrefs['style']) ? o.style as OfficePrefs['style'] : d.style,
    jacket: typeof o.jacket === 'boolean' ? o.jacket : d.jacket,
    placements,
  }
}

export interface PlacedItem { id: string; kind: ItemKind; place?: string }

/** WHERE EVERYTHING GOES: the manager's own choices first (a place of the right kind
 *  that nothing else has taken), then everything not named into the free places in
 *  the default order. Things with nowhere to go, or taken down, are not on show. */
export function resolvePlaces(items: PlacedItem[]): { at: Map<string, string>; off: string[] } {
  const at = new Map<string, string>(), used = new Set<string>(), off: string[] = []
  const auto: PlacedItem[] = []
  for (const it of items) {
    if (it.place === OFF) { off.push(it.id); continue }
    if (it.place && placeKind(it.place) === KIND_OF[it.kind] && !used.has(it.place)) { at.set(it.id, it.place); used.add(it.place); continue }
    auto.push(it)
  }
  for (const kind of ORDER) {
    for (const it of auto.filter(a => a.kind === kind)) {
      const p = PREFER[kind].find(x => !used.has(x))
      if (p) { at.set(it.id, p); used.add(p) } else off.push(it.id)
    }
  }
  return { at, off }
}
