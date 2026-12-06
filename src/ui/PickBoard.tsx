import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react'
import { createPortal } from 'react-dom'
import { XV_SLOTS, type Player, type Pos } from '../game/model'
import type { benchSeats } from '../game/bench'
import { surname } from '../game/surname'
import { t } from '../game/i18n'
import { Disc } from './Disc'
import { feel } from './audio'
import './styles/pickboard.css'

/**
 * THE TEAM SHEET AS A BOARD (2.0, stage 8: interaction and feel).
 *
 * The starting fifteen on the pitch the Tactics screen draws (the same
 * .form-pitch and the same spots, so the two boards never disagree) and the
 * eight on the bench under it, all as the shared disc. Drag a disc onto
 * another to swap the two men, or from the bench onto a position.
 *
 * NOTHING HERE DECIDES WHO MAY PLAY WHERE. A drop calls the sheet's own swap
 * (Selection.tsx swapSlots, the same move two taps make), so the board obeys
 * exactly the rules the list does, front-row cover included, and the list
 * stays the accessible path: the board's discs are buttons too, and a tap,
 * a second tap, works as it does in the list.
 *
 * Dragging is pointer events, so mouse, finger and pen are one path. A press
 * becomes a drag after it has moved a few pixels; a press that does not move
 * is a tap. The discs carry touch-action: none so a drag that starts on a
 * disc is not taken for a scroll; the grass between them still scrolls.
 */

/** the Tactics board's spots (Tactics.tsx SPOTS): x across, y up the field.
 *  One change: the 8 and the 9 sit a point further apart, because here the
 *  8's position tag touched the 9's disc, and a disc you are about to drag
 *  must be clear of its neighbour. */
const SPOTS: [number, number][] = [
  [22, 9], [50, 9], [78, 9],
  [36, 20], [64, 20],
  [14, 32], [86, 32], [50, 32],
  [50, 47], [30, 58],
  [12, 78], [46, 64], [66, 72], [88, 80], [50, 90],
]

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

interface BoardProps {
  club: { colors: [string, string] }
  lineup: (number | null)[]
  players: Record<number, Player>
  slotPos: (slot: number) => Pos
  /** the slot held by a first tap, as the list holds it */
  held: number | null
  onTap: (slot: number) => void
  drag: DiscDrag
}

/** one man on the board: his disc, his surname, his position */
function Man({ slot, shirt, p, pos, club, held, drag, onTap, style, className }: {
  slot: number; shirt: number; p: Player | null; pos: Pos; club: { colors: [string, string] }
  held: boolean; drag: DiscDrag; onTap: (slot: number) => void; style?: CSSProperties; className: string
}) {
  // a man who has just arrived in this shirt (a swap, a drop) fades in; the
  // board opening is not an arrival, so nothing moves then
  const first = useRef(p?.id)
  const arrived = p?.id !== first.current
  const lifted = drag.from === slot
  const target = drag.over === slot
  const name = p ? surname(p.name) : t('selection.emptySlot')
  return (
    <button type="button" className={`${className} pb-man${held ? ' held' : ''}${lifted ? ' lifted' : ''}${target ? ' target' : ''}${p ? '' : ' empty'}`}
      style={style} {...drag.bind(slot)} onClick={() => onTap(slot)}
      aria-pressed={held}
      aria-label={t('selection.boardMan', { shirt, pos, name })}>
      <Disc club={club} num={shirt} size={30} label="" />
      <span key={p?.id ?? 'none'} className={`fc-name${arrived ? ' pb-new' : ''}`}>{name}</span>
      <span className="fc-role">{pos}</span>
    </button>
  )
}

/** The starting fifteen on the pitch. */
export function PitchBoard({ club, lineup, players, slotPos, held, onTap, drag }: BoardProps) {
  return (
    <div className="form-pitch pick-board" data-pick-board role="group" aria-label={t('selection.startingXV')}>
      {SPOTS.map(([x, y], i) => {
        const id = lineup[i]
        return (
          <Man key={i} slot={i} shirt={XV_SLOTS[i].shirt} p={id != null ? players[id] ?? null : null}
            pos={slotPos(i)} club={club} held={held === i} drag={drag} onTap={onTap} className="form-chip"
            style={{ '--fx': `${x}%`, '--fy': `${y}%` } as CSSProperties} />
        )
      })}
    </div>
  )
}

/** The eight on the bench, four and four as the list has them. */
export function BenchBoard({ club, lineup, players, slotPos, held, onTap, drag, seats }: BoardProps & { seats: ReturnType<typeof benchSeats> }) {
  return (
    <div className="pb-bench" data-pick-bench role="group" aria-label={t('selection.replacements')}>
      {seats.map((s, k) => {
        const slot = 15 + k
        const id = lineup[slot]
        return (
          <Man key={slot} slot={slot} shirt={s.shirt} p={id != null ? players[id] ?? null : null}
            pos={slotPos(slot)} club={club} held={held === slot} drag={drag} onTap={onTap} className="form-chip pb-seat" />
        )
      })}
    </div>
  )
}

/** what the finger carries: the disc, a touch larger */
export function GhostDisc({ club, shirt }: { club: { colors: [string, string] }; shirt: number }) {
  return <Disc club={club} num={shirt} size={38} label="" />
}
