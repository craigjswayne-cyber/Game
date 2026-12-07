import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { t } from '../../game/i18n'
import { HelpButton } from '../components'
import '../styles/kit.css'

/**
 * THE "?" (2.0 menus). Built on the 1.9.2 HelpButton (components.tsx), so the
 * mark is the one the game already has, with its 44px reach. A quiet mark beside a heading or a figure; a tap opens
 * a small glass panel with a title, a short plain explanation and, where there
 * is one, a one-line example. The words are locale keys under `help.<id>`:
 *
 *   help.<id>.title     two or three words
 *   help.<id>.body      40 words at most, the 1.9.20 voice
 *   help.<id>.example   one line with a real number; an empty string for none
 *                       (the key is always there, so the six languages agree)
 *
 * `id` may be dotted (`finances.wageCap`), as the direction doc files them by
 * screen. It never blocks play: there is no veil, the tap that closes it still
 * lands on what was tapped, and it opens only when asked. It closes on a tap
 * outside, on the "?" again, on Escape and on Back, and focus goes back to the
 * mark. The panel is drawn inside the nearest `.app`, so it wears the skin and
 * the day or night the screen wears.
 */
export interface HelpProps {
  /** the entry under `help.` in the locale files */
  id: string
  /** 'popover' sits under the mark (the default); 'sheet' along the bottom of the screen */
  mode?: 'popover' | 'sheet'
  className?: string
}

export function Help({ id, mode = 'popover', className }: HelpProps) {
  const [open, setOpen] = useState(false)
  const [at, setAt] = useState<CSSProperties>({ opacity: 0 })
  const wrap = useRef<HTMLSpanElement>(null)
  const mark = () => wrap.current?.querySelector('button') ?? null
  const pop = useRef<HTMLDivElement>(null)
  const uid = useId()
  const title = t(`help.${id}.title`)

  const close = useCallback((refocus: boolean) => {
    setOpen(false)
    if (refocus) mark()?.focus({ preventScroll: true })
  }, [])

  // where the panel sits: under the mark, or over it when there is no room
  // below; held inside the screen at both sides
  useLayoutEffect(() => {
    if (!open) return
    const place = () => {
      const b = wrap.current?.getBoundingClientRect(), p = pop.current
      if (!b || !p) return
      if (mode === 'sheet') { setAt({}); return }
      const vw = document.documentElement.clientWidth, vh = window.innerHeight
      // the page scrolled the mark away: the panel goes with it
      if (b.bottom < 0 || b.top > vh) { close(false); return }
      const w = p.offsetWidth, h = p.offsetHeight
      const left = Math.max(12, Math.min(vw - w - 12, b.left + b.width / 2 - w / 2))
      const below = b.bottom + 8
      const top = below + h <= vh - 12 ? below : Math.max(12, b.top - 8 - h)
      setAt({ left, top })
    }
    place()
    pop.current?.focus({ preventScroll: true })
    // it follows its mark while the page scrolls under it
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => { window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true) }
  }, [open, mode, close])

  useEffect(() => {
    if (!open) return
    const inside = (n: EventTarget | null) => n instanceof Node && (!!pop.current?.contains(n) || !!wrap.current?.contains(n))
    // a tap outside closes it and still does what it was going to do
    const onDown = (e: PointerEvent) => { if (!inside(e.target)) close(false) }
    // Escape closes this and nothing under it (a11y.ts listens on the document)
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopPropagation(); e.preventDefault()
      close(true)
    }
    // Back closes this and goes nowhere. The app keeps one spare history
    // entry for Back (App.tsx useHardwareBack); this press spent it, so it is
    // laid again here and the app's own listener never hears the press.
    const onPop = (e: PopStateEvent) => {
      e.stopImmediatePropagation()
      try { window.history.pushState({ phase: 'phase-back' }, '') } catch { /* no history */ }
      close(true)
    }
    window.addEventListener('pointerdown', onDown, true)
    window.addEventListener('keydown', onKey, true)
    window.addEventListener('popstate', onPop, true)
    return () => {
      window.removeEventListener('pointerdown', onDown, true)
      window.removeEventListener('keydown', onKey, true)
      window.removeEventListener('popstate', onPop, true)
    }
  }, [open, close])

  const example = open ? t(`help.${id}.example`) : ''
  const host = open ? wrap.current?.closest('.app') ?? document.body : null
  return (
    <>
      <span ref={wrap} className={`k-help${className ? ' ' + className : ''}`} data-help={id} title={title}>
        <HelpButton open={open} onToggle={() => { if (open) close(true); else setOpen(true) }} />
      </span>
      {open && host && createPortal(
        // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- a tap inside the panel must not reach a tappable row the mark sits in; the panel's own controls are buttons
        <div ref={pop} id={uid} className={`k-pop${mode === 'sheet' ? ' sheet' : ''}`} role="dialog" aria-labelledby={`${uid}-t`}
          tabIndex={-1} data-help-panel={id} style={mode === 'sheet' ? undefined : at}
          onClick={e => e.stopPropagation()}
          onBlur={e => { if (e.relatedTarget instanceof Node && !e.currentTarget.contains(e.relatedTarget) && !wrap.current?.contains(e.relatedTarget)) close(false) }}>
          <h4 className="k-pop-t" id={`${uid}-t`}>{title}</h4>
          <p className="k-pop-b">{t(`help.${id}.body`)}</p>
          {example && <p className="k-pop-eg">{example}</p>}
          <button type="button" className="k-pop-x" aria-label={t('kit.close')} onClick={() => close(true)}>×</button>
        </div>, host)}
    </>
  )
}
