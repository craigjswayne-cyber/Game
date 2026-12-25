import { R2 } from './release2'
import type { GameState, Player, PressItem, PressOption } from './model'
import { proBlocksMoney } from './prochallenge'
import { subjectVar } from './gender'
import {absWeek, careerRows, careerTable, SEASON_WEEKS, pledgeDue, fmtMoney, formGuide, logDecision, poss, weeksBetween100, stamp100 } from './model'
import { loanOut } from './loans'
import { academyCalls, acadCallLive, resolveAcadCall } from './acadcall'
import { resolveRoom, roomLive } from './room'
import { remember } from './memory'
import { dropSlotQuestion, offersFor, signOffer, slotSignable, type SlotId } from './commercial'
import { derbyName, isDerby } from './rivalries'
import { nationByCode, nationVars } from './nations'
import { applyResponse } from './authority'
import { settleTalk } from './talkback'
import { startRetrain } from './retrain'
import { applyMoodAnswer, moodRoom, settlePressMood, userResults, trailingRun } from './pressmood'
import { clamp, pick, type Rng, cmpStr } from './rng'
import { tIn, type Vars } from './i18n'
import { clubGamesPlayed, competitiveMatchIn } from './handshake'
import { OFFICE_OUTLET, isBoardroom, askedRecently, rememberAsk } from './office'
import { moveFans } from './fans'
import { boardAimNow } from './chairman'

// The office outlet and its ask memory live in office.ts (a leaf) so the
// office's conversation modules need not import media back.
export { OFFICE_OUTLET, isBoardroom } from './office'

const OUTLETS = [
  'The Rugby Chronicle', 'Oval Times', 'The Breakdown Podcast', 'Rugby World Weekly',
  'The Sunday Scrum', 'Lineout Live', 'The Egg Chasers Gazette', 'Front Row Daily',
]

/** How long an answered press question stays in the room. Two weeks: the
 *  owner's rule, and about as long as anyone remembers a quote for. */
export const PRESS_KEEP_WEEKS = 2

/** A question the press ask, as a key and the variables it needs.
 *
 *  The whole press room used to be built from English sentences: the question
 *  positionally, the answers as `label:`, the replies as `reaction:`. None of
 *  it was ever translated, and proseprobe's press check was looking for field
 *  names this file does not use, so it reported zero and nobody looked again.
 *
 *  A press item is SAVED and read back for weeks, so it stores keys the way
 *  news, match events and decisions already do: the stored English stays for
 *  saves written before this existed, and the screen renders the key. */
type Q = { k: string; v?: Vars }

function mk(state: GameState, q: Q, playerId: number | undefined, options: PressItem['options'], _rng: Rng, about?: number): PressItem {
  // THE OUTLET IS CHOSEN WITHOUT THE SHARED RNG (v1.2.2). It was pick(rng,
  // OUTLETS), one draw per candidate built - and most candidates are built
  // only to be discarded by the one-question-per-week draw. So every room
  // added to this file shifted the random stream of every seeded simulation
  // in the game, and the night ten rooms arrived two marginal balance
  // assertions in autopilotprobe moved with it. voice() already picks a
  // question's wording with zero stream footprint for exactly this reason;
  // the outlet follows the same rule. Deterministic on the week and the
  // question, so the same story still wears different mastheads.
  // A question about one match (its cards, its red card) wears the same masthead
  // whichever week it is asked in: keyed on the match, not the week (QA MAJ-1).
  // (pressFacts off: the week's key, as 1.9.22)
  let h = about != null && R2.pressFacts ? about * 37 + (playerId ?? 0) * 3 : state.season * 31 + state.week * 7 + (playerId ?? 0) * 3
  for (let i = 0; i < q.k.length; i++) h = (h * 33 + q.k.charCodeAt(i)) >>> 0
  return {
    id: state.nextId++,
    week: state.week,
    season: state.season,
    outlet: OUTLETS[h % OUTLETS.length],
    question: tIn('en', q.k, q.v),
    qk: q.k,
    qv: q.v,
    playerId,
    options,
    answered: false,
  }
}

/** One answer on a button, and what the room says back. Both are keys; both
 *  keep their English for an item that was saved before they were. */
const opt = (o: Omit<PressOption, 'label' | 'reaction'> & { lk: string; lv?: Vars; rk: string; rv?: Vars }): PressOption =>
  ({ ...o, label: tIn('en', o.lk, o.lv), reaction: tIn('en', o.rk, o.rv) })

/**
 * ---- WHAT A PRE-SEASON WEEK COSTS THIS CLUB ----
 *
 * The warm-weather camp cost a flat £400,000 and the sponsor's tour paid a flat
 * £600,000, at every club in the game. Bath's women in the Championship carry a
 * season budget of sixty-two thousand pounds, so the game was offering them a
 * training camp at six and a half times their entire budget and a sponsor deal
 * worth ten times it. Owner: "the initial money question feels way too much
 * money for a lower team."
 *
 * A share of the budget, floored so the smallest club is still offered a real
 * decision and capped so the richest is offered what it was offered before -
 * the top of the game was never the part that read wrong. Rounded to something
 * a person would say out loud.
 *
 * Both numbers are computed ONCE, put on the option, and read back when the
 * answer resolves. Recomputing at resolution would let a mid-week transfer
 * change the price of a camp already agreed.
 */
export function campCost(budget: number): number {
  return roundMoney(Math.min(400_000, Math.max(5_000, budget * 0.10)))
}
export function tourFee(budget: number): number {
  return roundMoney(Math.min(600_000, Math.max(8_000, budget * 0.15)))
}
/**
 * The war chest an aim-high promise releases: an eighth of the budget, capped.
 *
 * It was floored at £100,000, a figure set for Premiership budgets, so a
 * National League side on £62,000 was handed more than its whole budget and
 * then faced a clawback of £175,000 (1.8.1). The camp and the objective bonus
 * were scaled to the club long ago; this now is too. Above about £830,000 of
 * budget the figure is exactly what it was.
 */
export function warChest(budget: number): number {
  const raw = budget * 0.12
  if (raw >= 100_000) return Math.min(400_000, Math.max(100_000, Math.round(raw / 50_000) * 50_000))
  return roundMoney(Math.max(5_000, raw))
}
/** To the nearest thousand under a hundred grand, the nearest twenty-five
 *  thousand over it: nobody quotes a sponsor's tour at £417,300. */
export function roundMoney(v: number): number {
  return v < 100_000 ? Math.round(v / 1_000) * 1_000 : Math.round(v / 25_000) * 25_000
}

/** a press question built without taking a number from the shared counter */
const UNNUMBERED = -1

/** A chance that costs the shared stream nothing: off the week and the salt. */
function noRoll(state: GameState, salt: number): number {
  let h = (state.seed ^ Math.imul(state.season * 100 + state.week, 2654435761) ^ Math.imul(salt, 40503)) >>> 0
  h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0
  return ((h ^ (h >>> 13)) >>> 0) % 1000 / 1000
}

/**
 * IS HE STILL OURS? (fan report, 2.0.0: "I put him up for transfer as I got
 * rid of him a couple of months ago in-game, so I am unsure why I am still
 * being asked about him".) A question that names a player is asked only while
 * he is at the manager's club: on its books (clubId and the club's list) and
 * not away on loan. Sold, released and loaned out all fail it. A man on the
 * transfer list is still at the club and passes; the cards question is
 * stricter about him (below).
 */
export function pressPlayerHere(state: GameState, playerId: number | undefined | null, clubId = state.userClubId): boolean {
  if (playerId == null) return false
  const p = state.players[playerId]
  return !!p && p.clubId === clubId && !p.onLoan && (state.clubs[clubId]?.players.includes(playerId) ?? false)
}

/** An unanswered question that names a man who has left since it was asked
 *  (sold, released or loaned out during the week it sat on the desk). The
 *  room shows it as gone cold and answerPress withdraws it. */
export function pressSubjectGone(state: GameState, item: PressItem): boolean {
  return R2.pressFacts && !item.answered && item.playerId != null && typeof item.qv?.player === 'string' && item.qv.player !== '' &&
    !pressPlayerHere(state, item.playerId)
}

/** THE ROOMS ASKED ONCE A SEASON (per player, where they name one). */
const ONCE_A_SEASON = ['referee', 'standoff', 'weather', 'oldboy', 'kidstart', 'seats', 'leak', 'century', 'bench', 'comeback', 'home', 'weight']
  .map(n => `press.${n}Q`)

/** An answered question leaves the room after PRESS_KEEP_WEEKS, so "already
 *  asked this season" cannot be read off the room alone (QA W1: one bench
 *  question about one man four times in a season). This season's are copied
 *  into the save every week, long before the sweep takes them; an older save
 *  starts from whatever is still in its room. */
function rememberOnce(state: GameState) {
  const kept = new Set((state.pressAsked ?? []).filter(k => k.startsWith(`${state.season}|`)))
  for (const q of state.press) {
    if (q.season !== state.season) continue
    const stem = ONCE_A_SEASON.find(s => q.qk?.startsWith(s))
    if (stem) kept.add(`${q.season}|${stem}|${q.playerId ?? ''}`)
  }
  if (kept.size || state.pressAsked) state.pressAsked = [...kept]
}

/** Weekly press generation for the user's club. */
export function generatePress(state: GameState, rng: Rng) {
  rememberOnce(state)
  // the barometer reads the week's results first, so whatever is asked below
  // is asked by the press the manager is actually facing (pressmood.ts)
  const mood = settlePressMood(state)
  // the summer academy decisions go on the desk whatever the room is doing:
  // they are the academy director's, not the press's (acadcall.ts)
  academyCalls(state)
  const club = state.clubs[state.userClubId]
  const squad = club.players.map(id => state.players[id]).filter(Boolean)
  // a board decision waiting on Finances is not a journalist at the door
  const open = state.press.filter(p => !p.answered && !isBoardroom(p)).length
  // deterministic voicing: the same question wears different words from week
  // to week without ever drawing on the shared rng (zero stream footprint)
  const voice = (salt: number, opts: string[]) =>
    opts[(state.season * 5 + state.week * 3 + salt) % opts.length]

  // the pre-season decision fires every season regardless of the spam gate:
  // an internal staff call, and week 1 must never lose it to a leftover
  // question from the final round of last season
  if (state.week === 1 && !state.press.some(p => p.season === state.season && p.options.some(o => o.camp))) {
    const heatCost = campCost(club.budget)
    const tourMoney = tourFee(club.budget)
    const item = mk(state,
      { k: voice(20, ['press.campQ1', 'press.campQ2']) },
      undefined, [
        opt({ morale: 0, board: 0, camp: 'heat', campMoney: heatCost,
          lk: 'press.campHeat', lv: { cost: fmtMoney(heatCost) }, rk: 'press.campHeatR' }),
        opt({ morale: 0, board: 0, camp: 'home',
          lk: 'press.campHome', rk: 'press.campHomeR' }),
        opt({ morale: 0, board: 0, camp: 'tour', campMoney: tourMoney,
          lk: 'press.campTour', lv: { fee: fmtMoney(tourMoney) }, rk: 'press.campTourR' }),
      ], rng)
    item.outlet = OFFICE_OUTLET
    state.press.push(item)
    return
  }

  // THE EXPECTATIONS DECISION (25C, user: "at the start of the season the
  // manager should set the expectations for the club" - the pre-season beat).
  // Week 2, after the camp call and before the league starts: the pundits'
  // predicted finish is on the table and the manager decides how to pitch the
  // year. The answer sets state.stance, which boardReaction reads all season -
  // aim high and every result swings the boardroom harder, keep heads down
  // and the needle is muted both ways. An internal staff call like the camp,
  // so it fires past the spam gate and survives the press-expiry sweep.
  if (state.week === 2 && !state.press.some(p => p.season === state.season && p.options.some(o => o.stance))) {
    const pred = state.preds?.[state.userClubId]
    const pred_k = pred ? 'press.punditsHave' : 'press.punditsSplit'
    // Stature: 1 = title favourite, 0 = wooden-spoon pick. The squad's read on
    // each answer scales with it (user: "if a manager picks a top team and
    // selects fight bravely against relegation then... the squad should be
    // more doubtful of their manager"). No prediction reads as mid-table.
    const leagueN = state.comps[club.leagueId]?.teamIds.length ?? 10
    const stature = pred != null && leagueN > 1 ? clamp((leagueN - pred) / (leagueN - 1), 0, 1) : 0.5
    // The war chest (user: "they get a bit more money but they best win or the
    // board will be nervous about their budget"). Released the moment the
    // manager aims high; the rollover claws it back with interest if the side
    // finishes no better than the pundits said - see rebuildSeason.
    const fund = warChest(club.budget)
    const round1 = (x: number) => Math.round(x * 10) / 10
    // THE BOARD'S OWN AIM, BESIDE THE PUNDITS' NUMBER (QA audit MAJ-3, 16 Dec).
    // The call asked "the pundits have you 2nd: what are you aiming for?" with
    // no word of the board's target, so a new manager read three different
    // targets in his first week. The question now quotes both, each as whose
    // it is, and the board's is the one every screen reads (boardAimNow).
    const aim_k = boardAimNow(state).text
    const item = mk(state,
      { k: voice(21, ['press.stanceAimQ1', 'press.stanceAimQ2']), v: { pred_k, pred_o: pred ?? 0, aim_k } },
      undefined, [
        opt({
          morale: round1(0.2 + 0.4 * (1 - stature)), board: 0.3, stance: 'high', fund,
          lk: 'press.stanceHigh', lv: { fund: fmtMoney(fund) },
          rk: 'press.stanceHighR',
          rv: { fund: fmtMoney(fund), room_k: stature < 0.45 ? 'press.stanceHighUnrated' : 'press.stanceHighExpected' },
        }),
        opt({ morale: 0.1, board: 0.2, stance: 'board', lk: 'press.stanceBoard', rk: 'press.stanceBoardR' }),
        opt({
          morale: round1(-0.7 * stature), board: 0, stance: 'safe',
          lk: 'press.stanceSafe', rk: 'press.stanceSafeR',
          rv: { tail_k: stature > 0.55 ? 'press.stanceSafeFancied' : 'common.nothing' },
        }),
      ], rng)
    item.outlet = OFFICE_OUTLET
    state.press.push(item)
    return
  }

  // THE MORNING AFTER SILVERWARE, THE ROOM ASKS ABOUT THE SILVERWARE (user:
  // "day after winning both prem final and champs cup - no press questions
  // about success. feels a bit odd"). A won final is the biggest day the
  // club has, and the press generator had no beat for it - the Monday after
  // a double the room was asking about a winger's form. Fires past the spam
  // gate like the other can't-miss moments; the stamp (absolute week of the
  // newest final toasted) keeps it to one toast per trophy, and a weekend
  // that lands two finals gets asked about as a double.
  {
    const absNow = absWeek(state.season, state.week)
    const toasted = state.silverwareAsk ?? -1
    const won = state.fixtures.filter(f => {
      if (f.stage !== 'F' || !f.played) return false
      if (f.homeId !== state.userClubId && f.awayId !== state.userClubId) return false
      const abs = state.season * SEASON_WEEKS + f.week
      if (abs <= toasted || absNow - abs > 2) return false
      return f.homeId === state.userClubId ? f.homeScore > f.awayScore : f.awayScore > f.homeScore
    })
    if (won.length) {
      state.silverwareAsk = Math.max(...won.map(f => state.season * SEASON_WEEKS + f.week))
      const names = won.map(f => state.comps[f.compId]?.name ?? tIn('en', 'press.theCup'))
      const what = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0]
      const double = names.length > 1
      state.press.push(mk(state,
        {
          k: voice(23, double ? ['press.silverDoubleQ1', 'press.silverDoubleQ2']
            : ['press.silverOneQ1', 'press.silverOneQ2']),
          // what_cl puts each name in the reader's language; what stays for
          // the English saved beside it
          v: { what, what_cl: JSON.stringify(names), n: names.length },
        },
        undefined, [
          opt({ morale: 0.5, board: 0.4, lk: 'press.silverGroup', rk: 'press.silverGroupR' }),
          opt({ morale: 0.3, board: 0.3, lk: 'press.silverFans', rk: 'press.silverFansR' }),
          opt({ morale: 0.2, board: 0.5, lk: 'press.silverAgain', rk: 'press.silverAgainR' }),
        ], rng))
      return
    }
  }

  if (open >= 2) return // don't spam

  // the morning after a bigger club's interest breaks, the first question
  // writes itself - and it goes straight to the top of the pile
  if ((state.courtedAt ?? 0) > 0 && weeksBetween100(stamp100(state), state.courtedAt!) === 1 && state.courtedBy) {
    const suitor = state.clubs[state.courtedBy]
    if (suitor) {
      state.press.push(mk(state,
        {
          k: voice(1, ['press.courtQ1', 'press.courtQ2', 'press.courtQ3']),
          v: { club: suitor.name, poss: poss(suitor.name) },
        },
        undefined, [
          opt({ morale: 0.5, board: 0.8, vow: true, lk: 'press.courtStay', rk: 'press.courtStayR', rv: { short: suitor.short } }),
          opt({ morale: 0.2, board: 0.3, lk: 'press.courtWork', rk: 'press.courtWorkR' }),
          opt({ morale: -0.3, board: -0.6, lk: 'press.courtNever', rk: 'press.courtNeverR' }),
        ], rng))
      return
    }
  }

  // the hearing: one of yours saw red this week and the ban is confirmed.
  // Time-sensitive, so it jumps the candidate queue like the courtship does
  {
    const f = state.fixtures.find(f =>
      f.played && f.week === state.week && (f.homeId === club.id || f.awayId === club.id))
    const rcs = f?.events?.filter(e => e.type === 'RC' && e.teamId === club.id && e.playerId != null) ?? []
    const banned = rcs.length ? state.players[rcs[rcs.length - 1].playerId!] : null
    if (banned && (banned.bans ?? 0) >= 1 && (!R2.pressFacts || pressPlayerHere(state, banned.id, club.id)) && !state.press.some(p => p.options.some(o => o.appeal) && p.season === state.season && state.week - p.week <= 2)) {
      const n = banned.bans
      state.press.push(mk(state,
        { k: voice(19, ['press.banQ1', 'press.banQ2', 'press.banQ3']), v: { player: banned.name, n } },
        banned.id, [
          opt({ morale: 0.6, board: 0, appeal: true, lk: 'press.banAppeal', rk: 'press.banAppealR' }),
          opt({ morale: -0.2, board: 0.4, lk: 'press.banAccept', rk: 'press.banAcceptR' }),
          opt({ morale: 0.8, board: -0.5, lk: 'press.banBlast', rk: 'press.banBlastR' }),
        ], rng, f!.id))
      return
    }
  }

  // finals week: the biggest press room of the season is not a lottery
  // entry - if the final is this week, this question is asked
  {
    const fin = state.fixtures.find(f => !f.played && f.week === state.week && f.stage === 'F' &&
      f.compId !== 'fr' && (f.homeId === club.id || f.awayId === club.id))
    if (fin && state.clubs[fin.homeId] && state.clubs[fin.awayId]) {
      const oppId = fin.homeId === club.id ? fin.awayId : fin.homeId
      const opp = state.clubs[oppId]
      const compName = state.comps[fin.compId]?.name ?? 'the cup'
      const where = fin.venue ? fin.venue.name : state.clubs[fin.homeId].stadium
      state.press.push(mk(state,
        {
          k: voice(26, ['press.finalQ1', 'press.finalQ2', 'press.finalQ3']),
          v: { comp: compName, where, opp: opp.short },
        },
        undefined, [
          opt({ morale: 0.8, board: -0.3, lk: 'press.finalWin', rk: 'press.finalWinR' }),
          opt({ morale: 0.3, board: 0.4, lk: 'press.finalRespect', rk: 'press.finalRespectR' }),
          opt({ morale: -0.2, board: 0.2, lk: 'press.finalTrap', rk: 'press.finalTrapR' }),
        ], rng))
      return
    }
  }

  const candidates: PressItem[] = []
  // the cards question against the old room's draws (QA audit MAJ-1, below)
  let ghostCards = false, newCards = false

  // hot streak player
  const hot = squad.filter(p => p.form >= 8 && p.stats.apps >= 3)
  if (hot.length && rng() < 0.6) {
    const p = pick(rng, hot)
    candidates.push(mk(state,
      { k: voice(2 + p.id, ['press.hotQ1', 'press.hotQ2', 'press.hotQ3']), v: { player: p.name, pos_k: posNounKey(p) } },
      p.id, [
        opt({ morale: 1.2, board: 0, lk: 'press.hotPraise', rk: 'press.hotPraiseR', rv: { player: p.name } }),
        opt({ morale: -0.3, board: 0.5, lk: 'press.hotFeet', rk: 'press.hotFeetR', rv: { player: p.name } }),
        // a fourth way to play it (user: "a bit more variety in press replies")
        opt({ morale: 0.6, board: 0.2, lk: 'press.hotOthers', rk: 'press.hotOthersR', rv: { player: p.name } }),
        opt({ morale: 0, board: -0.2, lk: 'press.noComment', rk: 'press.noCommentR' }),
      ], rng))
  }

  // struggling player
  const cold = squad.filter(p => p.form <= 4.5 && p.stats.apps >= 3)
  if (cold.length && rng() < 0.5) {
    const p = pick(rng, cold)
    candidates.push(mk(state,
      { k: voice(3 + p.id, ['press.coldQ1', 'press.coldQ2', 'press.coldQ3']), v: { player: p.name } },
      p.id, [
        opt({ morale: 1.4, board: -0.3, lk: 'press.coldBack', rk: 'press.coldBackR', rv: { player: p.name } }),
        opt({ morale: -1.2, board: 0.6, lk: 'press.coldAdmit', rk: 'press.coldAdmitR', rv: { player: p.name } }),
        opt({ morale: 0.9, board: -0.5, lk: 'press.coldBlame', rk: 'press.coldBlameR', rv: { player: p.name } }),
        opt({ morale: 0.2, board: 0, lk: 'press.coldNoOne', rk: 'press.coldNoOneR' }),
      ], rng))
  }

  // transfer rumour about star player
  const stars = squad.filter(p => p.ca >= 84)
  if (stars.length && rng() < 0.3) {
    const p = pick(rng, stars)
    const bigClubs = Object.values(state.clubs).filter(c => c.id !== club.id && c.rep >= club.rep)
    const suitor = bigClubs.length ? pick(rng, bigClubs) : null
    if (suitor) {
      candidates.push(mk(state,
        {
          k: voice(4 + p.id, ['press.rumourQ1', 'press.rumourQ2', 'press.rumourQ3']),
          v: { player: p.name, club: suitor.name },
        },
        p.id, [
          opt({ morale: 0.8, board: 0.3, lk: 'press.rumourNever', rk: 'press.rumourNeverR', rv: { player: p.name, short: suitor.short } }),
          opt({ morale: -1.5, board: 0, unsettle: true, lk: 'press.rumourPrice', rk: 'press.rumourPriceR', rv: { player: p.name } }),
          opt({ morale: 0.4, board: 0.1, lk: 'press.rumourAsk', rk: 'press.rumourAskR', rv: { player: p.name } }),
          opt({ morale: 0, board: 0, lk: 'press.rumourNothing', rk: 'press.rumourNothingR' }),
        ], rng))
    }
  }

  // ================================================================
  // TEN MORE ROOMS (v1.2.2, pre-launch audit: "the current press system
  // feels repetitive"). Each fires on a real state of the world, once per
  // season per subject, and every answer moves something - a player, the
  // board, the terraces (fans, new) or the team sheet itself (lock, new).
  // They join `candidates` like everything else, so the spam gate and the
  // one-question-per-week draw still apply to them.
  // ================================================================
  const askedThisSeason = (stem: string, pid?: number) =>
    state.press.some(q => q.season === state.season && (q.qk ?? '').startsWith(stem) && (pid == null || q.playerId === pid)) ||
    (R2.writingFix203 && (state.pressAsked ?? []).some(k =>
      pid == null ? k.startsWith(`${state.season}|${stem}|`) : k === `${state.season}|${stem}|${pid}`))
  const lastUser = state.fixtures
    .filter(f => f.played && f.week === state.week - 1 && (f.homeId === club.id || f.awayId === club.id) && f.compId !== 'fr')
    .sort((a, b) => b.week - a.week)[0]
  const ours = (f: { homeId: string; homeScore: number; awayScore: number }) =>
    f.homeId === club.id ? [f.homeScore, f.awayScore] : [f.awayScore, f.homeScore]
  const xvIds = club.tactic.lineup.slice(0, 15).filter((x): x is number => x != null)

  // 1. THE REFEREE - lost by five or fewer, two late penalties against
  if (lastUser?.events && !askedThisSeason('press.refereeQ')) {
    const [us, them] = ours(lastUser)
    const oppId = lastUser.homeId === club.id ? lastUser.awayId : lastUser.homeId
    const late = lastUser.events.filter(e => e.type === 'PEN' && e.teamId === oppId && e.min >= 70).length
    if (us < them && them - us <= 5 && late >= 2) {
      candidates.push(mk(state,
        { k: voice(31, ['press.refereeQ1', 'press.refereeQ2']), v: { n: late } },
        undefined, [
          opt({ morale: 0.5, board: -0.4, fans: 0.3, lk: 'press.refereeClips', rk: 'press.refereeClipsR' }),
          opt({ morale: -0.2, board: 0.4, lk: 'press.refereeOurs', rk: 'press.refereeOursR' }),
          opt({ morale: 0, board: 0, lk: 'press.refereeUnseen', rk: 'press.refereeUnseenR' }),
        ], rng))
    }
  }

  // 2. THE CONTRACT STAND-OFF - a starter in his last season, past the winter
  if (state.week >= 20) {
    const p = squad.find(q => q.contractEnds === state.season && xvIds.includes(q.id) && !q.onLoan && !q.loanFrom && !askedThisSeason('press.standoffQ', q.id))
    if (p) {
      candidates.push(mk(state,
        { k: voice(32 + p.id, ['press.standoffQ1', 'press.standoffQ2']), v: { player: p.name } },
        p.id, [
          opt({ morale: 0.4, board: 0.1, lk: 'press.standoffLoved', rk: 'press.standoffLovedR', rv: { player: p.name } }),
          opt({ morale: -0.5, board: 0.3, unsettle: true, lk: 'press.standoffBigger', rk: 'press.standoffBiggerR' }),
          opt({ morale: 0, board: 0, lk: 'press.standoffBetween', rk: 'press.standoffBetweenR' }),
        ], rng))
    }
  }

  // 3. THE WEATHER - an away trip in the deep of winter
  {
    const away = state.fixtures.find(f => !f.played && f.week === state.week && f.awayId === club.id && f.compId !== 'fr')
    if (away && state.week >= 14 && state.week <= 28 && !askedThisSeason('press.weatherQ')) {
      const kicker = club.tactic.kickers?.[0] != null ? state.players[club.tactic.kickers[0]!] : null
      candidates.push(mk(state,
        { k: voice(33, ['press.weatherQ1', 'press.weatherQ2']), v: { opp: state.clubs[away.homeId]?.short ?? '' } },
        kicker?.id, [
          opt({ morale: 0.3, board: 0.1, lk: 'press.weatherKick', rk: 'press.weatherKickR' }),
          opt({ morale: 0.1, board: 0.2, lk: 'press.weatherSame', rk: 'press.weatherSameR' }),
          opt({ morale: 0, board: 0, fans: 0.2, lk: 'press.weatherCoat', rk: 'press.weatherCoatR' }),
        ], rng))
    }
  }

  // 4. THE OLD BOY - one of yours faces the club he left within two seasons
  {
    const fx = state.fixtures.find(f => !f.played && f.week === state.week && (f.homeId === club.id || f.awayId === club.id) && f.compId !== 'fr')
    const oppId = fx ? (fx.homeId === club.id ? fx.awayId : fx.homeId) : null
    const p = oppId ? squad.find(q => xvIds.includes(q.id) &&
      careerTable(q).some(c => c.clubId === oppId && c.season >= state.season - 2) &&
      !askedThisSeason('press.oldboyQ', q.id)) : null
    if (p && oppId) {
      candidates.push(mk(state,
        { k: voice(34 + p.id, ['press.oldboyQ1', 'press.oldboyQ2']), v: { player: p.name, opp: state.clubs[oppId]?.short ?? '' } },
        p.id, [
          opt({ morale: 0.6, board: 0, fans: 0.2, lk: 'press.oldboyCelebrate', rk: 'press.oldboyCelebrateR' }),
          opt({ morale: -0.3, board: 0.2, lk: 'press.oldboyBehave', rk: 'press.oldboyBehaveR' }),
          opt({ morale: 0, board: 0, lk: 'press.oldboyFriday', rk: 'press.oldboyFridayR' }),
        ], rng))
    }
  }

  // 5. THE ACADEMY KID - nineteen or under, first start, this week
  {
    const kid = squad.find(q => q.age <= 19 && xvIds.includes(q.id) && q.stats.starts === 0 && !careerTable(q).some(c => c.apps > 0) && !askedThisSeason('press.kidstartQ', q.id))
    if (kid) {
      const senior = squad.filter(q => q.pos === kid.pos && q.id !== kid.id && !xvIds.includes(q.id)).sort((a, b) => b.ca - a.ca)[0]
      candidates.push(mk(state,
        { k: voice(35 + kid.id, ['press.kidstartQ1', 'press.kidstartQ2']), v: { player: kid.name, pos_k: posNounKey(kid) } },
        kid.id, [
          opt({ morale: 0.7, board: 0, lk: 'press.kidstartReady', rk: 'press.kidstartReadyR', rv: { senior: senior?.name ?? '' } }),
          opt({ morale: -0.4, board: 0.1, lk: 'press.kidstartInjuries', rk: 'press.kidstartInjuriesR' }),
          opt({ morale: 0.3, board: 0, lk: 'press.kidstartFirst', rk: 'press.kidstartFirstR' }),
        ], rng))
    }
  }

  // 6. THE EMPTY SEATS - three home games under sixty per cent
  {
    const recent = state.fixtures.filter(f => f.played && f.homeId === club.id && f.compId !== 'fr' && f.att != null)
      .sort((a, b) => b.week - a.week).slice(0, 3)
    if (recent.length === 3 && recent.every(f => (f.att ?? 0) < club.capacity * 0.6) && !askedThisSeason('press.seatsQ')) {
      const empty = club.capacity - (recent[0].att ?? 0)
      candidates.push(mk(state,
        { k: voice(36, ['press.seatsQ1', 'press.seatsQ2']), v: { n: Math.round(empty / 100) * 100 } },
        undefined, [
          opt({ morale: 0, board: -0.2, fans: 0.5, lk: 'press.seatsListening', rk: 'press.seatsListeningR' }),
          opt({ morale: 0, board: -0.4, fans: -0.2, lk: 'press.seatsPrices', rk: 'press.seatsPricesR' }),
          opt({ morale: 0.1, board: 0.1, fans: 0.1, lk: 'press.seatsWin', rk: 'press.seatsWinR' }),
        ], rng))
    }
  }

  // 7. THE LEAK - a low dressing room talks; a benched starter's name is out
  {
    const avg = squad.length ? squad.reduce((a, q) => a + q.morale, 0) / squad.length : 10
    const benched = club.tactic.lineup.slice(15).filter((x): x is number => x != null).map(id => state.players[id])
      .find(q => q && q.stats.starts >= 3 && !askedThisSeason('press.leakQ', q.id))
    // NO DRAW ON THE SHARED RNG for the gate (same rule as voice(): a press
    // room that consumes a random number shifts every seeded simulation that
    // follows it, which is how two marginal balance assertions in
    // autopilotprobe flipped the night this room was added). Odd weeks only.
    if (avg < 5 && benched && (state.season * 7 + state.week) % 2 === 1) {
      candidates.push(mk(state,
        { k: voice(37 + benched.id, ['press.leakQ1', 'press.leakQ2']), v: { player: benched.name } },
        benched.id, [
          opt({ morale: -0.3, board: 0.3, lk: 'press.leakLong', rk: 'press.leakLongR' }),
          opt({ morale: 0.5, board: 0, lock: true, lk: 'press.leakStarts', rk: 'press.leakStartsR', rv: { player: benched.name } }),
          opt({ morale: 0, board: -0.2, lk: 'press.leakTalk', rk: 'press.leakTalkR' }),
        ], rng))
    }
  }

  // 8. THE MILESTONE - a hundredth game or fiftieth try for the club, on Saturday
  {
    const p = squad.find(q => {
      const apps = q.stats.apps + careerRows(q).filter(c => c.clubId === club.id).reduce((a, c) => a + c.apps, 0)
      const tries = q.stats.tries + careerRows(q).filter(c => c.clubId === club.id).reduce((a, c) => a + c.tries, 0)
      return xvIds.includes(q.id) && (apps === 99 || tries === 49) && !askedThisSeason('press.centuryQ', q.id)
    })
    if (p) {
      const apps = p.stats.apps + careerRows(p).filter(c => c.clubId === club.id).reduce((a, c) => a + c.apps, 0)
      const cap = club.captain != null && club.captain !== p.id ? state.players[club.captain] : null
      candidates.push(mk(state,
        { k: voice(38 + p.id, ['press.centuryQ1', 'press.centuryQ2']), v: { player: p.name, what_k: apps === 99 ? 'press.centuryGames' : 'press.centuryTries' } },
        p.id, [
          opt({ morale: 0.8, board: 0, lk: 'press.centuryBest', rk: 'press.centuryBestR', rv: { captain_k: cap ? 'press.centuryCaptainSulks' : 'common.nothing', captain: cap?.name ?? '' } }),
          opt({ morale: 0.2, board: 0, lk: 'press.centuryConversation', rk: 'press.centuryConversationR' }),
          opt({ morale: 0.5, board: 0, fans: 0.2, lk: 'press.centuryTwoHundred', rk: 'press.centuryTwoHundredR' }),
        ], rng))
    }
  }

  // 9. THE BENCH WARMER - good enough to start, six weeks without a start
  {
    const abilities = squad.map(q => q.ca).sort((a, b) => a - b)
    const median = abilities[Math.floor(abilities.length / 2)] ?? 0
    // one bench question a fortnight at most (1.6.3): asked once per man it
    // still came round every week about a different man, and read as the
    // room's only question (scripts/varietyprobe.ts)
    const recentBench = state.press.some(q => q.season === state.season && (q.qk ?? '').startsWith('press.benchQ') && state.week - q.week < 2)
    // FIT AND PASSED OVER, NOT HURT (owner, 1.8.12: "If someone is injured,
    // they should not be moaning about lack of game time"). He has to be
    // available now, and to have been available for the club's matches this
    // season (gametime.ts counts them), or the weeks "on the bench" were weeks
    // in the treatment room.
    const fitAll = (q: Player) => !q.injury && q.bans === 0 && !q.natSquad && (q.avail ?? 0) >= clubGamesPlayed(state, club.id) - 1
    const p = squad.find(q => !recentBench && q.ca >= median && !xvIds.includes(q.id) && !q.onLoan && !q.acad && fitAll(q) &&
      (q.lastWk == null || q.lastWk <= state.week - 6) && state.week > 8 && !askedThisSeason('press.benchQ', q.id))
    if (p) {
      // SIX IS A FLOOR, NOT THE NUMBER. The condition above is
      // `lastWk <= week - 6`, and both wordings of this question said "six
      // weeks" flat - so a man who had not started since the opening day was
      // told he had been out for six. Found while building varietyprobe, which
      // noticed the same sentence recurring and made it worth reading closely.
      // A player who has never started at all counts from the first week.
      const out = state.week - (p.lastWk ?? 0)
      candidates.push(mk(state,
        { k: voice(39 + p.id, ['press.benchQ1', 'press.benchQ2']), v: { player: p.name, n: out } },
        p.id, [
          opt({ morale: -0.6, board: 0.2, unsettle: true, lk: 'press.benchDoor', rk: 'press.benchDoorR' }),
          opt({ morale: 0.1, board: 0, lk: 'press.benchBuilding', rk: 'press.benchBuildingR' }),
          // the promise needs a match to keep it in: none still to play this
          // week or next (the summer, a blank week), and it is not on the table
          ...(competitiveMatchIn(state, club.id, state.week) || competitiveMatchIn(state, club.id, state.week + 1)
            ? [opt({ morale: 0.7, board: 0, lock: true, pledge: 'start', lk: 'press.benchNextWeek', rk: 'press.benchNextWeekR', rv: { player: p.name } })]
            : []),
        ], rng))
    }
  }

  // 10. THE COMEBACK - fifteen down at the break, and won
  if (lastUser?.events && !askedThisSeason('press.comebackQ')) {
    const [us, them] = ours(lastUser)
    const oppId = lastUser.homeId === club.id ? lastUser.awayId : lastUser.homeId
    const pts = (e: { type: string }) => e.type === 'TRY' ? 5 : e.type === 'CON' ? 2 : (e.type === 'PEN' || e.type === 'DG') ? 3 : 0
    const ht = lastUser.events.findIndex(e => e.type === 'HT')
    const first = ht >= 0 ? lastUser.events.slice(0, ht) : lastUser.events.filter(e => e.min <= 40)
    const htUs = first.filter(e => e.teamId === club.id).reduce((a, e) => a + pts(e), 0)
    const htThem = first.filter(e => e.teamId === oppId).reduce((a, e) => a + pts(e), 0)
    if (us > them && htThem - htUs >= 15) {
      const cap = club.captain != null ? state.players[club.captain] : null
      candidates.push(mk(state,
        { k: voice(40, ['press.comebackQ1', 'press.comebackQ2']), v: { n: htThem - htUs } },
        cap?.id, [
          opt({ morale: 0.6, board: 0.1, fans: 0.4, lk: 'press.comebackCaptain', rk: 'press.comebackCaptainR', rv: { captain: cap?.name ?? '' } }),
          opt({ morale: 0.3, board: 0.3, lk: 'press.comebackTruth', rk: 'press.comebackTruthR' }),
          opt({ morale: 0.2, board: 0.2, fans: 0.1, lk: 'press.comebackRoom', rk: 'press.comebackRoomR' }),
        ], rng))
    }
  }

  // derby build-up: poke the fire or play it down
  const nextFx = state.fixtures.find(f =>
    !f.played && f.week === state.week &&
    (f.homeId === club.id || f.awayId === club.id) && isDerby(f.homeId, f.awayId))
  if (nextFx && rng() < 0.65) {
    const oppId = nextFx.homeId === club.id ? nextFx.awayId : nextFx.homeId
    const opp = state.clubs[oppId]
    candidates.push(mk(state,
      {
        k: voice(5, ['press.derbyQ1', 'press.derbyQ2', 'press.derbyQ3']),
        v: {
          derby: derbyName(nextFx.homeId, nextFx.awayId) ?? '',
          opp: opp?.short ?? '', opp_k: opp ? 'press.oppNamed' : 'press.oppThey',
          poss_k: opp ? 'press.oppNamedPoss' : 'press.oppTheir',
        },
      },
      undefined, [
        opt({ morale: 0, board: 0.4, lk: 'press.derbyFan', rk: 'press.derbyFanR' }),
        opt({ morale: 0, board: -0.2, lk: 'press.derbyJust', rk: 'press.derbyJustR' }),
        opt({ morale: 0, board: 0.2, lk: 'press.derbyPraise', rk: 'press.derbyPraiseR' }),
      ], rng))
  }

  // wonderkid hype
  const kids = squad.filter(p => p.age <= 21 && p.form >= 7 && p.stats.apps >= 2)
  if (kids.length && rng() < 0.4) {
    const p = pick(rng, kids)
    candidates.push(mk(state,
      { k: voice(6 + p.id, ['press.kidQ1', 'press.kidQ2', 'press.kidQ3']), v: { player: p.name, age: p.age } },
      p.id, [
        opt({ morale: 1.5, board: 0.2, unsettle: true, lk: 'press.kidCrown', rk: 'press.kidCrownR', rv: { player: p.name } }),
        opt({ morale: 0.3, board: 0.3, lk: 'press.kidProtect', rk: 'press.kidProtectR' }),
        opt({ morale: -0.6, board: 0.4, lk: 'press.kidEarn', rk: 'press.kidEarnR', rv: { player: p.name } }),
      ], rng))
  }

  // title-race mind games: late season, neck and neck with one rival
  const raceComp = state.comps[club.leagueId]
  if (raceComp && state.week >= 31 && rng() < 0.5) {
    const order = [...raceComp.table].sort((a, b) => b.pts - a.pts)
    const myIdx = order.findIndex(r => r.teamId === club.id)
    const rivalRow = myIdx >= 0 && myIdx <= 2
      ? (order[myIdx === 0 ? 1 : myIdx - 1] ?? null)
      : null
    const rivalClub = rivalRow && Math.abs(rivalRow.pts - order[myIdx].pts) <= 6 ? state.clubs[rivalRow.teamId] : null
    if (rivalClub) {
      candidates.push(mk(state,
        {
          k: voice(7, ['press.raceQ1', 'press.raceQ2', 'press.raceQ3']),
          v: {
            club: rivalClub.name, short: rivalClub.short,
            ...subjectVar(rivalClub.coachGender), coach: rivalClub.coach ?? '',
            coach_k: rivalClub.coach ? 'press.coachNamed' : 'press.coachTheirs',
          },
        },
        undefined, [
          opt({ morale: 0.6, board: 0, lk: 'press.racePressure', rk: 'press.racePressureR', rv: { short: rivalClub.short } }),
          opt({ morale: 0.2, board: 0.4, lk: 'press.raceOurselves', rk: 'press.raceOurselvesR' }),
          opt({ morale: 0, board: 0.2, lk: 'press.raceFlatter', rk: 'press.raceFlatterR', rv: { short: rivalClub.short } }),
        ], rng))
    }
  }

  // unveiling: a new signing arrived this week - set his expectations
  const unveiling = state.news.find(n =>
    n.type === 'transfer' && n.season === state.season && state.week - n.week <= 1 &&
    n.playerId != null && state.players[n.playerId]?.clubId === club.id &&
    n.subject.includes(`joins ${club.name}`))
  const signing = unveiling?.playerId != null ? state.players[unveiling.playerId] : null
  if (signing && rng() < 0.7) {
    candidates.push(mk(state,
      {
        k: voice(8 + signing.id, ['press.unveilQ1', 'press.unveilQ2', 'press.unveilQ3']),
        v: { player: signing.name, pos_k: posNounKey(signing) },
      },
      signing.id, [
        opt({ morale: 1.2, board: 0.3, lk: 'press.unveilMarquee', rk: 'press.unveilMarqueeR', rv: { player: signing.name } }),
        opt({ morale: 0.4, board: 0, lk: 'press.unveilSettle', rk: 'press.unveilSettleR' }),
        opt({ morale: -0.5, board: 0.4, lk: 'press.unveilFight', rk: 'press.unveilFightR' }),
      ], rng))
  }

  // results pressure. formGuide sorts by week; a raw slice of the fixtures
  // array reads appended cup rounds out of calendar order (the Home pips bug).
  // NOT THE FRIENDLIES (1.8.4 RC): three pre-season run-outs lost were
  // asked about as "talk of a crisis" while the barometer beside the
  // question said no competitive result had been played yet
  const recent = formGuide(state, club.id, 4, true)
  const losses = recent.filter(r => r === 'L').length
  if (losses >= 3) {
    candidates.push(mk(state,
      { k: voice(9, ['press.crisisQ1', 'press.crisisQ2', 'press.crisisQ3']), v: { n: losses, of: recent.length } },
      undefined, [
        opt({ morale: 0.4, board: 0.6, lk: 'press.crisisOwn', rk: 'press.crisisOwnR' }),
        opt({ morale: 0, board: -0.6, lk: 'press.crisisMargins', rk: 'press.crisisMarginsR' }),
        opt({ morale: -0.2, board: -0.3, lk: 'press.crisisAttack', rk: 'press.crisisAttackR' }),
      ], rng))
  }

  // discipline row: cards in the last match
  if (R2.pressFacts) {
    //
    // THE CARDS ARE THE MAN'S OWN, AND THE MATCH IS THE LAST ONE (QA audit MAJ-1,
    // 16 Dec 2026). The question read "Henry Pollock in the book again: 3 cards
    // in one afternoon" when Pollock had one yellow and the three were the
    // team's (Davison, Robbie Smith, Pollock), in a pre-season friendly three
    // weeks before. Two things made that: the last match was found by its place
    // in the fixtures array, where the friendlies sit after the league, so a
    // friendly stayed "the last match" for weeks; and the count was the team's,
    // hung on whichever man was carded last. And because nothing marked the
    // match as asked about, the room came back to it week after week, under a
    // new masthead each time. Now: the club's latest competitive match, played
    // this week or last; "in the book again" only for a man carded twice or
    // more in it, with his own count; the team's count otherwise; once per
    // match, and the outlet keyed on the match, not the week.
    const lastFx = state.fixtures
      .filter(f => f.played && f.compId !== 'fr' && !f.devSide && (f.homeId === club.id || f.awayId === club.id) &&
        f.week <= state.week && state.week - f.week <= 1)
      .sort((a, b) => b.week - a.week || b.id - a.id)[0]
    const carded = lastFx?.events?.filter(e =>
      (e.type === 'YC' || e.type === 'RC') && e.teamId === club.id && e.playerId != null) ?? []
    const askedAbout = lastFx != null && state.press.some(q => (q.qk ?? '').startsWith('press.cardsQ') && q.qv?.fx === lastFx.id)
    // THE DICE ARE THROWN AS THEY ALWAYS WERE. The shared stream decides every
    // result after this, so the room draws exactly when 1.9.22's room drew: on
    // the old reading of "the last match" (the array's last played fixture of
    // the club's, friendlies included) with two or more cards in it. The
    // question asked is the true one; when the true one has no old draw to ride
    // (a league match's cards the old reading never saw) its chance comes off
    // the match itself, without the stream.
    const oldFx = [...state.fixtures].reverse().find(f => f.played && (f.homeId === club.id || f.awayId === club.id))
    const oldDraws = (oldFx?.events?.filter(e => (e.type === 'YC' || e.type === 'RC') && e.teamId === club.id && e.playerId != null).length ?? 0) >= 2
    const cardRoll = oldDraws ? rng() : noRoll(state, 3 + (lastFx?.id ?? 0))
    // the old room put a cards question in the hat here; the true room may not
    if (oldDraws && cardRoll < 0.6) ghostCards = true
    if (lastFx && !askedAbout && carded.length >= 2 && cardRoll < 0.6) {
      if (!oldDraws || !(cardRoll < 0.6)) newCards = true
      ghostCards = false
      const own = new Map<number, number>()
      for (const e of carded) own.set(e.playerId!, (own.get(e.playerId!) ?? 0) + 1)
      // ONLY A MAN STILL HERE IS NAMED (fan report, 2.0.0: an academy lad the
      // manager had put up for sale was "in the book again"). He was carded for
      // the first team in that match, so he was in its matchday squad; and he is
      // at the club now, not sold, released or out on loan. A man on the
      // transfer list is not named either: the manager has said he is going, and
      // a question on his discipline is a question about a player he has
      // already decided on. The side's count is the side's, whoever got them.
      const nameable = (id: number) => !R2.pressFacts || (pressPlayerHere(state, id, club.id) && !state.players[id]?.transferListed)
      // the man with most cards; on a tie, the one carded last
      let repeat: { id: number; n: number; name: string } | null = null
      for (const e of carded) {
        const n = own.get(e.playerId!)!
        if (n >= 2 && nameable(e.playerId!) && (!repeat || n >= repeat.n)) repeat = { id: e.playerId!, n, name: e.playerName ?? state.players[e.playerId!]?.name ?? '' }
      }
      const ev = R2.pressFacts ? [...carded].reverse().find(e => nameable(e.playerId!) && !!e.playerName) : carded[carded.length - 1]
      const named = repeat && repeat.name ? repeat : null
      // nobody left to name: the question about the side alone (cardsQ3)
      const k = named ? 'press.cardsQ2' : ev ? voice(10, ['press.cardsQ1', 'press.cardsQ3']) : 'press.cardsQ3'
      const who = named ? { id: named.id, name: named.name } : ev ? { id: ev.playerId!, name: ev.playerName ?? '' } : null
      // the id counter is shared with everything the world files, so a question
      // the old room never built takes no number now; it borrows one if asked
      const idWas = state.nextId
      const item = mk(state,
        {
          k,
          v: {
            n: named ? named.n : carded.length, player: who?.name ?? '', fx: lastFx.id,
            man_k: who?.name ? 'press.cardsNamed' : 'press.cardsYourMan',
            Man_k: who?.name ? 'press.cardsNamed' : 'press.cardsYourManCap',
          },
        },
        who?.id, [
          opt({ morale: 0.8, board: -0.4, lk: 'press.cardsDefend', rk: 'press.cardsDefendR' }),
          opt({ morale: -0.6, board: 0.6, lk: 'press.cardsAddress', rk: 'press.cardsAddressR' }),
          opt({ morale: 0.4, board: -0.5, lk: 'press.cardsBlame', rk: 'press.cardsBlameR' }),
        ], rng, lastFx.id)
      if (newCards) { state.nextId = idWas; item.id = UNNUMBERED }
      candidates.push(item)
    }
    // and the old room's cards question, built and not asked, took its number
    if (ghostCards) state.nextId++
  } else {
    // pressFacts off: 1.9.22's room exactly (the array's last played match,
    // the team's count on the last man carded, asked every week it stands)
    const lastFx = [...state.fixtures].reverse().find(f =>
      f.played && (f.homeId === club.id || f.awayId === club.id))
    const carded = lastFx?.events?.filter(e =>
      (e.type === 'YC' || e.type === 'RC') && e.teamId === club.id && e.playerId != null) ?? []
    if (carded.length >= 2 && rng() < 0.6) {
      const ev = carded[carded.length - 1]
      candidates.push(mk(state,
        {
          k: voice(10, ['press.cardsQ1', 'press.cardsQ2', 'press.cardsQ3']),
          v: {
            n: carded.length, player: ev.playerName ?? '',
            man_k: ev.playerName ? 'press.cardsNamed' : 'press.cardsYourMan',
            Man_k: ev.playerName ? 'press.cardsNamed' : 'press.cardsYourManCap',
          },
        },
        ev.playerId, [
          opt({ morale: 0.8, board: -0.4, lk: 'press.cardsDefend', rk: 'press.cardsDefendR' }),
          opt({ morale: -0.6, board: 0.6, lk: 'press.cardsAddress', rk: 'press.cardsAddressR' }),
          opt({ morale: 0.4, board: -0.5, lk: 'press.cardsBlame', rk: 'press.cardsBlameR' }),
        ], rng))
    }
  }

  // the new owner has landed: the room wants your first words on him
  if (state.newOwnerUntil != null && state.newOwnerUntil - state.week >= 6 && rng() < 0.7) {
    candidates.push(mk(state,
      { k: voice(11, ['press.ownerQ1', 'press.ownerQ2', 'press.ownerQ3']) },
      undefined, [
        opt({ morale: 0.4, board: 0.3, lk: 'press.ownerRugby', rk: 'press.ownerRugbyR' }),
        opt({ morale: 0, board: 0.4, lk: 'press.ownerVision', rk: 'press.ownerVisionR' }),
        opt({ morale: 0.5, board: -0.6, lk: 'press.ownerComeGo', rk: 'press.ownerComeGoR' }),
      ], rng))
  }

  // the vultures: job speculation when the board is restless
  if (club.boardConfidence <= 42 && rng() < 0.5) {
    candidates.push(mk(state,
      { k: voice(12, ['press.vultureQ1', 'press.vultureQ2', 'press.vultureQ3']) },
      undefined, [
        opt({ morale: 0.3, board: 0.3, lk: 'press.vultureTrophies', rk: 'press.vultureTrophiesR' }),
        opt({ morale: -0.4, board: -0.3, lk: 'press.vultureBoard', rk: 'press.vultureBoardR' }),
        opt({ morale: 0.5, board: -0.1, lk: 'press.vultureLaugh', rk: 'press.vultureLaughR' }),
      ], rng))
  }

  // title run-in nerves
  const myComp = state.comps[club.leagueId]
  if (myComp && state.week >= 30 && rng() < 0.45) {
    const pos = [...myComp.table].sort((a, b) => b.pts - a.pts).findIndex(r => r.teamId === club.id) + 1
    if (pos > 0 && pos <= 2) {
      candidates.push(mk(state,
        {
          k: voice(13, ['press.runInQ1', 'press.runInQ2', 'press.runInQ3']),
          v: {
            where_k: pos === 1 ? 'press.runInTable' : 'press.runInTwo',
            pile_k: pos === 1 ? 'press.runInPile' : 'press.runInSecond',
            who_k: pos === 1 ? 'press.runInLeaders' : 'press.runInChasers',
          },
        },
        undefined, [
          opt({ morale: 0.6, board: 0.3, lk: 'press.runInTarget', rk: 'press.runInTargetR' }),
          opt({ morale: 0, board: 0.2, lk: 'press.runInOneGame', rk: 'press.runInOneGameR' }),
          opt({ morale: 0.3, board: 0.2, lk: 'press.runInPrivilege', rk: 'press.runInPrivilegeR' }),
        ], rng))
    }
  }

  // Test-window exodus. THE ANSWERS ROTATE AND THE QUESTION COOLS DOWN
  // (user: "we keep getting the international have taken 6 of players. need
  // to change up the options for response"). Three voicings already rotated,
  // but the three ANSWERS were frozen, and with no playerId the office memo
  // never cooled it - a long window could ask twice in a fortnight with the
  // same three buttons. The option set now rotates on the same deterministic
  // clock as the wording, and a stamp keeps the subject off the desk for
  // eight weeks once raised.
  const away = squad.filter(p => p.natSquad).length
  const absNow2 = absWeek(state.season, state.week)
  if (away >= 4 && rng() < 0.5 && (state.natAskAt == null || absNow2 - state.natAskAt >= 8)) {
    state.natAskAt = absNow2
    const optionSets = [
      [
        opt({ morale: 0.4, board: 0.3, lk: 'press.intlProud', rk: 'press.intlProudR' }),
        opt({ morale: 0, board: 0.1, lk: 'press.intlCalendar', rk: 'press.intlCalendarR' }),
        opt({ morale: 0.2, board: 0, lk: 'press.intlCope', rk: 'press.intlCopeR' }),
      ],
      [
        opt({ morale: 0.5, board: 0.1, lk: 'press.intlFringe', rk: 'press.intlFringeR' }),
        opt({ morale: 0, board: 0.4, lk: 'press.intlMoney', rk: 'press.intlMoneyR' }),
        opt({ morale: 0.3, board: 0.1, lk: 'press.intlFamilies', rk: 'press.intlFamiliesR' }),
      ],
      [
        opt({ morale: 0.2, board: 0.3, lk: 'press.intlDepth', rk: 'press.intlDepthR' }),
        opt({ morale: 0.1, board: 0.2, lk: 'press.intlClub', rk: 'press.intlClubR' }),
        opt({ morale: -0.1, board: 0, lk: 'press.intlHurts', rk: 'press.intlHurtsR' }),
      ],
    ]
    const opts = optionSets[(state.season * 5 + state.week * 3 + 14) % optionSets.length]
    candidates.push(mk(state,
      { k: voice(14, ['press.intlQ1', 'press.intlQ2', 'press.intlQ3']), v: { n: away } },
      undefined, opts, rng))
  }

  // THE OTHER HAT. When the manager also coaches a nation and his squad is in
  // camp, the country's press want him too - a Test window should feel like
  // the biggest week of his year, not a line in the fixture list (user: "its
  // meant to be the pinnacle but is hidden away"). What he says here moves
  // the UNION's confidence, not the club board's - saying the country comes
  // second is heard in the federation offices, and saying it comes first is
  // heard in his own dressing room.
  // AN OPEN CAMP, NOT A FULL ONE (v1.1.17). This asked for a populated squad,
  // which was fine while the federation named it the moment the window opened.
  // The coach names it himself now and the sheet starts blank, so a length test
  // would have silenced the country's press for exactly the days they would
  // most want him - the ones where he is picking.
  if (state.natTeam && state.natSquads[state.natTeam] != null &&
      (state.natCoachAskAt == null || absNow2 - state.natCoachAskAt >= 6) && rng() < 0.6) {
    state.natCoachAskAt = absNow2
    const nv = nationVars(state.natTeam)
    candidates.push(mk(state,
      { k: voice(37, ['press.natQ1', 'press.natQ2', 'press.natQ3']), v: nv },
      undefined, [
        opt({ morale: 0, board: 0, natConf: 3, lk: 'press.natWinLot', lv: nv, rk: 'press.natWinLotR' }),
        opt({ morale: 0, board: 0.2, natConf: 0.5, lk: 'press.natTestByTest', rk: 'press.natTestByTestR' }),
        opt({ morale: 0.3, board: 0.4, natConf: -3, lk: 'press.natClubPays', rk: 'press.natClubPaysR' }),
      ], rng))
  }

  // THE RUN GETS ASKED ABOUT (user: "no questions on how we are unbeaten this
  // season"). Five league wins from five is the only story in town; a press
  // room that ignores it while asking about the Test calendar reads as deaf.
  {
    const lg = state.fixtures.filter(f => f.compId === club.leagueId && f.played &&
      (f.homeId === club.id || f.awayId === club.id))
    const allWon = lg.length >= 5 && lg.every(f =>
      f.homeId === club.id ? f.homeScore > f.awayScore : f.awayScore > f.homeScore)
    if (allWon && rng() < 0.55) {
      candidates.push(mk(state,
        { k: voice(31, ['press.unbeatenQ1', 'press.unbeatenQ2', 'press.unbeatenQ3']), v: { n: lg.length } },
        undefined, [
          opt({ morale: 0.2, board: 0.3, lk: 'press.unbeatenNothing', rk: 'press.unbeatenNothingR' }),
          opt({ morale: 0.5, board: -0.1, lk: 'press.unbeatenSayIt', rk: 'press.unbeatenSayItR' }),
          opt({ morale: 0.3, board: 0.3, lk: 'press.unbeatenStandard', rk: 'press.unbeatenStandardR' }),
        ], rng))
    }
  }

  // THE BAROMETER ASKS ITS OWN QUESTION (1.8.0, owner: "losing they start
  // to pile on the pressure, winning too many on the bounce and they try to
  // unsettle your squad too"). Whatever the needle says decides the family:
  // warm and friendly, sceptical, hostile and about the job, or - five wins
  // on - about the squad itself: a contract, a suitor, a man left out, or
  // simply whether they have started believing it. Every answer moves the
  // whole squad, the terraces and the needle (squad/fans/press), a little.
  // A fortnight between them, and no draw on the shared rng: the subject and
  // the wording turn on the calendar like voice() does. A hostile or
  // stirring press goes in twice, so it is the likelier question - which is
  // what a press pack with the bit between its teeth is like.
  {
    const recent = state.press.some(q => (q.qk ?? '').startsWith('press.baro') &&
      absWeek(state.season, state.week) - absWeek(q.season, q.week) < 2)
    const room = recent ? null : moodRoom(mood)
    let item: PressItem | null = null
    if (room === 'stir') {
      const run = trailingRun(userResults(state)).n
      const pool: (() => PressItem | null)[] = []
      // a starter whose deal is up this season or next
      const deal = squad.find(q => xvIds.includes(q.id) && !q.onLoan && !q.loanFrom && q.contractEnds <= state.season + 1)
      if (deal) pool.push(() => mk(state,
        { k: voice(51 + deal.id, ['press.baroDealQ1', 'press.baroDealQ2']), v: { player: deal.name } },
        deal.id, [
          opt({ morale: 0.5, board: 0, squad: 0.1, press: -2, fans: 0.1, lk: 'press.baroDealPrivate', rk: 'press.baroDealPrivateR', rv: { player: deal.name } }),
          opt({ morale: -1, board: 0.1, squad: -0.3, press: 4, unsettle: true, lk: 'press.baroDealPrice', rk: 'press.baroDealPriceR' }),
          opt({ morale: 0, board: -0.1, squad: 0.3, press: -6, fans: 0.4, lk: 'press.baroBite', rk: 'press.baroBiteR' }),
          opt({ morale: 0, board: 0, press: 1, lk: 'press.baroDealSaturday', rk: 'press.baroDealSaturdayR' }),
        ], rng))
      // the best man in the side, and a club at least as big as this one
      const star = squad.filter(q => xvIds.includes(q.id) && !q.onLoan).sort((a, b) => b.ca - a.ca)[0]
      const suitors = Object.values(state.clubs).filter(c => c.id !== club.id && c.rep >= club.rep && c.leagueId)
        .sort((a, b) => cmpStr(a.id, b.id))
      const suitor = suitors.length ? suitors[(state.season * 7 + state.week) % suitors.length] : null
      if (star && suitor) pool.push(() => mk(state,
        { k: voice(52 + star.id, ['press.baroSuitorQ1', 'press.baroSuitorQ2']), v: { player: star.name, club: suitor.name } },
        star.id, [
          opt({ morale: 0.6, board: 0, squad: 0.2, press: -2, fans: 0.3, lk: 'press.baroSuitorNo', lv: { player: star.name }, rk: 'press.baroSuitorNoR', rv: { player: star.name } }),
          opt({ morale: -1, board: 0.2, squad: -0.3, press: 3, unsettle: true, lk: 'press.baroSuitorListen', rk: 'press.baroSuitorListenR' }),
          opt({ morale: 0, board: -0.1, squad: 0.3, press: -6, fans: 0.4, lk: 'press.baroBite', rk: 'press.baroBiteR' }),
          opt({ morale: 0, board: 0, press: 1, lk: 'press.baroSuitorNoCall', rk: 'press.baroSuitorNoCallR' }),
        ], rng))
      // a regular starter now on the bench
      const left = club.tactic.lineup.slice(15).filter((x): x is number => x != null).map(id => state.players[id])
        .find(q => q && !q.onLoan && q.stats.starts >= 2)
      if (left) pool.push(() => mk(state,
        { k: voice(53 + left.id, ['press.baroRowQ1', 'press.baroRowQ2']), v: { player: left.name } },
        left.id, [
          opt({ morale: 0.3, board: 0, squad: 0.2, press: -1, lk: 'press.baroRowNone', rk: 'press.baroRowNoneR' }),
          opt({ morale: -0.8, board: 0.1, squad: -0.1, press: 3, lk: 'press.baroRowTrain', rk: 'press.baroRowTrainR', rv: { player: left.name } }),
          opt({ morale: 0.2, board: -0.1, squad: 0.2, press: -5, fans: 0.2, lk: 'press.baroRowGuess', rk: 'press.baroRowGuessR' }),
          opt({ morale: 0, board: 0, press: 1, lk: 'press.baroRowPrivate', rk: 'press.baroRowPrivateR' }),
        ], rng))
      // and always the oldest question in the book
      pool.push(() => mk(state,
        { k: voice(54, ['press.baroSmugQ1', 'press.baroSmugQ2']), v: { n: run } },
        undefined, [
          opt({ morale: 0, board: 0, squad: 0.3, press: -1, fans: 0.1, lk: 'press.baroSmugHungry', rk: 'press.baroSmugHungryR' }),
          opt({ morale: 0, board: 0.2, squad: -0.1, press: 2, lk: 'press.baroSmugNothing', rk: 'press.baroSmugNothingR' }),
          opt({ morale: 0, board: -0.1, squad: 0.2, press: 3, fans: 0.4, hype: 1, lk: 'press.baroAllTheWay', rk: 'press.baroAllTheWayR' }),
          opt({ morale: 0, board: 0, press: 1, fans: 0.1, lk: 'press.baroSmugMay', rk: 'press.baroSmugMayR' }),
        ], rng))
      item = pool[(state.season * 3 + state.week) % pool.length]()
    } else if (room === 'hostile') {
      item = mk(state, { k: voice(55, ['press.baroHostileQ1', 'press.baroHostileQ2', 'press.baroHostileQ3']) }, undefined, [
        opt({ morale: 0, board: -0.1, squad: 0.4, press: -3, fans: 0.1, lk: 'press.baroDefend', rk: 'press.baroDefendR' }),
        opt({ morale: 0, board: 0.2, squad: 0.2, press: 5, fans: 0.2, lk: 'press.baroOnMe', rk: 'press.baroOnMeR' }),
        opt({ morale: 0, board: 0, press: 2, lk: 'press.baroNextGame', rk: 'press.baroNextGameR' }),
        opt({ morale: 0, board: -0.2, squad: 0.2, press: -8, fans: 0.5, lk: 'press.baroWroteOff', rk: 'press.baroWroteOffR' }),
        opt({ morale: 0, board: 0.1, squad: -0.5, press: 4, fans: -0.1, lk: 'press.baroBlame', rk: 'press.baroBlameR' }),
      ], rng)
    } else if (room === 'sceptical') {
      item = mk(state, { k: voice(56, ['press.baroScepticQ1', 'press.baroScepticQ2']) }, undefined, [
        opt({ morale: 0, board: 0, squad: 0.3, press: -2, lk: 'press.baroDefend', rk: 'press.baroDefendR' }),
        opt({ morale: 0, board: 0.1, squad: 0.1, press: 4, lk: 'press.baroOnMe', rk: 'press.baroOnMeR' }),
        opt({ morale: 0, board: 0, press: 2, lk: 'press.baroNextGame', rk: 'press.baroNextGameR' }),
        opt({ morale: 0, board: -0.1, squad: 0.1, press: -5, fans: 0.3, lk: 'press.baroWroteOff', rk: 'press.baroWroteOffR' }),
      ], rng)
    } else if (room === 'warm') {
      item = mk(state, { k: voice(57, ['press.baroWarmQ1', 'press.baroWarmQ2', 'press.baroWarmQ3']) }, undefined, [
        opt({ morale: 0, board: 0, squad: 0.3, press: 2, lk: 'press.baroWarmPlayers', rk: 'press.baroWarmPlayersR' }),
        opt({ morale: 0, board: -0.1, squad: 0.2, press: 3, fans: 0.4, hype: 1, lk: 'press.baroAllTheWay', rk: 'press.baroAllTheWayR' }),
        opt({ morale: 0, board: 0, squad: 0.1, press: 1, fans: 0.5, lk: 'press.baroWarmFans', rk: 'press.baroWarmFansR' }),
        opt({ morale: 0, board: 0.2, squad: 0.1, press: -1, lk: 'press.baroWarmFeet', rk: 'press.baroWarmFeetR' }),
      ], rng)
    }
    if (item) {
      candidates.push(item)
      if (room === 'hostile' || room === 'stir') candidates.push(item)
    }
  }

  // the manager's office: players knock on your door - but a man who has
  // already signed a pre-contract elsewhere has nothing left to ask you
  const OFFICE = OFFICE_OUTLET
  const committed = new Set((state.preContracts ?? []).map(pc => pc.playerId))

  // a frozen-out senior wants to know where he stands
  const frozen = squad.filter(p => !p.acad && p.age >= 24 && p.ca >= 68 &&
    p.morale <= 5.5 && p.stats.apps <= 2 && !p.injury && !p.onLoan && !committed.has(p.id) &&
    !askedRecently(state, p.id, 'plans') && state.week >= 10 && state.week <= 40)
  if (frozen.length && rng() < 0.35) {
    const p = pick(rng, frozen)
    const item = mk(state,
      { k: pick(rng, ['press.plansQ1', 'press.plansQ2', 'press.plansQ3']), v: { player: p.name } },
      p.id, [
        opt({ morale: 1.1, board: 0, pledge: 'plans', tb: 'in', lk: 'press.plansIn',
          rk: pick(rng, ['press.plansInR1', 'press.plansInR2']), rv: { player: p.name } }),
        opt({ morale: -0.9, board: 0.3, unsettle: true, tb: 'out', lk: 'press.plansOut',
          rk: pick(rng, ['press.plansOutR1', 'press.plansOutR2']), rv: { player: p.name } }),
        opt({ morale: -0.4, board: 0.2, tb: 'earn', lk: 'press.plansEarn',
          rk: pick(rng, ['press.plansEarnR1', 'press.plansEarnR2']) }),
      ], rng)
    item.outlet = OFFICE
    item.topic = 'plans'
    candidates.push(item)
  }

  // an academy prospect wants a loan
  // NOT A LAD WHO IS HERE ON ONE (1.9.18). A player, 2 Dec 2026: "un joueur
  // demande à pouvoir partir en prêt alors que c'est déjà un joueur prêté par
  // un autre club". A young loanee keeps his academy mark, so he passed every
  // test here and asked the club borrowing him to lend him out.
  const restless = squad.filter(p => p.acad && !p.loanFrom && p.age <= 21 && p.pa >= 74 &&
    p.stats.apps <= 3 && !p.injury && !p.onLoan && !committed.has(p.id) &&
    !askedRecently(state, p.id, 'loan') && state.week >= 8 && state.week <= 34)
  if (restless.length && rng() < 0.3) {
    const p = pick(rng, restless)
    const item = mk(state,
      { k: pick(rng, ['press.loanQ1', 'press.loanQ2', 'press.loanQ3']), v: { player: p.name, age: p.age } },
      p.id, [
        opt({ morale: 0.9, board: 0, pledge: 'minutes', tb: 'minutes', lk: 'press.loanMinutes',
          rk: pick(rng, ['press.loanMinutesR1', 'press.loanMinutesR2']), rv: { player: p.name } }),
        opt({ morale: 0.5, board: 0.2, loan: true, tb: 'agree', lk: 'press.loanAgree',
          rk: pick(rng, ['press.loanAgreeR1', 'press.loanAgreeR2']) }),
        opt({ morale: -0.7, board: 0, tb: 'stay', lk: 'press.loanStay',
          rk: pick(rng, ['press.loanStayR1', 'press.loanStayR2']) }),
      ], rng)
    item.outlet = OFFICE
    item.topic = 'loan'
    candidates.push(item)
  }

  // a veteran on an expiring deal wants to know what happens next
  const fading = squad.filter(p => p.age >= 32 && p.contractEnds <= state.season &&
    p.stats.apps >= 4 && !p.onLoan && !p.loanFrom && !committed.has(p.id) &&
    !askedRecently(state, p.id, 'deal') && state.week >= 20 && state.week <= 38)
  if (fading.length && rng() < 0.35) {
    const p = pick(rng, fading)
    const item = mk(state,
      { k: pick(rng, ['press.dealQ1', 'press.dealQ2', 'press.dealQ3']), v: { player: p.name, age: p.age } },
      p.id, [
        opt({ morale: 1.2, board: -0.2, pledge: 'deal', tb: 'year', lk: 'press.dealYear',
          rk: pick(rng, ['press.dealYearR1', 'press.dealYearR2']), rv: { player: p.name } }),
        opt({ morale: -1.0, board: 0.4, tb: 'last', lk: 'press.dealLast',
          rk: pick(rng, ['press.dealLastR1', 'press.dealLastR2']) }),
        opt({ morale: -0.3, board: 0, tb: 'wait', lk: 'press.dealWait',
          rk: pick(rng, ['press.dealWaitR1', 'press.dealWaitR2']) }),
      ], rng)
    item.outlet = OFFICE
    item.topic = 'deal'
    candidates.push(item)
  }

  // post-match reaction: the result you just walked off the pitch with
  const justPlayed = state.fixtures.find(f =>
    f.played && f.week === state.week && (f.homeId === club.id || f.awayId === club.id))
  let reacted = false
  if (justPlayed && rng() < 0.6) {
    const us = justPlayed.homeId === club.id ? justPlayed.homeScore : justPlayed.awayScore
    const them = justPlayed.homeId === club.id ? justPlayed.awayScore : justPlayed.homeScore
    const oppId = justPlayed.homeId === club.id ? justPlayed.awayId : justPlayed.homeId
    const oppName = state.clubs[oppId]?.short ?? oppId
    const margin = us - them
    const derby = isDerby(justPlayed.homeId, justPlayed.awayId)
    let reaction: PressItem | null = null
    if (margin >= 25) {
      reaction = mk(state,
        { k: voice(15, ['press.routQ1', 'press.routQ2', 'press.routQ3']), v: { us, them, opp: oppName } },
        undefined, [
          opt({ morale: 0.6, board: 0.3, lk: 'press.routMore', rk: 'press.routMoreR' }),
          opt({ morale: 0.2, board: 0.2, lk: 'press.routCredit', lv: { opp: oppName }, rk: 'press.routCreditR' }),
          opt({ morale: 0, board: 0.2, lk: 'press.routMoveOn', rk: 'press.routMoveOnR' }),
        ], rng)
    } else if (margin <= -25) {
      reaction = mk(state,
        { k: voice(16, ['press.thrashQ1', 'press.thrashQ2', 'press.thrashQ3']), v: { us, them, opp: oppName, by: them - us } },
        undefined, [
          opt({ morale: 0.7, board: -0.2, lk: 'press.thrashOnMe', rk: 'press.thrashOnMeR' }),
          opt({ morale: -0.9, board: 0.4, lk: 'press.thrashUnacceptable', rk: 'press.thrashUnacceptableR' }),
          opt({ morale: 0.1, board: -0.3, lk: 'press.thrashOneDay', rk: 'press.thrashOneDayR' }),
        ], rng)
    } else if (derby && margin > 0) {
      reaction = mk(state,
        { k: voice(17, ['press.derbyWonQ1', 'press.derbyWonQ2', 'press.derbyWonQ3']) },
        undefined, [
          opt({ morale: 0.5, board: 0.3, lk: 'press.derbyWonEnjoy', rk: 'press.derbyWonEnjoyR' }),
          opt({ morale: -0.2, board: 0.3, lk: 'press.derbyWonFour', rk: 'press.derbyWonFourR' }),
          opt({ morale: 0.8, board: -0.1, unsettle: false, lk: 'press.derbyWonCity', rk: 'press.derbyWonCityR' }),
        ], rng)
    } else if (derby && margin < 0) {
      reaction = mk(state,
        { k: voice(18, ['press.derbyLostQ1', 'press.derbyLostQ2', 'press.derbyLostQ3']) },
        undefined, [
          opt({ morale: 0.4, board: 0.3, lk: 'press.derbyLostFace', rk: 'press.derbyLostFaceR' }),
          opt({ morale: 0, board: -0.4, lk: 'press.derbyLostStats', rk: 'press.derbyLostStatsR' }),
          opt({ morale: 0.3, board: 0, lk: 'press.derbyLostReturn', rk: 'press.derbyLostReturnR' }),
        ], rng)
    }
    // ONE NEW QUESTION A WEEK, COUNTED THE WAY THE SPAM GATE COUNTS (1.8.1).
    // This gate counted the boardroom's decisions as press questions and the
    // spam gate did not, and a reaction that landed did not stop the week's
    // candidate from landing after it: two questions in one week, from a room
    // that is meant to ask one. The same count now, and the reaction is the
    // week's question when it comes (the candidate below still draws, so the
    // stream is unchanged).
    if (reaction && state.press.filter(p => !p.answered && !isBoardroom(p)).length < 2) {
      state.press.push(reaction)
      reacted = true
    }
  }

  // 11. THE HOMESICK SIGNING (v1.5.4). Two of the three questions the press
  // room asks about a struggling player were about the rugby - his form and
  // his place in the side (owner: "can I check if there are also negative
  // questions on players like home sickness, struggling with the pressure").
  // This one is not. A man who moved countries in the summer, is not settled
  // and is not happy is a real thing in a squad, and how a manager answers it
  // in public is heard by the whole dressing room.
  {
    const now = absWeek(state.season, state.week)
    const p = squad.find(q => q.nat !== club.country && !!nationByCode(q.nat) && !q.acad && !q.onLoan
      && q.joinedAt != null && now - q.joinedAt <= 26 && now - q.joinedAt >= 4
      && q.morale <= 5 && !askedThisSeason('press.homeQ', q.id))
    if (p) {
      // the country is a KEY, not a name: the story is saved and re-rendered,
      // so "he misses Fiji" has to be able to come back in French
      candidates.push(mk(state,
        { k: voice(41 + p.id, ['press.homeQ1', 'press.homeQ2', 'press.homeQ3']), v: { player: p.name, home_k: `nation.${p.nat}` } },
        p.id, [
          opt({ morale: 1.4, board: -0.2, lk: 'press.homeSettle', rk: 'press.homeSettleR', rv: { player: p.name } }),
          opt({ morale: -1.1, board: 0.4, unsettle: true, lk: 'press.homeProfessional', rk: 'press.homeProfessionalR', rv: { player: p.name } }),
          opt({ morale: 0.9, board: 0.1, lk: 'press.homeSenior', rk: 'press.homeSeniorR', rv: { player: p.name } }),
          opt({ morale: 0, board: -0.1, lk: 'press.noComment', rk: 'press.noCommentR' }),
        ], rng))
    }
  }

  // 12. THE WEIGHT OF IT (v1.5.4) - a young player who has played a lot and
  // has stopped playing well. The press call it pressure; the manager decides
  // in public whether it is the boy's to carry or his own.
  {
    const p = squad.find(q => q.age <= 22 && !q.acad && q.stats.apps >= 6 && q.form <= 5
      && q.morale <= 6 && !askedThisSeason('press.weightQ', q.id))
    if (p) {
      candidates.push(mk(state,
        { k: voice(42 + p.id, ['press.weightQ1', 'press.weightQ2', 'press.weightQ3']), v: { player: p.name, age: p.age } },
        p.id, [
          opt({ morale: 1.5, board: -0.3, lk: 'press.weightMine', rk: 'press.weightMineR', rv: { player: p.name } }),
          opt({ morale: -1.2, board: 0.5, lk: 'press.weightSignedUp', rk: 'press.weightSignedUpR', rv: { player: p.name } }),
          opt({ morale: 0.8, board: -0.1, lk: 'press.weightRest', rk: 'press.weightRestR', rv: { player: p.name } }),
          opt({ morale: 0, board: -0.1, lk: 'press.noComment', rk: 'press.noCommentR' }),
        ], rng))
    }
  }

  // the hat as the old room had it: one question fewer when the true cards
  // question is one the old room never drew, one more when the old room's
  // cards question is no longer asked. The draws follow the old hat, so the
  // stream is the old stream (QA audit MAJ-1). With pressFacts off neither
  // flag is set and this is 1.9.22's hat: one draw when there are candidates.
  const oldHat = candidates.length - (newCards ? 1 : 0) + (ghostCards ? 1 : 0)
  // NOBODY IS ASKED ABOUT WHO HAS GONE (fan report, 2.0.0). Every room above
  // reads the club's own list, so this should drop nothing; it is the one
  // place that holds the rule for all of them (suitors, contracts, selection,
  // form, the office's knocks), and it drops after the questions were built
  // and numbered, so the dice and the id counter are the old room's. A
  // question that takes its number from one dropped here still has one.
  const built = candidates.slice()
  for (let i = candidates.length - 1; R2.pressFacts && i >= 0; i--) {
    const c = candidates[i]
    if (c.playerId != null && typeof c.qv?.player === 'string' && c.qv.player !== '' && !pressPlayerHere(state, c.playerId, club.id)) candidates.splice(i, 1)
  }
  const roomRoll = oldHat ? rng() : noRoll(state, 1)
  if (candidates.length && roomRoll < 0.75) {
    const chosen = candidates[Math.floor((oldHat ? rng() : noRoll(state, 2)) * candidates.length)]
    // a question that took no number borrows one from a question not asked
    // (built, numbered and dropped, as the old room dropped it)
    if (chosen.id === UNNUMBERED) chosen.id = built.find(c => c !== chosen && c.id !== UNNUMBERED)?.id ?? -state.nextId
    if (!reacted) state.press.push(chosen)
    // the office writes its memo when the man knocks, so that whatever the
    // manager says - or does not say - he is not back next week with the
    // same speech
    if (!reacted && chosen.topic && chosen.playerId != null) rememberAsk(state, chosen.playerId, chosen.topic)
    // keep press list bounded
    if (state.press.length > 40) state.press = state.press.slice(-40)
  } else if (!candidates.length && oldHat && roomRoll < 0.75) rng() // the old room's pick

  // ONE ROOM, ONE QUESTION. A live screenshot showed two outlets asking the
  // word-for-word same question in the same week. Whatever pushed it twice,
  // the room must never print it twice: the first unanswered copy of any
  // wording survives, the rest are dropped. Answered questions are history
  // and stay untouched.
  {
    const seen = new Set<string>()
    state.press = state.press.filter(q =>
      q.answered || (seen.has(q.question) ? false : (seen.add(q.question), true)))
  }
}

/** "the best FLANKER in the competition" - the everyday word for the shirt,
 *  not the position label on his profile. A key, because a French reporter
 *  asks about a troisième ligne aile. */
function posNounKey(p: Player): string {
  const map: Record<string, string> = {
    LP: 'prop', TP: 'prop', HK: 'hooker', LK: 'lock', FL: 'flanker', N8: 'number8',
    SH: 'scrumHalf', FH: 'flyHalf', CE: 'centre', WG: 'winger', FB: 'fullBack',
  }
  return `posNoun.${map[p.pos] ?? 'player'}`
}

/** Apply the chosen answer. */
/**
 * ---- THE DISCIPLINARY HEARING ----
 *
 * This was `(p.id + season * 7 + week * 3) % 3 !== 0`: two clubs in three
 * walked out with a match knocked off the ban, whoever the player was and
 * whatever he had done. The owner's verdict after a season of it (1.5.8) was
 * "reviewing a card seems to always go in my favour - this needs to be more
 * balanced", and a coin that lands your way 67% of the time is not a
 * decision, it is a free go.
 *
 * It now does what a judicial committee does. World Rugby's Regulation 17
 * sets an entry-point sanction by the seriousness of the act, and the
 * mitigation that comes off it - up to half - is earned by an early
 * admission, a clean disciplinary record and conduct at the hearing. Those
 * are facts about THIS player's season, so the hearing reads them:
 *
 *     base                     25%   a hearing you expect to lose
 *     clean record            +28%   no yellow and no other red this season
 *     one yellow only         +12%
 *     one-match ban           +15%   the genuinely marginal call
 *     four matches or more    -12%   not a marginal call
 *     a second red            -20%   the committee has seen him before
 *
 * So a first offender on a one-match ban is a 68% shout and a repeat offender
 * on a long one is close to hopeless, with everything in between reading off
 * the record the manager's own selections built. Across a normal season of
 * reds that lands a little under half - the gamble the FAQ now describes.
 *
 * STILL DETERMINISTIC, and deliberately not on the shared rng: the same save
 * gets the same hearing, because a verdict that changes when you reload is
 * not a verdict.
 */
export function hearingSucceeds(state: GameState, p: Player): boolean {
  let chance = 25
  const yc = p.stats.yc
  const rc = p.stats.rc
  if (yc === 0 && rc <= 1) chance += 28
  else if (yc === 1 && rc <= 1) chance += 12
  if (p.bans <= 1) chance += 15
  else if (p.bans >= 4) chance -= 12
  if (rc >= 2) chance -= 20
  chance = clamp(chance, 8, 75)
  // a spread-out hash rather than `% 3`: the old modulo walked in lockstep
  // with the player id, so two team-mates cited a week apart got the same
  // answer far more often than chance says they should
  const roll = Math.abs((p.id * 2654435761 + state.season * 40503 + state.week * 21023) % 100)
  return roll < chance
}

export function answerPress(state: GameState, pressId: number, optionIndex: number) {
  const item = state.press.find(p => p.id === pressId)
  if (!item || item.answered) return
  const opt = item.options[optionIndex]
  if (!opt) return
  // a sponsorship question whose slot was filled since it was asked is moot:
  // withdrawn, not answered with a signature that cannot happen (commercial.ts
  // dropSlotQuestion says why)
  if (opt.deal && opt.deal.kind !== 'keep' && !slotSignable(state, opt.deal.slot as SlotId)) {
    dropSlotQuestion(state, opt.deal.slot as SlotId)
    return
  }
  // and an academy decision about a lad who has since left or been promoted
  // by hand is withdrawn the same way
  if (opt.acad && !acadCallLive(state, item)) {
    state.press = state.press.filter(q => q.id !== item.id)
    return
  }
  // and a question about a man who has left the club since it was asked
  // (sold, released or loaned out while it sat on the desk): the story has
  // gone cold, so it is withdrawn, as the room shows it (fan report, 2.0.0)
  if (pressSubjectGone(state, item)) {
    state.press = state.press.filter(q => q.id !== item.id)
    return
  }
  // and a dressing-room call about a man it can no longer act on (room.ts)
  if (opt.room && !roomLive(state, item, opt)) {
    state.press = state.press.filter(q => q.id !== item.id)
    return
  }
  item.answered = true
  item.answerLabel = opt.label
  item.alk = opt.lk; item.alv = opt.lv
  item.reaction = opt.reaction
  item.rk = opt.rk; item.rv = opt.rv
  // a public loyalty vow goes on the record - walk it back and it walks with you
  if (opt.vow) state.vowedAt = state.season * 100 + state.week
  // the national-coach question is heard in the federation offices, not the
  // club boardroom - what it moves is the union's confidence
  if (opt.natConf && state.natConfidence != null) {
    state.natConfidence = clamp(state.natConfidence + opt.natConf, 0, 100)
  }
  // a discipline conversation: the incident machine decides whether the
  // response lands, and its verdict becomes the printed reaction
  if (opt.disc && item.incidentId != null) {
    const inc = (state.incidents ?? []).find(i => i.id === item.incidentId)
    if (inc) { const r = applyResponse(state, inc, opt.disc); item.reaction = r.text; item.rk = r.k; item.rv = r.v }
  }
  // a lodged appeal is heard the same day: deterministic verdict, no shared
  // rng - the same save always gets the same hearing
  if (opt.appeal && item.playerId != null) {
    const p = state.players[item.playerId]
    if (p) {
      const upheld = hearingSucceeds(state, p)
      if (upheld && p.bans > 0) {
        p.bans -= 1
        logDecision(state, 'dec.appealUpheld', { player: p.name }, true)
        // The tail is a whole clause and it pluralises, so it travels as a key
        // with `n` on it rather than as a stitched-together string: English
        // switches at one and French at two, and only the reader's dictionary
        // knows which.
        const v = {
          player: p.name, n: p.bans,
          rest_k: p.bans > 0 ? 'news.appealStillToServe' : 'news.appealFreeToPlay',
        }
        state.news.push({
          id: state.nextId++, week: state.week, season: state.season, type: 'injury', read: false,
          subject: tIn('en', 'news.appealUpheldSubj', v),
          body: tIn('en', 'news.appealUpheld', v),
          k: 'news.appealUpheld', v,
          playerId: p.id,
        })
      } else {
        p.bans += 1
        const c = state.clubs[state.userClubId]
        c.boardConfidence = clamp(c.boardConfidence - 2, 0, 100)
        logDecision(state, 'dec.appealDismissed', { player: p.name }, false)
        const v = { player: p.name, n: p.bans }
        state.news.push({
          id: state.nextId++, week: state.week, season: state.season, type: 'injury', read: false,
          subject: tIn('en', 'news.appealDismissedSubj', v),
          body: tIn('en', 'news.appealDismissed', v),
          k: 'news.appealDismissed', v,
          playerId: p.id,
        })
      }
    }
  }
  // the summer academy decision is carried out as it was quoted (acadcall.ts)
  if (opt.acad) resolveAcadCall(state, item, opt)
  // the office's risk-and-reward calls: the split, renewal, the early return
  if (opt.room) resolveRoom(state, item, opt)
  // "Agree - a loan makes sense" now agrees to a loan. It used to be a mood
  // adjustment and a note telling the manager to go and do it himself, which is
  // how a prospect came back the following week asking for the thing his boss
  // had already said yes to.
  if (opt.loan && item.playerId != null) {
    const r = loanOut(state, item.playerId)
    if (!r.ok) {
      // he is in the XV, or too old, or already out: say so rather than print a
      // reaction describing a move that did not happen
      // the reason is filed as English plus its key (why_j), not as the line
      // the screen would show: the press log is in the save, and a French
      // reader must not find the English, nor an English one the French
      item.rk = 'press.loanBlocked'; item.rv = { why: tIn('en', r.k, r.v), why_j: JSON.stringify({ k: r.k, ...r.v }) }
      item.reaction = tIn('en', item.rk, item.rv)
    } else {
      logDecision(state, 'dec.agreedLoan', { player: state.players[item.playerId]?.name ?? '' }, true)
      remember(state, { kind: 'acad-loaned', playerId: item.playerId, clubId: state.userClubId, payload: { name: state.players[item.playerId]?.name ?? '' }, sal: 1 })
    }
  }
  // TALK-BACK (1.7.3): an office answer with a tag is settled by who he is,
  // not by the fixed number on the option (talkback.ts)
  const talk = settleTalk(state, item, opt)
  if (talk) {
    item.fit = talk.fit
    item.rk = talk.rk; item.rv = talk.rv
    item.reaction = tIn('en', talk.rk, talk.rv)
  }
  // "work on it in training first" now does (1.9.10, retrain.ts). With no
  // place in the department free, he is told so rather than promised a
  // programme that never starts.
  if (opt.retrain && item.playerId != null) {
    if (!startRetrain(state, item.playerId, opt.retrain, true)) {
      const v = { player: state.players[item.playerId]?.name ?? '' }
      item.rk = 'training.retrainNoRoom'; item.rv = v
      item.reaction = tIn('en', item.rk, v)
    }
  }
  let playerDelta = 0
  if (item.playerId != null) {
    const p = state.players[item.playerId]
    if (p) {
      const was = p.morale
      const swing = p.pers === 'Temperamental' ? 1.7 : 1
      p.morale = clamp(p.morale + (talk ? talk.morale : opt.morale) * swing, 1, 10)
      if (talk ? talk.unsettle : opt.unsettle) p.morale = clamp(p.morale - 1, 1, 10) // agents circle an unsettled player
      playerDelta = p.morale - was
      // a promise made is a promise recorded - it falls due in a few weeks
      if (opt.pledge && !(state.pledges ?? []).some(pl => pl.playerId === p.id && pl.kind === opt.pledge)) {
        ;(state.pledges ??= []).push({
          playerId: p.id, kind: opt.pledge, week: state.week, season: state.season,
          due: opt.pledge === 'start' ? state.week : pledgeDue(state.week, opt.pledge === 'deal' ? 8 : 6),
          baseApps: p.stats.apps, baseAvail: p.avail ?? 0,
          // a start is owed at the next match played, not by a date (handshake.ts)
          ...(opt.pledge === 'start' ? { baseStarts: p.stats.starts, baseGames: clubGamesPlayed(state, state.userClubId) } : {}),
        })
      }
    }
  }
  // the pre-season decision lands the same week: deterministic trade-offs
  if (opt.camp) {
    const c = state.clubs[state.userClubId]
    const squad = c.players.map(id => state.players[id]).filter((p): p is Player => !!p)
    if (opt.camp === 'heat') {
      // what the option said, not what a flat number says now
      const spent = opt.campMoney ?? campCost(c.budget)
      c.balance -= spent
      for (const p of squad) { p.sharp = clamp(p.sharp + 12, 0, 100); p.morale = clamp(p.morale + 0.3, 1, 10) }
      // AND THE STORY QUOTES THE SAME FIGURE THE BUTTON DID.
      //
      // The cost was scaled to the club's budget, and these three sentences
      // were not: they carried a hard-coded £400k in all six languages. A
      // Championship club paid thirty-eight thousand for the camp and was then
      // told, by its own inbox and its own decision log, that £400k had been
      // well spent. Found by scripts/proportionprobe.ts, which reads the money
      // back out of the prose and compares it with the money that moved.
      const v = { cost: fmtMoney(spent) }
      logDecision(state, 'dec.campHeat', v, true)
      state.news.push({
        id: state.nextId++, week: state.week, season: state.season, type: 'general', read: false,
        subject: tIn('en', 'news.campHeatSubj'),
        body: tIn('en', 'news.campHeat', v),
        k: 'news.campHeat', v,
      })
    } else if (opt.camp === 'home') {
      moveFans(state, 6, 'club', 10, 95)
      for (const p of squad) p.morale = clamp(p.morale + 0.2, 1, 10)
      logDecision(state, 'dec.campHome', undefined, true)
      state.news.push({
        id: state.nextId++, week: state.week, season: state.season, type: 'general', read: false,
        subject: tIn('en', 'news.campHomeSubj'),
        body: tIn('en', 'news.campHome'),
        k: 'news.campHome',
      })
    } else {
      const banked = opt.campMoney ?? tourFee(c.budget)
      c.balance += banked
      moveFans(state, -3, 'club', 10, 95)
      for (const p of squad) p.cond = clamp(p.cond - 8, 20, 100)
      const v = { fee: fmtMoney(banked) }
      logDecision(state, 'dec.campTour', v, false)
      state.news.push({
        id: state.nextId++, week: state.week, season: state.season, type: 'general', read: false,
        subject: tIn('en', 'news.campTourSubj'),
        body: tIn('en', 'news.campTour', v),
        k: 'news.campTour', v,
      })
    }
  }
  // the summer sponsorship decision (25C): the option IS the signature, and
  // what is signed is the offer the button named, stored with it (1.8.1);
  // 'keep' leaves the stopgap the department already took, which signOffer
  // would let you replace any time.
  if (opt.deal && opt.deal.kind !== 'keep') {
    const idx = { long: 0, short: 1, clause: 2 }[opt.deal.kind]
    const offer = opt.deal.offer ?? (idx != null ? offersFor(state, opt.deal.slot as SlotId)[idx] : undefined)
    if (offer) signOffer(state, offer)
  }
  // the expectations decision: the stance stands for the season and
  // boardReaction reads it on every result
  if (opt.stance) {
    state.stance = opt.stance
    const c = state.clubs[state.userClubId]
    // the war chest lands the moment the words are out - and the rollover
    // remembers exactly how much the promise was worth
    // (not under Shoestring or Fire Sale: no board money, prochallenge.ts)
    if (opt.fund && !proBlocksMoney(state)) {
      c.budget += opt.fund
      state.stanceFund = opt.fund
    }
    // the whole room heard the launch speech. The option's morale figure was
    // computed against the club's stature when the question was built, and
    // this item has no playerId, so the per-player branch above never fires -
    // without this loop the squad reaction is a printed number that moves
    // nobody, which is exactly what it was for two versions.
    for (const id of c.players) {
      const p = state.players[id]
      if (p) p.morale = clamp(p.morale + opt.morale, 1, 10)
    }
    logDecision(state,
      opt.stance === 'high' ? 'dec.stanceHigh' : opt.stance === 'safe' ? 'dec.stanceSafe' : 'dec.stanceBoard',
      { fund_k: opt.fund ? 'dec.warChest' : 'common.nothing', fund: opt.fund ? fmtMoney(opt.fund) : '' },
      opt.stance !== 'safe')
  }
  const club = state.clubs[state.userClubId]
  club.boardConfidence = clamp(club.boardConfidence + opt.board * 5, 0, 100)
  // the terraces were listening too (v1.2.2)
  if (opt.fans) moveFans(state, opt.fans * 5, 'manager')
  // "he starts" - so he starts. The weakest man in his position makes way;
  // if nobody in the XV plays there, the last bench slot does.
  if (opt.lock && item.playerId != null) {
    const p = state.players[item.playerId]
    const xv = club.tactic.lineup.slice(0, 15)
    if (p && !xv.includes(p.id)) {
      let at = -1, worst = Infinity
      xv.forEach((id, i) => {
        const q = id != null ? state.players[id] : null
        if (q && q.pos === p.pos && q.ca < worst) { worst = q.ca; at = i }
      })
      if (at < 0) at = xv.findIndex(id => id == null)
      if (at < 0) at = 14
      const out = club.tactic.lineup[at]
      const benchAt = club.tactic.lineup.indexOf(p.id)
      club.tactic.lineup[at] = p.id
      if (benchAt >= 0) club.tactic.lineup[benchAt] = out
    }
  }

  // tone ledger: what you say in public adds up - but words behind the
  // office door are private, and never move the public needle
  if (item.outlet === OFFICE_OUTLET) return
  // the barometer (1.8.0): the whole squad, the needle and the hype, and the
  // record of what the answer did for the coverage card
  applyMoodAnswer(state, item, opt, playerDelta)
  const prev = state.pressTone ?? 0
  if (opt.morale >= 0.5) state.pressTone = clamp(prev + 1, -6, 6)
  else if (opt.morale <= -0.5) state.pressTone = clamp(prev - 1, -6, 6)
  const tone = state.pressTone ?? 0
  if (prev < 4 && tone >= 4) {
    state.news.push({
      id: state.nextId++, week: state.week, season: state.season, type: 'gossip', read: false,
      subject: tIn('en', 'news.toneSwaggerSubj'),
      body: tIn('en', 'news.toneSwagger'),
      k: 'news.toneSwagger',
    })
  }
  if (prev > -4 && tone <= -4) {
    for (const id of club.players) {
      const p = state.players[id]
      if (p) p.morale = clamp(p.morale - 0.5, 1, 10)
    }
    state.news.push({
      id: state.nextId++, week: state.week, season: state.season, type: 'gossip', read: false,
      subject: tIn('en', 'news.toneBruisedSubj'),
      body: tIn('en', 'news.toneBruised'),
      k: 'news.toneBruised',
    })
  }
}
