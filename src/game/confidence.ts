// ---- CONFIDENCE, AND WHY (2.0.3; owner: "confidence is a big thing") ----
//
// Every player has a confidence out of 100, 50 being level, made of three
// things the profile names:
//
//   form       his last three match ratings (devproject.confidence, as ever).
//              Read, never stored.
//   selection  whether he has been starting or left out of his club's matchday
//              squad lately (Player.cfSel, -1..1)
//   country    a call-up lifts it, being left out of the squad knocks it
//              (Player.cfNat, -1..1). Good games wear a knock off; a week wears
//              a little off either way.
//
// WHAT COUNTS ON MATCH DAY, AND WHAT IS NOT COUNTED TWICE. Form already reaches
// the pitch through p.form (selection.ts frmC) and, for a confidence player,
// through formtraits.traitDayF. So confDayF carries selection and country only.
// Morale is a separate thing (the dressing room) and is not an input here. A
// confidence player (formTraits conf) feels selection and country twice as much.
//
// Off (release2 confidence): nothing is written or read, to the bit.
// Arithmetic only, no draw on any stream, nothing takes an id.
import type { GameState, Player } from './model'
import { absWeek } from './model'
import { confidence as formConfidence } from './devproject'
import { formTraits } from './formtraits'
import { nationVars } from './nations'
import { R2 } from './release2'
import { clamp } from './rng'

const SEL_K = 0.012
const NAT_K = 0.015
const KICK_SEL = 0.008
const KICK_NAT = 0.012
/** how far one match moves the selection run toward what just happened */
const SEL_STEP = 0.25
const SEL_START = 1
const SEL_BENCH = 0.2
const SEL_OUT = -0.6
export const NAT_CALLED = 0.6
export const NAT_LEFT = -0.8
/** a match mark that counts as a good game */
export const GOOD_GAME = 6.8

const round = (v: number) => Math.round(clamp(v, -1, 1) * 100) / 100
/** nothing to say is stored as nothing, so most of the world costs no save */
const tidy = (v: number) => (Math.abs(v) < 0.04 ? undefined : round(v))
const swing = (seed: number, p: Player) => (formTraits(seed, p.id).conf ? 2 : 1)

/** The match-day multiplier: selection and country only (see the header). */
export function confDayF(state: GameState, p: Player): number {
  if (!R2.confidence || (!p.cfSel && !p.cfNat)) return 1
  return 1 + (SEL_K * (p.cfSel ?? 0) + NAT_K * (p.cfNat ?? 0)) * swing(state.seed, p)
}

/** What the same two add to (or take from) a kick at goal. */
export function confKick(state: GameState, p: Player): number {
  if (!R2.confidence || (!p.cfSel && !p.cfNat)) return 0
  return (KICK_SEL * (p.cfSel ?? 0) + KICK_NAT * (p.cfNat ?? 0)) * swing(state.seed, p)
}

/** After a competitive club match: who started, who was in the 23, who was
 *  fit and left out. A man who could not be picked is not marked either way. */
export function noteSelection(state: GameState, clubId: string, starters: ReadonlySet<number>, squad: ReadonlySet<number>): void {
  if (!R2.confidence) return
  for (const id of state.clubs[clubId]?.players ?? []) {
    const p = state.players[id]
    if (!p) continue
    const inIt = starters.has(id) || squad.has(id)
    if (!inIt && (p.injury || p.bans > 0 || p.natSquad || p.onLoan || p.acad)) continue
    const to = starters.has(id) ? SEL_START : inIt ? SEL_BENCH : SEL_OUT
    p.cfSel = tidy((p.cfSel ?? 0) + SEL_STEP * (to - (p.cfSel ?? 0)))
  }
}

/** A match played: a good game wears most of a knock off, any game a little. */
export function noteGame(p: Player, rating: number): void {
  if (!R2.confidence || !p.cfNat || p.cfNat >= 0) return
  p.cfNat = tidy(Math.min(0, p.cfNat + (rating >= GOOD_GAME ? 0.35 : 0.05)))
}

/** Named in his country's squad. */
export function natCalled(state: GameState, p: Player): void {
  if (!R2.confidence) return
  p.natIn = true
  p.cfNat = Math.max(p.cfNat ?? 0, NAT_CALLED)
  p.cfNatAt = absWeek(state.season, state.week)
}

/** Fit, eligible, expecting it, and not in the squad. */
export function natLeft(state: GameState, p: Player): void {
  if (!R2.confidence) return
  delete p.natIn
  p.cfNat = NAT_LEFT
  p.cfNatAt = absWeek(state.season, state.week)
}

/** The men who were in this country's last squad and are not in this one.
 *  `could` is the caller's test that he could have been picked at all. */
export function natOmitted(state: GameState, nat: string, named: ReadonlySet<number>, could: (p: Player) => boolean): void {
  if (!R2.confidence) return
  for (const p of Object.values(state.players)) {
    if (p.natIn && p.nat === nat && !named.has(p.id) && !p.injury && could(p)) natLeft(state, p)
  }
}

/** The weekly fade: a lift or a knock does not last for ever. */
export function confWeek(state: GameState): void {
  if (!R2.confidence) return
  for (const p of Object.values(state.players)) {
    if (p.cfNat) p.cfNat = tidy(p.cfNat - Math.sign(p.cfNat) * Math.min(Math.abs(p.cfNat), p.cfNat > 0 ? 0.04 : 0.02))
  }
}

/** The summer: everybody starts level. Who was in the last squad is kept. */
export function confNewSeason(p: Player): void {
  delete p.cfSel
  delete p.cfNat
  delete p.cfNatAt
}

export type ConfBand = 'veryHigh' | 'high' | 'level' | 'low' | 'veryLow'
export interface ConfReason { k: string; v?: Record<string, string | number>; up: boolean }

export function confBand(v: number): ConfBand {
  return v >= 72 ? 'veryHigh' : v >= 58 ? 'high' : v > 42 ? 'level' : v > 28 ? 'low' : 'veryLow'
}

/** The profile's figure and the reasons behind it. */
export function confReport(state: GameState, p: Player): { value: number; band: ConfBand; reasons: ConfReason[] } {
  const form = formConfidence(state, p)
  const sel = p.cfSel ?? 0
  const nat = p.cfNat ?? 0
  const value = Math.round(clamp(50 + 25 * form + 10 * sel + 15 * nat, 0, 100))
  const reasons: ConfReason[] = []
  const last = (p.ratings ?? []).slice(-3)
  if (Math.abs(form) >= 0.2 && last.length) {
    const avg = (last.reduce((a, b) => a + b, 0) / last.length).toFixed(1)
    reasons.push({ k: form > 0 ? 'conf.formUp' : 'conf.formDown', v: { r: avg, n: last.length }, up: form > 0 })
  }
  if (sel >= 0.3) reasons.push({ k: 'conf.selUp', up: true })
  else if (sel <= -0.2) reasons.push({ k: 'conf.selDown', up: false })
  if (nat) reasons.push({ k: nat > 0 ? 'conf.natUp' : 'conf.natDown', v: nationVars(p.nat), up: nat > 0 })
  return { value, band: confBand(value), reasons }
}
