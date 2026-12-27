/**
 * ---- THE OTHER CLUBS WANT THEM TOO (1.8.5, the market round) ----
 *
 * Player feedback about another manager game: "opposition teams got weaker,
 * they didn't evolve while my team got all the wonderkids". The AI market here
 * already buys and sells among itself, but it never stood in the manager's
 * way: every man he agreed a fee for was his for the asking, the best young
 * players in the world were a list only he shopped from, and winning the
 * league changed nothing in anybody else's boardroom. Three answers, all
 * built on what the market already has:
 *
 *   RIVAL BIDS. When the manager agrees a fee, an AI club that genuinely needs
 *   the position (he would start for them), can pay it and sits in his
 *   reputation range may agree the same fee. The player then chooses on what
 *   a player weighs: the size of the club, the wage, the minutes (how many
 *   better men are already in his position), a promise of first-team rugby,
 *   and his agent's dealings with the manager. The manager is told who came in
 *   and what they offer, and can improve his terms until the week is out; if
 *   he does not, the player goes. The news says who won and why.
 *
 *   THE YOUTH HUNT. Ambitious and rebuilding AI clubs go after the best young
 *   high-ceiling players in the world, within their budget and reputation, at
 *   most one a summer and never into a position they are already stocked in.
 *
 *   THE FREE-AGENT POOL. Measured first (scripts/leaguestrength.ts): AI
 *   boards that cannot afford a renewal let their best men walk, nothing in
 *   the AI market ever signed a free agent, and by season ten a hundred men
 *   rated 85 and over sat in the pool for the manager alone. That, not the
 *   wonderkids, was how the world drained. AI clubs now sign them too.
 *
 *   THE RESPONSE. A club that finished close behind the manager, a big club he
 *   finished well clear of, and the coach the career arc has made his rival,
 *   are backed by their boards the next summer: more to spend, and a position
 *   to spend it on (the one where his side outclassed theirs).
 *
 * DETERMINISM. Every decision here is a hash of the seed, the ids and the
 * season; nothing is drawn from the shared weekly rng, so the match stream and
 * the fingerprint are untouched. New state is optional and cleaned in migrate.
 */
import { R2 } from './release2'
import { starWage } from './stars'
import type { Club, GameState, Player, Pos } from './model'
import { XV_SLOTS, absWeek, careerRows, fmtMoney, fmtWage, isMyClub, leagueTier } from './model'
import { FREE_RESALE, INK_WEEKS, askingPrice, freeDeal, embargoed, promisedElsewhere, seniorsOf, SQUAD_LIMIT, needFactor } from './transferRules'
import { aiShoppingTarget } from './aishop'
import { capBill } from './cap'
import { executeTransfer } from './transfer'
import { aiCanCarry, aiPayRate, aiWageRooms } from './aiecon'
import { playerWage } from './attributes'
import { clubIntent } from './living'
import { agentTone, unsettledFee } from './recruit'
import { rivalsOf } from './rivalries'
import { rivalCoach } from './rivalcoach'
import { clamp, hashString, mulberry32, cmpStr } from './rng'
import { hoardRefuses, topU21 } from './hoard'
import { tIn, type Vars } from './i18n'
import { JANUARY_OPEN, SUMMER_OPEN, SUMMER_SHUT, nextWeek, windowOpen } from './window'

const rand = (s: string): number => mulberry32(hashString(s))()

/**
 * Can this AI club take on another wage? Most top-flight boards run at a
 * reduced pay rate by design (aiecon.ts aiPayRate: the 1.8.3 economy), so
 * the rate alone would rule out nearly every club the manager competes with.
 * A club in the black with a real reserve (ten weeks of its wage bill) can
 * still move; one that is short and paying under the scale cannot.
 */
function canSpend(state: GameState, c: Club): boolean {
  if (c.admin || c.balance <= 0) return false
  const bill = c.players.reduce((s, id) => s + (state.players[id]?.wage ?? 0), 0)
  return c.balance > 10 * bill || aiPayRate(state, c) >= 0.85
}

/** What the manager put on the table, as the player weighs it. */
export interface MyTerms { wage: number; signOn: number; promise: boolean }

/** An AI club that has agreed the same fee as the manager this week. */
export interface RivalBid {
  playerId: number
  clubId: string
  sellerId: string
  fee: number
  wage: number
  week: number
  season: number
  /** the manager's last terms, once he has put any */
  mine?: MyTerms
}

/** Clubs whose boards backed them after finishing behind the manager. */
export interface RivalPush {
  season: number
  clubs: { id: string; pos: Pos; n: number; bid?: boolean }[]
}

// ---------------------------------------------------------------- depth ---

/** Starting shirts per position in the XV. */
const SHIRTS: Record<string, number> = {}
for (const s of XV_SLOTS) SHIRTS[s.pos] = (SHIRTS[s.pos] ?? 0) + 1

/** The noun a position is talked about by, as a fragment key. */
const POS_NOUN: Record<string, string> = {
  LP: 'posNoun.prop', TP: 'posNoun.prop', HK: 'posNoun.hooker', LK: 'posNoun.lock', FL: 'posNoun.flanker',
  N8: 'posNoun.number8', SH: 'posNoun.scrumHalf', FH: 'posNoun.flyHalf', CE: 'posNoun.centre',
  WG: 'posNoun.winger', FB: 'posNoun.fullBack',
}
export const posNounKey = (pos: string): string => POS_NOUN[pos] ?? 'posNoun.player'

/** How many men at this club are at least as good as him in his position. */
function betterAt(state: GameState, club: Club, p: Player): number {
  let n = 0
  for (const id of club.players) {
    if (id === p.id) continue
    const q = state.players[id]
    if (q && !q.acad && !q.retiring && q.pos === p.pos && q.ca >= p.ca) n++
  }
  return n
}

/** Minutes he would expect there: 2 a starter, 1 rotation, 0 the bench. */
export function minutesAt(state: GameState, club: Club, p: Player): number {
  const shirts = SHIRTS[p.pos] ?? 1
  const ahead = betterAt(state, club, p)
  return ahead < shirts ? 2 : ahead < shirts * 2 ? 1 : 0
}

// ---------------------------------------------------------------- choice ---

type Why = 'minutes' | 'rep' | 'wage' | 'promise' | 'bond'

interface Weighed { total: number; parts: Record<Why, number> }

/** How a player weighs one offer. Character tilts the weights but is never
 *  named: what the manager is told is the reason that decided it. */
function weigh(state: GameState, p: Player, club: Club, wage: number, mine: MyTerms | null): Weighed {
  const base = Math.max(500, playerWage(p.ca, p.age))
  const repW = p.pers === 'Ambitious' ? 1.4 : 1
  const wageW = p.pers === 'Mercenary' ? 1.6 : p.pers === 'Loyal' ? 0.8 : 1
  const minsW = p.age <= 23 ? 1.3 : p.age >= 31 ? 0.8 : 1
  const mins = minutesAt(state, club, p)
  const parts: Record<Why, number> = {
    rep: (club.rep / 8) * repW,
    wage: (clamp(6 * Math.log(Math.max(1, wage) / base), -3, 3) + (mine ? Math.min(1.2, mine.signOn / (base * 15)) : 0)) * wageW,
    minutes: mins * 1.6 * minsW,
    // a promise is worth most to a man who would not otherwise start
    promise: mine?.promise && mins < 2 ? (2 - mins) * 0.4 * minsW : 0,
    bond: 0,
  }
  if (mine) {
    const tone = agentTone(state, p)
    parts.bond += tone === 'warm' ? 0.5 : tone === 'cool' ? -0.5 : 0
  }
  // a return to a club he has played for
  if (careerRows(p).some(r => r.clubId === club.id) || p.exClub === club.id) parts.bond += 0.6
  const total = parts.rep + parts.wage + parts.minutes + parts.promise + parts.bond
  return { total, parts }
}

export interface Choice {
  /** true when the manager's offer wins */
  mine: boolean
  /** why, as a fragment key and its vars */
  why: { k: string; v: Vars }
}

/** The player's decision between the manager's terms and the rival's. */
export function chooseBetween(state: GameState, p: Player, rb: RivalBid, mine: MyTerms | null): Choice {
  const user = state.clubs[state.userClubId]
  const rival = state.clubs[rb.clubId]
  const u = mine ? weigh(state, p, user, mine.wage, mine) : null
  const r = weigh(state, p, rival, rb.wage, null)
  // no terms put to him at all: he goes where the offer is
  if (!u) return { mine: false, why: { k: 'news.rivalWhyNoTerms', v: {} } }
  const won = u.total >= r.total
  const [a, b] = won ? [u, r] : [r, u]
  let best: Why = 'rep'
  let gap = -Infinity
  for (const k of ['minutes', 'wage', 'rep', 'promise', 'bond'] as Why[]) {
    const d = a.parts[k] - b.parts[k]
    if (d > gap) { gap = d; best = k }
  }
  return { mine: won, why: whyOf(state, p, best, won, rival) }
}

function whyOf(state: GameState, p: Player, k: Why, mineWon: boolean, rival: Club): { k: string; v: Vars } {
  if (k === 'minutes') return { k: 'news.rivalWhyMinutes', v: { pos_k: posNounKey(p.pos) } }
  if (k === 'wage') return { k: 'news.rivalWhyWage', v: {} }
  if (k === 'promise') return { k: 'news.rivalWhyPromise', v: {} }
  if (k === 'bond') {
    const home = mineWon ? state.clubs[state.userClubId] : rival
    if (careerRows(p).some(r => r.clubId === home.id) || p.exClub === home.id) return { k: 'news.rivalWhyReturn', v: {} }
    return { k: mineWon ? 'news.rivalWhyAgentWarm' : 'news.rivalWhyAgentCool', v: {} }
  }
  return { k: 'news.rivalWhyRep', v: {} }
}

// ---------------------------------------------------------------- opening ---

/** The wage a rival club offers him: the scale at what it can pay, a little
 *  more from a club going for it, and never a cut on what he earns now. */
function rivalWage(state: GameState, p: Player, club: Club): number {
  const rate = clamp(aiPayRate(state, club), 0.75, 1)
  const lift = clubIntent(state, club) === 'allin' ? 1.1 : 1
  const jig = 0.97 + 0.08 * rand(`rbwage|${state.seed}|${p.id}|${club.id}|${state.season}`)
  const w = Math.max(p.wage, Math.max(playerWage(p.ca, p.age), starWage(p, state.season)) * rate * lift * jig)
  return Math.round(w / 50) * 50
}

/** The AI club that would genuinely contest this signing, or null. Pure. */
export function rivalFor(state: GameState, p: Player, fee: number): { club: Club; wage: number } | null {
  const user = state.clubs[state.userClubId]
  const seller = p.clubId ? state.clubs[p.clubId] : null
  if (!user || !seller || state.unemployed || p.ca < 66 || p.retiring || p.loanFrom || p.onLoan) return null
  const cands: { club: Club; keen: number; wage: number }[] = []
  for (const c of Object.values(state.clubs)) {
    if (isMyClub(state, c.id) || c.id === seller.id || c.admin) continue
    // reputation in range: a club he would consider, near the manager's level
    if (c.rep < user.rep - 10 || c.rep > user.rep + 12 || p.ca > c.rep + 8) continue
    const allin = clubIntent(state, c) === 'allin'
    if (c.budget < fee * (allin ? 0.85 : 1)) continue
    // real need: he would walk into their side
    if (minutesAt(state, c, p) < 2) continue
    if (embargoed(state, c.id) || seniorsOf(state, c) >= SQUAD_LIMIT) continue
    if (clubIntent(state, c) === 'breakup') continue
    if (!canSpend(state, c)) continue
    const wage = rivalWage(state, p, c)
    const cap = c.leagueId ? state.caps?.[c.leagueId] : null
    if (typeof cap === 'number' && cap > 0 && capBill(state, c) + wage > cap) continue
    const keen = (allin ? 1 : 0) + (clubIntent(state, c) === 'rebuild' && p.age <= 24 ? 0.6 : 0) -
      Math.abs(c.rep - user.rep) / 20 + rand(`rbkeen|${state.seed}|${p.id}|${c.id}|${state.season}`) * 0.5
    cands.push({ club: c, keen, wage })
  }
  if (!cands.length) return null
  cands.sort((a, b) => b.keen - a.keen || cmpStr(a.club.id, b.club.id))
  const top = cands[0]
  // not every signing is a fight: a star, a prized prospect and a club going
  // for it make one likelier
  const allin = clubIntent(state, top.club) === 'allin'
  const chance = 0.3 + (allin ? 0.15 : 0) + (p.ca >= 80 ? 0.1 : 0) + (p.age <= 21 && p.pa >= 84 ? 0.1 : 0) +
    Math.min(0.1, (cands.length - 1) * 0.03)
  if (rand(`rbgate|${state.seed}|${p.id}|${state.season}`) >= chance) return null
  return { club: top.club, wage: top.wage }
}

/** The live rival bid on this man, if there is one this week. */
export function liveRivalBid(state: GameState, playerId: number): RivalBid | null {
  const rb = (state.rivalBids ?? []).find(b => b.playerId === playerId && b.season === state.season && b.week === state.week)
  if (!rb) return null
  const p = state.players[playerId]
  if (!p || p.clubId !== rb.sellerId || !state.clubs[rb.clubId]) return null
  return rb
}

/** Called when the manager agrees a fee: does anybody else come in? */
export function openRivalBid(state: GameState, p: Player, fee: number): RivalBid | null {
  const live = liveRivalBid(state, p.id)
  if (live) return live
  if (!p.clubId) return null
  // one decision a man a season: walking away and coming back next week does
  // not re-roll it, and a club that lost him once does not return the same summer
  if ((state.rivalBids ?? []).some(b => b.playerId === p.id && b.season === state.season)) return null
  const r = rivalFor(state, p, fee)
  if (!r) return null
  const rb: RivalBid = { playerId: p.id, clubId: r.club.id, sellerId: p.clubId, fee, wage: r.wage, week: state.week, season: state.season }
  ;(state.rivalBids ??= []).push(rb)
  if (state.rivalBids.length > 20) state.rivalBids = state.rivalBids.slice(-20)
  return rb
}

/** The line the agreed-fee reply carries when a rival has matched it. */
export function rivalBidLine(state: GameState, rb: RivalBid): { k: string; v: Vars } {
  const c = state.clubs[rb.clubId]
  return { k: 'reply.rivalBidOpen', v: { club: c?.short ?? '', wage: fmtWage(rb.wage) } }
}

/** The manager's terms won: file the story and close the bid. */
export function rivalBidWon(state: GameState, p: Player, rb: RivalBid, why: { k: string; v: Vars }): void {
  const c = state.clubs[rb.clubId]
  rb.week = -1
  if (!c) return
  const v: Vars = { player: p.name, club: c.name, short: c.short, wage: fmtWage(rb.wage), why_k: why.k, ...why.v }
  state.news.push({
    id: state.nextId++, week: state.week, season: state.season, type: 'transfer', read: false,
    subject: tIn('en', 'news.rivalBidWonSubj', v), body: tIn('en', 'news.rivalBidWon', v),
    k: 'news.rivalBidWon', v, playerId: p.id,
  })
}

/**
 * The week is out: every rival bid the manager did not beat is settled, and
 * the rival signs the man. Run once a week before the AI market moves.
 */
export function settleRivalBids(state: GameState): void {
  const list = state.rivalBids ?? []
  if (!list.length) return
  for (const rb of list) {
    if (rb.season !== state.season || rb.week !== state.week) continue
    const p = state.players[rb.playerId]
    const club = state.clubs[rb.clubId]
    rb.week = -1
    if (!p || !club || p.clubId !== rb.sellerId || !windowOpen(state.week)) continue
    // the manager's agreed deal stands (1.8.15): it completed first, or failed on its own terms
    if (promisedElsewhere(state, p.id)) continue
    if (club.budget < rb.fee * 0.85 || embargoed(state, club.id) || seniorsOf(state, club) >= SQUAD_LIMIT) continue
    // terms he would have taken but never signed count as no terms at all
    const choice = chooseBetween(state, p, rb, rb.mine ?? null)
    if (choice.mine) choice.why = { k: 'news.rivalWhyNoTerms', v: {} }
    executeTransfer(state, p, club.id, rb.fee)
    p.wage = rb.wage
    const v: Vars = { player: p.name, club: club.name, short: club.short, wage: fmtWage(rb.wage), fee: fmtMoney(rb.fee), why_k: choice.why.k, ...choice.why.v }
    state.news.push({
      id: state.nextId++, week: state.week, season: state.season, type: 'transfer', read: false,
      subject: tIn('en', 'news.rivalBidLostSubj', v), body: tIn('en', 'news.rivalBidLost', v),
      k: 'news.rivalBidLost', v, playerId: p.id,
    })
  }
  // only this season's record is needed: it stops the same man being contested twice
  state.rivalBids = list.filter(b => b.season === state.season)
}

// ---------------------------------------------------------------- youth hunt ---

const NEED_MIN: Record<string, number> = { LP: 2, HK: 2, TP: 2, LK: 3, FL: 3, N8: 2, SH: 2, FH: 2, CE: 3, WG: 3, FB: 2 }
const HUNT_WEEKS = [2, 4, 6, JANUARY_OPEN + 1]

/** Is this one of the best young prospects in the world? */
const isProspect = (p: Player): boolean =>
  p.age <= 21 && p.pa >= 82 && p.pa >= p.ca + 5 && !p.retiring && !p.onLoan && !p.loanFrom

/** The prospect this AI club would go for this week, or null. Pure. */
function youthTarget(state: GameState, club: Club, pool?: Player[], top?: Set<number>): Player | null {
  if (isMyClub(state, club.id) || club.admin || club.balance <= 0 || embargoed(state, club.id)) return null
  const intent = clubIntent(state, club)
  if (intent !== 'allin' && intent !== 'rebuild') return null
  if (leagueTier(club.leagueId) > 2) return null
  // one summer week a club, and not every club every summer
  const key = `${state.seed}|${club.id}|${state.season}`
  if (HUNT_WEEKS[hashString(`yhweek|${key}`) % HUNT_WEEKS.length] !== state.week) return null
  if (rand(`yhgate|${key}`) >= (intent === 'allin' ? 0.55 : 0.4)) return null
  if (seniorsOf(state, club) >= SQUAD_LIMIT) return null
  if (!canSpend(state, club)) return null
  const byPos: Record<string, number> = {}
  for (const id of club.players) {
    const q = state.players[id]
    if (q && !q.acad) byPos[q.pos] = (byPos[q.pos] ?? 0) + 1
  }
  const cands = (pool ?? Object.values(state.players).filter(isProspect)).filter(p => {
    if (!p.clubId || p.clubId === club.id || isMyClub(state, p.clubId) || p.acad) return false
    const seller = state.clubs[p.clubId]
    if (!seller || seller.rep > club.rep + 2) return false
    // squad balance: never into a position they already have plenty of
    if ((byPos[p.pos] ?? 0) >= (NEED_MIN[p.pos] ?? 2) + 3) return false
    if (p.joinedAt != null && absWeek(state.season, state.week) - p.joinedAt < INK_WEEKS) return false
    // and he goes where he will play (hoard.ts): the same rule as the manager's
    if (top && hoardRefuses(state, club.id, p, top)) return false
    return askingPrice(state, p) <= club.budget
  })
  if (!cands.length) return null
  cands.sort((a, b) => b.pa - a.pa || b.ca - a.ca || a.id - b.id)
  return cands[0]
}

/** The week's youth hunt: at most one prospect a club a summer. */
export function aiYouthHunt(state: GameState): void {
  if (!windowOpen(state.week) || !HUNT_WEEKS.includes(state.week)) return
  const pool = Object.values(state.players).filter(isProspect)
  if (!pool.length) return
  const clubs = Object.values(state.clubs).sort((a, b) => b.rep - a.rep || cmpStr(a.id, b.id))
  const top = topU21(state)
  for (const club of clubs) {
    const p = youthTarget(state, club, pool, top)
    if (!p) continue
    executeTransfer(state, p, club.id, askingPrice(state, p))
  }
}

// ---------------------------------------------------------------- free prospects ---

/** A free prospect's chance, each week, of an AI board coming for him. */
const PROSPECT_WINDOW = 0.1
const PROSPECT_OTHER = 0.035

/**
 * THE GEMS ARE NOT THE MANAGER'S ALONE (1.9.21, hoard.ts). The unattached
 * teenagers with big ceilings (eight in a new world, three more a summer) were
 * left in the pool by every AI board, because the youth hunt read only men
 * with a club and the free-agent boards only seniors of 85 and over. Now each
 * one, each week, has a chance of a board signing him: one in ten in a window
 * week, about one in thirty in any other, so a manager whose scouts find him
 * first still gets the first go, but not the whole season. The keenest board
 * is a top-two-tier club with the academy to develop him, chosen by its
 * standing, its academy and a hash. He signs as an academy prospect, as he is.
 * The same hoard rule as the manager's: a club with three of the world's best
 * under-21s is not where he goes. Deterministic, like aiFreeAgents.
 */
export function aiProspectSignings(state: GameState): void {
  const chance = windowOpen(state.week) ? PROSPECT_WINDOW : PROSPECT_OTHER
  const pool = Object.values(state.players)
    .filter(p => !p.clubId && !p.retiring && p.age <= 21 && p.pa >= 82 && p.pa >= p.ca + 5 &&
      !(state.preContracts ?? []).some(pc => pc.playerId === p.id))
    .sort((a, b) => b.pa - a.pa || a.id - b.id)
  const tries = pool.filter(p => rand(`fp|${state.seed}|${p.id}|${state.season}|${state.week}`) < chance)
  if (!tries.length) return
  const top = topU21(state)
  const clubs = Object.values(state.clubs).filter(c => !isMyClub(state, c.id) && !c.admin && !embargoed(state, c.id) &&
    leagueTier(c.leagueId) <= 2 && clubIntent(state, c) !== 'breakup')
  const used = new Set<string>()
  for (const p of tries) {
    let best: Club | null = null, bestKeen = -Infinity
    for (const c of clubs) {
      if (used.has(c.id) || hoardRefuses(state, c.id, p, top)) continue
      if (!p.acad && seniorsOf(state, c) >= SQUAD_LIMIT) continue
      const keen = c.rep / 10 + (c.facilities?.academy ?? 0) + 2 * rand(`fpkeen|${state.seed}|${p.id}|${c.id}|${state.season}`)
      if (keen > bestKeen) { bestKeen = keen; best = c }
    }
    if (!best) continue
    used.add(best.id)
    executeTransfer(state, p, best.id, 0)
  }
}

// ---------------------------------------------------------------- free agents ---

/** The free agents AI boards look at: the stars, whose idling in the pool was
 *  the drain (scripts/leaguestrength.ts). Every free man signed is a wage the
 *  world did not pay before and a fee no selling club got: taking the 78-84s
 *  too put 45% of the lower leagues in the red at season fourteen against
 *  27% on stars alone (scripts/distressprobe.ts). */
const FREE_MIN_CA = 85
/** and a current international from this rating (1.9.21) */
const FREE_INTL_CA = 75
/** What a man out of contract takes on the club's rate for new deals. */
const FREE_CUT = 0.85

/**
 * A STAR LET GO IS NOT LEFT LYING THERE. Measured before this round
 * (scripts/leaguestrength.ts): AI clubs that could not afford a renewal let
 * their best men walk, nothing in the AI market ever signed a free agent,
 * and the pool sat full of 88-rated men for the manager alone. Now a club
 * that would start him and can pay his wage signs him: a star's chance of
 * going is a little over a third in a window week and about one in eight in
 * any other, so the manager can still beat them to him, but not at leisure.
 */
export function aiFreeAgents(state: GameState, salt = ''): void {
  // a free agent has no registration to move, so he can sign in any week;
  // boards do most of it in the windows, when they are looking anyway
  // GOOD FREE AGENTS GO QUICKLY (release2 eliteFreeAgents; QA M6, 16 Dec):
  // 25 to 35 men rated 75 and up sat in the pool at every season's start,
  // some of them 85 to 92, for the manager to sign for a wage. Any man of 75
  // and up is now looked at, not only stars and internationals, and more
  // often (half the window weeks, a quarter of the rest); the club must still
  // start him and carry his wage, so the economy's guard below is unchanged.
  const elite = R2.eliteFreeAgents
  const chance = windowOpen(state.week) ? (elite ? 0.5 : 0.35) : (elite ? 0.25 : 0.12)
  const pool = Object.values(state.players)
    // and a current international, from 75 (1.9.21): a capped man out of
    // contract was left for the manager alone below the star line
    .filter(p => !p.clubId && !p.retiring && !p.acad && p.age <= 33 &&
      (p.ca >= FREE_MIN_CA || (p.ca >= FREE_INTL_CA && (elite || p.sq26 || (p.caps ?? 0) >= 5))))
    .sort((a, b) => b.ca - a.ca || a.id - b.id)
  const tries = pool.slice(0, elite ? 45 : 30).filter(p => rand(`fa|${state.seed}|${p.id}|${state.season}|${state.week}${salt}`) < chance)
  if (!tries.length) return
  const clubs = Object.values(state.clubs).filter(c => !isMyClub(state, c.id) && !embargoed(state, c.id) &&
    seniorsOf(state, c) < SQUAD_LIMIT && clubIntent(state, c) !== 'breakup')
  // the wage rooms are a pass over the world, so they are read once a week
  const rooms = aiWageRooms(state)
  const used = new Set<string>()
  for (const p of tries) {
    let best: Club | null = null, bestKeen = -Infinity, bestWage = 0
    for (const c of clubs) {
      if (used.has(c.id) || c.rep < p.ca - 10 || minutesAt(state, c, p) < 2) continue
      // He is offered the club's rate on new deals, less a little (a man out
      // of contract has nobody bidding against it), and the club signs him
      // only if its income carries the bill with him on it: a free man costs
      // no fee, so the wage is the whole decision, and every one signed is a
      // wage the world did not pay before. Measured (scripts/distressprobe.ts,
      // scripts/aiecon.ts): asking only whether a club could spend at all put
      // 42% of the lower leagues in the red at season fourteen, and letting
      // rich boards stretch for stars took the mean AI club's gain from
      // 0.25M to 0.21M a season; on income alone it holds.
      const room = rooms.get(c.id) ?? 0
      const wage = Math.round(playerWage(p.ca, p.age) * clamp(aiPayRate(state, c, room), 0.75, 1) * FREE_CUT / 50) * 50
      if (!aiCanCarry(state, c, wage, room)) continue
      const cap = c.leagueId ? state.caps?.[c.leagueId] : null
      if (typeof cap === 'number' && cap > 0 && capBill(state, c) + wage > cap) continue
      const keen = c.rep / 10 + (clubIntent(state, c) === 'allin' ? 1 : 0) + rand(`fakeen|${state.seed}|${p.id}|${c.id}|${state.season}`)
      if (keen > bestKeen) { bestKeen = keen; best = c; bestWage = wage }
    }
    if (!best) continue
    used.add(best.id)
    executeTransfer(state, p, best.id, 0)
    if (p.clubId === best.id) p.wage = bestWage
  }
}

// ---------------------------------------------------------------- the summer market ---

/** A club's chance, each summer week, of putting a surplus man up for sale. */
const SUMMER_LIST = 0.15
/** A club keeps its best this-many seniors off the summer list. */
const SURPLUS_KEEP = 34
/** No club has more than this many men on its list at once (aiFireSale's cap). */
const SUMMER_LISTED_MAX = 2
/** A club's chance, each summer week, of buying for its thinnest position. */
const SUMMER_BUY = 0
/** A listed man's chance, each summer week, of finding a club that wants him. */
// 0 FROM 1.8.17's balance runs: every rate that moved surplus men between AI
// clubs in volume shifted the AI economy (scripts/aiecon.ts, the mean club's
// gain) or thinned the rivals a big club on autopilot plays (autopilotprobe).
// The summer is busy where the manager sees it instead: the clear-out lists
// men he can buy, and bids come in for his own fringe men. AI clubs still
// trade at the ordinary window rate in aiTransfers.
const SUMMER_SELL = 0
/** release2 aiMarket: a club's chance each summer week of buying for need, and
 *  a listed man's of finding a buyer. Halved in 2.0.3 (from 0.06 and 0.3) with
 *  the gentler reputation drift in standing.ts (scripts/aiecon.ts) */
const AI_SUMMER_BUY = 0.03
const AI_SUMMER_SELL = 0.15
/** The chance, each summer week, of an approach for one of the manager's
 *  fringe men. */
const SUMMER_BID = 0.6

/**
 * THE SUMMER IS WHEN RUGBY DOES ITS BUSINESS (owner, 2026-27: "the off season
 * needs work - there are no deals in the transfer bit, check if there ever
 * are").
 *
 * There were, but no more of them than in January. aiTransfers gives every
 * window week the same few tries, so the eleven summer weeks ran at the
 * January rate, under one move between AI clubs a week across a hundred clubs,
 * and fewer bids for the manager's men than January. Measured over three
 * careers of two seasons (Northampton, seeds 3, 7, 11): 0.74 moves a summer
 * week, 0.58 a January week; 0.68 bids for his players a summer week, 0.96 a
 * January week; about ten men listed in the whole world.
 *
 * Real summers are the busy ones: squads are rebuilt, the men a club no longer
 * needs are put up for sale, and the phones ring about the manager's fringe
 * players. So in the summer window only, on top of aiTransfers:
 *
 *   THE CLEAR-OUT. A club puts a surplus man up for sale: outside its best 23,
 *   with two better men in his position, never more than two listed at once.
 *   The manager's market has a shop window to browse.
 *   NEED. A club buys for its thinnest position (aiShoppingTarget, the same
 *   choice aiTransfers makes) when it can carry the wage.
 *   THE LISTED MOVE. A listed man goes to a club that would play him and can
 *   pay his fee and his wage.
 *   THE PHONE RINGS. A club that would play him bids for one of the manager's
 *   fringe men, at about his value: a squad man is not bought at a premium.
 *
 * Measured after, the same three careers: 4.7 moves a summer week against
 * 0.6 in January, 1.0 bids for his men a summer week against 0.9, and about
 * sixty men listed through the summer, back to seven once it shuts.
 *
 * A man whose contract runs out at the rollover is nobody's to sell: he leaves
 * for nothing in a week or two. Every decision is a hash of the seed, the ids
 * and the week (see DETERMINISM above), so the shared stream does not move.
 */
export function aiSummerMarket(state: GameState): void {
  // the window has shut: a clear-out man nobody bought is back in the squad
  if (state.week === SUMMER_SHUT + 1) {
    for (const p of Object.values(state.players)) {
      if (!p.clearOut) continue
      if (p.clubId && !isMyClub(state, p.clubId)) p.transferListed = false
      p.clearOut = undefined
    }
  }
  if (!(state.week >= SUMMER_OPEN || state.week <= SUMMER_SHUT)) return
  const key = `${state.seed}|${state.season}|${state.week}`
  const clubs = Object.values(state.clubs).filter(c => !isMyClub(state, c.id))
    .sort((a, b) => cmpStr(a.id, b.id))
  const leaving = (p: Player) => state.week >= SUMMER_OPEN && p.contractEnds <= state.season
  const free = (p: Player) => !p.acad && !p.youth && !p.onLoan && !p.loanFrom && !p.retiring &&
    !leaving(p) && !promisedElsewhere(state, p.id)
  // the wage rooms are only needed when a man moves between AI clubs, and
  // a fresh week is on the perf budget (scripts/perfprobe.ts): worked out once,
  // on first use
  let roomsMemo: ReturnType<typeof aiWageRooms> | null = null
  const rooms = { get: (id: string) => (roomsMemo ??= aiWageRooms(state)).get(id) }
  const used = new Set<string>()
  // A SUMMER MOVE CARRIES HIS WAGE WITH HIM. executeTransfer puts a man
  // joining an AI club on that club's pay rate, which is usually a cut, and
  // fifty moves a summer cutting fifty wages took money out of the world's
  // wage bill and put it in the boards' accounts (scripts/aiecon.ts: the median
  // club's gain rose from 0.18M a season to 0.30M). The buying club pays what
  // he was on, at least, and has to be able to carry it.
  const wageAt = (c: Club, p: Player, room: number) =>
    Math.max(p.wage, Math.max(p.wage, playerWage(p.ca, p.age)) * aiPayRate(state, c, room))
  const move = (p: Player, c: Club, fee: number) => {
    const wage = wageAt(c, p, rooms.get(c.id) ?? 0)
    executeTransfer(state, p, c.id, fee)
    if (p.clubId === c.id) { p.wage = Math.round(wage / 50) * 50; used.add(c.id) }
  }
  // can this club pay what he will be on?
  const carries = (c: Club, p: Player): boolean => {
    const room = rooms.get(c.id) ?? 0
    const wage = wageAt(c, p, room)
    if (!aiCanCarry(state, c, wage, room)) return false
    const cap = c.leagueId ? state.caps?.[c.leagueId] : null
    return !(typeof cap === 'number' && cap > 0 && capBill(state, c) + wage > cap)
  }
  // SURPLUS IS WHAT IS LEFT AFTER A SEASON'S WORTH OF COVER: a club's best
  // thirty-four are never listed or bid for. Cutting at a matchday 23 marked
  // the depth a 46-week season of injuries needs as spare.
  const surplus = (c: Club): Player[] => {
    const squad = c.players.map(id => state.players[id]).filter((p): p is Player => !!p && !p.acad && !p.youth)
    const cut = squad.map(p => p.ca).sort((a, b) => b - a)[SURPLUS_KEEP - 1] ?? -1
    return squad.filter(p => p.ca < cut && betterAt(state, c, p) >= 2)
  }

  // the clear-out
  for (const c of clubs) {
    if (rand(`smlist|${key}|${c.id}`) >= SUMMER_LIST) continue
    if (c.players.filter(id => state.players[id]?.transferListed).length >= SUMMER_LISTED_MAX) continue
    const pool = surplus(c).filter(p => free(p) && !p.transferListed && !p.injury)
    if (!pool.length) continue
    const sell = pool.reduce((best, p) => (p.value > best.value ? p : best), pool[0])
    sell.transferListed = true
    sell.clearOut = true
  }

  // THE AI MARKET MOVES (release2 aiMarket; QA M5, 16 Dec): 123 clubs made 16
  // to 42 moves between them a season, where a real top-flight club changes 8
  // to 15 senior men a summer. With the switch the need and the listed move
  // run (AI_SUMMER_BUY, AI_SUMMER_SELL), under the same tests as ever: the
  // buyer would play him and can carry his wage and his fee.
  const buyRate = R2.aiMarket ? AI_SUMMER_BUY : SUMMER_BUY
  const sellRate = R2.aiMarket ? AI_SUMMER_SELL : SUMMER_SELL
  // need
  if (buyRate > 0) for (const c of clubs) {
    if (rand(`smbuy|${key}|${c.id}`) >= buyRate) continue
    if (c.budget < 800_000 || embargoed(state, c.id) || seniorsOf(state, c) >= SQUAD_LIMIT) continue
    const p = aiShoppingTarget(state, c)?.target
    if (!p || !free(p) || !carries(c, p)) continue
    move(p, c, askingPrice(state, p))
  }

  // the listed move
  const listed = sellRate <= 0 ? [] : Object.values(state.players)
    .filter(p => p.clearOut && p.transferListed && p.clubId && !isMyClub(state, p.clubId) && free(p))
    .sort((a, b) => a.id - b.id)
  if (sellRate > 0) for (const p of listed) {
    if (rand(`smsell|${key}|${p.id}`) >= sellRate) continue
    const fee = askingPrice(state, p)
    let best: Club | null = null, bestKeen = -Infinity
    for (const c of clubs) {
      if (c.id === p.clubId || used.has(c.id) || c.rep < p.ca - 12 || c.budget < fee || embargoed(state, c.id) ||
        seniorsOf(state, c) >= SQUAD_LIMIT || clubIntent(state, c) === 'breakup') continue
      const mins = minutesAt(state, c, p)
      if (mins < 1 || !carries(c, p)) continue
      const keen = mins + c.rep / 20 + rand(`smkeen|${key}|${p.id}|${c.id}`)
      if (keen > bestKeen) { bestKeen = keen; best = c }
    }
    if (!best) continue
    move(p, best, fee)
  }

  // the phone rings: a bid lands only when the next week is open to answer it
  if (state.unemployed || !windowOpen(nextWeek(state.week)) || rand(`smbid|${key}`) >= SUMMER_BID) return
  const user = state.clubs[state.userClubId]
  if (!user) return
  const now = absWeek(state.season, state.week)
  const fringe = surplus(user).filter(p => free(p) && p.ca >= 55 &&
    !(p.joinedAt != null && now - p.joinedAt < INK_WEEKS) &&
    !state.offers.some(o => o.playerId === p.id && o.status === 'pending'))
    .sort((a, b) => a.id - b.id)
  if (!fringe.length) return
  const p = fringe[hashString(`smbidp|${key}`) % fringe.length]
  const bidders = clubs.filter(c => c.rep >= p.ca - 12 && c.budget >= p.value * 0.8 && !embargoed(state, c.id) &&
    seniorsOf(state, c) < SQUAD_LIMIT && minutesAt(state, c, p) >= 1)
  if (!bidders.length) return
  const bidder = bidders[hashString(`smbidc|${key}|${p.id}`) % bidders.length]
  const fee = Math.round(p.value * (0.9 + rand(`smfee|${key}|${p.id}`) * 0.25) * unsettledFee(p) *
    (freeDeal(state, p) ? FREE_RESALE : 1) * needFactor(state, bidder.id, p) / 10_000) * 10_000
  if (fee <= 0) return
  // a squad man's bid starts no bidding war: marked as one that has run its
  // raises, so aiTransfers' war loop passes it before its draw and the shared
  // stream is the one it would have been without this bid
  state.offers.push({
    id: state.nextId++, playerId: p.id, fromClubId: bidder.id, toClubId: user.id,
    fee, week: state.week, forUser: true, status: 'pending', raises: 3,
  })
  const v = { player: p.name, bidder: bidder.name, fee: fmtMoney(fee) }
  state.news.push({
    id: state.nextId++, week: state.week, season: state.season, type: 'transfer', read: false,
    subject: `Bid received: ${p.name}`,
    body: `${bidder.name} have tabled a bid of ${fmtMoney(fee)} for ${p.name}. The offer will not stay open for long.`,
    k: 'news.bidIn', v, playerId: p.id,
  })
}

// ---------------------------------------------------------------- the response ---

/** The share of a club's budget its board adds, and the ceiling on it. */
const BACK_SHARE = 0.4
const BACK_MAX = 4_000_000

/** Best CA per position at a club, over its starting shirts. */
function posStrength(state: GameState, club: Club): Record<string, number> {
  const out: Record<string, number> = {}
  for (const pos of Object.keys(SHIRTS)) {
    const xs = club.players.map(id => state.players[id]).filter(q => q && !q.acad && q.pos === pos)
      .map(q => q.ca).sort((a, b) => b - a).slice(0, SHIRTS[pos])
    out[pos] = xs.length ? xs.reduce((s, x) => s + x, 0) / SHIRTS[pos] : 0
  }
  return out
}

/** Where the manager's side outclassed theirs most: the position to buy. */
function beatenAt(state: GameState, club: Club): Pos {
  const mine = posStrength(state, state.clubs[state.userClubId])
  const theirs = posStrength(state, club)
  let best = 'FL', gap = -Infinity
  for (const pos of Object.keys(SHIRTS)) {
    const d = (mine[pos] ?? 0) - (theirs[pos] ?? 0)
    if (d > gap) { gap = d; best = pos }
  }
  return best as Pos
}

/**
 * Called at the rollover while last season's table still stands: which clubs
 * will want to answer the manager. At most three: the clubs that finished
 * just behind him (all the top half when he took the title, wherever the
 * table had him), a club of his stature or bigger that he finished well
 * clear of, and the coach the career arc made his rival or a derby rival,
 * if they finished behind.
 */
export function respondersTo(state: GameState, order: string[], champion?: string): string[] {
  if (state.unemployed) return []
  const user = state.clubs[state.userClubId]
  const at = order.indexOf(state.userClubId)
  if (!user || at < 0) return []
  const won = champion === state.userClubId
  if (!won && at > Math.floor(order.length / 2)) return []
  const rivalClub = rivalCoach(state)?.at
  const derby = new Set(rivalsOf(user.id))
  const half = order.length / 2
  const scored: { id: string; s: number }[] = []
  order.forEach((id, i) => {
    if (i === at || (!won && i < at)) return
    const c = state.clubs[id]
    if (!c || isMyClub(state, id) || c.admin) return
    const close = i < half && (won || (at <= 3 && i <= at + 4))
    const humbled = i > at && c.rep >= user.rep && i - at >= 5
    const named = i > at && (id === rivalClub || derby.has(id))
    if (!close && !humbled && !named) return
    scored.push({ id, s: (id === rivalClub ? 3 : 0) + (derby.has(id) ? 1.5 : 0) + (close ? 2 - i * 0.3 : 0) + (humbled ? 1 : 0) })
  })
  return scored.sort((a, b) => b.s - a.s || cmpStr(a.id, b.id)).slice(0, 3).map(x => x.id)
}

/** After the summer budgets are set: the boards that answer him. */
export function backResponders(state: GameState, ids: string[]): void {
  state.rivalPush = undefined
  const clubs: RivalPush['clubs'] = []
  for (const id of ids) {
    const c = state.clubs[id]
    if (!c || isMyClub(state, id) || c.balance <= 0 || c.admin) continue
    const extra = Math.round(Math.min(c.budget * BACK_SHARE, c.balance * 0.3, BACK_MAX) / 50_000) * 50_000
    if (extra < 250_000) continue
    c.budget += extra
    const pos = beatenAt(state, c)
    clubs.push({ id, pos, n: 0 })
    const v: Vars = {
      club: c.name, short: c.short, coach: c.coach ?? '', amount: fmtMoney(extra), pos_k: posNounKey(pos),
    }
    const k = c.coach ? 'news.rivalBacked' : 'news.rivalBackedBoard'
    state.news.push({
      id: state.nextId++, week: 1, season: state.season, type: 'transfer', read: false,
      subject: tIn('en', `${k}Subj`, v), body: tIn('en', k, v), k, v,
    })
  }
  if (clubs.length) state.rivalPush = { season: state.season, clubs }
}

/** The backed clubs spend it: up to two men at the position that beat them,
 *  and one bid for the manager's own man there. Summer window only, and the
 *  bid only while the week it lands in is still a window week. */
export function rivalPushWeek(state: GameState): void {
  const rp = state.rivalPush
  if (!rp) return
  if (rp.season !== state.season) { state.rivalPush = undefined; return }
  if (state.week > SUMMER_SHUT || !windowOpen(state.week)) return
  const user = state.clubs[state.userClubId]
  for (const e of rp.clubs) {
    const club = state.clubs[e.id]
    if (!club || isMyClub(state, e.id) || embargoed(state, e.id)) continue
    const key = `${state.seed}|${e.id}|${state.season}|${state.week}`
    // a bid for his man at that position, once, and only a real one
    if (!e.bid && user && !state.unemployed && windowOpen(nextWeek(state.week)) && rand(`rpbid|${key}`) < 0.35) {
      const his = user.players.map(id => state.players[id])
        .filter(p => p && !p.acad && !p.loanFrom && !p.retiring && p.pos === e.pos && p.ca >= 78 && !freeDeal(state, p))
        .sort((a, b) => b.ca - a.ca)[0]
      const dry = his && (his.joinedAt == null || absWeek(state.season, state.week) - his.joinedAt >= INK_WEEKS)
      if (his && dry && !state.offers.some(o => o.playerId === his.id && o.status === 'pending') && club.budget >= his.value) {
        e.bid = true
        const fee = Math.round((his.value * 1.3) / 10_000) * 10_000
        const offerId = state.nextId++
        state.offers.push({
          id: offerId, playerId: his.id, fromClubId: club.id, toClubId: user.id,
          fee, week: state.week, forUser: true, status: 'pending',
        })
        const v: Vars = { player: his.name, club: club.name, short: club.short, fee: fmtMoney(fee) }
        state.news.push({
          id: state.nextId++, week: state.week, season: state.season, type: 'transfer', read: false,
          subject: tIn('en', 'news.rivalPushBidSubj', v), body: tIn('en', 'news.rivalPushBid', v),
          k: 'news.rivalPushBid', v, playerId: his.id, offerId,
        })
      }
    }
    if (e.n >= 2 || rand(`rpbuy|${key}`) >= 0.5) continue
    if (seniorsOf(state, club) >= SQUAD_LIMIT) continue
    const theirBest = posStrength(state, club)[e.pos] ?? 0
    const target = Object.values(state.players).filter(p =>
      p.clubId && p.clubId !== club.id && !isMyClub(state, p.clubId) && p.pos === e.pos && !p.acad &&
      !p.onLoan && !p.loanFrom && !p.retiring && p.ca >= 74 && p.ca > theirBest &&
      !promisedElsewhere(state, p.id) && // (1.8.14) promised elsewhere; 1.8.15 agreed deals too
      (state.clubs[p.clubId]?.rep ?? 99) <= club.rep + 6 &&
      (p.joinedAt == null || absWeek(state.season, state.week) - p.joinedAt >= INK_WEEKS) &&
      askingPrice(state, p) <= club.budget)
      .sort((a, b) => b.ca - a.ca || a.id - b.id)[0]
    if (!target) continue
    e.n++
    executeTransfer(state, target, club.id, askingPrice(state, target))
  }
}

/** Migrate: keep only well-formed entries. */
export function migrateRivalBids(s: GameState): void {
  const ok = (b: unknown): b is RivalBid => {
    const x = b as RivalBid
    return !!x && typeof x === 'object' && Number.isFinite(x.playerId) && typeof x.clubId === 'string' &&
      typeof x.sellerId === 'string' && Number.isFinite(x.fee) && Number.isFinite(x.wage) &&
      Number.isFinite(x.week) && Number.isFinite(x.season)
  }
  if (s.rivalBids != null) {
    s.rivalBids = Array.isArray(s.rivalBids) ? s.rivalBids.filter(ok).slice(-20) : undefined
    if (s.rivalBids && !s.rivalBids.length) s.rivalBids = undefined
  }
  const rp = s.rivalPush as RivalPush | undefined
  if (rp != null) {
    const good = rp && typeof rp === 'object' && Number.isFinite(rp.season) && Array.isArray(rp.clubs)
    if (!good) s.rivalPush = undefined
    else {
      rp.clubs = rp.clubs.filter(c => c && typeof c.id === 'string' && typeof c.pos === 'string' && Number.isFinite(c.n)).slice(0, 3)
      if (!rp.clubs.length) s.rivalPush = undefined
    }
  }
}
