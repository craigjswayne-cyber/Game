/**
 * ---- HOW THE MATCH WENT, NOT ONLY HOW IT ENDED (QA audit MAJ-2, 16 Dec 2026) ----
 *
 * The match report's first line was chosen from the final margin alone, so a
 * 43-34 win at Exeter that was 8-0 down, behind again at 53' and a point up at
 * 71' read "Job done. Ahead early, managed from there, nobody hurt." This reads
 * the score after every line of the match (MatchEvent homeScore/awayScore)
 * into the few facts a report's opening line can claim, from one side's view:
 * who led when, the biggest deficit and lead, whether the lead ever changed
 * hands, and the minute the result was settled for good. Reading only: no
 * draw on any dice, nothing written.
 */
import type { MatchEvent } from '../model'

export interface ScorePath {
  /** final margin, this side's points minus the other's */
  final: number
  /** the most this side was behind, and the most it was ahead (0 if never) */
  maxDef: number
  maxLead: number
  /** behind, or ahead, at any point */
  behind: boolean
  ahead: boolean
  /** the minute this side first went ahead (99 if never) */
  firstLead: number
  /** level or behind at any point after first going ahead */
  pegged: boolean
  /** the margin at half time */
  half: number
  /** the minute the side that won went ahead for good (the loser's view the
   *  same minute); for a draw, the minute of the last change of score */
  settled: number
  /** within a converted try (7) of each other at any point from 70' */
  lateClose: boolean
}

export function scorePath(events: readonly Pick<MatchEvent, 'min' | 'homeScore' | 'awayScore'>[], home: boolean, finalHome: number, finalAway: number): ScorePath {
  const sign = home ? 1 : -1
  const pts: { min: number; d: number }[] = [{ min: 0, d: 0 }]
  let last = 0
  for (const e of events) {
    if (e.homeScore == null || e.awayScore == null) continue
    const d = sign * (e.homeScore - e.awayScore)
    if (d !== last) { pts.push({ min: e.min, d }); last = d }
  }
  const final = sign * (finalHome - finalAway)
  if (final !== last) pts.push({ min: 80, d: final })
  const maxDef = Math.max(0, ...pts.map(p => -p.d))
  const maxLead = Math.max(0, ...pts.map(p => p.d))
  const firstLead = pts.find(p => p.d > 0)?.min ?? 99
  const pegged = pts.some(p => p.min >= firstLead && firstLead < 99 && p.d <= 0 && p !== pts.find(q => q.d > 0))
  let half = 0
  for (const p of pts) if (p.min <= 40) half = p.d
  // the minute the final sign was reached for the last time
  let settled = 0
  const want = Math.sign(final)
  for (let i = pts.length - 1; i >= 0; i--) {
    if (Math.sign(pts[i].d) !== want) { settled = pts[i + 1]?.min ?? 80; break }
  }
  if (want === 0) settled = pts[pts.length - 1].min
  // the margin standing at 70' counts too: a lead of 5 held from 60' to the end
  // was close all through the last ten minutes
  let at70 = 0
  for (const p of pts) if (p.min < 70) at70 = p.d
  const lateClose = Math.abs(at70) <= 7 || pts.some(p => p.min >= 70 && Math.abs(p.d) <= 7)
  return {
    final, maxDef, maxLead, behind: maxDef > 0, ahead: maxLead > 0, firstLead, pegged, half, settled, lateClose,
  }
}

/** Two scores: a converted try and more. A deficit this size overturned is a
 *  comeback, a lead this size lost is one thrown away. */
export const TWO_SCORES = 8

/**
 * The report's opening line, true of the path. Each line says something about
 * how the match went; the ones that say more than the margin carry the claim
 * they make, and only a line whose claim holds is drawn. The family is the
 * story of the path first (a comeback, a lead thrown away, a late winner or a
 * late loss) and the margin only after that. One draw on the dice, exactly as
 * before (the caller's roll in 0-1), so the world's stream does not move.
 */
type Line = readonly [string, (p: ScorePath) => boolean]
const ANY = () => true
const FAMILIES: Record<string, readonly Line[]> = {
  comeback: [['news.mrComeback1', ANY], ['news.mrComeback2', ANY], ['news.mrComeback3', ANY]],
  lateWin: [['news.mrLateWin1', ANY], ['news.mrLateWin2', ANY], ['news.mrNarrow3', p => p.lateClose]],
  rout: [
    ['news.mrRout1', p => !p.behind && p.half >= TWO_SCORES],
    ['news.mrRout2', p => !p.behind && !p.pegged],
    ['news.mrRout3', ANY],
  ],
  comfort: [
    ['news.mrComfort1', p => !p.behind],
    ['news.mrComfort2', p => !p.behind && !p.pegged && p.firstLead <= 25],
    ['news.mrComfort3', ANY],
  ],
  narrow: [
    ['news.mrNarrow1', p => p.lateClose],
    ['news.mrNarrow2', ANY],
    ['news.mrNarrow3', p => p.lateClose],
  ],
  drawBack: [['news.mrDrawBack1', ANY], ['news.mrDraw2', ANY]],
  drawPegged: [['news.mrDrawPegged1', ANY], ['news.mrDraw2', ANY]],
  draw: [['news.mrDraw1', ANY], ['news.mrDraw2', ANY], ['news.mrDraw3', ANY]],
  thrown: [['news.mrThrown1', ANY], ['news.mrThrown2', ANY]],
  lateLoss: [['news.mrLateLoss1', ANY], ['news.mrLateLoss2', ANY], ['news.mrNearMiss2', p => p.final >= -7]],
  nearMiss: [['news.mrNearMiss1', ANY], ['news.mrNearMiss2', ANY], ['news.mrNearMiss3', ANY]],
  beaten: [
    ['news.mrBeaten1', ANY],
    ['news.mrBeaten2', p => !p.ahead],
    ['news.mrBeaten3', p => !p.ahead],
  ],
}

/** which story the path tells */
export function reportFamily(p: ScorePath): string {
  if (p.final > 0) {
    if (p.maxDef >= TWO_SCORES) return 'comeback'
    if (p.settled >= 70) return 'lateWin'
    return p.final >= 20 ? 'rout' : p.final > 7 ? 'comfort' : 'narrow'
  }
  if (p.final === 0) return p.maxDef >= TWO_SCORES ? 'drawBack' : p.maxLead >= TWO_SCORES ? 'drawPegged' : 'draw'
  if (p.maxLead >= TWO_SCORES) return 'thrown'
  if (p.settled >= 70) return 'lateLoss'
  return p.final >= -7 ? 'nearMiss' : 'beaten'
}

/** the opening line for this path, on one roll in [0, 1) */
export function reportOpener(p: ScorePath, roll: number): string {
  const fam = FAMILIES[reportFamily(p)]
  const fit = fam.filter(([, holds]) => holds(p))
  const pool = fit.length ? fit : fam.filter(([, holds]) => holds === ANY)
  return pool[Math.min(pool.length - 1, Math.floor(roll * pool.length))][0]
}
