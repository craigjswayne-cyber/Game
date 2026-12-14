// ---- THE PHILOSOPHY AND THE PLAN (Craig, 12 Dec, M2) ----
//
// "Coaching philosophy picked at the start must interact with tactics: e.g.
// high-offload philosophy but kicking tactics -> team confused. Every click
// has ramifications."
//
// The philosophy chosen on the new-career screen used to set four dials on
// the first day and then vanish: nothing remembered it, so a manager who
// promised an offloading game and then kicked everything paid nothing for it.
// Now it is the manager's, stored on the career (GameState.mgrStyle), and a
// game plan that pulls the opposite way costs the side something until the
// players have got used to it.
//
// WHAT COUNTS AS PULLING THE OPPOSITE WAY. Each of the four dials the
// philosophy has a view on (its preset sits ten or more from the middle):
// the plan's dial on the OTHER side of the middle by ten or more. A plan
// that merely tones the idea down (offload philosophy, kicking 45) is not a
// clash; offload with kicking 70 is. How hard it pulls is read from how far
// both sit from the middle, 0 to 1, and the worst dial is the one that counts
// (two clashes do not stack: a side is confused or it is not).
//
// THE COST, about the size of a man out of position. At full pull, in the
// first week, the side's attack and kicking units lose 6% and its breakdown
// 3%: the plan is what it is carrying out. Defence is untouched (nobody asked
// it to do anything new). The out-of-position cost is 8% on one man in a
// second shirt; authority.ts's EXEC_BITE, the room not believing in the plan,
// is 7% on attack, defence and breakdown. This sits beside them.
//
// AND IT FADES. The squad gets used to a plan: the cost falls by a quarter
// each week the same clash has been in place, and is gone in the fifth. The
// clock is the clash itself (which dials, which way), so changing to a
// different clash starts it again, and going back to one the side already
// knows does not.
//
// FAIR TO EVERY CLUB. The same rule reads every club side's own coach: an AI
// club's dials are its coach's philosophy (philosophy.ts applyPhilosophy), so
// it never clashes on its own; when its coach sets a one-week plan for the
// manager (oppcoach.ts setUpForUser), that plan is held to the same test, and
// a counter that turns his idea of the game upside down is paid for in the
// same coin. Measured in scripts/philclashprobe.ts.
//
// Deterministic: no draw from any rng. Old saves have no mgrStyle and play
// exactly as before.
import type { Club, GameState, Tactic } from './model'
import { absWeek } from './model'
import { COACHING_STYLES } from './tactics'
import { PHILOSOPHY_BY_ID } from './philosophy'
import { t } from './i18n'
import { R2 } from './release2'

export type ClashAxis = 'style' | 'tempo' | 'kicking' | 'aggression'
const AXES: ClashAxis[] = ['style', 'tempo', 'kicking', 'aggression']

/** the most a fresh, full clash takes off attack and kicking (breakdown half) */
export const CLASH_MAX = 0.06
/** weeks for the squad to get used to it */
export const CLASH_WEEKS = 4
/** how far from the middle a dial must sit to have a view, either side */
const VIEW = 10

export interface Clash {
  /** the dial that pulls hardest against the philosophy */
  axis: ClashAxis
  /** which way the plan pulls it: 'up' (more of it) or 'down' */
  dir: 'up' | 'down'
  /** 0..1 how hard */
  degree: number
  /** the record key: which dials, which way */
  sig: string
  /** every dial that clashes, worst first */
  axes: ClashAxis[]
}

/** The philosophy's four dials for a club side: the manager's chosen style
 *  at his club, the coach's philosophy anywhere else. Null when there is no
 *  view to clash with (no style chosen, an old save, the balanced style). */
export function philosophyDials(state: GameState, club: Club | undefined): Partial<Record<ClashAxis, number>> | null {
  if (!club) return null
  if (club.id === state.userClubId && !state.unemployed) {
    const st = state.mgrStyle ? COACHING_STYLES.find(s => s.id === state.mgrStyle) : null
    return st ? st.tactic as Partial<Record<ClashAxis, number>> : null
  }
  const ph = club.philosophy ? PHILOSOPHY_BY_ID[club.philosophy] : null
  return ph ? ph.dials : null
}

/** How the plan sits against the philosophy. Null when it does not clash. */
export function clashOf(dials: Partial<Record<ClashAxis, number>> | null, tac: Pick<Tactic, ClashAxis>): Clash | null {
  if (!dials) return null
  const hits: { axis: ClashAxis; dir: 'up' | 'down'; d: number }[] = []
  for (const axis of AXES) {
    const p = dials[axis]
    const v = tac[axis]
    if (p == null || !Number.isFinite(v)) continue
    const pv = p - 50, tv = v - 50
    if (Math.abs(pv) < VIEW || Math.abs(tv) < VIEW || Math.sign(pv) === Math.sign(tv)) continue
    const d = Math.min(1, (Math.abs(pv) - VIEW + Math.abs(tv) - VIEW) / 40)
    if (d > 0) hits.push({ axis, dir: tv > 0 ? 'up' : 'down', d })
  }
  if (!hits.length) return null
  hits.sort((a, b) => b.d - a.d || AXES.indexOf(a.axis) - AXES.indexOf(b.axis))
  return {
    axis: hits[0].axis, dir: hits[0].dir, degree: hits[0].d,
    sig: hits.map(h => `${h.axis}:${h.dir}`).sort().join(','),
    axes: hits.map(h => h.axis),
  }
}

/** The clash at a club side as its tactic stands now. */
export function clubClash(state: GameState, club: Club | undefined): Clash | null {
  return club ? clashOf(philosophyDials(state, club), club.tactic) : null
}

/** Weeks the side has had to get used to this clash (0 = this week). */
export function clashWeeks(state: GameState, club: Club, c: Clash): number {
  const r = club.clash
  if (!r || r.sig !== c.sig) return 0
  return Math.max(0, absWeek(state.season, state.week) - r.since)
}

/** 0..1: how much of the confusion is still there. */
export function clashFade(state: GameState, club: Club, c: Clash): number {
  return Math.max(0, 1 - clashWeeks(state, club, c) / CLASH_WEEKS)
}

/** The share of the attack and kicking units the confusion costs today. */
export function clashCost(state: GameState, club: Club | undefined): number {
  if (!R2.fixPhilClash) return 0
  const c = clubClash(state, club)
  if (!c || !club) return 0
  return CLASH_MAX * c.degree * clashFade(state, club, c)
}

/** Start the clock on a new clash; a clash already known keeps its clock,
 *  and a plan back in line keeps the record (the squad remembers it). */
export function noteClash(state: GameState, club: Club | undefined): void {
  const c = clubClash(state, club)
  if (!c || !club) return
  if (club.clash?.sig === c.sig) return
  club.clash = { sig: c.sig, since: absWeek(state.season, state.week) }
}

/** What the assistant says about it, in plain words: the first sentence
 *  names what the plan does against the philosophy, the second where the
 *  squad are with it. Null when there is nothing to say (no clash, or the
 *  squad have got used to it). `where` picks the second sentence: on the
 *  tactics screen, or on the touchline during a match. */
export function clashWords(state: GameState, where: 'tactics' | 'match'): string[] | null {
  if (!R2.fixPhilClash || state.unemployed) return null
  const club = state.clubs[state.userClubId]
  const c = clubClash(state, club)
  if (!c || !club) return null
  const fade = clashFade(state, club, c)
  if (fade <= 0) return null
  const st = COACHING_STYLES.find(s => s.id === state.mgrStyle)
  const first = t(`clash.${c.axis}_${c.dir}`, { style_k: st?.name ?? 'tactics.styleBalanced' })
  const second = where === 'match' ? t('clash.match') : t(fade >= 1 ? 'clash.fresh' : 'clash.settling')
  return [first, second]
}
