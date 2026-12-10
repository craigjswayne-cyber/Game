// Probe: the transfer filters' budget and interest switches.
//
//   - "Within my budget" (1.9.13) and its Can afford box (Option A) are gone:
//     "remove can afford as this makes it too easy" (Craig, 10 Dec 2026).
//     Neither the page nor the filter sheet offers it, for Buy, Free or Loan.
import { chromium } from 'playwright-core'
import { done, startPreview } from './lib/preview.mjs'
import { openFilters, pickDeal } from './lib/market.mjs'

const server = await startPreview(0, 3000)

let fails = 0
const ok = (c, what) => { console.log(`${c ? '  ok  ' : 'FAIL  '}${what}`); if (!c) fails++ }

const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM ?? '/opt/pw-browsers/chromium' })
const page = await browser.newPage({ viewport: { width: 390, height: 746 } })
const errors = []
page.on('pageerror', e => errors.push(String(e).slice(0, 200)))

const go = (s, p) => page.evaluate(([s, p]) => window.rugbyStore.getState().go(s, p), [s, p])

try {
  await page.goto(`${server.origin}/`)
  await page.waitForSelector('text=RUGBY', { timeout: 20000 })
  await page.evaluate(() => window.rugbyStore.getState().start('bedford', 'Budget Filter'))
  await page.waitForTimeout(700)
  await page.locator('.tut-close .btn').click({ timeout: 4000 }).catch(() => {})
  await go('transfers')
  await page.waitForSelector('[data-mk-filters]')
  for (const deal of ['buy', 'free', 'loan']) {
    await pickDeal(page, deal)
    const row = await page.$eval('[data-mk-filter-row]', r => r.textContent)
    ok(await page.locator('[data-mk-afford]').count() === 0 && !/can afford/i.test(row), `${deal}: the page has no Can afford box ("${row.trim().slice(0, 60)}")`)
    await openFilters(page)
    await page.waitForSelector('.fs-toggles')
    const sheet = await page.$eval('.filter-sheet', s => s.textContent)
    ok(!/within my budget|can afford/i.test(sheet), `${deal}: and the filter sheet does not offer "Within my budget"`)
    await page.keyboard.press('Escape')
    await page.waitForTimeout(200)
  }
} catch (e) {
  ok(false, `the harness threw: ${String(e).split('\n')[0].slice(0, 180)}`)
} finally {
  await browser.close()
  server.stop()
}

if (errors.length) {
  console.error(`\nuncaught page errors (${errors.length}):`)
  for (const e of [...new Set(errors)]) console.error('  ' + e)
  fails += errors.length
}

if (fails) { console.error(`\nBUDGET FILTER PROBE: ${fails} failures`); process.exit(1) }
console.log('\nBUDGET FILTER PROBE PASSED: no Can afford on the page or in the sheet')
done(0)
