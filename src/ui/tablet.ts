import { useEffect, useState } from 'react'

/** TABLET MODE (1.8.0): see useTextScale in App.tsx for what it changes.
 *  Lives on its own so MatchDay can ask without importing App. */
//
// (history, kept for the record; the 2.0.0 rule below replaces it)
// 1.8.1: a tablet held upright no longer has to PROVE it is a touch screen.
// The 1.8.0 rule asked for a coarse pointer as well, and an upright tablet
// that reported a fine one (a keyboard case with a trackpad, a stylus as the
// primary pointer, a browser emulating the size without touch) fell back to
// the 560px phone column with dark bars either side, which is exactly what
// the QA pass and the manual still saw. Upright and at least 700px across
// is a tablet whatever it points with: no phone is that wide, and a desktop
// window only gets there by being stood on its end, where the wide layout is
// the better one anyway. On its side the coarse pointer is still required,
// so a landscape desktop browser and a phone on its side are untouched.
/* ---- 2.0.0: THE TABLET IS ITS OWN MODEL (Craig, 21 Dec 23:15: "treat the
 * iPad/tablets as its own separate model ... maximise the space to make it
 * work as a really good tablet game") ----
 *
 * ONE SWITCH, ONE PLACE. A tablet is a screen whose SHORT side is at least
 * 600 CSS px, held either way up. No phone gets there (the biggest are about
 * 430 across, and on their side about 430 tall), so the phone is untouched by
 * anything keyed on it. The pointer is no longer asked: a keyboard case, a
 * stylus or a desktop window that size all get the layout made for the room.
 *
 * The switch is a class on <html> (html.tablet), set by installTablet() from
 * main.tsx before the first paint, and every reader goes through it: CSS keys
 * on html.tablet, React on useTablet(), and .app.tablet is set from the same
 * answer for the rules written before 2.0.0. html.wide stays the match's own
 * (world/match/screen.ts sets it for a screen on its side) and is not this.
 *
 * ?tablet=1 forces it on and ?tablet=0 off, for the rest of the tab's session
 * (a dev and QA override: a desktop browser can see the phone, and a small
 * window the tablet). */
const TABLET_Q = '(min-width: 600px) and (min-height: 600px)'
const OVR_KEY = 'phase.tabletOverride'
function override(): boolean | null {
  try {
    const q = new URLSearchParams(location.search).get('tablet')
    if (q === '1' || q === '0') sessionStorage.setItem(OVR_KEY, q)
    const v = q ?? sessionStorage.getItem(OVR_KEY)
    return v === '1' ? true : v === '0' ? false : null
  } catch { return null }
}
let forced: boolean | null | undefined
/** the one answer: is this screen a tablet right now */
export function isTablet(): boolean {
  if (typeof window === 'undefined') return false
  if (forced === undefined) forced = override()
  if (forced !== null) return forced
  return !!window.matchMedia?.(TABLET_Q).matches
}
const subs = new Set<() => void>()
let installed = false
function apply() {
  const on = isTablet()
  const el = document.documentElement
  if (el.classList.contains('tablet') !== on) el.classList.toggle('tablet', on)
  subs.forEach(f => f())
}
/** sets html.tablet now and keeps it right as the window turns or resizes */
export function installTablet(): void {
  if (installed || typeof window === 'undefined') return
  installed = true
  apply()
  window.matchMedia?.(TABLET_Q).addEventListener?.('change', apply)
  window.addEventListener('resize', apply)
}
// read through matchMedia rather than innerWidth: a media query measures the
// viewport, never the zoom App.tsx sets on the root
export const bigTablet = () => typeof window !== 'undefined' && !!window.matchMedia?.('(min-width: 1000px)').matches
export function useTablet(): boolean {
  const [on, setOn] = useState(isTablet)
  useEffect(() => {
    installTablet()
    const f = () => setOn(isTablet())
    subs.add(f); f()
    return () => { subs.delete(f) }
  }, [])
  return on
}
/** a tablet on its side: the shell's labelled side nav and the split panes */
const landNow = () => isTablet() && window.innerWidth > window.innerHeight
export function useTabletLand(): boolean {
  const [on, setOn] = useState(() => typeof window !== 'undefined' && landNow())
  useEffect(() => {
    installTablet()
    const f = () => setOn(landNow())
    subs.add(f); f()
    return () => { subs.delete(f) }
  }, [])
  return on
}

/** A PHONE UNDER 360px (1.9.8): the narrowest Androids are 320 across, and a
 *  table laid out for 360 leaves the name column too thin there to hold the
 *  fitness ring, the name and (C) (scripts/loannameui.mjs). A screen that
 *  asks drops its least-needed column on these. */
const NARROW_Q = '(max-width: 359px)'
export function useNarrowPhone(): boolean {
  const [on, setOn] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.(NARROW_Q).matches)
  useEffect(() => {
    const mq = window.matchMedia?.(NARROW_Q)
    if (!mq) return
    const f = () => setOn(mq.matches)
    mq.addEventListener?.('change', f)
    return () => mq.removeEventListener?.('change', f)
  }, [])
  return on
}
