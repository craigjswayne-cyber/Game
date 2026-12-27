// Goal kicking: the chance of a kick, its tally and the shot at goal. Split
// out of matchEngine.ts.
import { windKick } from '../habits'
import { R2 } from '../release2'
import { pressureKick } from './tension'
import type { GameState, Player } from '../model'
import { tIn } from '../i18n'
import { clamp } from '../rng'
import { clutchKick } from '../habits'
import { teamShort } from './selection'
import { confKick } from '../confidence'
import { describeRestart } from './commentary'
import { incRng } from './day'
import { goalKicker } from './field'
import { type SideCtx, evPts, onRecord } from './side'
import { PEN_LINES, PEN_LONG, PEN_WET } from './lines'
import { type LiveCtx, clockOnly, pushLine } from './live'

/**
 * No kick at goal is a certainty: base skill, then form (a kicker in a purple
 * patch is a different animal), confidence (morale) and the day's conditions
 * all move the needle. Floor drops to 38% on a bad day.
 *
 * ---- THE CEILING USED TO EAT THE ATTRIBUTE (design review, v1.6.7) ----
 *
 * The curve was `base + goa/34` for a penalty against a hard clamp at 93%, and
 * the world's kickers run from 2 to 18. So everyone from 16 upwards kicked at
 * exactly 93%, the attribute stopped separating men precisely where a manager
 * cares most about it, and the measured world converted 83% of its tries -
 * well above the professional game, which lives nearer three in four.
 *
 * The slope is now less than half what it was, so the top of the range has
 * somewhere to go: a goa of 12 kicks a penalty at 75%, 14 at 79%, 16 at 83%
 * and 18 at 86%, where all four used to be 93% alike. The 90% ceiling is
 * reached only by a great kicker in form, backed by a kicking coach and
 * kicking off a level-five enclosure - the investment still buys the last few
 * points, it is simply no longer free with the attribute alone.
 *
 * Measured after: 72% of the world's tries converted, against 83% before and
 * about 73% in the professional club game.
 */
export function kickChance(state: GameState, kicker: Player | null, base: number, div: number, goalPenalty: number, side: SideCtx): number {
  if (!kicker) return 0.5 - goalPenalty + side.goalBonus
  const skill = base + kicker.a.goa / div
  const formF = (kicker.form - 6) * 0.012      // ±5% across the form range
  const confF = (kicker.morale - 6.5) * 0.008  // nerves show from the tee
  const traitB = kicker.trait === 'Siege Gun' ? 0.03 : 0
  const floor = kicker.trait === 'Metronome' ? 0.45 : 0.38
  return clamp(skill + formF + confF - goalPenalty + side.goalBonus + traitB + confKick(state, kicker), floor, 0.90)
}

/** Count a kick at goal on the side, and log it against the commentary. */
export function noteKick(ctx: LiveCtx, side: SideCtx, made: boolean) {
  side.kicksAt = (side.kicksAt ?? 0) + 1
  if (made) side.kicksMade = (side.kicksMade ?? 0) + 1
  if (ctx.detail) (ctx.kickLog ??= []).push([ctx.events.length, side === ctx.home ? 0 : 1, made ? 1 : 0])
}

// ---- WHERE THE PENALTY IS (1.9.17) ----
//
// A player's report (French, 22 Nov 2026): when the call comes to kick at
// goal, tap or go to the corner, "il serait interessant de savoir ou se
// trouve le ballon a taper (distance et angle de tir par rapport aux
// poteaux)". There was nothing to show: a penalty had a distance (the field)
// that the kick never read, and no side of the pitch at all. Thirty metres in
// front and forty-eight on the touchline were the same kick.
//
// So a penalty has a mark: how far out, and how far from the middle of the
// posts. The width is the mark's own (its own dice: the match's stream is not
// drawn on), the kick is longer and the posts narrower for it, and the chance
// moves with both - up to +12% for a short one in front, down to -22% for a
// long one from the touchline. The average kick is the kick it always was
// (PEN_LEN0 and PEN_WIDE0 are the average mark, measured over two seasons of
// the world: 74% of penalties before and after), so the scoreboard's bands
// hold; what changes is that the call now has something to weigh.
const PEN_LEN0 = 29.5  // two seasons: 74.5% of 9,296 against 74.0% before the mark existed (28 to 31 all landed 73.2 to 74.9)
const PEN_WIDE0 = 15
const PEN_LEN_K = 0.0065
const PEN_WIDE_K = 0.002

/** How far from the middle of the posts this penalty is, in metres: negative
 *  to the kicker's left. Up to the fifteen-metre line from touch. */
export function penWide(ctx: LiveCtx, side: SideCtx, min: number): number {
  const r = incRng(ctx, min, side, 0x9E4A)
  const w = Math.round(r() * 30)
  return r() < 0.5 ? -w : w
}

/** The mark: metres out from the goal line, metres wide, and the length of
 *  the kick to the middle of the posts. */
export function penMark(ctx: LiveCtx, side: SideCtx, wide: number, field = ctx.field): { dist: number; wide: number; len: number } {
  const dist = clamp(Math.round(side === ctx.home ? 100 - field : field), 5, 60)
  return { dist, wide, len: Math.round(Math.hypot(dist, wide)) }
}

/** What the mark does to the kick's chance. */
export function markAdj(m: { len: number; wide: number }): number {
  return clamp(PEN_LEN_K * (PEN_LEN0 - m.len) - PEN_WIDE_K * (Math.abs(m.wide) - PEN_WIDE0), -0.22, 0.12)
}

// ---- THE LONG ONES (release2 longKicks; QA S3, 16 Dec) ----
// Penalties from 50 metres out and more went over 57% of the time (n 393),
// 40 to 49 metres 62%. In the professional game a kick from halfway is a
// big boot's shot, made by the best in the low thirties to forties and
// falling fast with every metre. The line above flattens out at -22%, so a
// kick of 55 metres was barely harder than one of 45. Beyond LONG_FROM
// metres of kick each metre now costs LONG_K more, the floor of the chance
// goes down with it, and a captain still decides on the mark as before
// (scoring.ts aiPenaltyCall reads markAdj), so the shots taken are the same
// shots and only how often the long ones go over moves.
const LONG_FROM = 40
const LONG_K = 0.016
// AND THE SHORT ONES GO OVER MORE. The other end of the same curve: from in
// front and close, a professional kicker hardly misses (the line above gives
// 78% under 22 metres out), and the points the long ones no longer score are
// about what the short ones should: the kicking percentage and the match's
// points stay where the bands hold them. SHORT_K a metre under SHORT_TO.
const SHORT_TO = 32
const SHORT_K = 0.0055
/** The extra a long kick costs, 0 to about -0.32, and a short one gains, up to
 *  about +0.12 (switch off: 0). SHORT_K was 0.0035 until 18 Dec; raised when
 *  longKicks came back on in step3, so the match's points stay in the band
 *  (bandcheck 48.0 pooled, pass; at 0.0035 it read just under). */
export function longKickAdj(m: { len: number }): number {
  if (!R2.longKicks) return 0
  return -LONG_K * Math.max(0, m.len - LONG_FROM) + SHORT_K * Math.max(0, SHORT_TO - m.len)
}
/** The floor of a penalty kick's chance: 30%, and 15% for a long one with longKicks. */
export function penFloor(m: { len: number }): number {
  return R2.longKicks && m.len > LONG_FROM ? 0.15 : 0.3
}

/** FOR scripts/maulprobe.ts ONLY (1.9.21): every kick at goal from a
 *  penalty and every corner call reports what it made, so the probe can set
 *  points per corner call against points per shot at goal. Nothing in the
 *  game sets these; unset, they cost a property read. */
export const SET_TAP: {
  posts?: (side: SideCtx, up: number, pts: number) => void
  corner?: (r: { side: SideCtx; up: number; play: string; out: string; pts: number; min: number }) => void
} = {}

/** how often the shot clock beats a kicker (1.8.16) */
const SHOT_CLOCK_P = 0.006
/** Take the three points: roll the kick at goal. */
export function takePenaltyShot(state: GameState, ctx: LiveCtx, side: SideCtx, min: number) {
  const { rng, detail } = ctx
  const kicker = goalKicker(state, side)
  const other = side === ctx.home ? ctx.away : ctx.home
  // THE SHOT CLOCK (1.8.16, item 30): sixty seconds from the mark, and the
  // kick is lost when it runs out - a scrum to the other side where the
  // penalty was. Rare, on its own dice; the kick's draw is still taken.
  if (incRng(ctx, min, side, 0x5C10C)() < SHOT_CLOCK_P) {
    rng()
    pushLine(state, ctx, min, 'SUB', side, `comm.shotClock${1 + (min % 2)}`,
      { player: kicker?.name ?? teamShort(state, side.teamId), team: teamShort(state, side.teamId), opp: teamShort(state, other.teamId) }, kicker?.id)
    return
  }
  // the walk to the tee, said before the strike in a one-score Test (tension.ts)
  pressureKick(state, ctx, side, other, kicker, min)
  // the kicker's nerve with the match on the line (habits.ts): a threshold, never a draw
  // the mark (above): the manager's own is carried from the call, the AI's is read here
  const mark = penMark(ctx, side, ctx.penWide ?? penWide(ctx, side, min))
  ctx.penWide = undefined
  const pPen = clamp(kickChance(state, kicker, 0.53, 54, ctx.goalPenalty ?? 0, side) + windKick(state.seed, kicker, ctx.skyAt?.wind ?? 0) + markAdj(mark) + longKickAdj(mark) + clutchKick(state.seed, kicker, min, side.score - other.score), penFloor(mark), 0.92)
  const penOver = rng() < pPen
  noteKick(ctx, side, penOver)
  SET_TAP.posts?.(side, side === ctx.home ? ctx.field : 100 - ctx.field, penOver ? 3 : 0)
  // every kick taken, over or not (1.9.12). The shot clock above is not a
  // kick: it returns before here.
  if (kicker && onRecord(state, ctx, side)) kicker.stats.penA = (kicker.stats.penA ?? 0) + 1
  if (penOver) {
    side.score += 3
    side.pens += 1
    evPts(ctx, side, 3, 'pen')
    if (kicker) {
      if (onRecord(state, ctx, side)) { kicker.stats.pens += 1; kicker.stats.points += 3 }
      side.ratings.set(kicker.id, (side.ratings.get(kicker.id) ?? 6) + 0.15)
    }
    // The banks hold keys now, and the draw is unchanged: one call to rng(),
    // the same index, the same line. Where a bank's line names the kicker and
    // there is no kicker to name, "The kicker" is a WORD and gets a key of its
    // own rather than being passed in as a variable.
    // A LINE THAT NAMES THE DISTANCE NEEDS THE BOOT FOR IT. "From halfway"
    // about a kicker with no range read as a wrong stat (release audit,
    // 1.5.0); such a line falls back to a plain one for him, with no extra
    // draw on the stream, so the fingerprint of every other match is intact.
    let line = PEN_LINES[Math.floor(rng() * PEN_LINES.length)]
    if ((!kicker || kicker.a.goa < 12) && PEN_LONG[line]) line = PEN_LONG[line]
    if (ctx.weather !== 'Rain' && ctx.weather !== 'Snow' && PEN_WET[line]) line = PEN_WET[line]
    // now and then it goes in off the post (2.0, owner: "sometimes it hits and
    // goes over"): words and picture only, on the commentary dice
    if (R2.matchRules && detail && kicker && ctx.crng() < 0.05) line = 'comm.penPostIn'
    pushLine(state, ctx, min, 'PEN', side, line,
      { player: kicker?.name ?? tIn('en', 'comm.theKicker') }, kicker?.id)
    // restart, as after any score - AFTER the line, so the line is stamped
    // with where the kick was taken (MatchEvent.fld), not the halfway restart
    ctx.field = ctx.field * 0.6 + 50 * 0.4
    describeRestart(state, ctx, side)
  } else if (detail && ctx.crng() < 0.7) {
    // now and then it is the upright that says no (item 57), words only
    const post = !!kicker && ctx.crng() < 0.14
    pushLine(state, ctx, min, 'SUB', side, post ? `comm.penPost${1 + Math.floor(ctx.crng() * 2)}` : kicker ? 'comm.penWideNamed' : 'comm.penWide',
      { player: kicker?.name ?? '' }, kicker?.id)
  } else {
    // unsaid, the kick still took its minute
    clockOnly(ctx, min)
  }
}
