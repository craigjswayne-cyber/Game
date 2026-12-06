// QA 2.0: every skin, night and day, read for text contrast (WCAG AA: 4.5 to
// 1 for body text, 3 to 1 for large or bold-large text) on the screens a
// player sees most, at 384 by 832. The background behind each piece of text
// is taken from the nearest ancestor that paints a solid colour, blended down
// through any translucent layers; text over an image or a gradient is
// skipped (counted as "unreadable by this check", not passed or failed).
//
// Run (QA browser up, a career open):  node scripts/qa-skins.mjs
import { open, done, say, pause } from './qa-lib.mjs'
import { writeFileSync } from 'node:fs'

const o = await open()
const { browser, page, errors, store, go, home, shot } = o
const SKINS = ['default', 'midnight', 'heritage', 'stealth']
const SCREENS = ['home', 'squad', 'tactics', 'finances', 'transfers', 'club', 'settings', 'fixtures']

const MEASURE = () => {
  const parse = s => { const m = /rgba?\(([^)]+)\)/.exec(s); if (!m) return null; const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return [p[0], p[1], p[2], p[3] ?? 1] }
  const lum = ([r, g, b]) => { const f = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b) }
  const over = (top, bot) => { const a = top[3]; return [top[0] * a + bot[0] * (1 - a), top[1] * a + bot[1] * (1 - a), top[2] * a + bot[2] * (1 - a), 1] }
  const bgOf = (el) => {
    const layers = []
    for (let x = el; x; x = x.parentElement) {
      const cs = getComputedStyle(x)
      if (cs.backgroundImage && cs.backgroundImage !== 'none') return null
      const c = parse(cs.backgroundColor)
      if (c && c[3] > 0) { layers.push(c); if (c[3] >= 0.99) break }
    }
    let base = [0, 0, 0, 1]
    if (!layers.length || layers[layers.length - 1][3] < 0.99) base = parse(getComputedStyle(document.body).backgroundColor) ?? [0, 0, 0, 1]
    if (base[3] < 0.99) base = [0, 0, 0, 1]
    for (let i = layers.length - 1; i >= 0; i--) base = over(layers[i], base)
    return base
  }
  const out = []
  let read = 0, skipped = 0
  const w = document.createTreeWalker(document.querySelector('.app') ?? document.body, NodeFilter.SHOW_TEXT)
  const seen = new Set()
  let n
  while ((n = w.nextNode())) {
    const el = n.parentElement
    if (!el || seen.has(el) || !n.textContent.trim()) continue
    seen.add(el)
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el)
    if (r.width < 1 || r.height < 1 || r.bottom < 0 || r.top > innerHeight || cs.visibility === 'hidden' || +cs.opacity < 0.2) continue
    if (el.closest('button[disabled], [aria-disabled="true"]')) continue
    let op = 1; for (let x = el; x; x = x.parentElement) op *= +getComputedStyle(x).opacity
    const fg = parse(cs.color); const bg = bgOf(el)
    if (!fg || !bg) { skipped++; continue }
    read++
    const f = over([fg[0], fg[1], fg[2], fg[3] * op], bg)
    const L1 = lum(f), L2 = lum(bg)
    const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05)
    const px = parseFloat(cs.fontSize), bold = +cs.fontWeight >= 700
    const need = px >= 24 || (bold && px >= 18.66) ? 3 : 4.5
    if (ratio < need) out.push(`${ratio.toFixed(2)} "${n.textContent.trim().slice(0, 30)}" ${px}px`)
  }
  return { read, skipped, low: out }
}

const rows = []
for (const night of [true, false]) {
  for (const skin of SKINS) {
    await store(([sk, nt]) => { const s = window.rugbyStore.getState(); s.setSkin(sk); if (s.night !== nt) s.toggleNight() }, [skin, night])
    await pause(400)
    for (const sc of SCREENS) {
      await home(); await pause(100); await go(sc); await pause(600)
      const r = await page.evaluate(MEASURE)
      rows.push({ skin, night, screen: sc, ...r })
      if (sc === 'home' || sc === 'squad') await shot(`skin-${skin}-${night ? 'night' : 'day'}-${sc}`)
    }
    const mine = rows.filter(r => r.skin === skin && r.night === night)
    const low = mine.reduce((a, r) => a + r.low.length, 0), read = mine.reduce((a, r) => a + r.read, 0)
    say(`${skin.padEnd(9)} ${night ? 'night' : 'day  '}: ${low} low-contrast texts of ${read} read`)
    for (const r of mine) for (const l of r.low.slice(0, 3)) say(`    ${r.screen.padEnd(10)} ${l}`)
  }
}
// back to how it was
await store(() => { const s = window.rugbyStore.getState(); s.setSkin('default'); if (!s.night) s.toggleNight() })
writeFileSync('/tmp/qa-work/skins.json', JSON.stringify(rows, null, 1))
await done(browser, errors)
