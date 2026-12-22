import type { GameState, Personality, Player } from './model'
import { bigMatchTemper } from './attributes'
import { mulberry32 } from './rng'
import { moodSwitch } from './harmony'
import { R2 } from './release2'

/**
 * ---- READING THE ROOM (owner, round 4) ----
 *
 * "The impact of a speech should be quite important. The manager needs to
 * judge the room and this should impact performance. Go too big against the
 * wrong team and the team misfires. But get it right and you can cause an
 * upset or deliver the win. It should be balanced and affect players' moods.
 * FM Mobile is the example I'd go with."
 *
 * Before this module a talk was a flat multiplier on the whole side, the same
 * for every man in the room, and two of the eight options rolled the shared
 * match dice to decide whether they landed. Now every man hears it.
 *
 * ONE AXIS, READ PER MAN: how he is carrying himself into this game, from
 * frozen (-1) through settled (0) to too comfortable or too wound up (+1).
 * What sets it is the game in front of him (are we favourites, at home, is it
 * a big day, and at half time the scoreline), his morale and form, and who he
 * is: the hidden big-match nerve, his age and his character. A man performs
 * best settled; the further from 0 he sits, the more of his game he leaves
 * in the dressing room.
 *
 * A TONE MOVES MEN ALONG THAT AXIS. Calm draws everybody a little towards
 * settled and never hurts. Faith lifts belief: right for a
 * frightened underdog, wrong for favourites who already think it is won.
 * Demanding and criticising raise the stakes: right for a complacent room,
 * a collapse in belief for a nervous one. Firing them up is the biggest lift
 * and the riskiest: it wakes a flat side and tips a confident one over into
 * complacency and indiscipline. How far each man moves depends on who he is
 * (a Temperamental man swings, a Professional barely moves) and on how much
 * of the room is listening to the manager at all (trust and standing).
 *
 * WHAT IT IS WORTH. A man's reaction is how much closer to settled the talk
 * left him: positive if it helped, negative if it pushed him the wrong way.
 * It becomes a per-man multiplier on everything he does in the match (the
 * engine folds it into the same match-day factor as his hidden consistency),
 * capped at TALK_CAP either way, so a perfectly judged talk is worth a few
 * per cent across the side and never outweighs the squad. Men pushed past
 * the edge (too wound up, too comfortable) also give away cards.
 *
 * DETERMINISTIC AND DRAW-FREE. Nothing here touches the match rng. The only
 * per-man variation is a hash of (seed, fixture, man), so a resumed or
 * replayed match hears the same talk the same way, and the AI's matches are
 * byte-identical to the world before this module (the AI side's talk is the
 * engine's calibrated baseline, which is why it has no layer of its own).
 */

export type PreTone = 'calm' | 'faith' | 'expect' | 'fire'
export type HtTone = 'calm' | 'faith' | 'praise' | 'demand' | 'criticise' | 'fire'
type Tone = PreTone | HtTone

/**
 * FOUR TONES AND SILENCE (owner, round 6: "Reduce pre-match chat to four... 4
 * different emotions and a no chat. Regular no chat will result in players
 * losing faith and belief. It should be a tricky thing to balance.")
 *
 * Four emotions, one each: calm (settle them), faith (lift belief), expect
 * (raise the stakes) and fire (the big lift). "No pressure on us" went: it was
 * a second way of lifting belief, faith with a credibility clause, and two
 * tiles that did nearly the same thing made the choice a guess rather than a
 * reading of the room. A save from a build that offered it is heard as
 * nothing, which is what applyPreTalk has always done with an unknown tone.
 */
export const PRE_TONES: PreTone[] = ['calm', 'faith', 'expect', 'fire']
export const HT_TONES: HtTone[] = ['calm', 'faith', 'praise', 'demand', 'criticise', 'fire']

/** The game in front of the room, as the manager can read it too. */
export interface TalkSetting {
  /** -1 heavy underdogs .. +1 heavy favourites, home advantage included */
  exp: number
  home: boolean
  /** a final, a knockout stage or a derby */
  big: boolean
  /** half time only: our score minus theirs */
  margin?: number
  /** a friendly (release2 talkReact): nothing riding on it, nobody nervous */
  friendly?: boolean
}

/** THE TALK SCALED DOWN AGAIN (13 Dec, approved by the owner at 07:14, "Yes
 *  to all five"). The cap and both slopes below are multiplied by this,
 *  together, so the room is read exactly as before. At 1 the best talk
 *  against the worst swung an even game by 20.2 to 20.9pp of wins
 *  (teamtalkprobe, band 8 to 20); the owner asked for 20pp or less, with the
 *  talk's worth in decisionprobe allowed down to about 4.2 points a match
 *  (its floor 4.5 to 4.0).
 *
 *  0.88 WITH TRIES FROM ANYWHERE (2.0.0, release2 openTries). Fewer random
 *  charge-down tries left the better-prepared side's edge plainer, and the
 *  talk's worth rose from 6.9 to 7.6 points a match (decisionprobe, band 4 to
 *  7). Scaled back to where it was (0.82 measured 6.9 to 7.0). */
const TALK_SCALE = R2.openTries ? 0.82 : 0.95
const TALK_UNDERDOG_DOWN_K = 3.0

/** Per-man multiplier ceiling, either way, in an even game.
 *
 *  RAISED IN 1.9.2 (owner, 18 Oct 2026: "The right team talk against the right
 *  team should be a real bonus. A bad team talk against a good side and it
 *  heavily impacts the team."). It was 8% with slopes of 0.13 up and 0.1 down,
 *  which a manager could not feel. 12% now, the slopes half as steep again,
 *  and the stakes grow with the opposition (TALK_UNDERDOG_*): in front of a
 *  stronger side a wrong word costs up to 1.75x what it does in an even game,
 *  and the right one is worth up to 1.4x, because that is where an upset is
 *  made. Favourites keep the even-game scale.
 *
 *  AND FOUR FIFTHS OF THAT (1.9.21, owner 12 Dec: "team talk is too strong").
 *  With squad strength counting more the best talk against the worst was
 *  worth 9.7 points a match (decisionprobe), more than any tactic or
 *  selection call. Cap and slopes are scaled by 0.8 together (12% to 9.6%,
 *  0.2 and 0.15 to 0.16 and 0.12): the room is read exactly as before, and a
 *  well-judged talk is worth about 5 to 6 points. */
export const TALK_CAP = TALK_SCALE * 0.096
/** reaction -> multiplier slope: a reaction of +1 is worth +TALK_K_UP, one
 *  of -1 costs TALK_K_DOWN. The engine gives back less for a lift than it
 *  takes for a slump (measured, scripts/teamtalkprobe.ts), so the upside is
 *  set a little steeper to keep a well-judged talk worth having. */
const TALK_K_UP = TALK_SCALE * 0.16
const TALK_K_DOWN = TALK_SCALE * 0.12
/** extra stake per unit of underdog (exp -1 is a heavy underdog).
 *
 *  THE DOWNSIDE 0.75 TO TALK_UNDERDOG_DOWN_K (13 Dec, approved by the owner at
 *  07:14, "Yes to all five"). The owner's 1.9.2 rule is that a bad talk
 *  against a good side heavily impacts the team, and underdogs have more
 *  riding on the dressing room. With the edge's power at 2.8 a side already
 *  likely to lose has less win rate left to lose, so at 0.75 a wrong talk
 *  cost an underdog 6.5pp of wins against an even side's 13.1pp
 *  (teamtalkprobe). The stake is raised until it costs the underdog at least
 *  what it costs an even side, and the stakes bound (TALK_CAP_MAX) widens
 *  with it. The upside is unchanged. */
/** 2.0 (release2 talkReact): the 2.0 match spreads results less on the same
 *  edge, and the underdog's wrong talk fell back under the even side's
 *  (10.6pp against 11.8pp, teamtalkprobe, 18 Dec), so its stake goes up again
 *  to keep the owner's rule */
const TALK_UNDERDOG_DOWN_2 = 3.6
const underdogDown = (): number => (R2.talkReact ? TALK_UNDERDOG_DOWN_2 : TALK_UNDERDOG_DOWN_K)
const TALK_UNDERDOG_UP = 0.4
/** The largest multiplier swing any talk can reach, either way (the bigger
 *  of the two stakes, so the bound holds with the switch either way). */
export const TALK_CAP_MAX = TALK_CAP * (1 + Math.max(TALK_UNDERDOG_DOWN_K, TALK_UNDERDOG_DOWN_2))
/** how much of the pre-match reaction is still in the legs after the break */
export const PRE_CARRY = 0.5
/** where an unspoken-to room sits, below settled, before kick-off and at the break */
const PRE_FLAT = 0.3
const HT_FLAT = 0.15

/**
 * ---- SAYING NOTHING (owner, round 6) ----
 *
 * Once is nothing: a manager who leaves the room to itself before one game is
 * trusting it, and the match is exactly the match it was. Make it a habit and
 * the room notices. Over the last SILENCE_WINDOW matches the first two
 * silences are forgiven; every one past that is a step of neglect (at most
 * three). Each step:
 *
 *   - sits the room a little lower before anybody speaks (SILENCE_BELIEF on
 *     baseState), so the moods the manager reads are flatter and the next
 *     talk has more to do - "losing faith and belief", shown as moods
 *   - and when he says nothing AGAIN on top of it, every man takes the
 *     silence as a small negative reaction (SILENCE_R): a little off his game
 *     through the same capped per-man multiplier as any talk, and a little
 *     morale home with him (talkMorale)
 *
 * Bounded by construction: three steps at most, the per-man cap still holds,
 * and it recovers as talks resume because the window slides. Only the
 * manager's room: no AI club has a log, so the world's matches never move.
 * No draws, no numbers on screen, no trait names.
 */
const SILENCE_WINDOW = 5
const SILENCE_FORGIVEN = 2
const SILENCE_BELIEF = 0.08
// 0.03 from 0.035 (12 Dec 2026, owner): with the edge's power at 2.8 a habit
// of silence cost an even side 8.6pp of wins, more than the probe's 8 for "a
// slow leak, not a cliff" (teamtalkprobe)
const SILENCE_R = 0.03

/** Silences among the last SILENCE_WINDOW rooms in a log. */
function silenceCount(log: string | undefined): number {
  return [...(log ?? '').slice(-SILENCE_WINDOW)].filter(c => c === 'N').length
}
/** Steps of neglect a log adds up to, 0..3. */
export function silenceWeight(log: string | undefined): number {
  return Math.max(0, silenceCount(log) - SILENCE_FORGIVEN)
}
/** The log with one more room on the end, kept to the window. */
export function logPreTalk(log: string | undefined, spoke: boolean): string {
  return ((log ?? '') + (spoke ? 'T' : 'N')).slice(-SILENCE_WINDOW)
}

export function talkSetting(myOverall: number, oppOverall: number, home: boolean, big: boolean, margin?: number, friendly?: boolean): TalkSetting {
  const ratio = oppOverall > 0 ? myOverall / oppOverall : 1
  const exp = Math.max(-1, Math.min(1, (ratio - 1) * 7 + (home ? 0.12 : -0.12)))
  // only with the switch on, so a setting off reads exactly as 1.9.22's
  return friendly && R2.talkReact ? { exp, home, big, margin, friendly: true } : { exp, home, big, margin }
}

/** A FRIENDLY (Craig, 17 Dec: "They probably shouldn't be nervous for a
 *  friendly"). Nothing rides on it, so the room sits half as far from settled
 *  as it would for a league game and never below the edge of nervous; a side
 *  can still be a little too relaxed against weak opposition. */
const FRIENDLY_DAMP = 0.5
const FRIENDLY_FLOOR = -0.25
/** CALM THAT CALMS (Craig, 17 Dec: "i hit calm the nerves and nothing
 *  changes"). Calm drew a man 42% of the way back to settled before his
 *  character and the room's trust, which left about half the nervous men
 *  in a league room reading Unmoved and the room's verdict "mixed" two
 *  times in three. Below settled it now draws him 65% of the way; above
 *  settled (a complacent man) it is as before. It still cannot push a man
 *  past settled far enough to hurt. */
const CALM_BELOW = 0.65

const clampN = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
/** -1..1, fixed for this man and this fixture */
const wobble = (seed: number, fxId: number, pid: number, salt: number) =>
  mulberry32((seed ^ Math.imul(fxId + salt, 0x85EBCA6B) ^ Math.imul(pid, 0x27D4EB2F)) >>> 0)() * 2 - 1

/** How far a man's state amplifies away from settled, by character. */
const VOLATILITY: Record<Personality, number> = {
  Temperamental: 1.3, Ambitious: 1.05, Loyal: 1, Mercenary: 0.95, Leader: 0.8, Professional: 0.7,
}
/** How far a talk moves him, by character. */
const SENS: Record<Personality, number> = {
  Temperamental: 1.35, Ambitious: 1.05, Loyal: 1, Mercenary: 0.75, Leader: 0.85, Professional: 0.7,
}

/** Where a man sits before anyone speaks: -1 frozen .. 0 settled .. +1 too comfortable. */
export function baseState(state: GameState, p: Player, s: TalkSetting, fxId: number): number {
  const moraleT = clampN((p.morale - 6.5) / 2.5, -1.4, 1.2)
  const formT = clampN((p.form - 6.5) / 1.5, -1, 1)
  let c: number
  if (s.margin == null) {
    // before anyone speaks a room sits a little flat (PRE_FLAT): an even
    // game is one a talk can lift, favourites drift towards comfortable and
    // underdogs towards frozen
    c = 0.7 * s.exp + 0.28 * moraleT + 0.1 * formT - PRE_FLAT
  } else {
    // at the break the scoreline has the loudest voice: a side twenty up is
    // talking about the bus home, one fifteen down is looking at its boots
    const m = clampN(s.margin / 12, -1.3, 1.3)
    c = 0.3 * s.exp + 0.5 * m + 0.2 * moraleT - HT_FLAT
  }
  // the big day: the hidden nerve decides who freezes and who grows
  if (s.big) c += 0.22 * Math.min(0, bigMatchTemper(state.seed, p.id)) - 0.05
  // a room left to itself too often has less belief in it (SILENCE_BELIEF)
  c -= SILENCE_BELIEF * silenceWeight(state.preTalkLog)
  // the young feel it; the old hands have seen it all
  if (p.age <= 21) c -= 0.08
  c *= VOLATILITY[p.pers] ?? 1
  if (p.age >= 31) c *= 0.85
  c += 0.24 * wobble(state.seed, fxId, p.id, s.margin == null ? 0 : 7)
  if (s.friendly) return clampN(c * FRIENDLY_DAMP, FRIENDLY_FLOOR, 1.4)
  return clampN(c, -1.4, 1.4)
}

/** A stakes-raising tone's push: proportional pull back from comfortable,
 *  a fixed weight added below settled, heavier the lower he already is. */
const stakes = (c: number, pull: number, floor: number, weight: number) =>
  c > 0 ? -pull * c - floor : -weight + 0.4 * c

/** The raw push a tone gives a man at state c, before his character and the room's trust. */
function push(tone: Tone, c: number, s: TalkSetting, p: Player): { d: number; credibility: number } {
  const winning = (s.margin ?? 0) > 0
  switch (tone) {
    // settles everybody a little, both ways, and can never push past settled
    case 'calm': return { d: (c < 0 && R2.talkReact ? -CALM_BELOW : -0.42) * c, credibility: 0 }
    case 'faith': return { d: 0.36 * (p.pers === 'Loyal' ? 1.25 : p.pers === 'Mercenary' ? 0.6 : 1), credibility: 0 }
    case 'praise': return { d: winning ? 0.42 : 0.2, credibility: winning ? 0 : -0.18 }
    // raising the stakes: the cure for complacency, poison for nerves. The
    // further above settled a man sits the harder it pulls him back; below
    // settled it only adds weight (a driven man takes a demand better)
    case 'expect': return { d: stakes(c, 0.6, 0.1, 0.32) * (p.pers === 'Ambitious' || p.pers === 'Leader' ? 0.8 : 1), credibility: 0 }
    case 'demand': return { d: stakes(c, 0.55, 0.08, 0.26) * (p.pers === 'Ambitious' || p.pers === 'Leader' ? 0.8 : 1), credibility: 0 }
    case 'criticise': return { d: stakes(c, 0.85, 0.15, 0.6), credibility: 0 }
    // the biggest lift and the riskiest: it wakes a flat man, tips a
    // comfortable one over, and is too much for a frightened one
    case 'fire': {
      const d = 0.62 * (p.pers === 'Temperamental' ? 1.25 : 1)
      return c < -0.45 ? { d: d * 0.5, credibility: -0.12 } : { d, credibility: 0 }
    }
  }
}

export interface TalkRead {
  pid: number
  /** his state before the talk and after it */
  before: number
  after: number
  /** how much closer to settled it left him: + helped, - hurt */
  r: number
  /** what the manager sees: a plain-words reaction and which way it went */
  k: string
  tone: 'good' | 'ok' | 'low'
  dir: 1 | 0 | -1
  /** pushed over the edge: gives away penalties and cards */
  hot: boolean
}

/** A man's reaction in plain words. Never a number, never a trait name. */
function reactionKey(p: Player, before: number, after: number, r: number, tone: Tone): { k: string; tone: TalkRead['tone']; dir: TalkRead['dir'] } {
  if (r >= 0.12) {
    if (after > 0.3) return { k: 'tt.rMotivated', tone: 'good', dir: 1 }
    if (after < -0.3) return { k: 'tt.rSteadier', tone: 'ok', dir: 1 }
    if (r >= 0.3) return { k: 'tt.rDetermined', tone: 'good', dir: 1 }
    return { k: before < -0.25 ? 'tt.rBelieves' : 'tt.rFocused', tone: 'good', dir: 1 }
  }
  if (r > -0.12) {
    if (after > 0.65) return { k: 'tt.rComplacent', tone: 'low', dir: 0 }
    if (after < -0.65) return { k: p.morale < 5 ? 'tt.rNoBelief' : 'tt.rNervous', tone: 'low', dir: 0 }
    // a man already settled has nothing to be moved towards
    if (Math.abs(after) < 0.2) return { k: 'tt.rReady', tone: 'good', dir: 0 }
    return { k: 'tt.rUnmoved', tone: 'ok', dir: 0 }
  }
  if (after > 0.55) {
    return { k: tone === 'fire' || (p.pers === 'Temperamental' && after > before) ? 'tt.rWoundUp' : 'tt.rComplacent', tone: 'low', dir: -1 }
  }
  if (after < -0.55) return { k: p.morale < 5 || after < -1 ? 'tt.rNoBelief' : 'tt.rNervous', tone: 'low', dir: -1 }
  return { k: 'tt.rUnconvinced', tone: 'low', dir: -1 }
}

/**
 * Every man's reaction to one tone. `listen` is how much of the room hears
 * the manager (0..1, trust times standing); a rookie still moves them, just
 * less, which is why it is folded in as half fixed and half earned.
 */
export function talkReads(
  state: GameState, ids: (number | null)[], s: TalkSetting, tone: Tone, fxId: number, listen: number,
  carry?: Map<number, number>,
): TalkRead[] {
  const heard = 0.5 + 0.5 * clampN(listen, 0, 1)
  const out: TalkRead[] = []
  for (const id of ids) {
    if (id == null) continue
    const p = state.players[id]
    if (!p) continue
    // at the break, what the pre-match talk left in him is still there
    const before = clampN(baseState(state, p, s, fxId) + PRE_CARRY * (carry?.get(id) ?? 0), -1.5, 1.5)
    const { d, credibility } = push(tone, before, s, p)
    // and how much any manager's words get through to him at all: hidden,
    // fixed for the man, the thing a manager learns by watching him react
    let sens = (SENS[p.pers] ?? 1) * heard * (0.7 + 0.6 * (wobble(state.seed, 0, p.id, 0x3C6E) + 1) / 2)
    if (p.age <= 21) sens *= 1.15
    else if (p.age >= 31) sens *= 0.85
    const after = before + d * sens
    const r = clampN(Math.abs(before) - Math.abs(after) + credibility * heard, -1, 1)
    const hot = after > 0.75
    const rk = reactionKey(p, before, after, r, tone)
    out.push({ pid: id, before, after, r, hot, ...rk })
  }
  return out
}

/**
 * The room's reaction to saying nothing again, `k` steps into the habit
 * (silenceWeight with this silence counted). Every man hears the silence his
 * own way, as he would a talk: the ones who listen to the manager miss him
 * most. Same shape as talkReads, so the engine lands it the same way.
 */
export function silenceReads(
  state: GameState, ids: (number | null)[], s: TalkSetting, fxId: number, listen: number, k: number,
): TalkRead[] {
  const heard = 0.5 + 0.5 * clampN(listen, 0, 1)
  const out: TalkRead[] = []
  if (k <= 0) return out
  for (const id of ids) {
    if (id == null) continue
    const p = state.players[id]
    if (!p) continue
    const before = baseState(state, p, s, fxId)
    let sens = (SENS[p.pers] ?? 1) * heard * (0.7 + 0.6 * (wobble(state.seed, 0, p.id, 0x3C6E) + 1) / 2)
    if (p.age <= 21) sens *= 1.15
    else if (p.age >= 31) sens *= 0.85
    const r = clampN(-SILENCE_R * k * sens, -1, 0)
    const after = before - 0.1 * k * sens
    const rk = r <= -0.05
      ? { k: 'tt.rNoWord', tone: 'low' as const, dir: -1 as const }
      : reactionKey(p, before, after, r, 'calm')
    out.push({ pid: id, before, after, r, hot: false, ...rk })
  }
  return out
}

/** The room before anyone speaks, in the same words the reactions use. */
export function roomMood(before: number, p: Player): { k: string; tone: 'good' | 'ok' | 'low' } {
  if (p.cond < 72) return { k: 'mood.leggy', tone: 'low' }
  if (before > 0.65) return { k: 'mood.tooComfortable', tone: 'low' }
  if (before > 0.3) return { k: 'mood.believes', tone: 'good' }
  if (before > -0.3) return { k: p.morale >= 6.8 ? 'mood.eager' : 'mood.balanced', tone: before > -0.1 ? 'good' : 'ok' }
  if (before > -0.65) return { k: 'mood.nervous', tone: 'low' }
  return { k: 'mood.lowConfidence', tone: 'low' }
}

/** A reaction as a match-day multiplier on the man, capped. `exp` is the
 *  game in front of him (TalkSetting.exp): the further the underdog, the more
 *  a talk is worth either way, the downside most. */
export function talkFactor(r: number, exp = 0): number {
  const dog = clampN(-exp, 0, 1)
  if (r > 0) {
    const k = 1 + TALK_UNDERDOG_UP * dog
    return 1 + clampN(r * TALK_K_UP * k, 0, TALK_CAP * k)
  }
  const k = 1 + underdogDown() * dog
  return 1 - clampN(-r * TALK_K_DOWN * k, 0, TALK_CAP * k)
}

/** How the room took it, overall: what the summary line says. */
export function roomVerdict(reads: TalkRead[]): 'good' | 'mixed' | 'bad' | 'settled' {
  if (!reads.length) return 'mixed'
  const m = reads.reduce((a, x) => a + x.r, 0) / reads.length
  if (!R2.talkReact) return m >= 0.12 ? 'good' : m <= -0.08 ? 'bad' : 'mixed'
  // A REACTION YOU CAN READ (talkReact, Craig 17 Dec: "Positive and
  // negative"). The room is judged by who moved, not only the average: a talk
  // that lifted a third of the room and rattled almost nobody landed, even if
  // the settled men had nothing to be moved towards; one that rattled close to
  // half of them missed
  const up = reads.filter(x => x.dir > 0).length / reads.length
  const down = reads.filter(x => x.dir < 0).length / reads.length
  if (m <= -0.08 || down >= 0.45) return 'bad'
  if (m >= 0.12 || (up >= 0.35 && down <= 0.1)) return 'good'
  // nobody moved either way because nobody needed moving (a settled room, a
  // friendly): say so, rather than "it lands with some and not with others"
  if (up <= 0.1 && down <= 0.1 && reads.filter(x => x.k === 'tt.rReady').length / reads.length >= 0.6) return 'settled'
  return 'mixed'
}

/** The share of the room tipped over the edge. */
export function hotShare(reads: TalkRead[]): number {
  return reads.length ? reads.filter(x => x.hot).length / reads.length : 0
}

/** The tone a sensible manager picks for this room: the one that leaves the
 *  most men closest to settled. The probe's "best", the AI's choice. */
export function bestTone<T extends Tone>(tones: readonly T[], state: GameState, ids: (number | null)[], s: TalkSetting, fxId: number, listen: number, carry?: Map<number, number>): T {
  let best = tones[0], bv = -Infinity
  for (const tn of tones) {
    const v = talkReads(state, ids, s, tn, fxId, listen, carry).reduce((a, x) => a + x.r, 0)
    if (v > bv) { bv = v; best = tn }
  }
  return best
}

/** Morale a man takes home from how the talk landed (and how the day went). */
export function talkMorale(r: number, won: boolean): number {
  // A HARSH WORD IS REMEMBERED (1.9.21, owner 1 Dec: unhappy players bite
  // harder). A talk that landed well still lifts a man by at most 0.4, a
  // win more than a defeat; one that went down badly now costs up to 0.8,
  // and a defeat on top of it makes it worse, not better
  if (r < 0 && moodSwitch.on) return clampN(r * (won ? 0.7 : 0.9), -0.8, 0)
  return clampN(r * (won ? 0.7 : 0.45), -0.4, 0.4)
}
