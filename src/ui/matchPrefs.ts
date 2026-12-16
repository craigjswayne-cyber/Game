/**
 * ---- WHAT THE MATCH VIEW SHOWS ----
 *
 * The choices in Match Settings, in the FM26 layout the owner picked out.
 * Remembered on this device like the sound.
 *
 *   highlights  which moments bring the pitch on screen (owner, 28 Sep 2026:
 *               "show tries properly, then just commentary only"). 'key' is
 *               tries and tries under review; 'extended' adds kicks at goal
 *               and breaks into the opposition 22.
 *   bigText     the commentary at the size FM Mobile sets it (owner: "The size
 *               of the text in fm stands out")
 *   speed       the commentary pace, 0 Slow, 1 Normal, 2 Fast (owner, 1.8.8:
 *               "I selected fast for in game commentary but it doesn't
 *               remember next time I play it"). Normal until one is chosen.
 *   screen      the 2.0 screen, the club's own ground ('3d'), or the 1.9.20
 *               one ('classic'), which is also what a phone without WebGL
 *               gets (device.ts canDraw). Automated browsers get the classic
 *               screen unless a probe asks with ?match=3d, as they get no
 *               highlights unless one asks with ?hl=1: the probes time the
 *               ticker, and the classic screen is the one they were written
 *               for. ?match=classic or ?match=3d chooses for this page.
 *
 *   ticker      what the ticker stops for, 'full' (every line) or 'highlights'
 *               (big moments). Craig, 16 Dec 2026: "Make sure if someone selects a
 *               setting in the settings menu it remembers each time a game is
 *               played." It was kept per competition in the career (viewPref), so
 *               a cup tie, a Test or another save opened on Full commentary again;
 *               now it is this device's, like the rest. Instant result stays the
 *               career's, per competition (viewPref), as it is a choice not to
 *               watch at all (watchView below).
 *
 * The overlay and condition-ring switches belonged to the always-on pitch and
 * went with it.
 */
export type MatchScreenPref = '3d' | 'classic'
export type MatchTicker = 'full' | 'highlights'
export type MatchPrefs = { highlights: 'key' | 'extended'; bigText: boolean; speed: 0 | 1 | 2; screen: MatchScreenPref; ticker: MatchTicker }
const KEY = 'phase.matchPrefs'
const DEFAULTS: MatchPrefs = { highlights: 'key', bigText: true, speed: 1, screen: '3d', ticker: 'full' }
/** ?match=3d or ?match=classic, for this page only */
function screenParam(): MatchScreenPref | null {
  try { const m = /[?&]match=(3d|classic)\b/.exec(location.search); return m ? m[1] as MatchScreenPref : null } catch { return null }
}
function screenDefault(): MatchScreenPref {
  try { return navigator.webdriver ? 'classic' : DEFAULTS.screen } catch { return DEFAULTS.screen }
}

export function readMatchPrefs(): MatchPrefs {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    return {
      highlights: raw.highlights === 'extended' ? 'extended' : 'key',
      bigText: typeof raw.bigText === 'boolean' ? raw.bigText : DEFAULTS.bigText,
      speed: raw.speed === 0 || raw.speed === 2 ? raw.speed : DEFAULTS.speed,
      screen: screenParam() ?? (raw.screen === 'classic' || raw.screen === '3d' ? raw.screen : screenDefault()),
      ticker: raw.ticker === 'highlights' ? 'highlights' : 'full',
    }
  } catch { return { ...DEFAULTS, screen: screenParam() ?? screenDefault() } }
}
export function writeMatchPrefs(p: MatchPrefs) {
  try { localStorage.setItem(KEY, JSON.stringify(p)) } catch { /* private mode */ }
}

/** THE SCREEN CHANGED MID-MATCH (Match settings on either screen): the match day
 *  screen swaps one for the other on the line he had read */
const screenWatchers = new Set<(screen: MatchScreenPref) => void>()
export function setMatchScreen(screen: MatchScreenPref) {
  writeMatchPrefs({ ...readMatchPrefs(), screen })
  for (const f of screenWatchers) f(screen)
}
// the probes' handle on the same swap (scripts/step2shots.mjs holds one moment on both
// screens), as store.ts hands them window.rugbyStore: what a thumb does in Match settings
if (typeof window !== 'undefined') (window as unknown as { __setMatchScreen?: typeof setMatchScreen }).__setMatchScreen = setMatchScreen
export function onMatchScreen(fn: (screen: MatchScreenPref) => void): () => void {
  screenWatchers.add(fn)
  return () => { screenWatchers.delete(fn) }
}

/** set (sessionStorage) when the 3D screen handed a match to the classic one because
 *  the phone could not keep up; the classic screen says so once and clears it */
export const SLOW_NOTE = 'phase.slowFallback'

/** HOW A MATCH IS WATCHED, as the match day screens offer it: Instant result where
 *  the career chose it for this competition, otherwise this device's ticker choice */
export function watchView(viewPref: Record<string, 'full' | 'highlights' | 'instant'> | undefined, compId: string): 'full' | 'highlights' | 'instant' {
  return viewPref?.[compId] === 'instant' ? 'instant' : readMatchPrefs().ticker
}
/** the ticker choice, kept on this device (Match settings, the match day chooser) */
export function setMatchTicker(ticker: MatchTicker) {
  writeMatchPrefs({ ...readMatchPrefs(), ticker })
}
