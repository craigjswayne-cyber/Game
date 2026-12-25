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
