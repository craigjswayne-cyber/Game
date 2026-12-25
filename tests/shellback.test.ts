import { describe, expect, it, vi } from 'vitest'
import { dismissTopOverlay, screenTookBack, setBackHandler } from '../src/ui/backStack'

/** a page holding these overlay classes, in document order */
function page(...classes: string[]) {
  const els = classes.map(cls => ({ cls, click: vi.fn() }))
  const all = (sel: string) => els.filter(e => sel.split(',').some(x => x.trim() === `.${e.cls}`))
  return { els, root: { querySelector: (s: string) => all(s)[0] ?? null, querySelectorAll: (s: string) => all(s) } as never }
}

// C2-02: Back closes what is open before it leaves the page
describe('dismissTopOverlay', () => {
  it('says so when nothing is open', () => expect(dismissTopOverlay(page().root)).toBe('none'))
  it('clicks the top sheet only', () => {
    const p = page('modal-veil', 'modal-veil')
    expect(dismissTopOverlay(p.root)).toBe('closed')
    expect(p.els[0].click).not.toHaveBeenCalled()
    expect(p.els[1].click).toHaveBeenCalled()
  })
  it('closes the tutorial and the celebration', () => {
    for (const c of ['tut-veil', 'celebrate-veil', 'submenu-veil']) {
      const p = page(c)
      expect(dismissTopOverlay(p.root)).toBe('closed')
      expect(p.els[0].click).toHaveBeenCalled()
    }
  })
  it('does nothing over a card that has to be answered', () => {
    for (const c of ['sack-veil', 'nat-unveil', 'career-over', 'pro-veil']) {
      const p = page('modal-veil', c)
      expect(dismissTopOverlay(p.root)).toBe('blocked')
      expect(p.els[0].click).not.toHaveBeenCalled()
    }
  })
})

// C2-03: a screen with steps of its own takes the press
describe('screen back handler', () => {
  it('is asked while registered, and not after', () => {
    const off = setBackHandler(() => true)
    expect(screenTookBack()).toBe(true)
    off()
    expect(screenTookBack()).toBe(false)
  })
})
