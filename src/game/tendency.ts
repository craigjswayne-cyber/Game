// The tendency window (four pillars, pillar 2).
//
// Five matches of the user's dial settings, written once per settled club
// match and read by opposing analysts. The window answers one question: is
// this manager PREDICTABLE? Being predictable is not having a style - it is
// having a style an analyst can set a training week by. A manager who lives
// at style 80 every week is readable; one who alternates 20 and 80 averages
// 50 and is not readable at all, so the spread has to cut the score or the
// metric lies.
//
// Nothing here draws rng. The window is empty in a fresh world, which keeps
// every calibrated harness (fingerprint, dialweight's canonical career at
// dials 50) reading the exact game it was calibrated on: the analyst only
// wakes when a real manager leans on the dials.
import type { Fixture, GameState, Tactic } from './model'
import { clamp } from './rng'
import { stylesOf } from './styles'
import { R2 } from './release2'
import { COUNTER, philosophyOf } from './philosophy'

type TendencyEntry = NonNullable<GameState['tendency']>[number]

/** the parts of the manager's game the league reads besides his attack
 *  (oppcoach.ts facetRead) */
export type Facet = 'def' | 'kick' | 'pen' | 'key'

/** His kicking game as a coach would name it: the kind of kick when he has
 *  picked one, else a lot of kicking or a mixed game (which is no habit). */
export function kickKey(t: Pick<Tactic, 'kickStyle' | 'kicking'>): string {
  const ks = t.kickStyle ?? 'balanced'
  if (ks !== 'balanced') return ks
  return (Number.isFinite(t.kicking) ? t.kicking : 50) >= 65 ? 'heavy' : 'mixed'
}

/** His answer to a kickable penalty in one match: the call he made most
 *  (posts on a tie with the posts, else the first), or null with none. */
export function penKey(c: Fixture['penCalls'] | undefined): string | null {
  if (!c) return null
  let best: string | null = null, n = 0
  for (const k of ['posts', 'corner', 'tap'] as const) if ((c[k] ?? 0) > n) { best = k; n = c[k]! }
  return best
}

const DIALS = ['style', 'tempo', 'kicking', 'aggression', 'defLine', 'defWidth'] as const

/** Record this week's dials, ring-buffered at five. Also walks the per-dial
 *  extremity streaks that price repetition fatigue: a dial held past 75 (or
 *  under 25) match after match is a habit the body pays for. */
export function recordTendency(state: GameState, fx?: Pick<Fixture, 'homeId' | 'homeScore' | 'awayScore'> & { awayId?: string; penCalls?: Fixture['penCalls'] }) {
  const club = state.clubs[state.userClubId]
  const t = club?.tactic
  if (!t) return
  const sty = stylesOf(state, club)
  const entry: TendencyEntry = {
    season: state.season, week: state.week,
    style: t.style, tempo: t.tempo, kicking: t.kicking, aggression: t.aggression,
    defLine: t.defLine ?? 50, defWidth: t.defWidth ?? 50,
    // the styles played and how it went (1.9.21): what an opposing coach
    // reads when he decides whether the manager's game needs stopping
    ...(sty ? { atk: sty.atk, def: sty.def } : {}),
    // a counter-pick: the dials the report's counter to this opponent (2.0.0)
    ...(R2.counterCost && isCounterPick(state, t, fx) ? { ctr: true } : {}),
  }
  let margin = 0
  if (fx && fx.homeScore != null && fx.awayScore != null) {
    const home = fx.homeId === state.userClubId
    const us = home ? fx.homeScore : fx.awayScore, them = home ? fx.awayScore : fx.homeScore
    entry.res = us > them ? 'W' : us < them ? 'L' : 'D'
    margin = us - them
  }
  state.tendency = [...(state.tendency ?? []), entry].slice(-5)
  if (entry.atk) {
    // a new season is a clean tape (1.9.21): the summer's signings, a new
    // fixture list and a pre-season are a new side to read, so the league's
    // reading of him never carries into the next season and piles up
    const run = state.atkRun
    const same = run?.s === entry.atk && run.season === state.season
    state.atkRun = { s: entry.atk, n: same ? run!.n + 1 : 1, w: (same ? run!.w : 0) + (entry.res === 'W' ? 1 : 0), season: state.season }
    // and the season's tape on every attack he has shown (owner 11 Dec,
    // oppcoach.ts habitRead): what the league has seen, how well it worked,
    // and who saw it up close
    if (state.atkSeason?.season !== state.season) state.atkSeason = { season: state.season, by: {} }
    const rec = (state.atkSeason.by[entry.atk] ??= { n: 0, w: 0, pd: 0, vs: [] })
    rec.n += 1
    if (entry.res === 'W') rec.w += 1
    rec.pd += margin
    const opp = fx ? (fx.homeId === state.userClubId ? fx.awayId : fx.homeId) : undefined
    if (opp && opp !== state.userClubId) rec.vs.push(opp)
  }

  // THE REST OF HIS GAME ON THE SAME TAPE (owner 11 Dec 10:41, oppcoach.ts
  // facetRead): the defence, the kicking game, the answer to a kickable
  // penalty and the man at 10, each with the result, per season
  if (state.gameTape?.season !== state.season) state.gameTape = { season: state.season, f: {} }
  const oppId = fx ? (fx.homeId === state.userClubId ? fx.awayId : fx.homeId) : undefined
  const ten = t.lineup?.[9]
  const calls: [Facet, string | null][] = [
    ['def', entry.def ?? null],
    ['kick', kickKey(t)],
    // no kickable penalty in range this match: nothing to add, the run holds
    ['pen', penKey(fx?.penCalls)],
    ['key', ten != null && state.players[ten] ? String(ten) : null],
  ]
  for (const [f, s] of calls) {
    if (s == null) continue
    const tape = (state.gameTape.f[f] ??= { run: { s, n: 0 }, by: {} })
    tape.run = tape.run.s === s ? { s, n: tape.run.n + 1 } : { s, n: 1 }
    const rec = (tape.by[s] ??= { n: 0, w: 0, pd: 0, vs: [] })
    rec.n += 1
    if (entry.res === 'W') rec.w += 1
    rec.pd += margin
    if (oppId && oppId !== state.userClubId) rec.vs.push(oppId)
  }

  const streak = (state.dialStreak ??= {})
  for (const k of DIALS) {
    const v = entry[k]
    const s = streak[k] ?? 0
    if (v >= 75) streak[k] = s > 0 ? s + 1 : 1
    else if (v <= 25) streak[k] = s < 0 ? s - 1 : -1
    else streak[k] = s > 0 ? Math.max(0, s - 1) : s < 0 ? Math.min(0, s + 1) : 0
  }
}

export interface TendencyProfile {
  dials: Record<(typeof DIALS)[number], number>
  /** 0 = unreadable, 1 = an analyst's dream */
  predictability: number
  /** the philosophy id the user's habit most resembles, for the COUNTER table */
  pattern: 'pack' | 'width' | 'tempo' | 'squeeze' | 'blitz' | 'counter' | 'chaos' | 'structure' | null
}

/** The analyst's read of the window, or null below three matches of tape. */
export function tendencyProfile(state: GameState): TendencyProfile | null {
  const w = state.tendency ?? []
  if (w.length < 3) return null
  const mean = (k: (typeof DIALS)[number]) => w.reduce((s, m) => s + m[k], 0) / w.length
  const sd = (k: (typeof DIALS)[number]) => {
    const m = mean(k)
    return Math.sqrt(w.reduce((s, x) => s + (x[k] - m) ** 2, 0) / w.length)
  }
  const dials = Object.fromEntries(DIALS.map(k => [k, mean(k)])) as TendencyProfile['dials']
  const extremity = Math.max(...DIALS.map(k => Math.abs(dials[k] - 50))) / 50
  const spread = Math.max(...DIALS.map(sd)) / 25
  const predictability = clamp(extremity * (1 - Math.min(1, spread)), 0, 1)

  return { dials, predictability, pattern: patternOfDials(dials) }
}

/** Which habit a set of dials is loudest in, in the language the COUNTER
 *  table already speaks (the analyst's read of a window, and since 2.0.0 the
 *  sharp coach's read of a counter he saw coming, oppcoach.ts counterRead). */
export function patternOfDials(dials: Pick<TendencyProfile['dials'], 'style' | 'tempo' | 'kicking' | 'aggression' | 'defLine'>): TendencyProfile['pattern'] {
  const d = (v: number) => v - 50
  const scores: [TendencyProfile['pattern'], number][] = [
    ['pack', -d(dials.style) + d(dials.aggression) * 0.5],
    ['width', d(dials.style)],
    ['tempo', d(dials.tempo)],
    ['squeeze', d(dials.kicking)],
    ['blitz', d(dials.defLine)],
    ['counter', -d(dials.kicking) * 0.6 + d(dials.tempo) * 0.4],
    ['chaos', d(dials.aggression)],
    ['structure', -d(dials.tempo) * 0.7 - d(dials.aggression) * 0.3],
  ]
  scores.sort((a, b) => b[1] - a[1])
  return scores[0][1] >= 12 ? scores[0][0] : null
}

/** The dials are within a few points of the report's counter to the
 *  opponent's philosophy on all four plan dials (release2 counterCost). */
export function isCounterPick(state: GameState, t: Pick<Tactic, 'style' | 'tempo' | 'kicking' | 'aggression'>, fx?: { homeId: string; awayId?: string }): boolean {
  if (!fx) return false
  const oppId = fx.homeId === state.userClubId ? fx.awayId : fx.homeId
  const ph = oppId ? philosophyOf(state.clubs[oppId]) : null
  const c = ph ? COUNTER[ph.id] : null
  if (!c) return false
  return (['style', 'tempo', 'kicking', 'aggression'] as const).every(k => Math.abs((Number.isFinite(t[k]) ? t[k] : 50) - c.dials[k]) <= 6)
}
