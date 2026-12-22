/**
 * ---- THE OTHER DUGOUT CHANGES ITS PLAN (1.9.21, owner, 11 Dec 2026) ----
 *
 * "The game must be challenging; opponents should react. Today AI coaches
 * don't change their tactics during a match." They nearly did not: the one
 * change an AI side made (1.9.20, legacyShift below) was a single shift when
 * ten points down after 48' or ten up after 64', and a reactive coach's
 * counter to the manager's loudest dial when losing. Most matches saw nothing.
 *
 * An AI coach now looks at the game at the points a real one does (half time,
 * after a score against, around 56 and 60 minutes, and the last ten) and may
 * change one thing at each, with the levers the manager has:
 *
 *   chase       behind: ball in hand, a quicker game, fewer kicks (the style
 *               and tempo dials up, kicking down), a little looser at the back
 *   hard        well behind late: all of that harder, the bench on for tiring
 *               men (like for like), and penalties to the
 *               corner from the hour when more than a score down (scoring.ts
 *               aiPenaltyCall)
 *   protect     ahead late: tighter, kicking for territory, the posts
 *   breakdown   losing the ruck: more bodies in, fewer in the line, a little
 *               more risk with the referee, and fresh back-rowers if tired
 *   setpiece    losing his own ball at the scrum or lineout, or the scrum
 *               penalties: fresh front-five from the bench, simpler calls
 *   defence     at the break or the hour, the other side's attack is beating
 *               his defence (styles.ts MATCHUP): he changes to the defence
 *               that meets it, against any side
 *   counter     the manager has switched his attack or a dial during the
 *               match (analyst and reactive coaches only): the defence that
 *               meets the new attack (styles.ts MATCHUP), or the dial counter
 *               the reactive coach already had
 *
 * WHO CHANGES AND HOW OFTEN. The coach's type (oppcoach.ts archetypeOf) and
 * his club's standing, which stands for the quality of the dugout: a stubborn
 * coach makes one change at most and is slow to make it, an analyst two, a
 * reactive coach three, and the better the club the likelier and the sharper
 * each change. At most one change a look, twelve minutes apart, and a look
 * that rolls no comes round again at the next point. Every multiplier is a
 * few per cent: a change makes the chase look like a chase and the lead look
 * protected, and it does not decide the match.
 *
 * DETERMINISTIC. The only draw is one coin a look, off the incident dice
 * (day.ts incRng, its own salt), which never touches the main stream, so a
 * match where nobody changes anything is the match it was, and every input
 * is the match's own state. A reload replays the same looks on the same
 * dice; a manager's decision stirs kickSeed (stirDice) and so can change a
 * later coin, as every other incident does. Matches between two AI sides
 * use the same code: a handful of comparisons a tick and at most three
 * coins a match.
 */
import type { GameState } from '../model'
import { archetypeOf, loudestDial, type Archetype } from '../oppcoach'
import { DEF_STYLES, MATCHUP, atkSay, defSay, type AtkStyle, type DefStyle } from '../styles'
import { clamp } from '../rng'
import { teamShort } from './selection'
import { incRng } from './day'
import { type SideCtx, type SideMods, layer } from './side'
import { type LiveCtx, pushLine, userDials } from './live'
import { recomputeSideUnits } from './field'
import { aiAutoSubs } from './subs'

export type AdaptKind = 'chase' | 'hard' | 'protect' | 'breakdown' | 'setpiece' | 'defence' | 'counter'
type Mode = 'none' | 'chase' | 'hard' | 'protect'

/** What an AI side has changed in this match and what it has seen. */
export interface AiAdapt {
  mode: Mode
  /** the multipliers the current mode laid on, so a change of mode takes them off */
  mm: Partial<Record<keyof SideMods, number>>
  /** changes made, the tick of the last, and the opposition's score at the last look */
  used: number
  last: number
  seenOpp: number
  /** the manager's attack and dials as this coach last read them */
  seenAtk?: AtkStyle
  seenDials?: number[]
  /** every change made: kind and tick (probes and the notes read it) */
  hist: { k: AdaptKind; t: number }[]
}

/**
 * Which rule runs. 'new' is the game; 'old' is 1.9.20's single shift, kept
 * so scripts/aiadaptprobe.ts can measure the two on the same build; 'off' is
 * no change at all. Never set by the game.
 */
export const AI_ADAPT: { mode: 'new' | 'old' | 'off' } = { mode: 'new' }

/** how many changes a coach makes in a match, at most, by type */
const BUDGET: Record<Archetype, number> = { stubborn: 1, analyst: 2, reactive: 3 }
/** the chance he acts when a look finds something, by type, before quality */
const WILL: Record<Archetype, number> = { stubborn: 0.2, analyst: 0.4, reactive: 0.5 }
/** ticks between two changes (three ticks: twelve minutes) */
const GAP = 3
/** the ticks a coach looks at, besides a score against: the break, 56', 60', 68' */
const LOOKS = new Set([10, 14, 15, 17])

/** each change's multipliers before quality (a coach at the top of the
 *  world gets about 1.1 times them, one at the foot 0.75) */
const MODE_M: Record<Exclude<Mode, 'none'>, Partial<Record<keyof SideMods, number>>> = {
  chase: { attack: 1.06, tempo: 1.05, kicking: 0.94, defence: 0.98, card: 1.04 },
  hard: { attack: 1.1, tempo: 1.1, kicking: 0.88, defence: 0.94, card: 1.1 },
  protect: { defence: 1.04, kicking: 1.05, attack: 0.98, tempo: 0.93 },
}
/** kicks from hand against the side's own dials (kickplay.ts) */
const MODE_KICK: Record<Mode, number> = { none: 1, chase: 0.85, hard: 0.7, protect: 1.2 }

function profile(state: GameState, side: SideCtx): { arch: Archetype; q: number } {
  const rep = state.clubs[side.teamId]?.rep
  const arch = archetypeOf(side.teamId, rep ?? 78)
  // the club's standing stands for the dugout's quality: 0 at 40, 1 at 90
  const q = rep == null ? 0.7 : clamp((rep - 40) / 50, 0, 1)
  return { arch, q }
}

const scaled = (m: number, q: number) => 1 + (m - 1) * (0.75 + 0.35 * q)

/** what the scoreboard asks of this side at this minute, or null for nothing */
function wantMode(diff: number, min: number): Exclude<Mode, 'none'> | null {
  if ((min >= 60 && diff <= -8) || (min >= 68 && diff < 0)) return 'hard'
  if ((min >= 40 && diff <= -8) || (min >= 52 && diff <= -4)) return 'chase'
  if ((min >= 60 && diff >= 4) || (min >= 68 && diff >= 1)) return 'protect'
  return null
}

/** the defence that meets an attack best (styles.ts MATCHUP, lowest is best) */
function bestDefence(atk: AtkStyle): DefStyle {
  let best = DEF_STYLES[0]
  for (const d of DEF_STYLES) if (MATCHUP[atk][d] < MATCHUP[atk][best]) best = d
  return best
}

/** the dial counters the reactive dugout has had since 1.9.0 (control.ts), by
 *  the dial the manager moved and which way: [what he sees, what he does,
 *  the layers] */
function dialCounter(dial: string, up: boolean): [string, string, [keyof SideMods, number][]] {
  if (dial === 'style' && up) return ['comm.seesWidth', 'comm.doesWidth', [['defence', 1.05], ['breakdown', 0.96]]]
  if (dial === 'style') return ['comm.seesMiddle', 'comm.doesMiddle', [['breakdown', 1.06], ['defence', 0.97]]]
  if (dial === 'kicking' && up) return ['comm.seesAerial', 'comm.doesAerial', [['defence', 1.04], ['attack', 0.97]]]
  if (dial === 'tempo' && up) return ['comm.seesPace', 'comm.doesPace', [['tempo', 0.92], ['defence', 1.03]]]
  if (dial === 'aggression' && up) return ['comm.seesPhysical', 'comm.doesPhysical', [['card', 0.85], ['breakdown', 1.03]]]
  return ['comm.seesPassive', 'comm.doesPassive', [['tempo', 1.08], ['defence', 0.98]]]
}

interface Need { k: AdaptKind; urgency: number; act: () => void }

/**
 * The AI coaches' look at the game, run by stepTick at the start of every
 * tick (before it is played), so a line said here is the first of the
 * minutes it changes, and a change the manager made at the stoppage just
 * gone is in front of him.
 */
export function aiAdapt(state: GameState, ctx: LiveCtx): void {
  const T = ctx.tick
  if (T < 1 || T >= 20) return
  for (const side of [ctx.home, ctx.away]) {
    if (side.isUser) continue
    look(state, ctx, side, side === ctx.home ? ctx.away : ctx.home, T)
  }
}

function look(state: GameState, ctx: LiveCtx, side: SideCtx, opp: SideCtx, T: number): void {
  let a = side.adapt
  if (!a) {
    a = side.adapt = { mode: 'none', mm: {}, used: 0, last: -9, seenOpp: opp.score, hist: [] }
    if (opp.isUser) {
      a.seenAtk = opp.sty?.atk
      a.seenDials = ctx.koDials ?? userDials(state, ctx)
    }
  }
  const scoredOn = opp.score > a.seenOpp
  a.seenOpp = opp.score
  if (!LOOKS.has(T) && !(scoredOn && T >= 10)) return
  const { arch, q } = profile(state, side)
  if (a.used >= BUDGET[arch] || T - a.last < GAP) return
  const min = T * 4
  const diff = side.score - opp.score
  const team = teamShort(state, side.teamId)
  const needs: Need[] = []

  // the scoreboard
  const want = wantMode(diff, min)
  if (want && want !== a.mode && !(a.mode === 'hard' && want === 'chase')) {
    needs.push({
      // a game still in the balance late is where a coach earns his money
      k: want, urgency: (want === 'chase' ? 1 : 1.2) * (min >= 60 && Math.abs(diff) <= 7 ? 1.4 : 1),
      act: () => setMode(state, ctx, side, a!, want, q, min, team, T === 10),
    })
  }

  // the manager's switch, read by a coach who reads (never a stubborn one)
  if (opp.isUser && arch !== 'stubborn') {
    const atk = opp.sty?.atk
    if (atk && a.seenAtk && atk !== a.seenAtk) {
      const def = bestDefence(atk)
      if (def === (side.sty?.def)) a.seenAtk = atk
      else {
        needs.push({
          k: 'counter', urgency: arch === 'analyst' ? 1.3 : 1.1,
          act: () => {
            a!.seenAtk = atk
            side.defOver = def
            recomputeSideUnits(state, ctx, side)
            pushLine(state, ctx, min, 'SUB', side, 'comm.aiCounterDef', { team, atk_k: atkSay(atk), def_k: defSay(def) })
          },
        })
      }
    }
    const now = userDials(state, ctx)
    const seen = a.seenDials
    if (now && seen) {
      const keys = ['style', 'tempo', 'kicking', 'aggression']
      let at = -1, far = 0
      for (let i = 0; i < 4; i++) {
        const d = Math.abs((now[i] ?? 50) - (seen[i] ?? 50))
        if (d > far) { far = d; at = i }
      }
      // a reactive coach who is being hurt reads the loudest thing the
      // manager is doing even if he has not just changed it (1.9.0's rule)
      const hurt = arch === 'reactive' && diff <= -5 && !a.hist.some(h => h.k === 'counter')
      if (far >= 15 || hurt) {
        const [what, how, ls] = far >= 15
          ? dialCounter(keys[at], (now[at] ?? 50) > (seen[at] ?? 50))
          : (() => {
            const loud = loudestDial(state.clubs[opp.teamId]?.tactic ?? { style: 50, tempo: 50, kicking: 50, aggression: 50 })
            return loud ? dialCounter(loud.dial, loud.v > 50) : dialCounter('tempo', false)
          })()
        needs.push({
          k: 'counter', urgency: far >= 15 ? 1 : 0.8,
          act: () => {
            a!.seenDials = now
            for (const [k, m] of ls) layer(side, k, scaled(m, q))
            pushLine(state, ctx, min, 'SUB', side, 'comm.aiCounterDial', { team, what_k: what, how_k: how })
          },
        })
      }
    }
  }

  // THE DEFENCE THAT IS BEING BEATEN (styles.ts MATCHUP). At the break and
  // at the hour a coach who reads the game sees the other side's attack
  // getting the better of his defence and changes it to the one that meets
  // it: against any side, the manager's or not. A stubborn coach only when
  // he is losing by more than a score. Once a match.
  if ((T === 10 || T === 15) && side.sty && opp.sty && !a.hist.some(h => h.k === 'defence' || h.k === 'counter')
    && (arch !== 'stubborn' || diff < -7)) {
    const atk = opp.sty.atk
    const now = side.sty.def
    const def = bestDefence(atk)
    if (MATCHUP[atk][now] >= 1 && MATCHUP[atk][def] < MATCHUP[atk][now]) {
      needs.push({
        k: 'defence', urgency: diff < 0 ? 1.2 : 0.9,
        act: () => {
          side.defOver = def
          recomputeSideUnits(state, ctx, side)
          if (opp.isUser) a!.seenAtk = atk
          pushLine(state, ctx, min, 'SUB', side, 'comm.aiDefence', { team, atk_k: atkSay(atk), def_k: defSay(def) })
        },
      })
    }
  }

  // an area he is being beaten in, from the half hour, once each
  if (T >= 8) {
    const ev = side.ev
    if (ev && !a.hist.some(h => h.k === 'breakdown')) {
      const lost = ev.turnLost.reduce((s, x) => s + x, 0)
      const won = ev.turnWon.reduce((s, x) => s + x, 0)
      if (lost - won >= 2) needs.push({ k: 'breakdown', urgency: 1, act: () => fixBreakdown(state, ctx, side, q, min, team) })
    }
    const sp = side.sp, osp = opp.sp
    if (sp && !a.hist.some(h => h.k === 'setpiece')) {
      const lostOwn = sp.sl + sp.ll
      const share = lostOwn / Math.max(1, sp.sw + sp.sl + sp.lw + sp.ll)
      const penGap = (osp?.pen ?? 0) - sp.pen
      if ((lostOwn >= 3 && share >= 0.25) || penGap >= 3) {
        needs.push({ k: 'setpiece', urgency: 1, act: () => fixSetPiece(state, ctx, side, q, min, team, sp.sl + (osp?.pen ?? 0) >= sp.ll) })
      }
    }
  }
  if (!needs.length) return
  // the most pressing, and one coin for whether he acts on it now
  needs.sort((x, y) => y.urgency - x.urgency)
  const need = needs[0]
  const p = clamp(WILL[arch] * (0.65 + 0.45 * q) * need.urgency, 0, 0.95)
  if (incRng(ctx, T, side, 0xADA7)() >= p) return
  need.act()
  a.used += 1
  a.last = T
  a.hist.push({ k: need.k, t: T })
}

function setMode(state: GameState, ctx: LiveCtx, side: SideCtx, a: AiAdapt, mode: Exclude<Mode, 'none'>, q: number, min: number, team: string, ht: boolean) {
  for (const [k, m] of Object.entries(a.mm) as [keyof SideMods, number][]) layer(side, k, 1 / m)
  a.mm = {}
  for (const [k, m0] of Object.entries(MODE_M[mode]) as [keyof SideMods, number][]) {
    const m = scaled(m0, q)
    layer(side, k, m)
    a.mm[k] = m
  }
  side.kickF = MODE_KICK[mode]
  a.mode = mode
  // throwing everything at it empties the bench: fresh legs for tiring men,
  // like for like, the hour's rotation brought forward
  const bench = mode === 'hard' ? aiAutoSubs(state, ctx, side, min, { slots: [...Array(15).keys()], maxE: 65, n: 3 }) : 0
  const key = mode === 'chase' ? (ht ? 'comm.aiChaseHt' : 'comm.aiChase') : mode === 'hard' ? (bench ? 'comm.aiChaseHardBench' : 'comm.aiChaseHard') : 'comm.aiProtect'
  pushLine(state, ctx, min, 'SUB', side, key, { team })
}

function fixBreakdown(state: GameState, ctx: LiveCtx, side: SideCtx, q: number, min: number, team: string) {
  layer(side, 'breakdown', scaled(1.05, q))
  layer(side, 'attack', scaled(0.985, q))
  layer(side, 'card', scaled(1.06, q))
  // fresh back-rowers if the ones out there are tiring
  const n = aiAutoSubs(state, ctx, side, min, { slots: [5, 6, 7], maxE: 70, n: 1 })
  pushLine(state, ctx, min, 'SUB', side, n ? 'comm.aiBreakdownSub' : 'comm.aiBreakdown', { team })
}

function fixSetPiece(state: GameState, ctx: LiveCtx, side: SideCtx, q: number, min: number, team: string, scrum: boolean) {
  // fresh front five where there is like-for-like cover on the bench
  const n = aiAutoSubs(state, ctx, side, min, { slots: scrum ? [0, 1, 2] : [1, 3, 4], maxE: 85, n: 2 })
  layer(side, scrum ? 'scrum' : 'lineout', scaled(scrum ? 1.02 : 1.03, q))
  pushLine(state, ctx, min, 'SUB', side, n ? 'comm.aiSetPieceSub' : scrum ? 'comm.aiScrumCalls' : 'comm.aiLineoutCalls', { team })
}

/** 1.9.20's rule, unchanged: once a match, ten behind after 48' or ten ahead
 *  after 64', and a reactive coach's counter when the manager hurts him. Run
 *  only when AI_ADAPT.mode is 'old' (the probe's before). */
export function legacyShift(state: GameState, ctx: LiveCtx) {
  for (const side of [ctx.home, ctx.away]) {
    if (side.isUser) continue
    const opp = side === ctx.home ? ctx.away : ctx.home
    const diff = side.score - opp.score
    const min = ctx.tick * 4
    const coach = state.clubs[side.teamId]?.coach
    const who = coach ?? `The ${teamShort(state, side.teamId)} coach`
    if (opp.isUser && archetypeOf(side.teamId, state.clubs[side.teamId]?.rep ?? 78) === 'reactive' && (side.reacted ?? 0) < 2) {
      const window = (side.reacted ?? 0) === 0 ? ctx.tick >= 5 && diff <= -5 : ctx.tick >= 14 && diff <= -10
      if (window) {
        const loud = loudestDial(state.clubs[opp.teamId]?.tactic ?? { style: 50, tempo: 50, kicking: 50, aggression: 50 })
        if (loud) {
          side.reacted = (side.reacted ?? 0) + 1
          const [what, how, ls] = dialCounter(loud.dial, loud.v > 50)
          for (const [k, m] of ls) layer(side, k, m)
          pushLine(state, ctx, min, 'SUB', side, 'comm.coachSees', { who, what_k: what, how_k: how, team: teamShort(state, side.teamId) })
        }
      }
    }
    if (side.shifted) continue
    if (ctx.tick >= 12 && diff <= -10) {
      side.shifted = true
      layer(side, 'attack', 1.06)
      layer(side, 'defence', 0.95)
      layer(side, 'tempo', 1.14)
      layer(side, 'card', 1.15)
      pushLine(state, ctx, min, 'SUB', side, 'comm.coachChases', { who, team: teamShort(state, side.teamId) })
    } else if (ctx.tick >= 16 && diff >= 10) {
      side.shifted = true
      layer(side, 'defence', 1.05)
      layer(side, 'attack', 0.94)
      layer(side, 'tempo', 0.88)
      pushLine(state, ctx, min, 'SUB', side, 'comm.coachManages', { who, team: teamShort(state, side.teamId) })
    }
  }
}
