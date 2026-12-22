/**
 * ---- THE DEFENCE'S MOMENTS (2.0.0, Craig, 16 Dec 2026, from a fan's note) ----
 *
 * "Can there be more detailed highlights like stopping breakthroughs or
 * tackles that are try saving in the corner, and knock-ons." Both highlight
 * levels showed only the attack's moments. This reads the defence's out of the
 * lines the engine has already written, and nothing else: no dice, no state,
 * no look at the match beyond its own lines, so a match plays exactly as it did
 * (resultsgolden, release2probe). Behind release2 `defHighlights`.
 *
 *   trysaver   the attack had the ball in the 22 and the defence's own line
 *              says it stopped them there (a tackle, a choke tackle, the
 *              blitz or a man-to-man stop), or the attack's line says its
 *              carrier was held short of the line, with no score straight after
 *   turnover   the ball won back in the defending side's own 22, off an
 *              attack that had got there (a style's turnover, a strike off
 *              the top read, a use-it or a peel stopped)
 *   intercept  a pass picked off in the interceptor's own half that did not
 *              become a try (the try is a try, and already a highlight)
 *   heldup     held up over the line (always a highlight: highlight/build.ts)
 *   knockon    a knock-on that ends an attack in the opposition 22 or over
 *              the line. Not every knock-on: only one that costs a chance.
 *
 * Key shows the biggest: held up (as before), and a try-saver, an interception,
 * a turnover or a knock-on in the last ten minutes of a close match (the
 * knock-on from 21 Dec, world/match/finale.ts). Extended shows all of them.
 *
 * Every rule looks at most two lines past the moment, the same reach as the
 * attack's own highlight, so the 3D page (which builds a moment two lines short
 * of the last line played) and the classic ticker judge a line the same way.
 */
import type { MatchEvent } from './model'
import { SIEGE_END, SIEGE_PHASE, SIEGE_TRY, siegeEndOf, type SiegeOut } from './match/siegelines'

export type DefKind = 'trysaver' | 'turnover' | 'intercept' | 'heldup' | 'knockon'
export interface DefMoment {
  kind: DefKind
  /** the side that kept them out */
  defId: string
  /** the side that was attacking */
  atkId: string
  /** the man the line names: the tackler, the thief, the interceptor; for a knock-on the man who dropped it */
  player?: string
  playerId?: number
}

/** the defence's own line saying it stopped the carrier */
const TACKLE = /^(comm\.defHit\d+|styles\.cDef_(choke|blitz|man)\d)$/
/** the defence's own line saying it won the ball back */
const TURN = /^(styles\.cTurn_\w+|comm\.(topLost[13]|useItLost[23]|peelStopped\d))$/
/** the defence's line saying the attack knocked on (the knocker is the other side) */
const KNOCK_BY_ATK_TOLD_BY_DEF = /^comm\.(useItLost1|topLost2)$/
/** the attack's own line saying it dropped the ball */
const KNOCK_OWN = /^comm\.(howler1|moveMisfire3)$/
/** the attack's own line saying its carrier was stopped at the line */
const STOPPED_SHORT = /^comm\.pbpRed(2|4|6|8|10)$/
const HELD = /^comm\.(maulHeldUp|heldUp\d)$/
const INTERCEPT = /^comm\.interceptCaught\d$/
/** lines that are not a side carrying the ball (as highlight/build.ts) */
const NOT_A_CARRY = /^comm\.(def|kick|restart|terr|late|charge|scrum|lineout|pbpRuck|pbpPhases|pbpWet|dropMiss)/
const SCORE = new Set<MatchEvent['type']>(['TRY', 'PEN', 'DG'])

const otherOf = (events: MatchEvent[], i: number, id: string): string | undefined => {
  for (let k = i; k >= Math.max(0, i - 40); k--) { const t = events[k].teamId; if (t && t !== id) return t }
  for (let k = i + 1; k < Math.min(events.length, i + 40); k++) { const t = events[k].teamId; if (t && t !== id) return t }
  return undefined
}

/** the attacking side's last carry before line i (within twelve lines), as metres up the field towards the line it attacks */
function lastCarryUp(events: MatchEvent[], i: number, atkId: string, homeId: string): number | null {
  for (let k = i - 1; k >= Math.max(0, i - 12); k--) {
    const b = events[k]
    if (b.teamId !== atkId || b.fld == null) continue
    if (NOT_A_CARRY.test(b.k ?? '')) continue
    return atkId === homeId ? b.fld : 100 - b.fld
  }
  return null
}
/** no score from the attacking side in the next two lines (only lines already written) */
const noScoreAfter = (events: MatchEvent[], i: number, atkId: string) =>
  !events.slice(i + 1, i + 3).some(a => (a.teamId === atkId && SCORE.has(a.type)) || a.fx === 'TMO' || a.fx === 'NOTRY')

/** The raw read: is line i a defensive moment, of what kind. */
function rawAt(events: MatchEvent[], i: number, homeId: string): DefMoment | null {
  const e = events[i]
  if (!e || !e.teamId || !e.k) return null
  const k = e.k
  const up = (id: string, f: number) => id === homeId ? f : 100 - f
  if (HELD.test(k)) {
    const atk = otherOf(events, i, e.teamId)
    return atk ? { kind: 'heldup', defId: e.teamId, atkId: atk, player: e.playerName, playerId: e.playerId } : null
  }
  if (INTERCEPT.test(k)) {
    const atk = otherOf(events, i, e.teamId)
    if (!atk) return null
    const was = lastCarryUp(events, i, atk, homeId)
    // picked off in his own half: the attack was on its way
    if (was == null || was < 50) return null
    return { kind: 'intercept', defId: e.teamId, atkId: atk, player: e.playerName, playerId: e.playerId }
  }
  if (KNOCK_BY_ATK_TOLD_BY_DEF.test(k)) {
    const atk = otherOf(events, i, e.teamId)
    return atk ? { kind: 'knockon', defId: e.teamId, atkId: atk } : null
  }
  if (KNOCK_OWN.test(k)) {
    if (e.fld == null || up(e.teamId, e.fld) < 78) return null
    const def = otherOf(events, i, e.teamId)
    if (!def || !noScoreAfter(events, i, e.teamId)) return null
    return { kind: 'knockon', defId: def, atkId: e.teamId, player: e.playerName, playerId: e.playerId }
  }
  if (STOPPED_SHORT.test(k)) {
    // the carrier held short by the defence, and nothing scored off it
    if (e.fld == null || up(e.teamId, e.fld) < 78) return null
    const def = otherOf(events, i, e.teamId)
    if (!def || !noScoreAfter(events, i, e.teamId)) return null
    return { kind: 'trysaver', defId: def, atkId: e.teamId }
  }
  const turn = TURN.test(k), tackle = TACKLE.test(k)
  if (!turn && !tackle) return null
  // the defence's line, in its own 22, off an attack that had got into it
  if (e.fld == null || up(e.teamId, e.fld) > 22) return null
  const atk = otherOf(events, i, e.teamId)
  if (!atk) return null
  const was = lastCarryUp(events, i, atk, homeId)
  if (was == null || was < 78) return null
  if (!noScoreAfter(events, i, atk)) return null
  return { kind: turn ? 'turnover' : 'trysaver', defId: e.teamId, atkId: atk, player: e.playerName, playerId: e.playerId }
}

/**
 * Line i as a defensive moment, or null. One passage gives one moment: when
 * the same defence has another moment in the next two lines (a tackle and then
 * the turnover off it), the later line is the moment.
 */
export function defMomentAt(events: MatchEvent[], i: number, homeId: string): DefMoment | null {
  const m = rawAt(events, i, homeId)
  if (!m) return null
  for (let k = i + 1; k <= Math.min(events.length - 1, i + 2); k++) {
    const n = rawAt(events, k, homeId)
    if (n && n.defId === m.defId) return null
  }
  return m
}

/** the last ten minutes within a converted try (as highlight/build.ts lateAndClose) */
export function lateClose(events: MatchEvent[], i: number): boolean {
  const e = events[i], before = events[i - 1] ?? e
  return !!e && e.min >= 70 && Math.abs(before.homeScore - before.awayScore) <= 7
}

/** Does this moment come on at Key? Held up always; a try-saver, an
 *  interception, a turnover or (Craig, 21 Dec: "knock ons and such build the
 *  excitement") a knock-on that costs a chance, late in a close match. */
export function isBigDef(events: MatchEvent[], i: number, m: DefMoment): boolean {
  if (m.kind === 'heldup') return true
  return lateClose(events, i)
}

/** A defensive moment just ahead of line i (lines i+1 and i+2) for the side
 *  defending against `atkId`: the attack's own clip then gives way to it, so
 *  one passage is one moment on the pitch. */
export function defMomentAhead(events: MatchEvent[], i: number, homeId: string, atkId: string): boolean {
  for (let k = i + 1; k <= Math.min(events.length - 1, i + 2); k++) {
    const m = rawAt(events, k, homeId)
    if (m && m.atkId === atkId && m.kind !== 'heldup') return true
  }
  return false
}

/** Which of the moment's own lines (locales hldef.*) goes with it: a stable
 *  pick off the line's index, never a draw. A line that names nobody (the
 *  attack held short, a maul held up) takes one that names the side. */
export function defLineKey(m: DefMoment, i: number): string {
  const n = m.kind === 'knockon' || m.kind === 'intercept' ? 2 : 3
  return `hldef.${m.kind}${m.player ? '' : 'Team'}${1 + (i % n)}`
}

// ---------------------------------------------------------------- the siege

/**
 * ---- THE GOAL-LINE SIEGE AS A HIGHLIGHT (2.0.0, release2 goalSiege) ----
 *
 * A siege (match/siege.ts) writes its phases and then one line saying how it
 * ended. That ending line is the moment: the pitch plays the run of phases
 * near the line, the count, and the ending. A siege that ends in a try is the
 * try's own moment (always on), played the same way.
 *
 * Key: held up, or a stop by the defence (bundled into touch, the ball won
 * back, a jackal penalty) after four or more phases. Extended: every other
 * ending (a knock-on, a penalty to the attack, a short siege). Its lines are
 * the siege's own, so the try-saver and held-up reads above never see them:
 * one passage, one moment.
 */
export interface SiegeMoment {
  out: SiegeOut
  /** phases it ran to */
  n: number
  /** the side that kept them out (for a try or a penalty, the side defending) */
  defId: string
  atkId: string
  /** the man the line names: the stopper, the knocker, the try scorer, the man penalised */
  player?: string
  playerId?: number
}

/** Line i as a siege's ending (or its try), or null. Reads only line i and
 *  the lines before it. */
export function siegeMomentAt(events: MatchEvent[], i: number, _homeId: string): SiegeMoment | null {
  const e = events[i]
  if (!e?.k || !e.teamId) return null
  const n = Number(e.v?.n ?? 0)
  if (e.type === 'TRY' && SIEGE_TRY.test(e.k)) {
    const def = otherOf(events, i, e.teamId)
    return def ? { out: 'try', n, defId: def, atkId: e.teamId, player: e.playerName, playerId: e.playerId } : null
  }
  if (!SIEGE_END.test(e.k)) return null
  const out = siegeEndOf(e.k)
  // (a penalty inside a use-it or a tap, tapped again: the siege goes on)
  if (!out || e.v?.reset === 1) return null
  // the ending is the defence's line, but a penalty to the attack is the attack's
  const other = otherOf(events, i, e.teamId)
  if (!other) return null
  const atkId = out === 'pen' ? e.teamId : other, defId = out === 'pen' ? other : e.teamId
  return { out, n, defId, atkId, player: e.playerName ?? (e.v?.player as string | undefined), playerId: e.playerId }
}

/** Does this siege come on at Key? Held up always; a stop after four or more
 *  phases; and in a tight finish (`late`: the last ten minutes within seven,
 *  world/match/finale.ts) every one, the line held or lost. */
export function isBigSiege(m: SiegeMoment, late = false): boolean {
  if (m.out === 'heldup' || m.out === 'try' || late) return true
  return m.n >= 4 && (m.out === 'touch' || m.out === 'turn' || m.out === 'jackal')
}

/** a line that is one of a siege's phases (or its start): part of the moment, never one of its own */
export const isSiegePhase = (e: MatchEvent | undefined): boolean => !!e && SIEGE_PHASE.test(e.k ?? '')

/** the siege's phases before line i, oldest first: the attack's own lines back to its start */
export function siegePhasesBefore(events: MatchEvent[], i: number, atkId: string): number[] {
  const out: number[] = []
  for (let k = i - 1; k >= Math.max(0, i - 30); k--) {
    const b = events[k]
    if (!b) break
    if (b.teamId === atkId && isSiegePhase(b)) { out.unshift(k); if (/^comm\.siege(Start|Tap)\d$/.test(b.k ?? '') || b.v?.ph === 1) break; continue }
    // (the penalty a reset gave away, and the tap again, sit inside the siege)
    if (/^comm\.siegePen\d$/.test(b.k ?? '') || b.type === 'YC' || /^comm\.(off_|warn|ref)/.test(b.k ?? '')) continue
    // (a use-it's own line is where its siege starts)
    if (b.teamId === atkId && /^comm\.maulUseIt\d$/.test(b.k ?? '')) { out.unshift(k); break }
    break
  }
  return out
}

/** the moment's own line (locales hlsiege.*) */
export function siegeLineKey(m: SiegeMoment): string {
  return `hlsiege.${m.out}`
}
