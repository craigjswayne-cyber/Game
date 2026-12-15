import { useEffect, useState } from 'react'
import { t } from '../../../game/i18n'
import { useStore } from '../../../store'
import { R2 } from '../../../game/release2'

/**
 * THE MATCH IS PLAYED UPRIGHT (Craig, 12 Dec, G4: "don't allow landscape"). The match
 * screens are laid out and framed for a phone held upright; turned on its side the
 * ground was squeezed into a strip and the controls ran down one edge. So on a phone
 * (a touch screen whose short side is under 600 px, so a tablet or a desktop window is
 * left alone) the match asks for the phone to be turned back and holds until it is.
 *
 * Where the browser allows it (an installed app, full screen) the screen is also locked
 * upright for the match; a plain browser tab refuses the lock, which is caught and
 * ignored, and the notice does the job instead. The lock is let go when the match is.
 */
const phoneTurned = (): boolean => {
  try {
    const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false
    return coarse && innerWidth > innerHeight && Math.min(innerWidth, innerHeight) < 600
  } catch { return false }
}

type Lockable = ScreenOrientation & { lock?: (o: string) => Promise<void>; unlock?: () => void }
/** how many guards hold the lock (the whole game's and the match's): it is let go
 *  only when the last one goes, so leaving a match keeps the game's own lock */
let holders = 0

/** whether the phone is on its side now; locks the screen upright while mounted, where allowed */
export function usePhoneTurned(enabled = true): boolean {
  const [turned, setTurned] = useState(() => enabled && phoneTurned())
  useEffect(() => {
    // switched off (release2.ts match3d off on 1.9.22's screen): no lock, no notice
    if (!enabled) return
    const check = () => setTurned(phoneTurned())
    const so = window.screen?.orientation as Lockable | undefined
    addEventListener('resize', check)
    addEventListener('orientationchange', check)
    so?.addEventListener?.('change', check)
    holders++
    try { so?.lock?.('portrait')?.catch(() => { /* a browser tab: the notice covers it */ }) } catch { /* no lock here */ }
    check()
    return () => {
      removeEventListener('resize', check)
      removeEventListener('orientationchange', check)
      so?.removeEventListener?.('change', check)
      holders = Math.max(0, holders - 1)
      if (!holders) try { so?.unlock?.() } catch { /* nothing was locked */ }
    }
  }, [enabled])
  return enabled && turned
}

/** THE WHOLE GAME UPRIGHT (Craig, 15 Dec 22:35; release2 portraitLock): on a phone
 *  turned on its side, every screen shows the notice, not only the match, and the
 *  screen is locked upright where the browser allows. Tablets and desktop windows are
 *  left alone, as in the match. The live match draws its own notice (it pauses the
 *  match too), so this one stands aside while a match is being played. */
export function PortraitGuard() {
  const live = useStore(s => !!s.liveMatch)
  const turned = usePhoneTurned(R2.portraitLock)
  return turned && !live ? <RotateNotice body={t('world.rotateBodyApp')} /> : null
}

/** the notice over the match (or any screen) while the phone is on its side */
export function RotateNotice({ body }: { body?: string } = {}) {
  return (
    <div className="m3d-rotate" role="alertdialog" aria-modal="true" aria-labelledby="m3d-rotate-t" data-rotate>
      <svg viewBox="0 0 48 48" width="56" height="56" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="15" y="6" width="18" height="32" rx="3.5" />
        <path d="M21.5 33.5h5" />
        <path d="M38 22a14 14 0 0 1-6 13" />
        <path d="M34.5 34.8l-2.5.2.2-2.6" />
      </svg>
      <b id="m3d-rotate-t">{t('world.rotateTitle')}</b>
      <span>{body ?? t('world.rotateBody')}</span>
    </div>
  )
}
