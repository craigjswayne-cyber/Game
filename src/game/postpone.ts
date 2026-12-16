/**
 * ---- CALLED OFF: THE PITCH INSPECTION AND THE REARRANGED GAME (2.0) ----
 *
 * Owner, 5 Dec 2026: match-day conditions with real implications, and
 * "postponements should be low too". A club field with a poor pitch in the
 * depth of a northern winter loses a game now and then to frost or to
 * standing water; a stadium with undersoil heating, an artificial pitch or a
 * well kept surface (the pitch facility at 4 or 5 stands for both the heating
 * and the drainage) almost never does. Overall about one league fixture in two
 * hundred, almost all of them small grounds between December and February.
 *
 * WHAT IS INSPECTED. League fixtures only. A final at a neutral ground, a
 * knockout tie and a Test are never called off: the real competitions move
 * heaven and earth to play those, and the calendar has no week to put them in.
 *
 * WHEN. As each week opens (season.ts, straight after the advance), so the
 * manager learns on Monday that Saturday is off, and again before the week's
 * fixtures are played, which finds nothing new: the inspection is a hash of
 * the world's seed, the season, the fixture and the week, never the shared
 * dice, so asking twice gets the same answer.
 *
 * WHERE IT GOES. The first later week in which both clubs have no fixture at
 * all and which no competition of theirs might yet need for a knockout tie.
 * If there is none before the league's last round, the latest week up to that
 * round where neither club already has two games, as a midweek game (the
 * Wednesday before that Saturday): calendar rule 6 already lets a midweek game
 * share a week with a weekend one. If even that fails the game is played as
 * planned: the referee passes the pitch on a second look.
 *
 * (A storm that abandoned a match was in the first 2.0 cut and was taken out,
 * owner 6 Dec 2026. Old saves are tidied on load, save.ts migrateLightning.)
 */
import type { Fixture, GameState, Weather } from './model'
import { SEASON_WEEKS } from './model'
import { mulberry32 } from './rng'
import { genderOf } from './gender'
import { windowSpans } from './calendar'
import { groundYear, matchConditions, pitchLevelOf, surfaceOf } from './conditions'
import { planDay, type DayPlan } from './match/elements'
import { tIn } from './i18n'
import { R2 } from './release2'

export type CallOff = 'frozen' | 'waterlogged'

/** a fixture the calendar can move: a league round between two clubs, at a
 *  club's own ground, not yet played */
export function canRearrange(state: GameState, fx: Fixture): boolean {
  if (fx.played || fx.stage || fx.venue || fx.devSide || fx.tourMatch) return false
  const comp = state.comps[fx.compId]
  if (!comp || comp.type !== 'league') return false
  return !!state.clubs[fx.homeId] && !!state.clubs[fx.awayId]
}

/** the day a fixture would have, exactly as beginMatch builds it */
export function dayOf(state: GameState, fx: Fixture, weather: Weather = fx.weather ?? matchConditions(state, fx)): DayPlan {
  const host = state.clubs[fx.homeId]
  return planDay(state, fx, weather, {
    capacity: fx.venue?.capacity ?? host?.capacity ?? 20000,
    surface: surfaceOf(state, fx),
    pitchLevel: pitchLevelOf(host),
  })
}

/** How much a ground resists the weather: 1 a club field at the mercy of it,
 *  near 0 a ground that can heat and drain its pitch. Exported for the probe. */
export function exposure(state: GameState, fx: Fixture): number {
  const host = state.clubs[fx.homeId]
  if (!host) return 0
  const cap = host.capacity ?? 20000
  const surface = surfaceOf(state, fx)
  const pitch = pitchLevelOf(host)
  if (surface === 'artificial') return 0
  if (cap >= 15000 || pitch >= 4) return 0.02
  // the smaller the ground, the less it has spent on the grass
  return (cap < 3000 ? 1 : cap < 8000 ? 0.6 : 0.3) * (pitch <= 1 ? 1.3 : pitch === 2 ? 1 : 0.7)
}

/**
 * THE PITCH INSPECTION. Null when the game is on. No draw on the shared dice:
 * a hash of the seed, the season, the fixture and the week it is to be played
 * in, so a rearranged game is inspected afresh on its new date.
 */
export function inspectPitch(state: GameState, fx: Fixture): CallOff | null {
  if (!canRearrange(state, fx)) return null
  const { winter } = groundYear(state, fx)
  if (winter < 0.7) return null
  const expo = exposure(state, fx)
  if (expo <= 0) return null
  const weather = matchConditions(state, fx)
  const day = dayOf(state, fx, weather)
  const u = mulberry32(((state.seed ^ Math.imul((fx.id | 0) + 11, 0x5BE0CD19) ^ Math.imul(state.season | 0, 0x1F83D9AB)
    ^ Math.imul(fx.week | 0, 0x7137449)) >>> 0) || 1)()
  // FROST: the ground was already hard (elements.ts frozen) and nothing under it is warm
  const pFrost = day.frozen ? 0.24 * expo : 0
  // STANDING WATER: a downpour or snow on a pitch that cannot shift it
  const s0 = day.ticks[0]
  const heavy = weather === 'Snow' ? 1 : weather === 'Rain' ? Math.max(0, (s0.rain - 0.6) / 0.3) : 0
  const pWater = heavy * (1 - day.drains) ** 2 * 0.1 * expo * (winter - 0.7) / 0.3
  if (u < pFrost) return 'frozen'
  if (u < pFrost + pWater) return 'waterlogged'
  return null
}

/** the last week a league fixture may be played in: its last round, and in
 *  any case before the competition's first knockout week */
function deadlineOf(state: GameState, fx: Fixture): number {
  const comp = state.comps[fx.compId]
  if (!comp) return fx.week
  let last = Math.max(...(comp.weeksByRound ?? [fx.week]))
  if (comp.koWeeks?.length) last = Math.min(last, Math.min(...comp.koWeeks) - 1)
  return Math.min(last, SEASON_WEEKS)
}

/**
 * Where a called-off fixture goes: the first later week both clubs have free,
 * else a midweek slot in the latest week up to the deadline in which neither
 * club already has two games. Null when there is nowhere to put it.
 */
export function findSlot(state: GameState, fx: Fixture): { week: number; midweek: boolean } | null {
  const from = state.week + 1
  const to = deadlineOf(state, fx)
  if (to < from) return null
  const teams = [fx.homeId, fx.awayId]
  // the weeks a competition of either club holds for knockout ties: a club
  // free there today may be drawn into a tie there tomorrow
  const held = new Set<number>()
  for (const c of Object.values(state.comps)) {
    if (!c.teamIds?.some(t => teams.includes(t))) continue
    for (const w of c.koWeeks ?? []) held.add(w)
  }
  // the women's leagues pause for every Test window (calendar rule 3)
  const g = genderOf(state)
  if (g === 'w') {
    for (const c of Object.values(state.comps)) {
      if (c.type !== 'intl') continue
      for (const [a, b] of windowSpans(c.id, g)) for (let w = a; w <= b; w++) held.add(w)
    }
  }
  const games = new Map<string, number>()
  const mid = new Set<string>()
  for (const f of state.fixtures) {
    if (f === fx || f.devSide || f.week < from - 1 || f.week > to + 1) continue
    for (const t of teams) {
      if (f.homeId !== t && f.awayId !== t) continue
      const k = `${t}|${f.week}`
      games.set(k, (games.get(k) ?? 0) + 1)
      if (f.midweek) mid.add(k)
    }
  }
  const n = (t: string, w: number) => games.get(`${t}|${w}`) ?? 0
  // THE NEAREST DATE (release2 midweekRearrange; QA S1, 16 Dec). Most games
  // went to the next free weekend, often six to nine weeks on, and only 2 of
  // 132 went midweek. Real rearrangements are usually within a few weeks,
  // and midweek is common below the top flight. So the first of the next
  // MIDWEEK_WITHIN weeks with a free weekend or a legal midweek wins (a free
  // weekend first in the same week). Legal midweek, as below, and the rest
  // rule: neither club has another midweek game that week or the weeks
  // either side of it (rule 6 lets a midweek game share a week with a weekend
  // one; never two midweeks running).
  if (R2.midweekRearrange) {
    const MIDWEEK_WITHIN = 3
    const midNear = (t: string, w: number) => mid.has(`${t}|${w - 1}`) || mid.has(`${t}|${w}`) || mid.has(`${t}|${w + 1}`)
    for (let w = from; w <= Math.min(to, from + MIDWEEK_WITHIN - 1); w++) {
      if (held.has(w)) continue
      if (teams.every(t => n(t, w) === 0)) return { week: w, midweek: false }
      if (teams.every(t => n(t, w) <= 1 && !midNear(t, w))) return { week: w, midweek: true }
    }
  }
  for (let w = from; w <= to; w++) {
    if (held.has(w)) continue
    if (teams.every(t => n(t, w) === 0)) return { week: w, midweek: false }
  }
  for (let w = to; w >= from; w--) {
    if (held.has(w)) continue
    if (teams.every(t => n(t, w) <= 1 && !mid.has(`${t}|${w}`))) return { week: w, midweek: true }
  }
  return null
}

/** Move a fixture to its new date and tell the manager, if it is his. False
 *  when there is no date to move it to (the game is then played as planned). */
export function rearrange(state: GameState, fx: Fixture, why: CallOff): boolean {
  const slot = findSlot(state, fx)
  if (!slot) return false
  fx.postponedFrom ??= fx.week
  fx.postponedWhy = why
  fx.week = slot.week
  if (slot.midweek) fx.midweek = true
  else delete fx.midweek
  // a fresh afternoon on the new date: its own sky, its own gate
  fx.played = false
  fx.homeScore = 0; fx.awayScore = 0; fx.homeTries = 0; fx.awayTries = 0
  fx.tableApplied = false
  delete fx.weather; delete fx.att; delete fx.events; delete fx.motm; delete fx.derby
  const mine = !state.unemployed && (fx.homeId === state.userClubId || fx.awayId === state.userClubId)
  if (mine) {
    const v = {
      home: state.clubs[fx.homeId]?.short ?? fx.homeId,
      away: state.clubs[fx.awayId]?.short ?? fx.awayId,
      why_k: why === 'frozen' ? 'news.ppFrozen' : 'news.ppWater',
      mid_k: slot.midweek ? 'news.ppMidweek' : 'news.ppWeekend',
    }
    state.news.push({
      id: state.nextId++, week: state.week, season: state.season, type: 'general', read: false,
      subject: tIn('en', 'news.postponedSubj', v), body: tIn('en', 'news.postponed', v),
      k: 'news.postponed', v,
    })
  }
  return true
}

/** The week's inspections: every league fixture still to be played this week.
 *  Idempotent within a week (see the header). */
export function pitchInspections(state: GameState): void {
  for (const fx of state.fixtures) {
    if (fx.week !== state.week || fx.played) continue
    const why = inspectPitch(state, fx)
    if (why) rearrange(state, fx, why)
  }
}
