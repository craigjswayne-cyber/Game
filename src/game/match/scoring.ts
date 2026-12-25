// Tries, the TMO and the penalty decisions. Split out of matchEngine.ts,
// which re-exports the public parts.
import { windKick } from '../habits'
import { R2 } from '../release2'
import type { GameState, Player } from '../model'
import { careerRows } from '../model'
import { t, tIn } from '../i18n'
import { clamp, type Rng, wpick } from '../rng'
import { MOVE_BY_ID, moveHash, sayKey } from '../moves'
import { clutchKick } from '../habits'
import { penReadCut } from '../oppcoach'
import { teamShort } from './selection'
import { refFor } from './referee'
import { TAP_PLAY_W, type MoveInPlay, backTowards, colour, cornerCalls, describeRestart, inShirt, moveTryLine, onField, penPlay, rotateLine, said, saidOrHeard, styleSalt, tryLine, upOf } from './commentary'
import { checkFrontRow } from './subs'
import { describeOffence, describeWarning, manFor } from './discipline'
import { blowFullTime, blowHalfTime } from './finalize'
import { fieldChanged, goalKicker } from './field'
import { incRng } from './day'
import { type SideCtx, evPts, cardOnRecord, onRecord } from './side'
import { tryScorer } from './setup'
import { CON_LINES, CON_WIDE, TOUCHLINE_CON, TRY_LINES, TRY_LINES_DERBY, TRY_LINES_WET, UNDER_POSTS, fitReview, fitTryLine } from './lines'
import { DEPICTS, type LiveCtx, binUntil, pushLine } from './live'
import { FW_POS } from './energy'
import { SIEGE, runSiege, siegePlan } from './siege'
import { SET_TAP, kickChance, noteKick, takePenaltyShot, markAdj, penMark, penWide } from './kicking'

/** How often a try goes to the TMO, and how often a review chalks it off.
 *  1.9.21 (feedback of 11 Dec 2026, "the TMO check is always bad"): a review
 *  overturns 14% (was 33%) and the forward pass is found in the build-up of
 *  fewer handled tries (FWD_PASS.rate 0.012, was 0.02), so about 0.2 tries a
 *  match are ruled out, forward passes included (0.44 before; maulprobe). */
export const TMO_REVIEW = 0.16
export const TMO_OVERTURN = 0.14
/** A handled try with a forward pass in its build-up, for a side that handles
 *  as the world does (x side.fwdF), and the share of those the TMO rules out
 *  (owner: 90%; the other 10% stand as tight calls). See scoreTry. An
 *  object so scripts/fwdpassprobe.ts can switch it off and show that nothing
 *  else in a match moves; nothing in the game writes to it. */
export const FWD_PASS = { rate: 0.012, ruledOut: 0.9 }

/** WHERE A TRY CAME FROM (1.9.21), as far as the engine knows it: a maul or a
 *  peel off the corner's lineout, a strike off the top of it, a lineout,
 *  scrum or tap move, the backs' phase after a maul the referee told them to
 *  use, a kick into the 22 just before, or phase play. */
export type TryFrom = 'maul' | 'peel' | 'top' | 'lineout' | 'scrum' | 'tap' | 'useit' | 'kick' | 'phase' | 'siege' | 'break'
/** THE QUESTIONS THE TMO CAN ASK about each kind of try (comm.tmoReview1-7):
 *  1 the grounding, 2 a knock-on in the build-up, 3 the final pass in the
 *  corner, 4 the touchline, 5 offside at the kick, 6 a blocker, 7 offside at
 *  the lineout some phases back. Grounding fits every try. The touchline and
 *  the final pass only a try that goes wide in phase play (a set-piece move
 *  is drawn from its own play, which the clip cannot send to the corner);
 *  the kick only where there was one; the lineout only a try that started at
 *  one; a blocker and a knock-on only a handled move; a maul only grounding
 *  and the lineout, and a peel (drawn as the maul it comes off) the same. */
export const TMO_REASONS: Record<string, number[]> = {
  maul: [1, 7], peel: [1, 7], top: [1, 2, 6, 7], lineout: [1, 2, 6, 7], scrum: [1, 2, 6], tap: [1, 2, 6],
  useit: [1, 2, 3, 4, 6, 7], kick: [1, 2, 3, 4, 5, 6], phase: [1, 2, 3, 4, 6],
  // the goal-line siege (2.0.0, siege.ts): the grounding, or a knock-on in the phases
  siege: [1, 2],
  // the breakaway from deep (2.0.0, incidents.ts breakawayTick): the grounding, the touchline
  break: [1, 4],
}
/** how often each question is the one asked, where it can apply */
const REASON_W = [0, 3, 2, 1, 1, 1.5, 1, 1]
/** what the clip of a reviewed try is drawn as when its line does not say
 *  (a try ruled out has no try line): build.ts reads it off the review line */
function reviewClip(from: TryFrom, q: number): string {
  if (from === 'maul' || from === 'peel') return 'maul'
  if (from === 'break') return 'break'
  if (q === 5) return 'grubber'
  if (q === 3 || q === 4 || q === 6) return 'overlap'
  return 'phases'
}
/** how far back up the field the scrum is, where the pass was thrown */
const FWD_SCRUM_BACK = 8

/** Score a try (+ conversion attempt) for a side - shared by open play and set-piece strikes. */
/** `line`/`lineV` let a set-piece strike supply its own wording - a maul that
 *  rumbles over reads better than the generic bank - and it is a KEY, not a
 *  sentence, for the same reason everything else here is. */
export function scoreTry(
  state: GameState, ctx: LiveCtx, side: SideCtx, min: number,
  line?: string, forceScorer?: Player | null, lineV?: Record<string, string | number>,
  /** false for a try nobody would send upstairs (a charge-down fallen on) */
  review = true,
) {
  const { rng, goalPenalty } = ctx
  let scorer = forceScorer ?? tryScorer(state, side, rng)
  // a maul that goes over is grounded by the man at the back of it, the
  // hooker who runs it (1.8.2, the maul switch): the draw above is taken
  // either way, so only the name on the try moves
  const mvTry = !forceScorer && ctx.moveTry ? MOVE_BY_ID[ctx.moveTry.id] : undefined
  if (mvTry?.red && mvTry.from.includes('lineout') && ctx.moveTry?.maker != null) {
    const mk = state.players[ctx.moveTry.maker]
    if (mk && side.onPitch.has(mk.id)) scorer = mk
  }
  // ---- THE TMO (owner, 25 Sep 2026: "we need to be able to overturn a try
  // if the tmo finds it ... there is randomness to whether its a try or not").
  //
  // A MECHANICAL CHANGE, on the rng stream on purpose: two draws per try, the
  // second only when the first sends it upstairs, so fingerprint.ts is
  // rebaselined in the same commit. Every match takes it, AI and Instant
  // Result included, or the user's fixtures would score differently from the
  // rest of the league.
  //
  // What the review is ABOUT (grounding, knock-on, the last pass, the
  // touchline) is picked on a hash, not drawn: which question the referee
  // asks is wording, and wording never moves the stream. Since 1.9.21 only
  // from the questions that fit how the try was made (TMO_REASONS). The
  // question and the verdict agree - a try chalked off for a knock-on was
  // being checked for a knock-on.
  //
  // ---- THE FORWARD PASS IN THE BUILD-UP (owner, 30 Sep 2026: "There should
  // still be forward passes in the game, but IF a try happens then the TMO
  // should get involved with 90% ruled off. The other 10% should be left in
  // for debate and tight calls.") ----
  //
  // A handled try (not a maul, a pack drive, a red-zone play or a
  // charge-down fallen on) carries a forward pass in its build-up at
  // FWD_PASS.rate, scaled by the attacking side's handling error this tick:
  // the same turnover chance the styles, the wet ball and sure hands already
  // set (styleTick turnP over TURN_BASE, side.fwdF). The TMO always looks at
  // one, and FWD_PASS.ruledOut of them are chalked off; the rest stand as the
  // tight calls the replays will argue over.
  //
  // NO DRAW ON THE SHARED STREAM. Both decisions are a hash of the world, the
  // fixture, the side, the minute and how many tries this side has gone over
  // for (moveHash off styleSalt, as the style turnovers are). The ordinary
  // review's first draw is still taken for every reviewable try, and its
  // second is taken whenever it would have been, so a forward-pass try that
  // stands spends exactly the draws it always did, and one the ordinary
  // review would have chalked off for something else is ruled out with the
  // pass (13 Dec), so a forward pass that stands never changes a score. A
  // try ruled out moves what follows (no conversion is kicked), which is the
  // point.
  const tryIdx = side.tryCalls = (side.tryCalls ?? 0) + 1
  // WHERE IT CAME FROM (1.9.21): the caller's word, else the move that made
  // it, else a kick into their 22 in the last tick, else phase play
  const kicked = side.atkKickMin != null && min - side.atkKickMin > 0 && min - side.atkKickMin <= 4
  const from: TryFrom = ctx.tryFrom
    ?? (mvTry?.red && mvTry.from.includes('lineout') ? 'maul'
      : ctx.moveTry?.launch === 'lineout' ? 'lineout' : ctx.moveTry?.launch === 'scrum' ? 'scrum'
        : ctx.moveTry?.launch === 'tap' ? 'tap' : kicked ? 'kick' : 'phase')
  // a strike off the top of the lineout is passed, so it can be forward
  const handled = review && !!scorer && ((!forceScorer && !mvTry?.red && line == null) || from === 'top')
  const fwdPass = handled
    && moveHash(styleSalt(state, ctx), min, side === ctx.home ? 1 : 2, tryIdx, 0x46574450) < FWD_PASS.rate * (side.fwdF ?? 1)
  const upstairs = review && rng() < TMO_REVIEW
  let fwdStands = false
  // the question the TMO is asked, from those that fit how it was scored
  // (TMO_REASONS), on a hash: which question is asked is wording, and
  // wording never moves the stream. 1.8.16 to 1.9.20 picked it off the minute
  // and the scorer, so a maul was checked for offside at a kick nobody made.
  let q = 0
  if (upstairs && !fwdPass) {
    const qs = TMO_REASONS[from]
    const tot = qs.reduce((a, x) => a + REASON_W[x], 0)
    let u = moveHash(styleSalt(state, ctx), min, side === ctx.home ? 1 : 2, tryIdx, 0x51574859) * tot
    q = qs[qs.length - 1]
    for (const x of qs) { u -= REASON_W[x]; if (u < 0) { q = x; break } }
  }
  // what the clip draws (build.ts): the review line carries where the try
  // came from, the play it shows when the try line does not, and whether it
  // went in at the corner
  const clipV = (qq: number) => ({ from, clip: qq ? reviewClip(from, qq) : 'overlap', wide: qq === 3 || qq === 4 ? 1 : 0 })
  if (fwdPass) {
    // the ordinary review's verdict draw, taken whenever it always was. The
    // TMO has the whole build-up on his screen: a try he would have chalked
    // off for anything else does not stand because the pass was flat (CI fix,
    // 13 Dec, fwdpassprobe). Before, the draw was set aside and that try
    // stood, so a stood forward pass could change a match's score and the
    // world played without the forward pass parted from it there.
    const otherNo = upstairs && rng() < TMO_OVERTURN
    const fq = 1 + ((min + (scorer?.id ?? 0)) % 2)
    const team = { team: teamShort(state, side.teamId) }
    const oppSide = side === ctx.home ? ctx.away : ctx.home
    pushLine(state, ctx, min, 'SUB', side, `comm.tmoReviewFwd${fq}`, { ...team, ...clipV(0) }, scorer?.id)
    if (otherNo || moveHash(styleSalt(state, ctx), min, side === ctx.home ? 1 : 2, tryIdx, 0x52554c45) < FWD_PASS.ruledOut) {
      // No points, no conversion, no credit. The scrum goes to the defending
      // side where the pass was thrown, a few metres back up the field, and
      // the attack's momentum goes with it.
      side.fwdRuledOut = (side.fwdRuledOut ?? 0) + 1
      pushLine(state, ctx, min, 'SUB', side, `comm.tmoNoTryFwd${fq}`, team, scorer?.id)
      backTowards(ctx, side, FWD_SCRUM_BACK)
      side.pressure = clamp(side.pressure * 0.6, 0, 100)
      pushLine(state, ctx, min, 'SUB', oppSide, `comm.tmoFwdScrum${fq}`, { team: teamShort(state, oppSide.teamId) })
      return
    }
    side.fwdStood = (side.fwdStood ?? 0) + 1
    fwdStands = true
  } else if (upstairs) {
    // the lines name the side, not the man: no pronoun to get wrong, and a
    // pack drive has no single scorer to name
    const team = { team: teamShort(state, side.teamId) }
    pushLine(state, ctx, min, 'SUB', side, `comm.tmoReview${q}`, { ...team, ...clipV(q) }, scorer?.id)
    if (rng() < TMO_OVERTURN) {
      // No points, no conversion, no credit. The ball stays where it was, down
      // at the defending side's line: a scrum five metres out or a drop-out,
      // and the attack still has the field it had earned.
      pushLine(state, ctx, min, 'SUB', side, `comm.tmoNoTry${q}`, team, scorer?.id)
      // an offence by the attack is a penalty to the defence, kicked clear
      if (q >= 5) backTowards(ctx, side, 12)
      return
    }
  }
  // THE RESTART (v1.8.0). The position that won the try is given back: the
  // conceding side kicks off from halfway. A HARD set to 50 was tried and
  // measured first, and with eleven scores across twenty ticks it meant more
  // than half of all rugby was played from exactly halfway - the restart is
  // contested, somebody kicks long, and this leaves that in.
  ctx.field = ctx.field * 0.6 + 50 * 0.4
  side.score += 5
  side.tries += 1
  evPts(ctx, side, 5)
  // the hat-trick and the fastest try (records, 1.8.16)
  if (side.firstTryMin == null) { side.firstTryMin = min; side.firstTryBy = scorer?.id }
  if (scorer) (side.matchTries ??= new Map()).set(scorer.id, (side.matchTries.get(scorer.id) ?? 0) + 1)
  if (scorer) {
    // ---- A TRY IS SCORED BY FIFTEEN MEN ----
    //
    // Measured across four seasons: forwards averaged 5.50 and 12% rated 7+,
    // backs 5.68 and 15%, and the cause is directly here. Match ratings are
    // built almost entirely from try credit, and tryScorer weights a wing at
    // 5.0 against a tighthead at 0.7 - so the men who won the ball, held the
    // scrum and cleared the ruck earned nothing for any of it while the man who
    // finished the move took the whole 0.9.
    //
    // So the finisher's credit is now shared with the platform that made it.
    // A REDISTRIBUTION, NOT AN ADDITION: 0.62 to the scorer plus 0.035 to each
    // of the eight forwards on the pitch comes to exactly 0.90, the old flat
    // figure, so the league's mean mark does not move and the world does not
    // quietly drift towards eights. The scorer is still far and away the
    // biggest single beneficiary of his own try, as he should be.
    side.ratings.set(scorer.id, (side.ratings.get(scorer.id) ?? 6) + 0.62)
    for (const id of side.onPitch) {
      const f = state.players[id]
      if (f && FW_POS.has(f.pos)) side.ratings.set(id, (side.ratings.get(id) ?? 6) + 0.035)
    }
    if (onRecord(state, ctx, side)) {
      scorer.stats.tries += 1
      scorer.stats.points += 5
    }
  }
  const wetTry = (ctx.weather === 'Rain' || ctx.weather === 'Snow') && rng() < 0.25
  const derbyTry = ctx.derby && rng() < 0.3
  const tryPool = derbyTry ? TRY_LINES_DERBY : wetTry ? TRY_LINES_WET : TRY_LINES
  // `line` is a set-piece strike's own wording, already a key, and it wins
  // when the caller supplied one.
  let tryKey = line ?? 'comm.tryPackDrive'
  if (line) pushLine(state, ctx, min, 'TRY', side, line, lineV, scorer?.id)
  else if (scorer) {
    // the simulation's draw stays (the stream must not move); the words are
    // chosen on the commentary's dice by what the try meant (1.9.0, tryLine)
    rng()
    tryKey = tryLine(ctx, side, tryPool, scorer, min)
    // the called move that made it names itself (moves.ts); the pool's draw
    // above is taken either way, so naming it moves nothing
    const mt = ctx.moveTry ? moveTryLine(state, ctx.moveTry, scorer, min) : null
    if (mt) tryKey = mt.k
    // a try that came through a forward pass came through hands: a maul line
    // drawn for it is swapped after the draw, so the stream is untouched
    else if (fwdStands && DEPICTS[tryKey] === 'MAUL') tryKey = 'comm.try2'
    // THE WORDS FIT THE MAN (owner's screenshot, release QA after 1.8.16:
    // "Fin Smith powers over off the back of the maul"). The scorer is drawn
    // first and the line after, from one pool, so a fly-half could finish a
    // maul and a prop could "arc outside his man". A line that does not fit
    // his position is swapped after the draw, so the stream is untouched.
    else tryKey = fitTryLine(tryKey, scorer, saidOrHeard(ctx))
    // AND THE TRY SHOWN IS THE TRY THAT WAS CHECKED (1.9.21): a touchline
    // check is a try in the corner, offside at the kick a kick through, a
    // knock-on in the build-up a handled try. Swapped after the draw.
    if (!mt && q) tryKey = fitReview(tryKey, q, scorer, saidOrHeard(ctx))
    pushLine(state, ctx, min, 'TRY', side, tryKey, mt ? mt.v : { player: scorer.name }, scorer.id)
    // the debate that follows a tight call comes straight after the try it
    // is about (1.9.12: a hat-trick try that stood put the hat-trick line
    // between the two, fwdpassprobe on the re-dealt worlds)
    if (fwdStands) pushLine(state, ctx, min, 'SUB', side, `comm.tmoFwdStands${1 + ((min + scorer.id) % 2)}`, { team: teamShort(state, side.teamId) }, scorer.id)
    // three in an afternoon (1.8.16)
    if (side.matchTries?.get(scorer.id) === 3) colour(state, ctx, side, 'comm.hatTrick', { player: scorer.name, team: teamShort(state, side.teamId) }, scorer.id)
  }
  else pushLine(state, ctx, min, 'TRY', side, 'comm.tryPackDrive')
  const cTries = scorer ? careerRows(scorer).reduce((s, c) => s + c.tries, 0) + scorer.stats.tries + (scorer.hist?.tries ?? 0) : 0
  if (scorer && ctx.detail && [25, 50, 75, 100].includes(cTries)) {
    pushLine(state, ctx, min + 1, 'SUB', side, 'comm.tryCareerMilestone', { n: cTries, player: scorer.name }, scorer.id)
  } else if (scorer && ctx.detail && [10, 15, 20, 25].includes(scorer.stats.tries)) {
    pushLine(state, ctx, min + 1, 'SUB', side, 'comm.trySeasonCount', { n: scorer.stats.tries, player: scorer.name }, scorer.id)
  } else if (scorer && ctx.detail && scorer.id === ctx.fx.testimonial) {
    pushLine(state, ctx, min + 1, 'SUB', side, 'comm.tryAtTestimonial', { player: scorer.name }, scorer.id)
  } else if (scorer && ctx.detail && side.exIds.has(scorer.id) && (min + scorer.id) % 4 < 3) {
    // deterministic gates on all detail-only flavour: commentary must never
    // consume the shared rng stream (the EK/ER lesson, applied everywhere)
    pushLine(state, ctx, min + 1, 'SUB', side, 'comm.tryNoCelebration', { player: scorer.name }, scorer.id)
  } else if (scorer && ctx.detail && scorer.retiring && (scorer.ca >= 72 || (scorer.caps ?? 0) >= 25) && (min + scorer.id) % 5 < 3) {
    pushLine(state, ctx, min + 1, 'SUB', side, 'comm.tryRetiringOvation', { player: scorer.name }, scorer.id)
  } else if (scorer && ctx.detail && (scorer.rust ?? 0) >= 2 && (min + scorer.id) % 10 < 7) {
    // gate is deterministic (minute + id), not an rng draw: commentary must
    // never move the sim stream - see the EK lesson
    pushLine(state, ctx, min + 1, 'SUB', side, 'comm.tryComeback', { player: scorer.name }, scorer.id)
  }
  // THE MARK DOES NOT DEPEND ON WHO WAS WATCHING (1.8.1). The testimonial
  // try and the old boy's try against his former club were worth a little
  // more only inside the watched-only commentary above, so the same match
  // gave different ratings, and so a different Player of the Match and form,
  // when it was simmed. The words stay with the watcher; the marks do not,
  // and they no longer wait on a milestone line not having been said first.
  if (scorer && scorer.id === ctx.fx.testimonial) {
    side.ratings.set(scorer.id, (side.ratings.get(scorer.id) ?? 6) + 0.3)
  } else if (scorer && side.exIds.has(scorer.id) && (min + scorer.id) % 4 < 3) {
    side.ratings.set(scorer.id, (side.ratings.get(scorer.id) ?? 6) + 0.2)
  }
  const kicker = goalKicker(state, side)
  const pCon = clamp(kickChance(state, kicker, 0.495, 54, goalPenalty, side) + windKick(state.seed, kicker, ctx.skyAt?.wind ?? 0)
    + clutchKick(state.seed, kicker, min, side.score - (side === ctx.home ? ctx.away : ctx.home).score), 0.3, 0.92)
  const conOver = rng() < pCon
  noteKick(ctx, side, conOver)
  // every kick taken, over or not (1.9.12): a count, never a draw
  if (kicker && onRecord(state, ctx, side)) kicker.stats.conA = (kicker.stats.conA ?? 0) + 1
  if (conOver) {
    side.score += 2
    evPts(ctx, side, 2)
    if (kicker && onRecord(state, ctx, side)) { kicker.stats.cons += 1; kicker.stats.points += 2 }
    // A TRY UNDER THE POSTS IS NOT CONVERTED FROM THE TOUCHLINE (1.6.3). The
    // conversion line was drawn without looking at the try line, and thirteen
    // times in 224 matches "dives under the posts" was followed by "converts
    // from the touchline" (scripts/qa/whistle.ts). Same shape as PEN_WET: a
    // swap after the draw, so the stream and the fingerprint are untouched.
    let conKey = CON_LINES[Math.floor(rng() * CON_LINES.length)]
    if (UNDER_POSTS.has(tryKey) && TOUCHLINE_CON.has(conKey)) conKey = 'comm.con4'
    // and now and then it goes over off the upright (2.0), commentary dice only
    if (R2.matchRules && ctx.detail && kicker && !UNDER_POSTS.has(tryKey) && ctx.crng() < 0.05) conKey = 'comm.conPostIn'
    // AND NOT THE ONE JUST SAID (CI fix after the 12 Dec merge, commvoiceprobe).
    // The conversion's words are drawn on the match's own dice, so they never
    // went through said()'s memory: two conversions a few lines apart could
    // read the same. The 12 Dec rebalance (a bin's gap worth more, the chase)
    // put more tries close together and the repeats crossed the probe's 1%.
    // Same shape as the swap above: after the draw, the next fresh line in the
    // bank, so the stream and every score are untouched.
    const recent = (ctx.recent ??= [])
    if (recent.includes(conKey)) {
      const at = CON_LINES.indexOf(conKey)
      for (let s = 1; s < CON_LINES.length; s++) {
        const k = CON_LINES[(at + s) % CON_LINES.length]
        if (!recent.includes(k) && !(UNDER_POSTS.has(tryKey) && TOUCHLINE_CON.has(k))) { conKey = k; break }
      }
    }
    recent.push(conKey)
    if (recent.length > 12) recent.shift()
    pushLine(state, ctx, min + 1, 'CON', side, conKey,
      { player: kicker?.name ?? tIn('en', 'comm.theKicker') }, kicker?.id)
  } else {
    const wideKey = ctx.detail && kicker && ctx.crng() < 0.12 ? 'comm.conPost' : 'comm.conWide'
    pushLine(state, ctx, min + 1, 'SUB', side, wideKey,
      { player: kicker?.name ?? '', ...(wideKey === 'comm.conWide' && ctx.detail ? { miss_k: rotateLine(ctx, CON_WIDE, 'miss_k') } : {}) }, kicker?.id)
  }
  describeRestart(state, ctx, side)
}

/**
 * Resolve the user's touchline call on a kickable penalty.
 *
 * THE WHISTLE WAITS FOR THE KICK (owner: "ive noticed a few times a penalty
 * kick comes after the half-time whistle has blown... this should never
 * happen should be everything within the time").
 *
 * A penalty awarded in the last four minutes of a half stops the clock, and
 * the answer - a tap from the manager, a standing instruction, or the 'posts'
 * default a skip or an instant result takes - arrives after stepTick has
 * already pushed HALF TIME. Reproduced before the fix: index 42 "PENALTY to
 * Northampton - kickable range", index 44 "Full-time", index 45 the kick.
 *
 * The kick was awarded before time, so it belongs in front of that line. When
 * a whistle is standing on an unanswered call, everything this function
 * narrates is spliced in ahead of it - which fixes the live ticker, the skip
 * and the instant result in one place, and without taking the last decision
 * of a half away from the manager.
 */
export function resolveDecision(state: GameState, ctx: LiveCtx, choice: 'posts' | 'corner' | 'tap'): string {
  const d = ctx.decision
  if (!d) return ''
  ctx.decision = null
  const whistleAt = ctx.whistleAt
  const before = ctx.events.length
  // whatever the answer puts on the board is the penalty's (EvCount.pts)
  ctx.evWhy = 'pen'
  const msg = decide(state, ctx, d, choice)
  ctx.evWhy = null
  if (whistleAt != null && whistleAt <= before) {
    const moved = ctx.events.splice(before)
    // AND THEY TAKE THE WHISTLE'S CLOCK WITH THEM.
    //
    // Moving the lines was only half of it. They were narrated live, so they
    // carry the minute of the tick that resolved them - and the whistle line
    // they are being placed IN FRONT OF was stamped when the half ended, which
    // is earlier. A kick awarded at 40' and taken in injury time produced a
    // ticker reading 41' TRY, 42' CON, 40' Half-time: the timeline ran
    // backwards, and the half-time card claimed to have happened two minutes
    // before the score it was reporting.
    //
    // Everything spliced here happened BEFORE the whistle by definition - that
    // is the whole reason it is being moved - so it cannot be stamped later
    // than the whistle. Clamp, do not renumber: a kick genuinely taken at 41'
    // in a half that ran to 42' keeps its 41'.
    //
    // scripts/stresstest.ts had caught this all along and could not say so: its
    // timeline invariant exempts HT, FT and BRK, so the whistle line itself was
    // waved through, and only the half-time NUMBERS line beside it - typed SUB,
    // because there is no interval type and HT would blow the whistle twice in
    // ui/audio.ts - was ever checked. It went red the moment a change elsewhere
    // shifted the rng stream enough to make first halves run long.
    const whistleMin = ctx.events[whistleAt]?.min ?? d.min
    for (const e of moved) e.min = Math.min(e.min, whistleMin)
    ctx.events.splice(whistleAt, 0, ...moved)
    // AND THE WHISTLE LINE SAYS THE SCORE THE KICK LEFT (1.6.3). It was stamped
    // when the half ended, before the answer, so its snapshot - which is what
    // the scoreboard shows while the ticker rests on it - read three or seven
    // short in every late-penalty half (scripts/qa/whistle.ts: 26 of 26).
    const whistle = ctx.events[whistleAt + moved.length]
    if (whistle && (whistle.type === 'HT' || whistle.type === 'FT')) {
      whistle.homeScore = ctx.home.score
      whistle.awayScore = ctx.away.score
      if (whistle.k && whistle.v) {
        whistle.v = { ...whistle.v, hs: ctx.home.score, ascore: ctx.away.score }
        whistle.text = tIn('en', whistle.k, whistle.v)
      }
    }
  }
  // A KICK ANSWERED AFTER THE FINAL WHISTLE CHANGES THE RESULT.
  //
  // finalizeMatch runs inside the last tick, before the manager has answered,
  // and writes the fixture's score and the full-time line from the scoreboard
  // as it stood. The splice above put the kick in the right place on the
  // ticker; it did nothing about the record. Found by scripts/releaseaudit.ts,
  // which rigged a kickable penalty into the 80th minute 114 times: the ticker
  // read 72-13 and the fixture 69-13 in 105 of them - three points that were
  // on the screen and not in the table.
  //
  // The half-time case never had the problem: a kick taken at 41' lands on a
  // scoreboard that finalizeMatch reads forty minutes later. Only the final
  // whistle needs the record re-read, so only the final whistle does it.
  if (ctx.seg === 3) syncResult(ctx)
  // AND NOW THE WHISTLE GOES. The clock reached it while this call was open,
  // so it was held; the kick has been narrated above and belongs in front of
  // it, which is exactly the order the ticker now has without any splicing.
  if (ctx.heldWhistle === 'HT') blowHalfTime(state, ctx)
  else if (ctx.heldWhistle === 'FT') blowFullTime(state, ctx)
  return msg
}

/** The fixture and the full-time line say what the scoreboard says. Called
 *  when a kick is taken after finalizeMatch has already written both.
 *  Ratings were settled on the pre-kick margin and are left alone: three
 *  points of margin move teamRatingTerm by a fraction of a point across a
 *  side, and re-marking twenty-three men for one kick is more churn than the
 *  correction is worth. The result is what the table reads, so the result is
 *  what is fixed. */
function syncResult(ctx: LiveCtx) {
  const { fx, home, away } = ctx
  fx.homeScore = home.score
  fx.awayScore = away.score
  fx.homeTries = home.tries
  fx.awayTries = away.tries
  const ft = ctx.events.find(e => e.type === 'FT' && e.k === 'comm.fullTime')
  if (ft?.v) {
    ft.v = { ...ft.v, hs: home.score, ascore: away.score }
    ft.text = tIn('en', 'comm.fullTime', ft.v)
    // the snapshot the scoreboard reads at the last line, not only the words
    ft.homeScore = home.score
    ft.awayScore = away.score
  }
}

function decide(
  state: GameState, ctx: LiveCtx, d: { kind: 'penalty'; min: number; fld?: number; wide?: number },
  choice: 'posts' | 'corner' | 'tap',
): string {
  const mine = ctx.home.teamId === ctx.userSideId ? ctx.home : ctx.away
  const opp = mine === ctx.home ? ctx.away : ctx.home
  // the kick belongs to the half the penalty was awarded in, and cannot run
  // past that half's whistle however late the answer arrives
  const min = Math.min(d.min <= 40 ? 40 : 79, d.min + 1)
  // AND IT BELONGS TO THE SPOT IT WAS AWARDED ON (1.8.0). The rest of the tick
  // plays on while the call waits, so an opposition kick to touch could move
  // the ball back into your half before the answer came, and a shot "at the
  // posts" went up from your own 43 (kickrangeprobe, 1 in 533). Absent on a
  // decision saved before 1.8.0, which keeps the old behaviour.
  if (d.fld != null) ctx.field = d.fld
  // his answer goes on the tape the league reads (oppcoach.ts facetRead)
  if (mine.teamId === state.userClubId) {
    const pc = (ctx.fx.penCalls ??= {})
    pc[choice] = (pc[choice] ?? 0) + 1
  }
  if (choice === 'posts') {
    ctx.penWide = d.wide // the kick is taken from the mark he was shown (1.9.17)
    takePenaltyShot(state, ctx, mine, min)
    return t('touch.pointsOnBoard')
  }
  if (choice === 'corner') return kickToCorner(state, ctx, mine, opp, min)
  return tapAndGo(state, ctx, mine, opp, min)
}

/**
 * ---- POSTS, CORNER OR TAP: THE AI'S CALL (1.8.16) ----
 *
 * The broadcasts are full of it: "go to the corner and back the maul", three
 * points turned down because three are not enough. The AI kicked every
 * kickable penalty at goal. Now it reads what a captain reads: the clock and
 * the scoreboard first (late and more than a kick behind, it needs a try), then
 * how close the line is and whether its maul has the beating of their pack.
 * Each club has its own appetite for it, off a hash of its id, so some sides
 * go to the corner far more than others. No draw: the call is read, and the
 * dice that follow are the ones the manager's own call would have taken.
 */
export function aiPenaltyCall(_state: GameState, ctx: LiveCtx, side: SideCtx, opp: SideCtx, min: number): 'posts' | 'corner' | 'tap' {
  const toLine = side === ctx.home ? 100 - ctx.field : ctx.field
  const behind = opp.score - side.score
  const drive = side.units.lineout * 0.6 + side.units.scrum * 0.4
  const stop = opp.units.defence * 0.5 + opp.units.breakdown * 0.5
  const maul = drive - stop
  const pace = side.units.attack - opp.units.defence
  let h = 0
  for (const ch of side.teamId) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  const appetite = (h % 1000) / 1000   // 0 = always the posts, 1 = loves the corner
  // the last ten minutes, more than a kick behind: three points will not do
  if (min >= 70 && behind > 3) return toLine <= 8 && pace > 1 ? 'tap' : 'corner'
  // a coach who has told his side to throw everything at it (aiadapt.ts)
  // wants tries from the hour when he is more than a score down
  if (side.adapt?.mode === 'hard' && min >= 60 && behind > 7) return toLine <= 8 && pace > 1 ? 'tap' : 'corner'
  // ahead late, or level and the kick puts them in front: take the points
  if (min >= 60 && behind <= 0) return 'posts'
  // five metres out with backs who have the beating of them
  if (toLine <= 5 && pace > 3.5 - appetite) return 'tap'
  // close in with a pack that is on top: back the maul. Rarer than the
  // posts by a distance, as it is in the Premiership: the tries it makes were
  // measured against the bands (bandcheck), not added on top of them
  if (toLine <= 12 && maul > 3.8 - appetite * 2.4 && behind > -10) return 'corner'
  // A LONG ONE FROM THE TOUCHLINE IS NOT THREE POINTS (1.9.17): the mark now
  // decides the kick (kicking.ts markAdj), so a captain looking at the worst
  // of them puts it in the corner unless his pack is being beaten there
  if (markAdj(penMark(ctx, side, penWide(ctx, side, min))) <= -0.15 && maul > -1.5) return 'corner'
  return 'posts'
}

/** HOW THE CORNER IS PLAYED (1.9.21, feedback of 11 Dec 2026: "every single
 *  penalty lineout ends up being a driving maul which seems to always fail").
 *  Mostly the maul, as in the professional game, but a side whose backs have
 *  the beating of the defence, or whose playbook has a lineout strike, takes
 *  it off the top now and then, and a side with a peel in the book (or a pack
 *  on top) peels round the back of the maul. Weights from the two sides'
 *  units, the call picked on a hash: no draw. */
export type CornerPlay = 'maul' | 'top' | 'peel'
const CORNER_W = { maul: 0.7, top: 0.07, peel: 0.06 }
function cornerPlay(state: GameState, ctx: LiveCtx, mine: SideCtx, min: number, pack: number, backs: number,
  calls: ReturnType<typeof cornerCalls>): CornerPlay {
  const st = calls.strike
  const peelCall = st?.id === 'mv_peel'
  const wMaul = Math.max(0.4, CORNER_W.maul + 0.04 * pack + (calls.maulSwitch ? 0.12 : 0))
  const wTop = Math.max(0.04, CORNER_W.top + 0.03 * backs - 0.015 * pack + (st && !peelCall ? 0.1 + Math.max(0, st.gain) : 0))
  const wPeel = Math.max(0.04, CORNER_W.peel + 0.01 * pack + (peelCall ? 0.15 + Math.max(0, st.gain) : 0))
  const n = mine.cornerCalls = (mine.cornerCalls ?? 0) + 1
  const u = moveHash(styleSalt(state, ctx), min, mine === ctx.home ? 1 : 2, n, 0x434f524e) * (wMaul + wTop + wPeel)
  return u < wMaul ? 'maul' : u < wMaul + wTop ? 'top' : 'peel'
}

/** The corner, for whichever side has the penalty (the manager's call
 *  through decide, the AI's through aiPenaltyCall): the lineout five metres
 *  out, and the maul, the strike off the top or the peel. */
export function kickToCorner(state: GameState, ctx: LiveCtx, mine: SideCtx, opp: SideCtx, min: number): string {
  const s0 = mine.score, up0 = upOf(ctx, mine)
  // THE MAUL IS A SET-PIECE CONTEST, so it reads the set piece: your lineout
  // AND your pack against their defence AND their breakdown. It used to read
  // one unit against a defensive average that barely moves on the 1-20 scale,
  // so the corner never climbed out of the low thirties and the boot was the
  // right answer at every club in the game - measured at +2.1 points a match
  // over the corner at a strong club and +4.5 at a weak one. A decision the
  // engine stops the clock for should not have one answer.
  const drive = mine.units.lineout * 0.6 + mine.units.scrum * 0.4
  const stop = opp.units.defence * 0.5 + opp.units.breakdown * 0.5
  const pack = drive - stop
  const backs = mine.units.attack - opp.units.defence
  // less against a side that knows he goes to the corner (oppcoach.ts penReadCut)
  const cut = penReadCut(state, mine, opp, 'corner')
  const calls = cornerCalls(state, mine, opp)
  const play = cornerPlay(state, ctx, mine, min, pack, backs, calls)
  const was = ctx.tryFrom
  let out: string
  let msg: string
  if (play === 'top') [out, msg] = offTheTop(state, ctx, mine, opp, min, backs, cut, calls.strike)
  else if (play === 'peel') [out, msg] = peel(state, ctx, mine, opp, min, pack, backs, cut, calls.strike)
  else [out, msg] = maulDrive(state, ctx, mine, opp, min, pack, backs, cut)
  ctx.tryFrom = was
  SET_TAP.corner?.({ side: mine, up: up0, play, out, pts: mine.score - s0, min })
  return msg
}

/** a try from the corner, and what the manager is told: it stood, or the
 *  TMO took it away */
function cornerTry(state: GameState, ctx: LiveCtx, mine: SideCtx, min: number, from: TryFrom, touchKey: string,
  line?: string, scorer?: Player | null, v?: Record<string, string | number>): [string, string] {
  const t0 = mine.tries
  ctx.tryFrom = from
  scoreTry(state, ctx, mine, min, line, scorer, v)
  ctx.tryFrom = null
  return mine.tries > t0 ? ['try', t(touchKey)] : ['tmo', t('touch.cornerRuledOut')]
}

/** The maul. HELD UP OVER THE LINE (1.9.1, owner: "occasionally it should
 *  be held up and no try scored ... Especially in close games towards the
 *  end"). 1.9.1 to 1.9.20 held up 34% of all mauls: one in ten that got over,
 *  and half of every one that did not, so a failed drive was a coin flip
 *  between held up and another penalty. Now (owner, 11 Dec: "3 in 12") about
 *  a quarter are held up over the line, a few more late in a close game (30%,
 *  the drama the owner asked for in 1.9.1, kept modest); one in eight is pulled down for
 *  another penalty; and the rest stall short, where the referee calls "use
 *  it" and the ball goes to the backs five metres out (useIt). One draw for
 *  the drive, as before, and one for the phase after it. */
// riskier (owner, 11 Dec 20:24: "Yeah a bit riskier"): the drive's base try
// chance 0.26 to 0.22, so the corner sits a little behind a shot at goal
const MAUL_HELD = 0.25, MAUL_HELD_CLOSE = 0.3, MAUL_PEN = 0.12
function maulDrive(state: GameState, ctx: LiveCtx, mine: SideCtx, opp: SideCtx, min: number, pack: number, backs: number, cut: number): [string, string] {
  const rng = ctx.rng
  const pTry = clamp(0.22 + pack * 0.03 - cut, 0.1, 0.55)
  const close = min >= 65 && Math.abs(mine.score - opp.score) <= 7
  const pHeld = Math.min(1 - pTry, close ? MAUL_HELD_CLOSE : MAUL_HELD)
  const pPen = Math.min(1 - pTry - pHeld, MAUL_PEN)
  pushLine(state, ctx, min, 'SUB', mine, 'comm.maulToCorner')
  const r = rng()
  if (r < pTry) {
    const forwards = mine.lineup.slice(0, 8)
      .map(id => id != null ? state.players[id] : null)
      .filter((p): p is Player => !!p && mine.onPitch.has(p.id))
    const scorer = forwards.length ? forwards[Math.floor(rng() * forwards.length)] : null
    return cornerTry(state, ctx, mine, min + 1, 'maul', 'touch.maulDelivers', scorer ? 'comm.tryMaulRumbles' : undefined, scorer, scorer ? { player: scorer.name } : undefined)
  }
  if (r < pTry + pHeld) {
    heldUpMaul(state, ctx, mine, opp, min + 1)
    return ['heldup', t('touch.gambleEmpty')]
  }
  if (r < pTry + pHeld + pPen) {
    mine.poss += 1.2
    pushLine(state, ctx, min + 1, 'SUB', mine, 'comm.maulRepelledPenalty')
    // the line says they gave away another penalty, so the count has it
    concedePenalty(state, ctx, opp, min + 1, null)
    return ['pen', t('touch.pinnedNoPoints')]
  }
  return useIt(state, ctx, mine, opp, min + 1, backs, cut)
}

/** "USE IT" (1.9.21, owner: "if it is going to be held up it still gets
 *  passed out"). The maul stops short, the referee calls use it, and the
 *  scrum-half takes it away to the backs five metres out: a phase attack
 *  with a real chance, read off their backs against that defence. It can be
 *  finished, held up (rarely), knocked on or turned over, or end in another
 *  penalty. One draw. */
function useIt(state: GameState, ctx: LiveCtx, mine: SideCtx, opp: SideCtx, min: number, backs: number, cut: number): [string, string] {
  const rng = ctx.rng
  const team = teamShort(state, mine.teamId), oppT = teamShort(state, opp.teamId)
  mine.poss += 0.8
  pushLine(state, ctx, min, 'SUB', mine, said(ctx, USE_IT), { team, opp: oppT })
  const pT = clamp(0.26 + backs * 0.03 - cut * 0.5, 0.1, 0.45)
  let r = rng()
  // THE GOAL-LINE SIEGE (2.0.0, siege.ts): five metres out, the use-it is
  // where a siege starts. The same roll, shared out so the tries expected
  // are pT either way; the rest of the roll keeps its old endings in their
  // old proportions. Off: exactly as before.
  const sp = siegePlan(ctx, mine, opp, min, pT, 'useit')
  if (sp) {
    if (r >= sp.d && r < sp.d + sp.s) {
      const sg = runSiege(state, ctx, mine, opp, min, 'useit', false)
      if (sg.out === 'try') {
        const [o, m] = cornerTry(state, ctx, mine, sg.at, 'siege', 'touch.useItDelivers', sg.line, sg.scorer, sg.v)
        return [o === 'try' ? 'useit-try' : 'useit-tmo', m]
      }
      if (sg.out === 'pen') {
        concedePenalty(state, ctx, opp, sg.at, null)
        return ['useit-pen', t('touch.pinnedNoPoints')]
      }
      return [sg.out === 'heldup' ? 'useit-heldup' : 'useit-lost', t('touch.useItNothing')]
    }
    if (r >= sp.d) {
      // past the siege's share: the old endings that were not a try, in their old shares
      const u = (r - sp.d - sp.s) / Math.max(1e-9, 1 - sp.d - sp.s)
      r = pT + u * (1 - pT)
    } else r = 0
  }
  if (r < pT) {
    const [o, m] = cornerTry(state, ctx, mine, min, 'useit', 'touch.useItDelivers')
    return [o === 'try' ? 'useit-try' : 'useit-tmo', m]
  }
  if (r < pT + 0.04) {
    heldUpOver(state, ctx, mine, opp, min, incRng(ctx, min, mine, 0x55534549))
    return ['useit-heldup', t('touch.useItNothing')]
  }
  if (r < pT + 0.14) {
    mine.poss += 0.4
    pushLine(state, ctx, min, 'SUB', opp, said(ctx, USE_IT_PEN), { team: oppT, opp: team })
    concedePenalty(state, ctx, opp, min, null)
    return ['useit-pen', t('touch.pinnedNoPoints')]
  }
  pushLine(state, ctx, min, 'SUB', opp, said(ctx, USE_IT_LOST), { team: oppT, opp: team })
  backTowards(ctx, mine, 15)
  mine.pressure = clamp(mine.pressure * 0.7, 0, 100)
  return ['useit-lost', t('touch.useItNothing')]
}
const USE_IT = ['comm.maulUseIt1', 'comm.maulUseIt2', 'comm.maulUseIt3']
const USE_IT_LOST = ['comm.useItLost1', 'comm.useItLost2', 'comm.useItLost3']
const USE_IT_PEN = ['comm.useItPenalty1', 'comm.useItPenalty2']

/** OFF THE TOP (1.9.21): the jumper tips it straight down to the 9 and the
 *  backs strike from the five-metre lineout, the playbook's lineout strike
 *  when it has one. A backs' try chance, read off their attack against that
 *  defence and the strike's own worth (moveEdge, as the tap's play is). */
function offTheTop(state: GameState, ctx: LiveCtx, mine: SideCtx, opp: SideCtx, min: number, backs: number, cut: number,
  strike: MoveInPlay | null): [string, string] {
  const rng = ctx.rng
  const team = teamShort(state, mine.teamId), oppT = teamShort(state, opp.teamId)
  const id = strike?.id ?? 'mv_strike13'
  pushLine(state, ctx, min, 'SUB', mine, said(ctx, TOP_CALL), { team, opp: oppT, move_k: sayKey(id) })
  const pT = clamp(0.32 + backs * 0.035 + (strike ? strike.gain * TAP_PLAY_W : 0) - cut, 0.1, 0.55)
  const r = rng()
  if (r < pT) {
    const backsOn = mine.lineup.slice(9, 15)
      .map(x => x != null ? state.players[x] : null)
      .filter((p): p is Player => !!p && mine.onPitch.has(p.id))
    const scorer = backsOn.length ? backsOn[Math.floor(rng() * backsOn.length)] : null
    if (!scorer) return cornerTry(state, ctx, mine, min + 1, 'top', 'touch.topDelivers')
    // the line carries the move it was (move_k) and that it came off a
    // lineout five metres out (near), so the clip plays the strike from there
    return cornerTry(state, ctx, mine, min + 1, 'top', 'touch.topDelivers', `comm.moveTryLoTop${1 + ((min + scorer.id) % 3)}`, scorer,
      { player: scorer.name, team, move_k: sayKey(id), near: 1 })
  }
  if (r < pT + 0.03) {
    heldUpOver(state, ctx, mine, opp, min + 1, incRng(ctx, min, mine, 0x544f5048))
    return ['heldup', t('touch.gambleEmpty')]
  }
  if (r < pT + 0.13) {
    mine.poss += 0.6
    pushLine(state, ctx, min + 1, 'SUB', opp, said(ctx, TOP_PEN), { team: oppT, opp: team })
    concedePenalty(state, ctx, opp, min + 1, null)
    return ['pen', t('touch.pinnedNoPoints')]
  }
  pushLine(state, ctx, min + 1, 'SUB', opp, said(ctx, TOP_LOST), { team: oppT, opp: team })
  backTowards(ctx, mine, 15)
  mine.pressure = clamp(mine.pressure * 0.7, 0, 100)
  return ['lost', t('touch.cornerNothing')]
}
const TOP_CALL = ['comm.cornerTop1', 'comm.cornerTop2', 'comm.cornerTop3']
const TOP_LOST = ['comm.topLost1', 'comm.topLost2', 'comm.topLost3']
const TOP_PEN = ['comm.topPenalty1', 'comm.topPenalty2']

/** THE PEEL (1.9.21): the maul sets, and the hooker or a back-rower comes
 *  round the back of it and goes for the line, the blind wing on his
 *  shoulder. Read off the pack and the backs both. */
function peel(state: GameState, ctx: LiveCtx, mine: SideCtx, opp: SideCtx, min: number, pack: number, backs: number, cut: number,
  strike: MoveInPlay | null): [string, string] {
  const rng = ctx.rng
  const team = teamShort(state, mine.teamId), oppT = teamShort(state, opp.teamId)
  pushLine(state, ctx, min, 'SUB', mine, said(ctx, PEEL_CALL), { team, opp: oppT })
  const pT = clamp(0.3 + pack * 0.02 + backs * 0.015 + (strike?.id === 'mv_peel' ? strike.gain * TAP_PLAY_W : 0) - cut, 0.12, 0.55)
  const r = rng()
  if (r < pT) {
    const men = [1, 5, 6, 7, 13].map(i => inShirt(state, mine, i)).filter((p): p is Player => !!p)
    const scorer = men.length ? men[Math.floor(rng() * men.length)] : null
    if (!scorer) return cornerTry(state, ctx, mine, min + 1, 'peel', 'touch.peelDelivers')
    return cornerTry(state, ctx, mine, min + 1, 'peel', 'touch.peelDelivers', `comm.tryPeel${1 + ((min + scorer.id) % 3)}`, scorer,
      { player: scorer.name, team })
  }
  if (r < pT + 0.1) {
    heldUpMaul(state, ctx, mine, opp, min + 1)
    return ['heldup', t('touch.gambleEmpty')]
  }
  if (r < pT + 0.22) {
    mine.poss += 1
    pushLine(state, ctx, min + 1, 'SUB', mine, 'comm.maulRepelledPenalty')
    concedePenalty(state, ctx, opp, min + 1, null)
    return ['pen', t('touch.pinnedNoPoints')]
  }
  pushLine(state, ctx, min + 1, 'SUB', opp, said(ctx, PEEL_STOPPED), { team: oppT, opp: team })
  backTowards(ctx, mine, 8)
  mine.pressure = clamp(mine.pressure * 0.75, 0, 100)
  return ['lost', t('touch.cornerNothing')]
}
const PEEL_CALL = ['comm.cornerPeel1', 'comm.cornerPeel2', 'comm.cornerPeel3']
const PEEL_STOPPED = ['comm.peelStopped1', 'comm.peelStopped2']

/** A maul driven over and held up: no try, and since 2022 the restart is the
 *  defenders' goal-line drop-out, which clears them up the field (the open
 *  play held-up does the same, heldUpOver). The line was "win the scrum",
 *  the law as it stood before. */
function heldUpMaul(state: GameState, ctx: LiveCtx, mine: SideCtx, opp: SideCtx, min: number) {
  pushLine(state, ctx, min, 'SUB', opp, 'comm.maulHeldUp', { team: teamShort(state, opp.teamId) })
  backTowards(ctx, mine, 45)
  mine.pressure = clamp(mine.pressure * 0.6, 0, 100)
  opp.pressure = clamp(opp.pressure + 15, 0, 100)
}

/**
 * ---- HELD UP, AND THE GOAL-LINE DROP-OUT (items 19, 27) ----
 *
 * Over the line and the ball never touches the grass: a body underneath it,
 * an arm in the way. Since the 2022 law it restarts with a drop-out from the
 * defending side's own goal line, so being held up is a real defensive win:
 * the attack had the ball five metres out and now receives it near halfway.
 * Open play (incidents.ts heldUpTick) and the backs off the corner share it;
 * `r` is the caller's own incident dice, for who carried and who stopped it.
 */
export function heldUpOver(state: GameState, ctx: LiveCtx, side: SideCtx, opp: SideCtx, min: number, r: Rng) {
  const carrier = manFor(r, onField(state, side), { N8: 2, FL: 2, LK: 1.5, HK: 2, LP: 1, TP: 1, CE: 1.2, WG: 1 })
  const stopper = manFor(r, onField(state, opp), { FL: 2, N8: 2, LK: 1.5, CE: 1.2, SH: 1, WG: 1, FB: 1 })
  if (stopper) opp.ratings.set(stopper.id, (opp.ratings.get(stopper.id) ?? 6) + 0.15)
  pushLine(state, ctx, min, 'SUB', opp, `comm.heldUp${1 + (min % 3)}`, {
    team: teamShort(state, opp.teamId), opp: teamShort(state, side.teamId),
    player: stopper?.name ?? teamShort(state, opp.teamId), carrier: carrier?.name ?? teamShort(state, side.teamId),
  }, stopper?.id)
  pushLine(state, ctx, min, 'SUB', opp, `comm.gldo${1 + (min % 2)}`, { team: teamShort(state, opp.teamId) })
  backTowards(ctx, side, 45)
  side.pressure = clamp(side.pressure * 0.6, 0, 100)
  opp.pressure = clamp(opp.pressure + 15, 0, 100)
}

/** The quick tap, for whichever side has the penalty. */
/** the share of the ground a failed tap keeps (the rest goes back toward
 *  halfway); an object so decisionprobe can play 1.9.20's rule (1) */
export const TAP_FAIL = { keep: 0.6 }

export function tapAndGo(state: GameState, ctx: LiveCtx, mine: SideCtx, opp: SideCtx, min: number): string {
  const rng = ctx.rng
  // TAP AND GO READS THE PLACE AND THE MATCHUP (1.8.0, optionsprobe). It
  // scored 17% of the time from anywhere against anyone, 1.01 points a call
  // from twenty metres against 2.47 for the posts, so "always tap" gave away
  // seven points a match. Close in with an attack that has the beating of
  // their defence it is now a real rival to the posts; from forty metres out
  // it is still a punt, which is rugby.
  //
  // AND IT IS RUN AS THE PLAYBOOK'S PENALTY PLAY (round 6). The play in the
  // penalty slot moves the chance by what it is worth with these men against
  // this defence (moveEdge, the same reckoning as any called move: drilled,
  // fitted, matched, and a misfire when undrilled), and a try it makes is
  // named for it. No play is the tap as it always was. Read off the side,
  // never a draw: the one roll below is the one there always was.
  mine.poss += 1.4
  const toLine = mine === ctx.home ? 100 - ctx.field : ctx.field
  const pen = penPlay(state, mine, opp)
  const pTap = clamp(0.42 - toLine * 0.006 + (mine.units.attack - opp.units.defence) * 0.03 + (pen ? pen.gain * TAP_PLAY_W : 0) - penReadCut(state, mine, opp, 'tap'), 0.10, 0.55)
  const r = rng()
  // THE GOAL-LINE SIEGE (2.0.0, siege.ts): a tap five metres out is a siege
  // on a share of the same roll, the tries expected the same either way
  const sp = toLine <= SIEGE.tapTo ? siegePlan(ctx, mine, opp, min, pTap, 'tap') : null
  if (sp && r >= sp.d && r < sp.d + sp.s) {
    const sg = runSiege(state, ctx, mine, opp, min, 'tap')
    if (sg.out === 'try') {
      ctx.tryFrom = 'siege'
      scoreTry(state, ctx, mine, sg.at, sg.line, sg.scorer, sg.v)
      ctx.tryFrom = null
      return t('touch.quickTapWorks')
    }
    if (sg.out === 'pen') concedePenalty(state, ctx, opp, sg.at, null)
    return t('touch.tempoLifted')
  }
  if (r < (sp ? sp.d : pTap)) {
    ctx.moveTry = pen ? { id: pen.id, launch: 'tap', maker: pen.maker?.id ?? null } : null
    ctx.tryFrom = 'tap'
    scoreTry(state, ctx, mine, min, undefined)
    ctx.moveTry = null
    ctx.tryFrom = null
    return t('touch.quickTapWorks')
  }
  pushLine(state, ctx, min, 'SUB', mine, 'comm.quickTapPhases', { team: teamShort(state, mine.teamId) })
  // AND A TAP THAT COMES TO NOTHING GIVES THE GROUND BACK (1.9.21, owner 11
  // Dec 23:53, "every call affects the results"; decisionprobe). The phases
  // end in a turnover or a clearance, so play goes back toward halfway as it
  // does after a kick at goal (kicking.ts, the restart). Before, a failed tap
  // left the side camped where the penalty was given, and tapping every
  // penalty from forty metres was worth as much over a match as the posts in
  // range, though the posts put more on the board call for call. No draw.
  ctx.field = ctx.field * TAP_FAIL.keep + 50 * (1 - TAP_FAIL.keep)
  return t('touch.tempoLifted')
}

/** A penalty conceded: the count climbs, and when it reaches the referee's
 *  patience (and again at twice it) somebody takes ten in the bin for the
 *  team. One place for it, because the failed maul says "another penalty"
 *  too and used to leave the count, and so the warning and the bin, where
 *  they were (1.8.1). */
export function concedePenalty(state: GameState, ctx: LiveCtx, opp: SideCtx, min: number, name?: null) {
  opp.consPens += 1
  const binAt = refFor(ctx.fx.id).patience
  // WHAT IT WAS FOR, AND THE WORD WITH THE CAPTAIN (1.8.16): words only, on
  // crng. `null` from a caller whose own line already says what it was.
  if (name !== null) describeOffence(state, ctx, opp, opp === ctx.home ? ctx.away : ctx.home)
  describeWarning(state, ctx, opp, binAt)
  if ((opp.consPens === binAt || opp.consPens === binAt * 2) && opp.onPitch.size > 13) {
    // never the man already back from the bin (see giveYellow)
    const ps = [...opp.onPitch].map(id => state.players[id]).filter(x => x && !opp.yellowUntil.has(x.id))
    if (ps.length) {
      const p = wpick(ctx.rng, ps, ps.map(x => x.a.agg))
      opp.yellowUntil.set(p.id, binUntil(ctx, min))
      opp.onPitch.delete(p.id)
      opp.binned.add(p.id)
      if (cardOnRecord(state, ctx, opp)) p.stats.yc += 1
      opp.ratings.set(p.id, (opp.ratings.get(p.id) ?? 6) - 0.7)
      pushLine(state, ctx, min, 'YC', opp, 'comm.ycRepeated',
        { n: opp.consPens, team: teamShort(state, opp.teamId), player: p.name }, p.id)
      checkFrontRow(state, ctx, opp, min, p, 'yellow')
      fieldChanged(state, ctx, opp, min)
    }
  }
}
