/**
 * WHAT THIS PHONE CAN DO AND WHAT ITS OWNER HAS ASKED FOR (2.0). One place for
 * the world code, the Infrastructure screen and the test page to ask, so the
 * match view and the estate never disagree.
 *
 *   liteOn     a weaker phone: fewer pixels, coarser shadows, no antialiasing
 *              (?lite=1 forces it)
 *   motionOn   the game's motion setting (data-motion="on" on the page, which
 *              main.tsx sets) and the phone's own reduce-motion setting, which
 *              always wins. Off: no flashes, no falling rain beyond a static
 *              wet look, no glides, no pulsing.
 *
 * No Three.js here, so the app can ask before the world code is fetched.
 */
export function liteOn(): boolean {
  try {
    const n = navigator as Navigator & { deviceMemory?: number }
    return /[?&]lite=1\b/.test(location.search) || (n.deviceMemory ?? 8) <= 3 || (n.hardwareConcurrency ?? 8) <= 4
  } catch { return false }
}

export function motionOn(): boolean {
  try {
    if (document.documentElement.dataset.motion !== 'on') return false
    return !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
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
