/**
 * ---- THE GOAL-LINE SIEGE (2.0.0, release2 `goalSiege`, Craig 16 Dec 2026) ----
 *
 * "Goal line defence... this is a big part of the game at times, teams are
 * camped on their line - can they hold off wave after wave of attacks...
 * outcome should be try, held up, knock on, put into touch if close to
 * sideline." On odds he chose "truly unpredictable": nothing is fixed, the two
 * sides decide it, and either outcome must always be possible.
 *
 * WHEN. An attack deep on the line: open play with the ball inside the
 * defending side's five-metre zone (the engine's own "close to the line",
 * up >= 86, where held up in open play was already read: incidents.ts
 * heldUpTick), the backs' phase after a maul the referee told them to use
 * (scoring.ts useIt), and a quick tap five metres out (tapAndGo).
 *
 * WHAT. A run of phases: pick-and-go, carries, the odd pass wide. The first
 * phase sets it up; from the second each one can end it. It ends in a try,
 * held up over the line (the goal-line drop-out), a knock-on (scrum to the
 * defence), bundled into touch (only when the phase is near a touchline), a
 * turnover or a jackal penalty to the defence, or a penalty to the attack. In
 * open play that penalty goes through the engine's own penalty path (the
 * manager's call, the AI's posts, corner or tap, the advantage, the bin for
 * repeated infringing), so the corner and the maul can bring another siege.
 * Inside a use-it or a tap the attack taps again and the siege goes on (twice
 * at most): the count climbs, and so does the bin.
 *
 * THE ODDS, from the sides: the attack's pack power and carrying (scrum,
 * breakdown and attack units) against the defence's tackling, breakdown and
 * pack (defence, breakdown, scrum), each with its legs (fatigue) and its
 * numbers (a man in the bin). The defence's discipline sets how often it
 * gives a penalty away; a wet ball adds knock-ons; the last ten minutes of a
 * close match make both sides desperate (more penalties, more errors, longer
 * sieges). The edge is squashed (SIEGE.eMax) so even a big mismatch is never
 * near certain: about 80% at best, 20% at worst.
 *
 * NOT A SECOND TRY ENGINE. The tick's own try chance near the line (pTry) is
 * what the siege shares out, not something it adds to: a siege runs on the
 * share of the tick's roll that keeps the expected tries where they were
 * (siegeShare), the penalties it hands the attack come out of the tick's
 * penalty window, and with the siege on the open-play held-up roll is not
 * taken there (the siege holds them up). So points, tries and the
 * favourites' rate stay where the tuned match rules put them, and what
 * changes is how the near-line moments are played and who wins them.
 *
 * THE DICE. The roll that decides whether there is a siege is the one the
 * tick, the use-it or the tap always made. The phases draw from the
 * incident dice (day.ts incRng), as every other near-line incident does, so
 * the main stream is where it was until the siege's outcome is played out,
 * and a siege watched or simulated is the same siege. Words come from the
 * commentary's dice (said). With the switch off nothing here runs.
 */
import type { GameState, Player } from '../model'
import { clamp, type Rng } from '../rng'
import { R2 } from '../release2'
import { teamShort } from './selection'
import { backTowards, onField, said } from './commentary'
import { incRng } from './day'
import { manFor } from './discipline'
import { sideEnergy } from './energy'
import { styleWx } from '../conditions'
import { type SideCtx, evOf } from './side'
import { type LiveCtx, pushLine, snapMomo } from './live'
import { concedePenalty } from './scoring'
import type { SiegeOut } from './siegelines'

/** the switch, read where the behaviour happens: part of 2.0's match rules,
 *  so nothing without matchRules (release2probe 3: the result switches off
 *  are main's to the bit whatever the others say) */
export const siegeOn = (): boolean => R2.goalSiege && R2.matchRules

/** The siege's numbers. An object so siegeprobe can read them. */
export const SIEGE = {
  /** open play: how close to the line (metres up the field, 100 is the line) */
  up: 86,
  /** a quick tap this close to the line (metres to go) becomes a siege */
  tapTo: 6,
  /** after the first phase, the chance each phase ends it, rising a little each phase (legs, patience) */
  end: 0.17, ramp: 0.012,
  /** and never longer than this: the defence holds on (a turnover) */
  cap: 20,
  /** how hard the units' log ratio reads, and how far the edge can go */
  k: 4.2, eMax: 1.25,
  /** the try's share of a siege that does not end in a penalty, at evens (logit) */
  base: 0.35,
  /** the share of endings that are a penalty to the attack, at a world-average discipline */
  pen: 0.1,
  /** the defence's endings at evens: held up, knock-on, touch (near a touchline only), turnover, jackal penalty */
  held: 0.42, knock: 0.24, touch: 1.0, turn: 0.2, jackal: 0.13,
  /** the near-line try chance an open-play siege shares out, against the
   *  tick's own (1 is exactly the tick's). bandcheck read the season 0.2
   *  points a match light with the siege at 1 (47.9 against the switch-off
   *  48.1 on the same eight worlds, 6.28 tries against 6.29), so it takes a
   *  little more of the roll near the line, as weatherTune's tryLift does */
  lift: 1.02,
  /** the attack taps again at most this many times inside a use-it or a tap */
  resets: 2,
  /** how far the game goes back up the field after each of the defence's
   *  endings (metres). Held up is the goal-line drop-out (as heldUpOver); a
   *  scrum or a lineout five metres out, or the ball won back, still has to
   *  be cleared, so the attack is not far away; a penalty is kicked to touch */
  back: { held: 45, knock: 8, touch: 10, turn: 12, jackal: 25 },
}

/** a probe's window on every siege (siegeprobe): unset in the game */
export const SIEGE_TAP: { end?: (r: SiegeRec) => void; plan?: (p: { from: SiegeFrom; pBase: number; pS: number; d: number; s: number; pen: number }) => void } = {}

export type { SiegeOut } from './siegelines'
export type SiegeFrom = 'open' | 'useit' | 'tap'
export interface SiegeRec {
  side: SideCtx; opp: SideCtx; from: SiegeFrom; out: SiegeOut; phases: number; min: number
  /** the edge it was played on (-eMax..eMax), the units' raw log ratio, and the try chance worked out */
  e: number; x: number; pS: number
  wet: boolean; late: boolean; resets: number
}
export interface SiegeResult {
  out: SiegeOut
  phases: number
  /** the minute its ending is stamped (a long siege runs into the next) */
  at: number
  /** for a try: who went over, the line and its values */
  scorer?: Player | null
  line?: string
  v?: Record<string, string | number>
}

interface Odds { e: number; x: number; pen: number; held: number; knock: number; touch: number; turn: number; jackal: number; T: number; end: number; wet: boolean; late: boolean }

/** the legs, as the tick reads them (tick.ts eF) */
const legs = (ctx: LiveCtx, s: SideCtx) => ctx.tick >= 14 ? 0.55 + 0.45 * (sideEnergy(s) / 100) : 0.78 + 0.22 * (sideEnergy(s) / 100)
const offNow = (s: SideCtx, min: number) => [...s.yellowUntil.values()].filter(u => u > min).length + s.sent + s.short
const sig = (z: number) => 1 / (1 + Math.exp(-z))

function oddsOf(ctx: LiveCtx, side: SideCtx, opp: SideCtx, min: number): Odds {
  const a = side.units, d = opp.units
  // the attack's pack power and carrying; the defence's tackling, breakdown and pack
  const A = (a.scrum * 0.3 + a.breakdown * 0.3 + a.attack * 0.4) * legs(ctx, side) * Math.max(0.3, 1 - 0.06 * offNow(side, min))
  const D = (d.defence * 0.55 + d.breakdown * 0.3 + d.scrum * 0.15) * legs(ctx, opp) * Math.max(0.3, 1 - 0.06 * offNow(opp, min))
  const x = Math.log(Math.max(0.1, A) / Math.max(0.1, D))
  // how wet the ball is (conditions.ts: rain and snow 1, a damp day part of it)
  const wetness = styleWx(ctx.weather, ctx.surface).wet
  const wet = wetness >= 0.5
  const late = min >= 70 && Math.abs(side.score - opp.score) <= 7
  // a greasy ball is harder to hold on to and harder to ground
  let e = x * SIEGE.k - 0.15 * wetness
  e = SIEGE.eMax * Math.tanh(e / SIEGE.eMax)
  // the defence's discipline against the world's (side.ts aggPenRisk, 0.115)
  const disc = clamp(opp.penRisk / 0.115, 0.7, 1.6)
  const pen = SIEGE.pen * disc * (late ? 1.4 : 1)
  // the defence's endings grow as the attack's edge shrinks
  const dw = Math.exp(-0.35 * e)
  return {
    e, x, pen,
    held: SIEGE.held * dw,
    // the wet ball, and the attack forcing it late on
    knock: SIEGE.knock * (1 + 0.8 * wetness) * (late ? 1.2 : 1) * clamp(side.handsF ?? 1, 0.7, 1.4) * Math.exp(-0.2 * e),
    touch: SIEGE.touch * dw,
    turn: SIEGE.turn * dw,
    jackal: SIEGE.jackal * dw * clamp(d.breakdown / Math.max(1, a.breakdown), 0.75, 1.35),
    T: sig(SIEGE.base + e),
    // wave after wave: a desperate last ten minutes runs longer
    end: SIEGE.end * (late ? 0.85 : 1),
    wet, late,
  }
}

/** the defence's endings, with or without the touchline in reach */
const defW = (o: Odds, nearTouch: boolean) => o.held + o.knock + o.turn + o.jackal + (nearTouch ? o.touch : 0)

/** the chance phase `ph` (from the second) ends the siege */
const endAt = (o: Odds, ph: number) => Math.min(0.6, o.end + SIEGE.ramp * (ph - 2))
/** the chance it runs to the cap, where the defence holds on */
function capChance(o: Odds): number {
  let p = 1
  for (let ph = 2; ph < SIEGE.cap; ph++) p *= 1 - endAt(o, ph)
  return p
}
/** The chance a siege ends in a try, worked out from its odds: the try's
 *  share of the endings, over phases that end at endAt each from the
 *  second, with the cap a turnover. In a use-it or a tap a penalty to the
 *  attack is a tap and go again, not an ending. */
function tryChance(o: Odds, nested: boolean): number {
  const pen = nested ? 0 : o.pen
  return (1 - capChance(o)) * (1 - pen) * o.T
}

/**
 * How the tick's own roll is shared out. `pBase` is the try chance the
 * engine already had (the tick's pTry, the use-it's, the tap's), `pS` the
 * siege's, `c` the share of sieges that end in a penalty to the attack (taken
 * out of the tick's own penalty window) and `room` what the roll has left
 * once the penalty window and the drop goal have theirs (1 in a use-it or a
 * tap). A siege runs on `s` of the roll and an ordinary try on `d`, so the
 * expected tries are pBase either way (d + s * pS = pBase), and the siege
 * never squeezes out the penalties and drop goals the tick always had: late
 * in a close game, when pTry is at its highest, it used to take the whole
 * roll and the last-minute drop goal with it (siegeprobe, 0.17 to 0.13 a
 * match before this).
 */
export function siegeShare(pBase: number, pS: number, c = 0, room = 1): { d: number; s: number } {
  if (pS <= 1e-6) return { d: pBase, s: 0 }
  let s = pBase / pS
  const fit = (room - pBase) / Math.max(1e-6, 1 - pS - c)
  if (s > fit) s = Math.max(0, fit)
  return { d: Math.max(0, pBase - s * pS), s }
}

/** Is there a siege to play here, and on what share of the roll. Null when
 *  the switch is off. Reads, never draws. */
export function siegePlan(ctx: LiveCtx, side: SideCtx, opp: SideCtx, min: number, pBase: number, from: SiegeFrom, room = 1):
  { d: number; s: number; pen: number; pS: number } | null {
  if (!siegeOn()) return null
  const o = oddsOf(ctx, side, opp, min)
  const nested = from !== 'open'
  const pS = tryChance(o, nested)
  const c = nested ? 0 : (1 - capChance(o)) * o.pen
  if (!nested) pBase = Math.min(room, pBase * SIEGE.lift)
  const { d, s } = siegeShare(pBase, pS, c, room)
  const pen = s * c
  SIEGE_TAP.plan?.({ from, pBase, pS, d, s, pen })
  return { d, s, pen, pS }
}

const PICK = ['comm.siegePick1', 'comm.siegePick2', 'comm.siegePick3', 'comm.siegePick4', 'comm.siegePick5']
const CARRY = ['comm.siegeCarry1', 'comm.siegeCarry2', 'comm.siegeCarry3', 'comm.siegeCarry4']
const WIDE = ['comm.siegeWide1', 'comm.siegeWide2', 'comm.siegeWide3']
const WAVE = ['comm.siegeWave1', 'comm.siegeWave2', 'comm.siegeWave3', 'comm.siegeWave4']
const START: Record<SiegeFrom, string[]> = {
  useit: [],
  open: ['comm.siegeStart1', 'comm.siegeStart2', 'comm.siegeStart3'],
  tap: ['comm.siegeTap1', 'comm.siegeTap2'],
}
const TRY = ['comm.trySiege1', 'comm.trySiege2', 'comm.trySiege3', 'comm.trySiege4']
const TRY_WIDE = ['comm.trySiegeWide1', 'comm.trySiegeWide2']
/** a short one has not earned "finally" or "at last" (W3, writingFix203) */
const TRY_SHORT = ['comm.trySiegeShort1', 'comm.trySiegeShort2', 'comm.trySiegeShort3']
const END: Record<Exclude<SiegeOut, 'try'>, string[]> = {
  heldup: ['comm.siegeHeld1', 'comm.siegeHeld2', 'comm.siegeHeld3'],
  knock: ['comm.siegeKnock1', 'comm.siegeKnock2', 'comm.siegeKnock3'],
  touch: ['comm.siegeTouch1', 'comm.siegeTouch2', 'comm.siegeTouch3'],
  turn: ['comm.siegeTurn1', 'comm.siegeTurn2', 'comm.siegeTurn3'],
  jackal: ['comm.siegeJackal1', 'comm.siegeJackal2', 'comm.siegeJackal3'],
  pen: ['comm.siegePen1', 'comm.siegePen2', 'comm.siegePen3'],
}
const RETAP = ['comm.siegeRetap1', 'comm.siegeRetap2']
export { SIEGE_END, SIEGE_PHASE, SIEGE_TRY, siegeEndOf } from './siegelines'

/** The siege itself: its phases, written down, and how it ended. A try is
 *  the caller's to score (its own bookkeeping, the TMO and the conversion);
 *  a penalty to the attack in open play is the caller's penalty path. Every
 *  other ending is played out here. `n` keys the dice: the same side may lay
 *  siege twice in a tick (a use-it, then a tap). */
export function runSiege(state: GameState, ctx: LiveCtx, side: SideCtx, opp: SideCtx, min: number, from: SiegeFrom, startLine = true): SiegeResult {
  const n = side.siegeN = (side.siegeN ?? 0) + 1
  const r: Rng = incRng(ctx, ctx.tick, side, 0x5E1E0 + n * 7919 + (from === 'open' ? 0 : from === 'useit' ? 1 : 2))
  const team = teamShort(state, side.teamId), oppT = teamShort(state, opp.teamId)
  let o = oddsOf(ctx, side, opp, min)
  const x0 = o.x, e0 = o.e
  const pS = tryChance(o, from !== 'open')
  // where across the field it starts (0 one touchline, 70 the other), and the phases walk it
  // (a third of them come off a lineout, near a touchline; the rest from the middle)
  const y0 = r()
  let y = y0 < 0.34 ? (y0 < 0.17 ? 3 + r() * 10 : 57 + r() * 10) : 12 + r() * 46
  const fwds = () => onField(state, side).filter(p => p.pos !== 'SH' && p.pos !== 'FH' && p.pos !== 'CE' && p.pos !== 'WG' && p.pos !== 'FB')
  const carrierOf = (wide: boolean) => wide
    ? manFor(r, onField(state, side), { WG: 3, CE: 3, FB: 2, FH: 0.6, FL: 0.6, N8: 0.6 })
    : manFor(r, fwds().length ? fwds() : onField(state, side), { LP: 1.2, HK: 1.4, TP: 1.2, LK: 1.3, FL: 1.4, N8: 1.8 })
  const v = (p: Player | null, extra?: Record<string, string | number>) => ({ team, opp: oppT, player: p?.name ?? team, ...extra })
  const lineMin = (ph: number) => min + (ph > 7 ? 1 : 0)
  // (a use-it's own line, "use it", is already the start)
  if (startLine) pushLine(state, ctx, min, 'SUB', side, said(ctx, START[from]), { team, opp: oppT, ph: 1, y: Math.round(y) })
  let ph = 1, resets = 0
  let last: Player | null = null, wide = false
  for (;;) {
    ph += 1
    // the phase: a pick-and-go, a carry, or the odd pass wide when the backs have the beating of them
    const u = r()
    const wideP = clamp(0.12 + 0.03 * (side.units.attack - opp.units.defence), 0.06, 0.25)
    wide = u < wideP
    const pick = !wide && u < wideP + 0.55
    const dy = wide ? (y < 35 ? 1 : -1) * (12 + r() * 14) : (r() - 0.5) * (pick ? 6 : 14)
    y = clamp(y + dy, 1.5, 68.5)
    last = carrierOf(wide)
    const near = y < 10 || y > 60
    // the line for the phase (from the sixth, every other one is the count: wave after wave)
    const bank = wide ? WIDE : ph >= 6 && ph % 2 === 0 ? WAVE : pick ? PICK : CARRY
    pushLine(state, ctx, lineMin(ph), 'SUB', side, said(ctx, bank), v(last, { ph, y: Math.round(y) }), last?.id)
    if (ph >= SIEGE.cap) { return finish('turn') }
    if (r() >= endAt(o, ph)) continue
    // it ends: a penalty to the attack, or the try against the defence's endings
    const k = r()
    if (k < o.pen) {
      if (from === 'open') return finish('pen')
      if (resets < SIEGE.resets) {
        // tap and go again: the penalty is given away, the count and the bin climb
        resets += 1
        pushLine(state, ctx, lineMin(ph), 'SUB', side, said(ctx, END.pen), v(manFor(r, onField(state, opp), { FL: 2, N8: 1.5, LK: 1.5, HK: 1, LP: 1, TP: 1, SH: 0.6 }), { ph, y: Math.round(y), n: ph, reset: 1 }))
        concedeIn(state, ctx, opp, lineMin(ph))
        pushLine(state, ctx, lineMin(ph), 'SUB', side, said(ctx, RETAP), { team, opp: oppT, ph, y: Math.round(y) })
        // a man to the bin changes the odds from here
        o = oddsOf(ctx, side, opp, lineMin(ph))
        continue
      }
      return finish('pen')
    }
    const pT = o.T, wD = defW(o, near)
    if (r() < pT) return finish('try')
    // which of the defence's endings, by its weight (touch only in reach of a touchline)
    let w = r() * wD
    const order: [Exclude<SiegeOut, 'try' | 'pen'>, number][] = [['heldup', o.held], ['knock', o.knock], ['turn', o.turn], ['jackal', o.jackal], ['touch', near ? o.touch : 0]]
    for (const [out, wt] of order) { w -= wt; if (w < 0) return finish(out) }
    return finish('turn')
  }

  function finish(out: SiegeOut): SiegeResult {
    const phases = ph
    SIEGE_TAP.end?.({ side, opp, from, out, phases, min, e: e0, x: x0, pS, wet: o.wet, late: o.late, resets })
    const at = lineMin(phases)
    const yy = Math.round(y)
    if (out === 'try') {
      // the man with the ball on the last phase goes over: a forward off a pick, a back off the pass wide
      const scorer = last && side.onPitch.has(last.id) ? last : carrierOf(wide)
      const line = said(ctx, wide ? TRY_WIDE : R2.writingFix203 && phases <= 4 ? TRY_SHORT : TRY)
      return { out, phases, at, scorer, line, v: { player: scorer?.name ?? team, team, opp: oppT, n: phases, y: yy } }
    }
    if (out === 'pen') {
      // offside, hands in the ruck, not rolling away: the attack has the penalty
      const culprit = manFor(r, onField(state, opp), { FL: 2, N8: 1.5, LK: 1.5, HK: 1, LP: 1, TP: 1, SH: 0.6 })
      pushLine(state, ctx, at, 'SUB', side, said(ctx, END.pen), v(culprit, { n: phases, y: yy }))
      side.pressure = clamp(side.pressure + 10, 0, 100)
      return { out, phases, at }
    }
    const stopper = out === 'knock' ? null
      : manFor(r, onField(state, opp), out === 'touch' ? { WG: 3, CE: 2, FB: 2, FL: 1.5, N8: 1 }
        : out === 'heldup' ? { FL: 2, N8: 2, LK: 2, HK: 1, LP: 1, TP: 1, CE: 1 }
          : { FL: 3, N8: 2, HK: 1.5, LK: 1, CE: 0.8 })
    if (stopper) opp.ratings.set(stopper.id, (opp.ratings.get(stopper.id) ?? 6) + (out === 'heldup' ? 0.2 : 0.15))
    const who = out === 'knock' ? last : stopper
    pushLine(state, ctx, at, 'SUB', opp, said(ctx, END[out]), {
      team: oppT, opp: team, player: who?.name ?? (out === 'knock' ? team : oppT), carrier: last?.name ?? team, n: phases, y: yy,
    }, who?.id)
    // the defence's win, and what it is worth to them
    opp.pressure = clamp(opp.pressure + (out === 'heldup' ? 15 : 10), 0, 100)
    side.pressure = clamp(side.pressure * (out === 'heldup' ? 0.6 : 0.7), 0, 100)
    snapMomo(ctx, opp, out === 'heldup' ? 0.7 : 0.5)
    if (out === 'heldup') {
      // the goal-line drop-out (2022 law, as scoring.ts heldUpOver)
      pushLine(state, ctx, at, 'SUB', opp, `comm.gldo${1 + (at % 2)}`, { team: oppT })
      backTowards(ctx, side, SIEGE.back.held)
    } else if (out === 'knock') {
      // scrum to the defence five metres out; they clear from it
      backTowards(ctx, side, SIEGE.back.knock)
    } else if (out === 'touch') {
      // their throw at a lineout five metres out, and the clearance
      backTowards(ctx, side, SIEGE.back.touch)
    } else if (out === 'jackal') {
      // a penalty to the defence: kicked to touch, well up the field
      concedeIn(state, ctx, side, at)
      backTowards(ctx, side, SIEGE.back.jackal)
    } else {
      // the ball won back: cleared from the line
      // (the evidence counts it where it was: the attack's 22, the defence's own)
      evOf(side).turnLost[2] += 1
      const eo = evOf(opp)
      eo.turnWon[0] += 1
      eo.lastTurn = ctx.tick
      opp.styTurnWon = (opp.styTurnWon ?? 0) + 1
      side.styTurnLost = (side.styTurnLost ?? 0) + 1
      // counted apart too, so a probe can judge the open play's own losses
      side.siegeTurnLost = (side.siegeTurnLost ?? 0) + 1
      backTowards(ctx, side, SIEGE.back.turn)
    }
    return { out, phases, at }
  }
}

/** a penalty given away inside a siege: the count, the warning and the bin
 *  (scoring.ts concedePenalty; the siege's own line says what it was for) */
function concedeIn(state: GameState, ctx: LiveCtx, who: SideCtx, min: number) { concedePenalty(state, ctx, who, min, null) }
