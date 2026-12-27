import { healBackToAcademy } from './acadcall'
import { SUMMER_SHUT } from './window'
import { COACHING_STYLES } from './tactics'
import { healWageRoom } from './grants'
import { healRetrains } from './retrain'
import type { CareerRow, Club, FacilityId, GameState, Player } from './model'
import { LEGEND_APPS, service } from './legends'
import { migrateRivalBids } from './rivalbids'
import { absWeek, ATTR_KEYS, FACILITY_INFO, MAX_FACILITY, POS_ORDER, SEASON_WEEKS, WEEK_BASIS, emptyStats, finalVenue, foldCareer, careerTable, initFacilities, logInjury } from './model'
import { ensureCaptains } from './analysis'
import { ACADEMY_MAX, ACADEMY_MIN, buildPlayer, deriveCaps, deriveHist, deriveTrait, peekPid, resetIds, playerWage } from './attributes'
import { LEAGUE_DEFS, seedExClubs } from './newgame'
import { genderOf, staffGender, type Gender } from './gender'
import { autoSelect } from './matchEngine'
import { NATIONS, keptRetiredNames, RETIRED_NAMES_KEPT, nationNameIn, regenName, worldNames } from './nations'
import { rebuildTable } from './season'
import { hashString, mulberry32 } from './rng'
import { seedNatRank } from './natrank'
import { seedPhilosophies } from './philosophy'
import { applyStadiumName, repairCarriedDeals, seedDeals } from './commercial'
import { seedStaffPeople } from './staff'
import { migrateRift } from './staffrift'
import { ensureAcademyLeague, topUpAcademy } from './academy'
import { migratePress } from './pressmigrate'
import { migrateStyles } from './styles'
import { migratePlaybook } from './armsrace'
import { migrateBonds } from './bonds'
import { migrateRoom } from './room'
import { migrateMemory } from './memory'
import { migrateTacLoop } from './oppreport'
import { migrateEvidence } from './evidence'
import { migrateHistory } from './history'
import { tIn } from './i18n'
import { migrateArc } from './arcbook'
import { isEstateStyle } from './estatestyle'
import { canReachCup } from './dream'
import { KNOCK_MAX_WEEKS } from './knock'

// NOT renamed with the game. This string is the key every existing save lives
// under, so changing it to 'fab-rugby' would not rename anything - it would point
// the game at an empty database and every career would appear to have vanished.
const DB_NAME = 'rugby-manager'
const STORE = 'saves'

/**
 * SAVES FOR A PAGE WITH NO DATABASE (1.8.0). A sandboxed Artifact (the
 * owner's test build) and some private windows refuse IndexedDB outright:
 * open() throws a SecurityError. Every save then failed and the save banner
 * sat over Continue every week. There is nowhere to keep a career in such a
 * page, so it is kept in memory for the session: the game plays, and the
 * career is gone when the tab closes, as the sandbox dictates.
 *
 * Only the handful of calls this file makes are provided (a transaction's
 * store, put / get / getAll / delete, the request and transaction events),
 * with IndexedDB's own timing: requests settle on a microtask, the
 * transaction completes after them. Values are cloned on the way in, as
 * IndexedDB clones them.
 */
let memDb: IDBDatabase | null = null
/** keys read from the in-memory database, for scripts/listsavesprobe.ts */
const memReads: string[] = []
function memoryDb(): IDBDatabase {
  if (memDb) return memDb
  const rows = new Map<IDBValidKey, unknown>()
  const request = (result: unknown) => {
    const req = { result, error: null, onsuccess: null as null | (() => void), onerror: null }
    queueMicrotask(() => req.onsuccess?.())
    return req
  }
  const db = {
    objectStoreNames: { contains: () => true },
    close() { /* nothing to close */ },
    transaction() {
      const store = {
        put(v: unknown, k: IDBValidKey) { rows.set(k, structuredClone(v)); return request(k) },
        get(k: IDBValidKey) { if (memReads.push(String(k)) > 500) memReads.splice(0, 250); return request(rows.has(k) ? structuredClone(rows.get(k)) : undefined) },
        getAll() { return request([...rows.values()].map(v => structuredClone(v))) },
        getAllKeys() { return request([...rows.keys()]) },
        delete(k: IDBValidKey) { rows.delete(k); return request(undefined) },
      }
      const tx = { error: null, oncomplete: null as null | (() => void), onerror: null, objectStore: () => store }
      setTimeout(() => tx.oncomplete?.(), 0)
      return tx
    },
  }
  // the stand-in implements only the calls this file makes, not IDBDatabase's
  // whole surface, so the type has to be asserted rather than proved
  memDb = db as unknown as IDBDatabase
  return memDb
}

/**
 * ONE CONNECTION, KEPT (1.9.1). Every read and write used to open the
 * database and close it again: a save, a load, and during a live match one
 * putResume per revealed commentary line, each paying for an open. The
 * connection is now opened once and reused. If another tab upgrades the
 * database or the browser closes it, it is dropped and the next call opens a
 * fresh one.
 */
let dbOpen: Promise<IDBDatabase> | null = null
function openDb(): Promise<IDBDatabase> {
  // a page with no database at all keeps its saves in memory (memoryDb)
  try {
    if (typeof indexedDB === 'undefined') return Promise.resolve(memoryDb())
  } catch {
    return Promise.resolve(memoryDb())
  }
  if (dbOpen) return dbOpen
  dbOpen = new Promise((resolve, reject) => {
    let req: IDBOpenDBRequest
    try {
      req = indexedDB.open(DB_NAME, 1)
    } catch {
      resolve(memoryDb())
      return
    }
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) {
        req.result.createObjectStore(STORE)
      }
    }
    req.onsuccess = () => {
      const db = req.result
      db.onversionchange = () => { db.close(); dbOpen = null }
      db.onclose = () => { dbOpen = null }
      resolve(db)
    }
    req.onerror = () => { dbOpen = null; reject(req.error) }
  })
  return dbOpen
}

export interface SaveMeta {
  slot: string
  club: string
  season: number
  week: number
  /** the day of the week the career stood on (0 Monday .. 5 match day), so a
   *  slot shows the game's own date (QA MIN-5); absent on a save from before */
  day?: number
  savedAt: number
  managerName: string
}

/** What a save slot calls the job: the club while he has one, his country
 *  when that is the only job he holds, and plain words when he has neither. */
export function saveLabel(state: GameState): string {
  if (!state.unemployed) return state.clubs[state.userClubId]?.name ?? '?'
  return state.natTeam ? nationNameIn('en', state.natTeam) : 'Between jobs'
}

export async function saveGame(slot: string, state: GameState): Promise<void> {
  const db = await openDb()
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    const meta: SaveMeta = {
      slot,
      // the job he HOLDS, not the last club he held (1.9.16, owner: "ive taken a
      // job as England coach, i resigned from Northampton but the game save
      // still says northampton"). userClubId stays on the old club after a
      // resignation, so the label read it for good.
      club: saveLabel(state),
      season: state.season,
      week: state.week,
      day: state.day != null && state.day >= 0 && state.day <= 5 ? state.day : 0,
      savedAt: Date.now(),
      managerName: state.managerName,
    }
    // NO MANUAL DEEP CLONE. This used to be JSON.parse(JSON.stringify(state)),
    // which is a full round-trip of the whole save on the main thread before
    // IndexedDB then structured-clones it itself: measured at 92ms on a 6.8MB
    // five-season save in a desktop container, so a good deal more than that on
    // the phone this is played on, every single week, for nothing.
    //
    // put() clones what it is given, so passing state straight in does the job
    // once instead of twice. What the JSON round-trip also did, silently, was
    // strip anything unserialisable - so if a Map, a Set or a function ever
    // reaches GameState, this now throws DataCloneError at save time on somebody's
    // phone rather than quietly dropping the field. scripts/cloneprobe.ts is the
    // tripwire for that, and it holds a real five-season save.
    // HOW LONG THE PHONE IS HELD (1.8.18). put() clones the whole career on
    // the main thread, so this is the frame the player feels. Dev builds only:
    // run the game with `npm run dev` on a budget Android phone late in a long
    // career and read the console. docs/testing.md records what was measured.
    const t0 = performance.now()
    tx.objectStore(STORE).put({ meta, state }, slot)
    // the label on its own, so the Load screen never reads a career to list it
    tx.objectStore(STORE).put(meta, metaKey(slot))
    // COMMITTED NOW, NOT WHEN THE TASK ENDS (2.0.0, reload fix). A transaction
    // left to auto-commit is still open when this returns, and a page going
    // away (pagehide on a reload, a WebView torn down) aborted it: the last
    // change, flushed on the way out, never reached the disk. commit() hands
    // the write to the database straight away. Older engines lack it and
    // auto-commit as before.
    try { tx.commit?.() } catch { /* already finishing */ }
    const held = performance.now() - t0
    if (import.meta.env?.DEV) {
      console.debug(`[save] ${slot}: put() held the main thread ${held.toFixed(0)} ms`)
    }
    tx.oncomplete = () => { resolve() }
    tx.onerror = () => { reject(tx.error) }
    // A FULL DISK ABORTS, IT DOES NOT ERROR (1.9.0). Chromium finds a quota
    // overrun at commit, which fires only 'abort'; without this the promise
    // never settled, the save queue's write stayed in flight for ever, and
    // autosave stopped for the session with no banner. Settling twice is a
    // no-op, so an error followed by its abort is still one answer.
    tx.onabort = () => { reject(tx.error ?? new DOMException('The save was not written', 'AbortError')) }
  }).then(() => backUpOnce(db, slot, state))
}

/**
 * ---- A SECOND COPY, ONCE A SESSION (1.9.3) ----
 *
 * A career was one record: one bad write or one migration that throws, and a
 * whole long career read as an empty slot (code audit, 19 Oct 2026). So the
 * first save of each session also writes the career under slot::bak, and
 * loadGame falls back to it when the main record cannot be read.
 *
 * Once a session, not every week: put() clones the whole career on the main
 * thread (see saveGame), and doing it twice a week would double the frame the
 * player feels. The first save of a session is of a career that has just
 * loaded and healed cleanly, which is the copy worth keeping.
 *
 * Its own transaction, after the real save has landed, and every failure is
 * swallowed: a phone near its storage limit must never lose the week's save
 * because a spare copy did not fit. A failed copy is removed rather than left
 * half-written, and the next session tries again.
 */
const bakKey = (slot: string) => `${slot}::bak`
/** where a record that could not be read is set aside instead of forgotten */
const corruptKey = (slot: string) => `${slot}::corrupt`
const backedUp = new Set<string>()

function backUpOnce(db: IDBDatabase, slot: string, state: GameState): Promise<void> {
  if (backedUp.has(slot)) return Promise.resolve()
  backedUp.add(slot)
  return new Promise<void>(resolve => {
    try {
      const tx = db.transaction(STORE, 'readwrite')
      // no meta: a spare must never read as a save to anything that lists
      // the store by its records' labels (slotprobe reads them that way)
      tx.objectStore(STORE).put({ spareOf: slot, savedAt: Date.now(), state }, bakKey(slot))
      tx.oncomplete = () => resolve()
      tx.onerror = () => { backedUp.delete(slot); resolve() }
      tx.onabort = () => { backedUp.delete(slot); resolve() }
    } catch {
      backedUp.delete(slot)
      resolve()
    }
  })
}

/** Read one record and turn it into a playable career, or null. */
function heal(rec: unknown): GameState | null {
  const st = (rec as { state?: GameState } | null | undefined)?.state
  if (!st) return null
  try {
    const healed = migrate(st)
    return isPlayable(healed) ? healed : null
  } catch (e) {
    console.error('save could not be read', e)
    return null
  }
}

/** Best effort: keep the unreadable record under slot::corrupt, never fail. */
function setAside(db: IDBDatabase, slot: string, rec: unknown): Promise<void> {
  return new Promise<void>(resolve => {
    try {
      const tx = db.transaction(STORE, 'readwrite')
      // wrapped, so its own label never reads as a live save either
      tx.objectStore(STORE).put({ corruptOf: slot, at: Date.now(), rec }, corruptKey(slot))
      tx.oncomplete = () => resolve()
      tx.onerror = () => resolve()
      tx.onabort = () => resolve()
    } catch { resolve() }
  })
}

const readKey = (db: IDBDatabase, key: string): Promise<unknown> => new Promise((resolve, reject) => {
  const req = db.transaction(STORE, 'readonly').objectStore(STORE).get(key)
  req.onsuccess = () => resolve(req.result)
  req.onerror = () => reject(req.error)
})

/**
 * ASK THE BROWSER NOT TO CLEAR THE SAVES (1.9.3). Without this, IndexedDB is
 * "best effort" storage that a browser may evict under disk pressure. Asked
 * once at boot; the answer changes nothing in the game, and a browser or
 * WebView without the API simply keeps the old behaviour.
 */
export function askPersistentStorage(): void {
  try { void navigator.storage?.persist?.().catch(() => undefined) } catch { /* not offered here */ }
}

// ---- the live match in progress ------------------------------------------
//
// Its own key, one per slot, so writing it never touches the 7MB career save.
// The record itself carries a copy of the pre-match state (see resume.ts for why
// replay beats serialising), which is why it is written ONCE at kick-off and only
// its short command list is updated after that.
const resumeKey = (slot: string) => `${slot}::live`

/**
 * ---- TWO KEYS, ONE RECORD (1.6.3) ----
 *
 * The resume record carries the whole pre-match state (7 MB on a mature save)
 * and a short list of what the manager did since kick-off. It used to be
 * written whole on every revealed commentary line and every simulated tick:
 * a JSON round trip and an IndexedDB structured clone of 7 MB per line, 0.3
 * to 0.5 s each on a desktop and several times that on a phone
 * (scripts/qa/crossrec.ts). The store's comment promised "never the 7MB
 * half"; the code did not keep it.
 *
 * So the state goes under its own key once, at kick-off (`withPre`), and every
 * later write is the small record without it. getResume stitches the two back
 * together; clearResume removes both.
 */
const preKey = (slot: string) => `${resumeKey(slot)}.pre`

export async function putResume(slot: string, rec: unknown, withPre = false): Promise<void> {
  const db = await openDb()
  const { pre, ...small } = (rec ?? {}) as { pre?: unknown } & Record<string, unknown>
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    const store = tx.objectStore(STORE)
    store.put(JSON.parse(JSON.stringify(small)), resumeKey(slot))
    // put() clones the state itself; the JSON round trip this used to make
    // first was a second full copy of the career at kick-off (1.9.1)
    if (withPre) store.put(pre ?? null, preKey(slot))
    tx.oncomplete = () => { resolve() }
    tx.onerror = () => { reject(tx.error) }
    // A FULL DISK ABORTS, IT DOES NOT ERROR (1.9.0). Chromium finds a quota
    // overrun at commit, which fires only 'abort'; without this the promise
    // never settled, the save queue's write stayed in flight for ever, and
    // autosave stopped for the session with no banner. Settling twice is a
    // no-op, so an error followed by its abort is still one answer.
    tx.onabort = () => { reject(tx.error ?? new DOMException('The save was not written', 'AbortError')) }
  })
}

export async function getResume<T>(slot: string): Promise<T | null> {
  const db = await openDb()
  return new Promise((resolve) => {
    const tx = db.transaction(STORE, 'readonly')
    const store = tx.objectStore(STORE)
    const req = store.get(resumeKey(slot))
    const preReq = store.get(preKey(slot))
    tx.oncomplete = () => {
      const small = req.result as (Record<string, unknown> & { pre?: unknown }) | undefined
      if (!small) { resolve(null); return }
      // a record written before 1.6.3 still carries its own state
      const pre = small.pre ?? preReq.result
      if (!pre) { resolve(null); return }
      resolve({ ...small, pre } as T)
    }
    tx.onerror = () => { resolve(null) }
  })
}

/**
 * ---- EVERY MATCH IN PROGRESS, WHICHEVER SLOT HOLDS IT (1.8.2) ----
 *
 * The short half of every live-match record on this device, without the 7MB
 * pre-match state, so a career opened from a different slot (an import, a copy
 * saved to another slot) can still find the match its own copy kicked off.
 * That is the save-scumming door the owner closed: export before kick-off, lose,
 * import the export, and the match used to start again from nothing.
 */
export async function peekResumes<T>(): Promise<{ slot: string; rec: T; hasPre: boolean }[]> {
  const db = await openDb()
  return new Promise((resolve) => {
    const tx = db.transaction(STORE, 'readonly')
    const store = tx.objectStore(STORE)
    const keysReq = store.getAllKeys()
    const out: { slot: string; rec: T; hasPre: boolean }[] = []
    const keys = new Set<string>()
    keysReq.onsuccess = () => {
      for (const k of keysReq.result ?? []) if (typeof k === 'string') keys.add(k)
      for (const k of keys) {
        if (!k.endsWith('::live')) continue
        const slot = k.slice(0, -'::live'.length)
        const req = store.get(k)
        req.onsuccess = () => {
          const small = req.result as (Record<string, unknown> & { pre?: unknown }) | undefined
          if (!small || typeof small !== 'object') return
          // a record written before 1.6.3 carries its state inline; leave it
          // out of what is returned, the caller asks for it by slot
          const { pre, ...rest } = small
          out.push({ slot, rec: rest as T, hasPre: !!pre || keys.has(preKey(slot)) })
        }
      }
    }
    tx.oncomplete = () => { resolve(out) }
    tx.onerror = () => { resolve(out) }
  })
}

export async function clearResume(slot: string): Promise<void> {
  const db = await openDb()
  return new Promise((resolve) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).delete(resumeKey(slot))
    tx.objectStore(STORE).delete(preKey(slot))
    tx.oncomplete = () => { resolve() }
    tx.onerror = () => { resolve() }
  })
}

/** Backfill fields added since a save was written. */
/**
 * ---- REBASING EVERY ABSOLUTE-WEEK STAMP ----
 *
 * Until v1.5.1 a stamp was `season * 45 + week`, because 45 was the season
 * length. The season is now 48, so a save written before the change holds
 * stamps on the old multiplier, and read on the new one every one of them is
 * wrong by three weeks per season elapsed: a loan due back in season 2 week 10
 * would read as season 2 week 7, a contract clock would jump, a disciplinary
 * incident would come back into range.
 *
 * WEEK_BASIS is 48 and fixed for good, so this runs once per save and never
 * again.
 *
 * THE ARITHMETIC IS 1-BASED AND THAT IS THE WHOLE TRAP. Weeks run 1..45, not
 * 0..44, so the last week of an old season is a clean multiple of 45 and
 * `v / 45` reads it as the FIRST week of the next one. Until 13 Sep 2026 this
 * function was `floor(v / 45) * 48 + (v % 45)`, and the comment sitting above
 * it called the conversion exact "because week is always 1..45 in an old save"
 * - which is the exact reason it was not. Season 0 week 45 came back as 48,
 * season 1 week 0. Season 1 week 45 came back as 96 instead of 93. Every stamp
 * that happened to land on the final week of a season was pushed three weeks
 * into the following one; every other week converted correctly, which is why
 * it read as right for so long. Roughly one stamp in forty-five, and a save
 * carries a joinedAt for every player alive in it.
 *
 * Subtract one before the division, add it back after, and the 1-based basis
 * converts the way it reads. Zero is not a date - it is the "never" that an
 * unset field holds - so it is returned untouched rather than run through the
 * sum, which would send it to -48.
 *
 * THE LIST IS THE OTHER DANGEROUS PART. A field left out of it keeps its old
 * basis and drifts silently, which is the sort of bug that shows up as "my
 * loanee never came home" three seasons later. It was built by grepping every
 * write of `season * SEASON_WEEKS + week` in the engine rather than from
 * memory.
 *
 * scripts/basisprobe.ts holds both halves now. The comment claimed it did from
 * v1.5.1 and the file did not exist: one hundred and eighty-four probes, and
 * not one of them converted a date. A guard named in prose and absent from
 * disk is worse than no guard, because it stops anybody looking for one.
 */
const OLD_BASIS = 45

function rebase(v: unknown): number | undefined {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) return undefined
  if (v === 0) return 0
  const oldSeason = Math.floor((v - 1) / OLD_BASIS)
  const oldWeek = ((v - 1) % OLD_BASIS) + 1
  return oldSeason * WEEK_BASIS + oldWeek
}

function rebaseStamps(s: GameState): void {
  const num = (x: unknown) => typeof x === 'number' && Number.isFinite(x)
  for (const p of Object.values(s.players ?? {})) {
    // read as a bag of fields: these are old-save keys, some no longer on Player
    const q = p as unknown as Record<string, unknown>
    for (const f of ['joinedAt', 'loanSince', 'loanUntil', 'lastChatWk', 'retakeAt']) {
      if (num(q[f])) q[f] = rebase(q[f])
    }
    // MATERNITY WAS NEVER ON EITHER BASIS. It shipped storing a within-season
    // week, so a leave running past the end of a season could never come due and
    // the player stayed away for good. There is no arithmetic that rescues that
    // number, because the season it was granted in is not recorded: the honest
    // repair is to end the leave now and give her back to her club, which is
    // what the code would have done at the right time if it had worked.
    if (q.maternity && typeof q.maternity === 'object') {
      const m = q.maternity as { until?: number; from?: number }
      if (num(m.until) && (m.until as number) <= OLD_BASIS) q.maternity = undefined
    }
  }
  for (const c of Object.values(s.clubs ?? {})) {
    // the same for a club: an old save's field, read by name
    const q = c as unknown as Record<string, unknown>
    if (num(q.debtSince)) q.debtSince = rebase(q.debtSince)
  }
  // and for the state itself, whose stamped fields are listed by name below
  const g = s as unknown as Record<string, unknown>
  for (const f of ['groundsAt', 'lawWatchAt', 'lawTalkAt', 'challengeAt', 'chatWk', 'natAskAt',
                   'natCoachAskAt', 'natCall']) {
    if (num(g[f])) g[f] = rebase(g[f])
  }
  // NOT the discipline ledger: an incident stores its season and its week as two
  // separate fields and rebuilds the absolute week when it is read, so it was
  // never on the old basis and must not be touched.
}

/** A pair of plain hex colours, and nothing that CSS could read as anything else. */
const HEX = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i
export function safeColours(v: unknown): v is [string, string] {
  return Array.isArray(v) && v.length === 2 && v.every(x => typeof x === 'string' && HEX.test(x))
}

// The helpers the migration steps share. They were locals of migrate() and
// close over nothing, so they live here now that migrate() is a list of
// named steps.
const int = (v: unknown, min: number, max: number, dflt: number) => {
  const n = typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : Number.NaN
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : dflt
}
const num = (v: unknown, min: number, max: number, dflt: number) => {
  const n = typeof v === 'number' && Number.isFinite(v) ? v : Number.NaN
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : dflt
}
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])

/**
 * ---- AN ID THAT IS ALREADY A NAME ON EVERY OBJECT (1.9.4 audit) ----
 *
 * The engine files records by id in plain objects, `book[oppId] ??= {...}`
 * in a dozen places. A shared save whose club was called "__proto__" made
 * that lookup answer Object.prototype itself, and the head-to-head record
 * was written onto every object in the page (found by renaming one club in
 * an exported file and playing eleven weeks). "constructor" or "toString"
 * passed every `!s.clubs[id]` check below, because those names answer on
 * any object, and the career fell over a few weeks later. The game never
 * writes such an id, so a club or a competition filed under one is not a
 * save, and a reference to one is a reference to nothing.
 */
const reserved = (k: unknown): boolean =>
  typeof k === 'string' && Object.prototype.hasOwnProperty.call(Object.prototype, k)
const own = (m: object, k: unknown): boolean =>
  (typeof k === 'string' || typeof k === 'number') && Object.prototype.hasOwnProperty.call(m, k)
function hasReservedIds(s: GameState): boolean {
  if (reserved(s.userClubId)) return true
  for (const m of [s.clubs, s.comps] as unknown[]) {
    if (!m || typeof m !== 'object') continue
    for (const [k, v] of Object.entries(m)) {
      if (reserved(k) || reserved((v as { id?: unknown } | null)?.id)) return true
    }
  }
  return false
}

/**
 * ---- FIELDS OF THE WRONG KIND (2.0.1, A-6) ----
 * An edited or damaged file could pass the import gate and throw weeks later,
 * on the first code that walked one of these. Nothing the game writes reaches
 * any branch here: what cannot be read is dropped, so that whatever seeds the
 * field on an old save seeds it again, or rebuilt where the save says how.
 */
function guardShapes(s: GameState): void {
  const isMap = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
  const g = s as unknown as Record<string, unknown>
  const drop = (o: Record<string, unknown>, k: string, ok: (v: unknown) => boolean) => {
    if (o[k] != null && !ok(o[k])) delete o[k]
  }
  drop(g, 'staffPeople', isMap)
  drop(g, 'natRank', isMap)
  drop(g, 'feuds', Array.isArray)
  drop(g, 'tendency', Array.isArray)
  drop(g, 'identity', v => isMap(v) && isMap(v.v) && Array.isArray(v.labels))
  drop(g, 'agency', v => isMap(v) && Array.isArray(v.seniors) && Array.isArray(v.kids) && isMap(v.best))
  if (isMap(s.mgr)) {
    const m = s.mgr as unknown as Record<string, unknown>
    for (const k of ['trophies', 'finishes']) if (!Array.isArray(m[k])) m[k] = []
    for (const k of ['m', 'w', 'd', 'l', 'signings', 'spent']) if (!Number.isFinite(m[k])) m[k] = 0
  }
  const players = isMap(s.players) ? Object.values(s.players) : []
  for (const p of players) {
    if (!isMap(p)) continue
    drop(p, 'ratings', Array.isArray)
    drop(p, 'cstats', isMap)
  }
  if (!isMap(s.clubs)) return
  for (const [id, c] of Object.entries(s.clubs)) {
    if (!isMap(c)) continue
    if (typeof c.id !== 'string') c.id = id
    if (!Array.isArray(c.players)) c.players = players.filter(p => p?.clubId === id).map(p => p.id)
    drop(c as unknown as Record<string, unknown>, 'playbook', v => isMap(v) && isMap(v.drilled) && isMap(v.used))
  }
  if (!isMap(s.comps)) return
  for (const comp of Object.values(s.comps)) {
    if (!isMap(comp)) continue
    if (!Array.isArray(comp.teamIds)) {
      comp.teamIds = comp.type === 'league'
        ? Object.values(s.clubs).filter(c => c?.leagueId === comp.id).map(c => c.id)
        : Array.isArray(comp.table) ? comp.table.map(r => r?.teamId).filter(x => typeof x === 'string') : []
    }
    // empty rows: migrateStandings replays the results into a league's
    if (!Array.isArray(comp.table)) {
      comp.table = comp.teamIds.map(teamId => ({ teamId, p: 0, w: 0, d: 0, l: 0, pf: 0, pa: 0, tf: 0, ta: 0, bp: 0, pts: 0 }))
    }
  }
}

function migrateWeekBasis(s: GameState): void {
  // ---- the week basis, before anything reads a stamp ----
  // Runs once in the life of a save and is marked done, so a career loaded
  // twice is not rebased twice - which would push every date out by a further
  // three weeks a season and be far worse than never rebasing at all.
  if ((s.basis ?? 45) !== WEEK_BASIS) {
    rebaseStamps(s)
    s.basis = WEEK_BASIS
  }
}

function migrateCollections(s: GameState): void {
  // ---- the collections the game reads without asking whether they are there ----
  //
  // A save written by an older build is simply missing the fields that build had
  // never heard of, and a save mangled by a bad copy can hold the wrong kind of
  // thing entirely. Either way the game reads state.news.filter(...) on the very
  // first tick and dies on the way to the title screen - which reads to the
  // player as "my career is gone", not "one field was absent".
  //
  // So every list and map the engine treats as always-present is made so here,
  // once, at the only gate between the file and the game. Found by
  // scripts/savefuzz.ts, which deletes each of them in turn.
  const asList = <T>(v: unknown): T[] => (Array.isArray(v) ? v as T[] : [])
  const asMap = <T>(v: unknown): Record<string, T> =>
    (v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, T> : {})
  s.news = asList(s.news)
  s.press = asList(s.press)
  // a career started before the press room had keys carries its coverage list
  // in English, and answered questions are history the room never sweeps - so
  // they are read back out of the stored sentences here, once, on the way in
  migratePress(s.press)
  // the once-a-season press record (media.ts): absent in an older save
  if (s.pressAsked != null) s.pressAsked = asList<unknown>(s.pressAsked).filter((k): k is string => typeof k === 'string')
  s.offers = asList(s.offers)
  s.fixtures = asList(s.fixtures)
  // RENAMED KEYS (v1.2.5). A story is stored as a key, so renaming one in the
  // dictionary orphans every copy already sitting in a career's inbox - the
  // screen would print "news.grKidFifa" where a sentence used to be. Two were
  // renamed this release, for the same reason the competition marks were: the
  // old names carried things that were not ours to carry (a rival game's
  // trademark in a key; the wrong sport in a venue). The story text did not
  // change, so the rewrite is the key alone.
  // Both are written as [was, now] pairs, like RENAMED below, because that is
  // the shape scripts/ipprobe.mjs reads out of this file: the old string may
  // sit in the bundle only as the KEY of a pair whose value replaces it.
  const RENAMED_KEYS: [string, string][] = [
    ['news.grKidFifa', 'news.grKidRating'],
  ]
  const RENAMED_VENUES: [string, string][] = [
    ['English Football Stadium', 'Greater London Stadium'],
  ]
  for (const n of s.news) {
    for (const [was, now] of RENAMED_KEYS) if (n?.k === was) n.k = now
  }
  // THE CLUB'S HOME BY NAME. These stories said "the town" and now name the
  // place ({city}); one filed before carries no city and would print the hole,
  // so it reads the manager's club's.
  const CITY_KEYS = ['news.giantWon', 'news.youWonCup', 'news.youWonLeague', 'news.townCollection', 'news.fanSignedIcon']
  const home = (s.clubs as Record<string, Club | undefined> | undefined)?.[s.userClubId]?.city
  for (const n of s.news) {
    if (home && n?.k && CITY_KEYS.includes(n.k) && n.v && n.v.city == null) n.v.city = home
  }
  // THE NATION BY NAME (1.9.15). These letters printed the code ("SACKED: ENG
  // relieve you") and now read {nation_k}; one filed before carries only nat.
  const NAT_KEYS = ['news.youWonIntl', 'news.natSacked', 'news.natReview']
  // ANY STORY THAT NAMES A NATION BY ITS KEY gets the article forms too
  // (1.9.15): templates now pick {nationThe_k} or {nationCap_k} where their
  // grammar needs it, and a story filed before carried only nation_k
  for (const n of s.news) {
    const v = n?.v
    const nk = v?.nation_k
    if (v && typeof nk === 'string' && nk.startsWith('nation.') && v.nationThe_k == null) {
      const c = nk.slice('nation.'.length)
      v.nationThe_k = `nationThe.${c}`
      v.nationCap_k = `nationCap.${c}`
    }
  }
  // the annual review gained the union's terms (term_k): one filed before says nothing of them
  for (const n of s.news) if (n?.k === 'news.natReview' && n.v && n.v.term_k == null) n.v.term_k = 'common.nothing'
  // and the appointment letter, which carried nat_k ('nation.ENG') and now
  // reads the nation's forms with their articles
  for (const n of s.news) {
    if (n?.k && /^news\.natAppointed(Only)?$/.test(n.k) && n.v && typeof n.v.nat_k === 'string' && n.v.nation_k == null) {
      const c = n.v.nat_k.replace(/^nation\./, '')
      Object.assign(n.v, { nation_k: `nation.${c}`, nationThe_k: `nationThe.${c}`, nationCap_k: `nationCap.${c}` })
    }
  }
  for (const n of s.news) {
    if (n?.k && NAT_KEYS.includes(n.k) && n.v && typeof n.v.nat === 'string' && n.v.nation_k == null) {
      Object.assign(n.v, { nation_k: `nation.${n.v.nat}`, nationThe_k: `nationThe.${n.v.nat}`, nationCap_k: `nationCap.${n.v.nat}` })
    }
  }
  for (const f of s.fixtures) {
    for (const [was, now] of RENAMED_VENUES) if (f?.venue?.name === was) f.venue.name = now
  }
  s.history = asList(s.history)
  s.mentors = asList(s.mentors)
  s.pledges = asList(s.pledges)
  s.preContracts = asList(s.preContracts)
  s.comps = asMap(s.comps)
  // COMPETITION NAMES LIVE IN THE SAVE, so a career started before v1.0.3
  // carries the old real-world names in state.comps. Rollover rebuilds every
  // competition each summer (rollover.ts empties state.comps and re-runs
  // buildLeague over LEAGUE_DEFS), so a career would heal itself in August -
  // but a MID-SEASON save shows the old marks on every screen until then, and
  // this is the only thing that reaches it. Keyed on id, so it is also the one
  // place to change if a competition is ever renamed again.
  const COMP_NAMES: Record<string, [string, string]> = {
    prem: ['English Premier Division', 'Premier'],
    top14: ['French Elite 14', 'Elite 14'],
    urc: ['United Provinces Championship', 'UPC'],
    srp: ['Pacific Championship', 'Pacific'],
    champ: ['English Championship', 'Championship'],
    prod2: ['French Elite 2', 'Elite 2'],
    jl1: ['Japan Division One', 'Japan D1'],
    mrc: ['Major Rugby Competition', 'MRC'],
    mrcc: ['MRC Cup', 'MRC Cup'],
    natl1: ['English National One', 'National 1'],
    cymru: ['Welsh Super Division', 'Welsh Super'],
    cc: ['Continental Cup', 'Continental Cup'],
    chc: ['Continental Shield', 'Continental Shield'],
    wc: ['World Championship', 'Worlds'],
    sn: ['Northern Championship', 'Northern'],
    trc: ['Southern Championship', 'Southern'],
    pnc: ['Pacific Islands Cup', 'Islands Cup'],
    nc: ['Nations Trophy', 'Nations Trophy'],
  }
  // 'cc' IS TWO DIFFERENT COMPETITIONS, one per world, and this map is keyed on
  // id alone. Left as it was, a women's save would be walked back to the men's
  // "Continental Cup" on every single load - the repair undoing the rename it
  // exists to deliver. The women's world is the only one that needs the
  // exception, because it is the only id the two games share.
  if (s.gender === 'w') COMP_NAMES.cc = ['Hemispheric Championship', 'Hemispheric']
  for (const [id, [name, short]] of Object.entries(COMP_NAMES)) {
    const c = s.comps[id]
    if (c) { c.name = name; c.short = short }
  }

  // ...and the two places a competition NAME is cached as a plain string rather
  // than looked up by id, which the loop above cannot reach:
  //   - the academy's A League title, derived from a comp short at build time
  //     and then cached (academy.ts), so ensureAcademyLeague returns the stale
  //     object rather than rebuilding it;
  //   - the season reviews, which store trophies and cup runs as NAMES
  //     (SeasonReview.trophies is string[], cups[].comp is a string), up to
  //     thirty seasons deep. The Annual is a forced page every August, so a
  //     pre-1.0.3 career's first sight of this build was a headline reading
  //     "Gallagher Premiership - Champions Cup".
  // Longest form first: "Premiership" is a substring of "Gallagher Premiership".
  const RENAMED: [string, string][] = [
    ['Gallagher Premiership', 'English Premier Division'],
    ['United Rugby Championship', 'United Provinces Championship'],
    ['Super Rugby Pacific', 'Pacific Championship'],
    ['Continental Champions Cup', 'Continental Cup'],
    ['European Challenge Cup', 'Continental Shield'],
    ['The Rugby Championship', 'Southern Championship'],
    // no article in the name (1.9.15): "win the The Southern Championship"
    ['The Southern Championship', 'Southern Championship'],
    ['The Hemispheric Championship', 'Hemispheric Championship'],
    ['Pacific Nations Cup', 'Pacific Islands Cup'],
    ['British & Irish Lions', 'British & Irish Isles XV'],
    ['British and Irish Lions', 'British & Irish Isles XV'],
    ['Northern Lions', 'British & Irish Isles XV'],
    ['National League One', 'English National One'],
    ['Japan League One', 'Japan Division One'],
    ['Rugby World Cup', 'World Championship'],
    ['Rugby Championship', 'Southern Championship'],
    ['Champions Cup', 'Continental Cup'],
    ['Challenge Cup', 'Continental Shield'],
    ['Premiership', 'English Premier Division'],
    ['Six Nations', 'Northern Championship'],
    ['World Cup', 'World Championship'],
    ['Super Rugby', 'Pacific Championship'],
    ['Top 14', 'Elite 14'],
    ['Pro D2', 'Elite 2'],
  ]
  const reword = (text: string): string => {
    let out = text
    for (const [was, now] of RENAMED) out = out.split(was).join(now)
    return out
  }
  if (s.academy?.name) s.academy.name = reword(s.academy.name)
  for (const r of [s.review, ...(s.annals ?? [])]) {
    if (!r) continue
    if (r.league?.name) r.league.name = reword(r.league.name)
    if (Array.isArray(r.trophies)) r.trophies = r.trophies.map(reword)
    if (Array.isArray(r.cups)) for (const c of r.cups) if (c?.comp) c.comp = reword(c.comp)
  }
  s.natSquads = asMap(s.natSquads)
  if (s.natOrphan != null && typeof s.natOrphan !== 'string') delete s.natOrphan
  if (s.natEarly != null && typeof s.natEarly !== 'string') delete s.natEarly
  if (s.natSentLoss != null && (typeof s.natSentLoss !== 'object' || Array.isArray(s.natSentLoss))) delete s.natSentLoss
  if (s.natCallGain != null && (typeof s.natCallGain !== 'object' || Array.isArray(s.natCallGain))) delete s.natCallGain
  s.players = asMap(s.players)
  // A MAN IS FILED UNDER HIS OWN ID (1.9.4 audit). A null left by a bad
  // write threw later in this function and cost the whole career; a key
  // that is not a number made the id counter NaN (migratePidCounter), so
  // every man minted after it shared the id NaN; a man under a second key
  // was two men. Each is dropped here, and the rosters below let go of
  // anybody dropped.
  for (const [k, p] of Object.entries(s.players)) {
    const id = (p as { id?: unknown } | null)?.id
    if (!p || typeof p !== 'object' || (Number.isSafeInteger(id) && String(id) !== k)) delete (s.players as Record<string, unknown>)[k]
  }
  s.clubs = asMap(s.clubs)
}

function migrateCalendar(s: GameState): void {
  // ---- the scalars the whole calendar hangs off ----
  //
  // week and season index into the fixture list and the record books, so a week
  // of "three", of -5, or of null does not fail politely: it reads undefined out
  // of an array and throws on the first tick after loading. Coerce them into
  // range instead. Anything unreadable starts the season at week one, which is a
  // playable career rather than a dead one.
  s.season = int(s.season, 0, 999, 0)
  s.week = int(s.week, 1, SEASON_WEEKS, 1)
  s.day = int(s.day, 0, 5, 0) as GameState['day']
  // the window countdown's stamp (window.ts): a number or nothing, and nothing
  // only means the next notice due is posted
  if (s.windowNote != null && !(typeof s.windowNote === 'number' && Number.isFinite(s.windowNote))) delete s.windowNote
  if (!Number.isFinite(s.seed)) s.seed = hashString(`${s.userClubId ?? 'rugby'}-${s.season}`)
}

function migratePruneLists(s: GameState): void {
  // ---- prune the rubbish out of the lists ----
  //
  // A story that is not an object at all - a null left by a bad write - throws
  // the moment anything reads its week. Drop those, and fill the holes in the
  // half-written ones, so a damaged inbox costs the player some stories rather
  // than the career.
  const story = (n: unknown): boolean => !!n && typeof n === 'object'
  s.news = s.news.filter(story)
  for (const n of s.news) {
    n.week = int(n.week, 1, SEASON_WEEKS, 1)
    n.season = int(n.season, 0, 999, s.season)
    n.type ??= 'gossip'
    if (typeof n.subject !== 'string' || !n.subject) n.subject = 'From the archive'
    if (typeof n.body !== 'string') n.body = ''
    n.read ??= true
    // the byline is one known source or none: anything else a bad copy left
    // there would print a stranger's name over a story (1.8.7, Ruck)
    if (n.src != null && n.src !== 'ruck') delete n.src
    // a named day is a day of the week or nothing (days.ts dayOfStory)
    if (n.day != null && !(Number.isInteger(n.day) && n.day >= 0 && n.day <= 5)) delete n.day
    // the bid a story is about is an id or nothing (Inbox OfferAnswer)
    if (n.offerId != null && !Number.isFinite(n.offerId)) delete n.offerId
  }
  s.press = s.press.filter(p => story(p) && typeof (p as { question?: unknown }).question === 'string')
  s.offers = s.offers.filter(story)
  s.fixtures = s.fixtures.filter(story)
  // (the non-null marks: migrateCollections made these three lists, and the
  // compiler cannot see that across the step boundary)
  s.mentors = s.mentors!.filter(story)
  s.pledges = s.pledges!.filter(story)
  // a promise of a start settles on its two counts (handshake.ts): without
  // them it cannot be read, so it is dropped rather than broken by default
  s.pledges = s.pledges.filter(pl => pl.kind !== 'start' ||
    (Number.isFinite(pl.baseStarts) && Number.isFinite(pl.baseGames)))
  s.preContracts = s.preContracts!.filter(story)
}

function migrateIdCounter(s: GameState): void {
  // ---- the id counter must clear everything already in the world ----
  //
  // nextId is shared by news, fixtures and offers. A save holding a NaN or a
  // negative there mints duplicate ids for ever afterwards, and two stories with
  // the same id is an inbox that opens the wrong letter. Take the highest id
  // actually in use and start above it.
  const highestId = Math.max(
    0,
    ...s.news.map(n => (typeof n.id === 'number' && Number.isFinite(n.id) ? n.id : 0)),
    ...s.fixtures.map(f => (typeof f.id === 'number' && Number.isFinite(f.id) ? f.id : 0)),
    ...s.offers.map(o => (typeof o.id === 'number' && Number.isFinite(o.id) ? o.id : 0)),
  )
  s.nextId = Math.max(
    typeof s.nextId === 'number' && Number.isFinite(s.nextId) ? Math.round(s.nextId) : 0,
    // floored: a memory story's id is a fraction above the id before it
    // (memory.ts flushMemoryNews) and must never become the counter
    Math.floor(highestId) + 1,
    1,
  )
  // and any story still lacking an id gets one now, so nothing shares
  for (const n of s.news) {
    if (typeof n.id !== 'number' || !Number.isFinite(n.id)) n.id = s.nextId++
  }
}

function migrateWorldRefs(s: GameState): void {
  // ---- the world has to point at itself ----
  //
  // Every one of these is a dangling reference, and a dangling reference in a
  // save file is not a cosmetic problem: a player with no attributes crashes the
  // first scrum, a fixture between two clubs that are not in the file cannot be
  // played or tabulated, and a squad listing a player who is gone shows an empty
  // row the manager can tap. Repair them here, where there is still a chance to,
  // rather than discovering each one separately at kick-off.
  const careerRow = (r: unknown): r is CareerRow => !!r && typeof r === 'object'
    && typeof (r as CareerRow).clubId === 'string'
    && ['season', 'apps', 'tries', 'points'].every(k => Number.isFinite((r as Record<string, unknown>)[k]))
  for (const p of Object.values(s.players)) {
    if (!p || typeof p !== 'object') continue
    p.ca = int(p.ca, 1, 100, 50)
    p.pa = int(p.pa, p.ca, 100, p.ca)
    p.age = int(p.age, 15, 45, 25)
    p.form = num(p.form, 0, 10, 6)
    p.morale = num(p.morale, 0, 10, 6)
    for (const k of ['cfSel', 'cfNat', 'cfNatAt', 'debutAt'] as const) {
      if (p[k] !== undefined && !Number.isFinite(p[k])) delete p[k]
    }
    p.cond = num(p.cond, 0, 100, 100)
    p.sharp = num(p.sharp, 0, 100, 60)
    // THE REST OF HIS BODY (1.9.4 audit): the weekly recovery reads rust, and
    // a lay-off or a knock whose weeks are not numbers never ends ("tired" in
    // rust, an injury due back "never"). Absent stays absent; what cannot be
    // read is healed the way reaching the physio's date would heal it.
    if (p.rust != null) p.rust = num(p.rust, 0, 1_000, 0)
    if (p.injury != null) {
      const inj = p.injury as unknown as Record<string, unknown>
      if (typeof inj !== 'object' || Array.isArray(inj) || !Number.isFinite(inj.until)) p.injury = null
      else {
        if (inj.weeks != null && !Number.isFinite(inj.weeks)) delete inj.weeks
        if (typeof inj.desc !== 'string') inj.desc = ''
      }
    }
    if (p.knock != null) {
      const k = p.knock as unknown as Record<string, unknown>
      if (typeof k !== 'object' || Array.isArray(k) || !Number.isFinite(k.until)) delete p.knock
      else {
        // a lost count reads as the riskiest case, as flareChance reads it
        if (!Number.isFinite(k.weeks)) k.weeks = KNOCK_MAX_WEEKS
        if (!Number.isFinite(k.early)) k.early = KNOCK_MAX_WEEKS
        if (!Number.isFinite(k.mins)) k.mins = 0
        if (typeof k.desc !== 'string') k.desc = ''
        if (typeof k.dk !== 'string') k.dk = ''
      }
    }
    p.wage = num(p.wage, 0, 1_000_000_000, 5_000)
    p.value = num(p.value, 0, 1_000_000_000_000, 100_000)
    p.bans = int(p.bans, 0, 99, 0)
    if (p.freeUntil !== undefined && !(typeof p.freeUntil === 'number' && Number.isFinite(p.freeUntil))) delete p.freeUntil
    if (p.leaveWarn != null && (typeof p.leaveWarn !== 'object' || !Number.isFinite(p.leaveWarn.s) || !Number.isFinite(p.leaveWarn.w))) delete p.leaveWarn
    if (p.reqLock !== undefined && typeof p.reqLock !== 'string') delete p.reqLock
    if (typeof p.name !== 'string' || !p.name) p.name = 'Unnamed Player'
    // A POSITION THE GAME HAS (1.9.4 audit). Selection reads his shirt's
    // tactics row and calls p.alt.some(), so an unknown position or an alt
    // that is not a list loaded cleanly and threw at the first team sheet.
    // His listed alternative is the best guess at what he plays.
    p.alt = (Array.isArray(p.alt) ? p.alt : []).filter(x => POS_ORDER.includes(x))
    if (!POS_ORDER.includes(p.pos)) p.pos = p.alt[0] ?? 'FL'
    // a record, not merely present: a string here threw on the first count (1.9.4 audit)
    if (!p.stats || typeof p.stats !== 'object') p.stats = emptyStats()
    // an attribute grid that is missing or not an object: derive a flat set from
    // his ability rather than crashing the first time the pack engages
    if (!p.a || typeof p.a !== 'object') {
      const base = Math.max(1, Math.min(20, Math.round(p.ca / 5)))
      p.a = Object.fromEntries(ATTR_KEYS.map(k => [k, base])) as typeof p.a
    } else {
      for (const k of ATTR_KEYS) p.a[k] = int(p.a[k], 1, 20, 10)
    }
    // a club that is not in the file means free agency, not a ghost employer
    // (asked of the map itself: "constructor" answers on any object)
    if (p.clubId != null && !own(s.clubs, p.clubId)) p.clubId = null
    // THE DEVELOPMENT PROJECT'S TWO FIELDS (1.8.2, devproject.ts). Both absent
    // on every older save, which is the right answer: a ceiling that has not
    // moved and a timeline that starts this summer. Damaged, they are dropped
    // or trimmed rather than trusted.
    if (p.pa0 != null) {
      if (typeof p.pa0 === 'number' && Number.isFinite(p.pa0)) p.pa0 = int(p.pa0, 1, 100, p.pa)
      else delete p.pa0
    }
    if (p.tl != null) {
      p.tl = Array.isArray(p.tl)
        ? p.tl.filter(r => Array.isArray(r) && r.length === 3 && r.every(x => typeof x === 'number' && Number.isFinite(x)))
          .map(r => [Math.round(r[0]), int(r[1], 1, 100, 50), Math.max(0, Math.round(r[2])) & 255] as [number, number, number])
          .slice(-12)
        : undefined
      if (!p.tl?.length) delete p.tl
    }
    // THE FOLDED SEASONS (1.8.3, model.ts careerOld). Absent on every older
    // save: the rows the table cut before then are gone, and the totals read
    // short for a man past twenty seasons, which nothing in the file can
    // repair. A damaged row is dropped rather than summed.
    // and a row that cannot be read is dropped rather than summed (1.9.4 audit)
    p.career = Array.isArray(p.career) ? p.career.filter(careerRow) : []
    if (p.careerOld != null) {
      p.careerOld = Array.isArray(p.careerOld) ? p.careerOld.filter(careerRow) : undefined
      if (!p.careerOld?.length) delete p.careerOld
    }
    // THE SAVE'S SIZE (13 Dec, owner-approved: a ten-season save was
    // 12,050,005 characters against perfprobe's 12,000,000). An older save's
    // table is packed past its newest CAREER_FULL seasons (foldCareer) and
    // its injury log past the newest INJ_FULL (logInjury); nothing is lost,
    // the page reads both through careerTable and injuryRecord. A packed
    // field that cannot be read is dropped rather than summed
    if (p.careerPack != null) {
      p.careerPack = Array.isArray(p.careerPack)
        ? p.careerPack.filter(r => Array.isArray(r) && r.length === 5 && typeof r[1] === 'string' && [r[0], r[2], r[3], r[4]].every(Number.isFinite))
        : undefined
      if (!p.careerPack?.length) delete p.careerPack
    }
    if (p.injOld != null && (!Array.isArray(p.injOld) || p.injOld.length % 2 || !p.injOld.every(Number.isFinite))) delete p.injOld
    if (p.injLog != null && !Array.isArray(p.injLog)) delete p.injLog
    foldCareer(p)
    if (p.injLog?.length || p.injOld?.length) logInjury(p)
  }
  // the personal plans' second programme and tally (1.8.2): a plan entry that
  // is not an object, or a second programme that is not a programme (or is the
  // first one again), is healed; the plan itself is kept
  if (s.plans != null) {
    const FOCI = ['scrum', 'lineout', 'attack', 'defence', 'fitness', 'kicking', 'balanced']
    s.plans = Array.isArray(s.plans)
      ? s.plans.filter(x => x && typeof x === 'object' && typeof x.id === 'number' && FOCI.includes(x.plan as string))
        .map(x => {
          const y = { ...x }
          if (y.plan2 != null && (!FOCI.includes(y.plan2 as string) || y.plan2 === y.plan || y.plan2 === 'balanced')) delete y.plan2
          if (y.pts != null && !(typeof y.pts === 'number' && Number.isFinite(y.pts) && y.pts >= 0)) delete y.pts
          return y
        })
      : []
  }
}

/** LIGHTNING TAKEN OUT (2.0, owner 6 Dec 2026: "Pull that lightning
 *  feature. Not needed."). A save from a 2.0 build that had it may hold a
 *  fixture that was voided by a storm and rearranged, one whose score stood
 *  after an abandonment, the inbox line that said so and the commentary of
 *  the storm. The rearranged game stays where it is (it is simply a called-off
 *  game now); the minute it stopped is forgotten, the inbox line gives the
 *  weather as the reason and the storm's lines leave the match story. */
const STORM_LINES = new Set(['comm.skyLightning', 'comm.skyResume', 'comm.skyAbandonVoid', 'comm.skyAbandonStands'])
function migrateLightning(s: GameState): void {
  for (const fx of s.fixtures ?? []) {
    const old = fx as Omit<typeof fx, 'postponedWhy'> & { postponedWhy?: string; abandonedAt?: number }
    if (old.postponedWhy === 'lightning') delete old.postponedWhy
    delete old.abandonedAt
    if (Array.isArray(fx.events)) fx.events = fx.events.filter(e => !STORM_LINES.has((e as { k?: string }).k ?? ''))
  }
  for (const n of s.news ?? []) {
    // a 1.9.x storm postponement, gone with the lightning (6 Dec): spelt in two
    // parts so the news check does not read it as a key the game still says
    if (n.k === 'news.postponed' && n.v?.why_k === ['news', 'ppStorm'].join('.')) {
      n.v = { ...n.v, why_k: 'news.ppWeather' }
      n.subject = tIn('en', 'news.postponedSubj', n.v)
      n.body = tIn('en', 'news.postponed', n.v)
    }
  }
}

function migrateClubColours(s: GameState): void {
  // ---- CLUB COLOURS ARE COLOURS (1.8.18) ----
  // They go straight into inline CSS (club banners, the match-day bars, the
  // --club1/--club2 theme), and React does not check style values. A shared
  // save whose "colour" was url(https://somewhere/...) made the game fetch it
  // - the player's address, handed to a stranger, in a game that promises it
  // sends nothing anywhere (security findings F3 and F4). Every colour the
  // game itself writes is #rrggbb from the bundled data, so anything else is
  // put back to the bundled colour for that club.
  const bundledColours = new Map<string, [string, string]>()
  for (const def of LEAGUE_DEFS(genderOf(s))) for (const rc of def.clubs) bundledColours.set(rc.id, rc.colors)
  for (const c of Object.values(s.clubs)) {
    if (!c || typeof c !== 'object') continue
    // a club the bundled data does not know (it never should) borrows the
    // first bundled pair rather than a colour written here (tokenlint)
    const fallback = bundledColours.get(c.id) ?? bundledColours.values().next().value
    if (!safeColours(c.colors) && fallback) c.colors = [...fallback] as [string, string]
  }

  for (const c of Object.values(s.clubs)) {
    if (!c || typeof c !== 'object') continue
    // THE GROUND'S STYLE (2.0, estatestyle.ts): absent is the ground as built, and
    // anything that is not one of the styles is dropped back to it
    if (c.estateStyle != null && (!isEstateStyle(c.estateStyle) || c.estateStyle === 'standard')) delete c.estateStyle
    if (!Array.isArray(c.players)) c.players = []
    // a roster lists only men who say they play here: an id naming nobody, or
    // naming somebody whose club is now elsewhere (or nowhere, because the club
    // in his record does not exist in this file), is dropped
    c.players = c.players.filter(id => !!s.players[id] && s.players[id].clubId === c.id)
    c.balance = num(c.balance, -1_000_000_000_000, 1_000_000_000_000, 0)
    c.budget = num(c.budget, 0, 1_000_000_000_000, 0)
    c.wageBudget = num(c.wageBudget, 0, 1_000_000_000_000, 100_000)
    // A WAGE BUDGET THAT IS NOT A WEEKLY FIGURE. Careers started before the fix
    // carry `transfer budget * 0.9 + 2.5m` in a field the game prints as "/wk"
    // and compares against a weekly bill - sixteen times the real number at
    // Harlequins. Recompute it for any save whose budget is wildly out of
    // proportion to the wages the club actually pays, and leave a sane one alone.
    {
      const bill = c.players.reduce((t: number, id: number) => {
        const p = s.players[id]
        return p && !p.acad ? t + (Number.isFinite(p.wage) ? p.wage : 0) : t
      }, 0)
      if (bill > 0 && c.wageBudget > bill * 4) {
        c.wageBudget = Math.max(50_000, Math.round((bill * 1.18) / 1_000) * 1_000)
      }
    }
    c.boardConfidence = num(c.boardConfidence, 0, 100, 55)
    c.capacity = Math.max(1, int(c.capacity, 1, 10_000_000, 10_000))
  }
  // a fixture needs two sides that exist and a week inside the season
  const realTeam = (id: unknown) =>
    typeof id === 'string' && (own(s.clubs, id) || NATIONS.some(n => n.code === id))
  s.fixtures = s.fixtures.filter(f => realTeam(f.homeId) && realTeam(f.awayId))
  for (const f of s.fixtures) f.week = int(f.week, 1, SEASON_WEEKS, 1)
}

function migrateStandings(s: GameState): void {
  // ---- and the standings have to match the results ----
  for (const comp of Object.values(s.comps)) {
    if (!comp || comp.type !== 'league' || !Array.isArray(comp.table)) continue
    // a hole in the table is not a team: dropped, and the rebuild below fills it
    comp.table = comp.table.filter(r => !!r && typeof r === 'object')
    const wrong = comp.table.some(r => {
      if (!r || typeof r !== 'object') return true
      if (!Number.isFinite(r.p) || r.w + r.d + r.l !== r.p) return true
      const played = s.fixtures.filter(f =>
        f.compId === comp.id && f.played && !f.stage &&
        (f.homeId === r.teamId || f.awayId === r.teamId)).length
      return r.p !== played
    })
    if (wrong) rebuildTable(comp, s.fixtures, s)
  }
}

function migrateManagerAndNation(s: GameState): void {
  // SAVE-01 (1.6.5): ??= repairs null and nothing else. A save holding a string
  // or an object in a list field passed the null check and threw on the first
  // push. Every list the migration guarantees goes through the same gate.
  s.shortlist = list(s.shortlist) as typeof s.shortlist
  // ??= is not enough here: a save holding a STRING in this field passes the
  // null check and then throws on the first property assignment, because you
  // cannot create a property on a primitive. Replace anything that is not an
  // object outright.
  if (!s.staff || typeof s.staff !== 'object' || Array.isArray(s.staff)) {
    s.staff = { assistant: 0, physio: 0, scout: 0, attack: 0, defence: 0, scrumCoach: 0, kicking: 0, academyCoach: 0 }
  }
  if (!s.mgr || typeof s.mgr !== 'object' || Array.isArray(s.mgr)) {
    s.mgr = { m: 0, w: 0, d: 0, l: 0, trophies: [], finishes: [], signings: 0, spent: 0 }
  }
  s.staff.attack ??= 0
  s.staff.defence ??= 0
  s.staff.scrumCoach ??= 0
  s.staff.kicking ??= 0
  s.staff.academyCoach ??= 0
  s.mgr ??= { m: 0, w: 0, d: 0, l: 0, trophies: [], finishes: [], signings: 0, spent: 0 }
  s.mgr.moms ??= 0
  // every career started before origins existed came up the coaching route
  s.mgrOrigin ??= 'coach'
  s.vacancies = list(s.vacancies) as typeof s.vacancies
  s.devFocus = list(s.devFocus) as typeof s.devFocus
  s.natTeam ??= null
  s.natOffer ??= null
  s.natKeepAsk ??= null
  // A QUESTION ABOUT A JOB THAT IS GONE (v1.1.13). natKeepAsk asks whether you
  // carry on at the club now that you coach a country; before closeNatTenure
  // cleared it, resigning the national job left the card standing on the
  // Manager Profile asking about England for a man who no longer coached
  // England (owner: "im no longer England coach and this is showing"). Fixed
  // at the source, and healed here for the saves written while it was broken.
  if (s.natKeepAsk && !s.natTeam) s.natKeepAsk = null
  // THE ESTATE MOVES FROM A FLAG TO A LIST OF GROUNDS (v1.1.14). estateMaxed
  // was one boolean for the whole save, so building the estate anywhere locked
  // it everywhere. The list says which grounds actually carry it.
  //
  // A save written under the old flag cannot say where it was built, so the
  // buildings themselves are asked instead: if the club being managed today is
  // maxed out, that is where it went. If it is NOT - which is precisely the
  // owner's stuck save, resigned and now at a club with poor facilities - the
  // application goes back on the shelf. Being generous here costs nothing: the
  // money was already paid, and the alternative is a product that can never be
  // used again.
  if (s.estateClubs == null) {
    const club = s.clubs?.[s.userClubId]
    const facs = club?.facilities ?? {}
    const fids = Object.keys(FACILITY_INFO) as FacilityId[]
    const maxedHere = !!club && fids.every(fid => (facs[fid] ?? 0) >= MAX_FACILITY)
    s.estateClubs = s.estateMaxed && maxedHere ? [s.userClubId] : []
  }
  s.natLineup ??= null
  // 9.10's sent-home list: absent before it existed, and a damaged one is just dropped
  if (s.natSent != null && !Array.isArray(s.natSent)) delete s.natSent
  // the camp's focus (1.9.14): a malformed one is no focus, never a crash
  if (s.natCamp != null && (typeof s.natCamp !== 'object' || !['fitness', 'setpiece', 'attack', 'defence'].includes(s.natCamp.focus) ||
    ![s.natCamp.season, s.natCamp.start, s.natCamp.end].every(n => typeof n === 'number' && Number.isFinite(n)) || typeof s.natCamp.nat !== 'string')) delete s.natCamp
  // the camp's training load (2.0.2): a damaged one is dropped, and a damaged week of it
  if (s.natLoad != null) {
    const c = s.natLoad
    if (typeof c !== 'object' || typeof c.nat !== 'string' || !c.weeks || typeof c.weeks !== 'object' || Array.isArray(c.weeks) ||
      ![c.season, c.start, c.end].every(n => typeof n === 'number' && Number.isFinite(n)) || c.end - c.start > 60) delete s.natLoad
    else for (const [k, e] of Object.entries(c.weeks as Record<string, { load?: unknown; tired?: unknown } | null>)) {
      if (!e || typeof e !== 'object' || (e.load !== 'light' && e.load !== 'hard')) delete c.weeks[k as unknown as number]
      else if (e.tired !== undefined && e.tired !== true) delete e.tired
    }
  }
  // the Test game plan (1.9.14): a dial that is not a number reads as the
  // middle, a captain who is not a player is no captain
  if (s.natPlan != null) {
    if (typeof s.natPlan !== 'object' || typeof s.natPlan.nat !== 'string') delete s.natPlan
    else {
      for (const k of ['style', 'tempo', 'kicking', 'aggression'] as const) {
        const v = s.natPlan[k]
        s.natPlan[k] = typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(100, v)) : 50
      }
      if (s.natPlan.captain != null && !s.players?.[s.natPlan.captain]) s.natPlan.captain = null
    }
  }
  // the last Test's ledger and the era (1.9.14): damaged, they are dropped
  if (s.natLastTest != null && (typeof s.natLastTest !== 'object' || !Array.isArray(s.natLastTest.debuts) || !Array.isArray(s.natLastTest.caps))) delete s.natLastTest
  if (s.natEra != null && (typeof s.natEra !== 'object' || typeof s.natEra.nat !== 'string' || !Array.isArray(s.natEra.debuts) || !Number.isFinite(s.natEra.bestRank))) delete s.natEra
  // the window campaign (1.9.14): damaged, it is dropped, never a crash
  if (s.natWin != null && (typeof s.natWin !== 'object' || typeof s.natWin.nat !== 'string' ||
    ![s.natWin.season, s.natWin.start, s.natWin.end, s.natWin.tests, s.natWin.target, s.natWin.w, s.natWin.d, s.natWin.l].every(n => typeof n === 'number' && Number.isFinite(n)))) delete s.natWin
  // the parts the campaign card reads straight off (QA, 1.9.14): a damaged
  // reveal or event threw on the Country screen
  if (s.natWin) {
    const r = s.natWin.reveal as Record<string, unknown> | null | undefined
    if (r != null && (typeof r !== 'object' || !['debuts', 'recalls', 'omitted'].every(k => Array.isArray(r[k])))) delete s.natWin.reveal
    const e = s.natWin.event
    if (e != null && (typeof e !== 'object' || !['rest', 'curfew', 'scare', 'bolter'].includes(e.kind) || !Number.isFinite(e.playerId))) delete s.natWin.event
    const v = s.natWin.review
    if (v != null && (typeof v !== 'object' || !Number.isFinite(v.conf))) delete s.natWin.review
  }
  if (s.natPrevSquad != null && !Array.isArray(s.natPrevSquad)) delete s.natPrevSquad
  // the national coaching team (1.9.19): a damaged one is dropped, and the
  // engine reads its absence as the union's usual standard
  if (s.natStaff != null) {
    const ns = s.natStaff as { nat?: unknown; posts?: unknown; changed?: unknown }
    const okPost = (c: unknown) => !!c && typeof c === 'object' && typeof (c as { name?: unknown }).name === 'string' && [1, 2, 3].includes((c as { tier?: unknown }).tier as number)
    if (typeof ns !== 'object' || typeof ns.nat !== 'string' || !ns.posts || typeof ns.posts !== 'object'
      || !Object.entries(ns.posts as Record<string, unknown>).every(([k, c]) => ['fwd', 'atk', 'def'].includes(k) && okPost(c))) delete s.natStaff
    else if (ns.changed != null && typeof ns.changed !== 'object') delete ns.changed
  }
  if (s.natFormAt != null && typeof s.natFormAt !== 'number') delete s.natFormAt
  if (s.natTerm != null && (typeof s.natTerm !== 'object' || typeof s.natTerm.nat !== 'string' || !Number.isFinite(s.natTerm.rank) || !Number.isFinite(s.natTerm.since))) delete s.natTerm
  if (s.natUnveil != null && (typeof s.natUnveil !== 'object' || typeof s.natUnveil.nat !== 'string')) delete s.natUnveil
  // the philosophy and the plan (philclash.ts, M2): an unknown style is no
  // style, and a damaged clash clock is no clock (the side starts afresh)
  if (s.mgrStyle != null && (typeof s.mgrStyle !== 'string' || !COACHING_STYLES.some(st => st.id === s.mgrStyle))) delete s.mgrStyle
  for (const c of Object.values(s.clubs ?? {}) as Club[]) {
    if (c.clash != null && (typeof c.clash !== 'object' || typeof c.clash.sig !== 'string' || !Number.isFinite(c.clash.since))) delete c.clash
    if (c.clash && c.clash.seen != null && !Array.isArray(c.clash.seen)) delete c.clash.seen
  }
  // Pro challenges (1.9.14): damaged, the challenge is dropped, never a crash
  if (s.proChallenge != null && (typeof s.proChallenge !== 'object' || !['academy', 'shoestring', 'firesale'].includes(s.proChallenge.id) ||
    typeof s.proChallenge.clubId !== 'string' || !Number.isFinite(s.proChallenge.since) || !Number.isFinite(s.proChallenge.streak))) delete s.proChallenge
  if (s.proChallenge) {
    // the two flags are true or absent: a damaged "false" string read as true
    for (const f of ['done', 'over'] as const) if (s.proChallenge[f] !== undefined && s.proChallenge[f] !== true) delete s.proChallenge[f]
  }
  if (s.careerOver != null && (typeof s.careerOver !== 'object' || typeof s.careerOver.k !== 'string')) delete s.careerOver
  // the end card's text needs its fields: without them it showed raw {title_k}
  else if (s.careerOver && (s.careerOver.v == null || typeof s.careerOver.v !== 'object' || typeof s.careerOver.v.title_k !== 'string')) {
    s.careerOver.v = { title_k: s.proChallenge ? `pro.${s.proChallenge.id}` : 'pro.academy', n: Number.isFinite(s.careerOver.v?.n) ? s.careerOver.v.n : s.season }
  }
  if (s.natFed != null && (typeof s.natFed !== 'object' || typeof s.natFed.nat !== 'string' || !Array.isArray(s.natFed.ids))) delete s.natFed
  s.objectives ??= ['youth', 'derby']
  s.finHist = list(s.finHist) as typeof s.finHist
  s.boardOwed ??= false
}

function migrateDialsAndRecords(s: GameState): void {
  // facilities moved onto the clubs (every club in the world has an estate,
  // and taking a new job means inheriting that club's buildings). Levels the
  // manager already paid for at his own club are kept, whichever is higher.
  // A tactical dial that is absent, null or not a number reads as the middle of
  // the dial. The match engine clamps these too, but healing them on the way in
  // means the sliders on the tactics screen have something to point at as well -
  // a save written before a dial existed used to leave the UI reading NaN.
  // Found by scripts/sheetfuzz.ts.
  const dial = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(100, v)) : 50)
  for (const c of Object.values(s.clubs)) {
    // a club with no tactic at all - later code reads tactic.roles and threw
    if (!c.tactic || typeof c.tactic !== 'object') {
      c.tactic = {
        style: 50, tempo: 50, kicking: 50, aggression: 50,
        lineup: Array.from({ length: 23 }, () => null), roles: [],
      }
    }
    if (c.tactic) {
      c.tactic.style = dial(c.tactic.style)
      c.tactic.tempo = dial(c.tactic.tempo)
      c.tactic.kicking = dial(c.tactic.kicking)
      c.tactic.aggression = dial(c.tactic.aggression)
      if (!Array.isArray(c.tactic.lineup)) c.tactic.lineup = Array.from({ length: 23 }, () => null)
    }
    if (!c.facilities) c.facilities = initFacilities(c, s.seed)
  }
  if (s.facilities && Object.keys(s.facilities).length) {
    const uc = s.clubs[s.userClubId]
    if (uc) {
      for (const [fid, lvl] of Object.entries(s.facilities) as [FacilityId, number][]) {
        uc.facilities = { ...(uc.facilities ?? {}), [fid]: Math.max(lvl, uc.facilities?.[fid] ?? 0) }
      }
    }
    s.facilities = {}
  }
  s.decisions = list(s.decisions) as typeof s.decisions
  s.analyst ??= null
  s.analystRecord ??= { right: 0, wrong: 0 }
  s.commission ??= null
  // the monthly letter's stamp (commission.ts scoutPostcard) is season*100+week,
  // never on the 45/48 basis, so it is not rebased: only a junk value goes, and
  // the brief falls back to its week-4, 8, 12 cadence
  if (s.commission && typeof s.commission === 'object') {
    const lw = s.commission.lastWord
    if (lw != null && !(typeof lw === 'number' && Number.isFinite(lw) && lw > 0)) delete s.commission.lastWord
  }
  s.scoutFinds ??= null
  if (s.scoutRecs != null && !Array.isArray(s.scoutRecs)) delete s.scoutRecs
  s.facilityBuild ??= null
  s.stadiumBuild ??= null
  s.facilityAskCooldown ??= 0
  // the backroom staff became people: give every level already paid for a face
  seedStaffPeople(s)
  // a falling-out between two coaches (staffrift.ts): an older save has none
  s.staffRift = migrateRift(s.staffRift)
  if (s.staffRiftNext != null && !Number.isFinite(s.staffRiftNext)) delete s.staffRiftNext
  s.celebration ??= null
  s.records ??= {}
  s.mentors = list(s.mentors) as typeof s.mentors
  // a map, not merely present (1.9.4 audit): a string threw on the first pair
  if (!s.chem || typeof s.chem !== 'object' || Array.isArray(s.chem)) s.chem = {}
  s.bonds = migrateBonds(s.bonds)
  s.room = migrateRoom(s.room)
  s.grudges = list(s.grudges) as typeof s.grudges
  s.review ??= null
  s.fanMood ??= 60
  s.fanCampaign ??= 0
  s.hof = list(s.hof) as typeof s.hof
  s.scoutFocus ??= null
  s.slAlerted = list(s.slAlerted) as typeof s.slAlerted
  s.pledges = list(s.pledges) as typeof s.pledges
  s.intakeClass ??= null
  s.preContracts = list(s.preContracts) as typeof s.preContracts
  // rival bids and backed rivals (rivalbids.ts, 1.8.5): optional, cleaned
  migrateRivalBids(s)
  s.takeover ??= null
  s.newOwnerUntil ??= null
  s.derbyBook ??= {}
  s.annals ??= s.review ? [s.review] : []
  s.crisisAt ??= {}
  seedNatRank(s)
  s.natConfidence ??= s.natTeam ? 60 : null
  s.tenureStart ??= s.season
  s.legendOf = list(s.legendOf) as typeof s.legendOf
  s.vsBook ??= {}
  // a memory that is not a record is no memory: started afresh, as a new career's is
  if (s.hist != null && (typeof s.hist !== 'object' || Array.isArray(s.hist))) delete s.hist
  migrateHistory(s) // the club's memory (history.ts): made whole, never invented
  s.gateRecord ??= null
  s.potyRoll = list(s.potyRoll) as typeof s.potyRoll
  // an older save kept every name that ever left the world: it keeps the
  // newest, as the rollover now does (nations.ts keptRetiredNames, 1.8.3). On a
  // save made since, the summer already trimmed it and this changes nothing,
  // so a reload rebuilds the registry the running game had.
  // NOT A LIST JUST OVER THE CAP (2.0.1, A-5): retirements out of the free
  // agent pool between summers take a running game a few names past it, and
  // trimming those on load made the reloaded career a different one. The next
  // summer trims them in both.
  const gone = (list(s.retiredNames) as string[]).filter(n => typeof n === 'string')
  s.retiredNames = gone.length > RETIRED_NAMES_KEPT + 1000 ? keptRetiredNames(gone) : gone
  s.takenNames = list(s.takenNames) as typeof s.takenNames
  s.courtedAt ??= 0
  s.courtedBy ??= null
  s.vowedAt ??= 0
  s.agency ??= { seniors: [], kids: [], best: {} }
  migrateMemory(s) // the manager's memory (memory.ts): an old save starts with an empty log
  migrateArc(s) // the career arc (arcbook.ts): made whole, never invented
  // a graduate from before 1.8.2 learns which academy made him: his first
  // career row is the club he first played senior rugby for (a loan in his
  // first season would name the loan club; there is nothing better to read),
  // and a graduate yet to play is still where he graduated, or on loan from it
  for (const p of Object.values(s.players)) {
    if (!p?.homegrown || p.gradClub) continue
    // graduated with no club to name (2.0.1, A-4): every graduation writes the
    // year and the club together, so a year alone is a lad who had none, and
    // wherever he has signed since is not his academy
    if (p.gradS != null) { p.homegrown = false; delete p.gradS; continue }
    const first = Array.isArray(p.career) ? careerTable(p)[0] : undefined
    const at = first?.clubId ?? p.loanFrom ?? p.clubId
    if (at) p.gradClub = at
    if (first && Number.isFinite(first.season)) p.gradS = first.season
  }
  if (s.ambitions != null && !Array.isArray(s.ambitions)) delete s.ambitions
  if (s.ambitions) s.ambitions = s.ambitions.filter(a => !!a && typeof a.id === 'string' && typeof a.clubId === 'string').slice(0, 5)
}

const PERS = ['Professional', 'Loyal', 'Ambitious', 'Mercenary', 'Temperamental', 'Leader'] as const

/** The fields a man gained since a save was written. Its own function since
 *  the 1.9.4 audit, so the men the migration itself mints (migrateWorldGrowth)
 *  are filled on the load that makes them, as the next load would fill them. */
function fillPerson(s: GameState, p: Player, reprice: boolean): void {
  p.pers ??= PERS[p.id % PERS.length]
  p.sc ??= p.clubId === s.userClubId ? 100 : 30
  p.onLoan ??= false
  p.retiring ??= false
  p.debutPending ??= null
  p.ca0 ??= p.ca
  p.rust ??= 0
  p.loanFrom ??= null
  // a man bought while another AI club had him on loan kept the loan on him,
  // and would have gone "home" at the rollover. The manager's own loan-ins
  // carry loanCa or loanOpt; a loan between AI clubs carries neither. joinedAt
  // (the purchase stamp) keeps very old loan-ins, older than loanCa, as loans.
  // AI loans are made as the summer window shuts, so a purchase of a man on one
  // is stamped that week or later: an older stamp is an honest loan (2.0.2).
  if (p.loanFrom && p.clubId === s.userClubId && p.loanShare === 0.5 && p.loanUntil == null && p.loanCa == null && p.loanOpt == null && p.joinedAt != null &&
    p.joinedAt >= absWeek(s.season, SUMMER_SHUT)) {
    p.loanFrom = null
    p.loanShare = p.loanAcad = p.loanYouth = undefined
  }
  p.acad ??= false
  p.stats.mins ??= 0
  // the Player of the Month window (SeasonStats.mSum). Starting an old save at
  // zero costs at most one award decided on a short window, which is a great
  // deal better than the old one decided on rolling season form.
  p.stats.mSum ??= 0
  p.stats.mApps ??= 0
  // academy men move onto development deals. A live save was carrying a whole
  // academy on first-team money, which is what made the user's club insolvent
  // by simply playing its fixtures (see playerWage).
  //
  // ONLY WHEN THE WAGE IS NOT AN ACADEMY WAGE. This repriced every scholar on
  // every load from his CURRENT ability, so a lad whose ca had grown since
  // his deal came back from a reload on £50 a week more than he left on:
  // the one place a save/load changed the simulation (scripts/qa/
  // determinism.ts, migrate mode, 1.6.5). A wage inside the development band
  // is a deal the game made, and loading keeps it.
  //
  // AND ONLY ONCE IN THE LIFE OF A SAVE (1.8.5 save QA, s.acadPriced). The
  // game itself now writes scholar wages outside the band between summers -
  // an AI board renewing an expiring academy contract at week 28 or 36 does
  // it at its own pay rate (ai.ts aiRenewals), and the rollover's
  // repriceAcademies puts them back - so "outside the band" no longer means
  // "a save from before development deals". Repricing on every load moved
  // 150-odd AI wage bills mid-season, and a career saved and loaded after
  // week 28 ran a different world from the same career played straight
  // through (scripts/qa/savedet.ts). The legacy repair runs on the first
  // load of an old save; after that the game's own summer sweep owns it.
  if (reprice && p.acad && !(p.wage >= ACADEMY_MIN && p.wage <= ACADEMY_MAX)) p.wage = playerWage(p.ca, p.age, true)
  if (p.trait === undefined) p.trait = deriveTrait(p)
  p.hist ??= deriveHist(p)
  p.caps ??= deriveCaps(p)
}

function migrateClubsAndPeople(s: GameState): Set<string> {
  // A CLUB BETWEEN COACHES STAYS BETWEEN COACHES (1.8.5 save QA). The fill
  // below is for a save written before AI coaches had names. A club whose
  // coach has just been sacked is MEANT to have none for the five weeks its
  // vacancy is open (jobs.ts; boss.ts: "a club between coaches is nobody's
  // rival"), and the old fill named every one of them "The Head Coach" on
  // each load - so a career saved and reloaded mid-vacancy had a rival boss,
  // a press line and a remembered coach (rivalcoach) that the same career
  // played straight through never had. scripts/qa/savedet.ts found it.
  const between = new Set(s.vacancies.map(v => v?.clubId))
  // clubs whose leaders this save already records (see ensureCaptains below)
  const settled = new Set<string>()
  for (const c of Object.values(s.clubs)) { if (c.captain !== undefined && c.vice !== undefined) settled.add(c.id); c.captain ??= null; c.vice ??= null; c.legends = list(c.legends) as typeof c.legends; c.marquee = (list(c.marquee) as number[]).filter(id => s.players[id]?.clubId === c.id); c.tactic.roles = list(c.tactic.roles) as typeof c.tactic.roles; if (c.id !== s.userClubId && !between.has(c.id)) c.coach ??= 'The Head Coach' }
  /**
   * WHO THE STAFF ARE, on a save written before the game asked.
   *
   * v1.5.0 already drew a coin for every coach and staff member in a women's
   * world - it just spent it on the NAME and threw it away (gender.ts
   * staffGender). Those saves therefore hold a squad of Sarahs and Niamhs
   * that every story calls "he", which is worse than either answer on its own.
   *
   * The original coin cannot be recovered: it came out of an rng stream that
   * has moved on. So this draws a fresh one, per person, from the save's seed
   * and the person's own name - stable for that person for ever, and drawn the
   * same way if the save is loaded twice. A men's world gets 'm' for everyone,
   * which is what staffGender says and what it always was.
   */
  const world = genderOf(s)
  const coinFor = (name: string): Gender =>
    staffGender(mulberry32((s.seed ^ hashString(name)) >>> 0), world)
  for (const c of Object.values(s.clubs)) {
    if (c.id !== s.userClubId && c.coach) c.coachGender ??= coinFor(c.coach)
  }
  for (const p of Object.values(s.staffPeople ?? {})) if (p) p.g ??= coinFor(p.name)
  s.analystGender ??= coinFor('the analyst')
  const repricedOnce = s.acadPriced === 1
  s.acadPriced = 1
  for (const p of Object.values(s.players)) fillPerson(s, p, !repricedOnce)
  // A SIGNING CROWNED ON SOMEBODY ELSE'S APPEARANCES (1.8.12). Before the
  // fix in legends.ts service(), a man signed with no career rows carried his
  // whole pre-2025 career into his new club's count, so one match there could
  // make him its legend. A legend made in this career by a man the club
  // signed, whose real count there is short of the mark, comes off the board.
  if (s.hist?.legends?.length) {
    s.hist.legends = s.hist.legends.filter(l => {
      const p = s.players[l.pid]
      return !(p && l.season >= 0 && p.clubId === l.clubId && p.joinedAt != null && service(p, l.clubId).apps < LEGEND_APPS)
    })
  }
  return settled
}

function migratePidCounter(s: GameState): void {
  // CRITICAL: restore the player-id counter. Only newGame resets it, so a
  // cold-started session that loads a save would otherwise mint new player
  // ids from 1, silently overwriting existing players at the next intake.
  // a key that is not a number counts for nothing, never as NaN (1.9.4 audit)
  const maxPid = Object.keys(s.players).reduce((m, k) => (Number.isFinite(Number(k)) ? Math.max(m, Number(k)) : m), 0)
  // and never below the counter the save carries (1.6.4): an id freed by a
  // retirement above the highest live one is not handed out again
  resetIds(Math.max(maxPid + 1, s.pidNext ?? 0))
}

function migrateWorldGrowth(s: GameState): void {
  // leagues added in later builds: inject their clubs & squads so existing
  // careers gain them (fixtures/tables arrive at the next season rebuild)
  //
  // GENDER IS LOAD-BEARING HERE. This injects every club of every league the
  // current build knows about into any save that lacks them, which is exactly
  // right for a men's career gaining Japan Division One in v1.2 - and would be
  // catastrophic without the argument, because a women's career loaded by this
  // build would silently gain all fifty-two men's clubs and their squads.
  // Nothing downstream would object: they would be clubs in state.clubs like
  // any other, in leagues the women's world does not have, and the save could
  // not be repaired afterwards.
  const rng = mulberry32(0xadd1e ^ (s.season * 977 + s.week))
  // A LEAGUE THE SAVE ALREADY HAS IS LEFT AS THE SAVE HAS IT (18 Oct 2026).
  // The 2026-27 data changed three leagues' MEMBERSHIP rather than adding
  // leagues: Pro D2 swapped two clubs for four, the Championship and National
  // One traded clubs and gained new ones. A save keeps its own clubs - the old
  // ones are in state.clubs with their leagueIds - so injecting the new ones on
  // top would grow Pro D2 to eighteen and National One to seventeen, and the
  // next summer's rebuild would throw, because those round robins no longer
  // fit the calendar. A career plays on in the world it began in; only a
  // league it has never had is brought in whole.
  const leaguesHeld = new Set(Object.values(s.clubs).map(c => c.leagueId))
  // every man minted below has an id from here up (fillPerson, at the end)
  const firstNew = peekPid()
  const injected: Club[] = []
  for (const def of LEAGUE_DEFS(genderOf(s))) {
    if (leaguesHeld.has(def.id)) continue
    for (const rc of def.clubs) {
      if (s.clubs[rc.id]) continue
      const club: Club = {
        id: rc.id, name: rc.name, short: rc.short, city: rc.city,
        country: rc.country, stadium: rc.stadium, capacity: rc.capacity, capacity0: rc.capacity,
        colors: rc.colors, rep: rc.rep, leagueId: def.id,
        budget: rc.budget, balance: Math.round(rc.budget * 0.6),
        players: [],
        tactic: { style: 50, tempo: 50, kicking: 50, aggression: 50, lineup: new Array(23).fill(null), roles: [] },
        // set from the squad's bill once it has one (below); this old
        // transfer-scale figure is only what the next load would have healed
        wageBudget: Math.round(rc.budget * 0.9 + 2_500_000),
        boardConfidence: 70,
        captain: null,
        legends: [],
        marquee: [],
        coachGender: staffGender(rng, genderOf(s)),
        coach: '',
      }
      club.coach = regenName(rng, rc.country === 'EUR' ? 'ENG' : rc.country, worldNames(s), club.coachGender)
      for (const rp of rc.players) {
        const p = buildPlayer(rp, club.id, (0xadd1e ^ hashString(rc.id)) + club.players.length * 13, s.season)
        // A HAND-WRITTEN NAME IS A REAL MAN, however he arrives. newGame stamps
        // this and this path did not, so every career that predates a league
        // being added carried 775 real players flagged as generated - and
        // seedExClubs then invented a pre-2025 club history for 100 of them,
        // which is the one thing its own guard exists to prevent (the briefing
        // that told a Northampton manager one of his men had made 39
        // appearances for a club he never played for). The self-healing pass
        // later in this file tests the same flag, so it could not reach them
        // either.
        p.real = !rp.gen
        // his name is spoken for now: register it before any generated filler
        // is drawn, or the top-up can hand an invented man a real one
        worldNames(s).add(p.name.toLowerCase())
        s.players[p.id] = p
        club.players.push(p.id)
      }
      s.clubs[club.id] = club
      injected.push(club)
      club.tactic.lineup = autoSelect(s, club.players.map(id => s.players[id]).filter(Boolean))
    }
  }

  // squads were raised to 38 seniors / 42 men (user feedback: too thin) -
  // existing careers get the same depth once, fringe quality, thinnest
  // positions first. Saves stamped at the short-lived 38 standard top up too
  if ((s.squadDepth ?? 0) < 42) {
    s.squadDepth = 42
    const FILL = ['LP', 'HK', 'TP', 'LK', 'LK', 'FL', 'FL', 'N8', 'SH', 'FH', 'CE', 'CE', 'WG', 'WG', 'FB'] as const
    for (const club of Object.values(s.clubs)) {
      let guard = 0
      while (club.players.length < 42 && guard++ < 14) {
        const byPos: Record<string, number> = {}
        for (const id of club.players) {
          const p = s.players[id]
          if (p) byPos[p.pos] = (byPos[p.pos] ?? 0) + 1
        }
        const pos = [...FILL].sort((a, b) => (byPos[a] ?? 0) - (byPos[b] ?? 0))[0]
        const p = buildPlayer(
          {
            name: regenName(rng, club.country, worldNames(s), genderOf(s)), pos, age: 21 + Math.floor(rng() * 9),
            nat: club.country, q: Math.max(42, club.rep - 16 + Math.floor(rng() * 10)),
            gk: (pos === 'FH' || pos === 'FB') && rng() < 0.3,
          },
          club.id, 0xdee9 + club.players.length * 31 + guard, s.season)
        s.players[p.id] = p
        club.players.push(p.id)
      }
    }
  }

  // F23: a save written before philosophies existed has 96 dugouts sitting on
  // flat 50s. Give each of them the idea its squad suits. The club you manage is
  // skipped, so your own dials survive the load untouched.
  //
  // AFTER the league injection and the squad top-up above, deliberately: the
  // choice reads the balance of the squad, so asking before the new clubs have
  // players would hand every one of them the coin-toss fallback.
  seedPhilosophies(s)
  // F30: a save written before the commercial department existed has no deals at
  // all. Without this it would lose every penny of sponsorship on load, because
  // weeklyCentral no longer pays it. Inherited fully sold at market rate, which
  // is exactly what the flat formula used to pay.
  // deals that are not a record are seeded again, as a save from before them is
  if (s.deals != null && (typeof s.deals !== 'object' || Array.isArray(s.deals))) delete s.deals
  seedDeals(s)
  // deals a job move carried to the next club (2.0.1, A-1/A-2), before the
  // gates below are painted from them
  repairCarriedDeals(s, LEAGUE_DEFS(genderOf(s)).flatMap(d => d.clubs).find(c => c.id === s.userClubId)?.stadium)

  // THE GATES MATCH THE DEAL (user: "the naming rights for the stadium have
  // been sold in game - why is it not updating in game?"). A live naming
  // deal signed before signOffer renamed anything left the deal card and the
  // stadium line in permanent disagreement - heal on load, idempotently, so
  // the sponsor the Finances page has always named is the one over the
  // gates. New worlds agree from day one (seedDeals derives the inherited
  // sponsor from the data's own name where it carries one).
  {
    const d = s.deals?.naming
    const club = s.clubs[s.userClubId]
    // NOT AN INHERITED DEAL ON A TRADITIONAL NAME (1.8.15). seedDeals keeps
    // "Kinshome" as Kinshome and marks the deal keepName; this heal renamed it
    // "Ravensbank Stadium at Kinshome" on the first reload, so the same career
    // read two different grounds either side of a save. A save from before the
    // flag: an inherited deal is one dated to the career's first season that
    // nobody signed (no perf terms, not a caretaker) on a ground with no " at ".
    const inherited = d?.keepName || (d && !d.auto && !d.perf && d.from === 0 && !club?.stadiumBase && !club?.stadium.includes(' at '))
    if (d && club && !inherited && d.until >= s.season && !club.stadium.startsWith(d.sponsor)) {
      applyStadiumName(s, d.sponsor)
    }
  }

  // The academy became a 27-man team with its own A League (feedback 10G), so an
  // existing career gets the same academy in the same shape.
  //
  // PER CLUB, not per save. The first cut stamped s.acadDepth and skipped the work
  // if the save already carried it - which meant the 24 clubs the natl1/jl1
  // migration injects a few lines above, and every club a future build adds, came
  // into the world with no academy at all and no way to field an A League side.
  // topUpAcademy is a no-op on a full academy, so asking all 101 costs nothing.
  //
  // ONLY A CLUB WITH NO ACADEMY AT ALL (1.8.5 save QA). A club that has one is
  // the game's to keep full, and the game refills it at the summer: between
  // the academy call in late season (promotions, releases) and the rollover,
  // a live academy is legitimately short. Topping it up on load minted
  // scholars - and drew their names and abilities - that the same career
  // played straight through never had, so a save made in that window ran a
  // different world from week 47 on (scripts/qa/savedet.ts). A legacy save
  // and an injected club have no scholars, which is exactly what this asks.
  for (const club of Object.values(s.clubs)) {
    if (!club.players.some(id => s.players[id]?.acad)) topUpAcademy(s, club, rng, 0xACAD)
  }
  ensureAcademyLeague(s)

  // THE SECOND LOAD AGREES WITH THE FIRST (1.9.4 audit). The steps that heal
  // a club's wage budget and fill a man's newer fields ran before this one,
  // so what it minted kept the old transfer-scale budget (about nineteen
  // times the bill: every 1.6.x save gained the MRC this way) and missing
  // fields until the NEXT load healed them. The career's first session after
  // an update then ran a different world from every session after it. The
  // weekly figure is newGame's (bill plus 18%), which the heal leaves alone.
  for (const club of injected) {
    const bill = club.players.reduce((t, id) => {
      const p = s.players[id]
      return p && !p.acad ? t + p.wage : t
    }, 0)
    club.wageBudget = Math.max(50_000, Math.round((bill * 1.18) / 1_000) * 1_000)
  }
  for (const p of Object.values(s.players)) if (p.id >= firstNew) fillPerson(s, p, false)
}

function migrateDreamAndGrounds(s: GameState): void {
  // A CUP DREAM NOBODY CAN REACH (1.9.1). Until now "Win the Continental Cup"
  // and the league-and-cup double were offered at every club, the American,
  // Japanese and Pacific ones included, which can never enter the cup
  // (dream.ts canReachCup). A career that declared one there, and is still at
  // that club, is given the ambition the club can chase: its league.
  if (s.dream && (s.dream.id === 'europe' || s.dream.id === 'double') && s.dream.clubId === s.userClubId) {
    const club = s.clubs[s.dream.clubId]
    if (club && !canReachCup(club.leagueId)) s.dream = { ...s.dream, id: 'league' }
  }

  // clubs injected by a later build get an estate too
  for (const c of Object.values(s.clubs)) c.facilities ??= initFacilities(c, s.seed)
  // the catchment anchor. An existing career may already have extended its
  // ground, and shrinking the anchor retroactively would tell the manager his
  // own stand should never have been built - so today's capacity is the anchor
  for (const c of Object.values(s.clubs)) c.capacity0 ??= c.capacity
  // a save written before a following could be earned opens with the one it
  // was born with: every club starts level, and the ladder is climbed from here
  for (const c of Object.values(s.clubs)) c.following ??= 1
}

function migrateFormerClubsAndFinals(s: GameState): void {
  // pre-2025 former clubs (old-boy stories): fills only players still unset.
  // First, take back the ones the seeder should never have written: exClub is
  // only ever set by seedExClubs, so on a hand-written player it is always an
  // invented history (the briefing claimed Nick David left Northampton and
  // Ollie Sleightholme left Harlequins - neither happened). Strip it; moves
  // made inside this career live in p.career and are untouched.
  for (const p of Object.values(s.players)) {
    if (p?.real && p.exClub) { p.exClub = null; delete p.exApps }
  }
  seedExClubs(s)

  // showpiece finals moved to neutral grounds: a save carrying an unplayed
  // final from an older build still has it at the higher seed's place, so
  // stamp the venue now. finalVenue is a pure function of seed and season,
  // which is what lets a mid-season save agree with a fresh one.
  for (const f of s.fixtures) {
    if (f.stage === 'F' && !f.played && !f.venue && s.clubs[f.homeId]) {
      const v = finalVenue(s, f.compId)
      if (v) f.venue = v
    }
  }
}

function migrateMatchMemory(s: GameState): void {
  // the tactical loop's findings: healed and capped (#181), and the evidence
  // filed beside them (1.8.3): absent on an older save, and left absent.
  // Since 1.8.4 both keep the last against each other side as well as the
  // newest six (evidence.ts trimRecall), and an older save's lists, already
  // six or fewer, keep every record they have.
  migrateTacLoop(s)
  migrateEvidence(s)
  // the homework, now set on every match (coachfix fileHomework): one that
  // cannot be read is dropped, which is read as no homework
  // untrusted JSON from a save: checked field by field below, so nothing about
  // its shape is assumed
  const hw = s.fixHw as unknown as Record<string, unknown> | undefined
  if (hw !== undefined && (!hw || typeof hw !== 'object' || ![hw.fxId, hw.season, hw.week].every(n => typeof n === 'number' && Number.isFinite(n))
    || !Array.isArray(hw.tags) || !hw.tags.every(x => typeof x === 'string'))) delete s.fixHw
  else if (hw) {
    if (hw.test !== undefined && typeof hw.test !== 'boolean') delete hw.test
    if (hw.was !== undefined && !(Array.isArray(hw.was) && hw.was.every(x => typeof x === 'string'))) delete hw.was
  }
}

function migrateStylesAndPlans(s: GameState): void {
  // THE STYLES (1.8.2): a save from before them has dials and no style, so
  // the manager's side is named the nearest attack and defence to its dials,
  // and the dials are left exactly where he put them
  migrateStyles(s)

  // THE PLAYBOOK (1.8.2, armsrace.ts): the lineout and scrum calls become the
  // primary and the secondary strike, and the arms race's tallies are healed
  migratePlaybook(s)

  // THE SEASON PLAN (1.8.2, seasonplan.ts). Absent on every older save, which
  // is the no-plan game and needs nothing. A damaged one is dropped rather than
  // half-read: an order that is not a list of ids, or an intent the game does
  // not know, would rest men for reasons nobody chose.
  if (s.seasonPlan != null) {
    const sp = s.seasonPlan as Partial<NonNullable<GameState['seasonPlan']>>
    const okOrder = Array.isArray(sp.order) && sp.order.every(x => typeof x === 'string')
    const okRot = sp.rot === 'strongest' || sp.rot === 'balanced' || sp.rot === 'protect'
    if (!okOrder || !okRot) delete s.seasonPlan
    else if (typeof sp.season !== 'number') s.seasonPlan = { order: sp.order!, rot: sp.rot!, season: s.season }
  }
  // THE FIRST-SEASON CHECKLIST (1.9.4, firststeps.ts). Absent on older saves,
  // which never show it. A damaged one keeps only the steps it knows.
  if (s.firstSteps != null) {
    const fs = s.firstSteps as Partial<NonNullable<GameState['firstSteps']>>
    const known = new Set(['plan', 'academy'])
    if (typeof fs !== 'object') delete s.firstSteps
    else s.firstSteps = {
      seen: Array.isArray(fs.seen) ? fs.seen.filter(x => known.has(x)) : [],
      ...(fs.skipped === true ? { skipped: true } : {}),
    }
  }
}

function migrateLeaders(s: GameState, settled: Set<string>): void {
  // LEADERS ARE NAMED FOR A CLUB THE SAVE HAS NEVER NAMED THEM FOR - a save
  // from before the armband, or a club injected above - and nowhere else
  // (1.8.5 save QA). This ran over every club on every load, and the game
  // itself leaves an armband empty between moves: a board releasing its
  // dearest man for money vacates it (aiecon.ts) and the next transfer or
  // the summer fills it. A load filled it at once, so a career saved and
  // reloaded in that window picked a different vice-captain from the same
  // career played straight through (scripts/qa/savedet.ts).
  const fresh = Object.values(s.clubs).filter(c => !settled.has(c.id))
  if (fresh.length) ensureCaptains({ ...s, clubs: Object.fromEntries(fresh.map(c => [c.id, c])) }, true)
}

/**
 * Bring a save of any age up to the current shape. The steps run in this
 * order, which is the order they were written in when this was one long
 * function: several read what an earlier one repaired (the leaders are
 * named last, for the clubs migrateClubsAndPeople found unsettled), so the
 * order is load-bearing.
 */
/** A season under way when 1.9.12 first opens it has its conversions and
 *  penalties MADE and no record of those TAKEN. Whatever was made before
 *  today is set aside (con0, pen0) so the success rate reads only the kicks
 *  counted from here, and the tackle count starts at nought. Once only: a
 *  season with conA already on it is left alone. */
function migrateKickCounts(s: GameState): void {
  for (const p of Object.values(s.players)) {
    const st = p.stats
    if (!st || st.conA != null) continue
    st.conA = 0
    st.penA = 0
    st.tkl = 0
    st.con0 = st.cons
    st.pen0 = st.pens
  }
}

/** A season under way when 1.9.13 first opens it has tackles made and none
 *  missed: the made so far are set aside (tkl0) so the success rate reads
 *  only tackles counted on both sides. Once only. */
function migrateTackleCounts(s: GameState): void {
  for (const p of Object.values(s.players)) {
    const st = p.stats
    if (!st || st.tklM != null) continue
    st.tklM = 0
    st.tkl0 = st.tkl ?? 0
  }
}

/** The loan option and a loanee's games for you (1.9.13, loans.ts): keep
 *  them only as the types the loan code reads. A loan signed before 1.9.13
 *  has neither, and keeps the option it was signed with. */
function healLoanTerms(s: GameState): void {
  // the season in the 22 (1.9.13): six counts, or nothing
  const n = (x: unknown) => typeof x === 'number' && Number.isFinite(x) && x >= 0
  if (s.in22 !== undefined && !(s.in22 && typeof s.in22 === 'object' && n(s.in22.season) && n(s.in22.v) && n(s.in22.p)
    && n(s.in22.ov) && n(s.in22.op) && n(s.in22.m))) s.in22 = undefined
  // what moved the fans (1.9.13, fans.ts): five finite numbers, or nothing
  const f = (x: unknown) => typeof x === 'number' && Number.isFinite(x)
  const w = s.fanWhy
  if (w !== undefined && !(w && typeof w === 'object' && f(w.season) && f(w.results) && f(w.squad) && f(w.club) && f(w.manager))) s.fanWhy = undefined
  for (const p of Object.values(s.players)) {
    if (!p) continue
    if (p.loanOpt !== undefined && typeof p.loanOpt !== 'boolean') p.loanOpt = undefined
    if (p.loanApps !== undefined && !(typeof p.loanApps === 'number' && Number.isFinite(p.loanApps) && p.loanApps >= 0)) p.loanApps = undefined
    // the alert counters (1.9.13, alerts.ts)
    for (const k of ['dry', 'tryMark'] as const) {
      const v = p[k]
      if (v !== undefined && !(typeof v === 'number' && Number.isFinite(v) && v >= 0)) p[k] = undefined
    }
    if (p.alerted !== undefined && (!p.alerted || typeof p.alerted !== 'object')) p.alerted = undefined
  }
}

export function migrate(s: GameState): GameState {
  // not a save (hasReservedIds): handed back untouched, before any step can
  // look an id up, for isPlayable to refuse
  if (hasReservedIds(s)) return s
  guardShapes(s)
  migrateWeekBasis(s)
  migrateCollections(s)
  // 1.9.6: a lad of the club's own academy sent down before the rule came in
  healBackToAcademy(s)
  // 1.9.10: retrains and the training load, kept to what the week can read
  healRetrains(s)
  migrateCalendar(s)
  migratePruneLists(s)
  migrateIdCounter(s)
  migrateWorldRefs(s)
  migrateClubColours(s)
  migrateLightning(s)
  migrateStandings(s)
  migrateManagerAndNation(s)
  migrateDialsAndRecords(s)
  const settled = migrateClubsAndPeople(s)
  migratePidCounter(s)
  migrateWorldGrowth(s)
  migrateDreamAndGrounds(s)
  migrateFormerClubsAndFinals(s)
  migrateMatchMemory(s)
  migrateStylesAndPlans(s)
  migrateLeaders(s, settled)
  // 1.9.7: the wage budget a long career never moved, after the clubs and
  // their wages above are settled
  healWageRoom(s)
  // 1.9.12: kicks taken and tackles, counted from here on
  migrateKickCounts(s)
  migrateTackleCounts(s)
  healLoanTerms(s)
  return s
}

/**
 * Is this actually a rugby career, or just a file?
 *
 * migrate() heals a great deal - a missing list, a dial that is not a number, a
 * team sheet that is not an array - because all of those describe a real career
 * written by an older build. What it cannot invent is the world itself. A save
 * with no clubs, no players or no competitions in it has nothing to play, and
 * pretending otherwise produced headlines reading "undefined round-up" and a
 * career that fell over a few weeks later.
 *
 * Refusing it is the honest answer: the slot reads as empty, the title screen
 * offers a new career, and nothing half-loads. Found by scripts/savefuzz.ts.
 */
export function isPlayable(s: GameState | null | undefined): boolean {
  if (!s || typeof s !== 'object') return false
  const has = (v: unknown) => !!v && typeof v === 'object' && Object.keys(v as object).length > 0
  if (!has(s.clubs) || !has(s.players) || !has(s.comps)) return false
  if (typeof s.userClubId !== 'string' || !own(s.clubs, s.userClubId)) return false
  if (hasReservedIds(s)) return false
  return true
}

/** Any string value of exactly "__proto__", walked without recursion so a
 *  deeply nested file cannot take the stack down. */
function holdsProtoKey(root: unknown): boolean {
  const stack: unknown[] = [root]
  while (stack.length) {
    const v = stack.pop()
    if (v === '__proto__') return true
    if (v && typeof v === 'object') for (const x of Object.values(v)) stack.push(x)
  }
  return false
}

/**
 * THE IMPORT GATE, from a file's text to a career or a refusal (Saves.tsx).
 * Null is "not a save"; a file that is not JSON at all throws, and the
 * screen calls that unreadable. A shared save is a stranger's file, so it is
 * held to the same bar as loading (isPlayable), after the same migrate().
 */
export function readImport(txt: string): GameState | null {
  const raw = JSON.parse(txt) as GameState
  if (!raw || !raw.clubs || !raw.players || !raw.userClubId || raw.week == null) return null
  // "__proto__" as a value is an id the engine would look up and then write
  // through (hasReservedIds), wherever in the file it sits. The game never
  // writes it, so a file that holds it is refused whole. Import only: the
  // walk is a copy's worth of work, and a load reads what an import passed.
  if (holdsProtoKey(raw)) return null
  const g = migrate(raw)
  return isPlayable(g) ? g : null
}

/** What a slot gave back (2.0.2, HSMS-04): the career, or why there is none.
 *  'spare' is an earlier copy opened in place of a damaged save. */
export type Opened =
  | { from: 'main'; game: GameState }
  | { from: 'spare'; game: GameState; spareAt: number }
  | { from: 'damaged' | 'empty'; game: null }

export async function loadGame(slot: string): Promise<GameState | null> {
  return (await openSave(slot)).game
}

export async function openSave(slot: string): Promise<Opened> {
  const db = await openDb()
  const rec = await readKey(db, slot)
  if (!rec) return { from: 'empty', game: null }
  const healed = heal(rec)
  if (healed) return { from: 'main', game: healed }
  // a file too damaged even to heal no longer just reads as an empty slot
  // (1.9.3): it is set aside, and the session's spare copy is tried instead
  await setAside(db, slot, rec)
  const bak = await readKey(db, bakKey(slot)).catch(() => null)
  const spare = bak ? heal(bak) : null
  if (!spare) return { from: 'damaged', game: null }
  return { from: 'spare', game: spare, spareAt: (bak as { savedAt?: number }).savedAt ?? 0 }
}

/** Where a slot's label lives beside it (1.9.1, listSaves). */
const metaKey = (slot: string) => `${slot}::meta`

/**
 * THE LABELS, NOT THE CAREERS (1.9.1). This used to getAll() the store, which
 * holds every career (5 to 11 MB each) and every live match's pre-match copy
 * (about 7 MB), and structured-clone the lot to read a few dozen bytes of
 * meta from each. It ran on the title screen, the Saves screen, the new
 * career wizard and every import. Now each save writes its label under its
 * own key too, and this reads the keys and then only the labels. A slot
 * written before 1.9.1 has no label key yet: it is read whole once, and its
 * label is written so the next listing is cheap.
 */
export async function listSaves(): Promise<SaveMeta[]> {
  // A LIST THAT CANNOT BE READ IS NOT AN EMPTY ONE (2.0.2, HSMS-02): this
  // rejects, and the connection that failed is dropped so a retry opens a
  // fresh one (WebKit's "connection to Indexed Database server lost").
  try {
    return await readList()
  } catch (e) {
    dbOpen = null
    throw e
  }
}

async function readList(): Promise<SaveMeta[]> {
  const db = await openDb()
  const keys = await new Promise<string[]>((resolve, reject) => {
    const req = db.transaction(STORE, 'readonly').objectStore(STORE).getAllKeys()
    req.onsuccess = () => resolve((req.result ?? []).filter((k): k is string => typeof k === 'string'))
    req.onerror = () => reject(req.error)
  })
  const have = new Set(keys)
  // The store also holds the live-match records (slot::live, slot::live.pre)
  // and the labels themselves, which are not saves.
  const slots = keys.filter(k => !k.includes('::'))
  const legacy: SaveMeta[] = []
  const metas = await new Promise<SaveMeta[]>((resolve, reject) => {
    const store = db.transaction(STORE, 'readonly').objectStore(STORE)
    const out: SaveMeta[] = []
    let left = slots.length
    if (!left) { resolve(out); return }
    for (const slot of slots) {
      const labelled = have.has(metaKey(slot))
      const req = store.get(labelled ? metaKey(slot) : slot)
      req.onsuccess = () => {
        const r = req.result as SaveMeta | { meta?: SaveMeta } | undefined
        const meta = labelled ? r as SaveMeta | undefined : (r as { meta?: SaveMeta } | undefined)?.meta
        if (meta && typeof meta.slot === 'string') {
          out.push(meta)
          if (!labelled) legacy.push(meta)
        }
        if (--left === 0) resolve(out)
      }
      req.onerror = () => reject(req.error)
    }
  })
  if (legacy.length) {
    // only where there is still no label: a save that landed between the read
    // above and this write has put its own, newer one (1.9.1 bug hunt)
    const tx = db.transaction(STORE, 'readwrite')
    const st = tx.objectStore(STORE)
    for (const m of legacy) {
      const has = st.get(metaKey(m.slot))
      has.onsuccess = () => { if (has.result === undefined) st.put(m, metaKey(m.slot)) }
    }
  }
  return metas.sort((a, b) => b.savedAt - a.savedAt)
}

export async function deleteSave(slot: string): Promise<void> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).delete(slot)
    tx.objectStore(STORE).delete(metaKey(slot))
    tx.objectStore(STORE).delete(bakKey(slot))
    tx.objectStore(STORE).delete(corruptKey(slot))
    // the 7MB half of any match left in progress goes too (2.0.2, HSMS-05).
    // The short record stays: a copy exported mid-match is still held to it.
    tx.objectStore(STORE).delete(preKey(slot))
    backedUp.delete(slot)
    tx.oncomplete = () => { resolve() }
    tx.onerror = () => { reject(tx.error) }
    // A FULL DISK ABORTS, IT DOES NOT ERROR (1.9.0). Chromium finds a quota
    // overrun at commit, which fires only 'abort'; without this the promise
    // never settled, the save queue's write stayed in flight for ever, and
    // autosave stopped for the session with no banner. Settling twice is a
    // no-op, so an error followed by its abort is still one answer.
    tx.onabort = () => { reject(tx.error ?? new DOMException('The save was not written', 'AbortError')) }
  })
}

/** For scripts/listsavesprobe.ts: write a row as a save before 1.9.1 did, list
 *  the raw keys, and read which keys have been fetched. Node only: the page
 *  never calls these. */
export async function _rawPutForProbe(key: string, value: unknown): Promise<void> {
  const db = await openDb()
  await new Promise<void>(resolve => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).put(value, key)
    tx.oncomplete = () => resolve()
  })
}
export async function _rawKeysForProbe(): Promise<string[]> {
  const db = await openDb()
  return new Promise(resolve => {
    const req = db.transaction(STORE, 'readonly').objectStore(STORE).getAllKeys()
    req.onsuccess = () => resolve((req.result ?? []).map(String))
  })
}
export const _readsForProbe = (): string[] => [...memReads]
