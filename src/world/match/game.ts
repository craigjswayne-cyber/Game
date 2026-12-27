/**
 * THE 2.0 MATCH SCREEN IN THE GAME (stage 6, 6 Dec 2026).
 *
 * The match a manager watches, on the screen the test page proved
 * (screen.ts), driven by the game's own live match: the engine is stepped
 * through the store (liveStep, the same tick advanceLive takes), and every
 * answer the touchline gives goes through the store action the 1.9.20 screen
 * calls (decide, teamTalk, halfTimeSub, injuryCover, injuryPick,
 * swapPositions, undoSub, commitSubs, liveTactics, startSecondHalf), each of
 * which notes itself for a resume. So the result, the save and a reload are
 * exactly as they were.
 *
 * Fetched only when a match is watched on this screen (Live3D.tsx imports it),
 * with Three.js, so neither is in the app's first download.
 *
 * THE SCREEN LIVES IN A SHADOW ROOT. Its stylesheet was written for a page of
 * its own, with plain class names (.card, .sheet, .badge, .status) the app
 * uses for other things; inside a shadow root neither side's rules reach the
 * other. The page-wide rules (the test page's html, body and :root, its
 * html.wide and html.still) are read as the host's.
 */
import screenCss from './screen.css?inline'
import walkoutCss from './walkout.css?inline'
import touchlineCss from './touchline.css?inline'
import comm1921Css from './comm1921.css?inline'
import type { GameState, Fixture } from '../../game/model'
import type { LiveCtx } from '../../game/matchEngine'
import type { HtTone } from '../../game/teamtalk'
import { snapOf, type Runner, type Snap, type Stop, menOf } from './runner'
import type { TouchActions } from './touchline'
import { mountMatchScreen, type MatchScreen } from './screen'
import { feel } from '../../ui/audio'

/** the store actions the screen uses, as the app's store has them */
export interface MatchStore {
  getState: () => {
    game: GameState | null
    liveMatch: { ctx: LiveCtx; fixture: Fixture; talkMsg: string | null } | null
    liveStep: () => void
    decide: (c: 'posts' | 'corner' | 'tap') => string
    startSecondHalf: () => void
    skipToBreak: () => void
    teamTalk: (k: HtTone) => void
    halfTimeSub: (outId: number, inId: number) => string
    cancelSub: (inId: number) => void
    injuryCover: (onId: number, inId: number) => string
    injuryPick: (hurtId: number, inId: number | null) => string
    swapPositions: (aId: number, bId: number) => string
    undoSub: (inId?: number) => string
    commitSubs: () => void
    liveTactics: () => void
  }
}

/** the page-wide rules of the test page's stylesheets, read as the shadow host's */
export function shadowCss(css: string): string {
  return css
    // a face declared inside a shadow root is not loaded; the app's own Barlow is used
    .replace(/@font-face\s*\{[^}]*\}/g, '')
    .replace(/:root\s*\{/g, ':host {')
    .replace(/html,\s*body,\s*#root\s*\{/g, ':host {')
    .replace(/(^|\})\s*body\s*\{/g, '$1 :host {')
    .replace(/:where\(html\.wide\)/g, ':host(.wide)')
    .replace(/:where\(html:not\(\.wide\)\)/g, ':host(:not(.wide))')
    .replace(/html\.still /g, ':host(.still) ')
    .replace(/html\.wide /g, ':host(.wide) ')
}

/** the engine through the store: the same stops as runner.ts createRunner */
export function storeRunner(api: MatchStore): Runner {
  const st = () => api.getState()
  const ctx = st().liveMatch!.ctx
  const tkl: Snap[] = [{ ev: 0, h: 0, a: 0, ph: 0, pa: 0, men: ctx.tick > 0 ? undefined : menOf(ctx) }]
  // a match already under way (switched to from the classic screen): the counts as
  // they stand, so the stats and the possession carry on rather than start at nothing
  if (ctx.tick > 0) tkl.push({ ...snapOf(ctx), ev: Math.max(0, ctx.events.length - 1) })
  const snap = () => tkl.push(snapOf(ctx))
  let ver = 0
  const stop = (): Stop | null => {
    if (ctx.decision && ctx.seg < 3) return 'decision'
    if (ctx.injWait?.length) return 'inj'
    if (ctx.seg === 3) return 'FT'
    if (ctx.awaiting) return ctx.awaiting
    return null
  }
  const fill = (n: number) => {
    // a tick at a time, as advanceLive steps it, until there is a new line to
    // tell, a decision is wanted, or a whistle has gone
    for (let guard = 0; guard < 200 && ctx.events.length <= n && !stop(); guard++) {
      const before = ctx.tick
      st().liveStep()
      if (ctx.tick === before && !stop()) break
      snap()
      ver++
    }
  }
  return {
    ctx, tkl, fill, stop,
    decide: c => { const m = st().decide(c); ver++; feel('decision'); return m },
    resume: () => { st().startSecondHalf(); ver++ },
    // the assistant has the rest, as Skip has it in 1.9.20 (every kickable penalty at the posts, noted)
    finish: () => {
      for (let guard = 0; guard < 8 && ctx.seg < 3 && !ctx.injWait?.length; guard++) {
        if (ctx.awaiting) st().startSecondHalf()
        st().skipToBreak()
        // skipped ticks are counted too, or the stats would stay where Skip left them
        snap()
      }
      ver++
    },
    version: () => ver,
  }
}

/** the touchline's answers, through the store actions 1.9.20's screen calls */
export function storeActions(api: MatchStore): TouchActions {
  const st = () => api.getState()
  return {
    talk: tone => { st().teamTalk(tone); feel('decision'); return st().liveMatch?.talkMsg ?? '' },
    sub: (a, b) => st().halfTimeSub(a, b),
    coverSwap: (a, b) => st().injuryCover(a, b),
    injPick: (h, b) => st().injuryPick(h, b),
    swap: (a, b) => st().swapPositions(a, b),
    undo: id => st().undoSub(id),
    unqueue: id => st().cancelSub(id),
    commit: () => st().commitSubs(),
    tactics: () => st().liveTactics(),
  }
}

export interface GameMatchOpts {
  /** the element the screen fills; it is given a shadow root */
  host: HTMLElement
  store: MatchStore
  lite: boolean
  motion: boolean
  speed: () => number
  /** true when an advert can show under the controls */
  ad: boolean
  onSettings: () => void
  onMenu: () => void
  onFullTime: () => void
  onPassed: (i: number) => void
  /** the line to start the story from when the match is already under way */
  from?: number
  /** window.__match3d for the probes */
  probe?: boolean
  /** Match settings: the highlight level and the key-moments ticker, read as the story is told */
  level?: () => 'key' | 'extended'
  keyMoments?: () => boolean
  preTalkMsg?: string | null
  /** 1.9.21's commentary in the band, drawn by the host (Live3D, release2 commentary1921) */
  ownFeed?: boolean
  /** replacements asked for in play wait for the next stoppage (release2 subsAtStoppage) */
  subsAtStoppage?: boolean
}

export function mountGameMatch(o: GameMatchOpts): MatchScreen {
  const s = o.store.getState()
  const g = s.game!, lm = s.liveMatch!
  const ctx = lm.ctx
  const shadow = o.host.shadowRoot ?? o.host.attachShadow({ mode: 'open' })
  shadow.innerHTML = ''
  const style = document.createElement('style')
  style.textContent = shadowCss(screenCss) + shadowCss(walkoutCss) + shadowCss(touchlineCss) + (o.ownFeed ? comm1921Css : '')
    // the host fills the screen it is given and nothing outside it
    + ':host { display: block; position: relative; height: 100%; overflow: hidden; contain: strict; }'
    // the skin (2.0): the screen's colour names read the app's tokens, which
    // are inherited into the shadow root (tokens.css, the --m3d- block). The
    // default skin resolves to the very values screen.css names.
    + ':host { --glass: var(--m3d-glass); --glass-line: var(--m3d-line); --text: var(--m3d-text); --text-2: var(--m3d-text-2);'
    + ' --green: var(--m3d-action); --gold: var(--m3d-value); --red: var(--m3d-danger); --blue: var(--m3d-info); }'
    // by day the sheet, the dock, the moments and a wide screen's top bar are still dark:
    // their inks stay the night's (tokens.css)
    + '.tl, .moment, .flowbar, :host(.wide) .scorebug { --text: var(--m3d-dark-text, var(--m3d-text)); --text-2: var(--m3d-dark-text-2, var(--m3d-text-2));'
    + ' --glass-line: var(--m3d-dark-line, var(--m3d-line)); --green: var(--m3d-dark-action, var(--m3d-action));'
    + ' --gold: var(--m3d-dark-value, var(--m3d-value)); --red: var(--m3d-dark-danger, var(--m3d-danger)); color: var(--text); }'
    + '.dock, .status { --text: var(--m3d-dock-ink, var(--m3d-text)); color: var(--text); }'
    + '.glass { -webkit-backdrop-filter: blur(var(--m3d-blur)) saturate(1.1); backdrop-filter: blur(var(--m3d-blur)) saturate(1.1); }'
    + '.dock { background: var(--m3d-dock); -webkit-backdrop-filter: blur(var(--m3d-blur)); backdrop-filter: blur(var(--m3d-blur)); }'
    + '.puck.play { background: radial-gradient(circle at 50% 38%, var(--m3d-play-lit) 0%, var(--m3d-play-deep) 75%); }'
    + '.puck.play.stopped { background: radial-gradient(circle at 50% 38%, var(--m3d-stop-lit) 0%, var(--m3d-stop-deep) 75%); }'
    + '.lite .glass { background: color-mix(in srgb, var(--m3d-tone) 93%, transparent); } .lite .dock { background: var(--m3d-dock-solid); }'
    // Large commentary off (Match settings): 1.9.20's smaller commentary type
    + ':host(.small-text) .card, :host(.small-text) .line { font-size: .875rem; }'
    // (a banner still on its way down is allowed for too: --ad-inset is 0 without one)
    + '.no-ad { --ad-foot: calc(var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)) + var(--ad-inset, 0px) / var(--zoom, 1));'
    + ' grid-template-rows: auto 1fr auto auto max(6px, var(--ad-foot)); } .no-ad .ad { display: none; }'
    // HIDDEN MEANS GONE (Craig, 12 Dec, G1: "the play button sits under a bar"). The
    // page-wide rules become :host(...) rules in here, and :host(:not(.wide)) .tl-nudge
    // outranks .tl-nudge[hidden], so the assistant's empty nudge sat over the top of the
    // dock all match. Anything the screen hides stays hidden, whatever rule names it.
    + '[hidden] { display: none !important; }'
    // the app's sheets over the screen (Live3D.tsx): nothing of the screen shows through them
    + ':host(.sheet-open) .story, :host(.sheet-open) .feed, :host(.sheet-open) .tag, :host(.sheet-open) .controls { visibility: hidden; }'
    + ':host(.ft-open) .ft-card, :host(.ft-open) .controls { visibility: hidden; }'
  shadow.appendChild(style)
  const root = document.createElement('div')
  root.style.height = '100%'
  shadow.appendChild(root)
  // the 23 of each side for the bench: as they walked out when the screen opens at
  // kick-off (a reload never reopens a match: it is played out, store resumeLiveMatch)
  const startLineups = { home: [...ctx.home.lineup], away: [...ctx.away.lineup] }
  const runner = storeRunner(o.store)
  const screen = mountMatchScreen({
    root, flags: o.host, g, ctx, runner, actions: storeActions(o.store),
    fx: lm.fixture, mfx: lm.fixture, startLineups,
    startWeather: lm.fixture.weather,
    from: o.from, probe: o.probe,
    level: o.level, keyMoments: o.keyMoments, preTalkMsg: o.preTalkMsg,
    lite: o.lite, motion: o.motion, speed: o.speed,
    ad: o.ad ? '' : null,
    onSettings: o.onSettings, onMenu: o.onMenu, onFullTime: o.onFullTime, onPassed: o.onPassed,
    ownFeed: o.ownFeed, subsAtStoppage: o.subsAtStoppage,
  })
  return screen
}
