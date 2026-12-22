/**
 * WHAT THIS PHONE CAN DO AND WHAT ITS OWNER HAS ASKED FOR (2.0). One place for
 * the world code, the Infrastructure screen and the test page to ask, so the
 * match view and the estate never disagree.
 *
 *   liteOn     a weaker phone: fewer pixels, coarser shadows, no antialiasing
 *              (?lite=1 or ?lite=0 forces it; Settings' lighter graphics
 *              switch next; else a guess from the phone)
 *   motionOn   the game's motion setting (Settings, and data-motion="on" on
 *              the page, which main.tsx sets) and the phone's own
 *              reduce-motion setting; either can turn it off. Off: no flashes, no falling rain beyond a static
 *              wet look, no glides, no pulsing.
 *
 * No Three.js here, so the app can ask before the world code is fetched.
 */
// THE PLAYER'S OWN SWITCHES (QA, 6 Dec 2026: there were none). Settings
// writes them, per device like the sound and the haptics:
//   rm-motion  '0' Reduce motion on (motion off whatever the phone says), '1'
//              Reduce motion off (motion on in the game's own script, even
//              where the phone asks for less), absent: the phone decides
//              (prefers-reduced-motion). Settings' Reduce motion switch, 2.0.0.
//   rm-lite    '1' lighter graphics on, '0' off, absent: the phone decides
//              (a guess from its memory and cores, which can be wrong both ways)
const MOTION_KEY = 'rm-motion'
const LITE_KEY = 'rm-lite'
const read = (k: string): string | null => { try { return localStorage.getItem(k) } catch { return null } }
const write = (k: string, v: string | null) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v) } catch { /* private mode */ } }

/** What the phone itself looks like: the automatic guess at a weak one. */
export function liteGuess(): boolean {
  try {
    const n = navigator as Navigator & { deviceMemory?: number }
    return (n.deviceMemory ?? 8) <= 3 || (n.hardwareConcurrency ?? 8) <= 4
  } catch { return false }
}
/** The lighter graphics setting: 'auto' (the guess), 'on' or 'off'. */
export type LitePref = 'auto' | 'on' | 'off'
export function litePref(): LitePref {
  const v = read(LITE_KEY)
  return v === '1' ? 'on' : v === '0' ? 'off' : 'auto'
}
export function setLitePref(p: LitePref): void {
  write(LITE_KEY, p === 'on' ? '1' : p === 'off' ? '0' : null)
  try {
    if (liteOn()) document.documentElement.dataset.lite = 'on'
    else delete document.documentElement.dataset.lite
  } catch { /* no DOM */ }
}

export function liteOn(): boolean {
  try {
    if (/[?&]lite=1\b/.test(location.search)) return true
    if (/[?&]lite=0\b/.test(location.search)) return false
  } catch { /* no location */ }
  const p = litePref()
  return p === 'on' ? true : p === 'off' ? false : liteGuess()
}

/** The game's motion setting alone (on unless the player turned it off). */
export function motionPref(): boolean { return read(MOTION_KEY) !== '0' }
/** Reduce motion as Settings shows it: the player's own choice, or the phone's
 *  (prefers-reduced-motion) until he makes one */
export function reduceMotionOn(): boolean {
  const v = read(MOTION_KEY)
  if (v === '0') return true
  if (v === '1') return false
  return phoneReduces()
}
/** Settings' Reduce motion switch: kept on this device */
export function setReduceMotion(on: boolean, automated = false): void {
  write(MOTION_KEY, on ? '0' : '1')
  applyMotion(automated)
}
function phoneReduces(): boolean {
  try { return !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches } catch { return false }
}
/** Turns the game's motion on or off, on the page at once: data-motion for
 *  the motion layer and the world, data-still for everything else that
 *  moves (tokens.css). */
export function setMotionPref(on: boolean, automated = false): void {
  write(MOTION_KEY, on ? null : '0')
  applyMotion(automated)
}
/** Writes the motion flags on the page: main.tsx at boot, and Settings. An
 *  automated browser keeps the layer off unless ?motion=1 asks for it. */
export function applyMotion(automated: boolean): void {
  try {
    const el = document.documentElement
    const forced = /[?&]motion=1\b/.test(location.search)
    if (motionPref() && (forced || !automated)) el.dataset.motion = 'on'
    else delete el.dataset.motion
    if (!motionPref()) el.dataset.still = 'on'
    else delete el.dataset.still
  } catch { /* no DOM */ }
}

/** Should anything glide, count up or pulse: the game's setting and the
 *  phone's reduce-motion setting, either of which can say no. For the
 *  places that ask in script rather than in CSS. */
export function reduceMotion(): boolean {
  return reduceMotionOn()
}

export function motionOn(): boolean {
  try {
    if (document.documentElement.dataset.motion !== 'on') return false
    return !reduceMotion()
  } catch { return false }
}

/** CAN THIS BROWSER DRAW THE WORLD AT ALL. Asked once a session, and the
 *  probe's context is given straight back: each visit used to leave one open,
 *  and iOS kills the oldest when there are too many (review I-10). The
 *  Infrastructure screen and the match screen both ask here; with no WebGL
 *  each shows its 1.9.20 screen. */
let drawable: boolean | null = null
export function canDraw(): boolean {
  if (drawable != null) return drawable
  try {
    const c = document.createElement('canvas')
    const gl = (c.getContext('webgl2') ?? c.getContext('webgl'))
    drawable = !!gl
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
  } catch { drawable = false }
  return drawable
}
