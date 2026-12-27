/**
 * THE TOUCHLINE ON THE 2.0 PAGE (2.0 parity, owner 6 Dec 2026: "Study what's
 * in 1.9.20 in-game and make sure we aren't missing anything like the make
 * penalty choices etc. Players tiring etc etc").
 *
 * Everything the 1.9.20 match screen asks of the manager, in the 2.0 glass:
 *
 *   - the kickable penalty (Panels.tsx DecisionPanel): the mark, the kicker,
 *     posts, corner or tap, and the match waits for the answer;
 *   - half time and the hour (Touchline.tsx TouchlinePanel): the assistant's
 *     notes, his half-time word, the team talk and how the room took it, the
 *     quick game plans and the four dials, replacements and his eye on who is
 *     tiring, and the restart;
 *   - the match-day squad (SquadSheet.tsx): the XV with each man's condition,
 *     rating and flags, the bench with natural cover first, tap one then the
 *     other, swap two shirts, take it all back, the front-row law;
 *   - an injury or a head check stops the game and the sheet opens on him, as
 *     1.9.20 does, and the match waits for a name where the engine waits.
 *
 * The logic is 1.9.20's, line for line where it decides anything, and every
 * answer reaches the engine through the call the 1.9.20 store makes
 * (store/slices/match.ts): resolveDecision, makeSubstitution, swapInjuryCover,
 * coverInjury, swapShirts, undoSubstitution, applyTeamTalk and
 * applyTacticsChange. The words are 1.9.20's own keys.
 */
import { R2 } from '../../game/release2'
import { benchTank } from '../../game/match/subs'
import { markup } from './markup'
// an HIA stand-in sent back when the man passes may come on again (1.9.21)
import { usedUp } from '../../game/match/side'
import { Glyph } from '../../ui/glyphs'
import { t, posName } from '../../game/i18n'
import {
  MAX_SUBS, goalKicker, teamShort, isFrontRower, needsFrontRower, shirtNumber, uncontestedNote,
  makeSubstitution, requestSubstitution, cancelQueuedSub, swapInjuryCover, coverInjury, swapShirts, undoSubstitution, applyTeamTalk, applyTacticsChange,
  type SideCtx, type LiveCtx,
} from '../../game/matchEngine'
import { fieldLineup } from '../../game/match/side'
import { penMark, markAdj, longKickAdj } from '../../game/match/kicking'
import { XV_SLOTS, type GameState, type Player, type Pos } from '../../game/model'
import { injuryDesc } from '../../game/model/text'
import { PRESETS, SLIDER_INFO, sliderReadout } from '../../game/tactics'
import { natPlanOf, NAT_DIALS } from '../../game/natcamp'
import type { HtTone } from '../../game/teamtalk'
import { shortNamer, surname } from '../../game/surname'
import type { MatchEvent } from '../../game/model'
import type { Runner, Stop } from './runner'
import { BRIEF_BY_ID, briefForSeat, type Brief } from '../../game/bench'
import { sortTable } from '../../game/schedule'
import { IcoShirt, IcoBurst, IcoShield, IcoClock } from '../../ui/icons'

/** a bench brief's icon (tacticsArt.tsx BriefIcon, without the component library it sits in) */
const BRIEF_ICO = { shirt: IcoShirt, burst: IcoBurst, shield: IcoShield, clock: IcoClock }
const briefIcon = (b: Brief) => { const k = BRIEF_BY_ID[b]?.icon ?? 'shirt'; return markup(BRIEF_ICO[k] ?? IcoShirt, undefined, `brief:${k}`) }

const glyph = (name: string) => markup(Glyph as never, { name }, `glyph:${name}`)
const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

/** The assistant's word for how much a man has left (SquadSheet.tsx condWord). */
export function condWord(e: number): string {
  return t(e >= 85 ? 'matchday.cwFresh' : e >= 70 ? 'matchday.cwGoingWell' : e >= 55 ? 'matchday.cwBlowing'
    : e >= 40 ? 'matchday.cwTiring' : e >= 25 ? 'matchday.cwEmpty' : 'matchday.cwSpent')
}
/** green, amber, red on the same breaks as the words (SquadSheet.tsx energyTone) */
export const energyTone = (e: number): 'green' | 'amber' | 'red' => e >= 70 ? 'green' : e >= 40 ? 'amber' : 'red'

/** Replacements the manager can still make (SquadSheet.tsx usableChanges). */
export function usableChanges(g: GameState, side: SideCtx, subsUsed: number): number {
  const fit = side.lineup.slice(15).filter(id => {
    const p = id != null ? g.players[id] : null
    return !!p && !p.injury && !side.onPitch.has(p.id) && !usedUp(side, p.id)
  }).length
  return Math.max(0, Math.min(MAX_SUBS - subsUsed, fit))
}

/** who the 1.9.20 sheet was opened for: an injury, a head check, a man the match waits on */
interface SquadMode {
  title?: string
  hurtName?: string
  hurtDesc?: string
  hurtId?: number
  note?: string
  freeCoverId?: number
  waitId?: number
  mustDecide?: boolean
}
type View =
  | { kind: 'decision' }
  | { kind: 'board'; which: 'HT' | 'BRK' | 'paused' }
  | { kind: 'squad'; mode: SquadMode }

/** EVERY ANSWER THE TOUCHLINE GIVES THE MATCH. The test page hands them to the
 *  engine directly (engineActions); the game hands them to the store actions the
 *  1.9.20 screen calls (teamTalk, halfTimeSub, injuryCover, injuryPick,
 *  swapPositions, undoSub, commitSubs, liveTactics), which also note each one
 *  for a resume. The penalty call and the restart are the runner's. */
export interface TouchActions {
  talk: (tone: HtTone) => string
  sub: (offId: number, onId: number) => string
  /** swap the assistant's injury or head-check cover for another man, free */
  coverSwap: (offId: number, onId: number) => string
  /** name the man for a hurt player the match is waiting on (null: play on a man short) */
  injPick: (hurtId: number, onId: number | null) => string
  swap: (aId: number, bId: number) => string
  undo: (inId: number) => string
  /** take back a change still waiting for its set piece */
  unqueue: (inId: number) => void
  /** leaving the sheet commits this stoppage's changes */
  commit: () => void
  /** the club's dials have been changed: the side plays to them now */
  tactics: () => void
}

/** the engine's own calls, as the test page makes them */
export function engineActions(g: GameState, ctx: LiveCtx): TouchActions {
  return {
    talk: tone => applyTeamTalk(g, ctx, tone),
    sub: (a, b) => R2.subsQueued ? requestSubstitution(g, ctx, a, b) : makeSubstitution(g, ctx, a, b),
    unqueue: id => cancelQueuedSub(ctx, id),
    coverSwap: (a, b) => swapInjuryCover(g, ctx, a, b),
    injPick: (h, b) => coverInjury(g, ctx, h, b),
    swap: (a, b) => swapShirts(g, ctx, a, b),
    undo: id => undoSubstitution(g, ctx, id),
    commit: () => {
      if (!(ctx.subStack?.length || ctx.lastSub)) return
      ctx.subStack = []
      ctx.lastSub = null
    },
    tactics: () => applyTacticsChange(g, ctx),
  }
}

export interface TouchlineDeps {
  g: GameState
  runner: Runner
  /** where the answers go; the engine directly when absent */
  actions?: TouchActions
  /** the page's .match */
  match: HTMLElement
  pause: (p: boolean) => void
  /** the engine has new lines or a changed side: the story reads it again */
  changed: () => void
  /** a replacement is asked for and waits on the next stoppage (screen.ts subAsk) */
  waiting?: () => boolean
  /** the story has reached full time (or its ceremony is playing): nothing about
   *  replacements is left to say or to press */
  over?: () => boolean
  /** ASK FOR THE BENCH THE WAY THE SQUAD PUCK DOES (2.0.0, QA E3): the note about a
   *  tiring man goes through the screen's rule for replacements at a stoppage
   *  (release2 subsAtStoppage), so in open play it is an ask and the bench opens
   *  only once the ball is dead. Absent: the bench at once, as 1.9.21. */
  askSquad?: () => void
  /** THE MATCH FLOW (2.0.0, flow.ts): the strip, possession and tackles so far, as a
   *  panel for the sheets on a tablet on its side */
  flow?: () => string
}
export interface Touchline {
  /** the story has told everything played: open whatever the match is waiting on */
  atStop: (s: Stop | null) => boolean
  /** the story has reached line i: injuries and head checks stop the game; tiring men are flagged */
  passed: (i: number) => void
  /** the Squad puck */
  openSquad: () => void
  /** the Play puck: true when the touchline answered it */
  onPlay: () => boolean
  /** a sheet is up */
  busy: () => boolean
  /** the status line and the squad badge, as the side stands */
  status: () => void
  /** after the walk-out replays the match: nothing more to ask */
  reset: (i: number) => void
}

export function createTouchline(d: TouchlineDeps): Touchline {
  const { g, runner, match } = d
  const ctx = runner.ctx
  const A = d.actions ?? engineActions(g, ctx)
  const host = document.createElement('div')
  host.className = 'tl glass'
  host.setAttribute('role', 'dialog')
  host.hidden = true
  match.appendChild(host)
  const nudge = document.createElement('button')
  nudge.type = 'button'
  nudge.className = 'tl-nudge glass'
  nudge.hidden = true
  match.querySelector('.controls')?.prepend(nudge)

  const mineOf = (): SideCtx | null => !ctx.userSideId ? null : ctx.home.teamId === ctx.userSideId ? ctx.home : ctx.away
  const isClubMatch = () => ctx.userSideId === g.userClubId
  const stack: View[] = []
  let view: View | null = null
  /** lines the touchline has already read (injuries, head checks) */
  let seen = -1
  const queue: SquadMode[] = []
  const flagged = new Set<number>()
  let nudgeTimer = 0

  // ---- where the sheet sits: between the scorebug and the controls on a
  // tall phone; over the pitch, left of the stats column, on its side ----
  // (as tall as what it holds, never taller than the room)
  // wide is the page's flag on the test page and the shadow host's in the game (game.ts)
  const isWide = () => document.documentElement.classList.contains('wide')
    || !!((match.getRootNode() as ShadowRoot).host as HTMLElement | undefined)?.classList?.contains('wide')
  const place = () => {
    const box = match.getBoundingClientRect()
    let top: number, bottom: number
    if (isWide()) {
      // A SCREEN OF ITS OWN (2.0.0, Craig, 21 Dec 18:50, tablet landscape: "Team and
      // sub should be on a screen that takes over the main screen over split screen.
      // Then you return to the game"): the squad, half time and the calls fill
      // everything under the top bar, and closing them is back to the pitch
      const ad = match.querySelector('.ad')?.getBoundingClientRect(), sb = match.querySelector('.scorebug')!.getBoundingClientRect()
      top = Math.round(sb.bottom - box.top)
      bottom = ad ? Math.round(box.bottom - ad.top) : 0
      host.style.setProperty('--tl-right', '0px')
    } else {
      const sb = match.querySelector('.scorebug')!.getBoundingClientRect(), ctl = match.querySelector('.controls')!.getBoundingClientRect()
      top = Math.round(sb.bottom - box.top + 8)
      bottom = Math.round(box.bottom - ctl.top + 6)
      host.style.setProperty('--tl-right', '12px')
    }
    // THE GAME'S TEXT SIZE IS A ZOOM (App.tsx): rects come back in screen pixels and
    // a length set here is zoomed again, so at 1.3 the sheet ran 30% past its room and
    // down over the controls and the commentary. Measured back to the page's own pixels
    // (the ratio of the drawn box to its layout box, whichever way the engine reports it).
    const z = match.offsetHeight > 0 ? box.height / match.offsetHeight : 1
    top = top / z; bottom = bottom / z
    if (isWide() && z !== 1) host.style.setProperty('--tl-right', `${Math.round(parseFloat(host.style.getPropertyValue('--tl-right')) / z)}px`)
    let room = Math.round(box.height / z - top - bottom)
    // LARGE TEXT ON A SMALL PHONE (27 Dec 2026): under the scorebug there is no room
    // for a single player, and a sheet forced taller lay over the dock. It takes
    // the scorebug's place instead, and hands it back when it closes.
    if (!isWide() && room < 260) {
      const bug = match.querySelector('.scorebug')?.getBoundingClientRect()
      if (bug) { const up = (bug.top - box.top) / z; room = Math.round(room + top - up); top = up }
    }
    host.style.setProperty('--tl-top', `${Math.round(top)}px`)
    host.style.setProperty('--tl-max', `${room}px`)
    // large text on a small phone leaves so little that a head held at the top covers the list
    host.classList.toggle('short', room < 300)
  }
  // THE SHEET SITS UNDER THE SCOREBUG AS IT IS NOW (Craig, 17 Dec 23:07: half time
  // opened half way down the page while the hour sat right under the bug). The bug
  // can be taller for a moment when the sheet is placed (the half-time stats card),
  // so the sheet follows the bug and the controls as they change, not only the page.
  // and the dock closes up where five full pucks are wider than the screen (large text, 360 wide)
  { const ro = new ResizeObserver(() => { match.classList.toggle('narrow', match.offsetWidth < 300); if (view) place() }); ro.observe(match)
    for (const sel of ['.scorebug', '.controls']) { const el = match.querySelector(sel); if (el) ro.observe(el) } }

  // ---- the assistant's whisper (Touchline.tsx): who is gassed, who is
  // struggling, who is on thin ice ----
  const advice = (mine: SideCtx): string[] => {
    const out: string[] = []
    const bench = mine.lineup.slice(15).map(id => id != null ? g.players[id] : null)
      .filter(p => p && !p.injury && !mine.onPitch.has(p.id) && !usedUp(mine, p.id))
    if (ctx.subsUsed < 5) {
      const tired = [...mine.onPitch].map(id => ({ p: g.players[id], e: mine.energy.get(id) ?? 100 }))
        .filter(x => x.p && x.e < 38).sort((a, b) => a.e - b.e)
      for (const { p, e } of tired.slice(0, 2)) {
        const cover = bench.find(b => b && (b.pos === p.pos || b.alt.includes(p.pos)))
        out.push(cover
          ? t('matchday.adviceTiredCover', { player: p.name, word: condWord(e), cover: cover.name, pos: posName(p.pos) })
          : t('matchday.adviceTired', { player: p.name, word: condWord(e) }))
      }
    }
    const min = ctx.tick * 4
    if (min >= 45) {
      const poor = [...mine.ratings.entries()].map(([id, r]) => ({ p: g.players[id], r }))
        .filter(x => x.p && mine.onPitch.has(x.p.id) && x.r < 4.6).sort((a, b) => a.r - b.r)[0]
      if (poor) out.push(t('matchday.advicePoor', { player: poor.p.name, rating: poor.r.toFixed(1) }))
    }
    // only the lines the story has told: the engine is a tick or so ahead of them
    for (const e of ctx.events.slice(0, seen + 1)) {
      if (e.type === 'YC' && e.playerId != null && mine.onPitch.has(e.playerId) && (mine.yellowUntil.get(e.playerId) ?? 0) <= min) {
        const p = g.players[e.playerId]
        if (p) out.push(t('matchday.adviceCard', { player: p.name }))
        break
      }
    }
    return out
  }

  /** the dials the board moves: the club's, or at a Test the national plan's */
  const dialsOf = (): Record<typeof SLIDER_INFO[number]['key'], number> => {
    const plan = !isClubMatch() ? natPlanOf(g) : null
    return plan ?? g.clubs[g.userClubId].tactic
  }

  // ---- open, close, draw ----
  const show = (v: View) => {
    if (view) stack.push(view)
    view = v
    if (v.kind === 'squad') initSquad(v.mode)
    d.pause(true)
    nudge.hidden = true
    host.hidden = false
    match.classList.add('tl-open')
    place()
    draw()
    host.scrollTop = 0
    if (v.kind === 'squad') toBench()
  }
  /** WHEN THE MATCH WAITS ON A REPLACEMENT (QA MIN-1): the bench sat 15 rows down,
   *  under the fold of a 915px phone, so the one tap play was waiting for meant a
   *  scroll first. The sheet opens with the bench just under its heading. */
  const toBench = () => {
    if (view?.kind !== 'squad' || !squadModel().isWait) return
    const col = host.querySelector<HTMLElement>('[data-bench-col]')
    const top = host.querySelector<HTMLElement>('.tl-top')
    if (!col) return
    const y = col.getBoundingClientRect().top - host.getBoundingClientRect().top + host.scrollTop
    host.scrollTop = Math.max(0, y - (top?.offsetHeight ?? 0) - 14 - 6)
  }
  const close = (resume: boolean) => {
    view = stack.pop() ?? null
    if (view) { draw(); return }
    host.hidden = true
    host.innerHTML = ''
    match.classList.remove('tl-open')
    status()
    // a man the touchline still owes a sheet (two hurt in one passage of play)
    const next = queue.shift()
    if (next) { show({ kind: 'squad', mode: next }); return }
    if (resume) d.pause(false)
  }
  const draw = () => {
    if (!view) return
    host.dataset.view = view.kind === 'board' ? view.which : view.kind
    place()
    host.innerHTML = view.kind === 'decision' ? decisionHtml() : view.kind === 'board' ? boardHtml(view.which) : squadHtml()
    status()
  }

  // ---- THE KICKABLE PENALTY (Panels.tsx DecisionPanel) ----
  const decisionHtml = () => {
    const mine = mineOf()!
    const opp = mine === ctx.home ? ctx.away : ctx.home
    const diff = mine.score - opp.score
    const kicker = goalKicker(g, mine)
    const dc = ctx.decision
    const mark = penMark(ctx, mine, dc?.wide ?? 0, dc?.fld ?? ctx.field)
    const acrossM = Math.round(Math.abs(mark.wide))
    const adj = markAdj(mark) + longKickAdj(mark)
    const markLine = t(acrossM < 5 ? 'matchday.penMarkFront' : mark.wide < 0 ? 'matchday.penMarkLeft' : 'matchday.penMarkRight', { dist: mark.dist, wide: acrossM })
    const markWord = t(adj >= 0.04 ? 'matchday.penMarkEasy' : adj <= -0.1 ? 'matchday.penMarkHard' : 'matchday.penMarkFair')
    // the score the scorebug's way round, home first, whoever is asked (QA MIN-3);
    // "1 ahead" or "3 behind" after it says which side the call is for
    const options = [
      { id: 'posts', icon: 'posts', name: t('matchday.optPosts'),
        desc: t(adj <= -0.1 ? 'matchday.optPostsDHard' : diff < 0 && diff >= -3 ? 'matchday.optPostsDLead' : 'matchday.optPostsD',
          { kicker: kicker ? kicker.name : t('matchday.yourKicker') }) },
      { id: 'corner', icon: 'attack', name: t('matchday.optCorner'), desc: t('matchday.optCornerD') },
      { id: 'tap', icon: 'bolt', name: t('matchday.optTap'), desc: t('matchday.optTapD') },
    ]
    return `<div class="tl-head"><b>${esc(t('matchday.penCall'))}</b></div>
      <div class="tl-mark" data-pen-mark><b>${esc(markLine)}</b> ${esc(markWord)}</div>
      <div class="tl-options">${options.map(o => `<button type="button" class="tl-opt" data-pen="${o.id}"><i>${glyph(o.icon)}</i><span><b>${esc(o.name)}</b><em>${esc(o.desc)}</em></span></button>`).join('')}</div>`
      + tableHtml()
  }

  // ---- THE STORY SO FAR (1.9.20 Live.tsx, audit 20E): at a call, every score with the
  // running total; at the intervals, who got the points (ScoreCard.tsx); and for a league
  // afternoon the table around him as it stood at kick-off. Only the lines the story has told.
  const told = () => ctx.events.slice(0, seen + 1)
  const nameOf = (e: MatchEvent) => e.playerId != null ? g.players[e.playerId]?.name ?? e.playerName ?? teamShort(g, e.teamId ?? '') : e.playerName ?? teamShort(g, e.teamId ?? '')
  const storyHtml = (interval: boolean) => {
    const lines = told()
    // initial and surname where two on the pitch share one (QA MIN-4)
    const short = shortNamer([
      ...[...ctx.home.lineup, ...ctx.away.lineup].map(id => (id != null ? g.players[id]?.name ?? '' : '')),
      ...lines.map(e => (e.playerId != null ? g.players[e.playerId]?.name ?? e.playerName ?? '' : e.playerName ?? '')),
    ])
    if (!interval) {
      const scores = lines.filter(e => e.type === 'TRY' || e.type === 'PEN' || e.type === 'DG')
      return `<div class="tl-story" data-story-so-far><em>${esc(t('matchday.storySoFar'))}</em>${scores.length ? scores.map(e =>
        `<div class="tl-sline"><span>${Math.min(80, e.min)}'</span><span>${esc(nameOf(e))}</span><b>${e.homeScore}-${e.awayScore}</b></div>`).join('')
        : `<p class="tl-meta">${esc(t('matchday.noScores'))}</p>`}</div>`
    }
    const side = (teamId: string) => {
      const tries = new Map<string, number[]>(), kicks = new Map<string, { c: number; p: number; dg: number }>()
      for (const e of lines) {
        if (e.teamId !== teamId) continue
        const full = e.playerId != null ? g.players[e.playerId]?.name : e.playerName
        if (!full) continue
        const who = short(full)
        if (e.type === 'TRY') tries.set(who, [...(tries.get(who) ?? []), Math.min(80, e.min)])
        else if (e.type === 'CON' || e.type === 'PEN' || e.type === 'DG') {
          const k = kicks.get(who) ?? { c: 0, p: 0, dg: 0 }
          if (e.type === 'CON') k.c++; else if (e.type === 'PEN') k.p++; else k.dg++
          kicks.set(who, k)
        }
      }
      return `<div class="tl-scorers">${[...tries].map(([who, m]) => `<p><i>${glyph('ball')}</i>${esc(who)} <span>${m.map(x => `${x}'`).join(' ')}</span></p>`).join('')}${
        [...kicks].map(([who, k]) => `<p><i>${glyph('posts')}</i>${esc(who)} <span>(${[k.c && `${k.c}c`, k.p && `${k.p}p`, k.dg && `${k.dg}dg`].filter(Boolean).join(', ')})</span></p>`).join('')}</div>`
    }
    const last = lines[lines.length - 1]
    return `<div class="tl-story" data-story-so-far><em>${esc(t('matchday.storySoFar'))}</em>
      <div class="tl-sc"><b>${esc(teamShort(g, ctx.fx.homeId))}</b><strong>${last?.homeScore ?? 0} – ${last?.awayScore ?? 0}</strong><b>${esc(teamShort(g, ctx.fx.awayId))}</b></div>
      <div class="tl-sides">${side(ctx.fx.homeId)}${side(ctx.fx.awayId)}</div></div>`
  }
  const tableHtml = () => {
    const comp = g.comps[ctx.fx.compId]
    const order = comp?.type === 'league' && comp.id === g.clubs[g.userClubId]?.leagueId ? sortTable(comp.table) : null
    const me = order ? order.findIndex(r => r.teamId === g.userClubId) : -1
    if (!order || me < 0 || order[me].p <= 0) return ''
    const from = Math.max(0, Math.min(me - 1, order.length - 4))
    return `<div class="tl-story tl-table" data-as-it-stood><em>${esc(t('matchday.asItStood'))}</em>${order.slice(from, from + 4).map(r =>
      `<div class="tl-sline${r.teamId === g.userClubId ? ' us' : ''}"><span>${order.indexOf(r) + 1}</span><span>${esc(teamShort(g, r.teamId))}</span><b>${esc(t('matchday.ptsShort', { n: r.pts }))}</b></div>`).join('')}</div>`
  }

  // ---- HALF TIME, THE HOUR, A PAUSE (Touchline.tsx TouchlinePanel) ----
  /** what a dial row says when its name is tapped */
  let explain = ''
  const endsHtml = (s: typeof SLIDER_INFO[number]) => `<small class="tl-ends"><i>${esc(t(s.lo))}</i><i>${esc(t(s.hi))}</i></small>`
  /** THE SIDE'S TACTICS on a sheet: a Test's four dials, or the club's quick plans and dials */
  const tacticsHtml = () => {
    const club = g.clubs[g.userClubId], mine = mineOf()
    let html = ''
    // A TEST HAS A TOUCHLINE TOO (Touchline.tsx, 1.9.14): the national plan's four dials
    const plan = !isClubMatch() && g.natTeam && mine?.teamId === g.natTeam ? natPlanOf(g) : null
    if (plan) {
      html += `<em class="tl-label">${esc(t('testday.plan'))} <span>${esc(t('matchday.tapAName'))}</span></em><div class="tl-dials">${NAT_DIALS.map(k => { const s = SLIDER_INFO.find(x => x.key === k)!; return `<label class="tl-dial" data-dial="${k}" data-nat-dial="${k}"><span data-explain="${k}">${esc(t(s.label))}</span><input type="range" min="0" max="100" value="${plan[k]}" aria-label="${esc(t(s.label))}" aria-valuetext="${plan[k]}: ${esc(sliderReadout(k, plan[k]))}"><b>${plan[k]}</b>${endsHtml(s)}</label>` }).join('')}</div>`
      html += `<p class="tl-explain"${explain ? '' : ' hidden'}>${esc(explain)}</p>`
    }
    if (isClubMatch() && club) {
      html += `<em class="tl-label">${esc(t('matchday.quickPlans'))}</em><div class="tl-chips tl-plans">${PRESETS.map(p => `<button type="button" class="tl-chip" data-preset="${p.id}" title="${esc(t(p.desc))}"><i>${glyph(p.icon)}</i>${esc(t(p.name))}</button>`).join('')}</div>`
      html += `<em class="tl-label">${esc(t('matchday.inMatchTactics'))} <span>${esc(t('matchday.tapAName'))}</span></em><div class="tl-dials">${SLIDER_INFO.map(s => `<label class="tl-dial" data-dial="${s.key}"><span data-explain="${s.key}">${esc(t(s.label))}</span><input type="range" min="0" max="100" value="${club.tactic[s.key]}" aria-label="${esc(t(s.label))}" aria-valuetext="${club.tactic[s.key]}: ${esc(sliderReadout(s.key, club.tactic[s.key]))}"><b>${club.tactic[s.key]}</b>${endsHtml(s)}</label>`).join('')}</div>`
      html += `<p class="tl-explain"${explain ? '' : ' hidden'}>${esc(explain)}</p>`
    }
    return html
  }
  const boardHtml = (which: 'HT' | 'BRK' | 'paused') => {
    const mine = mineOf()!
    const title = t(which === 'HT' ? 'matchday.halfTimeTitle' : which === 'BRK' ? 'matchday.breakTitle' : 'matchday.pausedTitle')
    const notes = advice(mine).slice(0, 3)
    const head = `<div class="tl-head"><b>${esc(title)}</b></div>` + (which !== 'paused' ? storyHtml(true) : '')
    let html = isWide() ? '' : head
    if (notes.length) html += `<div class="tl-notes"><em>${esc(t('matchday.assistantNotes'))}</em>${notes.map(n => `<p>${esc(n)}</p>`).join('')}</div>`
    // no assistant's word at half time (owner, 20 Dec): the story so far and the talk are enough
    if (which === 'HT') {
      if (!ctx.talkUsed) {
        const talks: [HtTone, string][] = [['calm', 'matchday.talkCalm'], ['faith', 'matchday.talkFaith'], ['praise', 'matchday.talkPraise'],
          ['fire', 'matchday.talkFire'], ['demand', 'matchday.talkDemand'], ['criticise', 'matchday.talkCriticise']]
        html += `<em class="tl-label">${esc(t('matchday.teamTalk'))}</em><div class="tl-talks">${talks.map(([k, l]) => `<button type="button" class="tl-pill" data-talk="${k}">${esc(t(l))}</button>`).join('')}</div>`
      } else html += isWide() ? xvHtml(mine) : reactionsHtml(mine)
    }
    const left = usableChanges(g, mine, ctx.subsUsed)
    let team = `<em class="tl-label">${esc(t('matchday.replacementsLeft', { left, max: MAX_SUBS }))}</em>`
    team += `<button type="button" class="tl-wide" data-act="squad"${ctx.subsUsed >= MAX_SUBS ? ' disabled' : ''}>${glyph('team')}${esc(t(ctx.subsUsed >= MAX_SUBS ? 'matchday.allChangesUsed' : 'matchday.makeReplacements'))}</button>`
    team += eyeHtml(mine)
    if (which !== 'paused') team += tableHtml()
    // on a tablet on its side, how the match has gone so far, under the changes
    if (isWide() && which !== 'paused' && d.flow) team += `<em class="tl-label">${esc(t('world.flowLabel'))}</em>${d.flow()}`
    // SPLIT ON A TABLET ON ITS SIDE (2.0.0, Craig, 21 Dec 19:14: "team on left,
    // tactics on the right"): the story, the talk and the changes on the left, the
    // plans and dials on the right
    // (the title and the story so far head the right-hand side: Craig, 21 Dec 19:25)
    if (isWide()) html = `<div class="tl-split"><div class="tl-side">${html}${team}</div><div class="tl-side">${head}${tacticsHtml()}`
    else html += tacticsHtml() + team
    html += `<button type="button" class="tl-go" data-act="go">${esc(t(which === 'HT' ? 'matchday.startSecondHalf' : which === 'BRK' ? 'matchday.playFinalQuarter' : 'matchday.resumePlay'))}</button>`
    if (isWide()) html += '</div></div>'
    return html
  }
  /** THE XV AT A GLANCE (2.0.0, Craig, 21 Dec 19:44: "Once the team talk has been
   *  picked, it should show the xv"): on a tablet, once the talk is given, the side
   *  as it stands takes its place, shirt, name, rating and legs; a row opens the squad */
  const xvHtml = (mine: SideCtx) => {
    const M = squadModel()
    let html = `<em class="tl-label">${esc(t('matchday.onThePitch'))}</em><div class="tl-col tl-xv">`
    for (const { shirt, p } of M.xv) {
      const e = Math.round(mine.energy.get(p.id) ?? 70)
      const r = mine.ratings.get(p.id)
      html += `<button type="button" class="tl-row" data-act="squad"><span class="n">${shirt}</span><span class="pos">${esc(p.pos)}</span><span class="nm" title="${esc(p.name)}">${esc(surname(p.name))}</span>${r != null ? `<span class="rt">${r.toFixed(1)}</span>` : '<span class="rt"></span>'}<span class="nrg ${energyTone(e)}" title="${esc(condWord(e))}">${e}%</span></button>`
    }
    return html + '</div>'
  }
  /** HOW THEY TOOK IT (TalkReactions.tsx), the room after the talk */
  const reactionsHtml = (mine: SideCtx) => {
    const reads = ctx.htReads ?? []
    if (!reads.length) return talkMsg ? `<p class="tl-meta">${esc(talkMsg)}</p>` : ''
    const up = reads.filter(r => r.dir > 0).length, down = reads.filter(r => r.dir < 0).length
    const shirt = (pid: number) => { const i = mine.lineup.indexOf(pid); return i < 0 ? '' : i < 15 ? String(XV_SLOTS[i].shirt) : String(i + 1) }
    return `<div class="tl-room" data-talk-reactions="${reads.length}"><em>${esc(t('tt.reactions'))}</em>${talkMsg ? `<p class="tl-meta">${esc(talkMsg)}</p>` : ''}
      <p class="tl-sum">${esc(t('tt.summary', { up, flat: reads.length - up - down, down }))}</p>
      <ul>${reads.map(r => { const p = g.players[r.pid]; return p ? `<li><span>${shirt(r.pid)}</span><span>${esc(p.name)}</span><i class="${r.dir > 0 ? 'up' : r.dir < 0 ? 'down' : 'flat'}">${esc(t(r.k))}</i></li>` : '' }).join('')}</ul></div>`
  }
  /** THE ASSISTANT'S EYE (SquadSheet.tsx EnergyBars): the six with least left */
  const eyeHtml = (mine: SideCtx) => {
    const rows = mine.lineup.slice(0, 15).map(id => id != null ? g.players[id] : null)
      .filter((p): p is Player => !!p && mine.onPitch.has(p.id))
      .map(p => ({ p, e: mine.energy.get(p.id) ?? 70 })).sort((a, b) => a.e - b.e).slice(0, 6)
    return `<div class="tl-eye"><em>${esc(t('matchday.assistantsEye'))}</em>${rows.map(({ p, e }) =>
      `<div class="tl-bar"><span>${esc(p.name)}</span><i><b class="${energyTone(e)}" style="width:${Math.round(e)}%"></b></i><span><b>${Math.round(e)}%</b> ${esc(condWord(e))}</span></div>`).join('')}</div>`
  }
  let talkMsg = ''

  // ---- THE MATCH-DAY SQUAD (SquadSheet.tsx) ----
  let sq = { mode: {} as SquadMode, offId: null as number | null, freeLeft: false, decided: false, log: [] as string[], made: 0 }
  const waiting = (m: SquadMode) => m.waitId != null && !!ctx.injWait?.some(w => w.hurtId === m.waitId)
  const initSquad = (mode: SquadMode) => {
    const mine = mineOf()!
    const coverOn = mode.freeCoverId != null && mine.onPitch.has(mode.freeCoverId) && fieldLineup(mine).slice(0, 15).includes(mode.freeCoverId)
    sq = { mode, offId: mode.waitId != null && waiting(mode) ? mode.waitId : coverOn ? mode.freeCoverId! : null, freeLeft: coverOn, decided: false, log: [], made: 0 }
  }
  /** everything the sheet decides with, worked out as 1.9.20 works it out */
  const squadModel = () => {
    const mine = mineOf()!
    const m = sq.mode
    // changes waiting for their set piece count against the law already
    const queued = ctx.subQueue ?? []
    const qOff = new Set(queued.map(q => q.outId)), qOn = new Set(queued.map(q => q.inId))
    const lawLeft = MAX_SUBS - ctx.subsUsed - queued.length
    const worn = fieldLineup(mine)
    const xv = worn.slice(0, 15).map((id, i) => ({
      shirt: (id != null ? shirtNumber(mine, id) : undefined) ?? i + 1, p: id != null ? g.players[id] : null,
    })).filter((r): r is { shirt: number; p: Player } => !!r.p)
    const fresh = mine.lineup.slice(15).map(id => (id != null ? g.players[id] : null))
      .filter((p): p is Player => !!p && !p.injury && !mine.onPitch.has(p.id) && !usedUp(mine, p.id))
    const waitP = m.waitId != null && waiting(m) ? g.players[m.waitId] : null
    // with the bench spent, a replaced front-rower may come back on for an injured one (Law 3.35)
    const bench = fresh.length || !waitP || !isFrontRower(waitP) ? fresh : mine.lineup.slice(15)
      .map(id => (id != null ? g.players[id] : null))
      .filter((p): p is Player => !!p && !p.injury && !mine.onPitch.has(p.id) && mine.ratings.has(p.id) && isFrontRower(p)
        && !mine.binned.has(p.id) && !mine.sentOff?.has(p.id))
    const left = Math.min(lawLeft, bench.filter(p => !qOn.has(p.id)).length)
    const off = sq.offId != null ? g.players[sq.offId] : null
    const offSlot = sq.offId != null ? worn.indexOf(sq.offId) : -1
    const shirtPos: Pos | null = off ? (offSlot >= 0 && offSlot < 15 ? XV_SLOTS[offSlot].pos : off.pos) : null
    const covers = (p: Player) => !!shirtPos && (p.pos === shirtPos || p.alt.includes(shirtPos))
    const benchSorted = [...bench].sort((a, b) => Number(covers(b)) - Number(covers(a)) || b.ca - a.ca)
    const isFreeSwap = sq.freeLeft && sq.offId != null && sq.offId === m.freeCoverId
    const frShirt = offSlot >= 0 && offSlot <= 2
    const frOnly = off ? needsFrontRower(g, mine, off.id, isFreeSwap ? off.id : undefined) : false
    const blocked = (p: Player) => frOnly && !isFrontRower(p)
    const hurtP = m.hurtId != null ? g.players[m.hurtId] : null
    const isWait = !!waitP && sq.offId === waitP.id
    const coverOn = m.freeCoverId != null && mine.onPitch.has(m.freeCoverId)
    // THE ASSISTANT'S COVER ALREADY ON IS A DECISION MADE (overnight play test, Major 6):
    // keeping him needed a tap on his row and then the confirm, both under the dock at
    // 390x844, so the sheet looked like a frozen match and Play did nothing. With the
    // cover on the pitch the sheet is settled: Play closes it and keeps him.
    const settled = m.waitId != null ? !waiting(m) : !m.mustDecide || sq.decided || !sq.freeLeft || coverOn
    return { mine, queued, qOff, qOn, lawLeft, xv, waitP, bench, benchSorted, left, off, shirtPos, covers, isFreeSwap, frShirt, frOnly, blocked, hurtP, isWait, coverOn, settled }
  }
  const squadHtml = () => {
    const M = squadModel()
    const { mine, off } = M
    const m = sq.mode
    // A WAIT WITH NOBODY TO SEND ON: the engine plays on a man short, as the hint says
    if (M.waitP && M.bench.length === 0 && m.waitId != null) { A.injPick(m.waitId, null); d.changed() }
    const hint = M.hurtP && !M.coverOn && M.bench.length === 0 ? t('matchday.injNoCover')
      : M.isFreeSwap && off ? t('matchday.hintFree', { player: off.name })
      : M.isWait && off ? t('matchday.hintInjured')
      : off ? t('matchday.hintArmed', { player: off.name })
      : M.left <= 0 ? t('matchday.hintNoneLeft') : t('matchday.hintTap')
    let html = `<div class="tl-top"><div class="tl-head"><b>${esc(m.title ?? t('matchday.matchDaySquad'))}</b></div>`
    // the title names him; this line says how badly, the hint what to do
    // (three lines had all said he was off, and the name broke over two: owner, 19 Dec)
    if (m.hurtName && m.hurtDesc) html += `<div class="tl-casualty">${glyph('medical')}<span>${esc(m.hurtDesc)}</span></div>`
    const unc = M.hurtP ? uncontestedNote(g, ctx, mine) : null
    if (unc) html += `<p class="tl-hint"><b>${esc(t(unc.k, unc.v))}</b></p>`
    html += `<p class="tl-hint">${m.note ? `${esc(m.note)} ` : ''}${esc(hint)}</p></div>`
    if (M.queued.length) {
      html += `<div class="tl-queued" data-queued><em>${esc(t('matchday.queuedHead'))}</em>${M.queued.map(q => `<div><span>${esc(t('matchday.queuedRow', { on: g.players[q.inId]?.name ?? '', off: g.players[q.outId]?.name ?? '' }))}</span><button type="button" class="tl-pill" data-unq="${q.inId}">${esc(t('matchday.queuedCancel'))}</button></div>`).join('')}</div>`
    }
    // two men with one surname (Ollie and Lewis Chessum) get their initials (QA, 6 Dec 2026)
    const sn = new Map<string, number>()
    for (const p of [...M.xv.map(x => x.p), ...M.benchSorted]) sn.set(surname(p.name), (sn.get(surname(p.name)) ?? 0) + 1)
    const nm = (p: Player) => (sn.get(surname(p.name)) ?? 0) > 1 ? `${p.name.trim()[0]}. ${surname(p.name)}` : surname(p.name)
    html += `<div class="tl-cols"><div class="tl-col"><em>${esc(t('matchday.onThePitch'))}</em>`
    for (const { shirt, p } of M.xv) {
      const on = mine.onPitch.has(p.id)
      const e = Math.round(mine.energy.get(p.id) ?? 70)
      const r = mine.ratings.get(p.id)
      const binned = (mine.yellowUntil.get(p.id) ?? 0) > ctx.tick * 4
      const canFree = sq.freeLeft && p.id === m.freeCoverId
      const dis = p.id === M.waitP?.id ? false : !!M.waitP || !on || M.qOff.has(p.id) || (M.lawLeft <= 0 && !canFree)
      html += `<button type="button" class="tl-row${sq.offId === p.id ? ' armed' : ''}" data-xv="${p.id}"${dis ? ' disabled' : ''}>
        <span class="n">${shirt}</span><span class="pos">${esc(p.pos)}</span><span class="nm" title="${esc(p.name)}">${esc(nm(p))}</span>
        ${M.qOff.has(p.id) ? '<i class="flag q">⇄</i>' : ''}${binned ? `<i class="flag yc" title="${esc(t('matchday.inTheBin'))}"></i>` : ''}${p.injury ? `<i class="flag med" title="${esc(t('matchday.injuredFlag'))}">${glyph('medical')}</i>` : ''}${!on && !binned && !p.injury ? `<i class="flag rc" title="${esc(t('matchday.sentOff'))}"></i>` : ''}
        ${r != null ? `<span class="rt">${r.toFixed(1)}</span>` : '<span class="rt"></span>'}<span class="nrg ${energyTone(e)}" title="${esc(condWord(e))}">${e}%</span></button>`
    }
    // THE BENCH AT THE FOOT OF THE SHEET (owner, 6 Dec 19:12: "bench should be down the bottom in-game")
    html += `</div><div class="tl-col tl-bench" data-bench-col><em>${esc(M.shirtPos ? t('matchday.benchCover', { pos: posName(M.shirtPos) }) : t('matchday.bench'))}</em>`
    // THE MAN THE MATCH IS WAITING ON, AT THE HEAD OF THE BENCH (QA MIN-1): the sheet
    // opens scrolled to the bench, fifteen rows below his own, so he is shown again
    // here, ringed in gold, over the men who can take his shirt
    if (M.isWait && M.waitP) {
      const w = M.xv.find(x => x.p.id === M.waitP!.id)
      html += `<div class="tl-row armed tl-waiting" data-waiting="${M.waitP.id}" aria-hidden="true"><span class="n">${w ? w.shirt : ''}</span><span class="pos">${esc(M.waitP.pos)}</span><span class="nm">${esc(nm(M.waitP))}</span>${M.waitP.injury ? `<i class="flag med">${glyph('medical')}</i>` : ''}</div>`
    }
    if (off && M.frShirt && M.benchSorted.length > 0 && (M.frOnly || !ctx.uncontested)) html += `<p class="tl-hint small">${esc(t(M.frOnly ? 'matchday.frOnlyNote' : 'matchday.frNoneNote'))}</p>`
    if (!M.benchSorted.length) html += `<p class="tl-hint small">${esc(t('matchday.benchEmpty'))}</p>`
    for (const p of M.benchSorted) {
      const dis = !off || (M.left <= 0 && !M.isFreeSwap && !M.isWait) || M.blocked(p) || (M.qOn.has(p.id) && !M.isWait)
      // what he was told before kick-off, so the choice is informed (SquadSheet.tsx, F4)
      const seat = mine.seatOf.get(p.id)
      const brief = seat != null ? briefForSeat(g.clubs[mine.teamId], seat) : 'orders'
      const tank = Math.round(mine.energy.get(p.id) ?? benchTank(p))
      html += `<button type="button" class="tl-row bench${off && M.covers(p) ? ' cover' : ''}" data-bench="${p.id}"${dis ? ' disabled' : ''}>
        <span class="n">${shirtNumber(mine, p.id) ?? ''}</span><span class="pos">${esc(p.pos)}</span><span class="nm" title="${esc(p.name)}">${esc(nm(p))}</span><span class="fl">${M.qOn.has(p.id) ? '<i class="flag q">⇄</i>' : ''}${brief !== 'orders' ? `<i class="flag brief" data-brief="${brief}" title="${esc(t(BRIEF_BY_ID[brief].name))}">${briefIcon(brief)}</i>` : ''}${off && M.covers(p) ? `<i class="flag ok" title="${esc(t('matchday.naturalCover'))}">✓</i>` : ''}</span><span class="rt">${p.ca}</span><span class="nrg ${energyTone(tank)}" title="${esc(condWord(tank))}">${tank}%</span></button>`
    }
    html += `</div></div>`
    html += sq.log.map(l => `<p class="tl-log">${esc(l)}</p>`).join('')
    const undo = ctx.subStack ?? (ctx.lastSub ? [ctx.lastSub] : [])
    if (undo.length) html += `<button type="button" class="tl-wide" data-act="undo" data-take-back>${esc(t('matchday.takeBackAll'))}</button>`
    if (m.mustDecide && !M.settled && !M.waitP) html += `<p class="tl-log warn">${esc(t('matchday.mustDecide'))}</p>`
    const fromBoard = stack.length > 0
    html += `<div class="tl-foot">${!fromBoard && !m.mustDecide && isClubMatch() ? `<button type="button" class="tl-pill" data-act="tactics">${esc(t('matchday.tacticsBtn'))}</button>` : ''}
      <button type="button" class="tl-go" data-act="done"${M.settled ? '' : ' disabled'}>${esc(sq.made > M.queued.length ? t('matchday.doneChanges', { n: sq.made - M.queued.length }) : t(M.settled ? 'matchday.backToMatch' : 'matchday.nameFirst'))}</button></div>`
    // the team on the left, the tactics on the right, on a tablet on its side (2.0.0)
    if (isWide() && !m.mustDecide) {
      const tac = tacticsHtml()
      if (tac) return `<div class="tl-split"><div class="tl-side">${html.replace(/<button type="button" class="tl-pill" data-act="tactics">[^<]*<\/button>/, '')}</div><div class="tl-side">${tac}</div></div>`
    }
    return html
  }
  const log = (s: string) => { if (s) sq.log = [s, ...sq.log].slice(0, MAX_SUBS) }
  const tapXv = (id: number) => {
    const M = squadModel()
    const p = g.players[id]
    if (!p) return
    const on = M.mine.onPitch.has(p.id)
    const canFree = sq.freeLeft && p.id === sq.mode.freeCoverId
    // the man the match is waiting on can always be armed again
    if (p.id === M.waitP?.id) { sq.offId = p.id; return }
    // re-tapping the assistant's man means "he stays": a decision, not a change
    if (canFree && sq.offId === p.id) {
      sq.freeLeft = false; sq.decided = true; sq.offId = null
      log(t('matchday.keepsShirt', { player: p.name }))
      return
    }
    // a second man on the pitch is a positional switch: free, burns nothing
    if (sq.offId != null && sq.offId !== p.id && !M.isFreeSwap && M.mine.onPitch.has(sq.offId) && on) {
      log(A.swap(sq.offId, p.id))
      sq.decided = true; sq.offId = null
      d.changed()
      return
    }
    sq.offId = sq.offId === p.id ? null : p.id
  }
  const tapBench = (id: number) => {
    const M = squadModel()
    const inP = g.players[id]
    if (sq.offId == null || !inP || M.blocked(inP)) return
    if (M.isWait && M.waitP) {
      // free, like every injury replacement; the engine has the last word
      const msg = A.injPick(M.waitP.id, inP.id)
      d.changed()
      if (msg) { log(msg); return }
      log(t('touch.takesShirtInstead', { on: inP.name, off: M.waitP.name }))
      sq.made++; sq.decided = true; sq.offId = null
      return
    }
    const msg = M.isFreeSwap ? A.coverSwap(sq.offId, inP.id) : A.sub(sq.offId, inP.id)
    d.changed()
    // a refused change changes nothing here either
    if (!M.mine.onPitch.has(inP.id) && !ctx.subQueue?.some(q => q.inId === inP.id)) { log(msg); return }
    if (M.isFreeSwap) sq.freeLeft = false
    log(msg)
    sq.made++; sq.decided = true; sq.offId = null
  }
  const undoAll = () => {
    const stackU = [...(ctx.subStack ?? (ctx.lastSub ? [ctx.lastSub] : []))].reverse()
    const before = ctx.subsUsed
    const msgs = stackU.map(u => A.undo(u.inId))
    sq.log = [...msgs.reverse(), ...sq.log].slice(0, MAX_SUBS)
    sq.made = Math.max(0, sq.made - (before - ctx.subsUsed))
    sq.offId = null
    d.changed()
  }
  /** leaving the sheet commits this stoppage's changes (store commitSubs) */
  const commitSubs = () => A.commit()

  // ---- taps ----
  host.addEventListener('click', ev => {
    const el = (ev.target as HTMLElement).closest<HTMLElement>('button, [data-explain]')
    if (!el || !view || (el as HTMLButtonElement).disabled) return
    if (el.dataset.pen) {
      runner.decide(el.dataset.pen as 'posts' | 'corner' | 'tap')
      d.changed()
      close(true)
      return
    }
    if (el.dataset.talk) {
      talkMsg = A.talk(el.dataset.talk as HtTone)
      draw()
      return
    }
    if (el.dataset.preset) {
      const p = PRESETS.find(x => x.id === el.dataset.preset)
      const club = g.clubs[g.userClubId]
      if (p && club) {
        club.tactic.style = p.values.style; club.tactic.tempo = p.values.tempo
        club.tactic.kicking = p.values.kicking; club.tactic.aggression = p.values.aggression
        A.tactics()
        explain = `${t(p.name)}: ${t(p.desc)}`
        draw()
      }
      return
    }
    if (el.dataset.explain) {
      const key = el.dataset.explain as typeof SLIDER_INFO[number]['key']
      const info = SLIDER_INFO.find(s => s.key === key)!
      explain = `${t(info.label)}: ${sliderReadout(key, dialsOf()[key])}`
      const p = host.querySelector<HTMLElement>('.tl-explain')
      if (p) { p.textContent = explain; p.hidden = false }
      return
    }
    if (el.dataset.lever) {
      const row = host.querySelector<HTMLElement>(`[data-dial="${el.dataset.lever}"]`)
      if (row) {
        row.scrollIntoView({ block: 'center', behavior: 'smooth' })
        row.classList.add('ring')
        window.setTimeout(() => row.classList.remove('ring'), 1600)
      }
      return
    }
    if (el.dataset.unq) {
      A.unqueue(Number(el.dataset.unq))
      sq.made = Math.max(0, sq.made - 1)
      sq.log = []
      d.changed(); draw(); status()
      return
    }
    if (el.dataset.xv) { tapXv(Number(el.dataset.xv)); draw(); return }
    if (el.dataset.bench) { tapBench(Number(el.dataset.bench)); draw(); return }
    const act = el.dataset.act
    if (act === 'squad') { show({ kind: 'squad', mode: {} }); return }
    if (act === 'tactics') { commitSubs(); view = { kind: 'board', which: 'paused' }; explain = ''; draw(); host.scrollTop = 0; return }
    if (act === 'undo') { undoAll(); draw(); return }
    if (act === 'done') { commitSubs(); close(true); return }
    if (act === 'go') {
      if (view.kind === 'board' && view.which !== 'paused') runner.resume()
      explain = ''
      close(true)
      d.changed()
    }
  })
  // the dials move the side as they are dragged; the board is not redrawn under the thumb
  host.addEventListener('input', ev => {
    const input = ev.target as HTMLInputElement
    const row = input.closest<HTMLElement>('[data-dial]')
    if (!row) return
    const key = row.dataset.dial as typeof SLIDER_INFO[number]['key']
    const dials = dialsOf()
    dials[key] = Number(input.value)
    A.tactics()
    row.querySelector('b')!.textContent = input.value
    input.setAttribute('aria-valuetext', `${input.value}: ${sliderReadout(key, dials[key])}`)
  })
  nudge.addEventListener('click', () => { nudge.hidden = true; if (d.askSquad) d.askSquad(); else openSquad() })

  // ---- the stops ----
  const userInj = (e: MatchEvent) => !!ctx.userSideId && e.teamId === ctx.userSideId && e.playerId != null
  /** the sheet 1.9.20 opens when one of his men goes down (Live.tsx) */
  const injuryMode = (i: number): SquadMode | null => {
    const e = ctx.events[i]
    if (!e || !userInj(e)) return null
    const mine = mineOf()!
    const hurt = g.players[e.playerId!]
    if (!hurt) return null
    // the match waits for him (1.9.1): nobody has gone on yet
    const w = ctx.injWait?.find(x => x.hurtId === hurt.id)
    if (w && hurt.injury) {
      return { title: t('matchday.injTitle', { player: hurt.name }), hurtName: hurt.name, hurtId: hurt.id,
        hurtDesc: t('matchday.injDesc', { desc: injuryDesc(hurt.injury), n: hurt.injury.weeks ?? 0 }), waitId: hurt.id, mustDecide: true }
    }
    // a head check: the assistant's stand-in is on, and it is the manager's call
    if (e.k === 'comm.hiaLedAway' || e.k === 'comm.hiaMouthguard') {
      const h = mine.hia && mine.hia.pid === hurt.id ? mine.hia : null
      return { title: t('matchday.hiaOff', { player: hurt.name }), hurtName: hurt.name, hurtId: hurt.id, hurtDesc: t('matchday.hiaDesc'),
        freeCoverId: h?.subId, note: h ? t('matchday.hiaNote') : undefined, mustDecide: true }
    }
    if (e.type !== 'INJ' || !hurt.injury) return null
    const li = mine.lastInj && mine.lastInj.hurtId === hurt.id ? mine.lastInj : null
    return { title: t('matchday.injTitle', { player: hurt.name }), hurtName: hurt.name, hurtId: hurt.id,
      hurtDesc: t('matchday.injDesc', { desc: injuryDesc(hurt.injury), n: hurt.injury.weeks ?? 0 }),
      freeCoverId: li?.coverId ?? undefined, note: li?.coverId != null ? t('matchday.injNote') : undefined, mustDecide: true }
  }
  const passed = (i: number) => {
    if (!mineOf()) return
    for (let k = seen + 1; k <= i && k < ctx.events.length; k++) {
      seen = k
      // the whistle has gone: nobody can come on now
      if (ctx.seg === 3) continue
      const mode = injuryMode(k)
      if (mode) {
        if (view) queue.push(mode)
        else show({ kind: 'squad', mode })
      }
    }
    tiring()
    status()
  }
  /** a man drops below what the assistant mentions (38, Touchline.tsx): say so once, over the controls */
  const tiring = () => {
    const mine = mineOf()
    if (!mine || view || ctx.subsUsed >= 5 || ctx.seg === 3) return
    const going = new Set(ctx.subQueue?.map(q => q.outId))
    const bench = mine.lineup.slice(15).map(id => id != null ? g.players[id] : null)
      .filter(p => p && !p.injury && !mine.onPitch.has(p.id) && !usedUp(mine, p.id))
    for (const id of mine.onPitch) {
      const e = mine.energy.get(id) ?? 100
      const p = g.players[id]
      if (!p || e >= 38 || flagged.has(id) || going.has(id)) continue
      flagged.add(id)
      const cover = bench.find(b => b && (b.pos === p.pos || b.alt.includes(p.pos)))
      nudge.innerHTML = `<em>${esc(t('matchday.assistantNotes'))}</em><span>${esc(cover
        ? t('matchday.adviceTiredCover', { player: p.name, word: condWord(e), cover: cover.name, pos: posName(p.pos) })
        : t('matchday.adviceTired', { player: p.name, word: condWord(e) }))}</span>`
      nudge.hidden = false
      window.clearTimeout(nudgeTimer)
      nudgeTimer = window.setTimeout(() => { nudge.hidden = true }, 7000)
      return
    }
  }
  const atStop = (s: Stop | null) => {
    if (!s || s === 'FT' || view || !mineOf()) return false
    if (s === 'decision') { show({ kind: 'decision' }); return true }
    if (s === 'inj') {
      const w = ctx.injWait![0]
      const mode = injuryMode(w.at) ?? { waitId: w.hurtId, mustDecide: true }
      show({ kind: 'squad', mode: { ...mode, waitId: w.hurtId, mustDecide: true } })
      return true
    }
    explain = ''
    show({ kind: 'board', which: s })
    return true
  }
  const openSquad = () => {
    if (!mineOf() || ctx.seg === 3) return
    // at a stoppage's own sheet (half time, the hour) the puck does what the sheet's
    // "Make replacements" does (owner, 20 Dec: the puck did nothing at the 60' stop)
    if (view && view.kind !== 'board') return
    show({ kind: 'squad', mode: {} })
  }
  const onPlay = () => {
    if (!view) return false
    if (view.kind === 'board' && view.which !== 'paused' && !stack.length) {
      runner.resume(); explain = ''; close(true); d.changed()
      return true
    }
    if (view.kind === 'squad' && !stack.length && squadModel().settled) { commitSubs(); close(true); return true }
    if (view.kind === 'board' && view.which === 'paused') { close(true); return true }
    // a call that is his to make: the sheet stays, and says so
    host.classList.remove('nudge'); void host.offsetWidth; host.classList.add('nudge')
    return true
  }
  const status = () => {
    const mine = mineOf()
    const subs = match.querySelector<HTMLElement>('.status .subs'), badge = match.querySelector<HTMLElement>('.puck .badge')
    // AT FULL TIME NOTHING IS WAITING (owner, 2.0.3: "Changes at the next stoppage
    // but it's full time"): no words, no badge, and the puck is put out
    const over = !!d.over?.()
    const puck = match.querySelector<HTMLButtonElement>('[data-act=squad]')
    // THE LAST FOUR MINUTES ARE PLAYED IN ONE: once the engine has blown the
    // whistle no change can be taken, however far the story has to run, so the
    // puck goes out as the classic screen's squad button does
    const played = over || (ctx.seg === 3 && !ctx.injWait?.length)
    if (puck) puck.disabled = played
    if (played) nudge.hidden = true
    if (!mine || over) { if (subs) subs.textContent = ''; if (badge) badge.hidden = true; return }
    if (badge) badge.hidden = false
    const queued = ctx.seg === 3 ? 0 : ctx.subQueue?.length ?? 0
    const left = Math.max(0, usableChanges(g, mine, ctx.subsUsed + queued))
    if (subs) subs.textContent = `⇄ ${queued ? t('mstatus.subsQueued', { n: queued }) : d.waiting?.() ? t('mstatus.subsWait') : t('mstatus.subs', { left, max: MAX_SUBS })}`
    if (badge) {
      badge.textContent = String(left)
      // amber while a man is out on his feet and there is someone to send on
      const tired = [...mine.onPitch].some(id => (mine.energy.get(id) ?? 100) < 38)
      badge.classList.toggle('warn', tired && left > 0)
    }
  }
  status()
  return {
    atStop, passed, openSquad, onPlay, status,
    busy: () => !!view,
    reset: (i: number) => { seen = Math.max(seen, i) },
  }
}
