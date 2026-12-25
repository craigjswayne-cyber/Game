// ---- THE COMMERCIAL DEPARTMENT (F30) ----
//
// Commercial income was one line of arithmetic: `club.rep * 1800 + 40_000` a
// week, for ever, with nothing in it you could touch. Win a title and the number
// went up because your reputation went up. That is not a commercial department,
// it is a thermometer.
//
// Now there are three things to sell - the front of the shirt, the name on the
// ground, and the kit deal - and each is a contract with a value, a length and
// sometimes a clause. The decisions are real ones:
//
//   - a long deal is safe money and is worth LESS per season than a short one,
//     because the sponsor is buying certainty off you
//   - a short deal lets you go back to the market after a good season, when your
//     reputation has moved and the market rate with it
//   - a clause pays more than market, but only if you deliver, and the biggest
//     offers hang on things you might not manage
//   - and a slot left empty pays nothing at all, which is the cost of ignoring
//     the whole screen
//
// ---- MEAN-NEUTRALITY, WHICH IS THE WHOLE PROBLEM ----
//
// The economy is calibrated. scripts/econprobe.ts holds a club to "solvent by
// playing, and not richer than the world", and that balance was struck against
// the flat formula. So the three slots do not ADD income: they DIVIDE the income
// the formula already paid. The shares below sum to exactly 1, and an offer at
// the market rate pays exactly its share of `rep * 1800`.
//
// The £40,000 floor stays outside the slots, in weeklyCentral, because it is the
// broadcast and central-distribution money that arrives whether or not anybody
// wants to sponsor you. A club that lets all three deals lapse still gets that,
// and nothing else.
//
// What a player CAN do is beat the market by taking risk: a clause-laden deal
// that pays out is worth more than the formula ever paid. That is the reward for
// engaging with the system, and it is bounded - see MAX_UPLIFT.
import { fmtMoney, logDecision, type GameState } from './model'
import { t, tIn } from './i18n'
import { identitySponsorFit } from './identity'
import { remember } from './memory'

export type SlotId = 'shirt' | 'sleeve' | 'naming' | 'kit'

interface SlotInfo {
  id: SlotId
  name: string
  /** a glyph name (glyphs.tsx) */
  icon: string
  /** what the sponsor is actually buying */
  desc: string
  /** this slot's share of the club's commercial income. The shares sum to 1. */
  share: number
}

// THE SLEEVE (1.8.0, owner: "shirt sleeve sponsor should be a smaller deal").
// It is carved out of the pot rather than added to it, so the neutrality claim
// above still holds: the shirt gives up six points and the kit two, and the
// sleeve is worth a fifth of the front of the shirt.
export const SLOTS: SlotInfo[] = [
  {
    id: 'shirt', name: 'finances.slotShirt', icon: 'club', share: 0.40,
    desc: 'finances.slotShirtDesc',
  },
  {
    id: 'sleeve', name: 'finances.slotSleeve', icon: 'tag', share: 0.08,
    desc: 'finances.slotSleeveDesc',
  },
  {
    id: 'naming', name: 'finances.slotNaming', icon: 'stadium', share: 0.24,
    desc: 'finances.slotNamingDesc',
  },
  {
    id: 'kit', name: 'finances.slotKit', icon: 'store', share: 0.28,
    desc: 'finances.slotKitDesc',
  },
]

export const SLOT_BY_ID: Record<SlotId, SlotInfo> = Object.fromEntries(SLOTS.map(s => [s.id, s])) as Record<SlotId, SlotInfo>

/** The weekly commercial pot a club of this reputation can sell, before it is
 *  divided between the three slots. This is the number the old flat formula
 *  paid, so a fully-sold club at market rate is exactly where it always was.
 *  Not exported: marketRate is the public way in, and an exported helper nothing
 *  calls is the same untested dead weight that hid a wrong constant in venue.ts. */
const commercialPot = (rep: number) => Math.max(0, rep) * 1800

/** What one slot is worth per week at the going rate for this reputation. */
export function marketRate(rep: number, slot: SlotId): number {
  return Math.round(commercialPot(rep) * SLOT_BY_ID[slot].share)
}

/** The ceiling on what a slot pays once a clause is stacked on the base, as a
 *  multiple of the going market rate. Bounded on purpose: engaging with the
 *  department should be worth real money without becoming a cheat code that
 *  outruns the wage bill. It never cuts below the base a sponsor agreed - see
 *  dealWeekly for why that distinction cost a bug. */
export const MAX_UPLIFT = 1.32

/**
 * What the department takes on its own when a deal runs out and you did nothing.
 *
 * This exists because the first cut simply emptied the slot, and scripts/econprobe
 * caught what that meant: a manager who never opens this screen loses his whole
 * commercial income over four seasons and the club goes structurally insolvent.
 * "Solvent by playing" is a stated invariant of this game, and a new screen is not
 * allowed to break it.
 *
 * So neglect is a SMALL, PERMANENT DISCOUNT rather than a cliff. At 0.92 a passive
 * manager gives up about 8% of his commercial income - real money, worth about
 * £12k a week to a big club, and visible on the ledger - while an engaged one
 * takes market or beats it. The upside is the reward, rather than the downside
 * being a punishment, which is the same shape as every other dial in this engine:
 * neutral against what it replaced, with the manager's judgement as the variance.
 *
 * A caretaker is replaceable at any time. Being stuck with a stopgap you never
 * agreed to would be the cliff again, in slower motion.
 */
export const CARETAKER_RATE = 0.92

export type ClauseId = 'none' | 'top4' | 'europe' | 'silverware' | 'crowds'

interface Clause {
  id: ClauseId
  /** what it says on the contract */
  text: string
  /** the extra fraction of market it pays while the condition holds */
  bonus: number
}

export const CLAUSES: Record<ClauseId, Clause> = {
  none: { id: 'none', text: 'finances.clauseNone', bonus: 0 },
  // The bonuses have to CLEAR the discount the clause deal is sold at, or the
  // whole offer is a trap: measured by scripts/dealprobe.ts, a 0.82x base with an
  // 0.18 bonus pays 0.97x, so taking the risk and winning still lost you money
  // against the safe deal. Every clause now beats market when it pays, at every
  // base the generator can produce.
  top4: { id: 'top4', text: 'finances.clauseTop4', bonus: 0.24 },
  europe: { id: 'europe', text: 'finances.clauseEurope', bonus: 0.22 },
  silverware: { id: 'silverware', text: 'finances.clauseSilverware', bonus: 0.32 },
  crowds: { id: 'crowds', text: 'finances.clauseCrowds', bonus: 0.20 },
}

export interface Offer {
  slot: SlotId
  sponsor: string
  /** weekly base, before any clause */
  weekly: number
  /** seasons the deal runs for */
  years: number
  clause: ClauseId
  /** base as a multiple of market rate, for the UI to be honest about */
  vsMarket: number
}

export interface Deal {
  slot: SlotId
  sponsor: string
  weekly: number
  clause: ClauseId
  /** the season index this deal was signed in */
  from: number
  /** the season index it runs to, inclusive. Expires the summer after. */
  until: number
  /** the reputation it was signed against, so the UI can show it going stale */
  repAt: number
  /** true when the department took this itself because you did not act. A
   *  stopgap rather than a contract: you may replace it whenever you like. */
  auto?: boolean
  /** an inherited naming deal on a ground whose own name carries no sponsor
   *  (seedDeals): the traditional name stays over the gates until the slot
   *  is next signed, so the load heal must not rename it (1.8.15) */
  keepName?: boolean
  /** a performance structure struck at the negotiating table (1.8.0): the
   *  weekly above is only the guaranteed part, and these bonuses are paid at
   *  the end of each season the deal covers (sponsortalks.settleSponsorBonuses) */
  perf?: import('./sponsortalks').PerfTerms
}

// Invented brand names, deliberately. Real sponsors would be putting words in
// the mouths of real companies, and a fictional one reads no worse on a shirt.
export const NAMES: Record<SlotId, string[]> = {
  shirt: [
    'Harborne Group', 'Vantail Energy', 'Castlebridge Insurance', 'Norlander Logistics',
    'Pemberton & Ross', 'Ironvale Steel', 'Selkirk Financial', 'Amberline Telecom',
    'Doverwood Motors', 'Greenhalgh Brewing',
  ],
  naming: [
    'Stanmoor', 'Ravensbank', 'Alderfield', 'Quenby', 'Thornecroft',
    'Larkhill', 'Brackenmoor', 'Westerhay', 'Coldwell', 'Marchmont',
  ],
  sleeve: [
    'Brightwell Tyres', 'Oakhurst Lettings', 'Carrow Print', 'Fenwick Dairies',
    'Tallis Accountancy', 'Wrenfold Coaches', 'Harrow Glass', 'Pendle Security',
    'Moorgate Removals', 'Lindell Opticians',
  ],
  kit: [
    'Kestrel Athletic', 'Voltura', 'Brackett Sport', 'Ossian', 'Tanner & Hyde',
    'Meridian Kit', 'Foundry Athletic', 'Halstead Sportswear', 'Trueline', 'Verrick',
  ],
}

/** Deterministic on (seed, season, slot, index). No shared rng, ever: revisiting
 *  the screen must not reroll the offers on the table. */
export function hash(seed: number, key: string): number {
  let h = (seed ^ 0x1b873593) >>> 0
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619) >>> 0
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b) >>> 0
  h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35) >>> 0
  h ^= h >>> 16
  return (h >>> 0) % 10000
}

/**
 * The offers on the table for one slot.
 *
 * Three of them, and they are built to be a CHOICE rather than a ranking: the
 * long one pays under market, the short one pays over, and the third carries a
 * clause. Nobody has to be cleverer than anybody else to see which is which,
 * which is the point - the judgement is about your own season, not about
 * decoding the numbers.
 */
export function offersFor(state: GameState, slot: SlotId): Offer[] {
  const club = state.clubs[state.userClubId]
  if (!club) return []
  const rep = club.rep
  const mkt = marketRate(rep, slot)
  const names = NAMES[slot]
  const out: Offer[] = []

  // THE GAMBLE (v1.1.5, owner: "you should be able to end deals early and
  // once that happens 3 new deals present itself - you may get better ones
  // but you may get worse"). Ending a deal early bumps a per-slot counter;
  // the counter is part of every hash key below, so the three offers on the
  // table genuinely change - and rr widens the bands around the same
  // midpoints, so a rerolled market can pay well over the odds or well
  // under them. Still deterministic on (seed, season, slot, counter):
  // revisiting the screen never rerolls anything, only ending another
  // signed deal does - and to do that you first have to sign one of these.
  const rr = state.dealReroll?.[slot] ?? 0
  const key = (kind: string) => `${slot}|${state.season}|${kind}${rr ? `|r${rr}` : ''}`
  const spread = rr ? 2 : 1

  // A: the long, safe, slightly cheap one
  {
    const h = hash(state.seed, key('long'))
    const years = 3 + (h % 2)                       // 3 or 4
    // above CARETAKER_RATE at the midpoint; a rerolled long deal can dip a
    // shade under it, which is the gamble being a gamble
    const vs = 0.97 - 0.02 * spread + ((h >> 4) % 5) / 100 * spread
    out.push({
      slot, sponsor: names[h % names.length], years,
      weekly: Math.round(mkt * vs), clause: 'none', vsMarket: vs,
    })
  }
  // B: the short one at a premium, which asks you to come back and do this again
  {
    const h = hash(state.seed, key('short'))
    const years = 1 + (h % 2)                       // 1 or 2
    const vs = 1.07 - 0.03 * spread + ((h >> 4) % 7) / 100 * spread
    out.push({
      slot, sponsor: names[(h + 3) % names.length], years,
      weekly: Math.round(mkt * vs), clause: 'none', vsMarket: vs,
    })
  }
  // C: the one with a clause in it
  {
    const h = hash(state.seed, key('clause'))
    const pool: ClauseId[] = ['top4', 'europe', 'silverware', 'crowds']
    const clause = pool[h % pool.length]
    const years = 2 + (h % 3)                       // 2 to 4
    // The base is BELOW market, and the clause is what lifts it over. That is
    // the trade: you are selling the sponsor your ambition, at a discount if it
    // turns out to be talk.
    const vs = 0.925 - 0.025 * spread + ((h >> 4) % 6) / 100 * spread
    out.push({
      slot, sponsor: names[(h + 6) % names.length], years,
      weekly: Math.round(mkt * vs), clause, vsMarket: vs,
    })
  }
  // a club whose identity sells gets a little over the odds (identity.ts)
  const fit = identitySponsorFit(state)
  return fit === 1 ? out : out.map(o => ({ ...o, weekly: Math.round(o.weekly * fit), vsMarket: o.vsMarket * fit }))
}

/**
 * End a live deal early (v1.1.5). The sponsor packs up TODAY - the income
 * stops with them, a caretaker does not appear mid-season, and the naming
 * sponsor comes down off the gates - and three new parties present
 * themselves at once (the reroll above). Refuses when there is nothing in
 * term to end; an auto caretaker needs no ending, signing over it is free.
 */
export function endDealEarly(state: GameState, slot: SlotId): string {
  const club = state.clubs[state.userClubId]
  if (!club) return t('finances.treasuryNoClub')
  const live = state.deals?.[slot]
  if (!live || live.until < state.season) return t('finances.nothingToEnd')
  // ONCE A SEASON A SLOT (1.8.0). Ending early cost nothing and rerolled the
  // offers on wider bands, so signing and ending again, over and over, let a
  // manager shop every slot for the top of its band (short deals at up to
  // 1.13 times market) in one sitting. The gamble stays a gamble: one throw
  // of it per slot per season, and the market you get is the one you keep.
  if (state.dealEndedSeason?.[slot] === state.season) return t('finances.endedThisSeason')
  const info = SLOT_BY_ID[slot]
  delete state.deals![slot]
  remember(state, { kind: 'sponsor-ended', clubId: club.id, payload: { slot, name: live.sponsor ?? '' } })
  ;(state.dealReroll ??= {})[slot] = (state.dealReroll?.[slot] ?? 0) + 1
  // the market the summer question described has just been replaced
  dropSlotQuestion(state, slot)
  ;(state.dealEndedSeason ??= {})[slot] = state.season
  // the gates keep the club's own name until somebody new pays for them
  if (slot === 'naming' && club.stadiumBase) club.stadium = club.stadiumBase
  logDecision(state, 'dec.endedSponsor', { sponsor: live.sponsor, slot_k: info.name }, false)
  const v = { icon: info.icon, sponsor: live.sponsor, slot_k: info.name, short: club.short }
  state.news.push({
    id: state.nextId++, week: state.week, season: state.season, type: 'board', read: false,
    subject: `${live.sponsor} released early`,
    body: tIn('en', 'news.sponsorEnded', v),
    k: 'news.sponsorEnded', v,
  })
  return t('finances.dealEnded', { sponsor: live.sponsor })
}

/** Is this clause paying out right now? Deterministic on the world's own state. */
export function clauseActive(state: GameState, clause: ClauseId): boolean {
  if (clause === 'none') return false
  const club = state.clubs[state.userClubId]
  if (!club) return false
  switch (clause) {
    case 'top4': {
      const comp = state.comps[club.leagueId]
      if (!comp?.table?.length) return false
      // sortTable lives in schedule.ts and importing it here would make a cycle,
      // so this ranks on the same keys: points, then difference.
      const rows = [...comp.table].sort((a, b) =>
        (b.pts ?? 0) - (a.pts ?? 0) || ((b.pf ?? 0) - (b.pa ?? 0)) - ((a.pf ?? 0) - (a.pa ?? 0)))
      const pos = rows.findIndex(r => r.teamId === club.id)
      // Before a ball is kicked nobody is top four. A clause that paid on an
      // empty table would hand out the bonus every August for nothing.
      return pos >= 0 && pos < 4 && rows.some(r => (r.p ?? 0) > 0)
    }
    case 'europe':
      return !!state.comps.cc?.table?.some(r => r.teamId === club.id) ||
        !!state.fixtures.some(f => f.compId === 'cc' && (f.homeId === club.id || f.awayId === club.id))
    case 'silverware':
      // a trophy in the last two seasons of the record book
      // this club's cups only: one won at the last job pays no bonus here
      return (state.mgr?.trophies ?? []).some(t => (t.clubId ?? club.id) === club.id && (state.season - (t.season ?? -99)) <= 1)
    case 'crowds': {
      // league and cup gates: a friendly draws 38% interest by design and
      // would drag a sold-out season under the line (the same filter every
      // other crowd aggregate uses)
      const home = state.fixtures.filter(f => f.played && f.homeId === club.id && f.att && f.compId !== 'fr')
      if (home.length < 3) return false
      const avg = home.reduce((s, f) => s + (f.att ?? 0), 0) / home.length
      return avg / Math.max(1, club.capacity) >= 0.9
    }
    default:
      return false
  }
}

/**
 * What one live deal pays this week, clause included.
 *
 * The cap bounds the CLAUSE UPLIFT, not the agreed base. Capping the total was
 * wrong and dealprobe caught it: a sponsor who agreed £100k was paid £91k
 * because the ceiling sat below the contract, which is the game quietly tearing
 * up a deal the manager had signed. A base is a base. What must not run away is
 * clause money stacked on top of a rising market.
 *
 * The finite guard is not decoration. A damaged save with a NaN weekly would
 * otherwise add NaN to club.balance, and from that moment every number in the
 * career is NaN for ever - the same failure a NaN tactic dial once caused for
 * squad condition.
 */
export function dealWeekly(state: GameState, deal: Deal): number {
  const base = Number.isFinite(deal.weekly) ? Math.max(0, deal.weekly) : 0
  const bonus = clauseActive(state, deal.clause) ? (CLAUSES[deal.clause]?.bonus ?? 0) : 0
  const market = marketRate(state.clubs[state.userClubId]?.rep ?? 0, deal.slot)
  const ceiling = Math.max(base, Math.round(market * MAX_UPLIFT))
  const paid = Math.round(base * (1 + bonus))
  return Number.isFinite(paid) ? Math.min(ceiling, paid) : 0
}

/** Every live deal added up: what the commercial department pays this week. */
export function commercialWeekly(state: GameState): number {
  let sum = 0
  for (const slot of SLOTS) {
    const d = state.deals?.[slot.id]
    if (d && d.until >= state.season) sum += dealWeekly(state, d)
  }
  return sum
}

/** The sponsor's name goes over the gates (user: "the naming rights for the
 *  stadium have been sold in game - why is it not updating in game?"). The
 *  traditional name is kept the first time the gates change - stripped of any
 *  sponsor the data itself shipped with, "cinch Stadium at Franklin's
 *  Gardens" style - so successive sponsors replace each other rather than
 *  stacking, and the composed name follows the same real-world convention. */
export function applyStadiumName(state: GameState, sponsor: string) {
  const club = state.clubs[state.userClubId]
  if (!club) return
  club.stadiumBase ??= club.stadium.includes(' at ')
    ? club.stadium.slice(club.stadium.indexOf(' at ') + 4)
    : club.stadium
  club.stadium = `${sponsor} Stadium at ${club.stadiumBase}`
}

/**
 * Take the summer sponsorship question for this slot off the desk (1.8.1).
 *
 * The question names three offers, and the slot can move under it before it
 * is answered: a deal agreed at the negotiating table fills it, and ending the
 * caretaker early rerolls the market it described. Answering it afterwards
 * signed a different sponsor at a different fee than the button showed, or
 * signed nothing at all while the item read as answered. A question whose
 * premise has gone is withdrawn rather than answered wrongly.
 */
export function dropSlotQuestion(state: GameState, slot: SlotId) {
  state.press = state.press.filter(p => p.answered || !p.options.some(o => o.deal?.slot === slot))
}

/** Is this slot free to sign into: empty, lapsed, or held by a caretaker? */
export function slotSignable(state: GameState, slot: SlotId): boolean {
  const live = state.deals?.[slot]
  return !live || live.until < state.season || !!live.auto
}

/** Sign an offer. Replaces whatever was in that slot. */
export function signOffer(state: GameState, offer: Offer): string {
  const club = state.clubs[state.userClubId]
  if (!club) return t('finances.treasuryNoClub')
  const live = state.deals?.[offer.slot]
  // a caretaker the department took on your behalf is a stopgap, not a contract:
  // replacing it is the whole point of being told about it
  if (live && live.until >= state.season && !live.auto) {
    return t('finances.slotAlreadySold', {
      slot: t(SLOT_BY_ID[offer.slot].name).toLowerCase(), sponsor: live.sponsor, year: String(2026 + live.until),
    })
  }
  state.deals ??= {}
  state.deals[offer.slot] = {
    slot: offer.slot, sponsor: offer.sponsor, weekly: offer.weekly, clause: offer.clause,
    from: state.season, until: state.season + offer.years - 1, repAt: club.rep,
  }
  // naming rights actually name the ground - the deal the user could sign
  // without a single letter changing over the gates was the complaint
  if (offer.slot === 'naming') applyStadiumName(state, offer.sponsor)
  logDecision(state, 'dec.signedSponsor', {
    sponsor: offer.sponsor, slot_k: SLOT_BY_ID[offer.slot].name,
    weekly: fmtMoney(offer.weekly), n: offer.years,
  }, true)
  // the length of the deal is a phrase, not a number, so it travels as a plural
  // fragment key: 'one season' built here would reach a French inbox in English
  const k = offer.clause === 'none' ? 'news.sponsorSigned' : 'news.sponsorSignedClause'
  const v = {
    sponsor: offer.sponsor, short: club.short, slot_k: SLOT_BY_ID[offer.slot].name,
    yrs_k: 'news.sponsorYears', n: offer.years,
    weekly: fmtMoney(offer.weekly), clause_k: CLAUSES[offer.clause]?.text ?? 'common.nothing',
    naming_k: offer.slot === 'naming' ? 'news.sponsorNaming' : 'common.nothing', stadium: club.stadium,
  }
  state.news.push({
    id: state.nextId++, week: state.week, season: state.season, type: 'board', read: false,
    subject: `${offer.sponsor} sign on with ${club.short}`,
    body: tIn('en', k, v),
    k, v,
  })
  return t('finances.dealDone', { sponsor: offer.sponsor, weekly: fmtMoney(offer.weekly), years: offer.years === 1 ? t('finances.oneSeason') : t('finances.seasons', { n: offer.years }) })
}

/**
 * Season rollover: retire the deals that have run their course and tell the
 * manager, so an empty slot is a decision he knows he is making rather than a
 * quiet hole in the accounts.
 */
export function expireDeals(state: GameState) {
  if (!state.deals) return
  const club = state.clubs[state.userClubId]
  if (!club) return
  for (const slot of SLOTS) {
    const d = state.deals[slot.id]
    if (!d || d.until >= state.season) continue
    // The department does not leave the front of the shirt blank. It takes the
    // best thing on its desk, which is below the going rate because nobody
    // negotiated it - see CARETAKER_RATE for why this is a discount and not a
    // cliff.
    const rate = Math.round(marketRate(club.rep, slot.id) * CARETAKER_RATE)
    const h = hash(state.seed, `auto|${slot.id}|${state.season}|${club.id}`)
    const names = NAMES[slot.id]
    state.deals[slot.id] = {
      slot: slot.id, sponsor: names[h % names.length], weekly: rate, clause: 'none',
      from: state.season, until: state.season + 1, repAt: club.rep, auto: true,
    }
    // the new caretaker's name goes over the gates like anybody else's
    if (slot.id === 'naming') applyStadiumName(state, names[h % names.length])
    const v = {
      icon: slot.icon, sponsor: d.sponsor, slot_k: slot.name,
      newSponsor: names[h % names.length], rate: fmtMoney(rate),
    }
    state.news.push({
      id: state.nextId++, week: state.week, season: state.season, type: 'board', read: false,
      subject: `${d.sponsor} deal expires`,
      body: tIn('en', 'news.sponsorExpires', v),
      k: 'news.sponsorExpires',
      v,
    })
  }
}

/**
 * A world that has never seen this system has to start with its shirt sold, or
 * every existing save loses its commercial income overnight and every new career
 * starts poorer than the balance sheet it was calibrated against.
 *
 * So an untouched club is INHERITED fully sold, at market rate, on staggered
 * expiries. That is both the safe migration and the truer fiction: you do not
 * arrive at a club with the front of its shirt blank.
 */
export function seedDeals(state: GameState) {
  const club = state.clubs[state.userClubId]
  if (!club) return
  if (state.deals) {
    // A SAVE FROM BEFORE THE SLEEVE (1.8.0). Its shirt deal was struck at the
    // old, larger share, which is fairly read as covering the sleeve too, so
    // nothing is added to the income: the sleeve arrives as a slot whose term
    // has already run, open to offers today, and the department takes a
    // stopgap for it at the next rollover like any other lapsed slot.
    if (!state.deals.sleeve) {
      const h = hash(state.seed, `inherit|sleeve|${club.id}`)
      state.deals.sleeve = {
        slot: 'sleeve', sponsor: NAMES.sleeve[h % NAMES.sleeve.length],
        weekly: 0, clause: 'none', from: state.season - 1, until: state.season - 1, repAt: club.rep,
      }
    }
    return
  }
  state.deals = {}
  for (const slot of SLOTS) seedSlot(state, slot.id)
}

/** What a club's own slot is inherited with: the sponsor, and whether the
 *  ground keeps its traditional name. */
function inheritedSponsor(state: GameState, slot: SlotId, clubId: string, stadium: string) {
  const i = SLOTS.findIndex(x => x.id === slot)
  const h = hash(state.seed, `inherit|${slot}|${clubId}`)
  const names = NAMES[slot]
  // THE INHERITED NAMING SPONSOR IS WHOEVER IS ALREADY OVER THE GATES.
  // Half the data's grounds ship with their real sponsor in the name
  // ("cinch Stadium at Franklin's Gardens"), and inventing a second
  // sponsor for a slot the name says is sold would put the deal card and
  // the gates in permanent disagreement (user: "the naming rights for the
  // stadium have been sold in game - why is it not updating?"). A ground
  // with no sponsor in its name keeps its traditional name and the
  // fictional inheritor - renaming Sandy Park on day one would be worse.
  const dataSponsor = slot === 'naming'
    ? (/^(.*?) Stadium at /.exec(stadium) ?? /^(.*?) at /.exec(stadium))?.[1] ?? null
    : null
  return {
    sponsor: dataSponsor ?? names[h % names.length],
    keepName: slot === 'naming' && !dataSponsor,
    // staggered, so all three do not fall due in the same summer
    years: 1 + ((h + i) % 3),
  }
}

function seedSlot(state: GameState, slot: SlotId) {
  const club = state.clubs[state.userClubId]
  const inh = inheritedSponsor(state, slot, club.id, club.stadium)
  ;(state.deals ??= {})[slot] = {
    slot, sponsor: inh.sponsor,
    weekly: marketRate(club.rep, slot), clause: 'none',
    from: state.season,
    until: state.season + inh.years,
    repAt: club.rep,
    ...(inh.keepName ? { keepName: true } : {}),
  }
}

/**
 * A NEW CLUB HAS ITS OWN SPONSORS (2.0.1, A-1). Deals, talks and the summer
 * sponsor questions belong to the club, not to the manager: they used to
 * travel with him, so a man resigning from Bath was paid Bath's fees at
 * Ealing. jobs.ts takeJob, once userClubId is the new club.
 */
export function newClubDeals(state: GameState) {
  delete state.deals
  delete state.talks
  delete state.dealReroll
  state.dealEndedSeason = undefined
  state.press = state.press.filter(p => p.answered || !p.options.some(o => o.deal))
  seedDeals(state)
}

/**
 * THE SAVES THAT ALREADY CARRIED THEM OVER (2.0.1, A-1/A-2). A deal carries
 * no club id, so a live deal is only replaced where the save itself shows it
 * was struck for another club:
 *
 *  - nothing is touched unless the history book has this job open AND a
 *    closed job at another club;
 *  - a department stopgap is named from (slot, season, club), so one whose
 *    name is not this club's was taken for another;
 *  - a deal dated before this job began, in no earlier spell at this club;
 *  - a deal dated the season he arrived, only if this job's own decision
 *    ledger has no signing of it and it is what a previous club inherited, or
 *    the inbox story of its signing names a previous club.
 *
 * `ground` is the club's ground as the data ships it, put back when the
 * carried naming sponsor had been painted over the gates.
 */
export function repairCarriedDeals(state: GameState, ground?: string) {
  const deals = state.deals
  const club = state.clubs[state.userClubId]
  if (!deals || !club || state.unemployed) return
  const tenures = state.hist?.tenures ?? []
  const open = tenures.find(x => x.clubId === club.id && x.to == null)
  const others = tenures.filter(x => x.clubId !== club.id)
  if (!open || !others.length) return
  const spells = tenures.filter(x => x.clubId === club.id && x !== open)
  const careerStart = Math.min(...tenures.map(x => x.from))
  const theirs = new Set(others.map(x => state.clubs[x.clubId]?.short))

  for (const { id: slot } of SLOTS) {
    const d = deals[slot]
    if (!d || d.until < state.season) continue
    let foreign = false
    if (d.auto) {
      foreign = d.sponsor !== NAMES[slot][hash(state.seed, `auto|${slot}|${d.from}|${club.id}`) % NAMES[slot].length]
    } else if (d.from < open.from) {
      foreign = !spells.some(x => d.from >= x.from && d.from <= (x.to ?? d.from))
    } else if (d.from === open.from) {
      const signedHere = (state.decisions ?? []).some(x =>
        x.k === 'dec.signedSponsor' && x.season === d.from && x.v?.sponsor === d.sponsor)
      const inheritedElsewhere = d.from === careerStart && !d.perf
        && d.sponsor !== inheritedSponsor(state, slot, club.id, ground ?? club.stadium).sponsor
        && others.some(x => d.sponsor === inheritedSponsor(state, slot, x.clubId, state.clubs[x.clubId]?.stadium ?? '').sponsor)
      const signedElsewhere = state.news.some(n =>
        !!n.k?.startsWith('news.sponsorSigned') && n.season === d.from
        && n.v?.sponsor === d.sponsor && theirs.has(String(n.v?.short)))
      foreign = !signedHere && (inheritedElsewhere || signedElsewhere)
    }
    if (!foreign) continue
    if (slot === 'naming' && club.stadium.startsWith(`${d.sponsor} Stadium at `)) {
      club.stadium = ground ?? club.stadiumBase ?? club.stadium
      delete club.stadiumBase
    }
    seedSlot(state, slot)
  }
}
