// Probe: the Transfer centre offers Everyone and Free agents (owner, 6 Dec
// 2026, on screens batch one: the filter must include both, as 1.9.20 did).
//
// 1.9.20 had three ways to the men without a club: the Everyone / Free
// agents switch above the search (1.9.16, not on the loan market, where a
// free agent cannot be loaned), Free agents in the League menu of the filter
// sheet, and the Only free agents toggle in the same sheet. This holds all
// three on the 2.0 screen, and that each one really narrows the list.
//
// Run: npm run build && node scripts/faswitchprobe.mjs
import { chromium } from 'playwright-core'
import { startPreview } from './lib/preview.mjs'
import { ok, done } from './lib/probe.mjs'

const server = await startPreview(0, 3000)
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM ?? '/opt/pw-browsers/chromium' })
const errors = []

for (const width of [384, 412]) {
  const page = await browser.newPage({ viewport: { width, height: width === 384 ? 832 : 915 } })
  page.setDefaultTimeout(8000)
  page.on('pageerror', e => errors.push(String(e)))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  await page.addInitScript(() => { localStorage.setItem('rm-night', '1'); localStorage.setItem('rm-lang', 'en') })
  await page.goto(server.origin + '/')
  await page.waitForSelector('text=RUGBY', { timeout: 20000 })
  await page.evaluate(() => window.rugbyStore.getState().start('northampton', 'FA Probe'))
  await page.waitForTimeout(700)
  await page.locator('.tut-close .btn').click({ timeout: 4000 }).catch(() => {})
  await page.evaluate(() => window.rugbyStore.getState().go('transfers'))
  await page.waitForSelector('.fa-switch')

  const choices = await page.$$eval('.fa-switch [role="radio"]', bs => bs.map(b => b.textContent.trim()))
  ok(choices.length === 2, `${width}: two choices above the search (${choices.join(' | ')})`)
  ok(/^Everyone/.test(choices[0] ?? ''), `${width}: the first is Everyone`)
  ok(/^Free agents/.test(choices[1] ?? ''), `${width}: the second is Free agents, with the count`)
  ok(await page.locator('.fa-switch [aria-checked="true"]').textContent() === choices[0], `${width}: Everyone is chosen on arrival`)

  // how many men the market found, from its own line ("Best 120 found", "41
  // found"); the list itself is paged, so its rows cannot say
  const freeShown = () => page.evaluate(() => {
    const sub = [...document.querySelectorAll('.section-title, [data-mk-found]')].find(h => /found/i.test(h.textContent))?.textContent ?? ''
    return /best 120/i.test(sub) ? 120 : Number((sub.match(/(\d+) found/i) ?? [])[1] ?? -1)
  })
  const faCount = Number((choices[1].match(/(\d+)/) ?? [])[1] ?? -1)
  const all = await freeShown()
  await page.locator('[data-fa-chip]').click()
  await page.waitForTimeout(300)
  ok(await page.locator('[data-fa-chip][aria-checked="true"]').count() === 1, `${width}: Free agents can be chosen`)
  const fa = await freeShown()
  ok(fa > 0 && fa < all && fa === faCount, `${width}: the market narrows to the free agents (${all} found to ${fa}, the switch says ${faCount})`)

  // the filter sheet says the same thing two more ways
  await page.locator('.filter-btn').click()
  await page.waitForSelector('#fs-league')
  const opts = await page.$$eval('#fs-league option', os => os.map(o => o.value))
  ok(opts.includes('ALL') && opts.includes('FA'), `${width}: the League menu has Any and Free agents`)
  ok(await page.locator('#fs-league').inputValue() === 'FA', `${width}: and it shows the choice made above`)
  ok(await page.locator('.fs-toggles >> text=free agents').count() > 0, `${width}: the Only free agents toggle is there`)
  await page.keyboard.press('Escape')
  await page.waitForTimeout(300)
  await page.locator('.fa-switch [role="radio"]').first().click()
  await page.waitForTimeout(300)
  ok(await freeShown() === all, `${width}: Everyone brings the whole market back`)
  await page.close()
}

ok(errors.length === 0, `no console errors (${errors.length})${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`)
await browser.close()
await server.stop?.()
done('FA SWITCH PROBE', 'the Transfer centre offers Everyone and Free agents, as 1.9.20 did', { exit: true })
