/**
 * THE MATCH AS IT IS PLAYED, A TICK AT A TIME (2.0 parity, owner 6 Dec 2026:
 * "There were no options for the player for penalties? I want to keep that
 * feature").
 *
 * The test page used to play the whole match up front and then tell it, so
 * every kickable penalty was answered at the posts before the first line was
 * read and nothing the manager did could change the afternoon. This plays it
 * the way the 1.9.20 store does (store/slices/match.ts advanceLive): the
 * engine is stepped only as far as the story needs, and it stops wherever
 * 1.9.20 stops for the manager: a kickable penalty (ctx.decision), a man down
 * waiting for his pick (ctx.injWait), half time and the hour (ctx.awaiting).
 * Every answer goes to the engine through the same call 1.9.20 makes
 * (resolveDecision, coverInjury, makeSubstitution and the rest), so what
 * happens next follows from the manager's choice.
 *
 * ?auto=1, a probe that seeks, and ?minute= all hand the match to the
 * assistant instead: the same loop the page always ran (control.ts
 * playSegment), the points taken at every kickable penalty.
 */
import { stepTick, resolveDecision, openDressingRoom, type LiveCtx } from '../../game/matchEngine'
import type { GameState } from '../../game/model'
import { matchStats } from '../../game/match/stats'
import type { SideCtx } from '../../game/match/side'

export type Stop = 'decision' | 'inj' | 'HT' | 'BRK' | 'FT'
/** the tackles and possession each side had after each tick, for the stats; and
 *  the penalties each has conceded in a row and the momentum (ctx.momo), for the
 *  scoreboard, so it reads them as the story stands rather than as the engine does */
export interface Snap { ev: number; h: number; a: number; ph: number; pa: number; ch?: number; ca?: number; mo?: number; st?: Sheet; men?: Men }

/** each side's men as they stood: what the match menu (ui/MatchPanels.tsx) reads
 *  off the engine, so it can show them as at the line told */
type SideMen = Pick<SideCtx, 'lineup' | 'onPitch' | 'energy' | 'ratings' | 'finalR' | 'binned' | 'yellowUntil' | 'sentOff' | 'hia' | 'hiaStood' | 'tackles'>
export interface Men { home: SideMen; away: SideMen; min: number }
/** copies, so they hold still while the engine plays on. A read only */
const sideMen = (s: SideCtx): SideMen => ({
  lineup: [...s.lineup], onPitch: new Set(s.onPitch), energy: new Map(s.energy), ratings: new Map(s.ratings),
  finalR: s.finalR && new Map(s.finalR), binned: new Set(s.binned), yellowUntil: new Map(s.yellowUntil),
  sentOff: s.sentOff && new Set(s.sentOff), hia: s.hia && { ...s.hia }, hiaStood: s.hiaStood && new Set(s.hiaStood),
  tackles: s.tackles && new Map(s.tackles),
})
export const menOf = (ctx: LiveCtx): Men => ({ home: sideMen(ctx.home), away: sideMen(ctx.away), min: ctx.lastMin })

/** THE MATCH AS TOLD (2.0.3): the engine's match with each side's men as they stood
 *  by line i. With every played line told it is the engine's own, so a change the
 *  manager has just made shows. null where nothing was kept that early (the screen
 *  was opened on a match already under way) */
export function toldCtx(tkl: readonly Snap[], ctx: LiveCtx, i: number): LiveCtx | null {
  if (i >= ctx.events.length - 1) return ctx
  const men = snapAt(tkl, i).men
  return men ? { ...ctx, lastMin: men.min, home: { ...ctx.home, ...men.home }, away: { ...ctx.away, ...men.away } } : null
}

/** the stats sheet's counts as they stood, [home, away] (match/stats.ts, the
 *  classic screen's and the full-time card's own figures) */
export interface Sheet {
  scrumsWon: [number, number]; scrumsLost: [number, number]
  lineoutsWon: [number, number]; lineoutsLost: [number, number]
  turnoversWon: [number, number]; penaltiesConceded: [number, number]; metres: [number, number]
}
/** a copy, so the snapshot holds still while the engine plays on. A read only */
const sheetOf = (ctx: LiveCtx): Sheet => {
  const s = matchStats(ctx)
  return { scrumsWon: s.scrumsWon, scrumsLost: s.scrumsLost, lineoutsWon: s.lineoutsWon, lineoutsLost: s.lineoutsLost,
    turnoversWon: s.turnoversWon, penaltiesConceded: s.penaltiesConceded, metres: s.metres }
}

/** the snapshot of a side pair after a tick (both runners take the same one) */
export function snapOf(ctx: LiveCtx): Snap {
  return { ev: ctx.events.length, h: tklOf(ctx.home), a: tklOf(ctx.away), ph: ctx.home.poss, pa: ctx.away.poss,
    ch: ctx.home.consPens, ca: ctx.away.consPens, mo: ctx.momo, st: sheetOf(ctx), men: menOf(ctx) }
}

/** the last snapshot whose lines have all been told by the time the story
 *  reaches event i: what the stats read, so they never run ahead of play */
export function snapAt(tkl: readonly Snap[], i: number): Snap {
  let t = tkl[0]
  for (const x of tkl) { if (x.ev <= i + 1) t = x; else break }
  return t
}

export interface Runner {
  ctx: LiveCtx
  tkl: Snap[]
  /** play on until there are more than n lines, or the match stops for the manager */
  fill: (n: number) => void
  /** what the match is waiting on, if anything */
  stop: () => Stop | null
  /** the touchline call on a kickable penalty, as 1.9.20's decide() makes it */
  decide: (choice: 'posts' | 'corner' | 'tap') => string
  /** back out after half time or the hour, as 1.9.20's startSecondHalf() */
  resume: () => void
  /** the assistant has the rest of the match (posts at every penalty, his injury picks),
   *  or the part of it up to a playing minute */
  finish: (untilMin?: number) => void
  /** a line count that only goes up: anything that changes the story bumps it */
  version: () => number
}

const tklOf = (sd: { tackles?: Map<number, number> }) => [...(sd.tackles?.values() ?? [])].reduce((x, y) => x + y, 0)

export function createRunner(g: GameState, ctx: LiveCtx, opts: { watched: boolean }): Runner {
  const tkl: Snap[] = [{ ev: 0, h: 0, a: 0, ph: 0, pa: 0, men: menOf(ctx) }]
  const snap = () => tkl.push(snapOf(ctx))
  let ver = 0
  if (opts.watched && ctx.userSideId) {
    // as 1.9.20's kickOff: he is watching, so his injuries wait for his pick,
    // and the room is opened once, spoken in or not (the pre-match talk is the
    // preview screen's, before this page)
    ctx.manualInj = true
    openDressingRoom(g, ctx, null)
  }
  const stop = (): Stop | null => {
    if (ctx.decision && ctx.seg < 3) return 'decision'
    if (ctx.injWait?.length) return 'inj'
    if (ctx.seg === 3) return 'FT'
    if (ctx.awaiting) return ctx.awaiting
    return null
  }
  const fill = (n: number) => {
    // the same loop as advanceLive: one tick at a time until there is a new
    // line to tell, a decision is wanted, or a whistle has gone
    while (ctx.events.length <= n && !stop()) {
      stepTick(g, ctx)
      snap()
      ver++
    }
  }
  const decide = (choice: 'posts' | 'corner' | 'tap') => {
    if (!ctx.decision) return ''
    const msg = resolveDecision(g, ctx, choice)
    ver++
    return msg
  }
  const resume = () => {
    if (ctx.seg >= 3) return
    ctx.awaiting = null
    ver++
  }
  const finish = (untilMin?: number) => {
    const before = () => untilMin == null || (ctx.events[ctx.events.length - 1]?.min ?? 0) < untilMin
    // control.ts playSegment, through every remaining stop
    for (let guard = 0; guard < 400 && ctx.seg < 3 && before(); guard++) {
      if (ctx.decision) resolveDecision(g, ctx, 'posts')
      ctx.awaiting = null
      // stepTick gives a waiting man the assistant's pick before it plays on
      stepTick(g, ctx)
      snap()
      if (ctx.decision) resolveDecision(g, ctx, 'posts')
    }
    if (ctx.seg === 3) ctx.awaiting = null
    ver++
  }
  return { ctx, tkl, fill, stop, decide, resume, finish, version: () => ver }
}
