/**
 * ---- DYNAMIC HIGHLIGHTS (1.8.0) ----
 *
 * The overnight report's second match-day gap against FM Mobile: FM26 shows
 * more highlights in a close game and fewer when a side is out of sight. The
 * ticker's Highlights mode used to stop on the same list whatever the score:
 * every score, card, injury and whistle, and nothing else.
 *
 * Now the margin decides:
 *
 *   always       tries, penalty goals and drop goals, cards, the TMO, the
 *                whistles (HT, the 60-minute break, FT)
 *   close        within a converted try (7), or within two scores (14) in the
 *                last twenty minutes: the BUILD-UP as well - the line before
 *                a try, every entry into the opposition 22, conversions and
 *                injuries
 *   in between   conversions and injuries, as before
 *   a rout       21 points or more: the scores, cards and whistles only
 *
 * The margin read is the one BEFORE the line, so the try that makes it a rout
 * is still shown in full. Reading only the lines already simulated keeps the
 * build-up rule honest: it looks one line ahead, and only when that line exists.
 */
import { R2 } from './release2'
import type { MatchEvent } from './model'
import { defMomentAt, isBigDef, isBigSiege, lateClose, siegeMomentAt } from './defmoments'

const ALWAYS = new Set<MatchEvent['type']>(['TRY', 'PEN', 'DG', 'YC', 'RC', 'HT', 'BRK', 'FT'])
const USUAL = new Set<MatchEvent['type']>(['CON', 'INJ'])

type Tension = 'close' | 'normal' | 'rout'

/** How tight the game is going into line i. */
export function tensionAt(events: MatchEvent[], i: number): Tension {
  const prev = i > 0 ? events[i - 1] : null
  const margin = prev ? Math.abs(prev.homeScore - prev.awayScore) : 0
  const min = events[i]?.min ?? 0
  if (margin >= 21) return 'rout'
  if (margin <= 7 || (min >= 60 && margin <= 14)) return 'close'
  return 'normal'
}

/** Is line i worth stopping the Highlights ticker for? homeId says which way
 *  the field runs: fld 0 is the home side's own line, 100 the away side's.
 *  `level` is Match settings' highlight level, read only for the defence's
 *  moments (release2 defHighlights, game/defmoments.ts): Extended stops on all
 *  of them, Key on the biggest. */
export function isHighlight(events: MatchEvent[], i: number, homeId: string, level: 'key' | 'extended' = 'key'): boolean {
  const e = events[i]
  if (!e) return false
  if (ALWAYS.has(e.type) || e.fx === 'TMO' || e.fx === 'NOTRY') return true
  const tension = tensionAt(events, i)
  if (tension === 'rout') return false
  // a maul held up over the line is the try that nearly was (1.9.1); in a
  // rout it is one more stoppage nobody needs to see
  if (e.k === 'comm.maulHeldUp' || (R2.match3d && /^comm\.heldUp\d$/.test(e.k ?? ''))) return true
  if (USUAL.has(e.type)) return true
  // THE GOAL-LINE SIEGE (2.0.0, defmoments.ts siegeMomentAt): how it ended,
  // at Key when it was held up or stopped after four or more phases
  if (R2.goalSiege) {
    const sm = siegeMomentAt(events, i, homeId)
    if (sm) return level === 'extended' || isBigSiege(sm, lateClose(events, i))
  }
  // THE DEFENCE'S MOMENTS (2.0.0, defmoments.ts): a try saved, the ball won
  // back in the 22, a pass picked off, a knock-on that cost a chance
  if (R2.defHighlights) {
    const dm = defMomentAt(events, i, homeId)
    if (dm && (level === 'extended' || isBigDef(events, i, dm))) return true
    // and a drop goal that misses in a tight finish (Craig, 21 Dec: "drop goal
    // attempts"), as the pitch already shows it (highlight/build.ts isKick)
    if (/^comm\.dropMiss\d/.test(e.k ?? '') && lateClose(events, i)) return true
  }
  if (tension !== 'close') return false
  // the build-up: the line before a try (a penalty goal's build-up is the
  // penalty itself, which is already a line of its own)...
  const next = events[i + 1]
  if (next && next.type === 'TRY') return true
  // ...and a side getting into the opposition 22 (the line before was not)
  if (e.fld != null && e.teamId) {
    const up = (f: number) => e.teamId === homeId ? f : 100 - f
    // this side's own last line, not simply the line before: with both sides
    // called every tick (1.8.0) the two alternate, and every alternation read
    // as a fresh entry into the 22
    let prev: MatchEvent | undefined
    for (let k = i - 1; k >= Math.max(0, i - 12) && !prev; k--) if (events[k].teamId === e.teamId && events[k].fld != null) prev = events[k]
    if (up(e.fld) >= 78 && !(prev?.fld != null && up(prev.fld) >= 78)) return true
  }
  return false
}
