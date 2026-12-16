// THE FIRST MATCH'S TIP (2.0.0, Craig, 16 Dec 2026, from a fan's note asking for
// "full highlights or comprehensive more extended" highlights, which the game
// already has behind the gear). Once on this device, at the first match watched:
// where the highlight level (Key or Extended) and Full commentary are. A small
// card under the scoreboard; the match plays on under it. Behind release2
// defHighlights. Automated browsers time the screens, so they get no tip unless a
// probe asks with ?hltip=1 (as ?hl=1 asks for the highlights).
import { useEffect, useState } from 'react'
import { t } from '../../../game/i18n'
import { R2 } from '../../../game/release2'

/** this device has had the tip (localStorage, like the match settings: matchPrefs.ts) */
export const HL_TIP_KEY = 'phase.hlTipSeen'

function wanted(): boolean {
  if (!R2.defHighlights) return false
  try {
    if (localStorage.getItem(HL_TIP_KEY)) return false
    return /[?&]hltip=1\b/.test(location.search) || !navigator.webdriver
  } catch { return false }
}

/** the tip, once per device; `onShow` opens Match settings */
export function HlTip({ onShow, where }: { onShow: () => void; where: '3d' | 'classic' }) {
  const [on, setOn] = useState(wanted)
  // seen as soon as it is shown: a reload mid-match does not bring it back
  useEffect(() => { if (on) try { localStorage.setItem(HL_TIP_KEY, '1') } catch { /* private mode */ } }, [on])
  // it goes by itself after a while; nothing waits for it
  useEffect(() => {
    if (!on) return
    const id = window.setTimeout(() => setOn(false), 20000)
    return () => window.clearTimeout(id)
  }, [on])
  if (!on) return null
  return (
    <div className={`hl-tip ${where === '3d' ? 'on3d' : 'classic'}`} role="status" data-hl-tip>
      <b>{t('hltip.title')}</b>
      <p>{t('hltip.body')}</p>
      <div className="hl-tip-btns">
        <button type="button" className="btn ghost" data-hl-tip-show onClick={() => { setOn(false); onShow() }}>{t('hltip.show')}</button>
        <button type="button" className="btn gold" data-hl-tip-close onClick={() => setOn(false)}>{t('hltip.close')}</button>
      </div>
    </div>
  )
}
