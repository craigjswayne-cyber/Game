// One tick of play (simTick) and the constants that tune it. Split out of
// matchEngine.ts.
import { brittleF } from '../formtraits'
import type { GameState } from '../model'
import { genderOf } from '../gender'
import { zoneAt, zonePlan } from '../tactics'
import { facLevel, inRedZone, logInjury } from '../model'
import { resolveContest } from '../contest'
import { tIn } from '../i18n'
import { clamp, wpick } from '../rng'
import { moveHash } from '../moves'
import { MATCH_K, styleTerr, styleTick, TURN_BASE, TURN_M } from '../styles'
import { injuryF, styleWx } from '../conditions'
import { teamShort } from './selection'
import { refFor } from './referee'
import { backTowards, describeDefence, describeMoveCall, describeMoveOutcome, describePlay, describeState, dropPhaseLine, describeStyle, describeTurnover, moveInPlay, moveTryOf, styleSalt, upOf } from './commentary'
import { dropChance, dropGoalAttempt, kicksFromHand } from './kickplay'
import { aiPenaltyCall, concedePenalty, kickToCorner, resolveDecision, scoreTry, tapAndGo } from './scoring'
import { aiAutoSubs, applyFinishers, benchTank, checkFrontRow, frontRowCoverEnds, injuryCoverFor, liveFrontRowCover, pickBenchSub, sendOnForInjury } from './subs'
import { describeDay } from './day'
import { CARD_SHARE, MAN_DOWN, cardCause } from './discipline'
import { SP_PEN_W, breakawayTick, cynicalIncident, heldUpTick, interceptTick, reversedPenalty, scuffleTick, setPieceContest, setPieceTick, tmoFoulTick, waterBreak } from './incidents'
import { pickInjury } from './injuries'
import { TACKLE_LINES, cameOn, countTackles, fieldChanged } from './field'
import { BREAK_P, type SideCtx, evOf, evTick, layer, cardOnRecord, markBan, zoneIdx } from './side'
import { lastTenCall, tenseLine } from './tension'
import { FLAVOR, FLAVOR_DERBY, FLAVOR_FUN, FLAVOR_GRASSROOTS, FLAVOR_PACIFIC, FLAVOR_WET, FLAVOR_WIND, SCRUM_CONTEST_FLAV, TIRED_LINES } from './lines'
import { type LiveCtx, binUntil, pushLine, snapMomo, styledKick } from './live'
import { drainEnergy, sideEnergy } from './energy'
import { takePenaltyShot, penWide } from './kicking'
import { skyTick, windPush, skyInjury } from './sky'
import { WX_TUNE, wxTuned } from './wxtune'
import { SIEGE, runSiege, siegeOn, siegePlan } from './siege'

/** Base try chance per tick at ratio 1. Was a flat 0.115 for the whole match;
 *  the last-quarter surge in simTick spends the difference, so the season's
 *  scoring totals stay on the measured band while the tries move later. */
/**
 * REBASED for territory (v1.8.0), from 0.108.
 *
 * pTry is TRY_BASE times a ratio raised to 2.6, and field position multiplies
 * that ratio - up for the side with the position, down for the side without.
 * Those two are exact reciprocals, so the RATIO's mean is untouched, but the
 * 2.6 is convex: g^2.6 and g^-2.6 average to more than one, and the league
 * measured 56.2 points a game against 50.6 before the line existed. Rebased
 * a second time, 0.096 to 0.088, when the line was widened so that a tenth of
 * all rugby is played inside each 22 - a wider line means a bigger convex
 * term, and the league had drifted back up to 55.0.
 *
 * Same lesson, and the same fix, as the last-quarter fatigue term above - the
 * mechanism stays at full strength and the constant underneath it comes down
 * so the season's totals stay on the band.
 *
 * And a third time the other way, 0.0832 to 0.0895, when the TMO started
 * chalking tries off (scoreTry): about one in eighteen is disallowed, so a few
 * more are scored in the first place and the season lands where it was
 * (fingerprint.ts has the before-and-after).
 *
 * And 0.0895 to 0.0945 in 1.7.3, when ageing began turning an older side's
 * pace into tackling and handling (ageing.ts): every veteran back is a little
 * slower and every veteran tackler a little surer, so fewer tries were
 * scored until the constant moved (bandcheck pooled, tries a game: 6.40
 * before ageing, 6.38 after it with this constant; points 50.2 -> 50.3).
 *
 * And 0.0930 to 0.0843 in 1.8.0, for the charge-downs (kicksFromHand): about
 * 0.4 tries a match now come off a blocked kick, whoever is the better side,
 * so the tries the scoring roll hands out come down to leave the season's
 * total where it was. See scripts/fingerprint.ts for the before and after.
 *
 * And 0.0843 to 0.0815 later in 1.8.0, with the two-layer contest (E12),
 * whose extra variance had thinned home advantage below its band.
 */
// 0.0730 from 0.0815 (1.9.12): the trailing side's lift below adds tries at
// the bottom of the scoreboard, and this takes the same number back out of
// the middle, so the pooled rate stays where bandcheck holds it (6.5 a game).
// 0.0690 from 0.0730 (1.9.21), the TMO the other way again: it now rules out
// about 0.2 tries a match where it ruled out 0.44, and fewer attacks end held
// up, so the scoring roll hands out that many fewer and the pooled rate stays
// at 6.5 a game (bandcheck quick: 6.68 at 0.0730 with the change, 6.47 here).
// 0.0662 from 0.0690 (1.9.21, owner 11 Dec 23:35), and TRY_BASE now lives
// in STRENGTH.tryBase below, beside the strength curve it is paired with.
/** the trailing side's lift: from this many points down, rising to TRAIL_MAX
 *  over TRAIL_SPAN more (see the note under GARBAGE TIME in simTick) */
const TRAIL_FROM = 18
const TRAIL_SPAN = 30
const TRAIL_MAX = 0.9
/** a side still scoreless from this tick (four minutes each) plays for its
 *  first score: its try chance times NIL_LIFT */
const NIL_FROM_TICK = 9
const NIL_LIFT = 2.4
/** late in a match: how much an empty tank costs the side defending, and the side attacking */
const TIRED_DEF = 0.8, TIRED_ATT = 0.3
/** the strength a side keeps on an empty tank from the 56th minute (0.78 before it).
 *  0.6, then 0.55 once AI replacements brought their own quality instead of
 *  the starters' (creditprobe): a sub became a real trade for the AI too, the
 *  side that never changed was punished less, and the manager's whole bench
 *  fell to +0.43 points (subvalueprobe). At 0.55 it reads +0.91, four fresh
 *  men +1.09, and bandcheck holds every band (49.1 pts, 52.7% home). */
const LATE_FLOOR = 0.55
/** how hard the penalty count leans toward the defending side's half (1.7.4) */
const PEN_LEAN = 1.7
/** how hard a zone plan moves the line (1.8.0, see simTick): at 1 the kicking
 *  and own-half penalty changes had shrunk the gap between plans (advprobe:
 *  long vs play 0.5, drive vs spread 0.2); at 2 the gaps are 1.3 and 0.6 */
const ZONE_PULL = 2
/** how hard a style's kicking game moves the line (1.8.2, styles.ts): the
 *  push is a constant a tick, and the line's decay multiplies a constant by
 *  about 28, so this is small on purpose (see ZonePlan.terr) */
const STYLE_PULL = 1
/**
 * SQUAD STRENGTH COUNTS A LITTLE MORE (1.9.21, owner 11 Dec 23:35).
 *
 * Measured over 1,000 AI league matches in four worlds (scripts/favprobe.ts),
 * the side stronger by more than 1.5 (average ability of its best 23 fit
 * seniors) won only about two in three, a clearly stronger side away about
 * 62 to 69%; betting favourites in real rugby win about 75% (URC 2016-17
 * 74.8%, 2017-18 75.7%). The edge each phase is decided by is the attack
 * against the defence (att / def below), and before this it went into the
 * try chance at the same power as everything else in the ratio. `pow` raises
 * that edge, and only that edge: the home lean, a man in the bin and field
 * position are worth exactly what they were. Everything a unit carries moves
 * with it (the players, and the manager's tactics, talk, fitness and set
 * piece, which are all unit multipliers), so a decision is worth at least
 * what it was (scripts/decisionprobe.ts).
 *
 * A stronger edge means bigger wins as well as more of them, so the
 * garbage-time damp starts at a lead of 20 rather than 28 (`dampFrom`), which
 * keeps the routs where bandcheck holds them, and TRY_BASE comes down 4% for
 * the extra tries the steeper curve hands out (convex, as the territory term
 * above).
 *
 * THE STYLES' EDGE GROWS WITH IT (`sty`, owner 11 Dec 23:53: "every call
 * affects the results"). The attack against their defence (styles.ts
 * styleTick: the matchup, the fit of the men to the plan, the weather)
 * multiplies the try chance directly rather than through the units, so it did
 * not grow with the edge above while the dials a style sets did; picking the
 * attack that suits their defence fell from about 2.4 points a match to 1.2
 * (scripts/decisionprobe.ts). Raised to the same power it is worth what it
 * was or more (2.9).
 *
 * THE OWNER'S RULE, 12 DEC 09:23 ("team set up, tactics, strength, should be
 * key and then factors like weather, opposition tactics, referee should
 * impact the game and help cause upsets"). On 1.9.21 before it, 1,000 AI
 * matches: favourites won 73.3% but only 20% of games ended within 7. Now:
 *
 *   pow 2.8        the edge counts for more again (sty 1.9 for the styles'
 *                  try factor with it). Not higher: above about 2.5 to 3
 *                  resting a tired man and picking men in their positions
 *                  stopped being worth anything (decisionprobe), so the
 *                  favourites win about 68-70% now that the conditions below
 *                  explain part of what strength used to (favprobe)
 *   mgmt*, ease,   GAME MANAGEMENT from the 48th minute (tick 12): a side in
 *   chase          front by more than two plays for territory and the posts
 *                  (its try chance falls by up to `ease`, 50%, full at ten
 *                  up) and the side behind chases (up by up to `chase`, 60%).
 *                  Real second halves look like this. Kept moderate on
 *                  purpose: stronger management closes more games, but a
 *                  better call builds a lead and the lead is then managed
 *                  away, so every decision is worth less (decisionprobe)
 *   dampFrom 18    the garbage-time damp from a lead of 18
 *   wxLevel 0.45   a wet or windy day blunts the better side's edge (the
 *                  exponent loses up to 45% of itself): rain levels
 *   refLevel 0.6   so does a strict whistle (a stop-start game of penalties),
 *                  and a lenient one lets the better side run (half as much).
 *                  0.33 to 0.6 on 13 Dec, approved by the owner (07:14, "Yes
 *                  to 68%"): his 12 Dec 09:23 rule is that the referee helps
 *                  cause upsets, and at 0.33 the referee added +1.2 points of
 *                  upsets (se 0.8), not clearly above zero; at 0.6 +2.7 (se
 *                  0.8). The cost, accepted by the owner: favourites win about
 *                  68%, not 70-75 (favprobe's bands moved with it)
 *   hfa 1.03       a home edge on the ratio
 *   binTry 2.4     the gap a missing man leaves (see the sin bin below)
 *   fieldNoise 86  the dice on the line each tick, as it was (a hook)
 *   legsCap 1.11   the edge's power reads the legs' gap (eF ratio) only up
 *                  to 11% either way (13 Dec, fatiguecap): see the ratio.
 *                  tryBase 0.0570 to 0.0573 with it, the scoring the cap took
 *
 * The weather and the referee also decide which STYLE has the day
 * (styles.ts COND_K, refStyleF) and the underdog's plan counts for more
 * (MATCH_K.dog, begin.ts underdogPlan). favprobe measures what each of the
 * three adds to the upsets.
 *
 * An object so a probe can play the same matches with the 1.9.20 values
 * ({ pow: 1, dampFrom: 28, tryBase: 0.0690, sty: 1 }); the game never writes it.
 */
export const STRENGTH = { pow: 2.8, dampFrom: 18, tryBase: 0.0573, sty: 1.9, mgmtTick: 12, mgmtLead: 2, mgmtSpan: 8, ease: 0.5, chase: 0.6, wxLevel: 0.35, refLevel: 0.6, hfa: 1.03, binTry: 2.4, fieldNoise: 86, legsCap: 1.11 }

export function simTick(state: GameState, ctx: LiveCtx, tick: number) {
  const { rng, detail, derby, home, away } = ctx
  const min = tick * 4 + Math.floor(rng() * 4) + 1
  // the clock reaches this tick whether or not anybody writes a line in it
  // (1.8.0): a silent match used to stop its clock at its last written line,
  // so its sheet counted fewer minutes of scrums than the same match watched
  ctx.lastMin = Math.max(ctx.lastMin, Math.min(min, ctx.seg === 0 ? 40 : 80))
  const poss0: [number, number] = [home.poss, away.poss]

  // the bin empties: ten minutes served and the man comes back on, unless he
  // was replaced while he sat (his shirt no longer names him) or broke down
  for (const s of [home, away]) {
    if (!s.binned.size) continue
    for (const id of [...s.binned]) {
      if ((s.yellowUntil.get(id) ?? 0) > min) continue
      s.binned.delete(id)
      // Law 3: back from the bin to a shirt a front-row replacement wore
      const covered = frontRowCoverEnds(state, ctx, s, id, min)
      const p = state.players[id]
      if (!covered && p && !p.injury && s.lineup.slice(0, 15).includes(id)) {
        s.onPitch.add(id)
        // and the commentary says so (1.9.21, feedback of 8 Dec 2026: "you're
        // always 15 even with a card"): the ten minutes end on the ticker too.
        // Words only, no draw, and the minute is the tick's own.
        pushLine(state, ctx, min, 'SUB', s, 'comm.binBack', { player: p.name, team: teamShort(state, s.teamId) }, id)
      }
      // Law 3: the man who went off with a binned front-rower comes back with him
      if (s.lawOut && s.lawOut.binned === id) {
        const o = state.players[s.lawOut.id]
        if (o && !o.injury && s.lineup.slice(0, 15).includes(o.id)) { s.onPitch.add(o.id); s.short = Math.max(0, s.short - 1) }
        s.lawOut = null
      }
    }
    /**
     * HE SERVED HIS TEN AND DID NOT COME BACK.
     *
     * The two `else` cases above are silent: a man who broke down while he sat,
     * and a man whose shirt was given away while he sat to somebody who is not
     * on the pitch either. In both the side finishes a man light and NOTHING
     * was charging for it - binned no longer holds him, his yellowUntil has
     * expired so numF has stopped counting him, and short never heard of him.
     * Fourteen men, priced as fifteen, for the rest of the match.
     *
     * This is the same hole the uncovered-injury path had (the `side.short`
     * charge further down, and its comment), one door along, and it is found
     * the same way: journeyprobe reconciling heads on the pitch against the
     * men the card accounts for. It surfaced when TRY_BASE moved, which is all
     * a seeded probe can ever tell you - the bug was always there, and the
     * dice had simply not walked into it.
     *
     * Reconciled rather than special-cased, because `short` IS this number:
     * players the side had to do without, and not a card in anybody's record.
     */
    // `binned` IS the answer to "who is still sitting", and yellowUntil is not:
    // the loop above deletes a man from the set the moment his ten minutes are
    // up, so anyone left in it never came back. Reading the clock instead gets
    // the final whistle wrong in both directions.
    const accounted = 15 - s.sent - s.short - s.binned.size
    if (s.onPitch.size < accounted) s.short += accounted - s.onPitch.size
  }
  // the men back from the bin are timed from now, and the net for anything
  // else that changed since the last tick (see fieldChanged). The XV that
  // walks out for the first tick is the one that started, whatever the
  // manager did to the sheet before kick-off.
  for (const s of [home, away]) {
    s.starters ??= new Set(s.onPitch)
    fieldChanged(state, ctx, s, min)
    const acc = (s.setAcc ??= { scrum: 0, lineout: 0, breakdown: 0, n: 0 })
    acc.scrum += s.units.scrum; acc.lineout += s.units.lineout; acc.breakdown += s.units.breakdown; acc.n += 1
  }
  // THE SKY MOVES ON (2.0, sky.ts): rain, light, wind, mud and the rest,
  // before anything this tick is rolled
  skyTick(state, ctx, tick, min)
  // a sin-binned front-rower is back and the cover with him: the scrum is a
  // contest again, the levelling his card ordered taken back off both packs
  if (ctx.uncontested && ctx.uncontestedUndo && liveFrontRowCover(state, home) && liveFrontRowCover(state, away)) {
    layer(home, 'scrum', 1 / ctx.uncontestedUndo.home)
    layer(away, 'scrum', 1 / ctx.uncontestedUndo.away)
    ctx.uncontested = false
    ctx.uncontestedBy = undefined
    ctx.uncontestedUndo = null
    pushLine(state, ctx, min, 'SUB', null, 'comm.contestedAgain')
  }

  // The bench has been on since the hour mark: the closing quarter takes the
  // shape the 23 was picked for (F4).
  if (tick === 16) {
    applyFinishers(state, ctx, home, min)
    applyFinishers(state, ctx, away, min)
  }

  // the set piece first (1.9.0): what it gives this tick's scoring roll, and
  // the scrums the front rows packed down before they are tired by them
  setPieceContest(state, ctx, tick)
  drainEnergy(state, ctx, home)
  drainEnergy(state, ctx, away)

  // THE BENCH IS A TRAP, AND THIS BAND IS ONLY HALF THE REASON.
  //
  // An audit measured the inversion: over 77 paired fixtures one or two changes
  // gained about a point, three lost 0.6 and eight lost 2.5 - so the winning
  // play was to leave the bench sitting down, while aiAutoSubs empties it for
  // all 100 AI clubs. The cause is that freshness is capped at 22% of a unit's
  // score, which is less than the quality gap from a starter to a seventh
  // replacement, and MAX_SUBS went to eight without the reward widening.
  //
  // WIDENING THIS BAND WAS TRIED AND REVERTED. At 0.66 + 0.34 the Player of the
  // Month count fell from 18 to 11 across awardprobe's three careers and at
  // 0.72 + 0.28 to 14, against a floor of 15 - because the band changes who
  // survives cup rounds, which changes how many clubs clear the three-match
  // gate in a six-week window. A global multiplier on every unit in every match
  // is too blunt an instrument for a bench problem.
  //
  // THE TANK FLOOR IN mkSide WAS TRIED TOO, and reverted for its own reasons
  // (see there). So both levers that widen the freshness gap are known to break
  // something else that is measured, and NOTHING IN THE ENGINE IS CHANGED HERE:
  // the bench inversion is still real and still open.
  //
  // CLOSED IN 1.8.0 for the part that matters: the band is unchanged for the
  // first hour and steeper from the 56th minute (LATE_FLOOR, below), which
  // is where replacements come on. scripts/subvalueprobe.ts: four changes
  // +1.27 points over none, eight +1.32 (were about 0 and -0.4), and
  // awardprobe's Player of the Month floor holds.
  //
  // What was fixed is the part that was actively harmful - coachfix.ts was
  // telling managers to make all eight changes, which measures 2.5 points a
  // match worse than making none.
  //
  // The honest next step is not another multiplier. It is to make a
  // replacement's benefit LOCAL to the shirt he replaces - a fresh tighthead
  // against a spent one, priced on those two men - rather than a side-wide
  // average that every other system reads. Both attempts here failed because a
  // side-wide energy term is load-bearing for ratings, cup progression and the
  // board's read of a season, none of which a bench fix should be deciding.
  // THE LAST QUARTER IS THE BENCH'S (1.8.0, owner: "subs should be
  // important"). The side-wide band above stays as it was for the first
  // hour - widening it everywhere was tried and reverted, see the note - and
  // from the 56th minute, where every replacement actually comes on, an
  // empty tank costs more: LATE_FLOOR at zero instead of 0.78.
  const eF = (s: SideCtx) => tick >= 14
    ? LATE_FLOOR + (1 - LATE_FLOOR) * (sideEnergy(s) / 100)
    : 0.78 + 0.22 * (sideEnergy(s) / 100)

  /**
   * ---- THE LINE MOVES (v1.8.0) ----
   *
   * One draw a tick. The better kicking game walks the game up the pitch, and
   * everything leaks back toward halfway because restarts, turnovers and the
   * simple fact of eighty minutes all pull it there - without that pull a
   * side with a marginally better boot would end every match camped on the
   * opposition line, which is not a rugby match, it is a slow ratchet.
   *
   * The noise is deliberately larger than the edge. Territory in rugby swings
   * on a single clearance or a single counter, and a field position that
   * crept predictably would make the boot a certainty rather than a bet.
   */
  /**
   * THE GAME PLAN FOR WHERE WE ARE (v1.8.0). Each side is in its own zone -
   * home's own 22 IS away's opposition 22 - so both are read, and each side's
   * plan pushes the line away from its own posts. A side kicking its exits
   * long and a side running them both get what they asked for, in opposite
   * directions, and the net is the tug of war it should be.
   */
  const planOf = (s: SideCtx) => {
    const up = s === home ? ctx.field : 100 - ctx.field
    const z = zoneAt(up)
    return zonePlan(z, state.clubs[s.teamId]?.tactic.zones?.[z])
  }
  // what each side sets out to do, read from where it is standing NOW
  const kickEdge = Math.log(home.units.kicking / Math.max(1, away.units.kicking))
  // and the styles' kicking games (1.8.2): a box-kick-and-chase side walks
  // the line up the pitch, as far as the other side's defence lets it
  const windy = ctx.weather === 'Wind'
  // the day and the whistle level the contest (STRENGTH.wxLevel, refLevel)
  const refStyle = refFor(ctx.fx.id).style
  const wxLevel = STRENGTH.wxLevel * Math.min(1, styleWx(ctx.weather, ctx.surface).wet + (windy ? 0.5 : 0))
  const level = wxLevel + STRENGTH.refLevel * (refStyle === 'strict' ? 1 : refStyle === 'lenient' ? -0.5 : 0)
  const styPush = (styleTerr(home.sty, away.sty, windy) - styleTerr(away.sty, home.sty, windy)) * STYLE_PULL
  const push = kickEdge * 7 + (rng() - 0.5) * STRENGTH.fieldNoise + (planOf(home).terr - planOf(away).terr) * ZONE_PULL + styPush + windPush(ctx)
  ctx.field = clamp(ctx.field * 0.965 + 50 * 0.035 + push, 4, 96)
  // AND READ AGAIN AFTER THE LINE HAS MOVED. The push above is what a side
  // does FROM where it was; the scoring roll below happens WHERE IT ENDED UP,
  // and the terr factor under it reads that same new position. Deriving the
  // plan once, before the move, meant an exit plan could be scoring tries
  // from the halfway line.
  const hp = planOf(home)
  const ap = planOf(away)
  // where the game is, in words (watched only, and no draw on rng)
  describeState(state, ctx, tick)
  // the day's form showing, a hot afternoon's water break, and a scuffle
  describeDay(state, ctx, tick)
  waterBreak(state, ctx, tick)
  scuffleTick(state, ctx, tick, min)

  // the try rate's lift with the tuned match rules (wxtune.ts tryLift): 1 without
  const tryLift = wxTuned(ctx) ? WX_TUNE.tryLift : 1
  for (const [side, opp, adv] of [[home, away, ctx.hfa], [away, home, 1]] as [SideCtx, SideCtx, number][]) {
    // THE SECOND LAYER (E12, contest.ts): this tick's phase is a contest
    // between men - a carrier into a tackler, a jackal at the ruck - drawn
    // from the main dice (four draws, always, watched or not) and centred
    // on the world's average collision, so it decides who wins the carries
    // the units have earned without moving the season's scoring
    const contest = resolveContest(side, opp, state.players, rng, side === home ? ctx.hfa : 1 / ctx.hfa)
    // the rugby this side plays in the tick, before what it comes to
    // the stats sheet's metres: a count, never a draw (stats.ts)
    if (contest) { side.carryM = (side.carryM ?? 0) + contest.metres; side.carryN = (side.carryN ?? 0) + 1 }
    describePlay(state, ctx, side, opp, contest)
    // THE CALLED MOVE (1.8.1, moves.ts): what this tick was launched from,
    // and the move called for it. Null for a side with no call there, which
    // leaves every number below exactly as it was.
    const mv = moveInPlay(state, ctx, side, opp, tick)
    if (mv) describeMoveCall(state, ctx, side, opp, mv)
    const mvTry = mv ? 1 + mv.gain : 1
    const mvPen = mv ? 1 + mv.gain * 0.5 : 1
    // THE STYLES (1.8.2, styles.ts): this side's attack into their defence,
    // the line breaks it makes, the gain line it wins and the turnovers it
    // risks. Exactly neutral for a side without a club. No draw.
    const st = styleTick(side.sty, opp.sty, {
      attSet: side.units.scrum + side.units.lineout, defSet: opp.units.scrum + opp.units.lineout,
      attack: side.units.attack, defence: opp.units.defence,
    }, styleWx(ctx.weather, ctx.surface), refFor(ctx.fx.id))
    // sure hands in the backs (habits.ts) hold on to more of it
    st.turnP *= side.handsF ?? 1
    side.fwdF = clamp(st.turnP / TURN_BASE, 0.5, 2)
    describeStyle(state, ctx, side, opp, st)
    const scores0 = side.score + opp.score
    // A MAN DOWN COSTS WHAT IT COSTS (1.8.16, coverage list item 35): at 7%
    // a man, a yellow card was worth 2.8 net points to the other side over
    // its ten minutes (incidentprobe), well short of the professional game's
    // figure of about five. MAN_DOWN is the share of the side's strength each
    // missing man takes.
    // Never below nothing: a side with eleven men missing (a squad of ten
    // that then loses men it cannot replace) read a negative strength, and
    // a negative ratio raised to a fractional power is NaN, which then sat
    // in possession and pressure for the rest of the match (audit, forced).
    const ownOff = [...side.yellowUntil.values()].filter(u => u > min).length + side.sent + side.short
    const oppOff = [...opp.yellowUntil.values()].filter(u => u > min).length + opp.sent + opp.short
    const numF = Math.max(0, 1 - MAN_DOWN.k * ownOff)
    const oppNumF = Math.max(0, 1 - MAN_DOWN.k * oppOff)
    // AND THE GAP IN THE LINE (1.9.21, owner 12 Dec: "the sin bin is too
    // mild"). The strength a missing man takes is in the ratio above; the
    // space he leaves is where the tries come from. A defence a man short
    // gives up STRENGTH.binTry more try chance for each missing man, and a
    // side a man short carries a little less threat (half that). Measured by
    // cardsprobe: a yellow's ten minutes cost the fourteen about 3.5 points,
    // the professional game's figure. No draw.
    const binF = (1 + STRENGTH.binTry * oppOff) / (1 + STRENGTH.binTry * 0.5 * ownOff)
    // the breakdown dials (1.7.3): your commitment protects your own ball, and
    // their contest attacks it - both exactly 1 when nobody has touched them
    const att = (side.units.attack * 0.55 + side.units.breakdown * 0.25 * (side.ruckSecure ?? 1) + side.units.scrum * 0.1 + side.units.lineout * 0.1) * eF(side)
    const def = (opp.units.defence * 0.7 + opp.units.breakdown * 0.3 * (opp.ruckContest ?? 1)) * eF(opp)
    /**
     * THE BOOT IS TERRITORY (audit 16D), AND TERRITORY IS NOW A PLACE (v1.8.0).
     *
     * This used to be the kicking ratio applied straight to the scoring
     * chance: a side with the better boot got a permanent invisible edge. It
     * is now the position that boot has WON - ctx.field above - and the
     * kicking ratio only moves the line.
     *
     * EXACTLY RECIPROCAL between the two sides, which is the property the
     * original was built around and the reason the world mean cannot move:
     * whatever this multiplies one side's chance by, it divides the other's
     * by the same. A line at halfway is 1.0 for both. At their 22 it is
     * about 1.29 for the side attacking and 0.78 for the side defending, and
     * camped on their line (the clamp at 96) 1.89 against 0.53, which through
     * the ratio's power of 2.6 is about five times the try chance before the
     * 0.42 cap: being pinned in your own 22 is not a small disadvantage, and
     * it was previously not a disadvantage at all.
     */
    const up = side === home ? ctx.field : 100 - ctx.field
    const terr = Math.pow(up / Math.max(1, 100 - up), 0.20)
    // what this side chose to do in the zone it is standing in
    const plan = side === home ? hp : ap
    /**
     * HOW WIDE THE PENALTY WINDOW IS, worked out ONCE (v1.8.0).
     *
     * The discipline a zone plan buys belongs to the side GIVING the penalty
     * away, which is the opposition here, so it reads their plan and not this
     * side's. And it is a `const` because the first cut scaled it inline in
     * the penalty branch and left the drop-goal branch below reading the raw
     * figure - which turned the gap between the two into drop-goal territory
     * and would have made a side playing for the corner kick five times as
     * many of them.
     */
    // WHERE PENALTIES ARE GIVEN AWAY (1.7.4). A side defending its own half
    // gives away more of them than one pressing in the other: that is where
    // the pressure is. Kicks at goal are now confined to the opposition half
    // (below), so the chance leans with territory - (up/50)^PEN_LEAN, 1 at
    // halfway - rather than sitting flat across the field.
    // THE SCRUM WINS PENALTIES (1.8.0, ladderprobe). A pack that goes
    // forward at the scrum is where a real side's penalties come from, and
    // here the scrum decided almost nothing: +4 scrummaging across a squad
    // was worth 0.06 points a match. So the side whose scrum is on top draws
    // more of them, bounded, and reciprocal between the two packs so the
    // world's count of penalties does not move.
    // 1.9.0: the scrum's penalties are the ones setPieceTick actually saw
    // given, won minus lost, so two equal packs are exactly neutral and the
    // side going forward draws the whistle. Replaces the old unit ratio.
    const scrumEdge = clamp(1 + SP_PEN_W * ((side.spPens ?? 0) - (opp.spPens ?? 0)), 0.65, 1.7)
    const penWindow = opp.penRisk * (side === home ? ap : hp).penF * Math.pow(up / 50, PEN_LEAN) * scrumEdge * (contest?.penF ?? 1) * mvPen * st.penF
    // THE WHISTLE LEVELS THE CRAFT, NOT THE LEGS (CI fix, 13 Dec). The edge's
    // power reads two things: the sides' craft (their units) and their legs
    // (eF, the tank). A strict referee's stop-start game blunts the better
    // side's craft, the owner's 12 Dec rule, but it does not make a tired
    // side fresh: at refLevel 0.6 a strict whistle took the edge's power on
    // the legs from 1.8 to 0.12, so under one referee in three the bench and
    // a rested XV counted for almost nothing (decisionprobe's rest 0.90 to
    // 0.29) and the last quarter closed up (auditprobe). The weather still
    // levels both: a heavy pitch is heavy for everyone's legs.
    // THE LEGS' EDGE IS CAPPED (fatiguecap, 13 Dec): with the whistle no
    // longer levelling the legs, a strict referee levelled a 75's craft
    // against a fresh 50 but let the full power of the tank gap through, and
    // fresh 50s beat 75s at 35% condition 38% of the time (limit 28, the
    // owner's 8 Dec "ability still decides"). The power term on the legs
    // now reads the gap only up to STRENGTH.legsCap (11% either way); the
    // plain ratio above it still carries the whole gap, so tired men still
    // cost (fatiguecap's fresh 75s v tired 75s, decisionprobe's rest).
    const legsRaw = eF(side) / Math.max(1e-6, eF(opp))
    const legs = clamp(legsRaw, 1 / STRENGTH.legsCap, STRENGTH.legsCap)
    const craft = att / Math.max(1, def) / legsRaw
    let ratio = ((att * adv * (side === home ? STRENGTH.hfa : 1) * numF * terr) / Math.max(1, def * oppNumF))
      * Math.pow(craft, STRENGTH.pow - 1 - STRENGTH.pow * level) * Math.pow(legs, STRENGTH.pow - 1 - STRENGTH.pow * wxLevel)
    if (derby) ratio = Math.pow(ratio, 0.72) // form book out the window
    else if (ctx.grudge) ratio = Math.pow(ratio, 0.85) // needle levels the contest
    side.poss += ratio
    // THE UNDERDOG'S PLAN (1.9.21, owner 12 Dec 09:23: upsets should come from
    // "opposition tactics", an underdog whose plan suits the matchup). The
    // matchup counts the same for both sides above; a plan that suits it is
    // worth more again to the weaker side, which has nothing else to win the
    // day with, in proportion to how much weaker it is. Nothing for the
    // stronger side, and nothing for a plan that does not suit. No draw.
    const dogPlan = st.m > 0 ? 1 + MATCH_K.k * MATCH_K.dog * st.m * clamp(Math.log(Math.max(1, def) / Math.max(1, att)) * 4, 0, 1) : 1
    let pTry = clamp(STRENGTH.tryBase * tryLift * Math.pow(ratio, 2.6) * (1 + (plan.tryF - 1) * (side.exec ?? 1)) * (contest?.tryF ?? 1) * mvTry * Math.pow(st.tryF, STRENGTH.sty) * dogPlan * binF * (side.spTryF ?? 1), 0.01, 0.42)
    // THE LAST QUARTER OPENS UP (audit 16D). Measured before this existed:
    // tries were dead flat across the 80 (11.6-14.0% per ten-minute bucket)
    // because both sides drain together and the mutual exhaustion cancels in
    // eF. Real rugby scores roughly a third of its tries after the hour -
    // tired defences miss first. So from tick 15 the shared fatigue itself
    // raises the try chance for BOTH sides; TRY_BASE is set below what the
    // old flat constant was so the season's totals stay on the band.
    if (tick >= 15) {
      /**
       * THE TIRED SIDE IS THE ONE DEFENDING (v1.8.0). This read the AVERAGE
       * of the two tanks, which quietly meant a side raised its own try
       * chance by exhausting itself - and the release audit's own words for
       * the mechanism are "tired defences miss first", not "tired attacks
       * score more". It survived because both sides drain together, so the
       * average and the opponent's figure are nearly the same number all
       * afternoon; it only parts company when the two diverge, which is
       * exactly the case 1.2d exists to test. Measured there: a side emptied
       * from the 68th minute outscored the same side rested, 36.1 to 35.0.
       *
       * In an ordinary match this changes almost nothing, for the same
       * reason it hid for so long.
       */
      const tired = 1 - sideEnergy(opp) / 100
      // AND A TIRED ATTACK GOES NOWHERE (1.8.0, owner: "if a team is tired
      // then they shouldn't score more they should be easier to score
      // against. Subs should be important"). Measured on the 1.2d scenario
      // over the last twelve minutes only, with the first 68 identical: an
      // emptied side already scored less (4.92 v 5.55) and conceded more
      // (3.86 v 3.13), but by too little to feel. The tired defence now
      // gives up to 80% more (was 50%) and a tired attack loses up to 30%,
      // so the bench is where a last quarter is won.
      const own = 1 - sideEnergy(side) / 100
      pTry = Math.min(0.42, pTry * (1 + Math.max(0, tired) * TIRED_DEF) * (1 - Math.max(0, own) * TIRED_ATT))
    }
    // GARBAGE TIME IS REAL (user, after a 106-3 win at a top club: "this would
    // be a tight game in real life - the scores feel well off at present").
    // Past five converted tries of lead nobody keeps the hammer down: the
    // fly-half kicks the corners, the bench gets its run, the skipper points
    // at the posts. The damp sits on the LEADING side's try chance only, so a
    // close game never feels it; the floor keeps a true mismatch a rout
    // rather than a cricket score. Same rng draws either way - the stream is
    // untouched, only the threshold the roll is compared against moves.
    // 1.8.0: the damp starts at 28 rather than 35 and bottoms lower. Territory
    // and the advantage law both add tries at the top of the range, and
    // blowprobe caught the result - two top clubs reached 63, past its stated
    // ceiling of 60 - while the median margin (15) and the 90th percentile
    // (31) had barely moved. A damp that only engages five converted tries in
    // is a damp that never sees the games it exists for.
    const lead = side.score - opp.score
    // 1.8.16: the damp steepens with the lead (power 1.4, floor 0.2). The
    // narrower execution factor made a strong side strong every week rather
    // than most weeks, and blowprobe's mismatch tail went from 34 to 49 in
    // 20,000 past 90. Below 28 up nothing changes; at 56 up the leading side
    // keeps 38% of its chance rather than 50%.
    // 1.9.21: from 20 up, not 28 (STRENGTH.dampFrom): with squad strength
    // counting more the strong side's leads grow, and this keeps the routs
    // on bandcheck's band and the margins where they were (favprobe)
    if (lead > STRENGTH.dampFrom) pTry *= Math.max(0.2, Math.pow(STRENGTH.dampFrom / lead, 1.4))
    // AND THE OTHER HALF OF GARBAGE TIME (1.9.12, owner's stats scan: a side
    // was held scoreless in 6% of league matches and to five points or fewer
    // in 13%, where the professional game manages about one nil in a
    // hundred). The damp above slows the side in front; nothing let the side
    // behind back in. Three scores down the winners empty the bench and stop
    // contesting the breakdown, and a side with nothing on the board in the
    // last fifty minutes plays for its first score and nothing else. Both lift
    // the trailing side's try chance only. The same draws either way: only
    // the threshold the roll is compared against moves, as above.
    if (lead < -TRAIL_FROM) pTry *= 1 + Math.min(TRAIL_MAX, (-lead - TRAIL_FROM) / TRAIL_SPAN)
    // GAME MANAGEMENT (1.9.21, STRENGTH above): the lead protected, the chase on.
    // Thresholds only, no draw.
    if (tick >= STRENGTH.mgmtTick && Math.abs(lead) > STRENGTH.mgmtLead) {
      const k = Math.min(1, (Math.abs(lead) - STRENGTH.mgmtLead) / STRENGTH.mgmtSpan)
      pTry *= lead > 0 ? 1 - STRENGTH.ease * k : 1 + STRENGTH.chase * k
    }
    if (side.score === 0 && tick >= NIL_FROM_TICK) pTry *= NIL_LIFT

    /**
     * PRESSURE (v1.7.0), read off this tick and never rolled for. It decays
     * toward the level this side's threat deserves - a team carving the
     * defence open sits high even between scores, a team pinned in its 22
     * sinks - and the things that actually happen below spike it on top. The
     * decay is what makes it read as MOMENTUM rather than as a stat: a spell
     * of pressure that comes to nothing bleeds away over the next few ticks,
     * the way it does when you are watching.
     */
    side.xTry = (side.xTry ?? 0) + pTry
    evTick(side, opp, pTry, up, mv, st, contest)
    // a line break, as the evidence counts one: the needle jumps (snapMomo)
    if (pTry >= BREAK_P) snapMomo(ctx, side, 0.6)
    const floor = clamp(pTry * 190, 4, 62)
    side.pressure = clamp(side.pressure * 0.72 + floor * 0.28, 0, 100)

    const r = rng()
    // THE GOAL-LINE SIEGE (2.0.0, release2 goalSiege, siege.ts). Camped on
    // their line, the tick's roll is shared out: a share of it is a siege,
    // played phase by phase on the incident dice, a share an ordinary try,
    // so the tries expected here are what pTry always said; the penalties a
    // siege gives the attack come out of the penalty window. Off, or not
    // close enough: the roll reads exactly as it always did.
    const sp = up >= SIEGE.up && siegeOn() ? siegePlan(ctx, side, opp, min, pTry, 'open', 1 - penWindow - dropChance(ctx, side, opp, up, tick)) : null
    const besieged = !!sp && r >= sp.d && r < sp.d + sp.s
    if (besieged) dropPhaseLine(ctx, side)
    const sg = besieged ? runSiege(state, ctx, side, opp, min, 'open') : null
    let kind: 'try' | 'pen' | 'drop' | 'none' | 'siege'
    if (sg) kind = sg.out === 'try' ? 'try' : sg.out === 'pen' ? 'pen' : 'siege'
    else {
      const tc = sp ? sp.d : pTry
      const pc = sp ? sp.d + sp.s + Math.max(0, penWindow - sp.pen) : pTry + penWindow
      kind = r < tc ? 'try' : r < pc ? 'pen' : r < pc + dropChance(ctx, side, opp, up, tick) ? 'drop' : 'none'
    }
    // nothing came of the tick for this side (the old `r >= pTry + penWindow`)
    const quiet = kind === 'drop' || kind === 'none'
    if (kind === 'try') {
      side.pressure = clamp(side.pressure + 42, 0, 100)
      opp.pressure = clamp(opp.pressure * 0.55, 0, 100)
      ctx.moveTry = sg ? null : moveTryOf(state, ctx, side, mv, tick)
      // what the try is put down to (EV_CAUSES, in that order)
      ctx.evWhy = ctx.moveTry ? 'move' : evOf(side).lastTurn >= tick - 1 ? 'turn' : pTry >= BREAK_P ? 'break' : 'phase'
      const tries0 = side.tries
      if (sg) {
        // the siege broken: its last carrier goes over, on its own words
        ctx.tryFrom = 'siege'
        scoreTry(state, ctx, side, sg.at, sg.line, sg.scorer, sg.v)
        ctx.tryFrom = null
      } else scoreTry(state, ctx, side, min)
      if (ctx.moveTry && side.tries > tries0) {
        const c = evOf(side).calls[ctx.moveTry.id]
        if (c) c[2] += 1
      }
      ctx.moveTry = null
      ctx.evWhy = null
    } else if (kind === 'pen') {
      // a penalty won is a side on the front foot, whatever it does with it
      side.pressure = clamp(side.pressure + 17, 0, 100)
      opp.pressure = clamp(opp.pressure * 0.86, 0, 100)
      // a kickable penalty: yours is a touchline decision, theirs is automatic.
      // THE REFEREE CAN CHANGE HIS MIND, AND A DEFENCE CAN KILL IT (1.8.16):
      // a reversed penalty is the other side's; a cynical one near the line
      // is a card, and within a few metres a penalty try. Either way the
      // advantage draw below is still taken, so the stream after it is where
      // it always was.
      const reversed = reversedPenalty(state, ctx, side, opp, min, tick)
      // (a siege's penalty line has already said what it was for)
      if (!reversed) concedePenalty(state, ctx, opp, min, sg ? null : undefined)
      const cyn = reversed ? null : cynicalIncident(state, ctx, side, opp, min, tick, up, pTry)
      /**
       * ---- ADVANTAGE (design review, v1.6.7) ----
       *
       * The arm goes out and the whistle stays down. Until now it did not:
       * a penalty was awarded and the game stopped dead, which is not how any
       * professional match is refereed and which quietly removed one of the
       * sport's most recognisable moments - the side that takes the space,
       * gets no reward, and hears "advantage over" with three points gone.
       *
       * Three outcomes, one draw:
       *
       *   a try under the advantage      the kick is irrelevant, they scored
       *   advantage over, nothing in it  ground was made, the penalty is gone
       *   back for the penalty           much the most common, and unchanged
       *
       * The try chance rides pTry, so a side already carving the defence open
       * is the side likeliest to make something of it, and the referee's own
       * `flow` governs how readily he waves it away: the same panel that makes
       * one afternoon a stop-start scrum-fest and another a loose one.
       *
       * The infringement still counts against the offending side whatever
       * happens next. Advantage does not pardon anything - the count climbs,
       * and if it has reached the referee's patience the card has already been
       * issued above, exactly as it would be at the next stoppage.
       */
      const advRoll = rng()
      // DELIBERATELY MODEST, because only KICKABLE penalties reach this code
      // (opp.penRisk is the kickable rate). Those are the ones a referee is
      // most careful to bring back, since three points are sitting there. At
      // a quarter of them the penalty mix collapsed from a fifth of the
      // world's points to a seventh; at an eighth it reads right, and the
      // moment is still on the ticker most weeks.
      const pAdvTry = Math.min(0.10, pTry * 0.42)
      const pAdvOver = 0.08 * refFor(ctx.fx.id).flow
      if (reversed || cyn === 'pt') {
        // nothing more to play for: the penalty went the other way, or the
        // seven points are already on the board
      } else if (advRoll < pAdvTry) {
        // they did not need the three: the arm was still out when they scored
        if (detail) pushLine(state, ctx, min, 'SUB', side, 'comm.advPlaying', { team: teamShort(state, side.teamId) })
        ctx.evWhy = 'pen'
        scoreTry(state, ctx, side, min)
        ctx.evWhy = null
      } else if (advRoll < pAdvTry + pAdvOver) {
        // ground made, nothing at the end of it, and the kick is gone with it
        if (detail) pushLine(state, ctx, min, 'SUB', side, 'comm.advOver', { team: teamShort(state, side.teamId) })
      } else if (up < 50) {
        // OUT OF RANGE: KICK FOR TOUCH (1.7.4, owner: "kicks at goal should be
        // limited to within the opposition teams halfway"). A penalty in your
        // own half is not a shot at goal, so nobody is asked and nobody lines
        // one up: the kicker finds touch and the lineout is further up the
        // field. How far is the boot's, with no draw on the stream.
        // the line first, so it is stamped where the penalty was given
        if (detail) pushLine(state, ctx, min, 'SUB', side, 'comm.penTouchOwnHalf', { team: teamShort(state, side.teamId) })
        // the throw is theirs: the next lineout line must not hand it to the
        // other side (owner's screenshot: Cape Town kicked to touch, and the
        // very next line had Northampton throwing in)
        ctx.touchThrow = { teamId: side.teamId, min }
        const gain = 14 + Math.min(12, side.units.kicking * 0.8)
        ctx.field = side === home ? clamp(ctx.field + gain, 4, 96) : clamp(ctx.field - gain, 4, 96)
      } else {
        // NO SCORE AND NO GROUND: he brings it back. This is the common case,
        // and from here the code below is exactly what it always was.
        //
        // A standing instruction answers the call for you (F3). Being asked
        // every time is the right default on a big screen and a nuisance on a
        // phone during a nine-penalty afternoon, so the choice is the manager's.
        const standing = state.clubs[side.teamId]?.tactic.penaltyCall ?? 'ask'
        if (side.isUser && !ctx.decision) {
          ctx.decision = { kind: 'penalty', min, fld: ctx.field, wide: penWide(ctx, side, min) }
          if (standing === 'ask') {
            // WATCHED OR NOT, THE CALL WAITS FOR THE END OF THE TICK (1.8.1).
            // A silent match used to kick at once while a watched one held
            // the call and let the rest of the tick draw first, so the same
            // match took its dice in a different order depending on whether
            // anybody was looking. Held here either way; with nobody to ask,
            // playSegment answers 'posts' where a skip would. Silent, the line
            // is not written but still moves the clock (pushLine).
            //
            // AND NOTHING IS SAID AFTER IT (1.9.13, player feedback: "improve
            // timing for penalties so no play happens till I decide the
            // penalty"). The rest of the tick still plays, for the dice, but
            // its lines used to follow the captain's look to the touchline, so
            // the ticker showed scrums, lineouts and even cards before the call
            // came up (6 asks in 6). The line is held and written once the tick
            // is over (stepTick, flushAsk): the last thing read before the call.
            ctx.askLine = { min, home: side === home }
          } else {
            // resolveDecision reads ctx.decision and works out the side itself,
            // so the instruction goes through exactly the path a tap would take.
            // THE STANDING CALL HOLDS ON AN INSTANT RESULT TOO (1.8.0): found
            // by scripts/optionsprobe.ts, where corner and tap had changed
            // nothing in a match nobody watched.
            resolveDecision(state, ctx, standing)
          }
        } else if (!side.isUser) {
          // THE AI MAKES THE CALL TOO (owner, 1.8.16: "they should also go to
          // the corner"). It used to kick every penalty at goal.
          const call = aiPenaltyCall(state, ctx, side, opp, min)
          if (call === 'posts') takePenaltyShot(state, ctx, side, min)
          else {
            const was = ctx.evWhy
            ctx.evWhy = 'pen'
            if (call === 'corner') kickToCorner(state, ctx, side, opp, min)
            else tapAndGo(state, ctx, side, opp, min)
            ctx.evWhy = was
          }
        } else {
          takePenaltyShot(state, ctx, side, min)
        }
      }
    } else if (kind === 'drop') {
      dropGoalAttempt(state, ctx, side, min, up)
    }

    // A MOVE THAT CAME TO NOTHING STILL MOVED THE BALL (moves.ts): one that
    // came off won the gain line and the ground with it; one that misfired
    // was caught behind it, and a risky one gives away more. No draw.
    if (mv && quiet && side.score + opp.score === scores0) {
      const m = mv.gain >= 0 ? mv.gain * 20 : mv.gain * 40 * mv.risk
      backTowards(ctx, side, -m)
      describeMoveOutcome(state, ctx, side, opp, mv)
    }

    // THE STYLE, WHEN THE TICK CAME TO NOTHING (1.8.2): a direct side still
    // won a little of the gain line, and any side can be turned over - an
    // offload that goes to ground, a flat pass picked off, a carrier held up
    // in the choke tackle. On a hash, never a draw, as the moves' ground is
    // (above): of the world, the fixture and the two sides as well as the
    // tick, because a fixture's id alone repeats from world to world (every
    // new career's first fixture is the same number) and the same ticks
    // would be turned over in all of them.
    if (quiet && side.score + opp.score === scores0 && side.sty && opp.sty) {
      if (st.ground) backTowards(ctx, side, -st.ground)
      if (moveHash(styleSalt(state, ctx), tick, side === home ? 3 : 4, 0x57) < st.turnP) {
        // where it was lost, for the evidence, before the line moves
        const z = zoneIdx(upOf(ctx, side))
        evOf(side).turnLost[z] += 1
        const eo = evOf(opp)
        eo.turnWon[2 - z] += 1
        eo.lastTurn = tick
        // the needle goes with the ball (1.9.21, live.ts snapMomo)
        snapMomo(ctx, opp, 0.7)
        backTowards(ctx, side, TURN_M)
        opp.styTurnWon = (opp.styTurnWon ?? 0) + 1
        side.styTurnLost = (side.styTurnLost ?? 0) + 1
        describeTurnover(state, ctx, side, opp, st)
      }
    }

    // THE AFTERNOON'S INCIDENTS (1.8.16), each on its own dice: when the
    // tick came to nothing, held up over the line close in or a pass picked
    // off further out; and whatever the tick was, the set piece's short arm,
    // the throw that is not straight, and the TMO calling back foul play
    // (with the siege on, held up close in is the siege's to give: sp)
    if (quiet && side.score + opp.score === scores0) {
      // (the breakaway from deep, 2.0.0 openTries, comes first: off, it never fires)
      if (sp || !heldUpTick(state, ctx, side, opp, min, tick, up)) { if (!breakawayTick(state, ctx, side, opp, min, tick, up)) interceptTick(state, ctx, side, opp, min, tick, up) }
    }
    setPieceTick(state, ctx, side, opp, min, tick)
    tmoFoulTick(state, ctx, side, opp, min, tick)

    // the kicks from hand this side puts in, and any that are charged down
    kicksFromHand(state, ctx, side, opp, min, tick)
    // and when nothing came of the tick, a word for the side that stopped it
    if (side.score + opp.score === scores0 && !sg) describeDefence(state, ctx, opp, side, contest)

    // a one-score Test going into its last ten says so, once (tension.ts)
    lastTenCall(state, ctx, min)
    // atmosphere lines for the live ticker
    if (detail && ctx.crng() < 0.3) {
      const ids = [...side.onPitch]
      const ps = ids.map(id => state.players[id]).filter(Boolean)
      if (ps.length) {
        const p = ps[Math.floor(ctx.crng() * ps.length)]
        const e = side.energy.get(p.id) ?? 70
        if (e < 22 && ctx.crng() < 0.5) {
          pushLine(state, ctx, min, 'SUB', side, TIRED_LINES[Math.floor(ctx.crng() * TIRED_LINES.length)], { player: p.name }, p.id)
        } else {
          const wet = ctx.weather === 'Rain' || ctx.weather === 'Snow'
          // a Test on a knife edge talks about the knife edge (tension.ts)
          const tense = tenseLine(state, ctx, side, opp, min)
          const pool = tense ? [tense]
            : ctx.crng() < 0.035 ? FLAVOR_FUN
            : derby && ctx.crng() < 0.3 ? FLAVOR_DERBY
            : ctx.fx.compId === 'natl1' && ctx.crng() < 0.3 ? FLAVOR_GRASSROOTS
            : ctx.fx.compId === 'pnc' && ctx.crng() < 0.3 ? FLAVOR_PACIFIC
            : wet && ctx.crng() < 0.3 ? FLAVOR_WET
            : ctx.weather === 'Wind' && ctx.crng() < 0.25 ? FLAVOR_WIND
            : FLAVOR
          let key = styledKick(pool[Math.floor(ctx.crng() * pool.length)], state.clubs[side.teamId]?.tactic.kickStyle)
          if (ctx.uncontested && SCRUM_CONTEST_FLAV.has(key)) key = FLAVOR[0]
          // a line that names a man for a hit names one the tackle count
          // already has making hits: it describes the count, it does not add
          // to it (it used to add one, so a watched match's sheet had more
          // tackles than the same match played silently)
          let who = p
          if (TACKLE_LINES.has(key)) {
            const hitters = ps.filter(q => (side.tackles?.get(q.id) ?? 0) > 0)
            if (hitters.length) who = hitters[Math.floor(ctx.crng() * hitters.length)]
            else key = FLAVOR[0]
          }
          pushLine(state, ctx, min, 'SUB', side, key,
            { player: who.name, team: teamShort(state, side.teamId) }, who.id)
        }
      }
    }

    // discipline - tired sides give away more
    const tiredCards = sideEnergy(side) < 35 ? 1.25 : 1
    // CARD_SHARE (1.8.16): the professional foul, the TMO's foul-play call
    // and the scuffle now give their own cards for their own reasons, so the
    // card that comes from nowhere comes a little less often
    if (rng() < side.cardRisk * tiredCards * CARD_SHARE) {
      const ids = [...side.onPitch]
      const ps = ids.map(id => state.players[id]).filter(Boolean)
      if (ps.length) {
        const p = wpick(rng, ps, ps.map(x => x.a.agg))
        // A RED CARD IS FOR THE MATCH (owner, 16 Sep 2026): the elite game is
        // trialling a twenty-minute replacement, and this engine keeps the
        // permanent sending-off by decision, not by omission (RED-CARD-01).
        if (rng() < 0.06) {
          side.sent += 1
          side.onPitch.delete(p.id)
          if (cardOnRecord(state, ctx, side)) p.stats.rc += 1
          p.bans += 2 + Math.floor(rng() * 2)
          markBan(state, p)
          side.ratings.set(p.id, (side.ratings.get(p.id) ?? 6) - 2)
          // what he did, then the card (1.9.21, discipline.ts cardCause)
          const rk = cardCause(state, ctx, side, opp, p, min, true)
          pushLine(state, ctx, min, 'RC', side, rk, { player: p.name, team: teamShort(state, side.teamId) }, p.id)
          checkFrontRow(state, ctx, side, min, p, 'red')
        } else if (side.onPitch.size > 13 && !side.yellowUntil.has(p.id)) {
          // NEVER BELOW THIRTEEN FOR A YELLOW (1.8.3): the repeated-penalty
          // bin has always stopped at thirteen on the pitch (concedePenalty)
          // and this one did not, so a side already two down could lose a
          // third. Same floor here; the draws above are taken either way, so
          // the stream does not move, only the card that is no longer shown.
          side.yellowUntil.set(p.id, binUntil(ctx, min))
          // he SITS the ten minutes: off the pitch pools, so a man in the bin
          // cannot score a try, take another card or pull an injury while he
          // sits (audit 16D). numF still charges the missing man's strength.
          side.onPitch.delete(p.id)
          side.binned.add(p.id)
          if (cardOnRecord(state, ctx, side)) p.stats.yc += 1
          side.ratings.set(p.id, (side.ratings.get(p.id) ?? 6) - 0.7)
          // and it says what he did, then what it was for (item 26; 1.9.21,
          // discipline.ts cardCause: never a card without a reason), words only
          const yk = cardCause(state, ctx, side, opp, p, min, false)
          pushLine(state, ctx, min, 'YC', side, yk, { player: p.name, team: teamShort(state, side.teamId) }, p.id)
          checkFrontRow(state, ctx, side, min, p, 'yellow')
        }
        fieldChanged(state, ctx, side, min)
      }
    }

    // injury - tired legs and rusty returners break down more.
    //
    // THE HOME SURFACE TERM IS GONE (v1.8.1). It read the pitch facility,
    // which is the TRAINING pitch now: a match is played at the ground, not
    // on the field the squad does its ruck work on, so a training pitch
    // cannot keep anybody on their feet on a Saturday. What it does keep
    // people on their feet through is TRAINING, and that is where the term
    // has moved to (season.ts, the Tuesday session).
    // CONTACT AND THE GROUND (conditions.ts injuryF): the carrying game and
    // the rush defence that meets it, on a hard pitch, take a bigger share of
    // the roll; centred on the world, so it shifts who is hurt more than how
    // many. The draw is the same draw; only what it is compared with moves.
    // (1.8.14: 0.043, from 0.036. Losing six first-choice men for nine weeks
    // moved the strongest club in France from 1.83rd to 2.0th: a big squad
    // shrugged off a crisis. A fifth more knocks makes depth a decision.
    // Same draw, a different threshold.)
    // (2.0: a visitor raised on grass, away on an artificial pitch, a tenth more)
    if (rng() < 0.043 * injuryF(side.sty, opp.sty, ctx.surface ?? 'hybrid') * skyInjury(ctx) * (ctx.awayArt && side === ctx.away ? 1.1 : 1) * (side.campInjF ?? 1)) {
      const ids = [...side.onPitch]
      const ps = ids.map(id => state.players[id]).filter(p => p && !p.injury)
      if (ps.length) {
        const w = ps.map(p => {
          const rustF = (p.rust ?? 0) > 0 ? 3.4 : 1
          const tiredF = (side.energy.get(p.id) ?? 70) < 25 ? 1.8 : 1
          const loadF = inRedZone(p) ? 1.5 : 1 // 1,300+ season minutes
          // a brittle man tired or rushed back is likelier to be the one
          // (formtraits.ts): it chooses who, the roll above decides how often
          return rustF * tiredF * loadF * brittleF(state.seed, p, tiredF > 1)
        })
        const p = wpick(rng, ps, w)
        const [dk, lo, hi] = pickInjury(rng, genderOf(state), p.real)
        let weeks = lo + Math.floor(rng() * (hi - lo + 1))
        if (weeks <= 1 && (p.rust ?? 0) === 0 && rng() < 0.55) {
          // a knock, not a casualty: he plays on with heavy legs
          side.energy.set(p.id, Math.max(5, (side.energy.get(p.id) ?? 70) - 28))
          pushLine(state, ctx, min, 'SUB', side, 'comm.heavyKnock', { player: p.name }, p.id)
        } else {
          if (p.clubId === state.userClubId) {
            // the physio and the recovery centre both shorten a lay-off
            const care = (state.staff?.physio ?? 0) * 0.12 + facLevel(state, 'recovery') * 0.03
            if (care > 0) weeks = Math.max(1, Math.round(weeks * (1 - care)))
          }
          p.injury = { desc: tIn('en', dk), dk, until: state.week + weeks, weeks }
          logInjury(p, { s: state.season, w: state.week, dk, weeks })
          side.onPitch.delete(p.id)
          pushLine(state, ctx, min, 'INJ', side, 'comm.injuryDown', {
            player: p.name, injury_k: dk,
            rush_k: (p.rust ?? 0) > 0 ? 'comm.injuryRushedBack' : 'common.nothing',
          }, p.id)
          // THE MANAGER PICKS (1.9.1). In a match he is watching, his own man
          // goes down and nobody comes on until he has chosen who (owner: "it
          // shouldnt be auto select - the player must select them ... the
          // game cant continue"). The engine used to send the assistant's
          // pick on at once and simulate the rest of the minute with him, so
          // the replacement was already running in the pitch animation
          // before the injury was ever on screen ("number 20 ... was already
          // in the animation before the notification"). Now the side plays
          // the rest of the tick a man short and the match waits (injWait)
          // for coverInjury. With nobody left who can come on, there is
          // nothing to choose and it goes on as it always has.
          if (ctx.manualInj && side.isUser && !ctx.assistantSubs && injuryCoverFor(state, side, p)) {
            side.short += 1
            ;(ctx.injWait ??= []).push({ home: side === ctx.home, hurtId: p.id, at: ctx.events.length - 1, min })
            fieldChanged(state, ctx, side, min)
            side.lastInj = { hurtId: p.id, coverId: null, upTo: ctx.events.length }
          } else {
            sendOnForInjury(state, ctx, side, p, min, null)
          }
        }
      }
    }

    // Head Injury Assessment: ~1 per 3 matches. Temporary sub while the
    // doctors work; 40% fail and the replacement becomes permanent.
    if (side.hia && ctx.tick >= side.hia.returnTick) {
      const { pid, subId, failed } = side.hia
      const p = state.players[pid]
      const sub = state.players[subId]
      if (p && sub) {
        if (failed) {
          const rtp = 2 + (((pid + ctx.tick) % 2)) // return-to-play: two or three weeks
          // desc + dk, like every other injury written in this file: desc is
          // the stored-English fallback, dk is what a French screen renders.
          // This line used to store the bare English string, so a failed HIA
          // was the one complaint on the Medical screen that ignored the
          // reader's language (release audit, 25 Aug).
          p.injury = { desc: tIn('en', 'injury.hiaFail'), dk: 'injury.hiaFail', until: state.week + rtp, weeks: rtp }
          logInjury(p, { s: state.season, w: state.week, dk: 'injury.hiaFail', weeks: rtp })
          const slot = side.lineup.indexOf(pid)
          const bSlot = side.lineup.indexOf(subId)
          if (slot >= 0 && slot < 15) { side.lineup[slot] = subId; if (bSlot >= 0) side.lineup[bSlot] = pid }
          pushLine(state, ctx, min, 'INJ', side, 'comm.hiaFailed', { player: p.name, sub: sub.name }, pid)
          checkFrontRow(state, ctx, side, min, p, 'hia')
        } else if (side.onPitch.has(subId)) {
          side.onPitch.delete(subId)
          side.onPitch.add(pid)
          // a temporary replacement, not a replaced man: he may come on again
          ;(side.hiaStood ??= new Set()).add(subId)
          pushLine(state, ctx, min, 'SUB', side, 'comm.hiaPassed', { player: p.name }, pid)
        } else if (side.binned.has(subId)) {
          // THE STAND-IN IS IN THE BIN. The side is a man down for the card
          // whoever the man is: the assessed man takes the rest of the ten
          // minutes' place (he comes on when the bin ends) and the stand-in
          // goes back to the bench. Swapping him straight on made sixteen
          // when the bin emptied (journeyprobe: 15 on and 1 binned at FT).
          side.binned.delete(subId)
          side.binned.add(pid)
          side.yellowUntil.set(pid, side.yellowUntil.get(subId) ?? min)
          ;(side.hiaStood ??= new Set()).add(subId)
          pushLine(state, ctx, min, 'SUB', side, 'comm.hiaPassed', { player: p.name }, pid)
        }
        // otherwise the stand-in has already gone (sent off, or hurt and
        // replaced himself): the place he held is spoken for, so the assessed
        // man stays on the bench rather than make a sixteenth
      }
      side.hia = undefined
      fieldChanged(state, ctx, side, min)
    }
    if (!side.hia && rng() < 0.0085) {
      // only a made-up player is ever led off for a head check (1.9.3,
      // owner): real people never carry a head-injury story in the game
      const ids = [...side.onPitch].filter(id => state.players[id] && !state.players[id].injury && !state.players[id].real)
      const p = ids.length ? state.players[ids[Math.floor(rng() * ids.length)]] : null
      const sub = p ? pickBenchSub(state, side, p.id) : null
      if (p && sub) {
        side.onPitch.delete(p.id)
        side.onPitch.add(sub.id)
        cameOn(side, sub.id, min)
        side.ratings.set(sub.id, 6)
        side.energy.set(sub.id, benchTank(sub))
        side.hia = { pid: p.id, subId: sub.id, failed: rng() < 0.4, returnTick: ctx.tick + 3 }
        // the smart mouthguard flags more of them than the eye does now
        // (item 56): which of the two lines is said is words only
        pushLine(state, ctx, min, 'INJ', side, ctx.detail && ctx.crng() < 0.4 ? 'comm.hiaMouthguard' : 'comm.hiaLedAway', { player: p.name, sub: sub.name }, p.id)
        fieldChanged(state, ctx, side, min)
        // the stoppage, written down for the sheet (the free swap reads it):
        // everything up to here is the stoppage, not the stand-in playing.
        // It lives on the assessment, not in lastInj: an injury in the same
        // tick keeps its own record and its own sheet
        side.hia.upTo = ctx.events.length
        side.hia.atTick = ctx.tick + 1
      }
    }

    // stupid moments - rugby's comedy reel, momentum goes the other way
    if (rng() < 0.006) {
      const ids = [...side.onPitch]
      const p = ids.length ? state.players[ids[Math.floor(rng() * ids.length)]] : null
      if (p) {
        const lines = ['comm.howler1', 'comm.howler2', 'comm.howler3', 'comm.howler4', 'comm.howler5']
        pushLine(state, ctx, min, 'SUB', side, lines[Math.floor(rng() * lines.length)], { player: p.name }, p.id)
        side.ratings.set(p.id, clamp((side.ratings.get(p.id) ?? 6) - 0.5, 1, 10))
        ctx.momo = clamp(ctx.momo + (side === home ? -0.3 : 0.3), -1, 1)
      }
    }

    aiAutoSubs(state, ctx, side, min)
  }

  // momentum needle: who owned the last few minutes
  const dh = home.poss - poss0[0]
  const da = away.poss - poss0[1]
  countTackles(state, ctx, tick, dh, da)
  ctx.momo = clamp(ctx.momo * 0.62 + (dh - da) * 0.55, -1, 1)
  // rolling possession history: each entry is the home share of one tick,
  // so the live 'LAST 10 MINUTES' graphic can average the recent window
  ;(ctx.momoHist ??= []).push(dh + da > 0 ? dh / (dh + da) : 0.5)
  // and the scoreboard at the end of it, for the lead changes (evidence.ts)
  ;(ctx.marginHist ??= []).push(home.score - away.score)
}
