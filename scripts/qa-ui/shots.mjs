// Before-and-after phone shots for the UI audit fixes (MIN-2, 5, 6, 11, 14, 15, EDGE P3).
// node scripts/qa-ui/shots.mjs <origin> <tag> [w h big]
// Imports a 1.9.21 career (Leicester) through Saves, then shoots each screen.
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
const [origin, tag, W = '412', H = '915', BIG = ''] = process.argv.slice(2)
const OUT = `/home/claude/shared/audit-ui-shots/${tag}`
mkdirSync(OUT, { recursive: true })
const size = `${W}x${H}${BIG ? '-big' : ''}`
const SAVE = process.env.SAVE ?? '/tmp/qa-ux/s121-leicester.json'
const GL = ['--renderer-process-limit=1', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: GL })
const ctx = await browser.newContext({ viewport: { width: +W, height: +H }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: 'en-GB' })
const page = await ctx.newPage()
const errors = []
page.on('pageerror', e => errors.push(String(e).slice(0, 300)))
if (BIG) await page.addInitScript(() => localStorage.setItem('rm-zoom', '1.3'))
const shot = async name => { await page.waitForTimeout(500); await page.screenshot({ path: `${OUT}/${name}-${size}.png` }); console.log('shot', name) }
const go = (s, p) => page.evaluate(([x, y]) => window.rugbyStore.getState().go(x, y), [s, p])
const tut = async () => { for (let i = 0; i < 4; i++) { if (await page.locator('.tut-close .btn').count()) await page.click('.tut-close .btn').catch(() => {}); else break } }
await page.goto(origin + '/', { waitUntil: 'load' })
await page.waitForFunction(() => !!window.rugbyStore, null, { timeout: 90000 })
await page.waitForTimeout(1500)
// a career to stand in, then the 1.9.21 career imported over it
await page.evaluate(() => window.rugbyStore.getState().start('northampton', 'Q. Tester'))
await page.waitForTimeout(1200); await tut()
await go('saves'); await page.waitForTimeout(800)
await page.locator('input[type=file]').setInputFiles(SAVE)
await page.waitForFunction(() => window.rugbyStore.getState().saveSlot === 'imported', null, { timeout: 30000 })
await page.waitForTimeout(1500); await tut()
await go('saves'); await page.waitForTimeout(900)
await page.evaluate(() => window.scrollTo(0, 0)); await shot('saves-top')
await page.locator('text=Other Saves').scrollIntoViewIfNeeded().catch(() => {}); await shot('saves-other')
// the overwrite warning: Save on the slot holding the other career (double tap: EDGE P3)
const save1 = page.locator('.slot-act', { hasText: 'Save' }).first()
await save1.scrollIntoViewIfNeeded()
const box = await save1.boundingBox()
await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
await page.waitForTimeout(90)
await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
await page.waitForTimeout(600)
const open = await page.locator('[data-sv-warn]').count()
console.log(`P3 double tap: warning open after a double tap = ${open > 0}`)
if (!open) { await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2); await page.waitForTimeout(600) }
await shot('saves-overwrite')
if (await page.locator('[data-sv-no]').count()) await page.click('[data-sv-no]')
await page.waitForTimeout(400)
// fixtures: the weekend header and the list
await go('fixtures'); await page.waitForTimeout(900); await shot('fixtures')
// tables (2.0 page)
await go('tables'); await page.waitForTimeout(1200); await shot('tables')
// infrastructure: the estate, a plot picked, the style chooser, the game pitch card
await go('infra'); await page.waitForTimeout(6000); await shot('infra')
const badge = page.locator('[data-badge="academy"]')
if (await badge.count()) { await badge.click({ force: true }).catch(() => {}); await page.waitForTimeout(1500); await page.locator('.gv').first().scrollIntoViewIfNeeded().catch(() => {}); await page.evaluate(() => document.querySelector('.gv')?.scrollIntoView({ block: 'start' })); await shot('infra-picked') }
const sty = page.locator('.gv-style')
if (await sty.count()) {
  await sty.click({ force: true }); await page.waitForTimeout(800)
  const brick = page.locator('.gv-style-chips .chip').nth(1)
  await brick.click(); await page.waitForTimeout(2500)
  await page.locator('.gv-styles').scrollIntoViewIfNeeded(); await shot('infra-style')
  await page.click('.gv-styles-acts .btn.ghost').catch(() => {})
}
const card = page.locator('.card', { hasText: 'Game pitch' }).first()
if (await card.count()) { await card.scrollIntoViewIfNeeded(); await shot('infra-gamepitch') }
// tap sizes of the back chevron and the badges: what elementFromPoint reaches at +-22px
const reach = await page.evaluate(() => {
  const out = []
  for (const el of [document.querySelector('.back-btn'), ...document.querySelectorAll('.gv-badge')]) {
    if (!el) continue
    const r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2
    const hit = (x, y) => { const h = document.elementFromPoint(x, y); return !!h && (h === el || el.contains(h)) }
    let w = 0, h = 0
    for (let d = 0; d <= 30; d++) { if (hit(cx - d, cy) && hit(cx + d, cy)) w = 2 * d + 1; else break }
    for (let d = 0; d <= 30; d++) { if (hit(cx, cy - d) && hit(cx, cy + d)) h = 2 * d + 1; else break }
    out.push(`${el.className.split(' ')[0]}${el.dataset.badge ? ':' + el.dataset.badge : ''} box ${Math.round(r.width)}x${Math.round(r.height)} reach ${w}x${h}`)
  }
  return out
})
console.log('TAP REACH\n  ' + reach.join('\n  '))
// Japanese header (390 only)
if (W === '390' && !BIG) {
  await page.evaluate(() => window.rugbyStore.getState().setLang?.('ja'))
  await page.waitForTimeout(1500)
  await go('home'); await page.waitForTimeout(1200); await shot('ja-home')
  await go('fixtures'); await page.waitForTimeout(900); await shot('ja-fixtures')
}
console.log('page errors', errors.length, errors.slice(0, 3))
await browser.close()
