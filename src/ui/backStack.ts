/**
 * WHAT BACK DOES BEFORE IT LEAVES THE PAGE (App.tsx useHardwareBack).
 *
 * An open sheet is closed first, by the same click a tap outside it makes (and
 * Escape, a11y.ts). Over a card that has to be answered, Back does nothing:
 * leaving the page underneath it would leave the card standing over another
 * screen. After those, a screen with steps of its own (the new career wizard)
 * may take the press for itself.
 */

/** cards with no way past but their own buttons */
const BLOCKING = '.sack-veil, .nat-unveil, .career-over, .pro-veil, .fb-veil, .intro, .walkout, .m3d-rotate'
/** and the veils that close on a tap outside, the sheets first */
const CLOSABLE = '.submenu-veil, .tut-veil, .celebrate-veil'

type Root = Pick<Document, 'querySelector' | 'querySelectorAll'>

export function dismissTopOverlay(root: Root = document): 'closed' | 'blocked' | 'none' {
  if (root.querySelector(BLOCKING)) return 'blocked'
  const sheets = root.querySelectorAll<HTMLElement>('.modal-veil')
  const top = sheets[sheets.length - 1] ?? root.querySelector<HTMLElement>(CLOSABLE)
  if (!top) return 'none'
  top.click()
  return 'closed'
}

/** returns true when the screen dealt with the press itself */
type BackHandler = () => boolean
let handler: BackHandler | null = null
export function setBackHandler(h: BackHandler): () => void {
  handler = h
  return () => { if (handler === h) handler = null }
}
export function screenTookBack(): boolean { return handler?.() ?? false }
