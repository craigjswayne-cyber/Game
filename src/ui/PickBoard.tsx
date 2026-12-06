import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { createPortal } from 'react-dom'
import { Disc } from './Disc'
import { feel } from './audio'
import './styles/pickboard.css'

/**
 * DRAG A DISC ON THE TEAM SHEET (2.0, stage 8: interaction and feel; since
 * the stage 9 merge, the drag for Selection's one pitch).
 *
 * The pitch and the bench themselves are drawn by Selection.tsx (the stage 9
 * pitch of discs). This file is the drag: a disc carried onto another swaps
 * the two men, bench onto a position included.
 *
 * NOTHING HERE DECIDES WHO MAY PLAY WHERE. A drop calls the sheet's own swap
 * (Selection.tsx swapSlots, the same move two taps make), so a drag obeys
 * exactly the rules the list does, front-row cover included, and the list
 * stays the accessible path.
 *
 * Dragging is pointer events, so mouse, finger and pen are one path. A press
 * becomes a drag after it has moved a few pixels; a press that does not move
 * is a tap. The discs carry touch-action: none so a drag that starts on a
 * disc is not taken for a scroll; a finger on a name or the grass between
 * them still scrolls the page.
 */

/** how far a press travels before it is a drag, in CSS pixels */
const DRAG_FROM = 8
/** THE PAGE SCROLLS UNDER A CARRIED DISC near the top or the foot of the
 *  screen: on a phone the bench and the front row are a screen apart, and
 *  the top of the page sits under the sticky header. The zones are a share
 *  of the screen, the top one deep enough to clear the header and tabs. */
const EDGE_TOP = 0.28, EDGE_FOOT = 110, EDGE_SPEED = 14

/** the element that scrolls the page the board is on */
function scrollerOf(el: Element | null): Element {
  for (let n = el?.parentElement; n; n = n.parentElement) {
    const oy = getComputedStyle(n).overflowY
    if ((oy === 'auto' || oy === 'scroll') && n.scrollHeight > n.clientHeight) return n
  }
  return document.scrollingElement ?? document.documentElement
}

export interface DiscDrag {
  /** what a disc needs to be picked up and dropped on */
  bind: (slot: number) => {
    onPointerDown: (e: ReactPointerEvent) => void
    onClickCapture: (e: React.MouseEvent) => void
    'data-board-slot': number
  }
  /** the slot being carried, and the slot under the finger */
  from: number | null
  over: number | null
  /** the carried disc, drawn at the finger (render it once) */
  ghost: React.ReactNode
}

/**
 * One drag for the pitch and the bench together, so a man can be carried
 * from one to the other. `onSwap` is the sheet's own swap.
 */
export function useDiscDrag(onSwap: (a: number, b: number) => void, ghostOf: (slot: number) => React.ReactNode): DiscDrag {
  const [from, setFrom] = useState<number | null>(null)
  const [over, setOver] = useState<number | null>(null)
  const [at, setAt] = useState<{ x: number; y: number } | null>(null)
  const press = useRef<{ slot: number; x: number; y: number; id: number; moved: boolean; el: Element; lx: number; ly: number } | null>(null)
  /** a drag just ended on this disc: swallow the click that follows it */
  const swallow = useRef(false)
  const swap = useRef(onSwap)
  swap.current = onSwap

  useEffect(() => {
    const slotAt = (x: number, y: number): number | null => {
      const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-board-slot]')
      return el ? Number(el.dataset.boardSlot) : null
    }
    const aim = (p: NonNullable<typeof press.current>) => {
      const s = slotAt(p.lx, p.ly)
      setOver(s != null && s !== p.slot ? s : null)
    }
    // the edge scroll runs while a disc is carried, a frame at a time
    let raf = 0
    const edge = () => {
      raf = 0
      const p = press.current
      if (!p?.moved) return
      const h = window.innerHeight
      const top = h * EDGE_TOP
      const dy = p.ly < top ? -EDGE_SPEED * (1 - p.ly / top)
        : p.ly > h - EDGE_FOOT ? EDGE_SPEED * (1 - (h - p.ly) / EDGE_FOOT) : 0
      if (dy !== 0) {
        const sc = scrollerOf(p.el)
        const was = sc.scrollTop
        sc.scrollTop = was + dy
        if (sc.scrollTop !== was) aim(p)
      }
      raf = requestAnimationFrame(edge)
    }
    const move = (e: PointerEvent) => {
      const p = press.current
      if (!p || e.pointerId !== p.id) return
      if (!p.moved) {
        if (Math.hypot(e.clientX - p.x, e.clientY - p.y) < DRAG_FROM) return
        p.moved = true
        setFrom(p.slot)
        feel('tick')
        if (!raf) raf = requestAnimationFrame(edge)
      }
      e.preventDefault()
      p.lx = e.clientX; p.ly = e.clientY
      setAt({ x: e.clientX, y: e.clientY })
      aim(p)
    }
    const end = (e: PointerEvent, drop: boolean) => {
      const p = press.current
      if (!p || e.pointerId !== p.id) return
      press.current = null
      if (p.moved) {
        swallow.current = true
        // the click that follows a drag lands on whatever is under the finger;
        // if none comes, the next press clears the flag
        setTimeout(() => { swallow.current = false }, 0)
        const s = drop ? slotAt(e.clientX, e.clientY) : null
        if (s != null && s !== p.slot) { swap.current(p.slot, s); feel('decision') }
      }
      setFrom(null); setOver(null); setAt(null)
    }
    const up = (e: PointerEvent) => end(e, true)
    const cancel = (e: PointerEvent) => end(e, false)
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && press.current) { press.current = null; setFrom(null); setOver(null); setAt(null) }
    }
    window.addEventListener('pointermove', move, { passive: false })
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
      window.removeEventListener('keydown', key)
      cancelAnimationFrame(raf)
    }
  }, [])

  const bind = (slot: number) => ({
    'data-board-slot': slot,
    onPointerDown: (e: ReactPointerEvent) => {
      if (e.button !== 0) return
      swallow.current = false
      press.current = { slot, x: e.clientX, y: e.clientY, id: e.pointerId, moved: false, el: e.currentTarget, lx: e.clientX, ly: e.clientY }
      // a finger keeps sending moves to the page, not to the disc it left
      try { (e.currentTarget as Element).releasePointerCapture?.(e.pointerId) } catch { /* not captured */ }
    },
    onClickCapture: (e: React.MouseEvent) => {
      if (swallow.current) { swallow.current = false; e.stopPropagation(); e.preventDefault() }
    },
  })

  const ghost = from != null && at
    ? createPortal(
      <div className="pb-ghost" aria-hidden="true" style={{ left: at.x, top: at.y }}>{ghostOf(from)}</div>,
      document.body)
    : null

  return { bind, from, over, ghost }
}

/** what the finger carries: the disc, a touch larger */
export function GhostDisc({ club, shirt }: { club: { colors: [string, string] }; shirt: number }) {
  return <Disc club={club} num={shirt} size={38} label="" />
}
