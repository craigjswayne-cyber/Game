import { freeAgentPoolWeek } from './fapool'
import { softCeilings } from './ageing'
import type { RawClub, RawPlayer } from '../data/types'
import { migrateStyles } from './styles'
import { breachedLeagues, refreshCaps } from './cap'
import { DECEASED, GONE, verifiedClub } from '../data/verified'
import { extraPlayers } from '../data/additions'
import { prospectsFor } from '../data/prospects'
import { PREM_A } from '../data/leagues/prem_a'
import { PREM_B } from '../data/leagues/prem_b'
import { TOP14_A } from '../data/leagues/top14_a'
import { TOP14_B } from '../data/leagues/top14_b'
import { URC_A } from '../data/leagues/urc_a'
import { URC_B } from '../data/leagues/urc_b'
import { SRP_A } from '../data/leagues/srp_a'
import { SRP_B } from '../data/leagues/srp_b'
import { CHAMP } from '../data/leagues/champ'
import { PROD2 } from '../data/leagues/prod2'
import { JL1 } from '../data/leagues/jl1'
import { MRC } from '../data/leagues/mrc'
import { NATL1 } from '../data/leagues/natl1'
import { CYMRU } from '../data/leagues/cymru'
import { W_PWR } from '../data/leagues/w_pwr'
import { W_PAC } from '../data/leagues/w_pac'
import { W_E1 } from '../data/leagues/w_e1'
import { W_CELT } from '../data/leagues/w_celt'
import { W_E2 } from '../data/leagues/w_e2'
import { W_CHAMP } from '../data/leagues/w_champ'
import { W, type Gender, staffGender } from './gender'
import { INTL_2026 } from '../data/intl2026'
import type { Club, GameState, MgrOrigin, NewsItem, Player, Pos } from './model'
import { buildPlayer, playerValue, resetIds , repriceAcademies, peekPid } from './attributes'
import { clubSurnames, regenName } from './nations'
import { inheritStaff } from './staff'
import { seedPhilosophies } from './philosophy'
import { defaultBriefs, splitFor } from './bench'
import { seedDeals } from './commercial'
import { clamp } from './rng'
import { assistantJudgement, autoSelect } from './matchEngine'
import { repairSheet } from './match/selection'
import { buildChampionsCup, buildInternationals, buildWomensInternationals, buildLeague, schedulePreseason, buildWomensContinentalCup, buildMrcCup } from './schedule'
import { punditPredictions } from './gossip'
import { POS_ORDER, WEEK_BASIS, CHEM_SLOTS, RELEGATES, chemKey, fmtMoney, initFacilities, isWorldCupSeason, worldCupSeasonFor } from './model'
import { seedKnowledge } from './scout'
import { ensureCaptains } from './analysis'
import { CLUB_CAPTAINS, CLUB_VICES, sameName } from '../data/captains'
import { pickObjectives } from './objectives'
import { hashString, mulberry32 } from './rng'
import { ACAD_SHAPE, ACADEMY_SIZE, acadQuality, ensureAcademyLeague } from './academy'
import { t, tIn } from './i18n'
import { SQUAD_LIMIT, askingPrice, seniorsOf } from './transferRules'
import { boardAimNow } from './chairman'
import { startProChallenge, type ProChallengeId } from './prochallenge'
import { markStars, starFloor, starWage } from './stars'
import { applyStartingCondition } from './formtraits'
import { R2 } from './release2'

export interface Challenge {
  id: string
  clubId: string
  title: string
  desc: string
  /** which game it belongs to; absent means the men's, where they all began */
  gender?: Gender
}

export const CHALLENGES: Challenge[] = [
  {
    id: 'sapiac', clubId: 'montauban', title: 'challenges.sapiac',
    desc: 'challenges.sapiacDesc',
  },
  {
    id: 'redbull', clubId: 'newcastle', title: 'challenges.redbull',
    desc: 'challenges.redbullDesc',
  },
  {
    id: 'dynasty', clubId: 'munster', title: 'challenges.dynasty',
    desc: 'challenges.dynastyDesc',
  },
  {
    id: 'pirates', clubId: 'pirates', title: 'challenges.pirates',
    desc: 'challenges.piratesDesc',
  },
  // ---- and four for the women's game (v1.5.6) ----
  //
  // The same four shapes as the men's, hung on what has actually happened in
  // the women's club game rather than on invented history: a side that has won
  // three in a row and a challenger who lost a final to them, a club licensed
  // into the top flight with money and no trophies, a club that finished last
  // in a division with nothing to be relegated to, and a club that was second
  // in the country and then passed over when the top flight picked its members.
  // The research and what could and could not be verified is in
  // docs/womens-challenges.md.
  {
    // Saracens rather than Bristol (v1.5.6): the run is a Gloucester story, and
    // the club with the history of stopping people is the one worth handing it
    // to. Renamed to Stop the Circus in 1.5.8 (owner) - what a side on a run of
    // three actually becomes is a travelling show, and beating them once is not
    // the same as ending it, which is why the win condition grew a second half.
    //
    // THE ID STAYS 'threepeat' ON PURPOSE. It is written into every save that
    // has ever started this challenge and into challengesDone on every save
    // that has finished it, and renaming it would mean a migration that buys
    // nothing: no player ever sees the string. Same reasoning as Player.tours
    // keeping its old name in model.ts.
    id: 'threepeat', clubId: W + 'saracens', gender: 'w',
    title: 'challenges.circus', desc: 'challenges.circusDesc',
  },
  {
    id: 'ealing', clubId: W + 'trailfinders', gender: 'w',
    title: 'challenges.ealing', desc: 'challenges.ealingDesc',
  },
  {
    id: 'licence', clubId: W + 'sale', gender: 'w',
    title: 'challenges.licence', desc: 'challenges.licenceDesc',
  },
  {
    id: 'grudge', clubId: W + 'lichfield', gender: 'w',
    title: 'challenges.grudge', desc: 'challenges.grudgeDesc',
  },
]

/** The four for one game or the other. Every challenge is pinned to a club, and
 *  a men's club does not exist in the women's world: rendering the men's four
 *  in a women's wizard drew four crestless cards that took the manager to a
 *  league index of -1. The wizard asks this rather than the list. */
export function challengesFor(gender: Gender): Challenge[] {
  return CHALLENGES.filter(c => (c.gender ?? 'm') === gender)
}

interface LeagueDef {
  id: string
  name: string
  short: string
  double: boolean
  playoffTeams: number
  clubs: RawClub[]
  /** regional shields for the 18-round format (schedule.ts, 1.6.4) */
  shields?: string[][]
}

/** The press verdict on a club, judged INSIDE its own league (user, scanning
 *  English National One: "they all say relegation zone"). The old label read
 *  absolute reputation on a scale calibrated for the Premier Division, so a whole
 *  lower division wore the same bottom tag - in a league with no relegation
 *  and no playoffs, both words it used were impossible. A club is favourites
 *  or written off relative to the teams it actually plays, and the words only
 *  promise what its league really has. */
export function mediaVerdict(club: { id: string }, league: LeagueDef): string {
  const order = [...league.clubs].sort((a, b) => b.rep - a.rep)
  const i = Math.max(0, order.findIndex(c => c.id === club.id))
  const n = order.length
  const quarter = Math.max(2, Math.ceil(n / 4))
  if (i === 0) return t('verdict.titleFavourites')
  if (i < quarter) return t(league.playoffTeams > 0 ? 'verdict.playoffContenders' : 'verdict.promotionChasers')
  if (i < Math.ceil(n / 2)) return t('verdict.darkHorses')
  if (i < n - quarter) return t('verdict.midTable')
  return t(RELEGATES.includes(league.id) ? 'verdict.relegationZone' : 'verdict.writtenOff')
}

/**
 * The competitions of ONE world.
 *
 * `g` defaults to 'm' so that every call site written before v1.5 - and every
 * men's career ever saved - gets exactly the world it always got. The three
 * places that must pass it are the ones that rebuild a world from a save:
 * newGame, save.ts's league repair, and the season rollover. A women's career
 * that reached any of those with the default would have men's clubs injected
 * into it, which is the one failure this whole design exists to make
 * impossible; scripts/genderprobe.ts drives all three and checks.
 */
export const LEAGUE_DEFS: (g?: Gender) => LeagueDef[] = (g = 'm') =>
  g === 'w' ? W_LEAGUE_DEFS() : M_LEAGUE_DEFS()

/** The women's game: England, and the southern hemisphere.
 *
 *  NAMED EXPLICITLY, never as the default. The owner's rule: "Never treat men's
 *  competitions as the default baseline. Always use explicit identifiers for
 *  both." These carried the men's names verbatim - a women's career played in
 *  something called simply the English Premier Division - which reads as though
 *  the men's game is the real one and this is a variant of it. The men's names
 *  are untouched: fifty-two browser harnesses select on them, and they are
 *  already explicit by being the only ones in their world.
 *
 *  AND FICTIONALISED, like everything else the game ships. Four of these were
 *  the real competitions' real names: Élite 1 and Élite 2 are exactly what the
 *  French women's divisions are called, and the Celtic Challenge and the
 *  Pacific Four Series are exactly what those two are called. The men's
 *  database renamed every competition it carries - Top 14 became French Elite
 *  14, the Six Nations the Northern Championship, the Champions Cup the
 *  Continental Cup - and the women's competitions had escaped that pass simply
 *  because they arrived after it. Generic tier and geography vocabulary stays;
 *  the competition's actual name does not. scripts/ipprobe.mjs now holds the
 *  four so they cannot come back.
 *
 *  The Pacific competition is Super Rugby Aupiki and Super W in one table, the
 *  way the men's Pacific Championship already puts New Zealand, Australia and
 *  Fiji in one - the owner asked for "Aus & Nz" together. Nine clubs each, so
 *  neither league is thinner than the other. */
const W_LEAGUE_DEFS: () => LeagueDef[] = () => [
  { id: W + 'pwr', name: "English Women's Premier Division", short: 'Premier', double: true, playoffTeams: 4, clubs: W_PWR },
  { id: W + 'pac', name: "Women's Pacific Championship", short: 'Pacific', double: true, playoffTeams: 4, clubs: W_PAC },
  { id: W + 'e1', name: "French Women's Division 1", short: 'Division 1', double: true, playoffTeams: 6, clubs: W_E1 },
  // Six clubs in a double round robin: ten rounds, home and away, then a
  // two-club final.
  { id: W + 'celt', name: 'Celtic Provinces Cup', short: 'Celtic', double: true, playoffTeams: 2, clubs: W_CELT },
  // Championship North 1 and South 1 as one table, at the owner's request.
  // Twenty clubs play each other once: nineteen rounds fits the season where a
  // double round robin at thirty-eight plainly would not.
  { id: W + 'champ', name: "English Women's Championship", short: 'Championship', double: false, playoffTeams: 4, clubs: W_CHAMP },
  { id: W + 'e2', name: "French Women's Division 2", short: 'Division 2', double: true, playoffTeams: 4, clubs: W_E2 },
]

const M_LEAGUE_DEFS: () => LeagueDef[] = () => [
  { id: 'prem', name: 'English Premier Division', short: 'Premier', double: true, playoffTeams: 4, clubs: [...PREM_A, ...PREM_B] },
  { id: 'top14', name: 'French Elite 14', short: 'Elite 14', double: true, playoffTeams: 6, clubs: [...TOP14_A, ...TOP14_B] },
  // 18 rounds from 1.6.4: four regional shields play each other home and away
  // and meet everyone else once (schedule.ts shieldRoundRobin), which is the
  // real format rather than the single round robin it shipped with
  { id: 'urc', name: 'United Provinces Championship', short: 'UPC', double: false, playoffTeams: 8, clubs: [...URC_A, ...URC_B],
    shields: [['leinster', 'munster', 'ulster', 'connacht'], ['cardiff', 'ospreys', 'scarlets', 'dragons'], ['glasgow', 'edinburgh', 'benetton', 'zebre'], ['bulls', 'stormers', 'sharks', 'lions']] },
  { id: 'srp', name: 'Pacific Championship', short: 'Pacific', double: true, playoffTeams: 6, clubs: [...SRP_A, ...SRP_B] },
  { id: 'champ', name: 'English Championship', short: 'Championship', double: true, playoffTeams: 4, clubs: CHAMP },
  { id: 'prod2', name: 'French Elite 2', short: 'Elite 2', double: true, playoffTeams: 6, clubs: PROD2 },
  { id: 'jl1', name: 'Japan Division One', short: 'Japan D1', double: true, playoffTeams: 4, clubs: JL1 },
  { id: 'natl1', name: 'English National One', short: 'National 1', double: true, playoffTeams: 0, clubs: NATL1 },
  // the Welsh ten under the regions (1.9.19, data/leagues/cymru.ts): home and
  // away, eighteen rounds, then the top four
  { id: 'cymru', name: 'Welsh Super Division', short: 'Welsh Super', double: true, playoffTeams: 4, clubs: CYMRU },
  // LAST, so the leagues before it build exactly as they did (owner, 1.7.3:
  // "add USA MLR - call it Major Rugby Competition"). Six clubs, home and
  // away, the top four into semi-finals and a final, as the real league ran
  // 2026. Spread over the whole season like every other men's league, by the
  // owner's choice: the real one plays March to June, and a manager there
  // would otherwise wait from August to February for a match.
  { id: 'mrc', name: 'Major Rugby Competition', short: 'MRC', double: true, playoffTeams: 4, clubs: MRC },
]

/**
 * SEASON ONE IS THE ONLY SEASON THE WOMEN'S GAME IS POOR.
 *
 * Club budgets are hand-written in the data files for the opening season and
 * recomputed every summer after that, in rollover.ts, from reputation:
 *
 *     club.budget = max(200k, rep * 45_000 + max(0, balance) * 0.15)
 *
 * That formula is blind to which world it is in, and the two worlds have
 * almost the same reputations - a median of 72 against 65. So from season two
 * a women's club is handed about £2.9m, against a men's club's £3.2m, and the
 * money is at parity for the rest of the save.
 *
 * Season one was not. The hand-written women's figures run £41k to £380k, a
 * median of £140k, so a women's career opened on FIVE PER CENT of the steady
 * state it would jump to at the first rollover - where a men's career opens on
 * forty. One season of a market nobody could trade in, then abruptly rich.
 *
 * The owner's call, and it decides this rather than realism: "the financial
 * side should match up to the mens side even if in real life that isnt the
 * case but it preserves the challenge of the game."
 *
 * Nine put the women's opening median at £1.26m against the men's £1.30m, and
 * keeps the shape of the data - the spread between a rich club and a poor one
 * is preserved exactly, every figure simply carries the same multiplier. The
 * ceiling stays a little below the men's (£3.4m against £6.5m), which is the
 * one distinction worth keeping: no women's club is Toulouse.
 *
 * 8.5 SINCE 1.9.2. The 2026-27 line-ups added six men's lower-tier clubs
 * (Championship and National One to 14, Pro D2 to 16), which pulled the men's
 * opening median from £1.30m to £1.00m with no women's club changing; at nine
 * the women's world opened on 126% of the men's (econparity: within a
 * fifth). 8.5 is the smallest step back inside the owner's parity rule.
 */
export const W_OPENING_MONEY = 8.5
export function openingBudget(raw: number, leagueId: string): number {
  return leagueId.startsWith(W) ? Math.round(raw * W_OPENING_MONEY) : raw
}

/**
 * THE AIM THE WIZARD SHOWS IS THE AIM THE BOARD SETS (QA audit MAJ-3, 16 Dec
 * 2026). It was read off a sketch of the world with no players in it, so the
 * board's squad-rank rung (chairman.ts demandedFinish, 1.9.21) never applied
 * and the summary said "Win the title" while the welcome letter, Home and the
 * Finances page, reading the real squads, said "finish in the top seven"
 * (Northampton; five of six Premier clubs differed on one seed). The wizard
 * now builds the career it is about to start, on the same seed and with the
 * same choices (newGame is deterministic on them, and a Pro challenge is laid
 * over it as start() lays it), and asks demandedFinish of that. The player id
 * counter newGame resets is put back, so a career open in memory is untouched.
 */
export function wizardAim(clubId: string, seed: number, opts: {
  challengeId?: string; gender?: Gender; mgrGender?: Gender; proId?: ProChallengeId
} = {}): string {
  const keep = peekPid()
  try {
    const g = newGame(clubId, 'Wizard', seed, opts.challengeId, 'coach', opts.gender ?? 'm', opts.mgrGender ?? 'm')
    if (opts.proId) startProChallenge(g, opts.proId)
    return boardAimNow(g).text
  } finally {
    resetIds(keep)
  }
}

/** After something reshapes the squad before a ball is kicked (a Pro
 *  challenge's fire sale), the two opening letters that quote the board's aim
 *  are brought up to date, so they say what Home says (QA audit MAJ-3). */
export function restampOpeningAim(state: GameState): void {
  const aim = boardAimNow(state).text
  for (const n of state.news) {
    if (n.season !== 0 || n.week !== 1 || !n.v) continue
    const v = n.v as Record<string, string | number>
    const field = n.k === 'news.appoint' || n.k === 'news.appointChallenge' ? 'expect_k' : n.k === 'news.squadRead' ? 'aim_k' : null
    if (!field || v[field] === aim) continue
    const was = typeof v[field] === 'string' ? tIn('en', v[field] as string) : ''
    v[field] = aim
    if (was && n.body) n.body = n.body.replace(was, tIn('en', aim))
  }
}

/**
 * Every club's raw senior squad as the world builder will actually build it:
 * relocations from verified.ts applied, checked departures dropped, hand-added
 * players appended, and a man listed twice built once.
 *
 * Its own function so the new-game wizard reads the same squads the career
 * gets. The wizard used to read the league files directly, which are a window
 * behind on transfers, and named Tomos Williams as Gloucester's star player
 * after he had signed for Saracens (owner, 18 Oct 2026). Iterates the defs in
 * their own order, because which listing of a double-listed man survives is
 * decided by that order and the world fingerprint depends on it.
 */
export function resolveSquads(defs: LeagueDef[]): Map<string, RawPlayer[]> {
  // A player the squad files place at the wrong club is moved to the right one,
  // carrying the entry that was authored for him. Collected in a pre-pass so
  // the result does not depend on league order, which is the whole bug.
  const relocate = new Map<string, RawPlayer[]>()
  const clubIds = new Set(defs.flatMap(d => d.clubs.map(c => c.id)))
  for (const def of defs) {
    for (const rc of def.clubs) {
      for (const rp of rc.players) {
        const to = verifiedClub(rp.name, rc.id)
        if (!to || to === rc.id || !clubIds.has(to) || DECEASED.has(rp.name.toLowerCase())) continue
        const list = relocate.get(to) ?? []
        // his old club may list him twice over; he only signs for one of them
        if (!list.some(x => x.name === rp.name)) list.push(rp)
        relocate.set(to, list)
      }
    }
  }
  /** Real men already placed, by lowercased name. A list per name, because a
   *  name can belong to two different players - see the dedup below. */
  const seenMen = new Map<string, { pos: string; age: number }[]>()
  const out = new Map<string, RawPlayer[]>()
  for (const def of defs) {
    for (const rc of def.clubs) {
      const squad = [...rc.players]
      // men who really play here but are listed elsewhere in the files
      for (const rp of relocate.get(rc.id) ?? []) {
        if (!squad.some(x => x.name === rp.name)) squad.push(rp)
      }
      // men who really play here and are in no file at all
      const handAdded = new Set<string>()
      for (const rp of extraPlayers(rc.id)) {
        if (!squad.some(x => x.name === rp.name)) { squad.push(rp); handAdded.add(rp.name) }
      }
      const kept: RawPlayer[] = []
      for (const rp of squad) {
        // he is checked, and this is not where he plays. A HAND-ADDED man is
        // exempt: additions.ts already places him at the club that needs him,
        // by hand, and the relocation table speaks for the league FILES. When
        // the 2026-27 window moved four Northampton men to new clubs, the
        // 2025-26 guide still said Northampton and quietly deleted all four.
        const to = handAdded.has(rp.name) ? null : verifiedClub(rp.name, rc.id)
        // a checked departure out of the world (released, retired, or signed
        // by a club the game does not model): the listing is not built at all
        if (to === GONE) continue
        // a man who has died is never built, whatever a file says (DECEASED)
        if (DECEASED.has(rp.name.toLowerCase())) continue
        if (to && clubIds.has(to) && to !== rc.id) continue
        // A SHARED NAME IS NOT THE SAME MAN, and keyed on the bare name this
        // deleted 24 real players from every world - a 26-year-old winger and a
        // 30-year-old lock both called Alex Hughes are two men, and only one of
        // them was reaching the pitch. scripts/dataaudit.ts had already worked
        // out the discrimination and says so in its own comments ("writing
        // either of them into verified.ts would DELETE A REAL PLAYER"), and the
        // scoped name@club pins in verified.ts exist for the same reason - then
        // this line dropped the second man anyway, twelve lines further down.
        //
        // Same rule as the audit: one man, if the shirt matches and the ages are
        // within a year of each other. A genuine double listing (a sabbatical,
        // a mid-window move recorded twice) still dedups; two different players
        // both get built.
        const key = rp.name.toLowerCase()
        const built = seenMen.get(key)
        if (built?.some(m => m.pos === rp.pos && Math.abs(m.age - rp.age) <= 1)) continue
        if (built) built.push({ pos: rp.pos, age: rp.age })
        else seenMen.set(key, [{ pos: rp.pos, age: rp.age }])
        kept.push(rp)
      }
      out.set(rc.id, kept)
    }
  }
  return out
}

/**
 * ---- SOMETHING ON THE LIST FROM DAY ONE (owner, 1.9.6) ----
 *
 * "When loading in the transfer window at the start of the game make sure
 * there are a few low level players on the transfer list." A new world had
 * nobody listed at all, so Listed only was an empty page until the AI clubs
 * began selling. Six fringe men go up for sale before the first week: one
 * per club, from the manager's own league, each one outside his club's
 * best 23, aged 20 to 33, rated between the manager's weakest man (less a
 * little) and the middle of his squad, the cheapest of those first, so the
 * list is a place to find cheap cover, not stars. Spread over six positions where the league allows.
 * The pick is a hash of the seed, not the world rng, so nothing else in the
 * new world moves.
 */
export const OPENERS = 6

export function listOpeners(state: GameState): void {
  const mine = state.clubs[state.userClubId]
  if (!mine) return
  const ours = mine.players.map(id => state.players[id]?.ca ?? 0).filter(c => c > 0).sort((a, b) => a - b)
  if (!ours.length) return
  const lo = ours[0] - 4, hi = ours[ours.length >> 1]
  const draw = (id: number) => mulberry32(hashString(`openlist|${state.seed}|${id}`))()
  const pool: Player[] = []
  for (const club of Object.values(state.clubs)) {
    if (club.id === state.userClubId || club.leagueId !== mine.leagueId) continue
    const fringe = club.players.map(id => state.players[id]).filter((p): p is Player => !!p)
      .sort((a, b) => b.ca - a.ca || a.id - b.id).slice(23)
    pool.push(...fringe.filter(p => p.age >= 20 && p.age <= 33 && p.ca >= lo && p.ca <= hi &&
      !p.injury && !p.onLoan && !p.loanFrom && !p.acad))
  }
  // the cheapest first, by the price he would be listed at (in steps of £50k,
  // the seed's hash inside a step), so a poor club finds men it can pay for
  const fee = new Map(pool.map(p => {
    p.transferListed = true
    const f = askingPrice(state, p)
    p.transferListed = false
    return [p.id, Math.floor(f / 50_000)] as const
  }))
  pool.sort((a, b) => fee.get(a.id)! - fee.get(b.id)! || draw(a.id) - draw(b.id) || a.id - b.id)
  const clubs = new Set<string>(), poss = new Set<Pos>()
  const take = (p: Player) => { p.transferListed = true; clubs.add(p.clubId!); poss.add(p.pos) }
  for (const p of pool) if (clubs.size < OPENERS && !clubs.has(p.clubId!) && !poss.has(p.pos)) take(p)
  // a small league may not have six positions to spread over
  for (const p of pool) if (clubs.size < OPENERS && !clubs.has(p.clubId!) && !p.transferListed) take(p)
}

/**
 * NO CLUB OPENS OVER THE REGISTRATION LIMIT (1.9.12).
 *
 * The squad sheets are real, and one of them is longer than the game's rule:
 * Sarries in the women's Premier Division open with 50 seniors against a limit
 * of 46 (owner's stats scan, 10 Nov 2026). Nothing checked, so whoever took
 * that job could not sign anybody until they had released four players, and
 * was never told why the squad was "full" on day one.
 *
 * A club over the limit sends its lowest-rated players of 21 and under to its
 * own academy, where they stay its players, until it fits. Only if that is not
 * enough do its lowest-rated seniors leave as free agents. No draw is taken,
 * and a club at or under the limit is not touched, so every other world opens
 * exactly as it did.
 */
/** ROOM TO SIGN (1.9.21): a new world opens a club two under the 46 where its
 *  youngest seniors allow it. The 2026-27 squad pages put five clubs (three
 *  in the Premiership, two in the URC) at exactly 46 on day one, so a manager
 *  there could sign nobody, not even a free agent, without first releasing a
 *  man. The room is made only the gentle way: under-22 seniors to the
 *  academy, lowest rated first, and never one whose shirt would drop below
 *  the matchday minimum. Nobody is released for it; the hard limit (46) is
 *  still met first, exactly as before. The rollover still holds AI clubs to
 *  46. */
export const OPEN_ROOM = 2
const SHIRT_MIN: Partial<Record<Pos, number>> = { LP: 2, HK: 2, TP: 2, LK: 3, FL: 3, N8: 1, SH: 2, FH: 2, CE: 3, WG: 3, FB: 1 }
function trimToLimit(state: GameState): void {
  for (const club of Object.values(state.clubs)) {
    const drop = (id: number) => { club.tactic.lineup = club.tactic.lineup.map(x => (x === id ? null : x)) }
    const seniorsByCa = () => club.players.map(id => state.players[id])
      .filter(p => p && !p.acad)
      .sort((a, b) => a.ca - b.ca || b.id - a.id)
    let over = seniorsOf(state, club) - SQUAD_LIMIT
    if (over > 0) {
      const seniors = seniorsByCa()
      for (const p of seniors) {
        if (over <= 0) break
        if (p.age > 21) continue
        p.acad = true
        drop(p.id)
        over--
      }
      for (const p of seniors) {
        if (over <= 0) break
        if (p.acad) continue
        club.players = club.players.filter(id => id !== p.id)
        drop(p.id)
        p.clubId = null
        over--
      }
    }
    // the room: two more of the youngest, where the shirts can spare them
    let room = seniorsOf(state, club) - (SQUAD_LIMIT - OPEN_ROOM)
    if (room <= 0) continue
    const seniors = seniorsByCa()
    const count = (pos: Pos) => seniors.filter(q => !q.acad && q.pos === pos).length
    for (const p of seniors) {
      if (room <= 0) break
      if (p.age > 21 || count(p.pos) <= (SHIRT_MIN[p.pos] ?? 0)) continue
      p.acad = true
      drop(p.id)
      room--
    }
  }
}

/** How many senior free agents a new world opens with. */
export const START_FREE_AGENTS = 33

/**
 * THE CEILING ON A FREE AGENT AT THE START (1.9.21). Owner, 1.9.16: some
 * free agents at the start, but AVERAGE ones. The average senior's rating in
 * the manager's own league, rounded down: the level he is judged at. An
 * unemployed start (no club) reads the strongest league of his world's
 * gender at its own average, which is where the free agents' best band
 * already sat.
 */
export function startFaCap(state: GameState): number {
  const league = state.clubs[state.userClubId]?.leagueId
  const clubs = Object.values(state.clubs).filter(c => (league ? c.leagueId === league : true))
  let sum = 0, n = 0
  for (const c of clubs) {
    for (const id of c.players) {
      const p = state.players[id]
      if (p && !p.acad) { sum += p.ca; n++ }
    }
  }
  return n ? Math.floor(sum / n) : 70
}

/**
 * NO STAR OPENS WITHOUT A CLUB (1.9.21, feedback 8 Dec: an England fly-half
 * was a free agent in season one). Three doors put a man in the pool at the
 * start: the generated free agents above (now capped), a data row a club's
 * own list leaves out (RawPlayer.released: Bristol's women carry five, one
 * of them rated 78), and a row whose club is missing from the world. The
 * last two are data, and the Stage 3 data pass places the men themselves;
 * this is the rule that holds whatever the data says. Any senior free agent
 * who is a current international (named in a 2026 squad, capped, or marked
 * international) or rated above the start ceiling is placed with the AI club
 * nearest his level that has room in the squad, never the manager's. No rng:
 * the club is chosen by arithmetic and the id, so a seed keeps its world.
 * The academy prospects nobody has scouted (the hidden gems) are not
 * seniors and are left alone; scripts/freeagentcap.ts holds it.
 */
export function placeStartStars(state: GameState): number {
  const cap = startFaCap(state)
  const stars = Object.values(state.players)
    .filter(p => p.clubId == null && !p.acad &&
      (p.sq26 || (p.caps ?? 0) > 0 || p.intl || p.ca > cap))
    .sort((a, b) => b.ca - a.ca || a.id - b.id)
  let placed = 0
  for (const p of stars) {
    let best: Club | null = null, bestD = Infinity
    for (const c of Object.values(state.clubs)) {
      if (c.id === state.userClubId || seniorsOf(state, c) >= SQUAD_LIMIT) continue
      const depth = c.players.reduce((k, id) => k + (state.players[id]?.pos === p.pos && !state.players[id]?.acad ? 1 : 0), 0)
      const d = Math.abs(c.rep - p.ca) + depth * 2
      if (d < bestD || (d === bestD && best && c.id < best.id)) { bestD = d; best = c }
    }
    if (!best) continue
    p.clubId = best.id
    best.players.push(p.id)
    placed++
  }
  return placed
}

/**
 * THERE IS SOMEBODY TO SIGN ON DAY ONE (1.9.16).
 *
 * Owner: "there are no free agents in the game at the very beginning. Add some
 * fairly average free ones to start with." He was right: the only men without
 * a club in a new world were the eight teenage hidden gems, who are academy
 * prospects the scouts have to find. A manager with a hole in his squad and no
 * budget had nobody to ring until the first releases months later.
 *
 * Three per position, one at each of three levels: a man who helps a third
 * tier side, one for a second tier side, and one who is squad cover at the
 * top. Nobody here walks into a top division team. Ages 23 to 33, which is
 * who is really out of contract: the released and the nearly finished.
 * Half are from the manager's own country, the rest from the rugby world.
 *
 * It draws from its OWN stream, never `rng`, and runs after everything else
 * that draws, so a seed keeps every other fact it had.
 */
function seedFreeAgents(state: GameState, seed: number, gender: Gender, seenNames: Set<string>): void {
  const rng = mulberry32((seed ^ 0x5fa1) >>> 0)
  const home = state.clubs[state.userClubId]?.country ?? 'ENG'
  const homeNat = home === 'EUR' ? 'ENG' : home
  const WORLD = ['ENG', 'FRA', 'IRE', 'WAL', 'SCO', 'RSA', 'NZL', 'AUS', 'ARG', 'FIJ', 'ITA', 'GEO', 'SAM', 'TGA', 'JPN', 'USA']
  // AVERAGE FOR THE LEVEL (1.9.21, feedback 8 Dec: "free agents are super
  // strong, I've got a crazy team"). The top band was 63 to 70 in every
  // world, which is a first-team man in a second tier and a star in a third.
  // No band now reaches past the average senior in the manager's own league
  // (startFaCap); the draws are the same, only the ceiling moves.
  const cap = startFaCap(state)
  const TIERS: [number, number][] = ([[45, 52], [54, 61], [63, 70]] as [number, number][])
    .map(([lo, hi]) => [Math.min(lo, cap - 7), Math.min(hi, cap)])
  let i = 0
  for (const pos of POS_ORDER) {
    for (const [lo, hi] of TIERS) {
      const nat = rng() < 0.5 ? homeNat : WORLD[Math.floor(rng() * WORLD.length)]
      const age = 23 + Math.floor(rng() * 11)
      const p = buildPlayer(
        { name: regenName(rng, nat, seenNames, gender), pos, age, nat, q: lo + Math.floor(rng() * (hi - lo + 1)), gk: (pos === 'FH' || pos === 'FB') && rng() < 0.6 },
        null, seed + 9100 + i * 17, 0)
      // a man of 30 is what he is: no hidden second career in the ceiling
      p.value = playerValue(p.ca, p.age, p.pa, p.pos, undefined, undefined, p.caps)
      state.players[p.id] = p
      i++
    }
  }
}

export function newGame(userClubId: string, managerName: string, seed: number, challengeId?: string, origin: MgrOrigin = 'coach', gender: Gender = 'm', mgrGender: Gender = 'm'): GameState {
  const rng = mulberry32(seed)
  resetIds(1)

  const state: GameState = {
    // a career begun on 1.9.19 never had friendlies in a man's weeks owed
    // (gametime.ts), so there is nothing to take back out of it
    availNoFr: true,
    seed,
    gender,
    mgrGender,
    // drawn off a seed of its own, not the world's stream: a coin taken from
    // `rng` here would move every draw after it and hand a seed a different
    // world than it had in 1.5.0 (autopilotprobe caught exactly that)
    analystGender: staffGender(mulberry32((seed ^ hashString('the analyst')) >>> 0), gender),
    saveName: '',
    season: 0,
    basis: WEEK_BASIS,
    wageFix: 1,
    week: 1,
    userClubId,
    players: {},
    clubs: {},
    comps: {},
    fixtures: [],
    news: [],
    press: [],
    offers: [],
    nextId: 1_000_000,
    natSquads: {},
    history: [],
    unemployed: false,
    processedWeek: false,
    managerName,
    // A CAREER HAS A LENGTH (career.ts). A player who takes his first job at
    // 42 gets roughly twenty-eight seasons before the game retires him at 70,
    // which is long enough for the slowest dream in the book and short enough
    // that a decade spent drifting is a decade he does not get back.
    mgrAge: 42,
    training: 'balanced',
    shortlist: [],
    staff: { assistant: 0, physio: 0, scout: 0, attack: 0, defence: 0, scrumCoach: 0, kicking: 0, academyCoach: 0 },
    mgr: { m: 0, w: 0, d: 0, l: 0, trophies: [], finishes: [], signings: 0, spent: 0 },
    firstSteps: { seen: [] },
    // The room has never met you. 26 is "still making their minds up" territory:
    // they will listen, but a speech from a stranger is only worth half of one
    // from a manager who has delivered. Earned back through results. A former
    // international walks in with the room already half-sold (18B): they have
    // seen him play, and that buys a hearing no certificate can.
    mgrTrust: origin === 'player' ? 45 : 26,
    mgrOrigin: origin,
    // Monday of week 1. Continue walks the week a day at a time (game/days.ts).
    day: 0,
    challenge: challengeId,
    vacancies: [],
    devFocus: [],
  }

  const seenNames = new Set<string>()
  // the Sapiac challenge's premise is that Montauban ARE in the Elite 14 -
  // make it true at boot: they come up, the weakest Elite 14 side goes down
  const defs = LEAGUE_DEFS(gender)
  if (challengeId === 'sapiac') {
    const top14 = defs.find(d => d.id === 'top14')
    const prod2 = defs.find(d => d.id === 'prod2')
    const mont = prod2?.clubs.find(c => c.id === 'montauban')
    if (top14 && prod2 && mont) {
      // copy, never splice: the defs' inner arrays may be shared module state
      const weakest = [...top14.clubs].sort((a, b) => a.rep - b.rep)[0]
      top14.clubs = [...top14.clubs.filter(c => c.id !== weakest.id), mont]
      prod2.clubs = [...prod2.clubs.filter(c => c.id !== 'montauban'), weakest]
    }
  }

  const squads = resolveSquads(defs)

  for (const def of defs) {
    for (const rc of def.clubs) {
      const club: Club = {
        id: rc.id, name: rc.name, short: rc.short, city: rc.city,
        country: rc.country, stadium: rc.stadium, capacity: rc.capacity, capacity0: rc.capacity,
        colors: rc.colors, rep: rc.rep, leagueId: def.id,
        budget: openingBudget(rc.budget, def.id), budgetAtOpen: openingBudget(rc.budget, def.id),
        balance: Math.round(openingBudget(rc.budget, def.id) * 0.6),
        players: [],
        tactic: { style: 50, tempo: 50, kicking: 50, aggression: 50, lineup: new Array(23).fill(null) },
        wageBudget: Math.round(openingBudget(rc.budget, def.id) * 0.9 + 2_500_000),
        boardConfidence: 70,
      }
      // bricks and mortar sized to the club's standing, before you arrive
      club.facilities = initFacilities(club, seed)
      // and the manager's bench already knows what each seat is for
      // (bench.ts). His club only: every AI bench on these briefs measured
      // +1.1 points a game and home wins down 1.3 points on bandcheck, and
      // nobody reads an AI bench's jobs on a screen
      if (club.id === userClubId) club.tactic.briefs = defaultBriefs(splitFor(club))
      for (const rp of squads.get(rc.id) ?? []) {
        // and the bare name still goes into the registry the NAME GENERATOR
        // reads, so no invented player can be handed either namesake's name
        seenNames.add(rp.name.toLowerCase())
        const p = buildPlayer(rp, club.id, seed + club.players.length, 0)
        // Written by hand in the data, not by the name generator - EXCEPT where
        // the row says otherwise. The women's second tiers are 841 invented
        // players sitting in the same arrays as the real ones (see RawPlayer.gen),
        // and this line used to stamp every one of them real. The maternity gate
        // is `!p.real`, so leave could only ever fall on the generated academy and
        // squad fill: not one of the 841 was reachable by it, though every one of
        // them was exactly who it was written for. Ten women's seasons ran 126
        // leaves before this line changed and 187 after. No men's file carries
        // `gen`, so nothing in the men's world moves.
        p.real = !rp.gen
        state.players[p.id] = p
        // a player the club's own 2026-27 list leaves out opens as a free
        // agent (RawPlayer.released); no men's file carries the flag
        if (rp.released) { p.clubId = null; continue }
        club.players.push(p.id)
      }
      state.clubs[club.id] = club
    }
  }

  // every club fields a full senior squad plus a real academy of 27
  /** The depth a matchday squad needs in each shirt, a secondary position
   *  counting half - the same table scripts/dataaudit.ts holds the world to. */
  const SHIRT_MIN: [Pos, number][] = [['LP', 2], ['HK', 2], ['TP', 2], ['LK', 3], ['FL', 3], ['N8', 1], ['SH', 2], ['FH', 2], ['CE', 3], ['WG', 3], ['FB', 1]]
  const seniorCover = (club: Club, pos: Pos): number => club.players.reduce((n, id) => {
    const p = state.players[id]
    if (!p || p.acad) return n
    return n + (p.pos === pos ? 1 : 0) + ((p.alt ?? []).includes(pos) ? 0.5 : 0)
  }, 0)
  const FILL_POS: Pos[] = ['LP', 'HK', 'TP', 'LK', 'LK', 'FL', 'FL', 'N8', 'SH', 'FH', 'CE', 'CE', 'WG', 'WG', 'FB']
  for (const club of Object.values(state.clubs)) {
    const mkExtra = (age: number, q: number, youth: boolean, i: number, want?: Pos) => {
      // Fill the thinnest SENIOR position first, unless the caller named the shirt.
      //
      // Seniors only, and this is load-bearing. Counting the whole registered squad
      // meant the 27 academy men (feedback 10G) made every position look two or
      // three deep before a single senior filler was signed, so the fill spread
      // itself at random instead of covering real senior gaps - and the soak caught
      // it as a jump in out-of-position starters, because autoSelect was being
      // handed squads with no natural hooker behind the two it had.
      const byPos: Record<string, number> = {}
      for (const id of club.players) {
        const p = state.players[id]
        if (p && !p.acad) byPos[p.pos] = (byPos[p.pos] ?? 0) + 1
      }
      const pos = want ?? [...FILL_POS].sort((a, b) => (byPos[a] ?? 0) - (byPos[b] ?? 0))[0]
      // seenNames already holds every real player in the world, so the guard has
      // the whole database to avoid and not just the generated men before him.
      // regenName does the retrying and the registering now.
      const name = regenName(rng, club.country, seenNames, gender, clubSurnames(state, club))
      const p = buildPlayer(
        { name, pos, age, nat: club.country, q, gk: (pos === 'FH' || pos === 'FB') && rng() < 0.3 },
        club.id, seed + club.players.length * 31 + i, 0)
      if (youth) { p.youth = true; p.acad = true }
      state.players[p.id] = p
      club.players.push(p.id)
    }
    // The academy is a real team, not a shelf of four prospects (feedback 10G):
    // ACADEMY_SIZE men in the shape of a squad that can field a side every week,
    // which is why the shirts are named rather than filled thinnest-first - a
    // thinnest-first academy borrows the seniors' gaps and ends up with six locks
    // and no scrum-half. They sit outside the senior salary cap, as they do in
    // the real game: a club is not punished for growing its own.
    //
    // A few academies carry a planted name (src/data/prospects.ts). He takes an
    // academy shirt his position asks for rather than an extra one, so every
    // squad is still ACADEMY_SIZE and the shape is unchanged.
    const planted = [...prospectsFor(club.id)]
    ACAD_SHAPE.forEach((pos, i) => {
      // Roll first, use or discard after. A planted man needs none of these
      // draws, but skipping them would shift the shared rng for every club
      // generated after this one and rebuild the whole world around five names -
      // a different fixture list, different regens, different everything. Draw
      // exactly what a generated man would have drawn, then throw it away: same
      // world, five different men in it. Verified by the fingerprint.
      const rolledAge = 17 + Math.floor(rng() * 3)
      const rolledQ = acadQuality(club, rng)
      const k = planted.findIndex(x => x.pos === pos)
      if (k >= 0) {
        const pr = planted.splice(k, 1)[0]
        regenName(rng, club.country, seenNames, gender, clubSurnames(state, club)) // the name he replaces, burned
        // and the goal-kicker roll, which mkExtra only draws for a 10 or a 15
        if (pos === 'FH' || pos === 'FB') rng()
        // lowercase, like every other writer and reader of this set: registered
        // as typed, the name was never actually reserved and regenName could
        // mint a second man with it
        seenNames.add(pr.name.toLowerCase())
        const p = buildPlayer(
          { name: pr.name, pos: pr.pos, age: pr.age, nat: club.country, q: pr.q, gk: pr.gk },
          club.id, seed + club.players.length * 31 + i, 0)
        p.youth = true
        p.acad = true
        // a named rising star gets a floor under his ceiling. A floor rather than
        // an assignment, so a lucky hash is never taken away, and it draws nothing
        // from the shared rng so the world around him is still identical.
        if (pr.pa) {
          p.pa = Math.max(p.pa, pr.pa)
          p.value = playerValue(p.ca, p.age, p.pa, p.pos, undefined, undefined, p.caps)
        }
        state.players[p.id] = p
        club.players.push(p.id)
        return
      }
      mkExtra(rolledAge, rolledQ, true, i, pos)
    })
    // senior depth to 38 SENIORS (65 with the academy): two deep in every
    // shirt with room for injuries, Tests and suspensions (user feedback:
    // squads were too thin - and the first fix forgot the academy counts)
    let guard = 0
    while (club.players.length < 38 + ACADEMY_SIZE && guard++ < 40) {
      mkExtra(21 + Math.floor(rng() * 9), Math.max(42, club.rep - 16 + Math.floor(rng() * 10)), false, guard + 50)
    }
    // ...and no shirt below a matchday's minimum (the 2026-27 squads, 18 Oct
    // 2026). The thinnest-first fill above covers a squad that is SHORT, but a
    // real squad already at 36 or 37 gets one or two fillers and they go to its
    // thinnest shirts - so when the window took three of Glasgow's centres, or
    // Benetton's, the club was built with two and a half (scripts/dataaudit.ts
    // check 1b). Only a squad below the minimum draws anything here, so every
    // club the old data built in full is built exactly as before. Men's world
    // and, from 1.9.14, the women's world too. It was held back because the
    // draw rebuilds every women's world, but the 1.9.14 position import
    // already did that, and left Exeter with no number 8 and no full-back
    // (QA): a career in progress keeps the world it began in (save.ts).
    for (const [want, n] of SHIRT_MIN) {
      let more = 0
      while (seniorCover(club, want) < n && more++ < 3) {
        mkExtra(21 + Math.floor(rng() * 9), Math.max(42, club.rep - 16 + Math.floor(rng() * 10)), false, 90 + more, want)
      }
    }
  }

  // ---- THE WAGE BUDGET IS A WEEKLY FIGURE, SO MEASURE IT WEEKLY ----------
  //
  // It was set to `transfer budget * 0.9 + 2.5m`, which is a transfer-scale
  // number, and then displayed as "Wage budget £5,380k/wk" and compared against a
  // weekly squad bill. Measured at Harlequins: a bill of £337k/wk against a
  // "budget" of £5,380k/wk. Sixteen times the wage bill is not a budget, it is a
  // decoration, and the three screens that print wage room were printing a
  // number that could never mean anything.
  //
  // Derived from the bill the club actually pays, which is the only number in
  // pounds-per-week this game has. 18% of headroom is a real constraint that a
  // manager can spend into without it being a wall - and the salary cap, measured
  // separately from the league's median bill, is usually the tighter of the two,
  // so this changes what the screen says rather than what the game allows.
  for (const club of Object.values(state.clubs)) {
    const bill = club.players.reduce((s, id) => {
      const p = state.players[id]
      return p && !p.acad ? s + p.wage : s
    }, 0)
    club.wageBudget = Math.max(50_000, Math.round((bill * 1.18) / 1_000) * 1_000)
  }

  // WONDERKIDS: a handful of generational academy talents scattered across
  // the world, plus unattached prodigies from the wider rugby nations
  const academyKids = Object.values(state.players).filter(p => p.youth && p.age <= 19)
  const chosen = new Set<number>()
  const watchIds: number[] = []
  for (let i = 0; i < 9 && academyKids.length; i++) {
    const k = academyKids[Math.floor(rng() * academyKids.length)]
    if (chosen.has(k.id)) continue
    chosen.add(k.id)
    k.ca = clamp(k.ca + 7 + Math.floor(rng() * 6), 1, 80)
    k.pa = clamp(88 + Math.floor(rng() * 12), k.ca + 15, 99)
    k.q0 = k.ca
    k.value = playerValue(k.ca, k.age, k.pa, k.pos, undefined, undefined, k.caps)
    if (watchIds.length < 5) watchIds.push(k.id)
  }
  const GEM_NATS = ['FIJ', 'GEO', 'TGA', 'SAM', 'USA', 'URU', 'ESP', 'POR']
  const GEM_POS: Pos[] = ['WG', 'FL', 'CE', 'LK', 'FH', 'N8', 'SH', 'FB']
  for (let i = 0; i < 8; i++) {
    const nat = GEM_NATS[i % GEM_NATS.length]
    const p = buildPlayer(
      {
        name: regenName(rng, nat, seenNames, gender), pos: GEM_POS[i % GEM_POS.length],
        age: 18 + Math.floor(rng() * 3), nat,
        q: 55 + Math.floor(rng() * 12), gk: rng() < 0.15,
      },
      null, seed + 7777 + i * 13, 0)
    p.youth = true
    p.acad = true
    p.pa = clamp(84 + Math.floor(rng() * 14), p.ca + 12, 99)
    p.value = playerValue(p.ca, p.age, p.pa, p.pos, undefined, undefined, p.caps)
    state.players[p.id] = p
  }
  // Held back rather than filed here. The inbox reads oldest unread first, so
  // pushing the scouting circular during academy generation gave it the lowest id
  // in the game and it arrived ahead of the manager's own appointment (user: "it
  // has already shared a scout report so you wouldnt see it"). It is filed after
  // the four letters that introduce the job - see the opening sequence below.
  //
  // The id counter is still ADVANCED here, where it always was, and the advance is
  // then thrown away. Fixture ids come out of the same nextId counter, so taking
  // one news id later than before shifted every fixture id in the game by one -
  // and the sim hashes fixture ids for the kick-off day and the referee. The
  // fingerprint test caught it: three detailed matches identical, the fourth
  // 19-14 instead of 9-14. Burning the slot keeps the world identical while the
  // story itself gets a later id, which is what puts it behind the four letters
  // in an inbox that reads oldest first. One unused id in a counter that only
  // ever goes up costs nothing.
  state.nextId++

  // competitions (same defs as above so a challenge swap carries through)
  for (const def of defs) {
    const teamIds = def.clubs.map(c => c.id)
    state.comps[def.id] = buildLeague(
      { id: def.id, name: def.name, short: def.short, teams: teamIds, double: def.double, playoffTeams: def.playoffTeams, shields: def.shields },
      rng, state,
    )
  }

  // ---- THE CUPS AND THE TEST GAME BELOW ARE THE MEN'S ONES ----
  //
  // Every competition in this block is shaped around the men's calendar: a
  // sixteen-club Continental Cup drawn from prem/top14/urc, a Shield beneath it,
  // the Northern and Southern Championships in their men's windows, a tour
  // tour. Not one of those filters matches a club in the women's world, so left
  // to run they build as EMPTY competitions wearing men's ids - which is both
  // wrong in itself and exactly the cross-contamination the owner ruled out.
  // scripts/genderprobe.ts caught it on the first run.
  //
  // The women's game has its own versions and they are not the same shape: the
  // Women's Six Nations sits in a different window from the men's, WXV is not
  // the Rugby Championship, and the European club cup is younger and smaller.
  // They are the next piece of work, with the international game behind the paid
  // option. Until they are built properly the women's world is its league and
  // nothing else, which is honest and playable and leaves nothing half-made in
  // somebody's save.
  if (gender !== 'w') {
    // Continental Cup: best 16 by rep from prem/top14/urc (Europe)
    const euro = Object.values(state.clubs)
      .filter(c => ['prem', 'top14', 'urc'].includes(c.leagueId))
      .sort((a, b) => b.rep - a.rep)
      .slice(0, 16)
      .map(c => c.id)
    state.comps['cc'] = buildChampionsCup(euro, rng, state)

    // Continental Shield: the next 16 - Championship winners' pot and mid-table
    // Europe. Continental Cup clubs are excluded outright: re-sorting with the
    // champ clubs mixed in used to let a CC qualifier slip into both cups.
    const ccSet = new Set(euro)
    const chc = Object.values(state.clubs)
      .filter(c => ['prem', 'top14', 'urc', 'champ'].includes(c.leagueId) && !ccSet.has(c.id))
      .sort((a, b) => b.rep - a.rep)
      .slice(0, 16)
      .map(c => c.id)
    state.comps['chc'] = buildChampionsCup(chc, rng, state, { id: 'chc', name: 'Continental Shield', short: 'Continental Shield' })

    buildInternationals(rng, state, isWorldCupSeason(0))
    // the American clubs' cup, after their league (1.9.1, calendar.ts): its
    // own draw stream, so nothing above it moves
    const mrcCup = buildMrcCup(Object.values(state.clubs).filter(c => c.leagueId === 'mrc').map(c => c.id), state)
    if (mrcCup) state.comps[mrcCup.id] = mrcCup
  } else {
    // ---- THE WOMEN'S CONTINENTAL CUP ----
    //
    // The women's game had no continental competition at all, which is why
    // three of the seven career dreams were unwinnable in it: "Win the
    // Continental Cup" and "Win the league and Europe" both count trophies in
    // comp 'cc', and this world never built one. The wizard offered them
    // anyway, beside dreams that were real.
    //
    // Sixteen clubs by reputation from the FOUR TOP TIERS - England, France,
    // the Pacific and the Celtic provinces. No second tiers, and so no Shield
    // beneath it either (owner: "celtic sides in but no second tiers"): the
    // men's game has a Continental Shield because it has thirty-odd top-flight
    // clubs and a Championship to feed it, and inventing one here would be
    // filling a competition rather than answering a demand for it.
    //
    // It takes the id 'cc' deliberately, not a namespaced one. A save is one
    // world or the other and never both, so within any career 'cc' means "the
    // continental cup of this game" - which is exactly what every dream, award
    // and trophy-counting path already assumes. A separate id would have meant
    // touching all of them to teach each one a second name for the same thing.
    // The draw, the calendar and the reasoning all live in schedule.ts, because
    // the August rollover has to build the same competition the same way.
    state.comps['cc'] = buildWomensContinentalCup(rng, state)

    // The women's game has its own two internationals, in their own windows.
    // See buildWomensInternationals for why this is not the men's builder with
    // different arguments.
    buildWomensInternationals(rng, state, worldCupSeasonFor(state))
  }
  schedulePreseason(state, rng)
  seedExClubs(state)
  seedKnowledge(state)
  // the real 2025-26 skippers wear the armband, and a captain of men is given
  // the leadership to match. Names that are not in the squad simply pass over,
  // and ensureCaptains fills every club the list does not cover.
  for (const [cid, capName] of Object.entries(CLUB_CAPTAINS)) {
    const club = state.clubs[cid]
    if (!club) continue
    const man = club.players.map(id => state.players[id]).find(p => p && sameName(p.name, capName))
    if (!man) continue
    club.captain = man.id
    man.a.lea = Math.max(man.a.lea, 15)
  }
  // announced vice-captains: the first wears the vice's armband, and each is
  // given a leader's standing
  for (const [cid, names] of Object.entries(CLUB_VICES)) {
    const club = state.clubs[cid]
    if (!club) continue
    for (const name of names) {
      const man = club.players.map(id => state.players[id]).find(p => p && sameName(p.name, name))
      if (!man || man.id === club.captain) continue
      if (club.vice == null) club.vice = man.id
      man.a.lea = Math.max(man.a.lea, 14)
    }
  }
  ensureCaptains(state, true)
  state.objectives = pickObjectives(state)
  state.tenureStart = 0
  state.legendOf = []
  // every dugout has a name in it, and an idea in it (F23)
  for (const club of Object.values(state.clubs)) {
    if (club.id !== userClubId) {
      club.coachGender = staffGender(rng, gender)
      club.coach = regenName(rng, club.country === 'EUR' ? 'ENG' : club.country, seenNames, club.coachGender)
    }
  }
  seedPhilosophies(state)
  // F30: you do not arrive at a club with the front of its shirt blank
  seedDeals(state)

  // initial lineups for every club
  for (const club of Object.values(state.clubs)) {
    const pool = club.players.map(id => state.players[id]).filter(Boolean)
    club.tactic.lineup = autoSelect(state, pool)
  }
  // ...except the user's, which the ASSISTANT names, through his own eye
  // (assistantJudgement): the manager has not picked a side yet, and the side
  // the game hands him on day one should not be the answer key. AI clubs keep
  // the honest pick above - their calibration is the league's calibration.
  {
    const mine = state.clubs[state.userClubId]
    if (mine) {
      const pool = mine.players.map(id => state.players[id]).filter(Boolean)
      mine.tactic.lineup = autoSelect(state, pool, undefined, assistantJudgement(state))
    }
  }

  // the manager's side starts on the styles nearest its dials (1.8.2), named
  // so the Tactics screen shows them picked and a save carries them
  migrateStyles(state)

  // a new manager starts with the benefit of the doubt from the terraces -
  // and the local hero (18B) starts with more than that at HIS club: the
  // board gave the job to one of their own and the town approves. The warmth
  // is front-loaded only; it does not survive a bad season, and it does not
  // travel to the next job.
  state.fanMood = origin === 'local' ? 72 : 60
  if (origin === 'local') {
    const home = state.clubs[state.userClubId]
    if (home) home.boardConfidence = Math.min(100, home.boardConfidence + 12)
  }

  // established squads don't start as strangers: seed the first-choice
  // partnerships with a history so season one has settled combinations
  state.chem = {}
  for (const club of Object.values(state.clubs)) {
    for (const [i, j] of CHEM_SLOTS) {
      const a = club.tactic.lineup[i], b = club.tactic.lineup[j]
      if (a != null && b != null) state.chem[chemKey(a, b)] = 8 + Math.floor(rng() * 20)
    }
  }

  // ---- THE OPENING SEQUENCE ----
  //
  // Four letters, in this order, because this is the order a new man actually
  // finds things out (user: "can we do a welcome, a fan response, squad
  // assessment, coaching team so you get a decent amount of information"). The
  // inbox reads oldest unread first, so the order here IS the order they open in,
  // and nothing else may be filed before them.
  const uc = state.clubs[userClubId]
  const challenge = challengeId ? CHALLENGES.find(c => c.id === challengeId) : null

  // 1. the appointment
  // THE BOARD'S OWN WORDS (1.8.15): the letter read the club's stature on its
  // own scale ("a playoff push is expected") while the board, the desk and
  // the Finances page read demandedFinish, so a first week could carry two
  // different aims. One source now.
  const aimK = boardAimNow(state).text
  state.news.push({
    id: state.nextId++, week: 1, season: 0, type: 'board', read: false,
    subject: challenge ? `THE CHALLENGE: ${tIn('en', challenge.title)}` : `Welcome to ${uc.name}`,
    body: `${challenge ? tIn('en', challenge.desc) + '\n\n' : ''}The board of ${uc.name} is delighted to confirm the appointment of ${managerName} as the club's new Director of Rugby. The board expects you to ${tIn('en', aimK)}. Your transfer budget this season is ${fmtMoney(uc.budget)}.`,
    k: challenge ? 'news.appointChallenge' : 'news.appoint',
    v: {
      club: uc.name, manager: managerName, stadium: uc.stadium,
      money: fmtMoney(uc.budget),
      expect_k: aimK,
      ...(challenge ? { title_k: challenge.title, desc_k: challenge.desc } : {}),
    },
  })

  // 2. what the terraces made of it
  // its own stream, NOT the shared world rng: three draws for three terrace
  // voices would otherwise shift every draw taken after this point and quietly
  // change the generated world. The fingerprint test caught exactly that.
  state.news.push(fanReaction(state, managerName, mulberry32(seed ^ 0x5FA17A11)))

  // 3. the assistant's honest read on what you have inherited
  state.news.push(squadAssessment(state))

  // 4. the coaching department you walk into, sized to the club's standing
  inheritStaff(state)

  // and only then the circulars
  // THE CIRCULAR NAMES THEM, THE SCOUTS STILL HAVE TO READ THEM (owner,
  // round 6: "you should be able to see the names, but their profile info
  // will need to be properly scouted"). 1.8.2 named only the men the scouts
  // had properly read and set everyone else as an anonymous lead; now every
  // row is a name, an age, a position and a club, each one tappable, and
  // that is all the circular gives away. Knowledge is not touched: his page
  // shows what the scouts know of him (scout.ts knowledge, the ranges and
  // the staged report), so an unscouted name is still a name on a team sheet
  // until somebody goes and watches him. The free-agent prodigies are not
  // mentioned at all.
  if (watchIds.length) {
    const men = watchIds.map(id => state.players[id]).filter((p): p is Player => !!p)
    const rows = men.map(p =>
      ({ k: 'news.watchNamed', name: p.name, age: p.age, pos: p.pos, club: state.clubs[p.clubId ?? '']?.short ?? '' }))
    const named = men.map(p => p.id)
    const v = { list_ll: JSON.stringify(rows) }
    state.news.push({
      id: state.nextId++, week: 1, season: 0, type: 'youth', read: false,
      subject: tIn('en', 'news.watchListSubj'),
      body: tIn('en', 'news.watchList', v),
      k: 'news.watchList', v,
      playerIds: named,
    })
  }

  punditPredictions(state, rng)

  // the A League: the academy sides of the manager's own league, fixtures and
  // table, played under the academy coach every league week (feedback 10G)
  ensureAcademyLeague(state)

  // nobody opens over the registration limit (see trimToLimit)
  trimToLimit(state)
  // AND THE SHIRT A TRIMMED MAN LEAVES IS FILLED (sheetprobe). The trim sends
  // a man to the academy and empties his shirt, after the opening sheets were
  // picked, so Bath (seed 4242) opened with shirt 19 empty and the first
  // repair at kick-off brought in two men nobody had named. The hole is
  // repaired at once, the same way a kick-off repair would fill it; every
  // other shirt keeps its man. No draw.
  for (const club of Object.values(state.clubs)) {
    if (club.tactic.lineup.slice(0, 23).some(x => x == null)) club.tactic.lineup = repairSheet(state, club, club.tactic.lineup)
  }

  // every academy man on a development deal, BEFORE the cap is measured so the
  // cap is taken from a bill that is actually true (see repriceAcademies)
  repriceAcademies(Object.values(state.players))
  // a new world is on development deals from day one: migrate's one-shot
  // legacy repair has nothing to do here (save.ts, acadPriced)
  state.acadPriced = 1

  // the salary cap for every division, measured from the division itself (F6)
  refreshCaps(state, true)

  // THE FIRST WEEK WALKS THROUGH THE WELCOME. The board's letter, the
  // terraces, the staff and the scouts are this week's news, so the day walk
  // files them on their days (days.ts storiesForDay) instead of leaving the
  // first Continue to find them all on the wire at kick-off. Until 1.7.3 the
  // first week's only bulletin was a Friday preview, which the fixture-id hash
  // happened to allow; the Major Rugby Competition moved every id and every
  // club's week-1 friendly onto a Friday, and the first week had no days at all.
  const firstStory = state.news.reduce((m, n) => Math.min(m, n.id), state.nextId)
  state.newsFrom = firstStory

  // the world class stays rare: ceilings above 88 softened once (ageing.ts)
  softCeilings(state)
  listOpeners(state)
  // senior men out of contract, there from the first morning (seedFreeAgents)
  seedFreeAgents(state, seed, gender, seenNames)
  // the id counter travels with the save from here (GameState.pidNext, 1.6.4)
  state.pidNext = peekPid()
  // THE REAL SQUADS AND CAPS (owner, 1.9.16; data/intl2026.ts). Last, on the
  // finished world, and it draws nothing from `rng`: a seed keeps every other
  // fact it had.
  applyIntl2026(state)
  // and no international or above-average man opens without a club (after
  // the real squads, so a man they name is known to be one)
  placeStartStars(state)
  // Rugby World's Top 50 open as the 50 dearest men, in its order (stars.ts).
  // Last, once every man is at his club; men's world only; no rng.
  if (gender === 'm') {
    markStars(state)
    for (const p of Object.values(state.players)) {
      if (!p.star) continue
      p.value = playerValue(p.ca, p.age, p.pa, p.pos, undefined, undefined, p.caps, starFloor(p, state.season))
      // best paid (owner, 11 Dec), cheaper with age (stars.ts starWage)
      p.wage = Math.max(p.wage, starWage(p, state.season))
    }
  }
  // the stars' wages and the men placed above landed after the first pass, and
  // Toulouse opened over the cap: a division with a club over its line is
  // measured again (marquee men named on the final wages; a line only rises).
  // A division where nobody is over keeps its first measure.
  refreshCaps(state, true, breachedLeagues(state))
  // back from the summer: condition and sharpness by age, position and
  // fitness, seeded per man (formtraits.ts, Craig 12 Dec M8). Last, once
  // every man is where he starts, so a free agent is known to be one.
  if (R2.fixStartCond) applyStartingCondition(state)
  // the free-agent pool as deep as a real one (fapool.ts, release2
  // freeAgentPool): last, so nothing above draws or numbers differently
  if (R2.freeAgentPool) { freeAgentPoolWeek(state, startFaCap(state)); state.pidNext = peekPid() }
  return state
}

/** Careers did not begin in 2025: roughly one senior player in five arrived
 *  from another club in the same league. Deterministic per player id, capped
 *  by his estimated pre-2025 volume, so saves and fresh worlds agree - and
 *  old-boy reunions exist from the very first fixture list.
 *
 *  GENERATED PLAYERS ONLY. A hand-written name carries a real man's real
 *  history, and hashing him an ex-club invents one: the briefing told a
 *  Northampton manager that Harlequins' Nick David once made 39 appearances
 *  in his colours, which never happened. A real player's pre-2025 past stays
 *  blank; the old-boy beat still finds him the honest way, through transfers
 *  made inside the career (p.career). */
export function seedExClubs(state: GameState) {
  const byLeague = new Map<string, Club[]>()
  for (const c of Object.values(state.clubs)) {
    const arr = byLeague.get(c.leagueId) ?? []
    arr.push(c)
    byLeague.set(c.leagueId, arr)
  }
  for (const c of Object.values(state.clubs)) {
    const peers = (byLeague.get(c.leagueId) ?? []).filter(x => x.id !== c.id)
    if (!peers.length) continue
    for (const pid of c.players) {
      const p = state.players[pid]
      if (!p || p.exClub !== undefined) continue
      if (p.real || p.age < 25 || p.id % 5 !== 3) { p.exClub = null; continue }
      const spent = Math.min(30 + ((p.id * 40503) >>> 0) % 65, Math.max(0, (p.hist?.apps ?? 0) - 25))
      if (spent < 12) { p.exClub = null; continue }
      p.exClub = peers[((p.id * 2654435761) >>> 0) % peers.length].id
      p.exApps = spent
    }
  }
}

/**
 * Letter 2 of the opening sequence: what the terraces made of the appointment.
 *
 * A brand new manager is nobody, and the fans say so. This is where the low
 * starting reputation is first felt as words rather than as a number on a bar:
 * an unproven name at a big club gets scepticism, the same name at a struggling
 * one gets relief that somebody has taken the job. Nothing here is invented
 * about a real person - the manager is the player's own.
 */
function fanReaction(state: GameState, managerName: string, rng: () => number): NewsItem {
  const uc = state.clubs[state.userClubId]
  const mood = state.fanMood ?? 60
  const big = uc.rep >= 80
  const mid = uc.rep >= 68
  // three voices, so the card reads like a message board rather than a verdict
  // The voices are KEYS, and the English body below is rendered from them with
  // tIn('en', ...). One table, two outputs: the stored English the engine and
  // the old saves rely on, and the key the reader's language is rendered from.
  const sceptics = ['news.fanSceptic1', 'news.fanSceptic2', 'news.fanSceptic3']
  const hopefuls = ['news.fanHopeful1', 'news.fanHopeful2', 'news.fanHopeful3']
  const patient = ['news.fanPatient1', 'news.fanPatient2', 'news.fanPatient3']
  const pick = (xs: string[]) => xs[Math.floor(rng() * xs.length)]
  // TWICE FROM THE SAME HAT PRINTS THE SAME QUOTE.
  //
  // The low-reputation branch below draws two hopefuls, and those two are the
  // only voices printed. Two independent draws from a three-item array collide
  // one time in three, so one career in three opened with a terrace saying
  // "Fresh ideas, finally" twice in a row - reported from a real save at
  // Loughborough Town, which is exactly this branch.
  //
  // pickBut still spends EXACTLY ONE rng() call, so the stream length is
  // untouched and every fixture id in the world stays where it was. That
  // constraint is why this is a second helper rather than a loop.
  const pickBut = (xs: string[], not: string) => {
    const pool = xs.filter(x => x !== not)
    return pool[Math.floor(rng() * pool.length)]
  }
  const firstHopeful = big || mood >= 62 ? '' : pick(hopefuls)
  const voiceKeys = big
    ? [pick(sceptics), pick(patient), pick(hopefuls)]
    : mood >= 62
      ? [pick(hopefuls), pick(patient), pick(sceptics)]
      : [firstHopeful, pickBut(hopefuls, firstHopeful), pick(patient)]
  const voices = voiceKeys.map(k => tIn('en', k))
  const headKey = big ? 'news.fanHeadBig' : mid ? 'news.fanHeadMid' : 'news.fanHeadSmall'
  const openKey = big ? 'news.fanOpenBig' : mid ? 'news.fanOpenMid' : 'news.fanOpenSmall'
  const headline = tIn('en', headKey, { short: uc.short })
  const opener = tIn('en', openKey, { city: uc.city })
  // Three voices are still DRAWN (the pick count feeds the shared rng stream,
  // and one draw fewer shifts every fixture id in the world), but only two are
  // printed: the user's brevity pass (19A) cut every letter to what a phone
  // screen wants to hold.
  void voices[2]
  void managerName
  return {
    id: state.nextId++, week: 1, season: 0, type: 'general', read: false,
    subject: `${headline}`,
    body: `${opener}\n\n"${voices[0]}"\n\n"${voices[1]}"\n\n`
      + `Terrace mood is ${mood >= 80 ? 'bouncing' : mood >= 62 ? 'behind you' : mood >= 45 ? 'watching' : mood >= 30 ? 'restless' : 'mutinous'}. Results will move it.`,
    k: 'news.terraces',
    v: {
      head_k: headKey, open_k: openKey, one_k: voiceKeys[0], two_k: voiceKeys[1],
      city: uc.city, short: uc.short,
      mood_k: mood >= 80 ? 'news.moodBouncing' : mood >= 62 ? 'news.moodBehind'
        : mood >= 45 ? 'news.moodWatching' : mood >= 30 ? 'news.moodRestless' : 'news.moodMutinous',
    },
  }
}

/**
 * Letter 3 of the opening sequence: the assistant's honest read on the squad.
 *
 * Everything in it is measured from the squad itself rather than asserted, so it
 * is true for any club the player picks - including the four challenge starts,
 * where the whole point is that the squad is not good enough yet.
 */
function squadAssessment(state: GameState): NewsItem {
  const uc = state.clubs[state.userClubId]
  const squad = uc.players.map(id => state.players[id]).filter(p => p && !p.acad)
  const senior = squad.length
  const avgAge = senior ? squad.reduce((s, p) => s + p.age, 0) / senior : 0
  const avgCa = senior ? squad.reduce((s, p) => s + p.ca, 0) / senior : 0
  const best = [...squad].sort((a, b) => b.ca - a.ca).slice(0, 3)
  // the thin shirts: any position with fewer than two men who can play it
  const FORWARDS: Pos[] = ['LP', 'HK', 'TP', 'LK', 'FL', 'N8']
  const BACKS: Pos[] = ['SH', 'FH', 'CE', 'WG', 'FB']
  const depth = (pos: Pos) => squad.filter(p => p.pos === pos || p.alt.includes(pos)).length
  const thin = [...FORWARDS, ...BACKS].filter(pos => depth(pos) < 2)
  const packCa = (() => {
    const f = squad.filter(p => FORWARDS.includes(p.pos))
    return f.length ? f.reduce((s, p) => s + p.ca, 0) / f.length : 0
  })()
  const backsCa = (() => {
    const b = squad.filter(p => BACKS.includes(p.pos))
    return b.length ? b.reduce((s, p) => s + p.ca, 0) / b.length : 0
  })()
  const leanKey = packCa - backsCa >= 3 ? 'news.leanPack'
    : backsCa - packCa >= 3 ? 'news.leanBacks'
    : 'news.leanLevel'
  const ageKey = avgAge >= 28.5 ? 'news.ageOld'
    : avgAge >= 26.5 ? 'news.agePrime'
    : avgAge >= 24.5 ? 'news.ageYoung'
    : 'news.ageVeryYoung'
  const lean = tIn('en', leanKey)
  const ageWord = tIn('en', ageKey)
  const bestList = best.map(p => `${p.name} (${p.pos}, ${Math.round(p.ca)})`).join(', ')
  const wages = squad.reduce((sum, p) => sum + p.wage, 0)
  return {
    id: state.nextId++, week: 1, season: 0, type: 'general', read: false,
    subject: `Your assistant's read on the squad`,
    // One fact per line, no throat-clearing: the user's brevity pass (19A)
    // found the original at 669 characters of paragraphs on a phone screen.
    body: `"The numbers, before anything else.\n\n`
      + `${senior} senior men, average age ${avgAge.toFixed(1)} - ${ageWord}.\n`
      + `Average ability ${Math.round(avgCa)}/100, and ${lean}.\n`
      + `Best on paper: ${best.map(p => `${p.name} (${p.pos}, ${Math.round(p.ca)})`).join(', ')}.\n`
      + (thin.length
        ? `Short at ${thin.join(', ')} - one injury there and someone plays out of position.\n`
        : `Every position has cover.\n`)
      + `Board expects you to ${tIn('en', boardAimNow(state).text)}. Budget ${fmtMoney(uc.budget)}, wages ${fmtMoney(squad.reduce((s, p) => s + p.wage, 0))} a week.\n\n`
      + `I will have a read on the first opponent by Friday."`,
    k: 'news.squadRead',
    v: {
      n: senior, age: avgAge.toFixed(1), age_k: ageKey, ca: Math.round(avgCa), lean_k: leanKey,
      best: bestList,
      depth_k: thin.length ? 'news.depthThin' : 'news.depthFull',
      thin: thin.join(', '),
      aim_k: boardAimNow(state).text,
      budget: fmtMoney(uc.budget), wages: fmtMoney(wages),
    },
  }
}

/** Lay the real autumn 2026 squads and caps over the finished world. A name
 *  is matched within its own nation, so two namesakes of different unions
 *  never trade caps. A man with a checked figure takes it and is repriced; a
 *  man named in the squad is marked for the federation's first season. */
export function applyIntl2026(state: GameState): void {
  const table = INTL_2026[state.gender ?? 'm']
  const plain = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’'`]/g, '').replace(/-/g, ' ').toLowerCase()
  for (const [nat, rows] of Object.entries(table)) {
    const byName = new Map<string, Player[]>()
    for (const p of Object.values(state.players)) {
      if (p.nat !== nat) continue
      const k = plain(p.name)
      byName.set(k, [...(byName.get(k) ?? []), p])
    }
    for (const row of rows) {
      // the senior man of that name, not an academy namesake
      const p = (byName.get(plain(row.name)) ?? []).sort((a, b) => b.ca - a.ca)[0]
      if (!p) continue
      if (row.squad !== false) p.sq26 = true
      if (row.caps != null) {
        p.caps = row.caps
        p.intl = row.caps > 0 || p.intl
        p.value = playerValue(p.ca, p.age, p.pa, p.pos, undefined, undefined, p.caps)
      }
    }
  }
}

