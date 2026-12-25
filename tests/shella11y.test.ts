import { describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { ClubStars, FormPill, Mark } from '../src/ui/components'

// C2-10: a label on a bare span is skipped by many screen readers
describe('labelled marks', () => {
  it('reads the club rating as one labelled image', () => {
    expect(renderToStaticMarkup(createElement(ClubStars, { rep: 60 }))).toMatch(/^<span role="img" aria-label="[\d.]+ \/ 5"/)
  })
  it('gives the other marks a role where they carry a label', () => {
    expect(renderToStaticMarkup(createElement(Mark, { name: 'medical', title: 'Hurt' }))).toContain('role="img"')
    expect(renderToStaticMarkup(createElement(FormPill, { v: 7, trend: 'up' }))).toContain('role="img"')
    expect(renderToStaticMarkup(createElement(FormPill, { v: 7 }))).not.toContain('role=')
  })
})

// C2-12: no card opens behind the national unveiling
describe('overlay lists', () => {
  it('all three wait for the unveiling', async () => {
    const { readFileSync } = await import('node:fs')
    for (const f of ['ProPrompt', 'FeedbackPrompt', 'ReviewAsk']) {
      expect(readFileSync(`src/ui/${f}.tsx`, 'utf8'), f).toMatch(/const OVERLAYS = '[^']*\.nat-unveil/)
    }
  })
})

// C2-09: the overlays that are not ".modal" are dialogs too and take focus
describe('installDialogA11y', () => {
  it('dresses every overlay box', async () => {
    const { installDialogA11y } = await import('../src/ui/a11y')
    let seen: (r: unknown[]) => void = () => {}
    class El {
      attrs: Record<string, string> = {}
      focused = false
      button = { focus: () => { this.focused = true } }
      constructor(public cls: string) {}
      matches(sel: string) { return sel.split(',').some(s => s.trim() === `.${this.cls}`) }
      querySelectorAll() { return [] as El[] }
      querySelector(sel: string) { return sel.startsWith('h1') ? { textContent: 'Heading' } : this.button }
      hasAttribute(k: string) { return k in this.attrs }
      getAttribute(k: string) { return this.attrs[k] ?? null }
      setAttribute(k: string, v: string) { this.attrs[k] = v }
    }
    vi.stubGlobal('Element', El)
    vi.stubGlobal('HTMLElement', El)
    vi.stubGlobal('document', { body: {}, activeElement: null, addEventListener: () => {} })
    vi.stubGlobal('MutationObserver', class { constructor(f: typeof seen) { seen = f } observe() {} })
    installDialogA11y()
    for (const cls of ['modal', 'tut-box', 'more-sheet', 'celebrate-box', 'sack-box']) {
      const el = new El(cls)
      seen([{ addedNodes: [el], removedNodes: [] }])
      expect(el.attrs.role, cls).toBe('dialog')
      expect(el.attrs['aria-label'], cls).toBe('Heading')
      expect(el.focused, cls).toBe(true)
    }
    vi.unstubAllGlobals()
  })
})
