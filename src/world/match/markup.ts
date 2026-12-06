/**
 * A REACT ICON AS MARKUP, FOR THE MATCH SCREEN'S OWN DOM. The screen is built
 * as plain elements (screen.ts, touchline.ts) but draws the game's own icons,
 * glyphs and crests, which are React components. They were drawn with the
 * server renderer, which the game itself never needed: in the game's build it
 * took 76 KB with it and pulled React into its chunk. The client renderer is
 * in the first download already, so each is rendered once into a detached
 * element, read back, and remembered by its key.
 */
import { createElement, type ComponentType } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'

const seen = new Map<string, string>()

/** `key` remembers the markup (a glyph by its name); without one it is drawn every time */
export function markup(c: ComponentType<never> | (() => unknown), props?: object, key?: string): string {
  const k = key ?? null
  if (k != null && seen.has(k)) return seen.get(k)!
  const box = document.createElement('div')
  const root = createRoot(box)
  flushSync(() => root.render(createElement(c as ComponentType<object>, props ?? {})))
  const html = box.innerHTML
  root.unmount()
  if (k != null) seen.set(k, html)
  return html
}
