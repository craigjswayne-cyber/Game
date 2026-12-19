// ---- THE SAVE-OVER WARNING FITS ON A PHONE (2.0.0, Craig 15 Dec) ----
//
// "Override save doesn't fit on the screen." Walks both places the M3 warning
// appears (New career taking a used slot, Save slots saving over a career) at
// 360x640, 390x844, 412x915 and with big type (the game's own 1.3 text size
// and, on top, Android's largest font scale emulated as a 2x root font), and
// holds: the sheet is inside the screen, both buttons are wholly on screen and
// tappable, no text runs past the sheet's edge, and nothing scrolls sideways.
//
// Run: npx vite build && node scripts/slotwarnfit.mjs [shotsDir]
import { chromium } from 'playwright-core'
import { done, startPreview } from './lib/preview.mjs'

let fails = 0
const ok = (c, m) => { console.log(`${c ? '  ok  ' : 'FAIL  '}${m}`); if (!c) fails++ }
const shots = process.argv[2]
const preview = await startPreview(0)
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM ?? '/opt/pw-browsers/chromium' })

const seed = (page, slots) => page.evaluate(slots => new Promise((resolve, reject) => {
  const req = indexedDB.open('rugby-manager', 1)
  req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains('saves')) req.result.createObjectStore('saves') }
  req.onsuccess = () => {
    const tx = req.result.transaction('saves', 'readwrite')
    for (const s of slots) tx.objectStore('saves').put({
      meta: { slot: s, club: 'Northampton Saints Rugby Football Club', season: 1, week: 10, savedAt: Date.now(), managerName: 'Bartholomew Featherstonehaugh-Wainwright' },
      state: { placeholder: true },
    }, s)
    tx.oncomplete = () => { req.result.close(); resolve() }
    tx.onerror = () => reject(tx.error)
  }
  req.onerror = () => reject(req.error)
}), slots)

/** everything the warning draws, measured against the screen */
const measure = page => page.evaluate(() => {
  const vw = window.visualViewport?.width ?? innerWidth, vh = window.visualViewport?.height ?? innerHeight
  // Chromium's standard zoom: client rects are already in screen pixels
  const r = el => { const b = el.getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom } }
  const box = document.querySelector('[data-sv-warn]')?.closest('.modal')
  if (!box) return null
  const sheet = r(box)
  const btns = [...box.querySelectorAll('[data-sv-yes],[data-sv-no]')].map(b => {
    const q = r(b); const hit = document.elementFromPoint((q.l + q.r) / 2, (q.t + q.b) / 2)
    return { ...q, hit: !!hit && (hit === b || b.contains(hit)), fits: b.scrollWidth <= b.clientWidth + 1 }
  })
  const texts = [...box.querySelectorAll('h3,.meta,button')].map(r)
  return {
    vw, vh, sheet, btns,
    textIn: texts.every(q => q.l >= sheet.l - 0.5 && q.r <= sheet.r + 0.5),
    gutter: Math.min(...texts.map(q => q.l - sheet.l)),
    sideways: document.scrollingElement.scrollWidth - document.scrollingElement.clientWidth,
  }
})

const check = async (page, tag, where) => {
  // a sheet taller than the screen scrolls inside itself: bring the buttons in
  await page.locator('[data-sv-no]').scrollIntoViewIfNeeded().catch(() => {})
  await page.waitForTimeout(350)
  const m = await measure(page)
  if (!m) { ok(false, `${tag} ${where}: the warning is shown`); return }
  ok(m.sheet.l >= -0.5 && m.sheet.r <= m.vw + 0.5, `${tag} ${where}: the sheet is inside the screen (${m.sheet.l.toFixed(0)}..${m.sheet.r.toFixed(0)} of ${m.vw})`)
  ok(m.btns.length === 2 && m.btns.every(b => b.l >= 0 && b.r <= m.vw + 0.5 && b.t >= 0 && b.b <= m.vh + 0.5), `${tag} ${where}: both buttons wholly on screen`)
  ok(m.btns.every(b => b.hit), `${tag} ${where}: both buttons tappable`)
  ok(m.btns.every(b => b.fits) && m.textIn, `${tag} ${where}: no words run past their box`)
  ok(m.gutter >= 12, `${tag} ${where}: a side gutter (${m.gutter.toFixed(0)}px)`)
  ok(m.sideways <= 0, `${tag} ${where}: nothing scrolls sideways (${m.sideways})`)
  if (shots) await page.screenshot({ path: `${shots}/slotwarn-${where}-${tag}.png` })
}

const sizes = [
  { tag: '360x640', w: 360, h: 640 }, { tag: '390x844', w: 390, h: 844 }, { tag: '412x915', w: 412, h: 915 },
  { tag: '360x640-bigtype', w: 360, h: 640, zoom: 1.3, font: 2 }, { tag: '412x915-bigtype', w: 412, h: 915, zoom: 1.3, font: 2 },
]
try {
  for (const s of sizes) {
    const ctx = await browser.newContext({ viewport: { width: s.w, height: s.h }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
    await ctx.addInitScript(s => {
      localStorage.setItem('rm-night', '1')
      if (s.zoom) localStorage.setItem('rm-zoom', String(s.zoom))
      // Android's largest font scale, as a WebView applies it: every font larger
      if (s.font) document.addEventListener('DOMContentLoaded', () => {
        const st = document.createElement('style'); st.textContent = `html { font-size: ${s.font * 100}% !important }`
        document.head.appendChild(st)
      })
    }, s)
    const page = await ctx.newPage()
    const errs = []; page.on('pageerror', e => errs.push(String(e)))
    await page.goto(`${preview.origin}/`)
    await page.waitForSelector('text=New Career', { timeout: 20000 })
    await seed(page, ['slot1', 'slot2', 'slot3', 'slot4'])
    await page.reload()
    await page.waitForSelector('text=New Career', { timeout: 20000 })
    // 1. New career, last step, taking a used slot
    await page.click('text=New Career')
    await page.click('text=English Premier Division')
    await page.waitForSelector('.club-tile')
    await page.click('.tile >> text=Leicester')
    await page.click('.action-bar >> text=Confirm')
    await page.fill('input[placeholder="e.g. A. Gaffer"]', 'Warn Fit')
    await page.click('.action-bar >> text=Confirm')
    await page.waitForSelector('text=Start Career')
    await page.click('.speech-tile >> text=Slot A')
    await page.locator('.action-bar button.gold').click()
    await page.waitForSelector('[data-sv-warn]', { timeout: 5000 })
    await check(page, s.tag, 'newcareer')
    // 2. Save slots, saving over another career: start the career in Slot A first
    await page.click('[data-sv-yes]')
    await page.waitForFunction(() => !!window.rugbyStore?.getState().game, null, { timeout: 30000 })
    // the first-run welcome over Home: answered the way a thumb answers it
    for (let i = 0; i < 12 && await page.locator('.tut-veil').count(); i++) {
      await page.locator('.tut-veil .btn').last().click().catch(() => {}); await page.waitForTimeout(250)
    }
    await page.evaluate(() => window.rugbyStore.getState().go('saves'))
    await page.waitForSelector('text=Slot B', { timeout: 10000 })
    await page.waitForTimeout(500)
    const saveB = page.locator('.card, .row, div').filter({ hasText: /^Slot B/ }).locator('button', { hasText: /^Save$/ }).first()
    await (await saveB.count() ? saveB : page.locator('button', { hasText: /^Save$/ }).nth(1)).click()
    await page.waitForSelector('[data-sv-warn]', { timeout: 5000 })
    await check(page, s.tag, 'saves')
    ok(errs.length === 0, `${s.tag}: no page errors ${errs.slice(0, 2).join(' | ')}`)
    await ctx.close()
  }
} catch (e) {
  fails++; console.log(`FAIL  PROBE THREW: ${e?.message ?? e}`)
} finally {
  await browser.close(); preview.stop()
  console.log(fails === 0 ? '\nSLOT WARNING FITS' : `\nSLOT WARNING DOES NOT FIT (${fails})`)
  done(fails)
}
