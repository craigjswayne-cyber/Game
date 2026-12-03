// The board's secondary season objectives - FM-style side quests with
// real consequences at the end-of-season review.

import type { GameState, Player } from './model'
import { isDerby } from './rivalries'

export interface ObjectiveDef {
  id: string
  /** An i18n KEY, not the words. Screens run it through t(); the board's own
   *  letters run it through tIn('en', …) so a career's paperwork stays English. */
  textKey: (state: GameState) => string
  /** evaluated at rollover, before season structures are wiped */
  met: (state: GameState) => boolean
  applies: (state: GameState) => boolean
  /**
   * Is met() a thing that has HAPPENED, or a condition that merely holds today?
   *
   * Reported live, from a new Bedford save: "one of the season objectives had
   * been completed without a game being played." Correct - the board's brief was
   * "finish the season in the black", the club opens with £240k in the bank, so
   * the screen ticked it green in week 1 before a ball was kicked.
   *
   * Three of the four are achievements: six starts given, a derby won, the
   * knockouts reached. Once true they are true forever, so a tick is honest the
   * moment it appears. Balancing the books is not - it is a standing condition
   * that can flip either way every week and only means anything at the final
   * whistle of the season. It is judged the same way at rollover; what changes is
   * that the screen no longer calls it done while there is a season left to lose
   * it in.
   */
  banked: boolean
}

/** Did he come through this club's academy? (the 'youth' brief) */
export function isClubAcademyPlayer(s: GameState, p: Player): boolean {
  if (p.clubId !== s.userClubId) return false
  if (p.acad && !p.demoted) return true
  return !!p.homegrown && (p.gradClub ?? s.userClubId) === s.userClubId
}

/** Starts this season by the club's academy players on its books. */
export function academyStarts(s: GameState): number {
  return s.clubs[s.userClubId].players
    .map(id => s.players[id])
    .filter((p): p is Player => !!p && isClubAcademyPlayer(s, p))
    .reduce((sum, p) => sum + p.stats.starts, 0)
}

export const OBJECTIVE_DEFS: ObjectiveDef[] = [
  {
    id: 'youth',
    textKey: () => 'objectives.youth',
    // ACADEMY PLAYERS, NOT AN AGE (owner, round 6). The brief counted any
    // man of 21 or under, so a bought 20-year-old ticked it for a club whose
    // academy never produced a soul. Now it is starts by men who came through
    // THIS club's academy: a graduate (homegrown, and the academy he left was
    // ours; a graduate from before gradClub was stamped is taken as ours) or
    // a scholar still in it. A man sent down by hand is not a scholar.
    met: s => academyStarts(s) >= 6,
    applies: () => true,
    // cumulative starts: once six are given they cannot be taken back
    banked: true,
  },
  {
    id: 'derby',
    textKey: () => 'objectives.derby',
    met: s => s.fixtures.some(f => {
      if (!f.played || !isDerby(f.homeId, f.awayId)) return false
      const us = f.homeId === s.userClubId ? f.homeScore : f.awayId === s.userClubId ? f.awayScore : -1
      if (us < 0) return false
      const them = f.homeId === s.userClubId ? f.awayScore : f.homeScore
      return us > them
    }),
    applies: s => s.fixtures.some(f =>
      (f.homeId === s.userClubId || f.awayId === s.userClubId) && isDerby(f.homeId, f.awayId)),
    // a derby won is a derby won
    banked: true,
  },
  {
    id: 'cup',
    textKey: () => 'objectives.europe',
    met: s => s.fixtures.some(f => f.compId === 'cc' && !!f.stage &&
      (f.homeId === s.userClubId || f.awayId === s.userClubId)),
    applies: s => (s.comps['cc']?.teamIds ?? []).includes(s.userClubId),
    // reaching the knockouts is a fact about the fixture list
    banked: true,
  },
  {
    id: 'books',
    textKey: () => 'objectives.books',
    // organic funds only: a board injection (grants.ts) raises the balance and
    // writes what it added into injectedThisSeason, so a bought pound can be a
    // rescue but never a ticked objective (grantprobe holds this)
    met: s => s.clubs[s.userClubId].balance - (s.injectedThisSeason ?? 0) >= 0,
    applies: () => true,
    // NOT BANKED: in credit today says nothing about May.
    banked: false,
  },
  // ---- the variety pool (round 25C, user: "get achievements into the news
  // and add a bit more variety... season-long objectives"). Same discipline
  // as the originals: every def states whether met() is a fact that has
  // HAPPENED or a condition that merely holds today, and none can read true
  // in week 1 of a fresh career (scripts/objprobe.ts holds that).
  {
    id: 'tries',
    textKey: () => 'objectives.tries',
    met: s => {
      const comp = s.comps[s.clubs[s.userClubId].leagueId]
      const row = comp?.table.find(r => r.teamId === s.userClubId)
      return (row?.tf ?? 0) >= 55
    },
    applies: () => true,
    // tries scored cannot be unscored
    banked: true,
  },
  {
    id: 'scalp',
    textKey: () => 'objectives.scalp',
    met: s => s.fixtures.some(f => {
      if (!f.played) return false
      const us = f.homeId === s.userClubId ? f.homeScore : f.awayId === s.userClubId ? f.awayScore : -1
      if (us < 0) return false
      const themId = f.homeId === s.userClubId ? f.awayId : f.homeId
      const them = f.homeId === s.userClubId ? f.awayScore : f.homeScore
      const opp = s.clubs[themId]
      return !!opp && opp.rep >= s.clubs[s.userClubId].rep + 8 && us > them
    }),
    // only asked of a club that will actually meet a bigger name
    applies: s => Object.values(s.clubs).some(c => c.rep >= s.clubs[s.userClubId].rep + 8),
    // a scalp taken is taken
    banked: true,
  },
  {
    id: 'fortress',
    textKey: () => 'objectives.fortress',
    met: s => {
      const leagueId = s.clubs[s.userClubId].leagueId
      return s.fixtures.filter(f =>
        f.played && f.compId === leagueId && f.homeId === s.userClubId &&
        f.homeScore > f.awayScore).length >= 8
    },
    applies: () => true,
    // home wins stay won
    banked: true,
  },
]

/** Pick this season's secondary objectives for the user's club. */
/**
 * Three objectives a season, rotating (user: "add a bit more variety").
 *
 * The academy brief is standing - blooding kids is what a board always wants -
 * and the other two rotate through whatever applies this season, keyed on
 * (seed, season) so the same save always deals the same board but next season
 * deals a different one. Deterministic arithmetic, no rng stream.
 */
/**
 * ---- WHAT A SIDE QUEST IS WORTH, TO THIS CLUB ----
 *
 * A met secondary objective paid a flat £250,000, to everybody.
 *
 * That is four per cent of Toulouse's transfer budget and SIX TIMES the whole
 * budget of a club in the women's Championship. A National One side asked to
 * blood two academy players and given more than twice its own budget for doing
 * it has not been rewarded, it has been rescued, and the reward stops meaning
 * anything at the top while it breaks the economy at the bottom.
 *
 * Same fault as the pre-season camp that asked a Championship club for
 * £400,000, and found the same way: by asking what every figure in the game
 * looks like to the club that receives it rather than in the abstract.
 *
 * A share of the budget, floored so it is always worth having and capped at the
 * old figure so nothing at the top of the game changes at all.
 */
export function objectiveBonus(budget: number): number {
  const raw = Math.min(250_000, Math.max(15_000, budget * 0.12))
  return raw < 100_000 ? Math.round(raw / 1_000) * 1_000 : Math.round(raw / 25_000) * 25_000
}

export function pickObjectives(state: GameState): string[] {
  const out: string[] = ['youth']
  const pool = OBJECTIVE_DEFS.filter(o => o.id !== 'youth' && o.applies(state))
  for (let i = 0; i < pool.length && out.length < 3; i++) {
    const idx = (state.seed + state.season * 7 + i * 3) % pool.length
    const pick = pool[idx]
    if (!out.includes(pick.id)) out.push(pick.id)
  }
  // the walk above can collide on small pools; fill from the front
  for (const o of pool) if (out.length < 3 && !out.includes(o.id)) out.push(o.id)
  // A DIFFERENT HAND EVERY SEASON (1.9.19). The walk moves on with the season,
  // but the pool changes size as objectives stop and start applying, and the
  // two can cancel: a world re-dealt by a new league gave one manager derby,
  // tries and youth twice running. If the hand is last season's, the last
  // card is changed for the first in the pool he was not dealt. A new game
  // has no last season, so nothing about a first hand moves.
  const last = state.objectives ?? []
  if (last.length === out.length && out.every(id => last.includes(id))) {
    const fresh = pool.find(o => !out.includes(o.id))
    if (fresh) out[out.length - 1] = fresh.id
  }
  return out
}

export function objectiveById(id: string): ObjectiveDef | undefined {
  return OBJECTIVE_DEFS.find(o => o.id === id)
}
