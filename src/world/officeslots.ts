/**
 * WHAT FILLS EACH EMPTY PLACE, LAID OVER THE OFFICE (2.0, proposal 7).
 *
 * The room draws each empty place as a faint chalk outline with a small brass
 * plaque under it (office.ts showSlots). From the door a phone shows the wall
 * of places about a hundred and fifty pixels across, too close together for a
 * line of words beside each one, so the plaques carry a number in the glass and
 * one key, laid in the open floor below the desk, says plainly what fills each:
 * no counts, no timers, the game's own goals in the reader's language. The way
 * an exhibition captions a crowded case.
 *
 *   const labels = mountSlotLabels(layer, view)   // after view.resize, labels.update()
 *
 * The layer is an element laid exactly over the view's canvas. With key: false only the
 * numbers go on the room, for a screen that lists the lines in its own glass.
 */
import type { OfficeView } from './office'
import { t } from '../game/i18n'

const CSS = `
.office-slots { position: absolute; inset: 0; pointer-events: none; overflow: hidden; }
.office-slot-n { position: absolute; width: 17px; height: 17px; margin: -8.5px 0 0 -8.5px; border-radius: 50%;
  display: grid; place-items: center; background: rgba(26, 32, 30, 0.85); border: 1px solid rgba(233, 190, 104, 0.55);
  color: #f0f4f2; font: 700 10.5px/1 'Barlow Semi Condensed', 'Barlow', system-ui, sans-serif; font-variant-numeric: tabular-nums; }
.office-slot-key { position: absolute; left: 12px; right: 12px; max-width: 380px; margin: 0 auto; padding: 10px 14px 11px;
  border-radius: 14px; background: rgba(26, 32, 30, 0.85); border: 1px solid rgba(240, 244, 242, 0.10);
  -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px); color: #f0f4f2; }
.office-slot-key.lite { -webkit-backdrop-filter: none; backdrop-filter: none; background: rgba(26, 32, 30, 0.94); }
.office-slot-key h3 { margin: 0 0 6px; font: 700 12px/1.2 'Barlow Semi Condensed', 'Barlow', system-ui, sans-serif;
  text-transform: uppercase; letter-spacing: 0.06em; color: #b3bdb9; }
.office-slot-key ol { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; }
.office-slot-key li { display: grid; grid-template-columns: 17px 1fr; gap: 8px; align-items: start;
  font: 400 13px/1.25 'Barlow', system-ui, sans-serif; }
.office-slot-key li b { width: 17px; height: 17px; border-radius: 50%; display: grid; place-items: center; margin-top: -1px;
  border: 1px solid rgba(233, 190, 104, 0.55); font: 700 10.5px/1 'Barlow Semi Condensed', 'Barlow', system-ui, sans-serif; font-variant-numeric: tabular-nums; }
`

export function mountSlotLabels(layer: HTMLElement, view: OfficeView, opts: { lite?: boolean; bottom?: number; key?: boolean } = {}): { update: () => void; dispose: () => void } {
  if (!document.getElementById('office-slots-css')) {
    const st = document.createElement('style'); st.id = 'office-slots-css'; st.textContent = CSS; document.head.appendChild(st)
  }
  const root = document.createElement('div'); root.className = 'office-slots'
  // the numbers on the plaques
  const chips = view.slots.map((s, i) => {
    const el = document.createElement('div'); el.className = 'office-slot-n'; el.textContent = String(i + 1); el.dataset.slot = s.key
    root.appendChild(el); return el
  })
  // the key, in the open floor below the desk (the game's office screen lists the lines in its
  // own panel instead, key: false, so the room carries one piece of glass)
  if (view.slots.length && opts.key !== false) {
    const key = document.createElement('div'); key.className = `office-slot-key${opts.lite ? ' lite' : ''}`
    key.style.bottom = `${opts.bottom ?? 16}px`
    const h = document.createElement('h3'); h.textContent = t('office.slotsTitle')
    const ol = document.createElement('ol')
    view.slots.forEach((s, i) => {
      const li = document.createElement('li'), n = document.createElement('b'), tx = document.createElement('span')
      n.textContent = String(i + 1); tx.textContent = s.label; li.dataset.slot = s.key
      li.append(n, tx); ol.appendChild(li)
    })
    key.append(h, ol); root.appendChild(key)
  }
  layer.appendChild(root)

  const update = () => {
    view.slots.forEach((s, i) => {
      const p = view.pin(s.plaque)
      chips[i].style.left = `${Math.round(p.x)}px`; chips[i].style.top = `${Math.round(p.y)}px`
    })
  }
  update()
  return { update, dispose: () => root.remove() }
}
