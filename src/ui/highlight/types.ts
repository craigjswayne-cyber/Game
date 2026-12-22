// What a highlight clip is: its kind, its style, and the spec it is played from.

import type { AtkStyle, DefStyle } from '../clipPlays'
import type { KickEnd } from './goalkick'
import type { DefMoment, SiegeMoment } from '../../game/defmoments'

/** 'heldup' (1.9.1): a maul driven over the line and held up, no try */
export type ClipKind = 'try' | 'review' | 'notry' | 'kick' | 'attack' | 'heldup'
/** How the moment is played out, read off the engine's own commentary. */
export type ClipStyle = 'phases' | 'overlap' | 'maul' | 'intercept' | 'chip' | 'grubber' | 'crossfield' | 'charge' | 'move' | 'break'

export interface ClipSpec {
  kind: ClipKind
  style: ClipStyle
  /** an intercept's pick-off, or the ruck a breakaway starts from, in metres
   *  towards their line (2.0.0); halfway when absent */
  pickAt?: number
  /** the attacking side is the home side (its colours, its numbers) */
  attackHome: boolean
  /** THE ENDS CHANGE AT HALF TIME (owner, 6 Dec 2026): a moment from the
   *  second half is played at the other end. Read the way through
   *  attacksRight, never off attackHome. Absent is the first half. */
  secondHalf?: boolean
  /** ball positions of the build-up, in field metres (x 0..100 home line to away line, y 0..70) */
  beats: { x: number; y: number; line: number; carrier: number }[]
  /** where the moment ends: the grounding, or the kick spot */
  finish: { x: number; y: number; carrier: number }
  /** the event revealed as the moment lands */
  endLine: number
  /** a try the TMO ruled out because it was held up (1.9.21): a maul clip
   *  keeps the ball off the grass */
  heldOver?: boolean
  /** a TMO review line: revealed as the ball goes down, before the verdict */
  reviewLine?: number
  reviewLabel?: string
  kickGood?: boolean
  /** how the kick ends, off the engine's line (goalkick.ts kickEndOf): over,
   *  off a post and over, off a post and out, short or wide. Absent: good or
   *  wide as kickGood says */
  kickEnd?: KickEnd
  /** a drop goal, made or missed (1.8.0): struck in open play with the
   *  defence rushing him, not a place kick with them behind the posts */
  drop?: boolean
  /** tacklers the finisher beats on his way (the commentary says how many) */
  misses: number
  /** how an attack that did not score ends */
  ending?: 'saved' | 'turnover'
  label: string
  sub?: string
  att: [string, string]
  def: [string, string]
  /** pace (1..20) by shirt, index 0 = No. 1 (1.8.0, E10): a quick wing pulls
   *  away from the cover and a slow prop is run down. Absent, everyone is 11. */
  attPace?: (number | undefined)[]
  defPace?: (number | undefined)[]
  /** the number printed on each man, by shirt index (1.8.16): absent, i + 1 */
  attNum?: number[]
  defNum?: number[]
  /** THE MEN NOT ON THE PITCH at this moment, by shirt index (1.9.21,
   *  feedback of 8 Dec 2026: "you're always 15 even with a card"): in the bin
   *  or sent off. Not drawn (Clip.tsx hiddenSlots). Absent, fifteen each. */
  attOff?: number[]
  defOff?: number[]
  /** THE CALLED MOVE THAT MADE IT (1.8.1, game/moves.ts), read off the try
   *  line's move_k: a strike move is played from its set piece (style
   *  'move'), and a phase-play shape puts the forwards in its pods */
  move?: string
  launch?: 'lineout' | 'scrum' | 'open' | 'tap'
  /** THE STYLES (1.8.2): how the defending side defends and how the
   *  attacking side attacks, from their tactics (clipPlays.ts); absent is
   *  the standard line and plain phase play */
  defStyle?: DefStyle
  atkStyle?: AtkStyle
  /** the pod shape of a pod game ('1331', '242', 'nine'), off the tactic */
  podShape?: string
}

/**
 * THE ENDS (owner, 6 Dec 2026: "the two sides should change ends at half
 * time"). The home side attacks towards x = 100 in the first half and towards
 * x = 0 in the second; the away side the other way. The one place the way a
 * clip runs is decided: the bake, the build and the 3D page all ask here.
 *
 * Only x is mirrored. A side's left and right go with the way it runs (its 14
 * on the right wing, a blindside wrap's short side on its right), because
 * every such choice is made from this direction, not from a fixed y.
 */
export const attacksRight = (c: Pick<ClipSpec, 'attackHome' | 'secondHalf'>): boolean => c.attackHome !== !!c.secondHalf

/**
 * Is a line from the second half? The engine's own split (match/sky.ts: ticks
 * 0-9 the first half, 10-19 the second, the wind and the low sun turning with
 * it). A tick is four minutes and stamps its lines tick * 4 + 1..4, and
 * live.ts clockTo holds every first-half line (a late conversion, a penalty
 * kept waiting by a held whistle) at 40, so 41 on is the second half exactly.
 */
export const secondHalfAt = (min: number): boolean => min > 40

export interface ClipLabels {
  try: string; review: string; notry: string; good: string; wide: string
  turnover: string; saved: string; heldup: string
  /** the defence's moments (release2 defHighlights, game/defmoments.ts): the
   *  banner for a pass picked off and for a costly knock-on (absent: turnover),
   *  and the moment's own line under it (absent: the man's name) */
  intercept?: string; knockon?: string
  defLine?: (m: DefMoment, at: number) => string
  /** the goal-line siege (release2 goalSiege, match/siege.ts): the banners for
   *  bundled into touch, a jackal penalty and a penalty to the attack, and the
   *  siege's own line under it with its count of phases */
  touch?: string; jackal?: string; siegePen?: string
  siegeLine?: (m: SiegeMoment) => string
}
