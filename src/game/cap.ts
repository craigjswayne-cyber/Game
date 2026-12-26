import { R2 } from './release2'
import { windowOpen } from './window'
import { userCap, userWageBudget } from './grants'
import { LEDGER_WEEKS, fmtMoney, fmtWage, type Club, type GameState, type Player } from './model'
import { t } from './i18n'

/**
 * ---- THE SALARY CAP (F6) ----
 *
 * The game already told the manager there was one. Designating a marquee player
 * said his wage "now sits outside the salary cap", the handbook explained how the
 * cap worked, and capBill() carefully excluded academy men and two marquee
 * players from a total that nothing ever compared against anything. The promise
 * was real and the rule was not.
 *
 * This is the rule.
 *
 * ---- why the number is measured, not written down ----
 *
 * The real Premier Division cap is a figure in pounds, and quoting it here would mean
 * nothing: this game's wage scale is its own, and a squad costs what the squad
 * costs. Measured at the start of a career, a Premier Division bill runs from £192k to
 * £316k a week. A cap of "£6.4m a season" would either be unreachable or
 * irrelevant, and which one would depend on data changes nobody would connect to
 * it later.
 *
 * So the cap is derived from the league it governs: a shade above the median club.
 * That gives it the shape a cap is supposed to have - most of the division has
 * room and the biggest spenders are pressed right up against it. It calibrates
 * itself for every division, including the ones nobody measured, and it survives
 * the squad data being updated.
 *
 * ---- but NOBODY STARTS IN BREACH ----
 *
 * This used to read "one or two are over on day one and have to do something about
 * it", and that was the deliberate intent. It is not any more, and the reason is a
 * measurement rather than a preference. On the 2025/26 data the median rule put the
 * Premier Division cap at £283k, and exactly one club was over it: Bath, at £292k, 103%.
 * Bath is one of the two clubs actually being played in this house. So a new
 * manager picked the most famous squad in the game and was refused every signing
 * from her first week, for a squad she inherited, before she had been told a cap
 * existed.
 *
 * That is the same trap the marquee designation below already avoids, and for the
 * same reason: a rule you are in breach of on arrival is not a decision, it is a
 * wall. So at world creation only, the cap is floored so the richest club in each
 * division starts at OPENING_HEADROOM of it - tight, no room to spend, one
 * departure away from comfort, but not blocked.
 *
 * It costs the cap about 5% of its bite for the whole save, because the cap never
 * falls. That is the price, it is known, and it buys a first season that punishes
 * ambition rather than inheritance. Every summer after this one uses the median
 * rule untouched, so the constraint tightens against wage inflation as designed.
 *
 * ---- and it never falls ----
 *
 * Wages inflate over a long career, so a cap fixed at its opening value would
 * quietly stop mattering by season ten. It is recomputed every summer from the
 * same rule and takes the higher of that and last year's figure, so it tracks the
 * sport upward and never drops a club into breach for something it did not do.
 */

/** A shade above the median club: most have room, the top of the league does not.
 *  1.145 from 1.16 (12 Dec 2026, owner): on the 2026-27 squads the Premiership's
 *  biggest spender sat at 94% of a cap at 1.16, with room the rule says the top
 *  of the league does not have (capprobe wants 95% or more). At 1.145 it is at
 *  95%. A small economy shift: every division's median-rule cap is about 1.3%
 *  lower, still floored so nobody opens in breach. 1.14 went further and left
 *  13 of 123 clubs over the line after five seasons (capprobe's limit 12);
 *  1.145 leaves 9 (6 at 1.16). */
export const CAP_OVER_MEDIAN = 1.145

/**
 * At world creation, the richest club in a division sits at most this far up its
 * cap. 0.98 is deliberately mean: no room to sign anybody, one wage off the line,
 * and every refusal it hands out is honest - but it is a squad to manage rather
 * than a breach to serve. See the header for what this costs and why.
 */
const OPENING_HEADROOM = 0.98

/** Two marquee men sit outside it, as they do in the real game. */
export const MARQUEE_SLOTS = 2

/** Breach it twice running and the board loses the transfer market for a year. */
const EMBARGO_SEASONS = 1

function median(ns: number[]): number {
  if (!ns.length) return 0
  const s = [...ns].sort((a, b) => a - b)
  const mid = Math.floor(s.length / 2)
  return s.length % 2 ? s[mid] : Math.round((s[mid - 1] + s[mid]) / 2)
}

/** the divisions where somebody is over the line as it stands (world creation:
 *  newgame.ts measures those again once every man is paid and placed) */
export function breachedLeagues(state: GameState): Set<string> {
  return new Set(Object.values(state.clubs)
    .filter(c => c.leagueId && state.caps?.[c.leagueId] != null && capBill(state, c) > state.caps[c.leagueId]!)
    .map(c => c.leagueId!))
}

/**
 * Work out this season's cap for every division and store it.
 *
 * Called at world creation and again each summer. Leagues with fewer than four
 * clubs get no cap: there is no meaningful median to take, and a cap nobody can
 * be measured against is worse than none. `only` limits it to those divisions.
 */
export function refreshCaps(state: GameState, includeUser = false, only?: Set<string>) {
  state.caps ??= {}
  // Every AI club names its two marquee men before the cap is measured, because
  // that is what a club does: the allowance exists to keep the star you could not
  // otherwise afford, and no board leaves it unused. Without this, a fifth of the
  // world sat in breach on day one purely for not having filled in the form, and
  // the summer audit would have fined and embargoed twenty-two clubs a season.
  // The manager picks his own two - his slots are never touched here.
  for (const c of Object.values(state.clubs)) {
    // `includeUser` is set once, at world creation: a manager inherits a squad
    // whose marquee designations are already lodged with the league, and starting
    // him in breach of a rule nobody had explained yet would be a trap rather
    // than a decision. From then on his two slots are his to move.
    if (c.id === state.userClubId && !includeUser) continue
    if (only && !only.has(c.leagueId ?? '')) continue
    const seniors = c.players
      .map(id => state.players[id])
      .filter(p => p && (!p.acad || p.demoted))  // a hand-demoted senior still counts - demotion is not a cap dodge
      .sort((a, b) => b.wage - a.wage)
    c.marquee = seniors.slice(0, MARQUEE_SLOTS).map(p => p.id)
  }
  const byLeague = new Map<string, number[]>()
  for (const c of Object.values(state.clubs)) {
    if (!c.leagueId || (only && !only.has(c.leagueId))) continue
    const bill = capBill(state, c)
    if (!Number.isFinite(bill)) continue
    const list = byLeague.get(c.leagueId) ?? []
    list.push(bill)
    byLeague.set(c.leagueId, list)
  }
  for (const [leagueId, bills] of byLeague) {
    if (bills.length < 4) continue
    let fresh = Math.round((median(bills) * CAP_OVER_MEDIAN) / 1_000) * 1_000
    // AT CREATION ONLY: lift the line clear of the division's biggest spender, so
    // no club begins the game in breach of a rule it has not yet been told about.
    // `includeUser` is the creation flag; every later summer keeps the median rule
    // exactly as it was.
    if (includeUser) {
      const top = Math.max(...bills)
      fresh = Math.max(fresh, Math.ceil((top / OPENING_HEADROOM) / 1_000) * 1_000)
    }
    // never downward: a club must not fall into breach because the league got
    // poorer around it
    state.caps[leagueId] = Math.max(state.caps[leagueId] ?? 0, fresh)
  }
}

interface CapPosition {
  /** the ceiling for this club's division, or null where the division has none */
  cap: number | null
  /** what the squad costs against it, marquee men and academy excluded */
  bill: number
  /** room left, negative when over */
  headroom: number
  over: boolean
  /** how close to the line, 0-1+, for a bar that can overfill */
  used: number
  marquee: number[]
  /** seasons of transfer embargo still to serve, 0 for none */
  embargo: number
}

export function capPosition(state: GameState, clubId: string): CapPosition {
  const club = state.clubs[clubId]
  // userCap is the till's one adjustment (v1.1.0): the Charter lifts the
  // user's ceiling for good, an injection's allowance rents bounded room for
  // the season. AI clubs pass through untouched - the law still applies to
  // them - and ai.ts's own capOf() calls the same function, so the Finances
  // bar and the negotiating table can never disagree about the ceiling.
  const cap = userCap(state, clubId, (club?.leagueId && state.caps?.[club.leagueId]) || null)
  const bill = club ? capBill(state, club) : 0
  const headroom = cap == null ? 0 : cap - bill
  return {
    cap,
    bill,
    headroom,
    over: cap != null && bill > cap,
    used: cap ? bill / cap : 0,
    marquee: (club?.marquee ?? []).slice(0, MARQUEE_SLOTS),
    embargo: Math.max(0, (club?.capEmbargoUntil ?? -1) - state.season + 1),
  }
}

/**
 * ---- THE MARQUEE LIST IS LODGED IN THE WINDOW (1.8.1) ----
 *
 * Naming a marquee man was free and instant, any week of the year, and the
 * summer audit reads the list as it stands in week 48. So the two slots could
 * sit on anybody all season and be moved onto the two biggest earners the
 * week before the auditors arrived, which is the whole cap dodged with two
 * taps. A club lodges its designations with the league while the transfer
 * window is open, the same weeks it registers its signings, and the list
 * stands until the window opens again. Naming a man at the negotiating table
 * is inside the window by construction, so that door is unchanged.
 */
export function marqueeOpen(state: GameState): boolean {
  // not in the close season: the summer window opens before the audit in
  // week 48, and a list that could move then is the dodge this closes
  return windowOpen(state.week) && state.week <= LEDGER_WEEKS
}

/** Name him, or take the designation away. False when the list is locked or
 *  both slots are taken. */
export function toggleMarquee(state: GameState, playerId: number): boolean {
  const club = state.clubs[state.userClubId]
  const p = state.players[playerId]
  if (!club || !p || p.clubId !== club.id || !marqueeOpen(state)) return false
  const list = club.marquee ?? []
  if (list.includes(playerId)) { club.marquee = list.filter(id => id !== playerId); return true }
  if (list.length >= MARQUEE_SLOTS || p.acad) return false
  club.marquee = [...list, playerId]
  return true
}

/** Put one man in another's marquee slot (1.9.14, player feedback: "I can't
 *  change my Marquee Players"). With both slots taken the only way was to
 *  find one of the two and remove him first, and nothing said so. The same
 *  rules as toggleMarquee: the window, the user's own senior, and the man
 *  going out must hold a slot. */
export function swapMarquee(state: GameState, outId: number, inId: number): boolean {
  const club = state.clubs[state.userClubId]
  const p = state.players[inId]
  if (!club || !p || p.clubId !== club.id || p.acad || !marqueeOpen(state)) return false
  const list = club.marquee ?? []
  if (!list.includes(outId) || list.includes(inId)) return false
  club.marquee = list.map(id => (id === outId ? inId : id))
  return true
}

/**
 * An AI club sells its way back under the line before the auditors arrive.
 *
 * This is what actually happens in a capped league, and without it the rule was
 * unfair in two directions at once. A fifth of the world starts above the median
 * spend, AI clubs never trim, and the cap never falls - so those clubs would have
 * been fined every summer for ever, and once the fine became an embargo they
 * would have been frozen out of the transfer market permanently. Meanwhile the
 * embargo only ever gated the manager's own deals, so the sanction bit him and
 * nobody else.
 *
 * Now the highest earners go, in order, until the bill fits. They leave as free
 * agents rather than vanishing, which is the point: every summer the cap puts
 * real players on the market for whoever has room for them. A squad is never cut
 * below a fieldable size, and only three men can go in one summer - beyond that
 * the club takes the fine, which is also true to life.
 */
/** Cap trimming never cuts a senior squad below this many. */
const CAP_FLOOR = 23
export function trimToCap(state: GameState, club: Club, most = 3) {
  const cap = club.leagueId ? state.caps?.[club.leagueId] : null
  if (typeof cap !== 'number' || cap <= 0) return
  const marquee = new Set((club.marquee ?? []).slice(0, MARQUEE_SLOTS))
  let released = 0
  while (released < most && capBill(state, club) > cap) {
    const seniors = club.players
      .map(id => state.players[id])
      // the men the bill counts (capBill, ai.ts): not the academy, not the two
      // marquees, and not a borrowed man, who goes home rather than being
      // released. A man out on loan IS on the bill (his club still pays him in
      // full), but he is somebody else's first-team player until the summer,
      // so he is not the one a club lets go to get under the line (CAP-LOAN-01)
      .filter(p => p && !(p.acad && !p.demoted) && !marquee.has(p.id) && !p.loanFrom && !p.onLoan)
      .sort((a, b) => b.wage - a.wage)
    // the floor is a fieldable SENIOR squad. `club.players.length <= 30` counted
    // the academy, and with twenty-seven academy men on every list it never
    // fired: the only brake was the three-a-summer cap (CAP-01, 1.6.5)
    const seniorCount = club.players.filter(id => { const p = state.players[id]; return p && !(p.acad && !p.demoted) }).length
    if (seniorCount <= CAP_FLOOR || !seniors.length) break
    // NOT THE STARS FIRST (release2 eliteFreeAgents; QA M6): the highest
    // earner went whoever he was, which put men rated 85 to 92 into the pool
    // every summer. A board under the cap lets the dearest man outside its
    // best eight go, and a top man only when nobody else is left to cut.
    const best8 = R2.eliteFreeAgents ? new Set(seniors.slice().sort((a, b) => b.ca - a.ca).slice(0, 8).map(p => p.id)) : null
    const going = (best8 && seniors.find(p => !best8.has(p.id))) || seniors[0]
    club.players = club.players.filter(id => id !== going.id)
    club.tactic.lineup = club.tactic.lineup.map(id => (id === going.id ? null : id))
    if (club.captain === going.id) club.captain = null
    if (club.vice === going.id) club.vice = null
    going.clubId = null
    going.transferListed = false
    released++
  }
}

/**
 * The summer audit. Anyone over the cap answers for it.
 *
 * A first breach is a fine and a cold boardroom. A second in a row costs the
 * transfer market for a season, which is the sanction that actually changes how
 * the next year is played - a fine is only money, and a club over the cap
 * generally has some.
 */
export function auditCaps(state: GameState) {
  for (const club of Object.values(state.clubs)) {
    if (club.id !== state.userClubId) trimToCap(state, club)
    const pos = capPosition(state, club.id)
    if (pos.cap == null) continue
    if (!pos.over) { club.capBreaches = 0; continue }

    const over = pos.bill - pos.cap
    club.capBreaches = (club.capBreaches ?? 0) + 1
    const repeat = club.capBreaches >= 2
    // three weeks of the overspend, which scales with how far over they went
    const fine = Math.round(over * 3)
    club.balance -= fine
    if (repeat) club.capEmbargoUntil = state.season + EMBARGO_SEASONS

    if (club.id !== state.userClubId) continue
    // THE BOARD'S ANGER SCALES WITH THE BREACH. A flat seven points read the
    // same for a pound over as for a fifth of the cap (release audit, 1.5.0):
    // now a point per percent over, at least one, at most ten, and double for
    // a repeat. A 7% breach lands where the flat figure used to.
    const pct = pos.cap > 0 ? (over / pos.cap) * 100 : 100
    const hit = Math.min(10, Math.max(1, Math.round(pct)))
    club.boardConfidence = Math.max(0, club.boardConfidence - (repeat ? hit * 2 : hit))
    state.news.push({
      id: state.nextId++, week: state.week, season: state.season, type: 'board', read: false,
      subject: repeat ? `Salary cap: transfer embargo` : `Salary cap: the club is fined`,
      body: repeat
        ? `A second breach in two seasons. The league fine ${club.name} ${fmtMoney(fine)} and impose a transfer embargo for next season: no signings, in or out of the window, until the wage bill is back inside ${fmtWage(pos.cap)}/wk. The board are furious, and they are right to be. Bring the bill down or the sanction repeats.`
        : `${club.name} finished the season ${fmtWage(over)}/wk over the ${fmtWage(pos.cap)}/wk salary cap. The league fine the club ${fmtMoney(fine)} and put it on notice: breach it again next season and the punishment is a transfer embargo. Two men can be named marquee and taken out of the calculation, and academy players never counted.`,
      k: repeat ? 'news.capEmbargo' : 'news.capFine',
      v: { club: club.name, fine: fmtMoney(fine), cap: fmtMoney(pos.cap ?? 0), over: fmtMoney(over) },
    })
  }
}

/** Plain words for the cap bar, so the number is never on its own. */
export function capWord(pos: CapPosition): string {
  if (pos.cap == null) return t('finances.capNoCap')
  if (pos.embargo > 0) return t('finances.capEmbargo')
  if (pos.over) return t('finances.capOver', { amount: fmtMoney(-pos.headroom) })
  if (pos.used > 0.96) return t('finances.capRightUp')
  if (pos.used > 0.85) return t('finances.capRoomLeft', { amount: fmtMoney(pos.headroom) })
  return t('finances.capClear', { amount: fmtMoney(pos.headroom) })
}

/**
 * ---- THE MULTI-YEAR ROSTER GRID (F10) ----
 *
 * How many men will still be here in three summers, and in which shirts? The
 * squad screen answers it a player at a time, which is the wrong shape for the
 * question: nobody plans a front row by scrolling a list of expiry years.
 *
 * This is the answer as a grid - positions down, seasons across, one number in
 * each cell - so a hole two years out is visible before it becomes a crisis.
 */
/** Each unit with the bodies it needs to field a matchday squad without a
 *  shoehorn. The need lives on the row itself: it was a second table keyed on
 *  the English names ('Front row') and looked up by the translation key, so
 *  no lookup ever matched and every unit fell back to 4 (1.8.1). */
const ROSTER_GROUPS: { label: string; pos: string[]; need: number }[] = [
  { label: 'finances.unitFrontRow', pos: ['LP', 'HK', 'TP'], need: 6 },
  { label: 'finances.unitBackFive', pos: ['LK', 'FL', 'N8'], need: 8 },
  { label: 'finances.unitHalves', pos: ['SH', 'FH'], need: 4 },
  { label: 'finances.unitMidfield', pos: ['CE'], need: 3 },
  { label: 'finances.unitBackThree', pos: ['WG', 'FB'], need: 5 },
]

interface RosterCell {
  /** men under contract for that season */
  count: number
  /** the thinnest a unit should ever be, for colouring */
  need: number
}

/**
 * Contract cover by unit for this season and the next three.
 *
 * A player counts for a season if his deal runs to the end of it or beyond.
 * Academy men are counted: they are exactly who fills a hole three years out.
 */
export function rosterGrid(state: GameState, clubId: string): { seasons: number[]; rows: { label: string; need: number; cells: RosterCell[] }[] } {
  const club = state.clubs[clubId]
  const seasons = [0, 1, 2, 3].map(n => state.season + n)
  const squad = (club?.players ?? []).map(id => state.players[id]).filter(Boolean)
  const rows = ROSTER_GROUPS.map(g => {
    const need = g.need
    const cells = seasons.map(season => ({
      need,
      count: squad.filter(p => g.pos.includes(p.pos) && p.contractEnds >= season).length,
    }))
    return { label: g.label, need, cells }
  })
  return { seasons, rows }
}

/** The club's own view of whether it is short anywhere in the next three summers. */
export function rosterWarnings(state: GameState, clubId: string): string[] {
  const { seasons, rows } = rosterGrid(state, clubId)
  const out: string[] = []
  for (const row of rows) {
    for (let i = 1; i < row.cells.length; i++) {
      const cell = row.cells[i]
      if (cell.count >= cell.need) continue
      out.push(t('finances.rosterWarn', { unit: t(row.label), count: cell.count, year: String(2026 + seasons[i]), need: cell.need }))
      break // one warning per unit, at the first summer it bites
    }
  }
  return out
}

/** THE UNITS SHORT NEXT SEASON (1.9.14). The Squad Cover table left the
 *  screen (owner: "hide this from the user ... worth keeping in background to
 *  provide inbox messages"); the club writes instead, twice a season, when a
 *  unit has fewer men under contract for next season than it needs. */
export function lightNextSeason(state: GameState, clubId: string): { label: string; count: number; need: number }[] {
  const { rows } = rosterGrid(state, clubId)
  return rows.filter(r => r.cells[1] && r.cells[1].count < r.cells[1].need)
    .map(r => ({ label: r.label, count: r.cells[1].count, need: r.cells[1].need }))
}

/** Used by the probe and by any caller that wants the raw bill for a club. */
export function billOf(state: GameState, club: Club): number {
  return capBill(state, club)
}


// capWage and capBill moved here from ai.ts (which re-exports them), so that
// this module no longer imports ai back: ai imports MARQUEE_SLOTS from here.

/** What one man costs against the cap, or 0 where he sits outside it. The
 *  single reading capBill sums and every "replacing" figure must match. */
export function capWage(_state: GameState, club: { marquee?: number[] }, p: Player | undefined): number {
  if (!p) return 0
  if ((club.marquee ?? []).slice(0, MARQUEE_SLOTS).includes(p.id)) return 0
  // Academy men sit outside the senior cap, as they do in the real game: a
  // club is not punished for developing its own. It also matters mechanically
  // now the academy is 27 strong rather than four - counting them would have
  // put every club in the world over the cap overnight.
  // a hand-demoted senior still counts (v1.1.18): demotion moves a man to
  // the academy LIST, not out of the wage bill - or the button is a cap dodge
  if (p.acad && !p.demoted) return 0
  // ...and an academy man lent between AI clubs is still an academy man
  // (ailoans.ts: he plays as a senior at the borrower, flag held in loanAcad)
  if (p.loanAcad) return 0
  // a medical joker's wage is outside the cap while he covers (joker.ts):
  // the club still pays him, the cap just does not count him
  if (p.joker != null) return 0
  // A BORROWED MAN COUNTS AT WHAT THE CLUB PAYS HIM (1.8.1). The weekly
  // ledger charges a loan-in at his share of the wage (season.ts), and the
  // cap counted all of it, so the share the parent carried was on nobody's
  // books but this club's. A man out on loan is still paid in full from here
  // and still counts in full.
  if (p.loanFrom) return Math.round(p.wage * (p.loanShare ?? 0.5))
  return p.wage
}

/**
 * WAGE ROOM, COUNTED THE WAY THE RULE COUNTS IT (1.9.19, player report: "the
 * weekly wage limit set by the board is in the red by 3.8k").
 *
 * Every check that can refuse a signing, a loan or a renewal measures the
 * wage budget against capBill: seniors only, marquee men and medical jokers
 * outside it. Four screens measured it against the whole payroll instead,
 * academy and marquee wages included (the Finances headroom row, the
 * Transfers chip, the desk's money line and the scout's shortlist), so a club
 * could read thousands in the red while the rule still had room, and a
 * manager who named a marquee man saw nothing move. One reading now.
 */
export function wageRoom(state: GameState, club: Club): number {
  return userWageBudget(state, club) - capBill(state, club)
}

/** The wage bill that counts against the cap - marquee men sit outside it. */
export function capBill(state: GameState, club: { players: number[]; marquee?: number[] }): number {
  return club.players.reduce((s, id) => s + capWage(state, club, state.players[id]), 0)
}
