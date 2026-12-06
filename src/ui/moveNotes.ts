import type { Attrs, Club, GameState } from '../game/model'
import { MOVE_BY_ID, moveFit, moveMatchup, type DefTrait, type Move } from '../game/moves'
import { moveAffinity, stylesOf } from '../game/styles'
import { userFixtureThisWeek } from '../game/season'
import { t } from '../game/i18n'

/**
 * A MOVE IN PLAIN WORDS (2.0 playbook): what it is for, when it works, what
 * it risks, who runs it, and what the assistant makes of it this week.
 *
 * Every line is read off the move's own numbers (moves.ts) and the side on
 * the sheet, so it says what the engine will do and nothing it will not. It
 * never says how well drilled or how familiar a move is: that is left for
 * the matches to teach (owner, 1.8.2). No draw, no state written.
 */

const TRAIT: Record<DefTrait, string> = {
  rush: 'plays.traitRush', drift: 'plays.traitDrift', narrow: 'plays.traitNarrow', wide: 'plays.traitWide',
}
const traits = (ts: DefTrait[]) => ts.map(x => t(TRAIT[x])).join(t('plays.or'))

/** the family a move sits in on the list */
export type MoveFamily = 'shape' | 'strike' | 'red' | 'tap'
export function familyOf(m: Move): MoveFamily {
  if (m.group === 'shape') return 'shape'
  if (m.from.includes('tap')) return 'tap'
  if (m.red) return 'red'
  return 'strike'
}
export const FAMILIES: [MoveFamily, string][] = [
  ['shape', 'plays.groupShape'], ['strike', 'plays.groupStrike'], ['red', 'plays.groupRed'], ['tap', 'plays.groupTap'],
]

/** "Against a narrow line." */
export const whenLine = (m: Move) => t('plays.whenLine', { list: traits(m.beats) })

/** what it struggles against, what a misfire costs, and the legs */
export function riskLines(m: Move): string[] {
  const out = [t('plays.riskWeak', { list: traits(m.weak) })]
  out.push(t(m.risk >= 1.2 ? 'plays.riskHigh' : m.risk >= 0.9 ? 'plays.riskMid' : 'plays.riskLow'))
  if (m.tempo > 1.01) out.push(t('plays.riskLegs'))
  return out
}

/** "10: Passing, Vision · 13: Passing" */
export function whoLine(m: Move): string {
  return m.needs.map(n => t('moves.needPart', {
    shirts: n.shirts.join('/'),
    attrs: n.attrs.map(a => t(`attrs.${a}`)).join(', '),
  })).join(' · ')
}

export interface CoachRead { fit: string; vs: string | null; verdict: string; tone: 'yes' | 'maybe' | 'no' }

/**
 * The assistant's view: how the men on the sheet suit it (the engine's own
 * fit, with the style's affinity), how this week's opponent defends against
 * it (the engine's matchup), and so whether he would call it. The same
 * reckoning the engine makes for a drilled move's quality, without the
 * drilling.
 */
export function coachRead(game: GameState, club: Club, id: string): CoachRead | null {
  const m = MOVE_BY_ID[id]
  if (!m) return null
  const tac = club.tactic
  const at = (shirt: number, a: keyof Attrs) => {
    const pid = tac.lineup[shirt - 1]
    const p = pid != null ? game.players[pid] : undefined
    return p ? p.a[a] : null
  }
  const fit = Math.max(-1, Math.min(1, moveFit(m, at) + moveAffinity(stylesOf(game, club)?.atk, m.id, m.group === 'shape')))
  const fx = userFixtureThisWeek(game)
  const oppId = fx ? (fx.homeId === club.id ? fx.awayId : fx.homeId) : null
  const opp = oppId ? game.clubs[oppId] : undefined
  const match = opp ? moveMatchup(m, opp.tactic) : 0
  const q = 0.15 + 0.5 * fit + 0.65 * match
  // (he never says "call it" in the same breath as "they stop it" or "we
  // are not built for it": either of those holds him to "worth a try")
  const tone = q > 0.3 && match >= -0.2 && fit >= -0.15 ? 'yes' : q > 0 ? 'maybe' : 'no'
  return {
    fit: t(fit > 0.15 ? 'plays.coachFitGood' : fit < -0.15 ? 'plays.coachFitPoor' : 'plays.coachFitOk'),
    vs: opp ? t(match > 0.2 ? 'plays.coachVsGood' : match < -0.2 ? 'plays.coachVsBad' : 'plays.coachVsEven', { team: opp.short }) : null,
    verdict: t(tone === 'yes' ? 'plays.coachYes' : tone === 'maybe' ? 'plays.coachMaybe' : 'plays.coachNo'),
    tone,
  }
}
