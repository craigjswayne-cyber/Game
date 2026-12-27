/**
 * ---- THE FEEDBACK REPORT: WHAT GETS USED, KEPT ON THE PHONE ----
 *
 * The owner's question: which parts of the game do players use, and which do
 * they never find? The answer has to come without a network call, because the
 * game makes none (scripts/netprobe.ts). So this is the bug report's model
 * (game/bugreport.ts) applied to feature use:
 *
 *   - the game keeps a handful of COUNTERS on the device: screens opened, by
 *     screen name only, and a short fixed list of actions;
 *   - after the third match, and again as a career grows, a card offers the
 *     player a report built from them, shows him the whole of it, and it leaves the device only if
 *     he sends it himself (his mail app, or the clipboard for Discord).
 *
 * NOTHING IDENTIFYING IS COUNTED. Screen names, never their params (a param
 * can be a player id). No player, manager or club names, no save, no seed in
 * the report, no device id. The counts are device state in localStorage
 * (USAGE_KEY), beside the Pro funnel's rm-pro: never in the save, so no save
 * format changes, a new career carries on counting, and a reinstall clears it.
 *
 * NOTHING HERE TOUCHES THE SIMULATION. No rng, no GameState writes: the
 * fingerprint cannot move. And every counter is wrapped so that a storage
 * failure costs a count, never a crash.
 *
 * THE FIRST-SEASON RULE (1.9.0): the card is due once a season has been
 * finished on this device - its end-of-season review stamped (rollover.ts) -
 * and is seen the first time Home or the day room is safe after that review is
 * put away. It used to come after the first month (four in-game weeks), and
 * the reports that came back said "weeks 4, matches 1": a month in, a manager
 * has barely opened the game, so the report was mostly NEVER OPENED. Owner,
 * 1.9.0: "push the feedback report til the first season is completed so we
 * have enough data." It is offered automatically once, ever, on this device.
 *
 * AFTER THE THIRD MATCH TOO (2.0.1, I-1): most players never reach the end of
 * a season, so their reports never came. A device that has not yet been shown
 * the card is offered it once after three matches, and still asked at the
 * season milestones. The same card, the same rule: nothing leaves the phone
 * unless the player sends it from his own mail app.
 */
import type { GameState } from './model'
import { leagueTier } from './model'

/** The actions worth counting. Each maps to a real thing the manager does,
 *  recorded where the store or the screen already does it. */
export const ACTIONS = [
  'tactics', 'playbook', 'training', 'bid', 'loan', 'renew', 'press',
  'talk', 'watched', 'instant', 'sub', 'liveTactics', 'advert', 'skin', 'lang', 'night',
  // 1.9.13: the office, retraining, the physio's load, the character filters
  'chat', 'retrain', 'physio', 'charFilter',
  // 1.9.14, the STORE section (owner, after six days without a sale): every
  // Buy tap in the game, and how it ended. Counted at monetise.ts's two
  // purchase doors, so the Store, the Pro offer and Full Fitness all count.
  'buyTap', 'bought', 'buyCancel', 'buyFail',
] as const
/** reported on the STORE line, not the ACTIONS one */
const STORE_ACTS: readonly Action[] = ['buyTap', 'bought', 'buyCancel', 'buyFail']
export type Action = typeof ACTIONS[number]

/**
 * WHICH PRODUCT, AND WHY IT FAILED (1.9.18).
 *
 * A real player's report read "taps 5, bought 0, cancelled 2, failed 3": three
 * lost sales and no way to tell which product or what the store said. So a
 * Buy tap is now also counted by product, and a failure by product and reason.
 *
 * Still nothing identifying. The product is one of the game's own ids with
 * "phase." taken off; the reason is built from fixed words only (the outcome,
 * the shell's cause, a code from monetise.setBillingCode). The store's own
 * sentence is never kept: it is free text, and free text is not a count.
 */
const BUY_ID = /^[a-z]{1,12}(\.[a-z]{1,8})?$/
const BUY_WHY = /^[A-Za-z]{1,20}(\/[A-Za-z]{1,20}){0,3}$/
const MAX_BUYS = 40
/** The report has to fit a mail body: bugreport.MAILTO_LIMIT, held equal by
 *  the probe (bugreport imports this file, so it cannot be imported here). */
export const REPORT_ROOM = 1800
const buyId = (sku: string): string | null => {
  const id = typeof sku === 'string' ? sku.replace(/^phase\./, '') : ''
  return BUY_ID.test(id) ? id : null
}

/** How each reads in the report (developer-facing, English like the bug report). */
const ACTION_NAMES: Record<Action, string> = {
  tactics: 'Tactics changed',
  playbook: 'Set-piece call chosen',
  training: 'Training focus changed',
  bid: 'Transfer bid made',
  loan: 'Loan made',
  renew: 'Contract renewal offered',
  press: 'Press question answered',
  talk: 'Team talk given',
  watched: 'Match watched',
  instant: 'Instant result',
  sub: 'Substitution in a match',
  liveTactics: 'Tactics changed in a match',
  advert: 'Rewarded advert watched',
  skin: 'Skin changed',
  lang: 'Language changed',
  night: 'Night mode switched',
  chat: 'Office chat',
  retrain: 'Retrain',
  physio: 'Physio load',
  charFilter: 'Character filter',
  buyTap: 'Buy tapped',
  bought: 'Bought',
  buyCancel: 'Purchase cancelled',
  buyFail: 'Purchase failed',
}

/** Readable names for the screens. A screen not listed here is reported by its
 *  id, which is a word from the code and never a param. */
const SCREEN_NAMES: Record<string, string> = {
  inbox: 'Inbox', squad: 'Team', report: 'Team report', tactics: 'Tactics', academy: 'Academy',
  training: 'Training and staff', medical: 'Medical', fixtures: 'Fixtures and results',
  finances: 'Finances', transfers: 'Transfers', infra: 'Infrastructure', club: 'Club info',
  supporter: 'Store', profile: 'Profile', press: 'Press room', legacy: 'Legacy',
  handbook: 'Handbook', settings: 'Settings', bug: 'Report a bug', about: 'About',
  saves: 'Save and load', tables: 'Competitions', jobs: 'Jobs', nations: 'Nations',
  dreamteam: 'Dream team', agency: 'Agency', history: 'History', offers: 'Offers',
  home: 'Home', scouting: 'Scouting', player: 'Player page', matchday: 'Match day', results: 'Week results', day: 'Day room',
  country: 'Test side', wire: 'Wire bulletin', draw: 'Draw', annual: 'Annual',
  seasonreview: 'Season review', newgame: 'New career', menu: 'Title screen',
}

/** The main places a manager can go. Any with no visits is listed under
 *  NEVER OPENED, the owner's main question. The Store is added only where
 *  there is one. */
export const MAIN_SCREENS = [
  'squad', 'report', 'tactics', 'academy', 'training', 'medical', 'fixtures', 'finances',
  'transfers', 'infra', 'club', 'inbox', 'offers', 'profile', 'press', 'legacy', 'handbook',
  'settings', 'bug', 'about', 'saves', 'tables', 'jobs', 'nations', 'dreamteam', 'agency', 'history',
] as const


export interface Usage {
  v: 1
  screens: Record<string, number>
  acts: Partial<Record<Action, number>>
  /** competitive matches completed on this device */
  matches: number
  /** in-game weeks played on this device */
  weeks: number
  /** the last week counted, so a week is never counted twice */
  lastWeek: string
  /** seasons in which a competitive match was completed on this device */
  seasons: number
  /** the last season counted, so the same one is not counted twice */
  lastSeason: string
  /** seasons finished on this device: an end-of-season review was reached */
  finished: number
  /** the last season finished, so the same one is not counted twice */
  lastFinished: string
  /** the last few matches counted, so one match is never counted twice */
  seen: string[]
  /** the card has been put on screen (automatically or from the menu) */
  offered: boolean
  /** the match count when it was, so a Pro card never shares that flow; -1 never */
  offeredAt: number
  /** PLAY TIME (2.0.3): seconds the game was on screen and in use, by screen,
   *  and sessions, measured by a clock of its own (ui/playclock.ts). */
  secs: number
  time: Record<string, number>
  sessions: number
  /** when play was last counted (ms), and on which screen */
  lastAt: number
  cur: string
  /** the season milestones the card has been offered at (FEEDBACK_AT) */
  offeredFor: number[]
  /** Buy taps by product (1.9.18): the game's own id, "phase." taken off */
  buys: Record<string, number>
  /** failed purchases by "product reason" (1.9.18), fixed words only */
  fails: Record<string, number>
  /** Buy taps the player backed out of, by product (1.9.19) */
  cancels?: Record<string, number>
  /** which clock measured the time: older figures are not comparable */
  clock: number
  /** how the player plays (2.0.3): match views, skips, crashes, where a sale
   *  was made. Fixed keys, counts only. */
  facts: Record<string, number>
  /** sessions by the screen they ended on */
  ends: Record<string, number>
  /** days played on, the first of them and the latest (YYYY-MM-DD) */
  days: number
  firstDay: string
  lastDay: string
}

export const USAGE_KEY = 'rm-use'

export const freshUsage = (): Usage => ({
  v: 1, screens: {}, acts: {}, matches: 0, weeks: 0, lastWeek: '', seasons: 0, lastSeason: '', finished: 0, lastFinished: '', seen: [], offered: false, offeredAt: -1,
  secs: 0, time: {}, sessions: 0, lastAt: 0, cur: '', offeredFor: [],
  buys: {}, fails: {},
  clock: CLOCK, facts: {}, ends: {}, days: 0, firstDay: '', lastDay: '',
})

/** With no touch for this long (and no match running) the clock stops. */
export const IDLE_CAP = 2 * 60 * 1000
/** Bumped when play time is measured differently: the old totals are dropped. */
export const CLOCK = 2
/** A gap longer than this between stretches of play starts a new session. */
export const SESSION_GAP = 30 * 60 * 1000
/** OFFERED AGAIN AS A CAREER GROWS (owner, 1.9.13: "add it for the end of
 *  season 3, 5 and 10 and 20"): the first season, then these. Each once. */
export const FEEDBACK_AT = [1, 3, 5, 10, 20] as const

const int = (n: unknown, d: number) => (typeof n === 'number' && Number.isFinite(n) ? Math.max(0, Math.floor(n)) : d)
const SCREEN_ID = /^[a-z]{1,20}$/
const MAX_SCREENS = 80
const DAY = /^\d{4}-\d{2}-\d{2}$/
const FACT = /^[a-z]{1,10}(\.[a-z]{1,20})?$/
/** The phone's own date: a day is the player's day, not Greenwich's. */
export const localDay = (ms: number): string => {
  const d = new Date(ms)
  const two = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`
}

/** A stored tally, keeping only the keys that pass and whole positive counts. */
function tally(raw: unknown, sound: (k: string) => boolean): Record<string, number> {
  const out: Record<string, number> = {}
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out
  for (const [k, v] of Object.entries(raw as Record<string, unknown>).slice(0, MAX_BUYS)) {
    if (sound(k) && typeof v === 'number' && Number.isFinite(v) && v > 0) out[k] = Math.floor(v)
  }
  return out
}

/** Read back whatever was stored, keeping what is sound and dropping the rest,
 *  so a mangled value heals rather than throws. */
export function parseUsage(raw: string | null): Usage {
  if (!raw) return freshUsage()
  try {
    const o = JSON.parse(raw) as Partial<Usage>
    if (!o || typeof o !== 'object' || Array.isArray(o)) return freshUsage()
    const screens: Record<string, number> = {}
    if (o.screens && typeof o.screens === 'object' && !Array.isArray(o.screens)) {
      for (const [k, v] of Object.entries(o.screens).slice(0, MAX_SCREENS)) {
        if (SCREEN_ID.test(k) && typeof v === 'number' && Number.isFinite(v) && v > 0) screens[k] = Math.floor(v)
      }
    }
    const acts: Partial<Record<Action, number>> = {}
    if (o.acts && typeof o.acts === 'object' && !Array.isArray(o.acts)) {
      for (const a of ACTIONS) {
        const v = (o.acts as Record<string, unknown>)[a]
        if (typeof v === 'number' && Number.isFinite(v) && v > 0) acts[a] = Math.floor(v)
      }
    }
    const timed = o.clock === CLOCK
    const day = (d: unknown) => (timed && typeof d === 'string' && DAY.test(d) ? d : '')
    return {
      v: 1,
      clock: CLOCK,
      facts: tally(o.facts, k => FACT.test(k)),
      ends: timed ? tally(o.ends, k => SCREEN_ID.test(k)) : {},
      days: timed ? int(o.days, 0) : 0,
      firstDay: day(o.firstDay),
      lastDay: day(o.lastDay),
      screens,
      acts,
      matches: int(o.matches, 0),
      weeks: int(o.weeks, 0),
      lastWeek: typeof o.lastWeek === 'string' ? o.lastWeek.slice(0, 40) : '',
      seasons: int(o.seasons, 0),
      lastSeason: typeof o.lastSeason === 'string' ? o.lastSeason.slice(0, 40) : '',
      finished: int(o.finished, 0),
      lastFinished: typeof o.lastFinished === 'string' ? o.lastFinished.slice(0, 40) : '',
      seen: Array.isArray(o.seen) ? o.seen.filter((k): k is string => typeof k === 'string').slice(-8) : [],
      offered: o.offered === true,
      offeredAt: typeof o.offeredAt === 'number' && Number.isFinite(o.offeredAt) ? Math.max(-1, Math.floor(o.offeredAt)) : -1,
      secs: timed ? int(o.secs, 0) : 0,
      time: !timed ? {} : (() => {
        const t: Record<string, number> = {}
        if (o.time && typeof o.time === 'object' && !Array.isArray(o.time)) {
          for (const [k, v] of Object.entries(o.time).slice(0, MAX_SCREENS)) {
            if (SCREEN_ID.test(k) && typeof v === 'number' && Number.isFinite(v) && v > 0) t[k] = Math.floor(v)
          }
        }
        return t
      })(),
      sessions: timed ? int(o.sessions, 0) : 0,
      lastAt: timed ? int(o.lastAt, 0) : 0,
      cur: typeof o.cur === 'string' && SCREEN_ID.test(o.cur) ? o.cur : '',
      // a ledger from before 1.9.13 that was offered had its first-season card
      offeredFor: Array.isArray(o.offeredFor)
        ? [...new Set(o.offeredFor.filter((n): n is number => typeof n === 'number' && (FEEDBACK_AT as readonly number[]).includes(n)))]
        : o.offered === true ? [1] : [],
      // a ledger from before 1.9.18 has neither: its failures stay uncounted
      buys: tally(o.buys, k => BUY_ID.test(k)),
      cancels: tally(o.cancels, k => BUY_ID.test(k)),
      fails: tally(o.fails, k => { const [id, why, more] = k.split(' '); return more == null && BUY_ID.test(id ?? '') && BUY_WHY.test(why ?? '') }),
    }
  } catch { return freshUsage() }
}

// ---- pure steps (the probe tests these without a browser) ----

/** A stretch of real play, `from` to `to` (ms) on one screen. The clock
 *  (ui/playclock.ts) only hands over time the game was on screen and in use.
 *  A gap over SESSION_GAP since the last stretch starts a new session, and the
 *  screen the last one stopped on is where that session ended. */
export function withPlay(u: Usage, from: number, to: number, screen: string): Usage {
  const secs = Math.round((to - from) / 1000)
  if (secs <= 0 || !SCREEN_ID.test(screen)) return u
  const fresh = u.lastAt <= 0 || from - u.lastAt >= SESSION_GAP
  const ends = fresh && u.lastAt > 0 && u.cur ? { ...u.ends, [u.cur]: (u.ends[u.cur] ?? 0) + 1 } : u.ends
  const day = localDay(to)
  return {
    ...u,
    secs: u.secs + secs,
    time: { ...u.time, [screen]: (u.time[screen] ?? 0) + secs },
    sessions: u.sessions + (fresh ? 1 : 0),
    ends,
    days: u.days + (day !== u.lastDay ? 1 : 0),
    firstDay: u.firstDay || day,
    lastDay: day,
    lastAt: to,
    cur: screen,
  }
}

function withScreen(u: Usage, screen: string): Usage {
  if (!SCREEN_ID.test(screen)) return u
  if (!(screen in u.screens) && Object.keys(u.screens).length >= MAX_SCREENS) return u
  return { ...u, screens: { ...u.screens, [screen]: (u.screens[screen] ?? 0) + 1 } }
}

function withAction(u: Usage, a: Action): Usage {
  if (!(ACTIONS as readonly string[]).includes(a)) return u
  return { ...u, acts: { ...u.acts, [a]: (u.acts[a] ?? 0) + 1 } }
}

const bump = (m: Record<string, number>, k: string): Record<string, number> =>
  !(k in m) && Object.keys(m).length >= MAX_BUYS ? m : { ...m, [k]: (m[k] ?? 0) + 1 }

/** A Buy tap, by product. An id that is not one of ours still counts as a tap. */
export function withBuyTap(u: Usage, sku: string): Usage {
  const id = buyId(sku)
  const n = withAction(u, 'buyTap')
  return id ? { ...n, buys: bump(n.buys, id) } : n
}

/** A failed purchase, by product and reason. A reason that is not built from
 *  the fixed words is dropped to 'unknown' rather than kept as written. */
export function withBuyFail(u: Usage, sku: string, why: string): Usage {
  const id = buyId(sku)
  const n = withAction(u, 'buyFail')
  return id ? { ...n, fails: bump(n.fails, `${id} ${BUY_WHY.test(why) ? why : 'unknown'}`) } : n
}

/** One competitive match completed. `key` names the match, `season` the
 *  career's season; neither goes into the report. */
function withMatch(u: Usage, key: string, season: string): Usage {
  if (u.seen.includes(key)) return u
  const newSeason = season !== u.lastSeason
  return {
    ...u,
    matches: u.matches + 1,
    seasons: u.seasons + (newSeason ? 1 : 0),
    lastSeason: season,
    seen: [...u.seen, key].slice(-8),
  }
}

/** One in-game week played. `key` names the new week; it is not reported. */
function withWeek(u: Usage, key: string): Usage {
  if (key === u.lastWeek) return u
  return { ...u, weeks: u.weeks + 1, lastWeek: key }
}

/** One season finished. `key` names it; it is not reported. */
function withFinished(u: Usage, key: string): Usage {
  if (key === u.lastFinished) return u
  return { ...u, finished: u.finished + 1, lastFinished: key }
}

/** The milestone the card is due at now, or null: the latest one reached and
 *  not yet offered (a career that jumps from one season to four is asked once,
 *  at three, not twice). */
export function dueMilestone(u: Usage): number | null {
  const reached = FEEDBACK_AT.filter(m => u.finished >= m)
  const top = reached[reached.length - 1]
  return top != null && !u.offeredFor.includes(top) ? top : null
}

/** Matches played before the first offer (I-1). */
export const EARLY_MATCHES = 3
/** The early offer: never shown the card, no season finished yet. */
const earlyDue = (u: Usage): boolean => !u.offered && u.finished === 0 && u.matches >= EARLY_MATCHES

/** Is the automatic card due? Once after the third match, then after seasons
 *  1, 3, 5, 10 and 20, each once. */
export const feedbackDue = (u: Usage): boolean => earlyDue(u) || dueMilestone(u) != null

export const withOffered = (u: Usage): Usage => {
  const m = dueMilestone(u)
  const reached = FEEDBACK_AT.filter(x => u.finished >= x)
  return {
    // the mark moves for every automatic offer, so no Pro card shares its flow;
    // opening it again by hand with nothing due leaves it where it was
    ...u, offered: true, offeredAt: u.offered && !feedbackDue(u) ? u.offeredAt : u.matches,
    // seen now: every milestone reached so far is answered, so the menu's own
    // way in does not leave an automatic card queued behind it
    offeredFor: [...new Set([...u.offeredFor, ...(m != null ? [m] : []), ...reached])],
  }
}

// ---- the device ledger ----

export function readUsage(): Usage {
  try { return parseUsage(globalThis.localStorage?.getItem(USAGE_KEY) ?? null) } catch { return freshUsage() }
}

/** TRUE ONLY IF IT STUCK, as the Pro funnel's writeFunnel: the card asks this
 *  before it opens and stays shut on a false. */
export function writeUsage(u: Usage): boolean {
  try {
    const s = JSON.stringify(u)
    globalThis.localStorage?.setItem(USAGE_KEY, s)
    return globalThis.localStorage?.getItem(USAGE_KEY) === s
  } catch { return false }
}

function update(fn: (u: Usage) => Usage): void {
  try {
    const u = readUsage()
    const n = fn(u)
    if (n !== u) writeUsage(n)
  } catch { /* a lost count, never a crash */ }
}

/** Actions already counted on this screen visit, for the ones that count once
 *  per visit (a slider dragged is one tactics change, not forty). */
let thisVisit = new Set<Action>()

/** A screen was opened. Called from bugreport.noteScreen on every navigation. */
export function countScreen(screen: string): void {
  thisVisit = new Set()
  update(u => withScreen(u, screen))
}

/** An action was taken. `perVisit` counts it at most once per screen visit. */
export function noteUse(a: Action, perVisit = false): void {
  if (perVisit) {
    if (thisVisit.has(a)) return
    thisVisit.add(a)
  }
  update(u => withAction(u, a))
}

/** Count one of the fixed facts (view.full, skipped, crash and so on). */
export function noteFact(key: string): void {
  if (!FACT.test(key)) return
  update(u => ({ ...u, facts: bump(u.facts, key) }))
}

/** The clock's stretch of play, onto the device ledger. */
export function countPlay(from: number, to: number, screen: string): void {
  update(u => withPlay(u, from, to, screen))
}

/** WHERE A SALE WAS MADE (2.0.3). The offer card and Full Fitness sell
 *  without a Store visit and say so here; otherwise it is the screen showing. */
let buyDoor: string | null = null
let buyFrom = 'other'
let screenNow = (): string => 'other'
export function setScreenSource(fn: () => string): void { screenNow = fn }
export function setBuyDoor(door: 'offer' | 'fitness'): void { buyDoor = door }

/** A Buy was tapped for this product (monetise.ts's two purchase doors). */
export function noteBuyTap(sku: string): void {
  buyFrom = buyDoor ?? screenNow()
  buyDoor = null
  update(u => withBuyTap(u, sku))
}

/** That tap ended in a sale. */
export function noteBought(): void {
  noteUse('bought')
  noteFact('from.' + (/^[a-z]{1,20}$/.test(buyFrom) ? buyFrom : 'other'))
}

/** The player backed out of that purchase (1.9.19). Reports read "taps 2,
 *  cancelled 2" with no way to tell which product people look at and leave:
 *  the game shows no prices, so the payment sheet is where the price is. */
export function noteBuyCancel(sku: string): void {
  const id = sku.replace(/^phase\./, '')
  update(u => BUY_ID.test(id) && Object.keys(u.cancels ?? {}).length < MAX_BUYS ? { ...u, cancels: bump(u.cancels ?? {}, id) } : u)
}

/** That purchase failed, and this is the store's kind of "no". */
export function noteBuyFail(sku: string, why: string): void {
  update(u => withBuyFail(u, sku, why))
}

/** A week has turned (store.ts landOnNextWeek, every way a week ends). */
export function countWeek(key: string): void {
  update(u => withWeek(u, key))
}

/** A season was finished: its end-of-season review was stamped (store.ts
 *  landOnNextWeek, on the Monday the review opens over). */
export function countFinished(key: string): void {
  update(u => withFinished(u, key))
}

/** A competitive match of the manager's was completed. */
export function countMatch(key: string, season: string): void {
  update(u => withMatch(u, key, season))
}

// ---- the report ----

/** THE CAREER, IN NUMBERS (1.9.13): read off the save on screen when the
 *  report is built. Results, finishes by tier, silverware, the board and the
 *  terraces, the books. No name, club or league is in it. */
export interface CareerSnap {
  w: number; d: number; l: number
  /** the last five league finishes, oldest first: position and tier */
  fin: { pos: number; tier: number }[]
  trophies: number
  clubs: number
  board: number
  fans: number
  debt: boolean
  squad: number
  pro: boolean
}

export function careerSnap(g: GameState, pro: boolean): CareerSnap {
  const m = g.mgr
  const club = g.clubs[g.userClubId]
  const clubs = new Set([...(m.finishes ?? []).map(f => f.clubId).filter(Boolean), g.userClubId])
  return {
    w: m.w ?? 0, d: m.d ?? 0, l: m.l ?? 0,
    fin: (m.finishes ?? []).slice(-5).map(f => ({ pos: f.pos, tier: leagueTier(f.leagueId) })),
    trophies: (m.trophies ?? []).length,
    clubs: clubs.size,
    board: Math.round(club?.boardConfidence ?? 0),
    fans: Math.round(g.fanMood ?? 60),
    debt: (club?.balance ?? 0) < 0,
    squad: club ? club.players.filter(id => g.players[id] && !g.players[id].acad).length : 0,
    pro,
  }
}

/** The device's settings that change how the game is played and felt. */
export interface PrefsSnap { haptics: boolean; sound: boolean; night: boolean; text: number }

interface FeedbackInput {
  /** the career on screen, when there is one (careerSnap) */
  career?: CareerSnap
  prefs?: PrefsSnap
  usage: Usage
  version: string
  /** the day the report was made, YYYY-MM-DD (1.9.21). The version line
   *  carries the BUILD's time, so two reports from one build read the same
   *  and neither said when it was sent. Optional: a probe leaves it out. */
  sent?: string
  platform: string
  lang: string
  tablet: boolean
  /** 'm' or 'w' from the career on screen, or null with none loaded */
  gender: string | null
  /** whether this build has a Store, so it can be listed as never opened */
  store: boolean
}

const line = (label: string, value: string | number): string => `${label.padEnd(10)}${value}\n`

/** The report, as the player sees it and as the developer reads it. English,
 *  like the bug report: it is read by one person, at the studio. Compact, so
 *  the whole thing fits a mail body (MAILTO_LIMIT). */
export function buildFeedbackReport(i: FeedbackInput): string {
  const u = i.usage
  let out = 'PHASE: RUGBY MANAGER - FEEDBACK REPORT\n\n'
  out += line('version', i.version)
  // the device rides on the platform line (1.9.21), which pays for the
  // ALL CAREERS label below inside the same mail body
  out += line('platform', `${i.platform}, ${i.tablet ? 'tablet' : 'phone'}`)
  out += line('language', i.lang)
  out += line('game', i.gender === 'w' ? "women's" : i.gender === 'm' ? "men's" : 'no career loaded')
  // DEVICE, THEN SAVE (1.9.21): these counts, the play time, the screens
  // and the actions are every career on this device since the game was
  // installed; THIS SAVE below is one career. A report read "98 matches"
  // over a record of 88 and "1h 32m" over four seasons, and both were right.
  out += 'ALL CAREERS\n'
  out += line('weeks', u.weeks)
  out += line('seasons', u.seasons)
  out += line('finished', `${u.finished} season${u.finished === 1 ? '' : 's'}`)
  out += line('matches', `${u.matches} competitive`)
  out += line('crashes', u.facts.crash ?? 0)
  out += '\n'

  // PLAY TIME AND WHERE IT WENT (1.9.13): opens say where a player went, the
  // minutes say whether they stayed. Top five only, to fit a mail body.
  const hm = (sec: number) => { const mins = Math.round(sec / 60); return mins >= 600 ? `${Math.round(mins / 60)}h` : mins >= 60 ? `${Math.floor(mins / 60)}h${mins % 60 ? ` ${mins % 60}m` : ''}` : `${mins}m` }
  out += 'PLAY TIME (since 2.0.3)\n'
  out += u.sessions ? `${hm(u.secs)} over ${u.sessions} session${u.sessions === 1 ? '' : 's'}, ${hm(u.secs / u.sessions)} average\n` : 'not measured yet\n'
  const timed = Object.entries(u.time).filter(([, v]) => v >= 60).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 5)
  if (timed.length) out += 'most time: ' + timed.map(([k, v]) => `${SCREEN_NAMES[k] ?? k} ${hm(v)}`).join(', ') + '\n'
  if (u.days) {
    const since = i.sent && u.firstDay ? Math.max(0, Math.round((Date.parse(i.sent) - Date.parse(u.firstDay)) / 86_400_000)) : null
    out += `days played ${u.days}${since != null && Number.isFinite(since) ? `, first ${since} day${since === 1 ? '' : 's'} ago` : ''}\n`
  }
  const ends = Object.entries(u.ends).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 3)
  if (ends.length) out += 'sessions ended on: ' + ends.map(([k, n]) => `${SCREEN_NAMES[k] ?? k} ${n}`).join(', ') + '\n'
  out += '\n'

  // HOW MATCHES ARE TAKEN (2.0.3): the words are the game's own buttons
  const f = (k: string) => u.facts[k] ?? 0
  out += 'MATCH VIEW\n'
  out += `full commentary ${f('view.full')}, big moments ${f('view.big')}, assistant ${u.acts.instant ?? 0}\n`
  out += `pitch key ${f('pitch.key')}, extended ${f('pitch.extended')}\n`
  out += `skipped ahead ${f('skipped')}, closed mid-match ${f('closed')}\n\n`

  if (i.career) {
    const c = i.career
    // THIS SAVE ONLY (1.9.19): the counts at the top are every career played
    // on the device, so a report read "seasons 5" over a single finish. Said.
    out += 'THIS SAVE\n'
    out += `record ${c.w}-${c.d}-${c.l}, trophies ${c.trophies}, clubs ${c.clubs}\n`
    if (c.fin.length) out += 'finishes (pos/tier) ' + c.fin.map(f => `${f.pos}/${f.tier}`).join(', ') + '\n'
    out += `board ${c.board}, fans ${c.fans}, ${c.debt ? 'in debt' : 'in credit'}, squad ${c.squad}, ${c.pro ? 'Pro' : 'free'}\n\n`
  }
  if (i.prefs) {
    const p = i.prefs
    out += 'SETTINGS\n'
    out += `haptics ${p.haptics ? 'on' : 'off'}, sound ${p.sound ? 'on' : 'off'}, night ${p.night ? 'on' : 'off'}, text ${Math.round(p.text * 100)}%\n\n`
  }

  // THE STORE (1.9.14): visits, then every Buy tap and how it ended. A tap
  // that ends neither bought nor cancelled nor failed is a pending payment.
  if (i.store) {
    out += 'STORE\n'
    out += `visits ${u.screens.supporter ?? 0}, taps ${u.acts.buyTap ?? 0}, bought ${u.acts.bought ?? 0}, cancelled ${u.acts.buyCancel ?? 0}, failed ${u.acts.buyFail ?? 0}\n`
    const doors = Object.entries(u.facts).filter(([k]) => k.startsWith('from.'))
    const door: Record<string, string> = { offer: 'offer card', fitness: 'Full Fitness', supporter: 'Store' }
    if (doors.length) out += 'bought from: ' + doors.map(([k, n]) => `${door[k.slice(5)] ?? SCREEN_NAMES[k.slice(5)] ?? k.slice(5)} ${n}`).join(', ') + '\n'
  }
  // the product and reason lines go here, once the rest has been measured
  const head = out
  out = i.store ? '\n' : ''

  // the Store's visits are on its own line when there is one
  const screens = Object.entries(u.screens).filter(([k]) => !(i.store && k === 'supporter')).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
  out += 'SCREENS OPENED\n'
  const opened = screens.map(([k, n]) => `${SCREEN_NAMES[k] ?? k} ${n}`)
  const list = opened.length ? opened.join(', ') : 'none yet'
  out += list + '\n\n'

  const never = neverOpened(u, i.store)
  out += 'NEVER OPENED\n'
  out += never.length ? never.map(k => SCREEN_NAMES[k] ?? k).join(', ') + '\n\n' : 'none, every main screen was opened\n\n'

  out += 'ACTIONS\n'
  // only what was done (2.0.3): the zeros made room for how he plays
  const done = ACTIONS.filter(a => !STORE_ACTS.includes(a) && (u.acts[a] ?? 0) > 0).map(a => `${ACTION_NAMES[a]} ${u.acts[a]}`)
  out += (done.length ? done.join(', ') + '. ' : '') + 'Anything not listed: 0\n\n'

  // shorter since 1.9.14, to make room for the STORE line in a mail body
  out += 'Counts only: no names, no save.\n'

  // WHICH PRODUCT AND WHY (1.9.18), in whatever room the mail body has left.
  // The reasons are fitted first: a failure with no reason is the line that
  // cost a morning. Each line gives way an entry at a time rather than push
  // the report past a mail body, so nothing else in it is ever cut for these.
  const top = (m: Record<string, number>) => Object.entries(m).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 4)
  const fit = (label: string, m: Record<string, number>, room: number): string => {
    for (let n = top(m).length; n > 0; n--) {
      const l = label + top(m).slice(0, n).map(([k, v]) => `${k} ${v}`).join(', ') + '\n'
      if (l.length <= room) return l
    }
    return ''
  }
  // A MAIL BODY IS THE LIMIT: the least opened screens give way first, and
  // the list says how many it left off
  for (let keep = opened.length - 1; keep > 0 && head.length + out.length > REPORT_ROOM; keep--) {
    const before = out.indexOf('SCREENS OPENED\n') + 'SCREENS OPENED\n'.length
    const after = out.indexOf('\n\n', before)
    out = out.slice(0, before) + `${opened.slice(0, keep).join(', ')}, +${opened.length - keep} more` + out.slice(after)
  }
  let failed = '', tapped = '', backed = ''
  if (i.store) {
    const room = REPORT_ROOM - head.length - out.length
    failed = fit('failed: ', u.fails, room)
    tapped = fit('tapped: ', u.buys, room - failed.length)
    backed = fit('cancelled: ', u.cancels ?? {}, room - failed.length - tapped.length)
  }
  const whole = head + tapped + backed + failed + out
  // THE DAY IT WAS SENT (1.9.21) gives way like the product lines: under the
  // version, where there is room, which is every report but the heaviest
  const sent = i.sent ? line('sent', i.sent) : ''
  if (!sent || whole.length + sent.length > REPORT_ROOM) return whole
  const v = line('version', i.version)
  return whole.replace(v, v + sent)
}

/** The main screens with no visits, in menu order. */
export function neverOpened(u: Usage, store: boolean): string[] {
  const list: string[] = [...MAIN_SCREENS]
  if (store) list.push('supporter')
  return list.filter(k => !(u.screens[k] > 0))
}

export const FEEDBACK_SUBJECT = 'PHASE: Rugby Manager - feedback report'
