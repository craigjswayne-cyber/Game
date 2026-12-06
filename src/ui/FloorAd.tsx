import { useEffect, useState, type RefObject } from 'react'
import { AdSlot } from './AdSlot'
import type { AdPlace } from '../game/monetise'

/**
 * ---- ONE ADVERT SLOT, UNDER THE NAV, ON EVERY PAGE (2.0 stage 4) ----
 *
 * Craig, 5 Dec 2026: "One bottom slot under the nav on every screen". The
 * eighteen named slots each page used to carry fold into this one, which the
 * shell mounts once, after the bottom nav. It never moves.
 *
 * THE PLACE NAMES STAY, because each is its own unit id in the shells and its
 * own line in the reports. A page says which place it is with a marker
 * (AdPlace, below) where its slot used to stand, and the one slot reads it: the
 * Home page still reports as 'home-foot', a Fixtures tab as its own place, and
 * a page that names none as 'page-foot'.
 *
 * IT STANDS DOWN where it always has: the press room marks itself `data-no-ad`
 * while a journalist is waiting on an answer (the owner's rule since 1.8.3),
 * and the shop that sells the adverts' removal does not carry one. A Pro
 * manager sees none: AdSlot asks adsAllowed before anything mounts.
 *
 * WATCHED, NOT READ ONCE. A page arrives late (the screens are lazy), and a
 * page changes under the same shell (a tab, an answered question). Neither
 * re-renders the shell, so the page is watched for its marker.
 */
const NEVER = new Set(['supporter'])

export function FloorAd({ screen, main }: { screen: string; main: RefObject<HTMLElement | null> }) {
  const [state, setState] = useState<{ place: AdPlace; off: boolean }>({ place: 'page-foot', off: true })
  useEffect(() => {
    const el = main.current
    if (!el) return
    const read = () => {
      // a page that names its place carries the advert; the no-advert mark
      // stands down a page that names none, as it always stood down the
      // shell's floor slot and never a page's own
      const mark = el.querySelector<HTMLElement>('[data-ad-place]')?.dataset.adPlace as AdPlace | undefined
      const off = !mark && !!el.querySelector('[data-no-ad]')
      setState(s => (s.off === off && s.place === (mark ?? 'page-foot')) ? s : { place: mark ?? 'page-foot', off })
    }
    read()
    const mo = new MutationObserver(read)
    mo.observe(el, { childList: true, subtree: true })
    return () => mo.disconnect()
  }, [main, screen])
  if (state.off || NEVER.has(screen)) return null
  return <AdSlot key={state.place} place={state.place} floor />
}

/** Where a page's own slot used to stand: names the place the one slot under
 *  the nav reports as while this page shows. Draws nothing. */
export function AdPlaceMark({ place }: { place: AdPlace }) {
  return <span data-ad-place={place} hidden />
}
