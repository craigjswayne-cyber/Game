// ---- A MOOD THAT COSTS SOMETHING (1.9.18) ----
//
// Owner, 1 Dec 2026: "Can I check when they leave their mood changes, I want
// to also make sure the mood of players impacts the squad and games. Need to
// make sure its a challenge to balance everything."
//
// Measured that day (scripts/moodimpactprobe.ts, 16 worlds): the mood reaches
// the table, 9.4 points a season between a happy room and a sour one. Two
// things did not hold up. A man whose sale was agreed with the window shut
// carried on exactly as before until the day he left. And a manager could
// leave half a squad unsettled all season and hear from almost none of them:
// about 21 men dipped to 4.5 or under and 0.4 asked to leave, because the only
// letter in the game was the one over minutes (gametime.ts).
//
// Three rules, all at the manager's club and nowhere else:
//
//   WAITING TO GO   A sale agreed while the window is shut lands on the man
//               the day it is agreed. If he wanted out (unsettled, listed or
//               not in the plans) it is a weight off: his mood lifts. If he
//               had not asked to go, he takes it badly, more so a loyal man
//               and less a mercenary; until the window opens his mood cannot
//               climb back and his form slips a little each week, which is
//               what reaches the pitch (form is read shirt by shirt, morale
//               as the XV's average).
//   THE LETTER  A man the manager counts on (key, rotation or squad) whose
//               mood has sat at 4 or under for four weeks running asks to
//               leave, whatever his minutes. Rivals hear (ai.ts already
//               treats a request as gettable). It is withdrawn when his mood
//               is back to 5.5, and never by the team sheet alone. Five
//               mood letters can be open at once and no more: a room that
//               has gone sour under a losing manager sends its five
//               loudest, and the rest wait for an answer to those.
//   THE DRAG    From his third sour week, and for as long as a mood letter
//               is in, his two best friends in the squad lose a little each
//               week, down to Okay and no further, so one sour man makes a
//               flat corner of the room and not a second letter. A friend
//               here is a bond of 30 or more, not bonds.ts's CLOSE (50): a
//               first season seeds friendships up to 36 and none reaches 50
//               (measured: 14 pairs at 30 or more by week 26, none at 50),
//               so the stricter word would have meant a rule that never ran.
//
// RULES IT KEEPS (the same as fallout.ts). The manager's club only, so the
// AI world's balance is untouched. No draws of any kind. Stories go through
// heldnews so the id counter the fixtures seed from never moves. Every effect
// is said in words.
import type { Club, GameState, Player } from './model'
import { clamp } from './rng'
import { tIn, type Vars } from './i18n'
import { fileHeldNews } from './heldnews'
import { statusOf } from './gametime'
import { requestLocked } from './handshake'
import { REQUEST_ANSWER_WEEKS } from './chats'
import { absWeek } from './model'

/** The lift for a man whose wanted move is agreed. */
export const AGREED_LIFT = 1
/** What an unasked-for sale costs the man sold, before his character. */
export const AGREED_HIT = 1.2
/** While he waits, a man sold against his wishes cannot climb above this. */
export const WAIT_CAP = 5
/** Form he loses each week he waits, and where it stops. */
export const WAIT_FORM = 0.2
const WAIT_FORM_FLOOR = 4
/** A mood at or under this counts as a sour week. */
export const SOUR = 4
/** Sour weeks in a row before the letter. Six at first; at six a manager who
 *  named the same XV all season heard from 1.6 men, and the owner asked for
 *  more bite the same day, so four. */
export const SOUR_WEEKS = 4
/** His mood has to be back here for the letter to be withdrawn. */
export const SETTLED = 5.5
/** Sour weeks in a row before his friends feel it. */
export const DRAG_FROM = 3
/** What each close friend loses a week, and where it stops (Okay). */
export const DRAG = 0.12
export const DRAG_FLOOR = 5
/** How strong a bond has to be for his mood to travel along it. */
export const DRAG_BOND = 30
/** Mood letters that can be open at the club at once. Three at first, which
 *  was what held the count down (47 of 282 weeks spent at the cap); five lets
 *  a manager who rotates nobody hear from about three men a season. */
export const MAX_OPEN = 5

/** His two best friends in the senior squad, strongest first. */
function friendsOf(state: GameState, club: Club, p: Player): Player[] {
  const bs = state.bonds
  if (!bs || bs.club !== club.id) return []
  return bs.pairs
    .filter(pr => (pr[0] === p.id || pr[1] === p.id) && pr[2] >= DRAG_BOND)
    .sort((a, b) => b[2] - a[2] || a[0] - b[0] || a[1] - b[1])
    .map(pr => state.players[pr[0] === p.id ? pr[1] : pr[0]])
    .filter((m): m is Player => !!m && m.clubId === club.id && !m.acad && !m.onLoan)
    .slice(0, 2)
}

function story(state: GameState, k: string, v: Vars, type: 'general' | 'contract', playerId: number) {
  fileHeldNews(state, [{
    week: state.week, season: state.season, type, read: false,
    subject: tIn('en', `${k}Subj`, v), body: tIn('en', k, v),
    k, v: v as Record<string, string | number>, playerId,
  }])
}

/** Did he want to go? Read before anything is done to him. */
function wantedOut(state: GameState, club: Club, p: Player): boolean {
  return (p.wantsOut ?? 0) > 0 || !!p.transferListed || p.morale <= 4.5 || statusOf(state, club, p) === 'fringe'
}

/** A sale of one of the manager's men has just been agreed for when the
 *  window opens (ai.respondToOffer). Returns how he took it, for the deal. */
export function saleAgreedFelt(state: GameState, p: Player, buyer: Club): 'wanted' | 'unwanted' | undefined {
  const club = state.clubs[state.userClubId]
  if (!club || p.clubId !== club.id || state.unemployed || p.acad) return undefined
  const v = { player: p.name, club: buyer.name }
  if (wantedOut(state, club, p)) {
    p.morale = clamp(p.morale + AGREED_LIFT, 1, 10)
    story(state, 'news.agreedWanted', v, 'general', p.id)
    return 'wanted'
  }
  const loyal = p.pers === 'Loyal' || p.pers === 'Professional'
  const hired = p.pers === 'Mercenary' || p.pers === 'Ambitious'
  p.morale = clamp(p.morale - AGREED_HIT * (loyal ? 1.3 : hired ? 0.6 : 1), 1, 10)
  story(state, 'news.agreedUnwanted', v, 'general', p.id)
  return 'unwanted'
}

/** The week at the manager's club: the men waiting to go, the sour weeks
 *  counted, the letters written and withdrawn, and the drag on friends. */
export function restlessWeek(state: GameState): void {
  if (state.unemployed) return
  const club = state.clubs[state.userClubId]
  if (!club) return

  // WAITING TO GO
  const waiting = new Set<number>()
  for (const d of state.pendingDeals ?? []) {
    if (d.kind !== 'sell' || d.myClubId !== club.id) continue
    const p = state.players[d.playerId]
    if (!p || p.clubId !== club.id) continue
    waiting.add(p.id)
    if (d.felt !== 'unwanted') continue
    p.morale = Math.min(p.morale, WAIT_CAP)
    p.form = Math.max(Math.min(p.form, WAIT_FORM_FLOOR), p.form - WAIT_FORM)
  }

  const abs = absWeek(state.season, state.week)
  let open = club.players.map(id => state.players[id])
    .filter(p => p && (p.wantsOut ?? 0) > 0 && p.reqWhy === 'mood').length
  for (const id of club.players) {
    const p = state.players[id]
    if (!p || p.acad || p.onLoan || p.loanFrom) continue
    if (!(p.wantsOut ?? 0)) p.reqWhy = undefined

    // the road back: a mood letter goes when the mood does
    if ((p.wantsOut ?? 0) > 0 && p.reqWhy === 'mood' && p.morale >= SETTLED && !p.transferListed && !requestLocked(p)) {
      p.wantsOut = 0
      p.reqAns = 0
      p.reqWhy = undefined
      p.lowWks = 0
      open--
      story(state, 'news.moodRequestWithdrawn', { player: p.name }, 'contract', p.id)
      continue
    }

    // away is not sour: a week injured or with his country neither counts nor clears
    if (p.injury || p.natSquad) continue
    p.lowWks = p.morale <= SOUR ? (p.lowWks ?? 0) + 1 : 0
    const sourFor = p.lowWks ?? 0

    // THE LETTER
    const status = statusOf(state, club, p)
    const counted = status === 'key' || status === 'rotation' || status === 'squad'
    const answered = p.reqAns ?? 0
    const stale = answered > 0 && abs - answered >= REQUEST_ANSWER_WEEKS
    if (counted && sourFor >= SOUR_WEEKS && open < MAX_OPEN && (!(p.wantsOut ?? 0) || stale) && !p.transferListed && p.age <= 33 && !waiting.has(p.id)) {
      if (p.reqWhy !== 'mood' || !(p.wantsOut ?? 0)) open++
      p.wantsOut = Math.max(1, state.week)
      p.reqAns = 0
      p.reqWhy = 'mood'
      story(state, 'news.moodRequest', { player: p.name }, 'contract', p.id)
    }

    // THE DRAG
    const spreading = sourFor >= DRAG_FROM || ((p.wantsOut ?? 0) > 0 && p.reqWhy === 'mood')
    if (!spreading || waiting.has(p.id)) continue
    const friends = friendsOf(state, club, p)
    let felt: Player | null = null
    for (const m of friends) {
      if (m.morale <= DRAG_FLOOR) continue
      m.morale = Math.max(DRAG_FLOOR, m.morale - DRAG)
      felt ??= m
    }
    // said once a season for each man, the first week a friend actually feels it
    if (felt && p.dragS !== state.season) {
      p.dragS = state.season
      story(state, 'news.sourSpreads', { player: p.name, friend: felt.name }, 'general', p.id)
    }
  }
}
