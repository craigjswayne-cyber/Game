// Probe: the menu kit (src/ui/kit) holds its own rules.
//
// Every menu screen of 2.0 is built from the kit, so what is wrong here is
// wrong everywhere. This opens the kit's gallery (kit-gallery.html, a dev
// page that no build ships) and checks:
//
//   1. every control in the kit can be hit in a 44px square, measured as the
//      browser would hit it (elementFromPoint), not as the box is drawn
//   2. the "?" opens a panel inside the screen, and closes on Escape, on a tap
//      outside, on the "?" again and on Back, with focus back on the mark
//   3. nothing runs off the side at 360 wide, in English, French and Japanese,
//      in either tab, with a help panel open
//   4. every help text in all six languages keeps to its length: 40 words
//      (Japanese: 85 characters), and has a title
//   5. no console errors
//
// It also photographs the gallery at 384x832 (default skin at night and by
// day, and Heritage Gold) to /tmp/kit-gallery-*.png for a person to look at.
//
// The gallery is not in dist, so unlike the other browser probes this one
// starts its own dev server. KIT_URL points it at one already running;
// KIT_PORT and KIT_VITE_CACHE move the server and its cache (never
// node_modules/.vite, which other checkouts share).
//
// Run: node scripts/kitprobe.mjs
import { chromium } from 'playwright-core'
import { readFileSync } from 'node:fs'
import { ok, check, done } from './lib/probe.mjs'

const SHOTS = process.env.KIT_SHOTS ?? '/tmp/kit-gallery'
let server = null
let base = process.env.KIT_URL
if (!base) {
  const { createServer } = await import('vite')
  server = await createServer({
    configFile: 'vite.config.ts', logLevel: 'error',
    cacheDir: process.env.KIT_VITE_CACHE ?? '/tmp/kit-vite-cache',
    server: { port: Number(process.env.KIT_PORT ?? 5196), host: '127.0.0.1' },
  })
  await server.listen()
  base = server.resolvedUrls.local[0].replace(/\/$/, '')
}
const page_ = (qs = '') => `${base}/kit-gallery.html${qs}`

// ---- 4. the words, straight from the files ----
for (const lang of ['en', 'fr', 'es', 'it', 'ja', 'af']) {
  const help = JSON.parse(readFileSync(`src/locales/${lang}.json`, 'utf8')).help ?? {}
  const bad = []
  let n = 0
  for (const [screen, topics] of Object.entries(help)) {
    for (const [topic, e] of Object.entries(topics)) {
      n++
      const id = `${screen}.${topic}`
      if (typeof e.title !== 'string' || !e.title || typeof e.body !== 'string' || typeof e.example !== 'string') { bad.push(`${id}: needs title, body and example`); continue }
      const len = lang === 'ja' ? e.body.length : e.body.trim().split(/\s+/).length
      if (len > (lang === 'ja' ? 85 : 40)) bad.push(`${id}: body is ${len} ${lang === 'ja' ? 'characters' : 'words'}`)
      if (/[!—]/.test(e.title + e.body + e.example)) bad.push(`${id}: an exclamation mark or an em dash`)
    }
  }
  check(n >= 12 && bad.length === 0, `${lang}: ${n} help entries, each with a title, a short body and an example`, () => bad.join('; '))
}

const browser = await chromium.launch({
  executablePath: process.env.CHROME ?? '/usr/bin/google-chrome',
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
const errors = []
async function open(qs, width, height = 832) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })
  const page = await ctx.newPage()
  page.on('console', m => { if (m.type() === 'error') errors.push(`${qs}: ${m.text()}`) })
  page.on('pageerror', e => errors.push(`${qs}: ${e.message}`))
  await page.goto(page_(qs))
  await page.waitForSelector('[data-kit-gallery]')
  await page.evaluate(() => document.fonts.ready)
  return { ctx, page }
}

/** what runs off the side: elements of the gallery wider than the screen */
const spill = page => page.evaluate(() => {
  const w = document.documentElement.clientWidth
  const out = []
  if (document.documentElement.scrollWidth > w) out.push(`page scrolls sideways (${document.documentElement.scrollWidth} > ${w})`)
  for (const el of document.querySelectorAll('[data-kit-gallery] *')) {
    const r = el.getBoundingClientRect()
    if (!r.width || !r.height) continue
    if (r.right > w + 0.5 || r.left < -0.5) out.push(`${el.tagName.toLowerCase()}.${String(el.className.baseVal ?? el.className).split(' ')[0]} ${Math.round(r.left)}..${Math.round(r.right)}`)
  }
  return out.slice(0, 8)
})

/** controls the browser would miss inside a 44px square round their centre */
const small = page => page.evaluate(() => {
  const out = []
  const main = document.querySelector('.content')
  for (const el of document.querySelectorAll('[data-kit-gallery] button, [data-kit-gallery] summary')) {
    el.scrollIntoView({ block: 'center' })
    const r = el.getBoundingClientRect()
    if (!r.width) continue
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2
    const hit = (x, y) => {
      if (x < 0 || x >= innerWidth) return true // off the screen's edge is nobody's
      const h = document.elementFromPoint(x, y)
      return !!h && (h === el || el.contains(h))
    }
    const miss = [[-21, 0], [21, 0], [0, -21], [0, 21]].filter(([dx, dy]) => !hit(cx + dx, cy + dy))
    if (miss.length) out.push(`${el.className || el.tagName} "${(el.getAttribute('aria-label') ?? el.textContent ?? '').slice(0, 24)}" ${Math.round(r.width)}x${Math.round(r.height)} misses ${miss.length} of 4`)
  }
  main?.scrollTo(0, 0)
  return out
})

try {
  // ---- 1 and 2, at Craig's phone ----
  {
    const { ctx, page } = await open('', 384)
    const bad = await small(page)
    check(bad.length === 0, 'every control in the kit can be hit in a 44px square', () => bad.join('; '))

    const mark = page.locator('[data-help="player.ability"] button').first()
    const state = () => page.evaluate(() => {
      const b = document.querySelector('[data-help="player.ability"] button')
      const p = document.querySelector('[data-help-panel]')
      const r = p?.getBoundingClientRect()
      return {
        expanded: b.getAttribute('aria-expanded'), open: !!p, focusOnMark: document.activeElement === b,
        focusInPanel: !!p && p.contains(document.activeElement),
        inside: !r || (r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight),
        inApp: !!p?.closest('.app'), role: p?.getAttribute('role'), named: !!p?.getAttribute('aria-labelledby'),
        words: p?.querySelector('.k-pop-b')?.textContent.trim().split(/\s+/).length ?? 0,
      }
    })
    let s = await state()
    ok(s.expanded === 'false' && !s.open, 'the "?" starts closed and says so (aria-expanded)')
    await mark.click()
    await page.waitForSelector('[data-help-panel]')
    s = await state()
    ok(s.open && s.expanded === 'true', 'a tap opens the panel and the mark says it is open')
    ok(s.inside && s.inApp, 'the panel is inside the screen and inside the app (so it wears the skin)')
    ok(s.role === 'dialog' && s.named && s.focusInPanel, 'the panel is a named dialog and takes focus')
    ok(s.words > 0 && s.words <= 40, `the explanation is short (${s.words} words)`)
    await page.waitForTimeout(350) // the panel has arrived
    await page.screenshot({ path: `${SHOTS}-help.png` })
    await page.keyboard.press('Escape')
    s = await state()
    ok(!s.open && s.expanded === 'false' && s.focusOnMark, 'Escape closes it and focus returns to the mark')

    await mark.click(); await page.waitForSelector('[data-help-panel]')
    await mark.click()
    s = await state()
    ok(!s.open && s.focusOnMark, 'the "?" again closes it')

    await mark.click(); await page.waitForSelector('[data-help-panel]')
    await page.locator('.k-pop-x').click()
    s = await state()
    ok(!s.open && s.focusOnMark, 'its own close button closes it and focus returns')

    await mark.click(); await page.waitForSelector('[data-help-panel]')
    await page.locator('.k-scene-names').first().click()
    s = await state()
    ok(!s.open && s.expanded === 'false', 'a tap outside closes it')

    await mark.click(); await page.waitForSelector('[data-help-panel]')
    const before = await page.evaluate(() => { history.pushState({ phase: 'phase-back' }, ''); return location.href })
    await page.evaluate(() => history.back())
    await page.waitForFunction(() => !document.querySelector('[data-help-panel]'), null, { timeout: 3000 }).catch(() => {})
    s = await state()
    ok(!s.open && (await page.evaluate(() => location.href)) === before && !!(await page.$('[data-kit-gallery]')), 'Back closes it and the page stays where it was')

    // the sheet form, along the bottom
    await page.locator('[data-help="finances.wageCap"] button').first().click()
    await page.waitForSelector('[data-help-panel].sheet')
    const sheet = await page.evaluate(() => { const r = document.querySelector('[data-help-panel]').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && r.top > innerHeight / 3 })
    ok(sheet, 'the sheet form sits along the bottom of the screen')
    await page.keyboard.press('Escape')

    // the photographs
    await page.screenshot({ path: `${SHOTS}-night.png`, fullPage: false })
    await page.evaluate(() => { const m = document.querySelector('.content'); m.style.overflow = 'visible'; document.querySelector('.app').style.height = 'auto'; document.documentElement.style.height = 'auto'; document.body.style.height = 'auto'; document.getElementById('root').style.height = 'auto' })
    await page.screenshot({ path: `${SHOTS}-night-full.png`, fullPage: true })
    await page.locator('.tab-bar button').nth(1).click()
    await page.screenshot({ path: `${SHOTS}-night-screen.png`, fullPage: true })
    await ctx.close()
  }
  for (const [name, qs] of [['day', '?day=1'], ['heritage', '?skin=heritage'], ['midnight-day', '?skin=midnight&day=1'], ['still', '?motion=0']]) {
    const { ctx, page } = await open(qs, 384)
    await page.evaluate(() => { const m = document.querySelector('.content'); m.style.overflow = 'visible'; document.querySelector('.app').style.height = 'auto'; document.documentElement.style.height = 'auto'; document.body.style.height = 'auto'; document.getElementById('root').style.height = 'auto' })
    if (name === 'still') {
      const still = await page.evaluate(() => !document.querySelector('.cu-run') && getComputedStyle(document.querySelector('.k-band')).animationName === 'none')
      ok(still, 'with motion off no figure counts and nothing arrives')
    }
    await page.screenshot({ path: `${SHOTS}-${name}-full.png`, fullPage: true })
    await ctx.close()
  }

  // ---- 3. nothing off the side at 360 ----
  for (const lang of ['en', 'fr', 'ja']) {
    const { ctx, page } = await open(`?lang=${lang}`, 360, 780)
    let out = await spill(page)
    await page.locator('[data-help="player.ability"] button').first().click()
    await page.waitForSelector('[data-help-panel]')
    out = out.concat(await spill(page))
    if (lang !== 'en') { await page.waitForTimeout(350); await page.screenshot({ path: `${SHOTS}-360-${lang}.png` }) }
    await page.keyboard.press('Escape')
    await page.locator('.tab-bar button').nth(1).click()
    await page.waitForSelector('[data-kit-screen]')
    out = out.concat(await spill(page))
    check(out.length === 0, `${lang}: nothing runs off the side at 360 wide`, () => out.join('; '))
    await ctx.close()
  }
  check(errors.length === 0, 'no console errors', () => errors.slice(0, 5).join(' | '))
} catch (e) {
  ok(false, `the probe threw: ${e?.message ?? e}`)
} finally {
  await browser.close()
  await server?.close()
}
done('KIT PROBE', 'the menu kit taps, explains and fits', { exit: true })
