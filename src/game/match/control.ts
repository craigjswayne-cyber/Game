// Live control: the whistles, the manager's talks, substitutions, shirts and
// tactics changes mid-match. Split out of matchEngine.ts, which re-exports the
// public parts.
import type { GameState, MatchEvent, Player } from '../model'
import { trustFactor } from '../model'
import { standing } from '../authority'
import { R2 } from '../release2'
import { HT_TONES, PRE_CARRY, PRE_TONES, hotShare, logPreTalk, roomVerdict, silenceReads, silenceWeight, talkFactor, talkReads, talkSetting, type HtTone, type PreTone, type TalkRead, type TalkSetting } from '../teamtalk'
import { t, tIn } from '../i18n'
import { hashString } from '../rng'
import { briefForSeat } from '../bench'
import { MAX_SUBS, paperOverall, teamShort } from './selection'
import { resolveDecision } from './scoring'
import { COVER_ATT, COVER_DEF, applyBrief, briefSaid, benchTank, forcedSwitchCost, frontRowGap, isFrontRower, needsFrontRower, pickBenchSub, sendOnForInjury } from './subs'
import { simTick } from './tick'
import { blowFullTime, blowHalfTime } from './finalize'
import { cameOn, fieldChanged, recomputeSideUnits } from './field'
import { type SideCtx, layer, usedUp } from './side'
import { type LiveCtx, pushLine, userDials } from './live'
import { rotateLine } from './commentary'
import { PEN_ASK } from './lines'
import { snapStats } from './compstats'
import { stirDice } from './day'
import { AI_ADAPT, aiAdapt, legacyShift } from './aiadapt'

/**
 * Send on the manager's choice for one of his injured men (1.9.1, injWait).
 * `inId` null is "let the assistant pick". Free, like any injury replacement.
 * Returns '' when it is done, or why that man cannot go on.
 */
export function coverInjury(state: GameState, ctx: LiveCtx, hurtId: number, inId: number | null): string {
  const w = ctx.injWait?.find(x => x.hurtId === hurtId)
  const p = state.players[hurtId]
  if (!w || !p) return t('touch.notAvailable')
  const side = w.home ? ctx.home : ctx.away
  let chosen: Player | null = null
  if (inId != null) {
    const c = state.players[inId]
    const slot = side.lineup.indexOf(inId)
    if (!c || c.injury || c.bans > 0 || slot < 15 || side.onPitch.has(inId) || side.binned.has(inId) || side.sentOff?.has(inId)) return t('touch.notAvailable')
    // a man already replaced may only come back as a front-rower for a
    // front-rower, and only when the bench has nobody else (Law 3.35)
    if (usedUp(side, inId) && !(isFrontRower(c) && isFrontRower(p) && !pickBenchSub(state, side, hurtId))) return t('touch.notAvailable')
    if (!isFrontRower(c) && needsFrontRower(state, side, hurtId)) return t('touch.frontRowOnly')
    chosen = c
  }
  ctx.injWait = ctx.injWait!.filter(x => x !== w)
  side.short -= 1
  sendOnForInjury(state, ctx, side, p, w.min, chosen)
  stirDice(ctx, `inj|${hurtId}|${chosen?.id ?? ''}`)
  return ''
}

/** The held "captain looks to the touchline" line, written after the rest of
 *  the tick so it is the last line before the call (1.9.13). Words only: it
 *  draws nothing, and its minute is already on the clock from the tick. The
 *  ground is where the penalty was given, as the call itself reads it. */
function flushAsk(state: GameState, ctx: LiveCtx): void {
  const a = ctx.askLine
  if (!a) return
  ctx.askLine = null
  const side = a.home ? ctx.home : ctx.away
  pushLine(state, ctx, a.min, 'SUB', side, 'comm.penKickableAsk', { team: teamShort(state, side.teamId), ...(ctx.detail ? { ask_k: rotateLine(ctx, PEN_ASK, 'ask_k') } : {}) })
  const e = ctx.detail ? ctx.events[ctx.events.length - 1] : undefined
  if (e && e.k === 'comm.penKickableAsk' && ctx.decision?.fld != null) e.fld = Math.round(ctx.decision.fld)
}

export function stepTick(state: GameState, ctx: LiveCtx): 'play' | 'HT' | 'BRK' | 'FT' {
  if (ctx.tick >= 20) { ctx.subQueue = []; return 'FT' }
  // nobody may play on while a man is down and unanswered: a caller that
  // steps on anyway (skip to the break, a harness) gets the assistant's pick
  for (const w of [...(ctx.injWait ?? [])]) coverInjury(state, ctx, w.hurtId, null)
  // the changes he has waiting go in now, ahead of the block of play they
  // join; their lines are told at its first scrum, penalty or lineout
  const n0 = ctx.events.length
  const waiting = flushSubQueue(state, ctx)
  const r = playTick(state, ctx)
  for (const w of waiting) tellAtSetPiece(ctx, n0, w)
  if (ctx.tick >= 20) ctx.subQueue = []
  return r
}

function playTick(state: GameState, ctx: LiveCtx): 'play' | 'HT' | 'BRK' | 'FT' {
  // play has resumed: the last substitution has now been played and cannot be
  // taken back (16B), and no whistle is waiting on anything
  ctx.lastSub = null
  ctx.subStack = []
  ctx.whistleAt = null
  // the dials the second half kicks off with, against the half-time read
  if (ctx.tick === 10 && ctx.htEv && !ctx.shDials) ctx.shDials = userDials(state, ctx)
  // every man's figures as the ball is first kicked, for the competition's
  // share of them at full time (1.9.21, compstats.ts). No draw.
  if (ctx.tick === 0) snapStats(state, ctx)
  // the AI coaches look at the game before the tick is played (aiadapt.ts):
  // a change made at the stoppage just gone is in front of them, and the
  // line saying what they change is the first of the minutes it changes
  if (AI_ADAPT.mode === 'new') aiAdapt(state, ctx)
  simTick(state, ctx, ctx.tick)
  ctx.tick += 1
  if (AI_ADAPT.mode === 'old') legacyShift(state, ctx)
  // THE ASK IS THE LAST LINE OF THE TICK (1.9.15). It was written before the
  // other dugout's late change and the hour mark, so a call asked around the
  // hour had "the coach shuts up shop" or the 60' line after it, and the
  // ticker played on while the manager was still deciding. Words only: no
  // dice are drawn here, and the order of the lines is all that moves.
  if (ctx.tick !== 15) flushAsk(state, ctx)
  if (ctx.tick === 10) {
    ctx.seg = 1
    // THE WHISTLE WAITS FOR THE KICK. A penalty awarded in the closing minutes
    // is still to be taken, so the half has not ended: nothing is narrated and
    // the interval does not open until resolveDecision blows it. seg moves to
    // 1 either way - that only means "second half next", and it is what keeps
    // the decision panel on screen instead of the interval.
    if (ctx.decision) ctx.heldWhistle = 'HT'
    else blowHalfTime(state, ctx)
    return 'HT'
  }
  if (ctx.tick === 15) {
    ctx.seg = 2
    ctx.awaiting = 'BRK'
    pushLine(state, ctx, 60, 'BRK', null, 'comm.hourMark')
    flushAsk(state, ctx)
    return 'BRK'
  }
  if (ctx.tick === 20) {
    // Same at the end. seg stays at 2 while a call is outstanding, because
    // every caller reads seg === 3 as "finished" - the store settles knockout
    // ties on it, the screen shows the full-time panel on it - and the match
    // is not finished while a kick that can change the result is unanswered.
    if (ctx.decision) ctx.heldWhistle = 'FT'
    else blowFullTime(state, ctx)
    return 'FT'
  }
  return 'play'
}

/** Play through to the next natural stop (HT, 60' or FT).
 *  Any pending touchline decision is auto-resolved (take the points). */
export function playSegment(state: GameState, ctx: LiveCtx) {
  ctx.awaiting = null
  for (;;) {
    if (ctx.decision) resolveDecision(state, ctx, 'posts')
    const r = stepTick(state, ctx)
    if (ctx.decision) resolveDecision(state, ctx, 'posts')
    if (r !== 'play') { ctx.awaiting = null; break }
  }
}

/** Back-compat helper: plays to the next natural stop (used by full sims). */
export function playHalf(state: GameState, ctx: LiveCtx) {
  playSegment(state, ctx)
  if (ctx.seg === 2) playSegment(state, ctx) // second "half" = segments 2+3
}

/** The setting a talk is read against: how the two XVs compare on paper (the
 *  preview's numbers, no match-day fog), where, how big, and at the break the
 *  scoreline. The MatchDay preview builds the same thing from the same calls,
 *  so the room the manager reads is the room the engine hears. */
function talkSettingFor(state: GameState, ctx: LiveCtx, mine: SideCtx, opp: SideCtx, margin?: number): TalkSetting {
  return talkSetting(paperOverall(state, mine.teamId, mine.lineup), paperOverall(state, opp.teamId, opp.lineup),
    mine === ctx.home, !!ctx.fx.stage || ctx.derby, margin, ctx.fx.compId === 'fr')
}

/** How much of the room is listening, 0..1: trust earned here times the
 *  standing a name brings (authority.ts). */
export function talkListen(state: GameState): number {
  return Math.max(0, Math.min(1, (trustFactor(state) - 0.45) / 0.55 * standing(state).talk))
}

/** Every line a tone can open with, chosen by a hash (never the match rng). */
const TALK_LINES = 2
function talkLine(state: GameState, ctx: LiveCtx, tone: string, half: 'pre' | 'ht', verdict: string): string {
  const n = (hashString(`${state.seed}:${ctx.fx.id}:${half}:${tone}`) % TALK_LINES) + 1
  return `${t(`tt.${half}_${tone}${n}`)} ${t(`tt.verdict_${verdict}`)}`
}

/** Fold a talk into the side: per-man multipliers, the cards a room pushed
 *  over the edge gives away, and the reaction kept for full time. `prior`
 *  is how much of an earlier talk's reaction is still in each man. */
function landTalk(state: GameState, ctx: LiveCtx, side: SideCtx, reads: TalkRead[], prior: number, fire: boolean, exp: number) {
  const f = new Map<number, number>()
  const rr = new Map<number, number>()
  for (const x of reads) {
    const r = (side.talkR?.get(x.pid) ?? 0) * prior + x.r
    rr.set(x.pid, r)
    f.set(x.pid, talkFactor(r, exp))
  }
  side.talkF = f
  side.talkR = rr
  // over the edge: complacent men and wound-up men give away cards
  const hot = hotShare(reads)
  layer(side, 'card', (fire ? 1.1 : 1) * (1 + hot * 1.1))
  recomputeSideUnits(state, ctx, side)
}

/** Pre-match dressing-room speech. One per match, chosen before kick-off.
 *  Every man in the 23 hears it and takes it his own way (teamtalk.ts). */
export function applyPreTalk(state: GameState, ctx: LiveCtx, kind: PreTone): string {
  if (ctx.preTalk) return t('touch.speechMade')
  ctx.preTalk = kind
  stirPreMatch(state, ctx, kind)
  // an id from a build that offered a tone this one does not: heard as
  // nothing, which is what the old switch did with it
  if (!PRE_TONES.includes(kind)) return ''
  const mine = ctx.home.teamId === ctx.userSideId ? ctx.home : ctx.away
  const opp = mine === ctx.home ? ctx.away : ctx.home
  const s = talkSettingFor(state, ctx, mine, opp)
  const reads = talkReads(state, mine.lineup.slice(0, 23), s, kind, ctx.fx.id, talkListen(state))
  ctx.preReads = reads
  mine.talkShift = new Map(reads.map(x => [x.pid, x.after - x.before]))
  landTalk(state, ctx, mine, reads, 0, kind === 'fire', s.exp)
  return talkLine(state, ctx, kind, 'pre', roomVerdict(reads))
}

/**
 * THE DRESSING ROOM, SPOKEN IN OR NOT (owner, round 6). Every way the manager
 * takes the field (kick-off, Instant Result, a resumed match) comes through
 * here, so the habit is counted once per match whichever door he used: a tone
 * is the talk above, and nothing is nothing - unless it has become a habit,
 * when the room takes the silence as a small knock of its own (teamtalk.ts,
 * SAYING NOTHING). The log is written after the room is read, so the moods the
 * preview showed are the moods the engine heard. No draws.
 */
export function openDressingRoom(state: GameState, ctx: LiveCtx, kind: PreTone | null | undefined): string | null {
  if (ctx.preTalk) return null
  if (kind) {
    const msg = applyPreTalk(state, ctx, kind)
    state.preTalkLog = logPreTalk(state.preTalkLog, true)
    return msg
  }
  // A FRIENDLY (release2 talkReact): leaving the room to itself before a
  // pre-season run-out is no neglect, so it is not counted with the others
  if (R2.talkReact && ctx.fx.compId === 'fr') {
    stirPreMatch(state, ctx, null)
    return null
  }
  // nothing said: the side and the plan still stir the dice (a talk does it
  // in applyPreTalk, which every door to a match with words passes through)
  stirPreMatch(state, ctx, null)
  // this silence counted with the ones before it, past the two a room forgives
  const k = silenceWeight(logPreTalk(state.preTalkLog, false))
  let msg: string | null = null
  if (k > 0) {
    const mine = ctx.home.teamId === ctx.userSideId ? ctx.home : ctx.away
    const opp = mine === ctx.home ? ctx.away : ctx.home
    const s = talkSettingFor(state, ctx, mine, opp)
    const reads = silenceReads(state, mine.lineup.slice(0, 23), s, ctx.fx.id, talkListen(state), k)
    ctx.preReads = reads
    mine.talkShift = new Map(reads.map(x => [x.pid, x.after - x.before]))
    landTalk(state, ctx, mine, reads, 0, false, s.exp)
    // the assistant says it once, plainly; the reactions say the rest
    const n = (hashString(`${state.seed}:${ctx.fx.id}:pre:silent`) % TALK_LINES) + 1
    msg = t(`tt.pre_silent${n}`)
  }
  state.preTalkLog = logPreTalk(state.preTalkLog, false)
  return msg
}

/**
 * THE DICE ARE THROWN AFTER THE TEAM IS PICKED (1.9.21, feedback of 8 Dec
 * 2026: "if you make a change before, you already know who gets the
 * yellow"). The manager's match was played on dice fixed by the career and
 * the week (matchRng) and by the tick (incRng), whatever he did: a different
 * XV, a different plan or a different talk met the same rolls, so the same
 * man walked for the same card in the same minute. The side he sends out,
 * the four dials and the words he says now stir the dice before the first
 * one is thrown. A resumed match replays the same, because the pre-match
 * save holds the same sheet and dials and the record holds the talk.
 */
function stirPreMatch(state: GameState, ctx: LiveCtx, kind: PreTone | null | undefined) {
  const mine = ctx.home.teamId === ctx.userSideId ? ctx.home : ctx.userSideId === ctx.away.teamId ? ctx.away : null
  if (!mine) return
  const tac = state.clubs[mine.teamId]?.tactic
  const dials = tac ? `${tac.style}|${tac.tempo}|${tac.kicking}|${tac.aggression}|${tac.defLine ?? ''}|${tac.defWidth ?? ''}|${tac.kickStyle ?? ''}|${tac.ruckContest ?? ''}` : ''
  stirDice(ctx, `pre|${kind ?? ''}|${mine.lineup.slice(0, 23).join(',')}|${dials}`)
}

/** Half-time team talk for the user's side. One per match. Read against the
 *  scoreline, and against whatever the pre-match talk left in each man; part
 *  of the pre-match reaction is still in the legs (PRE_CARRY). */
export function applyTeamTalk(state: GameState, ctx: LiveCtx, kind: HtTone): string {
  if (ctx.talkUsed) return t('touch.talkGiven')
  ctx.talkUsed = true
  if (!HT_TONES.includes(kind)) return ''
  ctx.htTone = kind
  const mine = ctx.home.teamId === ctx.userSideId ? ctx.home : ctx.away
  const opp = mine === ctx.home ? ctx.away : ctx.home
  const s = talkSettingFor(state, ctx, mine, opp, mine.score - opp.score)
  // the men still in it: anyone already replaced has nothing left to give
  const ids = mine.lineup.slice(0, 23).filter((id): id is number => id != null && (mine.onPitch.has(id) || !usedUp(mine, id)))
  const reads = talkReads(state, ids, s, kind, ctx.fx.id, talkListen(state), mine.talkShift)
  ctx.htReads = reads
  landTalk(state, ctx, mine, reads, PRE_CARRY, kind === 'fire', s.exp)
  stirDice(ctx, `ht|${kind}`)
  return talkLine(state, ctx, kind, 'ht', roomVerdict(reads))
}

/**
 * ---- A CHANGE CALLED FROM THE TOUCHLINE (2.0.3, release2 subsQueued) ----
 *
 * Owner: the bench opens as soon as it is asked for, but the change only
 * happens at the next scrum, penalty or lineout. The pick waits on
 * ctx.subQueue. If the ball is dead at one of those already (or at an
 * interval, a kick at goal or a man down) it is made at once. Otherwise it
 * goes in at the next step of the engine, the same moment a change made at a
 * stoppage has always taken effect, and its line is told at that block's
 * first set piece. A side whose manager queues nothing plays exactly as before.
 */
const SET_PIECE = /^comm\.(pen|off_|scrum|lineout|kickTouch)/
export function isSetPiece(e: MatchEvent | undefined): boolean {
  return !!e && (e.type === 'PEN' || e.fx === 'SCRUM' || e.fx === 'LINEOUT' || SET_PIECE.test(e.k ?? ''))
}

export const subsGoNow = (ctx: LiveCtx): boolean => {
  const last = ctx.events[ctx.events.length - 1]
  return ctx.tick === 0 || !!ctx.awaiting || !!ctx.decision || !!ctx.injWait?.length || last?.type === 'HT' || last?.type === 'BRK' || isSetPiece(last)
}

/** Make the change now if the ball is dead, or hold it for the next set piece.
 *  Returns the words for the manager; a refused change queues nothing. */
export function requestSubstitution(state: GameState, ctx: LiveCtx, outId: number, inId: number): string {
  return subsGoNow(ctx) ? makeSubstitution(state, ctx, outId, inId) : queueSubstitution(state, ctx, outId, inId)
}

/** Hold the change for the next step. A replayed record calls this one, so a
 *  change that waited when he made it waits again. */
export function queueSubstitution(state: GameState, ctx: LiveCtx, outId: number, inId: number): string {
  const no = subRefusal(state, ctx, outId, inId)
  if (no) return no
  const q = ctx.subQueue ?? []
  if (q.some(x => x.outId === outId || x.inId === inId)) return t('touch.notAvailable')
  if (ctx.subsUsed + q.length >= MAX_SUBS) return t('touch.allSubsUsed', { n: MAX_SUBS })
  ctx.subQueue = [...q, { outId, inId }]
  return t('touch.subQueued', { on: state.players[inId].name, off: state.players[outId].name })
}

/** Take a waiting change back, named by the man who was to come on. */
export function cancelQueuedSub(ctx: LiveCtx, inId: number): void {
  ctx.subQueue = (ctx.subQueue ?? []).filter(x => x.inId !== inId)
}

/** Every waiting change, made or dropped; the lines each one wrote. */
function flushSubQueue(state: GameState, ctx: LiveCtx): { inId: number; lines: MatchEvent[] }[] {
  const q = ctx.subQueue ?? []
  ctx.subQueue = []
  const mine = ctx.home.teamId === ctx.userSideId ? ctx.home : ctx.away
  return q.map(({ outId, inId }) => {
    const n = ctx.events.length
    // injured, binned, sent off or already replaced since he was picked
    if (subRefusal(state, ctx, outId, inId)) {
      pushLine(state, ctx, Math.min(79, Math.max(1, ctx.lastMin)), 'SUB', mine, 'comm.subCalledOff',
        { on: state.players[inId]?.name ?? '', off: state.players[outId]?.name ?? '' })
    } else makeSubstitution(state, ctx, outId, inId)
    return { inId, lines: ctx.events.slice(n) }
  })
}

/** Move a queued change's lines from the head of the new block to just after
 *  its first scrum, penalty or lineout (never after the new man is first
 *  named, or after the whistle). Words and their order only. */
function tellAtSetPiece(ctx: LiveCtx, n0: number, w: { inId: number; lines: MatchEvent[] }): void {
  const evs = ctx.events
  const len = w.lines.length
  const from = len ? evs.indexOf(w.lines[0]) : -1
  if (from < 0) return
  let to = from + len
  for (; to < evs.length; to++) {
    const e = evs[to]
    if (e.playerId === w.inId || e.type === 'HT' || e.type === 'BRK' || e.type === 'FT') break
    if (to >= n0 && isSetPiece(e)) { to++; break }
  }
  if (to === from + len) return
  const moved = evs.splice(from, len)
  to -= len
  const before = evs[to - 1]
  for (const e of moved) {
    if (before) { e.min = Math.max(e.min, before.min); e.homeScore = before.homeScore; e.awayScore = before.awayScore; e.fld = before.fld }
    delete e.mo
    delete e.moSnap
  }
  evs.splice(to, 0, ...moved)
  // the places the engine keeps in the commentary move up with their lines
  const up = (i: number) => i > from && i <= to + len - 1 ? i - len : i
  for (const x of ctx.injWait ?? []) x.at = up(x.at)
  for (const side of [ctx.home, ctx.away]) {
    if (side.lastInj) side.lastInj.upTo = up(side.lastInj.upTo)
    if (side.hia?.upTo != null) side.hia.upTo = up(side.hia.upTo)
  }
  for (const k of ctx.kickLog ?? []) k[0] = up(k[0])
}

/** Why this change cannot be made, or '' when it can. */
function subRefusal(state: GameState, ctx: LiveCtx, outId: number, inId: number): string {
  const mine = ctx.home.teamId === ctx.userSideId ? ctx.home : ctx.away
  if (ctx.seg === 3) return t('touch.matchOver')
  if (ctx.subsUsed >= MAX_SUBS) return t('touch.allSubsUsed', { n: MAX_SUBS })
  const slotOut = mine.lineup.indexOf(outId)
  const slotIn = mine.lineup.indexOf(inId)
  const pin = state.players[inId]
  const pout = state.players[outId]
  if (slotOut < 0 || slotOut > 14 || !pout) return t('touch.notInStartingXV')
  // Law 3: a side may not replace a sin-binned player during his ten minutes
  if (mine.binned.has(outId)) return t('touch.inTheBin')
  // AND A MAN WHO IS NOT OUT THERE CANNOT BE REPLACED AT ALL.
  //
  // A sending-off and a Law 3.20 removal both leave a shirt in the starting XV
  // with nobody wearing it, and every check above passed for that shirt: the
  // number is in the lineup, the man exists, the bench is fit. So taking it off
  // deleted a player who was not on the pitch (a no-op) and added one who now
  // was, and a side that should have finished with fourteen men finished with
  // fifteen - carrying its full strength through the twenty minutes the red
  // card was supposed to cost it.
  //
  // Found by scripts/journeyprobe.ts counting the men on the pitch at full time
  // against the men the card accounted for.
  if (!mine.onPitch.has(outId)) return t('touch.notOnPitch')
  // A MAN WHO HAS BEEN REPLACED DOES NOT COME BACK ON (1.8.1). Anybody with
  // a mark has played; he was only refused here while still on the pitch, so
  // a starter taken off could return as a tactical change with a fresh bench
  // tank. The MatchDay screen never offered him, but the rule belongs in the
  // engine, where every caller meets it. The sin bin and the HIA bring men
  // back through their own paths, not this one.
  if (!pin || pin.injury || usedUp(mine, inId)) return t('touch.notAvailable')
  // only a man on the bench, and only one who is allowed to play (1.6.3: the
  // call accepted any id, so a suspended man or a man not in the 23 could come
  // on if a caller named him, scripts/qa/banned.ts)
  // (a Test side's whole bench is on national duty by definition, so the
  // call-up check only applies when the side being coached is a club)
  if (slotIn < 15 || pin.bans > 0 || (pin.natSquad && !!state.clubs[mine.teamId])) return t('touch.notAvailable')
  // shirts 1 to 3 take a trained front-rower while there is one on the bench
  if (!isFrontRower(pin) && needsFrontRower(state, mine, outId)) return t('touch.frontRowOnly')
  return ''
}

/** Substitution for the user's side (MAX_SUBS tactical subs), any time play is stopped. */
export function makeSubstitution(state: GameState, ctx: LiveCtx, outId: number, inId: number): string {
  const mine = ctx.home.teamId === ctx.userSideId ? ctx.home : ctx.away
  const no = subRefusal(state, ctx, outId, inId)
  if (no) return no
  const slotOut = mine.lineup.indexOf(outId)
  const slotIn = mine.lineup.indexOf(inId)
  const pin = state.players[inId]
  const pout = state.players[outId]
  mine.lineup[slotOut] = inId
  if (slotIn >= 0) mine.lineup[slotIn] = outId
  mine.onPitch.delete(outId)
  mine.onPitch.add(inId)
  // an HIA stand-in coming back keeps the legs he left with (cameOn then
  // takes him off the stood-down list: replaced again, he is done)
  const stood = !!mine.hiaStood?.has(inId)
  cameOn(mine, inId, Math.min(79, Math.max(1, ctx.lastMin)))
  if (!mine.ratings.has(inId)) mine.ratings.set(inId, 6)
  mine.energy.set(inId, stood ? mine.energy.get(inId) ?? benchTank(pin) : benchTank(pin))
  ctx.subsUsed += 1
  fieldChanged(state, ctx, mine, ctx.lastMin)
  const min = Math.min(79, Math.max(1, ctx.lastMin))
  // the brief he was given, and the bill if the shirt does not fit him (F4)
  const briefsBefore = mine.briefsUsed ?? 0
  const coverBefore = !!mine.coverBlown
  const brief = briefSaid(ctx, mine, applyBrief(state, mine, inId), min)
  forcedSwitchCost(state, ctx, mine, outId, pin, min)
  // nobody trained was left for the front-row shirt: uncontested from here
  if (slotOut <= 2 && !isFrontRower(pin)) frontRowGap(state, ctx, mine, min, pout)
  // remembered until play resumes, so this exact change can be taken back
  ctx.lastSub = {
    outId, inId,
    briefed: (mine.briefsUsed ?? 0) > briefsBefore,
    blewCover: !coverBefore && !!mine.coverBlown,
  }
  ctx.subStack = [...(ctx.subStack ?? []), ctx.lastSub]
  pushLine(state, ctx, min, 'SUB', mine, 'comm.subFromBench',
    { on: pin.name, off: pout.name, brief_k: brief ?? 'common.nothing' }, pin.id)
  stirDice(ctx, `sub|${outId}|${inId}`)
  return t('touch.willComeOn', { on: pin.name, off: pout.name })
}

/** Override the man the assistant sent on to cover an injury.
 *
 *  The engine has to fill the hole itself the instant a man breaks down: the
 *  same code runs for the fourteen AI sides and for Instant Result, where
 *  nobody is watching. So for a serious injury the UI stops the clock, shows the
 *  match-day squad and lets this undo the assistant's pick.
 *
 *  It is free. The injury forced the change, so charging a tactical replacement
 *  for disagreeing about who covers would be a punishment for paying attention.
 *  Only legal while the replacement has not yet played a minute, which is why
 *  the UI only offers it at the moment of the injury. */
export function swapInjuryCover(state: GameState, ctx: LiveCtx, onId: number, inId: number): string {
  const mine = ctx.home.teamId === ctx.userSideId ? ctx.home : ctx.away
  if (ctx.seg === 3) return t('touch.matchOver')
  if (mine.hia && mine.hia.subId === onId) return swapHiaCover(state, ctx, mine, onId, inId)
  const slotOn = mine.lineup.indexOf(onId)
  const slotIn = mine.lineup.indexOf(inId)
  const pon = state.players[onId]
  const pin = state.players[inId]
  if (slotOn < 0 || slotOn > 14 || !pon || !mine.onPitch.has(onId)) return t('touch.notOnPitch')
  if (!pin || pin.injury || mine.onPitch.has(inId) || usedUp(mine, inId)) return t('touch.notAvailable')
  // ONLY THE INJURY'S COVER. A starter has no "comes on" line for the check
  // below to find, so he could be swapped off here for free, outside the
  // count, with his mark wiped, and come back later as a fresh replacement.
  // The match screen only offers the cover the assistant sent on (lastInj);
  // the man brought on at this same stoppage (lastSub) has not played either.
  if (mine.lastInj?.coverId !== onId && !(ctx.subStack ?? (ctx.lastSub ? [ctx.lastSub] : [])).some(x => x.inId === onId)) return t('touch.tooLateToUndo')
  /**
   * HE CANNOT BE ERASED ONCE HE HAS PLAYED (coverswap, 1.8.0).
   *
   * The rewrite at the bottom of this function corrects ONE line - the one
   * that said he came on - on the stated assumption that the override arrives
   * at the same stoppage, before a tick has run. Nothing enforced that
   * assumption. A cover who had been on for ten minutes and scored could be
   * taken back off, out of the lineup and out of onPitch, while his try stayed
   * in the match record under his name: a permanent, saved account of a man
   * scoring in a game he did not play in.
   *
   * The window closes the moment he does something. Anything after his own
   * substitution line that carries his id is him doing something.
   */
  const evs = ctx.events
  let subIdx = -1
  for (let i = evs.length - 1; i >= 0; i--) {
    if (evs[i].k === 'comm.subComesOn' && evs[i].playerId === onId) { subIdx = i; break }
  }
  // THE STOPPAGE'S OWN LINES ARE NOT HIM PLAYING (owner, round 6). A back-rower
  // went down with no back-rower on the bench, the assistant sent a back on, and
  // the engine wrote "playing out of position" under the substitution, at the
  // same stoppage, carrying the new man's id. That line read as "he has done
  // something", so every other name the manager tapped was refused as too late:
  // the one injury he most needed to answer was the one he could not. The
  // stoppage ends where the engine says it does (lastInj.upTo); only a line
  // after that is the cover playing.
  const inj = mine.lastInj && mine.lastInj.coverId === onId ? mine.lastInj : null
  if (subIdx >= 0) {
    for (let i = Math.max(subIdx + 1, inj ? inj.upTo : 0); i < evs.length; i++) {
      if (evs[i].playerId === onId) return t('touch.tooLateToUndo')
    }
  }
  // the front row wants a trained front-rower while there is one (needsFrontRower):
  // the assistant's own pick counts, because a swap sends him back to the bench
  if (!isFrontRower(pin) && needsFrontRower(state, mine, onId, onId)) return t('touch.frontRowOnly')
  // and the stoppage's "out of position" line named the man who is now going
  // back to the bench: it is the record, so it goes with him (the charge is
  // refunded and re-tested below, and a new line is written if it still applies)
  if (inj) {
    for (let i = inj.upTo - 1; i > subIdx && i >= 0; i--) {
      if (evs[i].k === 'comm.outOfCover' && evs[i].playerId === onId) { evs.splice(i, 1); inj.upTo -= 1 }
    }
  }
  mine.lineup[slotOn] = inId
  if (slotIn >= 0) mine.lineup[slotIn] = onId
  mine.onPitch.delete(onId)
  mine.onPitch.add(inId)
  cameOn(mine, inId, mine.onAt?.get(onId) ?? Math.min(79, Math.max(1, ctx.lastMin)))
  // He never actually got on, so he goes back to being a bench option rather
  // than carrying a rating for a cameo that did not happen.
  mine.ratings.delete(onId)
  mine.energy.delete(onId)
  mine.ratings.set(inId, 6)
  mine.energy.set(inId, benchTank(pin))
  // and the minutes he was on the pitch are the other man's, from the same
  // moment, because as far as the match is concerned it was always him
  const from = mine.since?.get(onId)
  if (from != null) { mine.since!.delete(onId); mine.since!.set(inId, from) }
  fieldChanged(state, ctx, mine, ctx.lastMin)
  const min = Math.min(79, Math.max(1, ctx.lastMin))
  // A better cover pick can undo the shortage the assistant walked into, so the
  // bill charged a moment ago is refunded exactly and then re-tested (F4). Only
  // the cover charge is reversed: briefs and the bench reshape stand.
  if (mine.coverBlown) {
    mine.coverBlown = false
    // 1/0.96 here for months against a 0.937 charge: every refund left a
    // permanent 2.4% defensive hole the comment above swore did not exist.
    // The constants are the single source of truth now (audit 16D).
    layer(mine, 'attack', 1 / COVER_ATT)
    layer(mine, 'defence', 1 / COVER_DEF)
  }
  const brief = briefSaid(ctx, mine, applyBrief(state, mine, inId), min)
  forcedSwitchCost(state, ctx, mine, onId, pin, min)
  // nobody trained was left for a front-row shirt: uncontested from here
  if (slotOn <= 2 && !isFrontRower(pin)) frontRowGap(state, ctx, mine, min, inj ? state.players[inj.hurtId] : pon)
  if (inj) inj.coverId = inId
  // THE MAN WHO NEVER GOT ON IS NOT IN THE COMMENTARY (owner, from a real
  // match: "I overrode the suggestion and chose someone else but the
  // commentary still mentioned the original player").
  //
  // The assistant's pick was written into the ticker the instant the injury
  // happened, and that line is not a display list - it is the match record,
  // saved with the fixture and read back on the report screen. Appending "change
  // of plan" under it left a running account of a substitution that did not
  // happen, in the record, for ever. The override is made at the same stoppage
  // and before a tick has run, so the honest thing is that the earlier line
  // names the man who actually came on. Searched from the end, because the
  // assistant may have made an earlier change in the same match.
  const line = [...ctx.events].reverse().find(e => e.k === 'comm.subComesOn' && e.playerId === onId)
  if (line) {
    line.playerId = pin.id
    line.v = { ...line.v, player: pin.name, brief_k: brief ?? 'common.nothing' }
    line.text = tIn('en', 'comm.subComesOn', line.v as Record<string, string | number>)
  } else {
    // no line to correct - a resumed save, or a change made before one was
    // written - so say it as it happens instead
    pushLine(state, ctx, min, 'SUB', mine, 'comm.subChangeOfPlan',
      { on: pin.name, off: pon.name, brief_k: brief ?? 'common.nothing' }, pin.id)
  }
  stirDice(ctx, `cover|${onId}|${inId}`)
  return t('touch.takesShirtInstead', { on: pin.name, off: pon.name })
}

/** A HEAD ASSESSMENT'S STAND-IN, CHANGED (1.9.2, owner: "Make sure its clear
 *  that the manager always has to decide who to pick from the bench"). The
 *  assessed man keeps his name on the shirt while the doctors work, so his
 *  stand-in has no shirt of his own (fieldLineup puts him in it for the
 *  engine): the change is who is on the pitch, not who is in the lineup. The
 *  man picked here is the one who gives the shirt back if the assessment is
 *  passed, or keeps it if it is failed. Free, and only at the stoppage. */
function swapHiaCover(state: GameState, ctx: LiveCtx, mine: SideCtx, onId: number, inId: number): string {
  const h = mine.hia!
  const pon = state.players[onId]
  const pin = state.players[inId]
  const hurt = state.players[h.pid]
  if (!pon || !mine.onPitch.has(onId)) return t('touch.notOnPitch')
  if (!pin || pin.injury || mine.onPitch.has(inId) || usedUp(mine, inId) || mine.lineup.indexOf(inId) < 15) return t('touch.notAvailable')
  if (h.upTo == null || h.atTick == null || ctx.tick !== h.atTick) return t('touch.tooLateToUndo')
  for (let i = h.upTo; i < ctx.events.length; i++) {
    if (ctx.events[i].playerId === onId) return t('touch.tooLateToUndo')
  }
  // a front-rower stands in for a front-rower while one is on the bench
  if (hurt && isFrontRower(hurt) && isFrontRower(pon) && !isFrontRower(pin)) return t('touch.frontRowOnly')
  mine.onPitch.delete(onId)
  mine.onPitch.add(inId)
  cameOn(mine, inId, mine.onAt?.get(onId) ?? Math.min(79, Math.max(1, ctx.lastMin)))
  mine.ratings.delete(onId)
  mine.energy.delete(onId)
  mine.ratings.set(inId, 6)
  mine.energy.set(inId, benchTank(pin))
  const from = mine.since?.get(onId)
  if (from != null) { mine.since!.delete(onId); mine.since!.set(inId, from) }
  h.subId = inId
  // the assessment line named the assistant's pick: it is the record, so it
  // names the man who actually went on
  const hl = [...ctx.events].reverse().find(e => (e.k === 'comm.hiaLedAway' || e.k === 'comm.hiaMouthguard') && e.v?.sub === pon.name)
  if (hl?.k) {
    hl.v = { ...hl.v, sub: pin.name }
    hl.text = tIn('en', hl.k, hl.v as Record<string, string | number>)
  }
  fieldChanged(state, ctx, mine, ctx.lastMin)
  stirDice(ctx, `cover|${onId}|${inId}`)
  return t('touch.takesShirtInstead', { on: pin.name, off: pon.name })
}

/** Take back the last tactical substitution, at the same stoppage it was made
 *  (16B, user: "i made a substitution but selected the wrong player, i couldnt
 *  undo it and I lost the player"). The replacement never played a second, so
 *  he goes back to being a bench option - same treatment as swapping injury
 *  cover - and the change gives back everything it took: the replacement slot,
 *  the brief it spent, the cover charge it blew. Play resuming closes the
 *  window: a man who has played a tick cannot be un-played. */
export function undoSubstitution(state: GameState, ctx: LiveCtx, inId0?: number): string {
  const mine = ctx.home.teamId === ctx.userSideId ? ctx.home : ctx.away
  // any change of this stoppage, named by the man it brought on (1.9.17);
  // with no name, the newest, as it always was
  const stack = ctx.subStack ?? (ctx.lastSub ? [ctx.lastSub] : [])
  const u = inId0 != null ? stack.find(x => x.inId === inId0) : ctx.lastSub
  const settle = () => {
    ctx.subStack = stack.filter(x => x !== u)
    ctx.lastSub = ctx.subStack[ctx.subStack.length - 1] ?? null
  }
  if (!u) return t('touch.nothingToUndo')
  if (ctx.seg === 3) return t('touch.matchOver')
  const { outId, inId } = u
  const slotIn = mine.lineup.indexOf(inId)
  const slotOut = mine.lineup.indexOf(outId)
  const pout = state.players[outId]
  const pin = state.players[inId]
  // A CHAIN (A off for X, then X off for Y) can only be unpicked from the
  // newest end: X is not on the pitch to come off again. That change is kept
  // on the list, and becomes takeable once the one after it has been undone.
  if (slotIn < 0 || slotIn > 14 || mine.onPitch.has(outId)) return t('touch.tooLateToUndo')
  if (!pout || pout.injury) { settle(); return t('touch.tooLateToUndo') }
  mine.lineup[slotIn] = outId
  if (slotOut >= 0) mine.lineup[slotOut] = inId
  mine.onPitch.delete(inId)
  mine.onPitch.add(outId)
  mine.onAt?.delete(inId)
  // he never actually got on, so he carries no rating for a cameo that did
  // not happen and burns no replacement
  mine.ratings.delete(inId)
  mine.energy.delete(inId)
  ctx.subsUsed -= 1
  if (u.briefed) {
    const club = state.clubs[mine.teamId]
    const seat = mine.seatOf.get(inId)
    const b = club && seat != null ? briefForSeat(club, seat) : 'orders'
    if (b === 'impact') { layer(mine, 'attack', 1 / 1.025); layer(mine, 'defence', 1 / 0.99) }
    else if (b === 'shore') { layer(mine, 'defence', 1 / 1.025); layer(mine, 'attack', 1 / 0.99); layer(mine, 'card', 1 / 0.96) }
    else if (b === 'manage') { layer(mine, 'kicking', 1 / 1.03); layer(mine, 'attack', 1 / 0.995); layer(mine, 'tempo', 1 / 0.97) }
    mine.briefsUsed = Math.max(0, (mine.briefsUsed ?? 1) - 1)
  }
  if (u.blewCover && mine.coverBlown) {
    mine.coverBlown = false
    layer(mine, 'attack', 1 / COVER_ATT)
    layer(mine, 'defence', 1 / COVER_DEF)
  }
  // he never played a second, so his stint closes empty (play has not
  // resumed, so the clock has not moved since he came on)
  fieldChanged(state, ctx, mine, ctx.lastMin)
  settle()
  const min = Math.min(79, Math.max(1, ctx.lastMin))
  pushLine(state, ctx, min, 'SUB', mine, pin ? 'comm.subUndoneNamed' : 'comm.subUndone',
    { off: pout.name, on: pin?.name ?? '' }, pout.id)
  stirDice(ctx, `undo|${pout.id}|${pin?.id ?? ''}`)
  return t('touch.staysOn', { player: pout.name })
}

/** Swap two on-pitch men's shirts (16B, user: "i want to be able to swap
 *  players positions if they are in the 15. so swap the 12 and 13 over").
 *  A positional switch, not a replacement: costs nothing, burns nothing, and
 *  the units are rebuilt so the shape change genuinely reaches the pitch. */
export function swapShirts(state: GameState, ctx: LiveCtx, aId: number, bId: number): string {
  const mine = ctx.home.teamId === ctx.userSideId ? ctx.home : ctx.away
  if (ctx.seg === 3) return t('touch.matchOver')
  const ai = mine.lineup.indexOf(aId)
  const bi = mine.lineup.indexOf(bId)
  const pa = state.players[aId]
  const pb = state.players[bId]
  if (ai < 0 || ai > 14 || bi < 0 || bi > 14 || !pa || !pb) return t('touch.bothInXV')
  if (!mine.onPitch.has(aId) || !mine.onPitch.has(bId)) return t('touch.bothOnPitch')
  mine.lineup[ai] = bId
  mine.lineup[bi] = aId
  // a front-row cover moved to another shirt is still the man who leaves when
  // the bin ends (subs.ts frontRowCoverEnds)
  for (const r of mine.frCover ?? []) {
    if (r.shirt !== ai && r.shirt !== bi) continue
    r.home ??= r.shirt
    r.shirt = r.shirt === ai ? bi : ai
  }
  // a switch after an undo would otherwise resurrect a stale record
  ctx.lastSub = null
  ctx.subStack = []
  recomputeSideUnits(state, ctx, mine)
  const min = Math.min(79, Math.max(1, ctx.lastMin))
  pushLine(state, ctx, min, 'SUB', mine, 'comm.shirtSwap',
    { team: teamShort(state, mine.teamId), a: pa.name, b: pb.name }, pa.id)
  stirDice(ctx, `swap|${aId}|${bId}`)
  return t('touch.swapPositions', { a: pa.name, b: pb.name })
}

/** Apply the user's (possibly changed) tactic sliders mid-match. */
export function applyTacticsChange(state: GameState, ctx: LiveCtx) {
  const mine = ctx.home.teamId === ctx.userSideId ? ctx.home : ctx.away
  recomputeSideUnits(state, ctx, mine)
  // the club's dials are a recorded command (store liveTactics, resume.ts
  // 'dials'), so they stir the dice the same way live and on a reload; a
  // Test's plan ('natplan') changes the side but does not stir
  const tac = ctx.userSideId === state.userClubId ? state.clubs[state.userClubId]?.tactic : undefined
  if (tac) stirDice(ctx, `dials|${tac.style}|${tac.tempo}|${tac.kicking}|${tac.aggression}`)
}
