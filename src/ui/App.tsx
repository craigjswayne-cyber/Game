import { FloorAd } from './FloorAd'
import { Suspense, createElement, lazy, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { proMoment, readFunnel, writeFunnel } from '../game/profunnel'
import { CareerOver } from './CareerOver'
import { NatUnveiling } from './NatOccasion'
import { preloadAllArt, preloadCampus } from './artPreload'
import { effectiveSkin, useStore, type Screen } from '../store'
import type { NavEntry } from '../store/types'
import { setSplitPlayer } from '../store/slices/nav'
import { celebrationHeadline, celebrationSub, seasonLabel } from '../game/model'
import { nationName } from '../game/nations'
import { localeTag, t } from '../game/i18n'
import { dayLine, inInbox, nextStep } from '../game/days'
import { continueHold } from '../game/desk'
import { natSquadHold } from '../game/country'
import { natFixtureThisWeek } from '../game/season'
import { TOUR_WEEKS } from '../game/schedule'
import { islesCoach } from '../game/isles'
import { canBuy, tillOpen } from '../game/monetise'
import { IcoClipboard, IcoGlobe, IcoHome, IcoInbox, IcoMore } from './icons'
import { Glyph } from './glyphs'
import Menu from './screens/Menu'
import NewGame from './screens/NewGame'
import IntlStart from './screens/IntlStart'
import Home from './screens/Home'
import Inbox from './screens/Inbox'
import MatchDay from './screens/MatchDay'
import Wire from './screens/Wire'
import { isBoardroom } from '../game/media'
import { jobBadge } from '../game/jobs'
import Saves from './screens/Saves'
import DayRoom from './screens/DayRoom'
import Tutorial from './Tutorial'
import { Intro } from './Intro'
import { ReviewAsk } from './ReviewAsk'
import { ProPrompt } from './ProPrompt'
import { FeedbackPrompt } from './FeedbackPrompt'
import { bigTablet, useTablet, useTabletLand } from './tablet'
import { CrestT } from './components'
import { COMMUNITY_URL } from '../game/community'
import { TurningVeil } from './TurningVeil'
import { VisitContext, noteScroll, scrollFor, topOnTab } from './visitState'
import { Veil } from './Veil'
import { resetPage, watchTypingZoom } from './pageReset'
import { holdIsHere, showAnswer } from './answerHere'
import { dismissTopOverlay, screenTookBack } from './backStack'
import { PortraitGuard } from './screens/matchday/RotateGuard'

/* A SCREEN WHOSE FILE IS GONE RELOADS THE GAME ONCE (1.9.1 re-audit). After
   a new build replaces the old one, a tab still running the old build asks
   for screen files that no longer exist, and a failed lazy import took the
   whole game down to the crash screen. The first failure reloads onto the
   new build instead; a second, in the same session, is a real fault and is
   thrown. The packaged apps read their own files and never reach this. */
const CHUNK_RELOAD = 'rm-chunk-reload'
/* AND FETCHED BEFORE THEY ARE ASKED FOR (2.0.0, snappy pass; owner: "There's
   quite a delay between loading pages"). A screen's first visit used to wait
   for its file to be fetched and run, with a blank page under the masthead
   while it did. Once a career is on the glass the main screens are fetched
   one at a time while the phone is idle (preloadScreens below), and a screen
   whose file is already in hand is drawn straight away, without the
   Suspense round that drew nothing first. A preload that fails is quiet: the
   real visit asks again, under the reload-once rule above. */
// React.lazy's own constraint is ComponentType<any>; nothing narrower satisfies it
type ScreenModule = { default: React.ComponentType<any> }
type LazyScreen<M extends ScreenModule> = ((props: React.ComponentProps<M['default']>) => ReactNode) & { preload: () => void }
const PRELOAD: (() => void)[] = []
function lazyScreen<M extends ScreenModule>(load: () => Promise<M>, preload = false): LazyScreen<M> {
  let mod: M | null = null
  let pending: Promise<M> | null = null
  const fetchOnce = () => pending ??= load().then(m => { mod = m; return m }, (e: unknown) => { pending = null; throw e })
  const Lazy = lazy(() => fetchOnce().then(m => {
    try { sessionStorage.removeItem(CHUNK_RELOAD) } catch { /* private mode */ }
    return m
  }, (e: unknown) => {
    let tried = true
    try { tried = sessionStorage.getItem(CHUNK_RELOAD) === '1'; sessionStorage.setItem(CHUNK_RELOAD, '1') } catch { /* private mode */ }
    if (tried) throw e
    location.reload()
    return new Promise<M>(() => {})
  }))
  const Screen = ((props: React.ComponentProps<M['default']>) =>
    mod ? createElement(mod.default, props) : createElement(Lazy, props)) as LazyScreen<M>
  Screen.preload = () => { void fetchOnce().catch(() => { /* the visit itself will ask again */ }) }
  if (preload) PRELOAD.push(Screen.preload)
  return Screen
}

/** The main screens' files, one per idle moment, so no single fetch holds up
 *  a tap. Once per session; a no-op for a file already in hand. */
let preloadStarted = false
function preloadScreens(): void {
  if (preloadStarted || typeof window === 'undefined') return
  preloadStarted = true
  const idle = (window as unknown as {
    requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => void
  }).requestIdleCallback
  const queue = [...PRELOAD]
  const next = () => {
    const job = queue.shift()
    if (!job) return
    job()
    // a breath between files, so a tap or a file read in between is never
    // queued behind two of them
    setTimeout(() => { if (idle) idle(next, { timeout: 4000 }); else next() }, 250)
  }
  // well after the first screen has settled, not in the middle of drawing it
  // or of the first taps on it
  setTimeout(() => { if (idle) idle(next, { timeout: 4000 }); else next() }, 3000)
}

/* SCREENS ON DEMAND (1.9.1). Every screen used to be in the boot chunk, so a
   phone parsed the Handbook, the Finances, the highlight clip and forty more
   before it could draw the title. The screens a session opens on (the title,
   the wizard, Home, the day, the Wire, the inbox, the match) stay in it; the
   rest load the first time they are opened, which on a phone reading its own
   files is a few milliseconds. */
const Squad = lazyScreen(() => import('./screens/Squad'), true)
const Tactics = lazyScreen(() => import('./screens/Tactics'), true)
const Fixtures = lazyScreen(() => import('./screens/Fixtures'), true)
const Tables = lazyScreen(() => import('./screens/Tables'), true)
const Transfers = lazyScreen(() => import('./screens/Transfers'), true)
const Training = lazyScreen(() => import('./screens/Training'), true)
const Scouting = lazyScreen(() => import('./screens/Scouting'), true)
const Finances = lazyScreen(() => import('./screens/Finances'), true)
const ClubScreen = lazyScreen(() => import('./screens/ClubScreen'), true)
const PlayerScreen = lazyScreen(() => import('./screens/PlayerScreen'), true)
const Press = lazyScreen(() => import('./screens/Press'), true)
const Offers = lazyScreen(() => import('./screens/Offers'), true)
const Nations = lazyScreen(() => import('./screens/Nations'))
const History = lazyScreen(() => import('./screens/History'))
const Legacy = lazyScreen(() => import('./screens/Legacy'))
const Handbook = lazyScreen(() => import('./screens/Handbook'))
const Settings = lazyScreen(() => import('./screens/Settings'))
const BugReport = lazyScreen(() => import('./screens/BugReport'))
const About = lazyScreen(() => import('./screens/About'))
const Supporter = lazyScreen(() => import('./screens/Supporter'))
const Jobs = lazyScreen(() => import('./screens/Jobs'), true)
const Medical = lazyScreen(() => import('./screens/Medical'), true)
const TeamReport = lazyScreen(() => import('./screens/TeamReport'), true)
const Profile = lazyScreen(() => import('./screens/Profile'), true)
const DrawRoom = lazyScreen(() => import('./screens/DrawRoom'))
const Annual = lazyScreen(() => import('./screens/Annual'))
const DreamTeam = lazyScreen(() => import('./screens/DreamTeam'))
const WeekResults = lazyScreen(() => import('./screens/WeekResults'))
const SeasonReview = lazyScreen(() => import('./screens/SeasonReview'))
const Country = lazyScreen(() => import('./screens/Country'), true)
const Infrastructure = lazyScreen(() => import('./screens/Infrastructure'), true)
const Academy = lazyScreen(() => import('./screens/Academy'), true)

/* The masthead title for every screen that is not Home (Home shows the club).
 *
 * These are i18n keys rather than the strings themselves, because the map is
 * built once at module load and the language can change after that: a table of
 * English text would go stale the moment somebody used the picker on the title
 * screen. The keys and the English wording both live in src/locales/en.json. */
const TITLES: readonly string[] = [
  'home', 'inbox', 'offers', 'results', 'squad', 'agency', 'tactics', 'fixtures',
  'tables', 'transfers', 'training', 'finances', 'club', 'press', 'player',
  'nations', 'country', 'history', 'legacy', 'jobs', 'medical',
  'report', 'profile', 'saves', 'day', 'draw', 'annual',
  'dreamteam', 'wire', 'infra', 'handbook', 'settings', 'bug', 'about', 'supporter',
  'scouting',
]

/* There used to be a "turn your phone sideways" veil here, softened to a nudge
 * with a Play anyway escape (blocker A3). It is gone, because it was telling a
 * lie: portrait is now the orientation this game is designed and tuned for -
 * every table has a fitted colgroup, the headings pin properly, the masthead
 * drops its controls onto a second row, and there is a portrait QA harness that
 * fails the build if any of that regresses. A first-time player in portrait was
 * being met by a full-screen wall instructing them away from the layout that
 * actually gets the attention. Landscape still works; neither needs asking for.
 */

/** A save that fails in silence is the worst failure a management game has
 *  (blocker A4): you keep playing for two hours and lose all of it. */
function SaveWarning() {
  const fails = useStore(s => s.saveFail)
  const msg = useStore(s => s.saveFailMsg)
  if (!fails) return null
  return (
    <div className="save-warn" role="alert">
      <div>
        <b>{fails > 1 ? t('common.saveFailedN', { n: fails }) : t('common.saveFailed')}</b>{' '}
        {t('common.saveFailBody')} {msg ? <span className="save-warn-why">{msg}</span> : null}
      </div>
      <div className="save-warn-btns">
        <button className="btn tiny gold" onClick={() => void useStore.getState().persist()}>{t('common.tryAgain')}</button>
        <button className="btn tiny ghost" onClick={() => useStore.getState().dismissSaveFail()}>{t('common.hide')}</button>
      </div>
    </div>
  )
}

/** A damaged save was opened from its earlier copy: say so, once, rather
 *  than let an older week pass for the latest (2.0.2, HSMS-04). */
function SpareNote() {
  const at = useStore(s => s.spareFrom)
  if (at == null) return null
  return (
    <div className="save-warn" role="alert" data-sv-spare>
      <div>{t('world.svSpare', { when: at ? new Date(at).toLocaleString(localeTag()) : '?' })}</div>
      <div className="save-warn-btns">
        <button className="btn tiny ghost" onClick={() => useStore.setState({ spareFrom: null })}>{t('common.hide')}</button>
      </div>
    </div>
  )
}

/** A week that threw on the way through (store.settleWeek): the career has
 *  been put back to its last save, or, if that failed too, it is being held
 *  unsaved so nothing half-turned overwrites anything. */
function WeekWarning() {
  const failed = useStore(s => s.weekFailed)
  if (!failed) return null
  return (
    <div className="save-warn" role="alert">
      <div>{t(failed === 2 ? 'common.weekStuck' : 'common.weekRolledBack')}</div>
      {failed === 1 && (
        <div className="save-warn-btns">
          <button className="btn tiny ghost" onClick={() => useStore.getState().dismissWeekFailed()}>{t('common.hide')}</button>
        </div>
      )}
    </div>
  )
}

/** The trophy moment, the promotion, the challenge completed.
 *
 *  This block used to sit in App's function body as an orphaned statement
 *  rather than inside the returned tree, so it was parsed, type-checked, and
 *  never rendered: four systems wrote state.celebration and nothing ever showed
 *  it or cleared it (blocker A5). */
function Celebration() {
  const game = useStore(s => s.game)
  useStore(s => s.tick)
  // a big moment: the one-time Pro price may be offered once, after it
  // (1.9.14, profunnel.ts proMoment; device state, nothing in the save)
  useEffect(() => { if (game?.celebration) writeFunnel(proMoment(readFunnel())) }, [game?.celebration])
  if (!game?.celebration) return null
  const cel = game.celebration
  return (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- full-screen tap-to-dismiss celebration; Escape dismisses it (a11y.ts)
    <div className="celebrate-veil" onClick={() => { game.celebration = game.celebrationNext ?? null; game.celebrationNext = null; useStore.getState().touch() }}>
      {Array.from({ length: 26 }).map((_, i) => (
        <i key={i} className="confetti" style={{
          left: `${(i * 137) % 100}%`,
          animationDelay: `${(i * 0.23) % 2.4}s`,
          animationDuration: `${2.6 + (i % 5) * 0.5}s`,
          background: ['var(--gold-fill)', 'var(--info)', 'var(--prop-red)', 'var(--text-positive)', 'var(--primary-hover)'][i % 5],
        }} />
      ))}
      <div className="celebrate-box">
        <div className="celebrate-ico"><Glyph name={cel.icon} /></div>
        {/* THE KEYS, and the English only when a save predates them. This was
            filed English-only and rendered raw, so the biggest moment the game
            has - promotion, a title, an unbeaten season - arrived in English
            for a manager who had chosen French. */}
        <h1>{celebrationHeadline(cel)}</h1>
        <div className="sub">{celebrationSub(cel)}</div>
        <div className="muted" style={{ marginTop: 14 }}>{t('common.partyOn')}</div>
      </div>
    </div>
  )
}

/**
 * THE SACK. Two cards, and no way past them but through.
 *
 * Owner, v1.2.1: "It should be clear if you are sacked. Like really obvious. A
 * pop up of breaking news and the game makes you make a press statement."
 *
 * Before this, losing your job was a letter in an inbox of eleven - the single
 * biggest thing that can happen to a career, filed between a fixture note and
 * a sponsor renewal, and easy to walk straight past. Now the game stops.
 *
 * FIRST the bulletin: the board's own words, over whatever screen you were on.
 * THEN the cameras, because a sacked manager does not get to leave quietly -
 * three lines to pick from, none of which changes anything. There is no
 * reputation effect, no morale swing, no mark on the job market. The owner
 * asked for that in as many words, and it is the right call twice over: a
 * punishment for being dignified about a sacking would be a strange game, and
 * a reward for it would make the choice a puzzle rather than a moment.
 *
 * It cannot be dismissed by tapping the veil - the whole point is that it is
 * not skippable - so there is deliberately no onClick on the backdrop.
 */
/* The LEAF names only, so every lookup below keeps a static `sack.` prefix.
   Storing the whole key and interpolating it bare - t(`${said}Line`) - reads
   fine and is unverifiable: scripts/i18nprobe.ts checks that a computed key's
   prefix names a real namespace, and an empty prefix means nothing about this
   family can be checked at all. A typo in a key would then reach a player
   rather than the build. */
const SACK_LINES = ['owned', 'spite', 'unfair'] as const

function Sacked() {
  const game = useStore(s => s.game)
  useStore(s => s.tick)
  if (!game?.sacked) return null
  const sk = game.sacked

  // step two: he has spoken, and the reply is on screen until he closes it
  if (sk.said) {
    return (
      <div className="sack-veil">
        <div className="sack-box">
          <div className="sack-flash">{t('sack.presser')}</div>
          <div className="sack-quote">“{t(`sack.${sk.said}Line`)}”</div>
          <div className="meta" style={{ marginTop: 12 }}>{t(`sack.${sk.said}Reply`)}</div>
          <button className="btn gold block" style={{ marginTop: 16 }}
            onClick={() => { game.sacked = null; useStore.getState().touch() }}>
            {t('sack.done')}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="sack-veil">
      <div className="sack-box">
        <div className="sack-flash">{t('sack.breaking')}</div>
        <div className="sack-ico"><Glyph name="tv" /></div>
        <h1 className="sack-head">{t('sack.head', { club: sk.club })}</h1>
        {/* the board's own letter, in the manager's own language */}
        <div className="sack-body">{t(sk.k, sk.v)}</div>
        <div className="meta" style={{ marginTop: 14, marginBottom: 6 }}>{t('sack.ask')}</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {SACK_LINES.map(k => (
            // full width with no margin of its own (1.9.4, owner): .btn.block's
            // 12px margin on top of the 8px gap spread the three answers apart
            <button key={k} className="btn ghost block" style={{ textAlign: 'left', margin: 0, width: '100%' }}
              onClick={() => { game.sacked = { ...sk, said: k }; useStore.getState().touch() }}>
              {t(`sack.${k}Btn`)}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

/** Everything that floats above whatever screen you happen to be on. One
 *  component so the five return paths through App cannot disagree about it. */
function Overlays() {
  return (
    <>
      <SaveWarning />
      <SpareNote />
      <WeekWarning />
      <TurningVeil />
      <Tutorial />
      <Celebration />
      {/* the whole game upright on a phone (2.0.0, RotateGuard.tsx) */}
      <PortraitGuard />
      {/* the union unveils its new head coach (1.9.14, NatOccasion.tsx) */}
      <NatUnveiling />
      {/* a Pro challenge run out ends the career (1.9.14) */}
      <CareerOver />
      {/* Pro Manager, at most one card per match flow and only at a safe
          moment on Home or the day room (ProPrompt.tsx) */}
      <ProPrompt />
      {/* the feedback report, offered once after the first season and never
          in the same match flow as a Pro card (FeedbackPrompt.tsx) */}
      <FeedbackPrompt />
      {/* the store's own review card, asked for once after eight matches
          (ReviewAsk.tsx); draws nothing of its own */}
      <ReviewAsk />
      {/* last, so it sits over the lot: nothing outranks losing your job */}
      <Sacked />
      {/* the opening titles, once per launch, over everything (Intro.tsx) */}
      <Intro />
    </>
  )
}

/* There used to be a hard landscape lock here (screen.orientation, from the
 * same era as the departed sideways veil). In a browser tab the lock silently fails,
 * which is why nobody missed it; in exactly the installed contexts a store
 * package means, it would have WON, and opened the game sideways into the
 * layout the project stopped tuning. The release audit caught it
 * (docs/release-readiness.md, Part 1.2); the manifest's orientation is now
 * "any" to match, and scripts/shelllint.ts keeps a landscape lock from ever
 * coming back. */

/** Every font size in this UI is in px, so OS text scaling does nothing on its
 *  own (release audit, Part 2.3). This is the game's answer: a zoom on the
 *  document root, chosen on the title screen, persisted like night mode.
 *  Viewport-unit lengths are exempt from zoom by spec, so the app shell stays
 *  screen-sized while the type and controls inside it grow.
 *
 *  TABLET MODE (1.8.0, owner: "I want to add in tablet mode. So it can be
 *  played on tablet too"). A tablet showed the phone column, 560px wide in the
 *  middle of the glass with dark bars either side and type sized for a hand
 *  six inches away. A tablet is read further off and has twice the width, so
 *  on one the same zoom carries a size step of its own (1.15, or 1.25 from
 *  1000px) on top of whatever the manager picked, and the .tablet class lets
 *  the layout use the width. "A tablet" is a touch-first screen at least 700px
 *  on BOTH sides: a phone on its side is under 500 tall, and a desktop browser
 *  has a fine pointer, so neither moves. Upright, the pointer is not asked
 *  (1.8.1, see TABLET_Q): a portrait screen that wide is a tablet whatever it
 *  points with. */
/*  2.0.0 (Craig, 21 Dec: "maximise the space"): the management screens on a
 *  tablet take a gentler step, 1.1, so the room the step was eating goes to
 *  the side nav and the split panes; a match keeps the step it was tuned at. */
function useTextScale(tablet: boolean, match = false) {
  const scale = useStore(s => s.textScale)
  const [big, setBig] = useState(bigTablet)
  useEffect(() => {
    const f = () => setBig(bigTablet())
    window.addEventListener('resize', f)
    return () => window.removeEventListener('resize', f)
  }, [])
  const z = tablet ? scale * (match ? (big ? 1.25 : 1.15) : 1.1) : scale
  // THE WIDTH THE LAYOUT ACTUALLY HAS (2.0.1, B-1/B-7). A media query reads the
  // screen, not the screen divided by the zoom, so a 360px phone at the largest
  // text lays out in 277px and no query says so. The root carries it as a class:
  // slim under 330, xslim under 300.
  useEffect(() => {
    const f = () => {
      const w = window.innerWidth / z
      const cl = document.documentElement.classList
      cl.toggle('slim', w < 330)
      cl.toggle('xslim', w < 300)
      // and the height: large text on a small phone, where pinned controls fill the screen
      cl.toggle('shortpage', window.innerHeight / z < 560)
    }
    f()
    window.addEventListener('resize', f)
    return () => window.removeEventListener('resize', f)
  }, [z])
  useEffect(() => {
    try {
      const st = document.documentElement.style
      st.setProperty('zoom', String(z))
      // read by theme.css to divide dvh-sized boxes back down to the real
      // viewport: zoom scales rendered dvh lengths along with everything else
      st.setProperty('--zoom', String(z))
    } catch { /* very old engines */ }
  }, [z])
}

/** THE ESTATE'S ART, FETCHED WHILE YOU ARE STILL ON THE HOME SCREEN.
 *  Runs once a save is in memory, because the levels decide which ten tiles
 *  are worth asking for. See artPreload.ts for why it does not block. */
function useCampusArt() {
  const hasGame = useStore(s => !!s.game)
  // everything else, when the browser is idle, for a launch with no intro
  // (a no-op if the intro already started it)
  useEffect(() => { preloadAllArt() }, [])
  useEffect(() => {
    const g = useStore.getState().game
    if (g) preloadCampus(g)
    if (g) preloadScreens()
  }, [hasGame])
}

/* A reload lands you back where you were, not on the title screen. The restore
 * is started in main.tsx, before the first render, rather than in an effect
 * here after the title had already drawn (2.0.0, reload fix): see
 * store.restoring and BootHold below. */

/** THE BOOT SPLASH, HELD WHILE A RELOAD BRINGS ITS CAREER BACK (2.0.0).
 *  The same frame index.html paints before the script, copied from the page
 *  before React replaces it, so the hold reads as the load it is part of and
 *  carries the right brand. Nothing in it can be pressed. */
const BOOT_HTML = (() => {
  try { return document.getElementById('root')?.innerHTML ?? '' } catch { return '' }
})()
function BootHold({ appClass }: { appClass: string }) {
  return (
    <div className={`${appClass} no-rail boot-hold`} aria-busy="true"
      dangerouslySetInnerHTML={{ __html: BOOT_HTML.includes('boot-splash') ? BOOT_HTML : '<div class="boot-splash"></div>' }} />
  )
}

/**
 * ---- THE ANDROID BACK BUTTON ----
 *
 * Reported by a closed-testing tester on 13 Sep 2026: "When the user taps the
 * Back button, the entire app closes instead of returning to the previous
 * screen." He was right, and it had never worked. The game has carried a nav
 * stack and a back() action since the beginning, and nothing in the app had
 * ever listened for the hardware button - no popstate handler, no
 * @capacitor/app listener, nothing. Capacitor's default with no listener is to
 * exit, so one press from four screens deep closed a career.
 *
 * The same fault is on the website, where the browser's Back leaves the site.
 *
 * WHY HISTORY AND NOT THE NATIVE PLUGIN. @capacitor/app would mean a new
 * dependency in packaging/android, a native rebuild, and a fix that does
 * nothing for the web. A history entry costs neither and fixes both, and the
 * Android WebView goes back through history on its own before it considers
 * exiting.
 *
 * WHY ONE SPARE ENTRY AND NOT A MIRRORED STACK. The obvious implementation
 * pushes one history entry per nav push. It cannot work here: nav is not a
 * pure stack. landOnNextWeek REBUILDS it wholesale, openDay filters entries
 * out of the middle of it, home() and kickOff() replace it outright. A mirror
 * would drift the first time a week turned over, and a drifted mirror is worse
 * than none - back would then eat the wrong number of screens.
 *
 * So history holds exactly one spare entry for as long as a career is open
 * (since 1.8.7: it used to be only when there was somewhere to go back to, and
 * Back on Home then left the app). Back spends it, we close an open menu or pop
 * the nav ourselves, and we lay another one down. The stack stays the game's business and history never has to agree
 * with it about anything except "is there somewhere to go back to".
 *
 * THE MATCH IS THE EXCEPTION (2.0.1, B-2). While a match is live, Back does
 * nothing and App draws the match screen whatever the nav says. It used to pop
 * off a match like any other screen, leaving the whole club editable behind it:
 * a tester released the fly-half from Home and he went on kicking goals. The
 * match screen has its own ways out, and full time's button settles it. The
 * spare entry is still laid again, so the press does not close the app.
 */
function useHardwareBack(depth: number, screen: Screen, menuOpen: boolean, closeMenu: () => void) {
  // module-scope would leak between tests; a ref keeps it to this mount
  const armed = useRef(false)
  // the menu is React state in App, and the popstate listener is installed
  // once: refs let it read the current menu without being torn down and
  // re-added on every open and close
  const menuRef = useRef(menuOpen)
  menuRef.current = menuOpen
  const closeRef = useRef(closeMenu)
  closeRef.current = closeMenu

  useEffect(() => {
    const arm = () => {
      if (armed.current) return
      armed.current = true
      window.history.pushState({ phase: 'phase-back' }, '')
    }

    const onPop = () => {
      // the spare is spent: whatever happens now, it has to be laid again
      armed.current = false
      const s = useStore.getState()
      // AN OPEN MENU CLOSES FIRST (owner, 1.8.7, from a tester on a Samsung:
      // "when you press back on the bottom buttons it takes you out of the
      // game. Not back a page"). Hub, Manager and World open a menu over the
      // page rather than a page of their own, so Back from Home with one open
      // had nothing to go back to and closed the app.
      // the feedback report card is put away like Not now
      if (s.feedback) s.closeFeedback()
      // an open sheet or card closes first; over one that must be answered,
      // nothing moves (backStack.ts)
      else if (dismissTopOverlay() !== 'none') { /* dealt with */ }
      // a live match stays on screen; the title is the one page that can stand
      // over it, and it stays put below
      else if (s.liveMatch && s.nav[s.nav.length - 1]?.screen !== 'menu') { /* stay */ }
      else if (menuRef.current) closeRef.current()
      // the new career wizard steps back one step rather than being thrown away
      else if (screenTookBack()) { /* dealt with */ }
      else if (s.nav.length > 1) s.back()
      // THE TITLE STAYS PUT. App renders the title too (nav [menu], with or
      // without a career loaded), so this listener is live there; without
      // this line Back on the title went to Home, and Back on Home to the
      // title, for ever (1.8.10 audit). The title has no page to go back to.
      else if (s.nav[s.nav.length - 1]?.screen === 'menu') { /* stay */ }
      // a single page that is not Home goes Home rather than out of the game
      else if (s.nav[s.nav.length - 1]?.screen !== 'home'
        && s.nav[s.nav.length - 1]?.screen !== 'matchday') s.home()
      // ON HOME, BACK GOES TO THE TITLE (owner, 1.8.10: "It should ALWAYS take
      // me to title page to keep me in the game. Never quit unless I press the
      // middle menu button"). The career is saved as it goes, so the title's
      // Continue picks it straight back up. On the title itself Back does
      // nothing: MainActivity.java hands every press to history.back(), and
      // there is no listener there to act on it. A match resumed at depth 1
      // still stays put; the match screen has its own ways out.
      else if (s.nav[s.nav.length - 1]?.screen === 'home') { s.toTitle(); return }
      arm()
    }

    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  // ALWAYS ARMED IN A CAREER (1.8.7). This used to arm only with somewhere to
  // go back to, so the press that followed on Home left the app on purpose.
  // Testers read that as the game closing itself. Re-checked on every change
  // of depth, screen and menu, because a spent spare has to be laid again.
  useEffect(() => {
    if (armed.current) return
    armed.current = true
    window.history.pushState({ phase: 'phase-back' }, '')
  }, [depth, screen, menuOpen])
}

interface MenuItem {
  ico: ReactNode
  label: string
  /** doubles as the react key, so it stays required even for action items */
  screen: Screen
  badge?: number
  /** opens something in place instead of navigating (How to play) */
  action?: () => void
  /** leaves the game for an address instead (the Discord): drawn as a link,
   *  not a button, so an in-app browser follows it (game/community.ts) */
  href?: string
}

/**
 * The only three Hub screens a manager has to visit before a first match.
 *
 * Pick a side, know who is in it, tell the coaches what to work on. Everything
 * else in the Hub is either a readout or a job for a week when there is one, and
 * a first-timer cannot tell which from a list of eleven equal rows.
 */
const FIRST_JOBS = new Set<Screen>(['tactics', 'squad', 'training'])

export default function App() {
  const nav = useStore(s => s.nav)
  const game = useStore(s => s.game)
  const night = useStore(s => s.night)
  // subscribed, not read: t() is a plain function call, so without this the
  // tree would keep whatever language it was first painted in until something
  // else happened to re-render it
  useStore(s => s.lang)
  useStore(s => s.tick)
  const { back, go, home, continueTap, openInbox } = useStore.getState()
  const turning = useStore(s => s.turning)
  const [menu, setMenu] = useState<null | 'more'>(null)
  const tablet = useTablet()
  const tabletLand = useTabletLand()
  // a live match holds the screen until full time settles it (useHardwareBack)
  const live = useStore(s => !!s.liveMatch)
  useTextScale(tablet, live || nav[nav.length - 1]?.screen === 'matchday')
  useCampusArt()
  const restoring = useStore(s => s.restoring)

  const cur = nav[nav.length - 1]
  // THE SPLIT (2.0.0, tablet on its side): a player opened from a list opens
  // beside it, the list staying where it was; Back closes the pane
  const master = tabletLand ? splitMaster(nav) : null
  setSplitPlayer(!!master)
  useHardwareBack(nav.length, cur.screen, menu !== null, () => setMenu(null))
  // BACK LANDS WHERE YOU WERE IN THE LIST (visitState.ts): a visit that was
  // scrolled is put back at that point when Back returns to it; a new visit
  // is left as it always was
  const mainRef = useRef<HTMLElement | null>(null)
  useLayoutEffect(() => {
    if (master) return
    const top = scrollFor(cur)
    if (mainRef.current && top != null) mainRef.current.scrollTop = top
  }, [cur, master])
  // a zoom or a dragged page belongs to the screen it happened on (pageReset.ts)
  useEffect(() => { resetPage() }, [master ? master.screen : cur.screen, master ? master.param : cur.param])
  // and a zoom a text box brought goes when the typing stops (pageReset.ts)
  useEffect(() => watchTypingZoom(), [])
  // a skin is a third class on the same root: tokens.css declares the skin
  // blocks after night and day, so the skin wins the cascade and the
  // floodlight toggle still does its job underneath
  // ...and only Pro Manager's three are painted at all. effectiveSkin reads
  // the entitlement rather than the choice, and this component already
  // re-renders on `tick`, which a purchase bumps - so the moment a receipt
  // lands the app repaints in what the player just bought.
  const skin = effectiveSkin(useStore(s => s.skin))
  // THE TOUR DRESSES THE GAME ITSELF (owner, 7 Sep: "Skins change to a red
  // version"). Not a purchase and not a setting: for the weeks a manager is
  // coaching the Isles XV the app wears red, over whatever he chose and whether
  // or not he has Pro, and takes it off when the tour is done.
  // ...and only for the weeks the tour actually runs (owner, v1.5.4: "the
  // Lions one should ONLY be used when the Lions take place"). islesCoach is
  // true from the moment the letter is answered, which is the autumn before a
  // summer tour: a manager who said yes in week 6 then played out his club
  // season in red. The tour is TOUR_WEEKS, and the week before it for the
  // squad announcement, so that is what wears the paint.
  const onTour = !!game && islesCoach(game)
    && game.week >= TOUR_WEEKS[0] - 1 && game.week <= TOUR_WEEKS[TOUR_WEEKS.length - 1]
  const worn = onTour ? 'tour' : skin
  const appClass = `app${tablet ? ' tablet' : ''}${night ? ' night' : ''}${worn !== 'default' ? ` skin-${worn}` : ''}`

  // NO DESK, NO DESK SCREENS (19E). Resigning or getting sacked sets
  // unemployed but leaves the nav trail - and the resume-where feature
  // deliberately restores it - so the back arrow could walk a manager with no
  // job straight into his old club's Team and Fixtures pages, all still
  // wearing his ex-employer's data (user: "when ive resigned or fired from a
  // team i still see team information like fictures etc"). One guard at the
  // door: any club-desk screen redirects to the unemployed Home. World
  // screens stay open - the tables, other clubs, the scouting agency are
  // about the world, not his desk - and the day room stays because the
  // between-jobs week still walks through it.
  useEffect(() => {
    if (!game?.unemployed) return
    const DESK: Set<string> = new Set(['squad', 'report', 'tactics', 'academy',
      'training', 'scouting', 'medical', 'fixtures', 'finances', 'transfers', 'infra', 'matchday', 'offers'])
    // a coach between club jobs who still holds a country has a Test to pick:
    // the match day screen is the Test's, not the club's (owner, 1.9.15: "I
    // can't select my XV and subs" as a national coach only)
    if (cur.screen === 'matchday' && game.natTeam && natFixtureThisWeek(game)) return
    if (DESK.has(cur.screen)) home()
  }, [game?.unemployed, game?.natTeam, game, cur.screen, home])

  // nothing to press until a reload's career is back, or known not to be coming
  if (restoring) return <BootHold appClass={appClass} />
  if (cur.screen === 'menu') return <div className={`${appClass} no-rail`}><Menu /><Overlays /></div>
  // the paid door beside New Career (1.9.16): the same screen name, a different wizard
  if (cur.screen === 'newgame' && cur.param === 'intl') return <div className={`${appClass} no-rail`}><IntlStart /><Overlays /></div>
  if (cur.screen === 'newgame') return <div className={`${appClass} no-rail`}><NewGame /><Overlays /></div>
  if (!game) return <div className={`${appClass} no-rail`}><Menu /><Overlays /></div>

  if (cur.screen === 'matchday' || live) {
    const mdClub = game.clubs[game.userClubId]
    return (
      <div className={`${appClass} no-rail`} style={mdClub ? { '--club1': mdClub.colors[0], '--club2': mdClub.colors[1] } as CSSProperties : undefined}>
        <MatchDay />
        <Overlays />
      </div>
    )
  }

  const club = game.clubs[game.userClubId]
  // THE BADGE MUST COUNT WHAT THE SCREEN WILL SHOW.
  //
  // Reported from a first-ever session: "the inbox was blank, she went forward and
  // back and it was sorted". This counted every unread non-gossip story; the reader
  // shows days.inInbox, which also drops cleared stories and applies the five-day
  // recall window. So the rail could promise mail the reader had already filtered
  // out, and the reader fell through to its own "nothing in the inbox" text - which
  // on a phone reads as a blank screen, because you came here for something.
  //
  // One predicate now, in one place, for the dot and for the reader.
  const unread = game.news.filter(n => inInbox(game, n) && !n.read).length
  const pressOpen = game.press.filter(p => !p.answered && !isBoardroom(p)).length
  const boardOpen = game.press.filter(p => !p.answered && isBoardroom(p)).length
  const offersOpen = game.offers.filter(o => o.status === 'pending' && o.forUser).length
  // in work, only the jobs posted since the Job Centre was last opened (jobs.ts jobBadge)
  const openJobs = jobBadge(game)
  // The Country button's badge is the one thing on that screen that is a JOB
  // this week: an open camp with places still to fill. A window that is open
  // and already full is not a red dot, it is a screen worth visiting.
  //
  // 1.8.1: the badge counts what the HOLD counts. It used to count up to the
  // window's full size (32 for a tour) while Continue waits only until the
  // floor of 23 is named, so a manager with 23 named saw "9" on the button
  // and a week that moved anyway. The red dot now means the week is waiting
  // on this desk, which is what every other badge on the bar means.
  const campToDo = natSquadHold(game)?.n ?? 0
  // GATED ON THE FIRST MATCH, NOT ON A WEEK COUNT.
  //
  // This was `week <= 3`, and the user was still being told "before your first
  // match, these three are the job" in week 3 with matches already played. The
  // note was lying about its own subject, which is worse than being unhelpful.
  // A manager who has taken charge of a game does not need to be told what to do
  // before his first one, so the marks now clear the moment he has.
  const firstWeeks = game.season === 0 && game.mgr.m === 0
  // NEW injuries, not injured men (13E). A ten-week layoff used to hold the red
  // dot for ten weeks, which trains the manager to ignore it. Medical.tsx marks
  // them seen when he stands on the page.
  const injuredCount = club.players.filter(id => {
    const inj = game.players[id]?.injury
    return inj && !inj.seen
  }).length
  const clubVars = {
    '--club1': club.colors[0],
    '--club2': club.colors[1],
    // the club colour that shows on the dark theme: a near-black first colour
    // (Northampton, Saracens) gives way to the second, as the commentary does
    '--club-show': showable(club.colors),
  } as CSSProperties

  // Home wears the club's own name, which is never translated; every other
  // screen wears its title from the dictionary.
  //
  // Somebody else's club wears ITS name (1.8.1, UI sweep): the page for
  // Leicester said "Club" across the top, which read as your own club's page
  // with the wrong squad in it. Your own club keeps the dictionary title.
  // the list's title while a player sits beside it (the pane has his name)
  const hd = master ?? cur
  const otherClub = hd.screen === 'club' && typeof hd.param === 'string' && hd.param !== game.userClubId
    ? game.clubs[hd.param] : undefined
  const mastheadTitle = hd.screen === 'home' || (hd.screen === 'supporter' && !tillOpen())
    // a national coach with no club wears the nation, not "Unemployed" (QA, 1.9.15)
    ? (game.unemployed ? (game.natTeam ? (onTour ? nationName('LIO') : nationName(game.natTeam)) : t('titles.unemployed')) : club.name)
    : otherClub ? otherClub.name
    // the season review's own header was a second masthead under this one
    : hd.screen === 'seasonreview' && game.review ? t('legacy.srTitle', { label: seasonLabel(game.review.season) })
    // the old Scouting Agency route is the Scouting page's rankings tab
    : TITLES.includes(hd.screen) ? t(`titles.${hd.screen === 'agency' ? 'scouting' : hd.screen}`)
    // the Academy was the one screen off the Hub with a blank masthead (UI QA,
    // 1.8.0): it borrows the menu's own word rather than a new key per language
    : hd.screen === 'academy' ? t('groups.academy') : ''

  const screen = (cur: NavEntry) => {
    switch (cur.screen) {
      case 'home': return <Home />
      case 'inbox': return <Inbox />
      case 'offers': return <Offers focus={cur.param as number | undefined} />
      case 'squad': return <Squad />
      case 'player': return <PlayerScreen playerId={cur.param as number} />
      case 'tactics': return <Tactics initial={cur.param as string | undefined} />
      case 'fixtures': return <Fixtures initial={cur.param as string | undefined} />
      case 'tables': return <Tables initial={cur.param as string | undefined} />
      case 'transfers': return <Transfers />
      case 'training': return <Training />
      case 'scouting': return <Scouting initial={typeof cur.param === 'number' ? cur.param : undefined}
        tab={cur.param === 'seniors' || cur.param === 'kids' ? cur.param : undefined} />
      case 'finances': return <Finances />
      case 'club': return <ClubScreen clubId={(cur.param as string) ?? game.userClubId} />
      case 'press': return <Press />
      case 'nations': return <Nations />
      case 'history': return <History />
      case 'legacy': return <Legacy />
      case 'handbook': return <Handbook />
      case 'settings': return <Settings />
      case 'bug': return <BugReport />
      case 'about': return <About />
      // no till, no store: a bookmark or a late bridge used to land here on a
      // page that rendered nothing under its title (Supporter returns null
      // without a till), so it is Home instead, the same as an unknown screen
      case 'supporter': return tillOpen() ? <Supporter /> : <Home />
      case 'jobs': return <Jobs />
      case 'wire': return <Wire />
      case 'medical': return <Medical />
      case 'report': return <TeamReport initial={cur.param as string | undefined} />
      case 'profile': return <Profile />
      case 'saves': return <Saves />
      case 'day': return <DayRoom />
      case 'draw': return <DrawRoom />
      case 'annual': return <Annual />
      case 'dreamteam': return <DreamTeam />
      case 'results': return <WeekResults param={cur.param as string} />
      case 'seasonreview': return <SeasonReview />
      // the Scouting Agency's rankings are a tab of the one Scouting page now;
      // the old route still opens there (DayRoom, saved navigation, probes)
      case 'agency': return <Scouting tab="seniors" />
      case 'country': return <Country />
      case 'infra': return <Infrastructure />
      case 'academy': return <Academy />
      default: return <Home />
    }
  }

  /** The rail, rebuilt to the shape the user asked for.
   *
   *  It used to be seven buttons: Home, Inbox, Squad, Tactics, then Club, World
   *  and Manager groups. Squad and Tactics had their own rail slots while
   *  everything else was buried, so the rail was half shortcuts and half
   *  categories and there was no one place that meant "my team this week".
   *
   *  Now it reads top to bottom the way a matchday does: the news first,
   *  because that is what has happened since you last looked; Home; the
   *  Hub, which is everything about the team and the club you run
   *  - selection, the squad, fitness, fixtures, money, the academy, the staff;
   *  then the manager, then the wider world. Four groups, in the user's order,
   *  and nothing lost - the World group keeps the things that are nobody's club
   *  in particular. */
  const MENUS: Record<'hub' | 'world' | 'manager', { title: string; items: MenuItem[] }> = {
    hub: {
      // just "Hub" (user: "scrap the pre match"). It was never only pre-match -
      // finances, the academy and the infrastructure live here too - and on a
      // 412px screen the longer name wrapped the menu heading onto two lines.
      title: t('groups.hub', { club: club.short }),
      // The user's own order, given as a list (13D). It groups the three squad
      // pages together at the top - the team, the report on it, the academy
      // feeding it - then the weekly work, then the money, then the bricks. Squad
      // is "Team" because the page is the whole team including the academy men,
      // and Academy loses "& A League" because the A League is a thing on that
      // page rather than a second destination.
      items: [
        // Team opens on the team sheet now (user: "Selection should be the
        // team section"), so the tactics screen is just Tactics - the how,
        // not the who.
        { ico: <Glyph name="team" />, label: t('groups.team'), screen: 'squad' },
        { ico: <Glyph name="report" />, label: t('groups.teamReport'), screen: 'report' },
        { ico: <Glyph name="tactics" />, label: t('groups.tactics'), screen: 'tactics' },
        { ico: <Glyph name="academy" />, label: t('groups.academy'), screen: 'academy' },
        { ico: <Glyph name="training" />, label: t('groups.trainingStaff'), screen: 'training' },
        // SCOUTING HAS ITS OWN DOOR (owner: "Scouting needs to be more
        // visible as an option"), directly under Training & Staff (owner,
        // 1.8.17), so it sits in the squad group
        { ico: <Glyph name="scout" />, label: t('groups.scouting'), screen: 'scouting' },
        { ico: <Glyph name="medical" />, label: t('groups.medical'), screen: 'medical', badge: injuredCount },
        { ico: <Glyph name="fixtures" />, label: t('groups.fixturesResults'), screen: 'fixtures' },
        { ico: <Glyph name="finances" />, label: t('groups.finances'), screen: 'finances', badge: boardOpen },
        { ico: <Glyph name="transfers" />, label: t('groups.transfers'), screen: 'transfers', badge: offersOpen },
        { ico: <Glyph name="infra" />, label: t('groups.infra'), screen: 'infra' },
        { ico: <Glyph name="club" />, label: t('groups.clubInfo'), screen: 'club' },
        // THE STORE HAD NO NAME ANYWHERE (owner, 27 Aug: "no shop showing").
        // Everything was reachable and nothing was findable: the door sat on
        // About & legal, under the manager's own menu, next to the privacy
        // policy - which is where a store REVIEWER looks for it and the last
        // place a player would. The Boardroom shelves were worse off again,
        // three taps down inside Finances. So the word the player is actually
        // looking for now exists, on the club's own menu, spelled Store.
        //
        // Gated on tillOpen() like every other purchase surface, which is what
        // keeps the web build honest: no bridge, no row, and the menu is the
        // same eleven items it has always been (storeprobe asserts exactly
        // this on a page with no bridge attached).
        ...(tillOpen() ? [{ ico: <Glyph name="store" />, label: t('groups.store'), screen: 'supporter' as Screen }] : []),
      ],
    },
    manager: {
      title: game.managerName,
      items: [
        { ico: <Glyph name="profile" />, label: t('groups.profile'), screen: 'profile' },
        // the manager is the one in front of the cameras, so the press room
        // belongs to him rather than to the team sheet
        { ico: <Glyph name="press" />, label: t('groups.press'), screen: 'press', badge: pressOpen },
        { ico: <Glyph name="legacy" />, label: t('groups.legacy'), screen: 'legacy' },
        // the game group above help: Settings sits above Report a Bug (skinui)
        { ico: <Glyph name="settings" />, label: t('groups.settings'), screen: 'settings' },
        { ico: <Glyph name="save" />, label: t('groups.saveLoad'), screen: 'saves' },
        // A reload now resumes the career where it was left, so a refresh is no
        // longer the way back to the title screen - and without a deliberate
        // route there, starting a second career would be impossible.
        { ico: <Glyph name="exit" />, label: t('groups.mainMenu'), screen: 'menu', action: () => useStore.getState().toTitle() },
        // THE COMMUNITY, under the way out (owner, 1.8.1: off the title
        // screen, onto the manager's own list and the foot of Home). `screen`
        // is only its key here; the href is what it does.
        { ico: <Glyph name="gossip" />, label: t('menu.community'), screen: 'about', href: COMMUNITY_URL },
        { ico: <Glyph name="handbook" />, label: t('groups.handbook'), screen: 'handbook' },
        // dismissing the welcome dialog used to be final and irreversible
        { ico: <Glyph name="help" />, label: t('groups.howToPlay'), screen: 'home', action: () => useStore.getState().openTut() },
        { ico: <Glyph name="bug" />, label: t('groups.bug'), screen: 'bug' },
        // what this is, who made it, and what it does with your data - the page
        // a store reviewer looks for and the page a player ends up on when they
        // want the privacy policy without leaving the game
        { ico: <Glyph name="about" />, label: t('groups.about'), screen: 'about' },
      ],
    },
    world: {
      title: t('groups.world'),
      items: [
        { ico: <Glyph name="competitions" />, label: t('groups.competitions'), screen: 'tables' },
        // JOBS IS ITS OWN WORLD ITEM (owner, round 4). It was a tab on the
        // Competitions row and an item on the manager's menu; the vacancies
        // are other clubs' jobs, so they live with the rest of the world.
        // Only the jobs he has not answered. It used to be vacancies.length, so
        // the red dot appeared because somebody somewhere got sacked and nothing
        // he could do would clear it (see GameState.vacancies).
        { ico: <Glyph name="jobs" />, label: t('groups.jobs'), screen: 'jobs', badge: openJobs },
        // the pinnacle gets a door of its own while you hold a Test job
        ...(game.natTeam ? [{ ico: <Glyph name="country" />, label: t('groups.country'), screen: 'country' as const }] : []),
        { ico: <Glyph name="nations" />, label: t('groups.nations'), screen: 'nations' },
        { ico: <Glyph name="dreamteam" />, label: t('groups.dreamteam'), screen: 'dreamteam' },
        // the rankings are a tab of the one Scouting page (owner, 21 Dec)
        { ico: <Glyph name="agency" />, label: t('groups.agency'), screen: 'scouting', action: () => go('scouting', 'seniors') },
        { ico: <Glyph name="history" />, label: t('groups.history'), screen: 'history' },
      ],
    },
  }

  const navBtn = (s: string, ico: ReactNode, label: string, badge?: number) => (
    <button className={cur.screen === s ? 'active' : ''} title={label} aria-label={label}
      onClick={() => {
        setMenu(null)
        // the mail icon is a queue, not a link: each tap serves the next unread
        if (s === 'inbox') { openInbox(); return }
        if (s === 'home') { home(); return }
        go(s as Screen)
      }}>
      <span className="ico nbadge">{ico}{badge ? <span className="dot">{badge > 9 ? '9+' : badge}</span> : null}</span>
      <span className="nlbl">{label}</span>
    </button>
  )

  /* THE MORE SHEET (2.0.0): the same MENUS rows the tablet's side nav lists,
     regrouped by screen. Team and Tactics are on the bar itself. */
  const all = [...(game.unemployed ? [] : MENUS.hub.items), ...MENUS.world.items, ...MENUS.manager.items]
  const pick = (order: Screen[]) => order.flatMap(sc => all.filter(it => it.screen === sc && !it.href))
  const club_ = pick(['fixtures', 'transfers', 'finances', 'training', 'medical', 'scouting', 'academy', 'infra', 'club', 'report', 'supporter'])
    .filter(it => !MENUS.world.items.includes(it))
  const world_ = pick(['tables', 'nations', 'country', 'jobs', 'dreamteam', 'history'])
  const agency = MENUS.world.items.find(it => it.screen === 'scouting')
  if (agency) world_.splice(-1, 0, agency)
  const you_ = MENUS.manager.items
  const moreGroups = [
    { id: 'club', title: t('groups.club'), items: club_ },
    { id: 'world', title: t('groups.world'), items: world_ },
    { id: 'manager', title: t('groups.youAndGame'), items: you_ },
  ].filter(x => x.items.length)
  const moreBadge = (game.unemployed ? 0 : offersOpen + injuredCount + boardOpen) + pressOpen + openJobs

  return (
    <div className={`${appClass}${tabletLand ? ' side' : ''}${master ? ' has-detail' : ''}`} style={clubVars}>
      {tabletLand && (
        <SideNav club={club} game={game} cur={master ?? cur} menus={MENUS} firstWeeks={firstWeeks}
          primary={<>
            {navBtn('inbox', <IcoInbox />, t('nav.news'), unread)}
            {navBtn('home', <IcoHome />, t('nav.home'))}
            {game.unemployed && !game.natTeam && navBtn('jobs', <IcoClipboard />, t('nav.jobs'), openJobs)}
            {game.natTeam && navBtn('country', <IcoGlobe />, t('nav.country'), campToDo)}
          </>}
          groups={game.unemployed ? ['manager', 'world'] : ['hub', 'manager', 'world']} />
      )}
      <header className="masthead">
        <div className="masthead-row">
          {nav.length > 1
            ? <button className="back-btn" onClick={back} aria-label={t('common.backLabel')}><span aria-hidden="true">‹</span></button>
            : null}
          {/* named, not an inline style, so portrait can give it the whole width
              and drop the controls onto a second row - at 412px the back button,
              the moon and Matchday left the title about 200px and every club
              name and screen title arrived truncated */}
          <div className="mast-text">
            <h1>{mastheadTitle}</h1>
            {/* the real day, not the week's Saturday shown seven times. Continue
                walks Monday to Saturday now, so the date has to move with it. */}
            <div className="date">{t('common.mastheadDate', { day: dayLine(game).toUpperCase(), season: seasonLabel(game.season), week: game.week })}</div>
          </div>
          {/* grouped, so portrait can drop both onto one row of their own and
              leave the first row to the back arrow, the title and the date */}
          <div className="mast-ctl">
            {/* the light/dark switch lived here, beside Continue, until 1.9.2
                (owner, 18 Oct 2026: "Move to settings"). Settings has it. */}
            {/* One button, one label, one decision function. It used to read
                Matchday for the whole week of a match, so Monday's button
                promised a game that was five days away. */}
            {/* Not disabled while settling, deliberately: the main thread is busy
                for the whole settle so a disabled attribute never gets a chance to
                render. The guard is a debounce in continueWeek instead. */}
            {/* THE ANNUAL HAS ITS OWN DOOR, AND ONLY ONE (Round 26, found by
                scripts/soakui.mjs: 60 taps without the week moving). While the
                between-seasons page is up, continueWeek early-returns - so this
                button sat there, in the place a thumb has pressed a thousand
                times, doing precisely nothing. A control that does nothing does
                not read as a gate; it reads as a frozen game.
                It is hidden rather than wired up, because wiring it up would
                hand the gate back its original problem: two quick taps at the
                end of a season would show the Annual and dismiss it in the same
                gesture, which is the accident the page exists to prevent. */}
            {cur.screen !== 'annual' && (() => {
              // THE LABEL READS THE GATE, so Continue never refuses in silence.
              // deskBlock is the one predicate: continueWeek acts on it and this
              // draws it, which is what stops a gated tap looking like a frozen
              // game - the failure this session has now fixed four times in
              // other shapes.
              const step = nextStep(game)
              // press holds on EVERY step now (v1.1.17), and a bid outranks
              // them all because continueWeek checks it first (1.8.1): the
              // order and the labels live in game/desk.ts continueHold, which
              // the desk's own Continue reads too
              const desk = continueHold(game)
              // already on the desk it names: the tap shows the choices (answerHere.ts)
              const here = !!desk && holdIsHere(desk.kind, cur.screen)
              return (
                <button className="continue-btn" onClick={here ? showAnswer : continueTap} disabled={turning} aria-busy={turning}
                  title={desk ? t('common.deskWaits') : undefined}>
                  {turning ? t('common.turningWeek') : here && desk.kind !== 'squad' ? t('dayroom.answerBelow')
                    : desk ? desk.label : t(step.kind === 'match' ? 'common.matchdayBtn' : 'common.continueBtn')}
                </button>
              )
            })()}
          </div>
        </div>
      </header>
      {/* A TAB OPENS AT ITS TOP (2.0.0, Craig, 21 Dec 22:52: "When you hit any tab on any
          page within the game it should start at the top of that tab, not half way
          down"), topOnTab */}
      {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- not a control: it hears the tabs' own clicks, which the keyboard sends too */}
      <main className="content" data-screen={(master ?? cur).screen} ref={mainRef} onClick={topOnTab} onScroll={e => noteScroll(master ?? cur, e.currentTarget.scrollTop)}>
        <VisitContext.Provider value={master ?? cur}><Suspense fallback={null}>{screen(master ?? cur)}</Suspense></VisitContext.Provider>
        {/* every page of the career carries a banner for a manager who is not
            Pro (owner, 1.9.17); a page with its own slot keeps its own */}
        <FloorAd screen={(master ?? cur).screen} main={mainRef} />
      </main>
      {master && (
        // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- as above
        <aside className="content detail-pane" data-screen={cur.screen} key={`d${String(cur.param)}`} onClick={topOnTab}>
          <button className="detail-close" onClick={back} aria-label={t('common.backLabel')}>×</button>
          <VisitContext.Provider value={cur}><Suspense fallback={null}>{screen(cur)}</Suspense></VisitContext.Provider>
        </aside>
      )}
      <nav className="bottom-nav">
        {/* 2.0.0 (Craig, 22 Dec): News, Home, Team, Tactics, More. The two
            screens a manager opens every week have their own button and
            everything else is one sheet. A Test job still adds its button. */}
        {navBtn('inbox', <IcoInbox />, t('nav.news'), unread)}
        {navBtn('home', <IcoHome />, t('nav.home'))}
        {game.unemployed && !game.natTeam && navBtn('jobs', <IcoClipboard />, t('nav.jobs'), openJobs)}
        {game.natTeam && navBtn('country', <IcoGlobe />, t('nav.country'), campToDo)}
        {!game.unemployed && navBtn('squad', <Glyph name="team" />, t('groups.team'))}
        {!game.unemployed && navBtn('tactics', <Glyph name="tactics" />, t('groups.tactics'))}
        <button className={menu === 'more' ? 'active' : ''} title={t('nav.more')} aria-label={t('nav.more')} data-group="more"
          aria-haspopup="menu" aria-expanded={menu === 'more'}
          onClick={() => setMenu(menu === 'more' ? null : 'more')}>
          <span className="ico nbadge"><IcoMore />{moreBadge ? <span className="dot">{moreBadge > 9 ? '9+' : moreBadge}</span> : null}</span>
          <span className="nlbl">{t('nav.more')}</span>
        </button>
      </nav>

      {menu && (
        <Veil onClose={() => setMenu(null)} className="submenu-veil more-veil" boxClassName="submenu more-sheet" label={t('nav.more')}>
          <div className="more-grip" aria-hidden="true" />
          {/* BECOME A PRO MANAGER, first and pinned while the list scrolls
              (2.0.3). canBuy: gone once Pro is owned, and never on a build
              with no purchase door */}
          {canBuy() && (
            <button className="submenu-item more-pro" data-become-pro onClick={() => { setMenu(null); go('supporter') }}>
              <span className="mico"><Glyph name="star" /></span><span className="mlbl">{t('groups.becomePro')}</span>
            </button>
          )}
          {moreGroups.map(grp => (
            <section key={grp.id} className="more-group" data-group={grp.id}>
              <h2 className="more-head">{grp.title}</h2>
              <div className="more-grid">
                {grp.items.map(it => it.href ? (
                  <a key={it.label} className="submenu-item" href={it.href} target="_blank" rel="noopener noreferrer"
                    onClick={() => setMenu(null)}>
                    <span className="mico">{it.ico}</span><span className="mlbl">{it.label}</span>
                  </a>
                ) : (
                  <button key={it.label} className={`submenu-item${it.screen === 'supporter' ? ' is-store' : ''}`}
                    onClick={() => { setMenu(null); if (it.action) it.action(); else go(it.screen) }}>
                    <span className="mico">{it.ico}</span><span className="mlbl">{it.label}</span>
                    {it.badge ? <span className="mbadge">{it.badge > 9 ? '9+' : it.badge}</span> : null}
                  </button>
                ))}
              </div>
            </section>
          ))}
        </Veil>
      )}
      <Overlays />
    </div>
  )
}

/** a club colour that reads on the dark page: the first, unless it is near-black */
function showable(colors: [string, string] | string[]): string {
  const luma = (c: string) => {
    const h = c.replace('#', '')
    if (h.length < 6) return 128
    return (parseInt(h.slice(0, 2), 16) * 299 + parseInt(h.slice(2, 4), 16) * 587 + parseInt(h.slice(4, 6), 16) * 114) / 1000
  }
  return luma(colors[0]) < 40 && colors[1] && luma(colors[1]) > luma(colors[0]) ? colors[1] : colors[0]
}

/* ---- THE TABLET SHELL (2.0.0) ---- */

/** the screens a player is opened from that keep their list beside him */
const SPLIT_FROM = new Set<Screen>(['squad', 'transfers', 'scouting', 'club', 'academy', 'medical', 'report', 'agency', 'dreamteam'])
/** the list a player pane opens beside: the entry under the run of player
 *  pages at the top of the trail, if that entry is a list */
function splitMaster(nav: NavEntry[]): NavEntry | null {
  const top = nav[nav.length - 1]
  if (top?.screen !== 'player') return null
  let i = nav.length - 1
  while (i > 0 && nav[i].screen === 'player') i--
  return SPLIT_FROM.has(nav[i].screen) ? nav[i] : null
}

/** THE SIDE NAV, a tablet on its side: every door with its name, the groups
 *  open, nothing behind a second tap. The same MENUS the phone's sheets list,
 *  so a door added there arrives here too. */
function SideNav({ club, game, cur, menus, primary, groups, firstWeeks }: {
  club: { id: string; name: string; short: string }
  game: { managerName: string; userClubId: string }
  cur: NavEntry
  menus: Record<'hub' | 'world' | 'manager', { title: string; items: MenuItem[] }>
  primary: ReactNode
  groups: ('hub' | 'world' | 'manager')[]
  firstWeeks: boolean
}) {
  const g = useStore(s => s.game)!
  const { go, home } = useStore.getState()
  const on = (it: MenuItem) => !it.href && !it.action && it.screen === cur.screen
    && (it.screen !== 'club' || cur.param === undefined || cur.param === game.userClubId)
  return (
    <nav className="side-nav" aria-label={t('nav.sideLabel')}>
      <button className="side-brand" onClick={() => home()}>
        <CrestT g={g} teamId={club.id} size={34} mr={0} />
        <span className="sb-txt"><b>{club.short}</b><span>{game.managerName}</span></span>
      </button>
      {canBuy() && (
        <button className="side-item more-pro" data-become-pro onClick={() => go('supporter')}>
          <span className="mico"><Glyph name="star" /></span><span className="slbl">{t('groups.becomePro')}</span>
        </button>
      )}
      <div className="side-primary">{primary}</div>
      {groups.map(id => (
        <section key={id} className="side-group" data-group={id}>
          <div className="side-head">{menus[id].title}</div>
          {menus[id].items.map(it => it.href ? (
            <a key={it.label} className="side-item" href={it.href} target="_blank" rel="noopener noreferrer">
              <span className="mico">{it.ico}</span><span className="slbl">{it.label}</span>
            </a>
          ) : (
            <button key={it.label} className={`side-item${on(it) ? ' on' : ''}${it.screen === 'supporter' ? ' is-store' : ''}`} aria-current={on(it) ? 'page' : undefined}
              onClick={() => { if (it.action) it.action(); else go(it.screen) }}>
              <span className="mico">{it.ico}</span><span className="slbl">{it.label}</span>
              {id === 'hub' && firstWeeks && FIRST_JOBS.has(it.screen) ? <span className="mstart">{t('groups.startHere')}</span> : null}
              {it.badge ? <span className="mbadge">{it.badge > 9 ? '9+' : it.badge}</span> : null}
            </button>
          ))}
        </section>
      ))}
    </nav>
  )
}
