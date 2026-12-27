/**
 * ---- WHAT THE GAME SELLS, AND WHAT IT PROMISES WHILE SELLING IT ----
 *
 * The game has never made a network call. Not one: no analytics, no SDK, no
 * beacon, no font fetch - `scripts/netprobe.ts` fails the build if one appears,
 * and the release audit's answers to both stores rest on it. Selling something
 * is the obvious way to lose that, because the usual way to take money on the
 * web is to load somebody else's script into the page.
 *
 * So the rule this file exists to keep:
 *
 *   THE GAME NEVER TALKS TO A STORE. THE SHELL AROUND IT DOES.
 *
 * A packaged build - a Play TWA, an iOS wrapper - injects a bridge on
 * `globalThis.rmBilling`, and everything here goes through it. The web build has
 * no bridge, so it has no purchase door, no ad slot and no code path that could
 * reach the network. Same source, same bundle, and the difference is entirely
 * what the container puts in front of it.
 *
 * Three more rules, each of which is somebody's bad day if it goes:
 *
 *   IT FAILS OPEN, ALWAYS. A bridge that is missing, broken, offline or slow
 *     must never take something away. The cached entitlement stands on its own:
 *     a supporter on a plane is still a supporter. The only thing a failed check
 *     can do is fail to ADD.
 *
 *   WHAT THE TILL CHANGES, IT CHANGES THROUGH ONE DOOR. Until v1.1.0 nothing
 *     behind the till touched the game at all. Now some of it does - board
 *     injections, the Owner's Charter, the License - and every one
 *     of those effects lives in `grants.ts`: deterministic, additive, outside
 *     the rng stream, bounded or stamped, and probed (`grantprobe`). This file
 *     still changes nothing itself; it rings the till and reports the sale.
 *     No result, no rating, no fixture, and never anything for the AI.
 *
 *   THE SAVE IS NOT A HOSTAGE. Entitlement lives in localStorage beside the
 *     night-mode flag, never in the career. Losing a receipt must not cost
 *     anybody a season, and a save must stay portable between a free phone and
 *     a paid one. (What a grant wrote INTO a career - cash landed, a Charter
 *     stamp - is part of that career's story and travels with it, exactly like
 *     a signing it paid for.)
 */
import { noteBought, noteBuyCancel, noteBuyFail, noteBuyTap, noteUse } from './usage'

/** Which build this is.
 *
 *  'free' - the web build and a free store listing: the Supporter door exists
 *    only when a store bridge is there to open it.
 *  'paid' - a premium listing where the customer paid before the download, so
 *    everybody who can run it is already a supporter and no purchase UI is
 *    shown at all.
 *
 *  Set at build time with VITE_EDITION; the default is the one this repository
 *  deploys, which is the free web build. */
export type Edition = 'free' | 'paid'

export function edition(): Edition {
  // import.meta.env exists under Vite and not under the probes' plain node, so
  // this is read defensively rather than destructured
  const env: ImportMetaEnv | undefined = import.meta.env
  return env?.VITE_EDITION === 'paid' ? 'paid' : 'free'
}

/**
 * ---- THE CATALOGUE ----
 *
 * Eleven products (docs/monetisation-spec.md §1). Four are owned once and for
 * ever; seven are consumable resolutions whose effects grants.ts applies to
 * the one career that bought them. The count in this paragraph said ten, five
 * and five for three releases after it stopped being true - the fourth
 * injection tier, the repeatable tip jar and the repeat ground all landed
 * without it. History: the In-Game Editor (phase.editor)
 * was removed on the owner's call (27 Aug, v1.1.3) before any store sold one;
 * the heal, the estate and the international stage joined in v1.1.4 on the
 * owner's overnight brief.
 */
export const SUPPORTER_SKU = 'phase.supporter'
/**
 * PRO MANAGER AT THE ONE-TIME PRICE (1.8.6, docs/pro-manager.md).
 *
 * The one-time offer is a SECOND NON-CONSUMABLE, not a promotional price on
 * the first: neither store lets a one-off product carry a per-customer
 * discount the game can switch on, and an introductory offer on Apple's side
 * is a subscription concept. So the discount is its own product id at its
 * own (lower) price, and owning EITHER is owning Pro Manager - hasEntitlement
 * below answers for both wherever the game asks about SUPPORTER_SKU.
 *
 * It is never on the Store shelf and never in SELLABLE_SKUS: the only door to
 * it is the one-time offer card (ui/ProPrompt.tsx). A store that does not
 * list it yet (the owner has not created it in the console) is not a fault
 * the shopper should hear about, so tillHealth does not ask about it either.
 */
export const PRO_INTRO_SKU = 'phase.supporter.intro'
/** "Support the game", 99p (v1.1.6). The Play id is permanent, so the SKU
 *  keeps the name it was born with - it sold as the Manager's License
 *  (proven-name start, £2.99) until the owner swapped it: same product id,
 *  renamed and repriced in Play Console, now a plain thank-you that changes
 *  nothing in the game. Anyone who bought the License owns this instead;
 *  their licensed SAVES keep the 🎓 stamp and the pinned reputation for
 *  good, but no new save can start licensed. */
export const SUPPORT_SKU = 'phase.license'
export const CHARTER_SKU = 'phase.uncapped'
/** v1.1.4 (owner's overnight brief): every facility to its maximum, for a
 *  save that applies it. Charter-shaped: bought once, applied per save,
 *  stamped for good. */
export const ESTATE_SKU = 'phase.estate'
/** v1.1.4: the manager's name goes to the federations - an international
 *  job offer follows within weeks, in the career that makes the call. */
export const PINNACLE_SKU = 'phase.pinnacle'
export const INJECT_SKUS = {
  s: 'phase.inject.s',
  m: 'phase.inject.m',
  l: 'phase.inject.l',
  xl: 'phase.inject.xl',
} as const
/** v1.1.4: every injury healed and the whole squad fresh, once per purchase.
 *  Consumable like the injections: the store forgets it, the career keeps
 *  what it did. */
export const HEAL_SKU = 'phase.heal'
/**
 * v1.1.14: THE ESTATE, AT THE NEXT GROUND.
 *
 * ESTATE_SKU is a non-consumable and Play will only ever sell it once, which
 * was fine while the estate was one save-wide flag and fatal the moment it
 * became one build per club (grants.applyEstate). The owner's rule is "when
 * you move you have to purchase it again", and a product Play refuses to sell
 * twice cannot honour that, so the repeat is its own consumable.
 *
 * The first ground is covered by ESTATE_SKU - that is the purchase already
 * made. Every ground after it is one of these.
 *
 * PLAY CONSOLE: this must exist as a CONSUMABLE product at £9.99. A product
 * type cannot be changed after it is created, which is exactly why the repeat
 * could not simply reuse phase.estate.
 */
export const GROUND_SKU = 'phase.ground'

/** Owned once, restorable from the store for ever. */
export const NC_SKUS = [SUPPORTER_SKU, CHARTER_SKU, ESTATE_SKU, PINNACLE_SKU, PRO_INTRO_SKU] as const
/** Bought, consumed, buyable again - the store forgets them, the career keeps
 *  what they did.
 *
 *  SUPPORT_SKU joined them in v1.1.12 (owner: "Support the game should be
 *  available more than once - it should be repeatable at any point"). It is
 *  the one product that grants NOTHING, so there is nothing to lose by
 *  spending the receipt, and everything to lose by not: a tip jar that
 *  accepts one coin and then greys out is not a tip jar. On Play a managed
 *  product is repeatable precisely because the app consumes it, so this is
 *  the whole change - no new product id, no Console edit.
 *
 *  Anyone who bought it as the Manager's License, or as the one-shot thank
 *  you, keeps that receipt in rm-ent; nothing reads it, and nothing ever
 *  did. */
export const CONSUMABLE_SKUS = [...Object.values(INJECT_SKUS), HEAL_SKU, SUPPORT_SKU, GROUND_SKU] as string[]

/**
 * THE CREDIT BANK (v1.1.18). Every paid consumable is SPENT WITH PLAY AT THE
 * TILL and its value banked here, in the game's own ledger, until a career
 * collects it.
 *
 * The refund emails of 31 Aug settled the argument this file used to have
 * with itself. "Held, not swallowed" kept an unlanded purchase as an OPEN
 * RECEIPT so the money stayed refundable - which read as safety and was the
 * opposite: Digital Goods 2.0 has no acknowledge() for the sweep to use on a
 * consumable, spending was forbidden for everything but the tip jar, and
 * Play refunds any unacknowledged purchase on a clock (three days; five
 * minutes for a licence tester). Every single held purchase was doomed on
 * arrival: the owner's own test injections came back "cancelled because it
 * was not acknowledged" inside the evening.
 *
 * So the promise inverts. Play's ledger closes at the till; ours opens. A
 * credit is not a receipt: it cannot be refunded out from under the player,
 * it survives reinstalls exactly as far as rm-ent does (same store, same
 * caveat), and "held" in every screen now means a banked credit waiting for
 * a career to collect it.
 */
const CREDITS_KEY = 'rm-credits'
function readCredits(): Record<string, number> {
  try {
    const raw = globalThis.localStorage?.getItem(CREDITS_KEY)
    if (!raw) return {}
    const c = JSON.parse(raw) as Record<string, number>
    return typeof c === 'object' && c ? c : {}
  } catch { return {} }
}
/** TRUE ONLY IF THE LEDGER ACTUALLY TOOK IT.
 *
 *  This used to return void and swallow the throw, which is a reasonable
 *  shape for a preference and a dangerous one for money: a private-mode
 *  browser, a full disk or a storage quota throws here, and the caller went
 *  on believing a credit had been banked AFTER it had already spent the
 *  irreversible receipt that paid for it. The customer is then charged, the
 *  receipt is gone from the store, and the game holds nothing. Every caller
 *  now gets the answer and has to do something with it. */
function writeCredits(c: Record<string, number>): boolean {
  try {
    globalThis.localStorage?.setItem(CREDITS_KEY, JSON.stringify(c))
    return true
  } catch { return false }
}

export function creditCount(sku: string): number {
  const n = readCredits()[sku]
  return Number.isFinite(n) && n! > 0 ? Math.floor(n!) : 0
}
/** Bank n credits. RETURNS WHETHER THE LEDGER KEPT THEM - callers that have
 *  just destroyed a receipt to earn them must not assume it did. */
export function creditAdd(sku: string, n = 1): boolean {
  const c = readCredits()
  c[sku] = (Number.isFinite(c[sku]) && c[sku] > 0 ? Math.floor(c[sku]) : 0) + n
  return writeCredits(c)
}
export function creditTake(sku: string, mark?: string): boolean {
  const c = readCredits()
  const have = Number.isFinite(c[sku]) && c[sku] > 0 ? Math.floor(c[sku]) : 0
  if (have < 1) return false
  if (have === 1) delete c[sku]
  else c[sku] = have - 1
  if (mark) c[mark] = 1
  // A DRAW THAT DID NOT PERSIST IS NOT A DRAW. If the write fails the credit
  // is still on this device, so reporting success here would let the caller
  // grant the effect and then find the same credit waiting to be granted
  // again on the next launch. Refusing costs a tap; agreeing costs the
  // game a product it was paid for once and gave away twice.
  if (!writeCredits(c)) return false
  return true
}

/**
 * ---- A SPEND NOT YET SEEN ON DISK (2.0.2, HSMS-09) ----
 *
 * A credit leaves the ledger at once; its effect reaches the disk only when
 * the career write finishes, and a phone that killed the app in between lost
 * both. So the draw leaves a mark, in the same write, naming the slot and a
 * stamp the career is given with the effect. The mark goes once the write has
 * landed; one still here at the next launch is settled against the save
 * (ui/purchase.recoverSpends).
 */
const SPENT_PREFIX = '@spent|'
export const spendMark = (sku: string, slot: string, stamp: number) => `${SPENT_PREFIX}${slot}|${sku}|${stamp}`

export function spendMarks(): { mark: string; slot: string; sku: string; stamp: number }[] {
  return Object.keys(readCredits()).filter(k => k.startsWith(SPENT_PREFIX)).map(mark => {
    const [slot, sku, stamp] = mark.slice(SPENT_PREFIX.length).split('|')
    return { mark, slot, sku, stamp: Number(stamp) }
  })
}

/** Drop a mark and, if the effect never landed, give the credit back, in one
 *  write so it cannot be given twice. */
export function spendSettle(mark: string, sku: string, refund: boolean): boolean {
  const c = readCredits()
  if (!(mark in c)) return false
  delete c[mark]
  if (refund) c[sku] = (Number.isFinite(c[sku]) && c[sku] > 0 ? Math.floor(c[sku]) : 0) + 1
  return writeCredits(c)
}

/**
 * ---- THE MARK LEFT ON A CONSUME THAT WAS ISSUED AND NEVER ANSWERED ----
 *
 * quick() below races every bridge call against a twelve-second clock, and
 * for a READ that is exactly right: a store that will not answer is offline
 * as far as the game is concerned, and the fallback is the same answer being
 * offline would give.
 *
 * A CONSUME IS NOT A READ. It destroys a receipt, and Promise.race does not
 * cancel the loser - the native call is still running when the clock wins, and
 * it lands a second later on the store's own schedule. The old loop then read
 * owned(), saw the receipt still sitting there (it had not gone YET), decided
 * the spend had not landed, and broke without banking anything. Moments later
 * the receipt vanished for real. Paid for, gone from the store, never credited
 * anywhere: the one outcome this whole file exists to prevent.
 *
 * So a destructive call now leaves a mark before it goes, recording how many
 * receipts were on the account at the moment it was issued. The mark outlives
 * the process. The next pass reads it, compares it to what is on the account
 * NOW, and banks the difference - which is the late landing, found after the
 * fact and paid out in full. The mark is cleared in the same write that banks
 * the credit, so nothing is ever banked twice.
 *
 * ---- WHAT THIS DELIBERATELY DOES NOT SOLVE ----
 *
 * THE MARK IS A COUNT, NOT AN IDENTITY, and that has a limit worth writing
 * down rather than discovering. Reconciliation asks "are there fewer receipts
 * now than when I issued the call", so a receipt that is REPLACED between the
 * two passes hides the answer: this device issues a consume against one
 * receipt, the consume lands, and a second device on the same store account
 * buys another before this device reconciles. The count is 1 again, the late
 * landing is invisible, and the credit is not banked. The customer still has
 * the second receipt, so nobody is charged for nothing - but one payment goes
 * undelivered until they buy again.
 *
 * claimHeld() returning 'stuck' stops THIS device selling a second copy over
 * an outstanding receipt. It cannot reach another phone.
 *
 * The clean fix is transaction identity, and the bridge does not have any:
 * BillingBridge speaks owned(): Promise<string[]> and consume(sku), because a
 * career knows a product and not a purchase token. Fixing it properly means
 * changing that contract on all four implementations. Play's own guidance is
 * to query purchases regularly for exactly this reason, which is what the
 * boot sweep does, and it narrows the window without closing it. Accepted,
 * on the grounds that two devices sharing one store account inside one
 * reconciliation window is rare and the failure is a deferral rather than a
 * loss. Raised by an external review of the purchase path, 12 Sep 2026.
 */
/**
 * THE MARK LIVES IN THE CREDITS OBJECT, NOT BESIDE IT.
 *
 * The first cut of this kept marks under their own localStorage key, and an
 * external review took about ten minutes to find what that costs. Banking a
 * credit and clearing its mark were then TWO independent best-effort writes,
 * and the window between them is a double-grant:
 *
 *     consume lands -> creditAdd succeeds -> markClear FAILS
 *     -> relaunch -> mark still says 1, receipt is gone
 *     -> reconciliation banks a SECOND credit for the same payment.
 *
 * Storage does not offer a transaction, so the fix is to stop needing one:
 * one key, one JSON object, one setItem. A credit and the mark that earned it
 * now move together or not at all. The reserved prefix cannot collide with a
 * product - every sku in this file begins "phase." - and nothing anywhere
 * enumerates the ledger's keys, so the two live side by side without any
 * reader having to know.
 */
const MARK_PREFIX = '@spending:'

/** Record that a consume is about to be issued against `held` receipts - AND
 *  PROVE IT LANDED, by reading it back.
 *
 *  The read-back is the point. The whole recovery story rests on this mark
 *  outliving a call the watchdog gives up on, so a mark that was quietly
 *  refused (a full disk, a private window, a quota) is worse than no mark at
 *  all: it reads as protection that is not there. A false here means the
 *  caller MUST NOT issue the destructive call. That is also why there is no
 *  separate "is the ledger writable" test any more - this writes the real key
 *  with the real payload, which is a stronger answer than rewriting something
 *  else and hoping. */
function markSet(sku: string, held: number): boolean {
  const c = readCredits()
  c[MARK_PREFIX + sku] = held
  if (!writeCredits(c)) return false
  return readCredits()[MARK_PREFIX + sku] === held
}

/** Drop the mark. Failure is survivable HERE and only here: a mark left
 *  standing when nothing was credited reconciles to zero on the next pass,
 *  because that pass credits `issued - held` and the two are still equal. */
function markClear(sku: string): void {
  const c = readCredits()
  if (!(MARK_PREFIX + sku in c)) return
  delete c[MARK_PREFIX + sku]
  writeCredits(c)
}

/** What a consume was issued against, or 0. Read only - the clear happens as
 *  part of the write that banks the credit, never before it. */
function markGet(sku: string): number {
  const n = readCredits()[MARK_PREFIX + sku]
  return Number.isFinite(n) && n! > 0 ? Math.floor(n!) : 0
}

/** BANK n CREDITS AND DROP THE MARK, IN ONE WRITE.
 *
 *  The whole reason the mark moved into this object. Either both land or
 *  neither does, so there is no state where the game has been paid for a
 *  receipt and still holds the note saying it is owed for it. A false means
 *  nothing changed at all, and the next pass finds the mark exactly where it
 *  was and tries again. */
function bankAndClear(sku: string, n: number): boolean {
  const c = readCredits()
  c[sku] = (Number.isFinite(c[sku]) && c[sku] > 0 ? Math.floor(c[sku]) : 0) + n
  delete c[MARK_PREFIX + sku]
  return writeCredits(c)
}

/** What a bridge says about a consume it has just been asked to do.
 *
 *  Both bridges used to answer `void`, which left monetise.ts inferring the
 *  outcome from a second reading of owned() - see the mark above for what
 *  that costs when the native call is merely slow rather than finished.
 *
 *  `ok` HAS THREE STATES AND ALL THREE MATTER:
 *
 *    true      - the store finished the transaction. Bank it.
 *    false     - the store answered, and nothing was finished. The mark is a
 *                lie and gets dropped, so the next pass does not pay out.
 *    undefined - NOTHING IS PROVED. A shell built before v1.5.9 resolves an
 *                empty object and cannot say more than that. The mark stands,
 *                and the next pass settles it by looking at the account.
 *
 *  Collapsing undefined into false is the mistake this comment exists to
 *  prevent: it would clear the mark on exactly the shells that need it most.
 *  `code` is the store's own response code, carried for the diagnostic line
 *  and nothing else. */
export type ConsumeResult = { ok?: boolean; code?: number }

/**
 * A BRIDGE CALL THAT IS NOT ALLOWED TO HANG.
 *
 * Every store call below can reject, and every caller handles a rejection. Not
 * one of them handled a promise that simply NEVER SETTLES - and a wedged
 * Digital Goods service does exactly that: `owned()` is issued, nothing comes
 * back, and the `await` waits for the life of the process. The buy handlers
 * release their buttons in a `finally`, which never runs, so the tap that
 * started it leaves the button dead for ever. That is the fault the owner hit
 * on v1.2.0 ("i clicked support the game and it made other options
 * unclickable"): a shelf killed by silence rather than by an error.
 *
 * So the quick calls are raced against a clock and fall back to the same
 * answer they would give offline. Twelve seconds is far longer than any of
 * them takes when the store is well (they are local IPC to the Play app) and
 * far shorter than a person will sit looking at a dead button.
 *
 * NOT APPLIED TO buy(). A payment sheet is legitimately slow - a card to type,
 * a fingerprint to present, a parent to ask - and a game that gave up on one
 * after twelve seconds would abandon purchases people were in the middle of
 * making. The sheet is guarded in the UI instead, per row, where a slow
 * purchase blocks only its own button.
 */
const BRIDGE_MS = 12_000
function quick<T>(job: Promise<T>, fallback: T, ms = BRIDGE_MS): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const clock = new Promise<T>(res => { timer = setTimeout(() => res(fallback), ms) })
  // the timer is cleared either way, so a probe's event loop never hangs on it
  return Promise.race([job, clock]).finally(() => clearTimeout(timer))
}

/** Convert any OPEN receipt for this sku into a banked credit, now.
 *
 *  THREE WAYS A SPEND CAN BE PROVED, in descending order of confidence:
 *
 *    1. the receipt left owned(). Unambiguous, and the only proof the first
 *       version of this function accepted.
 *    2. the bridge said ok. Newer shells answer a ConsumeResult, so a spend
 *       that landed is credited even when the follow-up read of owned() is
 *       stale - which the Play service's own cache makes ordinary.
 *    3. the mark, on the NEXT pass. Neither of the above is available when
 *       quick() abandons a consume that is merely slow, so the consume leaves
 *       a mark behind it and the following pass reconciles: mark present and
 *       the receipt gone means it landed after all, and is banked then.
 *
 *  None of the three can pay twice: each clears the mark as it fires, and a
 *  receipt that has left the account cannot leave it again.
 *
 *  NOTHING IS SPENT ON A DEVICE THAT CANNOT BANK THE PROCEEDS. An unspent
 *  receipt is recoverable on every future launch; a spent one with nowhere to
 *  put the credit is money taken for nothing. So the ledger is tested with a
 *  real write before the first consume is issued, and a device that fails it
 *  keeps its receipts. Safe to call when nothing is open. (The Play till and
 *  boot sweep credit their own spends directly in settle(), where the
 *  token-level outcome is visible.) */
/** What is owed on a repeatable product, before anybody asks the store to
 *  sell another one.
 *
 *  Play refuses to open the payment sheet for a consumable the account still
 *  holds, and it refuses with its OWN dialog - "You already own this item" -
 *  which is drawn before a single line of this code runs. playbilling
 *  recovers from that refusal (it checks the account and reports 'owned'), so
 *  the purchase is never lost; but the player has already read a sentence
 *  telling them they cannot buy the thing they just tapped. The owner read it
 *  five times over on the tip jar, which is the one product in the game whose
 *  entire purpose is that you can buy it again: "when purchasing support the
 *  game it says I already own this item? this should be able to be purchased
 *  again and again if someone wanted to".
 *
 *  Recovering after the dialog is too late. So this is asked FIRST, and it
 *  answers one of three ways:
 *
 *    'credit' - something is paid for and deliverable right now. Grant it.
 *               No sheet, no charge, no dialog.
 *    'stuck'  - a receipt is on the account and will not consume (a bridge
 *               that is not answering, an offline phone). It is PAID FOR.
 *               Buying again would be asking for a second payment for a
 *               product not yet delivered, so the caller must not - it says
 *               so instead, and chase() keeps working in the background.
 *    'none'   - the account owes nothing. Open the sheet.
 *
 *  A credit is only ever banked against a consume that actually cleared the
 *  receipt: crediting an unlanded consume would let the boot sweep bank the
 *  same payment a second time. */
export type Owed = 'credit' | 'stuck' | 'none'

export async function claimHeld(sku: string): Promise<Owed> {
  if (creditCount(sku) > 0) return 'credit'
  // ONE trip to the store, on the path everybody takes. bankReceipts reads
  // owned() once, spends anything held, re-reads only if there was something
  // to spend, and hands back what is still sitting there. The first cut of
  // this function called it and then asked owned() AGAIN through
  // pendingConsumables() - two 12-second watchdogs in a row on a slow Play
  // service, and a Buy button that sat dimmed for 24 seconds doing nothing
  // anyone could see. The account is asked once now, as it was in v1.2.2.
  const left = await bankReceipts(sku)
  if (creditCount(sku) > 0) return 'credit'
  // still held after a spend was tried and re-read: PAID FOR, not deliverable
  // yet. Never sell a second one against that - say so, and let chase() work.
  return left > 0 ? 'stuck' : 'none'
}

/** ONE SWEEP PER SKU AT A TIME, PROCESS-WIDE.
 *
 *  Two of these can be in the air at once in ordinary use: main.tsx runs the
 *  boot sweep while the customer is already on the Store, and a tap on Buy
 *  calls claimHeld, which calls this. Interleave them and the mark - which is
 *  the whole late-landing fix - pays twice: sweep A writes the mark and issues
 *  its consume, tap B reads the account after that consume has landed, takes
 *  A's mark, and banks a credit for it; then A's own call returns ok and banks
 *  a second one for the same receipt. Nobody was charged for it twice, but the
 *  game hands out two.
 *
 *  JavaScript has one thread, so a Map of the promises in flight is a complete
 *  lock: a second caller is handed the FIRST caller's promise and reads the
 *  same answer out of it. Joining rather than queueing is deliberate - both
 *  callers are asking the same question, "what is owed on this sku", and the
 *  second has nothing to add by asking the store again.
 */
const sweeping = new Map<string, Promise<number>>()

/** How many receipts one sweep will spend. A THROUGHPUT LIMIT, NOT A CEILING
 *  ON WHAT ANYBODY IS OWED: the ninth receipt is still owned at the store, so
 *  claimHeld reports it as paid-for and the next sweep banks it. The number
 *  exists so a bridge that keeps answering "still owned" cannot spin. */
const MAX_SPENDS_PER_SWEEP = 8

export function bankReceipts(sku: string): Promise<number> {
  const running = sweeping.get(sku)
  if (running) return running
  const job = bankOnce(sku).finally(() => { sweeping.delete(sku) })
  sweeping.set(sku, job)
  return job
}

/** How many receipts for `sku` the account holds, and whether that count is
 *  KNOWN (1.9.0). owned() answers [] both for "holds none" and for "could not
 *  reach the store", and bankOnce read that [] as proof a consume had landed:
 *  one heal receipt held, the consume answers SERVICE_DISCONNECTED, the re-read
 *  cannot reconnect and says [], so 0 < 1 banked a credit while the receipt was
 *  still on the account, and the next sweep consumed it and banked a second
 *  one. Two heals for one payment. A shell with ownedState says whether the
 *  store answered; an older one is read the old way, as before. */
async function heldOf(b: BillingBridge, sku: string): Promise<{ n: number; known: boolean }> {
  if (typeof b.ownedState === 'function') {
    const st = await quick(b.ownedState(), { ok: false, skus: [] as string[] })
    const skus = Array.isArray(st?.skus) ? st.skus : []
    return { n: skus.filter(s => s === sku).length, known: st?.ok === true }
  }
  return { n: (await quick(b.owned(), [] as string[])).filter(s => s === sku).length, known: true }
}

async function bankOnce(sku: string): Promise<number> {
  const b = bridge()
  if (!b?.consume) return 0
  let held = 0
  try {
    const first = await heldOf(b, sku)
    held = first.n

    // ---- FIRST, PAY FOR ANY CONSUME THIS DEVICE ABANDONED ----
    // A mark means a consume was issued and its answer never arrived. If the
    // account holds fewer receipts now than it did then, the difference is a
    // spend that landed while nobody was listening, and it is owed.
    //
    // Read, do not take. bankAndClear is what removes the mark, in the same
    // write that banks the credit, so there is no moment where one has
    // happened and the other has not. A write that fails changes nothing and
    // the next pass finds the mark still here.
    // ONLY ON A COUNT THE STORE REALLY GAVE: a store that could not be
    // reached reads as "holds none", and the mark would pay out for a consume
    // that may never have landed. The mark waits for a real answer.
    const issued = markGet(sku)
    if (!first.known) return held
    if (issued > held) bankAndClear(sku, issued - held)
    else if (issued > 0) markClear(sku) // the consume did not land: retry below

    for (let guard = 0; held > 0 && guard < MAX_SPENDS_PER_SWEEP; guard++) {
      // NO DESTRUCTIVE CALL WITHOUT A DURABLE RECOVERY MARK. This writes the
      // real key with the real payload and reads it back, so a device that
      // cannot keep the note does not get to destroy the receipt the note is
      // about. An unspent receipt is recoverable on every future launch; a
      // spent one with no mark and nowhere to bank is money taken for nothing.
      if (!markSet(sku, held)) return held
      const res = await quick(b.consume(sku), undefined)
      const after = await heldOf(b, sku)
      const now = after.n
      // proof 1, then proof 2; a bridge that answers void gives neither and
      // falls through to the mark. Proof 1 only counts when the store really
      // answered the re-read, and never against a consume the shell said
      // outright did not land (1.9.0, see heldOf).
      const landed = res && res.ok === false ? 0
        : after.known && now < held ? held - now
        : (res && res.ok === true ? 1 : 0)
      if (landed > 0) {
        // one write: the credit is banked and the mark is gone together. A
        // false means neither happened, so stop rather than spend a second
        // receipt into a ledger that has just refused the first.
        if (!bankAndClear(sku, landed)) break
        held -= landed
        continue
      }
      // Nothing left the account on this pass. If the bridge said outright
      // that nothing landed, that is the answer and the mark is a lie - drop
      // it. Otherwise the call is still out there somewhere, so the mark
      // stands and the next pass settles it.
      if (res && res.ok === false) markClear(sku)
      break
    }
  } catch { /* offline: the boot sweep banks it next launch */ }
  // RETURNS THE RECEIPTS STILL HELD, so a caller who needs that number does
  // not go back to the store for it. claimHeld used to: it called this, then
  // asked owned() again through pendingConsumables(), and on a Play service
  // that answers slowly each of those reads sat on the 12s watchdog. A tap
  // waited 24 seconds with its button dimmed before the sheet opened, where
  // v1.2.2 waited 12 - and the owner, reasonably, reported "Buy function
  // isnt working" (v1.2.3, live). One read; one wait; the answer travels.
  return held
}

/** Everything a career could still collect: banked credits, plus receipts
 *  not yet banked (bought on an older build, or offline at the till). */
export async function heldConsumables(): Promise<string[]> {
  const out = new Set<string>()
  for (const sku of CONSUMABLE_SKUS) if (creditCount(sku) > 0) out.add(sku)
  for (const sku of await pendingConsumables()) out.add(sku)
  return [...out]
}

/** THE SUGAR DADDY CALLS ONCE A DAY (owner, v1.1.18: "maybe once a day. in
 *  real life. so 24 hour period."). The clock is real time, lives beside the
 *  receipts rather than in any one save, and gates the SHELF - the row goes
 *  quiet instead of selling a purchase the game would then sit on. Winding
 *  the phone's clock back defeats it; an offline single-player game does not
 *  arm-wrestle its owner over that. */
const XL_AT_KEY = 'rm-xl-at'
const XL_EVERY_MS = 24 * 60 * 60 * 1000
export function xlWaitMs(now = Date.now()): number {
  try {
    const at = Number(globalThis.localStorage?.getItem(XL_AT_KEY) ?? 0)
    if (!Number.isFinite(at) || at <= 0) return 0
    const left = at + XL_EVERY_MS - now
    return left > 0 ? left : 0
  } catch { return 0 }
}
export function markXlBought(now = Date.now()): void {
  try { globalThis.localStorage?.setItem(XL_AT_KEY, String(now)) } catch { /* private mode */ }
}

export type Entitlement = 'free' | 'supporter'

/** How a purchase attempt ended, in the store's words rather than ours.
 *
 *  'pending' is the one people forget: on Play a purchase can sit unconfirmed
 *  for days (a parent's approval, a slow card), and treating that as a failure
 *  tells somebody who has paid that they have not. A pending consumable grants
 *  nothing until the bridge reports it owned. */
export type PurchaseOutcome = 'owned' | 'cancelled' | 'pending' | 'unavailable' | 'refused' | 'error'

/**
 * WHY THE LAST PURCHASE ENDED THE WAY IT DID.
 *
 * Play rejects a purchase sheet with an AbortError for a whole family of
 * reasons, and only one of them is "the customer pressed Back": an item that
 * is not active in the console, an account that is not a licensed tester, a
 * build older than the products, billing unavailable on the device. Mapping
 * them all to `cancelled` gave the same blameless "Nothing was charged." line
 * to a man who had changed his mind and to a store that had refused outright
 * - which is what the owner spent two evenings looking at.
 *
 * So the bridge leaves the reason here and the Store shows it. It is a
 * diagnostic, not a headline: one small grey line under the row.
 */
let lastReason: string | null = null
/** The LOOKUP's account of itself, kept apart from the PURCHASE's.
 *
 *  These shared one slot for exactly one afternoon, and it cost a round trip:
 *  the shelf's health check runs on mount and records why the catalogue came
 *  back empty, then the first tap on Buy overwrote it with the purchase
 *  error, so the screen showed the wrong half of the diagnosis to the person
 *  reading it. They answer different questions and they now have different
 *  slots. */
let lastLookup: string | null = null
export const setLookupReason = (why: string | null) => { lastLookup = why }
export const lookupReason = (): string | null => lastLookup
export const setBillingReason = (why: string | null) => { lastReason = why }

/**
 * WHICH KIND OF "NO" THE STORE GAVE, as distinct from its words for it.
 *
 * 'unavailable' and 'refused' each used to cover several unrelated faults,
 * and the line the player read had to guess. A store that is not offering a
 * product in this storefront, a phone with purchases switched off, a store
 * that could not be reached and a set-up fault on our side are four different
 * sentences, and only the native shell knows which one happened. The shells
 * send it as `cause` beside the outcome word (since 1.8.3); an older shell
 * sends nothing, and the screen then says only what is true of all of them.
 */
export type BillingCause = 'unreachable' | 'disabled' | 'notOffered' | 'playBilling' | 'config'
const CAUSES: readonly BillingCause[] = ['unreachable', 'disabled', 'notOffered', 'playBilling', 'config']
let lastCause: BillingCause | null = null
export const setBillingCause = (c: unknown) => {
  lastCause = typeof c === 'string' && (CAUSES as readonly string[]).includes(c) ? c as BillingCause : null
}
export const billingCause = (): BillingCause | null => lastCause
/**
 * A SHORT CODE FOR THE FEEDBACK REPORT (1.9.18).
 *
 * The reason above is the store's own sentence, for the screen. The feedback
 * report may only carry fixed words, so the bridges also leave one here: what
 * kind of error it was ('fastAbort', 'stall', an error's name), never its
 * message. Anything that is not plain letters and slashes is dropped.
 */
let lastCode: string | null = null
export const setBillingCode = (c: unknown) => {
  lastCode = typeof c === 'string' && /^[A-Za-z]{1,20}(\/[A-Za-z]{1,20})?$/.test(c) ? c : null
}
export const billingCode = (): string | null => lastCode
/** The bridge's own account of the last refusal wins where it has one: a
 *  native shell knows more about its store than this module does. The
 *  built-in Android and iOS bridges use setBillingReason above; a wrapper
 *  that injects its own rmBilling can implement reason() instead. */
export const billingReason = (): string | null => {
  const own = bridge()?.reason?.()
  return own ?? lastReason
}

export interface Product {
  sku: string
  /** Formatted by the store, in the customer's own currency. Never computed
   *  here: a price this file made up would be wrong in most of the world. */
  price: string
  title?: string
  /** The same price as a number, in millionths of the currency unit, where
   *  the store gives one (Play's priceAmountMicros, StoreKit's Decimal price,
   *  Digital Goods' value). Never displayed: it exists so the one-time offer
   *  can check that a percentage it prints is true (proDiscount). */
  micros?: number
}

/**
 * What a packaged shell has to provide. Deliberately small: anything bigger is
 * a surface for a wrapper to get wrong.
 *
 * The natural Android implementation is the Digital Goods API inside a TWA
 * (`getDigitalGoodsService`), and the natural iOS one is a StoreKit bridge over
 * the WKWebView message handler. docs/monetisation.md has both, written out.
 */
/** What ownedState() answers: the SKUs, and whether the store really spoke. */
export interface OwnedState { ok: boolean; skus: string[] }

export interface BillingBridge {
  /** For display. Null when the store has no such product, which is a
   *  configuration mistake rather than a customer's problem. */
  details?(sku: string): Promise<Product | null>
  /** Optional: price a LIST of products in one round trip. Both stores accept
   *  an array natively; asking one sku at a time made the shelf's health check
   *  ten concurrent calls, each on its own 12s watchdog, and a slow service
   *  answered two of them in time and let eight expire. The banner then told
   *  the owner "the store priced 2 of 10 products" about a store that had
   *  sold him every one of them (v1.2.3, live). One call, one deadline. */
  detailsMany?(skus: string[]): Promise<Product[]>
  /** Open the store's own purchase sheet. Never our own UI: a payment form
   *  drawn by the game is the fastest rejection on either store. */
  buy(sku: string): Promise<PurchaseOutcome>
  /** Optional: why the last buy() ended in 'refused', in the store's own
   *  words. Shown as a small diagnostic line, never as the headline. */
  reason?(): string | null
  /** What this account already owns. Restores a reinstall or a second device.
   *  For consumables, "owned" means bought-and-not-yet-consumed: a purchase
   *  the game crashed before consuming shows up here, which is the recovery
   *  path for a paid-but-not-granted injection. */
  owned(): Promise<string[]>
  /** Optional (1.8.18): owned(), plus WHETHER THE STORE ACTUALLY ANSWERED.
   *
   *  owned() answers [] both when the account owns nothing and when the store
   *  could not be reached, and those must never be confused: the first is the
   *  only evidence a refund has happened, the second is a phone on a train.
   *  `ok` is true only when the store gave a real answer. A shell without this
   *  method is never used to take anything away - see restore(). */
  ownedState?(opts?: { sync?: boolean }): Promise<OwnedState>
  /** Optional (1.8.18): call `cb` whenever the shell learns that a purchase
   *  has landed outside a buy() the game is waiting on - a sheet answered
   *  after the game stopped waiting, a pending payment that cleared, an
   *  Ask-to-Buy approval. The game answers with restore(). */
  watch?(cb: () => void): void
  /** Mark a consumable spent so the store will sell it again. A shell without
   *  this cannot honestly offer the consumable SKUs, and buyConsumable treats
   *  its absence as 'unavailable'.
   *
   *  Resolves a ConsumeResult where the shell can say what happened. `void`
   *  is still accepted - the in-app shells shipped before v1.5.9 answer that
   *  way, and bankReceipts falls back to watching the receipt leave. */
  consume?(sku: string): Promise<ConsumeResult | void>
}

const KEY = 'rm-ent'

/** The bridge, if a shell put one there. Read on every call rather than cached,
 *  because a wrapper may inject it after the first paint. */
export function bridge(): BillingBridge | null {
  const b = (globalThis as { rmBilling?: BillingBridge }).rmBilling
  return b && typeof b.buy === 'function' && typeof b.owned === 'function' ? b : null
}

/** Everything owned, from the cache. The original format was the bare string
 *  'supporter'; the v1.1.0 format is a comma-joined list of SKU ids with that
 *  same legacy token grandfathered in, so nobody's receipt is re-litigated by
 *  an update. */
function ownedCache(): Set<string> {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return new Set()
    const set = new Set(raw.split(','))
    if (set.delete('supporter')) set.add(SUPPORTER_SKU)
    return set
  } catch {
    // private mode, or storage disabled: not a reason to nag anybody
    return new Set()
  }
}

/** Write a receipt down. Only ever called with a real 'owned' from a store,
 *  or by the paid edition, which is its own receipt. Consumables are never
 *  cached - their receipt is what they did to the career. */
export function grant(sku: string) {
  if (!(NC_SKUS as readonly string[]).includes(sku)) return
  const set = ownedCache()
  set.add(sku)
  try { localStorage.setItem(KEY, [...set].join(',')) } catch { /* private mode */ }
}

/** Kept for the existing callers and probes; the till grew, the door for the
 *  original product did not move. */
export function grantSupporter() { grant(SUPPORTER_SKU) }

export function hasEntitlement(sku: string): boolean {
  const owned = ownedCache()
  // EITHER PRO PRODUCT IS PRO (1.8.6). The one-time offer sells the same
  // thing under its own id, so every reader of SUPPORTER_SKU - the adverts,
  // the skins, the Store row's owned chip - sees the intro receipt too.
  return owned.has(sku) || (sku === SUPPORTER_SKU && owned.has(PRO_INTRO_SKU))
}

/** HOW MANY TIMES THIS DEVICE HAS PUT SOMETHING IN THE JAR.
 *
 *  Not an entitlement and not save state: the receipt is consumed the moment
 *  it lands, so the only record that a thank-you happened is this one. It
 *  buys nothing - it is there so the store can say thank you properly the
 *  fourth time as well as the first. A cleared browser forgets it, which
 *  costs the player exactly nothing. */
const TIPS_KEY = 'rm-tips'

export function supportCount(): number {
  try {
    const n = Number(globalThis.localStorage?.getItem(TIPS_KEY) ?? '0')
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0
  } catch { return 0 }
}

export function recordSupport(): number {
  const n = supportCount() + 1
  try { globalThis.localStorage?.setItem(TIPS_KEY, String(n)) } catch { /* private mode: the thank-you is still real */ }
  return n
}

/** THE QUESTION THE REST OF THE GAME ASKS about advertising. */
export function hasSupporter(): boolean {
  return edition() === 'paid' || hasEntitlement(SUPPORTER_SKU)
}

/** Is there anywhere to buy this? False in the web build, which is why the web
 *  build shows no purchase door at all rather than a door that opens onto an
 *  apology. */
export function canBuy(): boolean {
  return edition() === 'free' && !!bridge() && !hasSupporter()
}

/** Is the shop open at all - for anything? The Boardroom and Game Status
 *  shelves render only behind this, so the web build reads as complete. */
export function tillOpen(): boolean {
  return edition() === 'free' && !!bridge()
}

/** HOW MANY CAREERS A DEVICE KEEPS (owner, 18 Oct 2026: "Save slots should be
 *  1 for non paying players, 4 slots for pro manager"). One in a free store
 *  build, four with Pro Manager. The web build and the paid edition keep all
 *  four: there is nowhere to buy Pro Manager there, and a limit nobody can
 *  lift is not an offer. A free player who already has more careers than the
 *  limit keeps every one of them, playable and saveable; what the limit stops
 *  is starting another (a new career, a copy into an empty slot, an import)
 *  until they are back under it or have gone Pro. */
export const PRO_SAVE_SLOTS = 4
/** PRO CHALLENGES (1.9.14): locked only where Pro can be bought and is not
 *  owned, the same rule as the save slots. The web build has no till, so
 *  they are open there: a lock nobody can lift is not an offer. */
export function proChallengesOpen(): boolean {
  return !tillOpen() || hasSupporter()
}

export function saveSlotLimit(): number {
  return tillOpen() && !hasSupporter() ? 1 : PRO_SAVE_SLOTS
}

/** Should the Supporter page be reachable?
 *
 *  Either because something can be bought, or because something already has
 *  been: a receipt somebody paid for is a thing they are entitled to look at. */
export function supporterDoor(): boolean {
  return canBuy() || (edition() === 'free' && hasEntitlement(SUPPORTER_SKU))
}

/**
 * Ask the store what this account owns, and grant on the strength of it.
 *
 * Returns whether anything changed, so a caller can repaint without repainting
 * on every boot. Swallows every failure by design: see the fail-open rule.
 * Consumables deliberately do not restore here - an unconsumed injection is
 * surfaced by the Boardroom's own recovery pass, which applies it to the
 * career in front of the customer rather than to whichever save happens to be
 * loaded at boot.
 */
export async function restore(opts: { sync?: boolean } = {}): Promise<boolean> {
  const b = bridge()
  if (!b) return false
  try {
    // a shell from 1.8.18 says whether the store really answered; an older
    // one is read the old way and is never allowed to take anything away.
    // `sync` is the Restore BUTTON only: on iOS it asks the App Store to
    // re-sync this Apple ID's purchases first, which can show a sign-in
    // sheet, so it gets a minute and a half rather than the usual twelve
    // seconds and is never used at boot or on a return to the app.
    const state: OwnedState = typeof b.ownedState === 'function'
      ? await quick(b.ownedState(opts), { ok: false, skus: [] as string[] }, opts.sync ? 90_000 : BRIDGE_MS)
      : { ok: false, skus: await quick(b.owned(), [] as string[]) }
    const skus = Array.isArray(state?.skus) ? state.skus : null
    if (!skus) return false
    let changed = false
    for (const sku of skus) {
      if ((NC_SKUS as readonly string[]).includes(sku) && !hasEntitlement(sku)) {
        grant(sku)
        changed = true
      }
    }
    if (state.ok === true && revokeMissing(skus)) changed = true
    return changed
  } catch { /* offline, or a wrapper mid-update: the cache stands */ }
  return false
}

/**
 * ---- TAKING BACK A REFUNDED PURCHASE, CAREFULLY (1.8.18) ----
 *
 * Until 1.8.18 the receipt cache only ever grew: a player could buy Pro, ask
 * Play or Apple for their money back, and keep Pro for ever, because nothing
 * ever asked whether the store still agreed. Both stores drop a refunded
 * purchase from what they report as owned, so the evidence was always there.
 *
 * Taking something away from a customer who DID pay is far worse than letting
 * a refunded one keep it for a day, so the rule is deliberately slow:
 *
 *   - only an answer the store really gave counts (ownedState().ok). A
 *     timeout, an error, an offline phone, an older shell: none of them is
 *     evidence of anything, and none of them moves the count.
 *   - one miss is noted, never acted on. A SECOND miss in a LATER SESSION
 *     (a fresh launch of the app) AT LEAST A DAY AFTER THE FIRST takes the
 *     receipt back. Sessions alone are not enough: a crash reloads the page
 *     and is a new session seconds later, and a store whose cache is still
 *     settling (a new phone, a switched account) can answer "nothing" twice
 *     in a minute. A day apart, from two launches, is a refund.
 *   - a wrong take-back mends itself: the next answer that lists the product
 *     grants it again, and Restore on iOS re-syncs with the App Store first.
 *   - any answer that lists the product again wipes the note.
 *   - the paid edition is its own receipt and is never touched.
 *
 * Revoking removes the cached receipt, so the adverts come back and the
 * locked rows lock again. Anything a career already received from the
 * purchase (a stamped Charter, a built Estate) stays in that career: this
 * stops the future, it does not rewrite the past.
 */
const MISS_KEY = 'rm-ent-miss'
/** One id per launch of the app, so "a later session" is a real thing. */
const SESSION = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`

/** How far apart the two misses must be. */
const MISS_SPAN_MS = 24 * 60 * 60 * 1000

/** One noted miss: the launch that saw it, and when. */
interface Miss { s: string; t: number }

function readMisses(): Record<string, Miss> {
  try {
    const raw = localStorage.getItem(MISS_KEY)
    const v = raw ? JSON.parse(raw) : {}
    if (!v || typeof v !== 'object' || Array.isArray(v)) return {}
    const out: Record<string, Miss> = {}
    for (const [k, m] of Object.entries(v as Record<string, unknown>)) {
      const mm = m as Partial<Miss> | null
      if (mm && typeof mm.s === 'string' && typeof mm.t === 'number' && Number.isFinite(mm.t)) out[k] = { s: mm.s, t: mm.t }
    }
    return out
  } catch { return {} }
}

function writeMisses(m: Record<string, Miss>): void {
  try {
    if (Object.keys(m).length) localStorage.setItem(MISS_KEY, JSON.stringify(m))
    else localStorage.removeItem(MISS_KEY)
  } catch { /* private mode: the slow rule just gets slower */ }
}

/** Is this receipt still on the account? Either Pro product covers the other,
 *  the same rule hasEntitlement applies. */
function stillOwned(sku: string, skus: readonly string[]): boolean {
  if (skus.includes(sku)) return true
  if (sku === SUPPORTER_SKU || sku === PRO_INTRO_SKU) {
    return skus.includes(SUPPORTER_SKU) || skus.includes(PRO_INTRO_SKU)
  }
  return false
}

/** Apply one AUTHORITATIVE answer from the store. Returns whether anything was
 *  taken away. Exported for the probe; the game reaches it through restore(). */
export function revokeMissing(skus: readonly string[], session = SESSION, now = Date.now()): boolean {
  if (edition() !== 'free') return false
  const cache = ownedCache()
  const misses = readMisses()
  let revoked = false
  for (const sku of NC_SKUS) {
    if (!cache.has(sku)) { delete misses[sku]; continue }
    if (stillOwned(sku, skus)) { delete misses[sku]; continue }
    const seen = misses[sku]
    if (!seen) { misses[sku] = { s: session, t: now }; continue }  // first miss: note it
    if (seen.s === session) continue                                // same launch: wait
    if (now - seen.t < MISS_SPAN_MS) continue                      // too soon: wait
    cache.delete(sku)                                               // a later launch, a day on: take it back
    delete misses[sku]
    revoked = true
  }
  if (revoked) {
    try { localStorage.setItem(KEY, [...cache].join(',')) } catch { /* private mode */ }
  }
  writeMisses(misses)
  return revoked
}

/** How a Buy tap ended, for the feedback report's STORE line (1.9.14). A
 *  pending payment is left uncounted until the store settles it elsewhere. */
function noteBuy(sku: string, out: PurchaseOutcome): PurchaseOutcome {
  if (out === 'owned') noteBought()
  else if (out === 'cancelled') { noteUse('buyCancel'); noteBuyCancel(sku) }
  // which product, and the store's kind of "no" in fixed words (1.9.18):
  // the outcome, the shell's cause where it sent one, the bridge's code
  else if (out !== 'pending') noteBuyFail(sku, [out, billingCause(), billingCode()].filter(Boolean).join('/'))
  return out
}

/** Open the store's sheet for a non-consumable, and write the receipt if it
 *  closes with a sale. */
export async function buyOwnable(sku: string): Promise<PurchaseOutcome> {
  const b = bridge()
  setBillingCause(null) // a cause belongs to one tap; the bridge sets this one's
  setBillingCode(null)  // and so does its code
  noteBuyTap(sku)
  if (!b || !(NC_SKUS as readonly string[]).includes(sku)) {
    setBillingCode(b ? 'notOurs' : 'noStore')
    return noteBuy(sku, 'unavailable')
  }
  buying++
  try {
    const out = await b.buy(sku)
    if (out === 'owned') grant(sku)
    return noteBuy(sku, out)
  } catch {
    setBillingCode('threw')
    return noteBuy(sku, 'error')
  } finally { buying--; lastBuyEnd = Date.now() }
}

/**
 * IS A PURCHASE IN THE AIR, OR JUST OVER? (1.8.6)
 *
 * The Pro Manager prompts (ui/ProPrompt.tsx) never open over a payment sheet
 * or straight on top of the line a purchase has just printed. Counted here,
 * at the two doors every sale goes through, so no screen has to remember to
 * report its own taps.
 */
let buying = 0
let lastBuyEnd = 0
export const purchaseActive = (): boolean => buying > 0
export const msSincePurchase = (now = Date.now()): number => (lastBuyEnd ? now - lastBuyEnd : Infinity)

/** The original single-product door, kept so nothing that learned it moves. */
export async function buySupporter(): Promise<PurchaseOutcome> {
  return buyOwnable(SUPPORTER_SKU)
}

/**
 * Buy a consumable. Returns 'owned' ONLY once the store has confirmed the
 * sale; the caller then applies the effect through grants.ts and the consume
 * is sent so the store will sell it again. If the consume call fails (a crash,
 * a dropped process), the purchase stays "owned" at the store and the
 * recovery pass finds it - the customer can lose a moment, never money.
 */
export async function buyConsumable(sku: string): Promise<PurchaseOutcome> {
  const b = bridge()
  setBillingCause(null) // a cause belongs to one tap; the bridge sets this one's
  setBillingCode(null)  // and so does its code
  noteBuyTap(sku)
  if (!b || typeof b.consume !== 'function' || !CONSUMABLE_SKUS.includes(sku)) {
    setBillingCode(b ? 'notOurs' : 'noStore')
    return noteBuy(sku, 'unavailable')
  }
  buying++
  try {
    const out = await b.buy(sku)
    return noteBuy(sku, out)
  } catch {
    setBillingCode('threw')
    return noteBuy(sku, 'error')
  } finally { buying--; lastBuyEnd = Date.now() }
}

/** Mark a consumable spent, after its grant has been written into the career.
 *  Failure is swallowed: the store still thinks it is owned, and the recovery
 *  pass must therefore be idempotent about it (grants.ts seasonal limits make
 *  a double-apply visible, and the Boardroom asks before re-applying). */
export async function consume(sku: string): Promise<boolean> {
  const b = bridge()
  if (!b || typeof b.consume !== 'function') return false
  try {
    const res = await quick(b.consume(sku), undefined)
    // A void-answering shell cannot prove anything here, so this says false
    // and means "not proved", not "failed". THAT IS WHY NO CREDIT IS BANKED
    // ON THIS PATH: it is the bare spend, kept for the probes and for a
    // caller who has already applied the effect. Anything that needs the
    // money accounted for goes through bankReceipts, which marks the call
    // before it issues it and reconciles a late landing on the next pass.
    return !!(res && res.ok === true)
  } catch { return false /* the receipt outlives the hiccup */ }
}

/** An unconsumed consumable purchase - paid for, not yet landed in a career. */
export async function pendingConsumables(): Promise<string[]> {
  const b = bridge()
  if (!b) return []
  try {
    const skus = await quick(b.owned(), [] as string[])
    return Array.isArray(skus) ? skus.filter(s => CONSUMABLE_SKUS.includes(s)) : []
  } catch {
    return []
  }
}

/** EVERYTHING THIS BUILD SELLS - AND NOT WHAT ANY OF IT COSTS.
 *
 *  This list used to be a price table. It carried a figure per product in
 *  pounds, and those figures reached buttons whenever a store would not name
 *  one of its own. Two faults came out of that, and the second is why the
 *  table is gone:
 *
 *   1. it made a DEAD STORE LOOK ALIVE - a build whose products were not yet
 *      activated still drew a full shelf at £0.99 and £9.99, and only on the
 *      tap said nothing had been charged (the v1.1.6 report);
 *   2. IT WAS ONLY EVER TRUE IN ONE COUNTRY. The game is sold everywhere Play
 *      and the App Store sell it, each storefront with its own currency, its
 *      own tax treatment and the owner's own regional pricing on top. A figure
 *      typed into this file is a guess about a shopper it will never meet.
 *      Owner, v1.1.17: "this is going to be sold across different placcs in
 *      the world - so we need to not declare a cost on the game - let google
 *      play do that."
 *
 *  So the game holds no prices at all. The store names the figure or nothing
 *  does, and its own sheet names it before a penny moves. What is still needed
 *  here is the CATALOGUE - which products exist - because the shelf has to
 *  know what to ask about and whether the till answered (tillHealth).
 *
 *  The prices themselves live in Play Console and App Store Connect, and are
 *  written down for whoever sets them in packaging/twa/README.md §4. */
export const SELLABLE_SKUS: readonly string[] = [
  SUPPORTER_SKU, SUPPORT_SKU, CHARTER_SKU, ESTATE_SKU, PINNACLE_SKU,
  'phase.inject.s', 'phase.inject.m', 'phase.inject.l', 'phase.inject.xl',
  HEAL_SKU, GROUND_SKU,
]

/** The price to put on a button, and WHERE IT CAME FROM.
 *
 *  There is only one possible source now: the store. `live` is true when the
 *  store named the figure, and when it is false the price is null - the game
 *  has nothing of its own to fall back on and must not pretend otherwise
 *  (see SELLABLE_SKUS above). Every caller renders the wordless label in that
 *  case, and the Store screen says the till is not answering.
 *
 *  The pair is kept rather than collapsed to `string | null` because the shelf
 *  asks a second question of the same call - how many products a store would
 *  price - and an unpriced row and a store that is not there read the same
 *  from a null alone. */
export async function skuPriceFrom(sku: string): Promise<{ price: string | null; live: boolean }> {
  const b = bridge()
  if (b?.details) {
    try {
      const p = await quick(b.details(sku), null)
      if (p?.price) return { price: p.price, live: true }
    } catch { /* a store that throws has priced nothing */ }
  }
  return { price: null, live: false }
}

/**
 * ---- THE TWO PRO PRICES, AS THE STORE NAMES THEM (1.8.6) ----
 *
 * The prompts quote a price where the Store shelf does not (the shelf's
 * rule, v1.2.3, is "just a buy button"): a card that asks somebody to decide
 * has to say what the decision costs. It is still only ever the store's own
 * formatted figure, read live, never one of ours.
 */
export async function proPrices(): Promise<{ normal: Product | null; intro: Product | null }> {
  const b = bridge()
  const none = { normal: null, intro: null }
  if (!b) return none
  const keep = (p: Product | null | undefined): Product | null => (p && p.price ? p : null)
  try {
    if (b.detailsMany) {
      const got = await quick(b.detailsMany([SUPPORTER_SKU, PRO_INTRO_SKU]), null)
      if (got) {
        return {
          normal: keep(got.find(p => p?.sku === SUPPORTER_SKU)),
          intro: keep(got.find(p => p?.sku === PRO_INTRO_SKU)),
        }
      }
    }
    if (b.details) {
      const [normal, intro] = await Promise.all([
        quick(b.details(SUPPORTER_SKU), null).catch(() => null),
        quick(b.details(PRO_INTRO_SKU), null).catch(() => null),
      ])
      return { normal: keep(normal), intro: keep(intro) }
    }
  } catch { /* a store that throws has priced nothing */ }
  return none
}

/** A store-formatted price as a plain number, for comparing two prices in
 *  the SAME currency and format - never for display. "£1.99", "1,99 €",
 *  "US$1.99", "¥300" and "1.234,56 kr" all come out right; anything without
 *  a digit is NaN. */
export function priceNumber(s: string): number {
  const raw = (s ?? '').replace(/[^\d.,]/g, '')
  if (!/\d/.test(raw)) return NaN
  const lastDot = raw.lastIndexOf('.')
  const lastComma = raw.lastIndexOf(',')
  const dec = Math.max(lastDot, lastComma)
  // one separator followed by exactly three digits is a thousands mark
  // ("1.000", "1,000"); anything else after the last separator is the cents
  const tail = dec >= 0 ? raw.length - dec - 1 : 0
  const onlyOne = (lastDot < 0) !== (lastComma < 0)
  if (dec < 0 || (onlyOne && tail === 3)) return Number(raw.replace(/[.,]/g, ''))
  const whole = raw.slice(0, dec).replace(/[.,]/g, '')
  return Number(`${whole}.${raw.slice(dec + 1)}`)
}

/** The discount to print on the one-time offer, or null when printing one
 *  would not be true.
 *
 *  The owner's rule: a percentage only when the stores' real prices make it
 *  true. The one-time offer is about 40% off (owner, 1.8.9: "40% off, not
 *  25%"), so a figure is printed only for an intro price between 55% and 65%
 *  of the normal one (35 to 45% off). Inside that window the figure printed
 *  is the real saving ROUNDED DOWN, so the card can understate a discount and
 *  never overstate one: £1.99 to £1.19 prints 40, and a console that set
 *  £1.18 would print 40 rather than the 41 it rounds to. Outside it (the old
 *  £1.49, a 50% cut) the card shows the real intro price and no percentage.
 *  Micros are used where both prices carry them; otherwise the two formatted
 *  strings are compared, which is sound because they come from one store in
 *  one currency. */
export function proDiscount(normal: Product | null, intro: Product | null): number | null {
  if (!normal || !intro) return null
  const both = Number.isFinite(normal.micros) && Number.isFinite(intro.micros) && normal.micros! > 0
  const n = both ? normal.micros! : priceNumber(normal.price)
  const i = both ? intro.micros! : priceNumber(intro.price)
  if (!Number.isFinite(n) || !Number.isFinite(i) || n <= 0 || i <= 0) return null
  const r = i / n
  if (r < 0.55 || r > 0.65) return null
  return Math.floor((1 - r) * 100 + 1e-9)
}

/** What tillHealth found: how many products the store priced, out of how
 *  many asked, which ones it did not, and whether it answered at all. */
export interface TillState {
  live: number
  asked: number
  missing: string[]
  /** the store replied, even if the reply named nothing. False when the call
   *  ran out the clock, threw, or there is no store to ask. A store that
   *  answers with an empty list is set up wrong and will stay that way; one
   *  that has not answered yet may still be waking, and the shelf tells the
   *  shopper which (1.8.3: both used to read "has not answered yet"). */
  answered: boolean
}

/** Can this build actually take money right now?
 *
 *  Asked of the whole shelf rather than one row, because one product left
 *  inactive in the console is a different fault from a store that is not
 *  answering at all, and the screen phrases them differently. Returns the
 *  count that answered and the count asked. */
export async function tillHealth(): Promise<TillState> {
  // ONLY THE PRODUCTS THIS BUILD ACTUALLY SELLS. Remove-all-ads is in the
  // catalogue but deliberately NOT in any store until a build ships ads
  // (packaging/twa/README.md 4; the Store hides its row on the same rule), so
  // asking about it guaranteed a shelf could never report better than 9 of 10
  // and the health line would have nagged forever on a perfectly good till.
  // Found by re-reading this against a real failure rather than a stub.
  const sellable = SELLABLE_SKUS
    .filter(s => s !== SUPPORTER_SKU || !!adBridge())
  const b = bridge()
  if (b?.detailsMany) {
    // ONE ROUND TRIP FOR THE WHOLE SHELF. Ten single-sku lookups fired at
    // once each raced the same 12s clock, and on a slow service the last
    // eight lost - so the shelf reported "2 of 10" about products the owner
    // had bought that same afternoon. A slow store now costs one wait and
    // then answers for everything it knows about.
    try {
      const got = await quick(b.detailsMany(sellable), null)
      if (got) {
        const live = new Set(got.filter(p => p?.price).map(p => p.sku))
        // WHICH ONE, not just how many. "The store answered for 10 of 11" sent
        // the owner looking through two web consoles for a product nobody
        // could name; the shopper's banner still says only the count, because a
        // shopper does not care, but About & legal now prints the ids so the
        // person who can fix it is told what to fix.
        const priced = sellable.filter(s => live.has(s))
        return {
          live: priced.length,
          asked: sellable.length,
          missing: sellable.filter(s => !live.has(s)),
          // an empty list is still an answer: the store is there and sells
          // nothing to this build, which no amount of waiting will change
          answered: Array.isArray(got),
        }
      }
      // the one call timed out: nothing is known, so nothing is named
      return { live: 0, asked: sellable.length, missing: [...sellable], answered: false }
    } catch { /* a throwing store has priced nothing; fall through to the count below */ }
  }
  // one lookup per product. The clock's fallback is a marker of its own, so a
  // store that answers "no such product" (null) is told from one that never
  // answered: the first is an answer, the second is not
  const TIMED_OUT = Symbol('timed out')
  const one = async (sku: string): Promise<{ live: boolean; answered: boolean }> => {
    if (!b?.details) return { live: false, answered: false }
    try {
      const p = await quick<Product | null | typeof TIMED_OUT>(b.details(sku), TIMED_OUT)
      if (p === TIMED_OUT) return { live: false, answered: false }
      return { live: !!p?.price, answered: true }
    } catch {
      return { live: false, answered: false }
    }
  }
  const got = await Promise.all(sellable.map(one))
  return {
    live: got.filter(r => r.live).length,
    asked: sellable.length,
    missing: sellable.filter((_, i) => !got[i].live),
    answered: got.some(r => r.answered),
  }
}

/**
 * ---- ADVERTISING ----
 *
 * Same shape, same promise: an ad exists only where a shell has put a provider,
 * and the web build has none, so `AdSlot` renders nothing at all and no request
 * leaves the device. There is no house-ad fallback and no placeholder box - an
 * empty frame that says "ad" is worse than no frame.
 *
 * A supporter never sees a BANNER, which is the whole of what the purchase buys
 * besides the badge. Rewarded spots (below) are different in kind: the player
 * asks for one, by name, in exchange for a favour the fiction prices - so they
 * survive the Remove Ads purchase rather than punishing the buyer with their
 * absence.
 */
export interface AdBridge {
  /** Draw an ad into this element. The provider owns everything inside it. */
  mount(el: HTMLElement, place: string): void
  /** Take it down again on unmount, so a screen change cannot leak a frame. */
  unmount?(el: HTMLElement): void
  /** Play a rewarded spot the player explicitly asked for. Resolves
   *  'completed' only when the provider says the whole spot ran - that is the
   *  only outcome that earns the favour. A shell without this simply has no
   *  rewarded buttons anywhere in the game. */
  showRewarded?(place: string): Promise<'completed' | 'skipped' | 'unavailable'>
  /** Does Google's consent SDK require a way back into the privacy choices
   *  for this player (EEA, UK)? Settings shows the button only when it does. */
  privacyOptionsRequired?(): boolean
  /** Open Google's own privacy options form. True if it opened. */
  showPrivacyOptions?(): Promise<boolean>
}

/** Should Settings offer "Advert privacy choices"? (1.8.11) */
export function adPrivacyAvailable(): boolean {
  const a = adBridge()
  try { return !!a && typeof a.showPrivacyOptions === 'function' && !!a.privacyOptionsRequired?.() } catch { return false }
}

/** Open the advert privacy choices form. False when it could not open. */
export async function showAdPrivacy(): Promise<boolean> {
  const a = adBridge()
  if (!a || typeof a.showPrivacyOptions !== 'function') return false
  try { return await a.showPrivacyOptions() } catch { return false }
}

export function adBridge(): AdBridge | null {
  const a = (globalThis as { rmAds?: AdBridge }).rmAds
  return a && typeof a.mount === 'function' ? a : null
}

/** Where a banner may appear at all. Deliberately short, and deliberately
 *  nowhere near a decision: never on a modal, never on the title screen, never
 *  between a tap and the thing the tap was for.
 *
 *  'match-foot' IS THE OWNER'S CALL (6 Sep) AND IT BREAKS THE OLD RULE, which
 *  said never during a match at all. Since 1.8.7 it is up ONLY while a
 *  highlight animation is the stage (owner, from the iOS simulator: "It
 *  shouldnt be over stats or lineups" and, of the pitch animation, "It works
 *  really well"). The match screen has no bottom nav to make room, so while
 *  the live stats show the strip would cover them. MatchDay also takes it
 *  down for half time, the hour break, a penalty decision, full time and
 *  every open panel. It reports against the home unit until it has its own.
 *
 *  'week-foot' (1.8.7, the owner's own example) is the floor of the day room,
 *  under the Continue that walks the week on. 'finance-foot' (1.8.7, owner:
 *  "On the bottom of all financial tabs") is the floor of every Finances tab.
 *
 *  'news-foot' AND 'press-foot' ARE THE OWNER'S TOO (1.8.3, with screenshots
 *  of the empty floor under a news story and a quiet press room). Same terms
 *  as the others: a banner under the nav, never over content; the press room
 *  carries it only while no question is waiting, so an answer is never given
 *  beside an advert. Both fall back to the Home unit until they have their own. */
// stats-foot, table-foot and fixtures-foot: the Fixtures screen's three tabs (owner, 1.9.13)
export const AD_PLACES = ['home-foot', 'week-foot', 'results-foot', 'match-foot', 'news-foot', 'press-foot', 'finance-foot', 'stats-foot', 'table-foot', 'fixtures-foot',
  // 1.9.17 (owner, 22 Nov 2026): the floors of Team Report (Where We Stand and its
  // other tabs), the Roles tab on Tactics and the Medical Centre
  'report-foot', 'roles-foot', 'medical-foot',
  // and four more floors the same day, each at the very bottom as Home's is
  'profile-foot', 'history-foot', 'country-foot', 'transfers-foot',
  // every other page of the career (ui/FloorAd.tsx): one place, the Home unit
  'page-foot'] as const
export type AdPlace = typeof AD_PLACES[number]

/** Did the shell inject a purchase bridge at all? Not the same question as
 *  "can this be bought": a bridge that is there and answering with nothing is
 *  a catalogue problem, and no bridge at all is a packaging one. About & legal
 *  tells the two apart on the device. */
export function billingBridgePresent(): boolean { return !!bridge() }
/** The same question for the adverts. */
export function adBridgePresent(): boolean { return !!adBridge() }

/** What the advert bridge says about itself, for the About screen.
 *
 *  A present bridge that shows nothing is a different fault from an absent
 *  one, and on a phone there is no console to tell them apart - which is how
 *  "ads aren't showing" arrives with nothing attached to it. ads-bridge.js has
 *  always kept a one-line reason in __state().why ('ready', a consent refusal,
 *  a banner that got no fill); this is the only thing in the game that reads
 *  it, and it reads it defensively, because __state is a debugging courtesy
 *  the contract above does not require. */
export function adBridgeWhy(): string | null {
  const a = adBridge() as (AdBridge & { __state?: () => { why?: unknown } }) | null
  if (!a || typeof a.__state !== 'function') return null
  try {
    const why = a.__state().why
    return typeof why === 'string' && why ? why : null
  } catch { return null }
}

/** Has the bridge said today's rewarded spots are all spent? (1.9.6) Read
 *  from __state as defensively as adBridgeWhy, because the cap lives in the
 *  bridge and an older shell does not report it: then the answer is no, and
 *  the player hears the usual "try again later". */
export function rewardedCapped(): boolean {
  const a = adBridge() as (AdBridge & { __state?: () => { lastFail?: unknown } }) | null
  if (!a || typeof a.__state !== 'function') return false
  try { return a.__state().lastFail === 'cap' } catch { return false }
}

export function adsAllowed(place: string): boolean {
  return !hasSupporter() && !!adBridge() && (AD_PLACES as readonly string[]).includes(place)
}

/** The rewarded placements (docs/monetisation-spec.md §2), each mapping onto
 *  a mechanic the game already has - the spot replaces a FEE or a WAIT, never
 *  invents a power. Four since 1.1.0, four more in 1.8.2 (the agent's inside
 *  word, a second opinion, tape room night, the sponsor's team night). Their
 *  per-day cap lives in the bridge; their per-save ledgers live in rewarded.ts. */
export const REWARDED_PLACES = [
  'medical', 'scouting', 'matchday', 'collection',
  'inside', 'opinion', 'taperoom', 'teamnight',
] as const
export type RewardedPlace = typeof REWARDED_PLACES[number]

/** May this rewarded button render at all? Purely "is there a provider":
 *  eligibility (the right screen, the right club, the ledgers) belongs to the
 *  surface that draws the button. Note hasSupporter() is absent on purpose. */
export function rewardedAvailable(place: RewardedPlace): boolean {
  const a = adBridge()
  return !!a && typeof a.showRewarded === 'function' && (REWARDED_PLACES as readonly string[]).includes(place)
}

/** Run the spot. Everything except a confirmed completion is a polite no.
 *
 *  PRO MANAGER WATCHES NOTHING (owner, 1.9.6). Pro promises "No adverts,
 *  ever", and a French Pro manager wrote in after the agency's file played him
 *  one. The gold buttons stay for Pro, because the favours are the game's, but
 *  the spot is skipped and the favour granted as if it had been watched. The
 *  per-save ledgers in rewarded.ts still decide whether the button shows at
 *  all, so Pro gets the same favours as a free player, not more; only the
 *  bridge's ten-a-day advert cap is not his to meet, since no advert plays. */
export async function showRewarded(place: RewardedPlace): Promise<'completed' | 'skipped' | 'unavailable'> {
  if (hasSupporter()) return 'completed'
  const a = adBridge()
  if (!a || typeof a.showRewarded !== 'function') return 'unavailable'
  try {
    const out = await a.showRewarded(place)
    if (out === 'completed') noteUse('advert')
    return out === 'completed' ? 'completed' : out === 'skipped' ? 'skipped' : 'unavailable'
  } catch {
    return 'unavailable'
  }
}
