// Probe: "Within my budget" on the transfer screen (1.9.13).
//
//   - "Within my budget" in the transfer filters (social feedback: "maybe make
//     players more affordable"): it narrows the market, it is shown as on
//     on the page (the Can afford box, Option A, which was a count on the
//     Filters button), the box itself turns it off and on, Reset clears it,
//     and it is not offered in Loan, where a loan has its own terms
import { chromium } from 'playwright-core'
import { done, startPreview } from './lib/preview.mjs'
import { foundCount, openFilters, pickDeal, pickFs } from './lib/market.mjs'

const server = await startPreview(0, 3000)

let fails = 0
const ok = (c, what) => { console.log(`${c ? '  ok  ' : 'FAIL  '}${what}`); if (!c) fails++ }

const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM ?? '/opt/pw-browsers/chromium' })
const page = await browser.newPage({ viewport: { width: 390, height: 746 } })
const errors = []
page.on('pageerror', e => errors.push(String(e).slice(0, 200)))

const go = (s, p) => page.evaluate(([s, p]) => window.rugbyStore.getState().go(s, p), [s, p])
const shown = async () => Number(((await page.$eval('.filter-sheet .btn.gold', b => b.textContent)) ?? '').replace(/\D+/g, '') || 0)

try {
  await page.goto(`${server.origin}/`)
  await page.waitForSelector('text=RUGBY', { timeout: 20000 })
  await page.evaluate(() => window.rugbyStore.getState().start('bedford', 'Budget Filter'))
  await page.waitForTimeout(700)
  await page.locator('.tut-close .btn').click({ timeout: 4000 }).catch(() => {})
  await go('transfers')
  await page.waitForSelector('[data-mk-filters]')
  await openFilters(page)
  await page.waitForSelector('.fs-toggles')
  const toggle = page.locator('.fs-toggle:has-text("Within my budget") input')
  ok(await toggle.count() === 1, 'the transfer filters offer "Within my budget"')
  // a small club looking at the top flight: the budget has to bite (and the
  // list stays under the 120 the sheet shows at most)
  await pickFs(page, 'pos', 'FL')
  await pickFs(page, 'league', 'prem')
  await page.waitForTimeout(200)
  const before = await shown()
  await toggle.check()
  await page.waitForTimeout(300)
  const after = await shown()
  ok(after < before, `it narrows the market to what the club can pay (${before} to ${after})`)
  await page.click('.filter-sheet .btn.gold')
  await page.waitForTimeout(300)
  ok(await page.locator('[data-mk-afford][aria-pressed="true"]').count() === 1, 'and the page shows it as on (Can afford)')
  ok(await foundCount(page) === after, `and the list is the narrowed one (${await foundCount(page)})`)
  // the box on the page is the same switch
  await page.click('[data-mk-afford]')
  await page.waitForTimeout(250)
  ok(await foundCount(page) === before && await page.locator('[data-mk-afford][aria-pressed="false"]').count() === 1, `Can afford on the page turns it off (${await foundCount(page)})`)
  await page.click('[data-mk-afford]')
  await page.waitForTimeout(250)
  ok(await foundCount(page) === after, 'and on again')
  await openFilters(page)
  await page.waitForSelector('.fs-toggles')
  await page.click('.filter-sheet .btn.ghost:has-text("Reset")')
  await page.waitForTimeout(200)
  ok(!(await page.locator('.fs-toggle:has-text("Within my budget") input').isChecked()), 'Reset clears it')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(200)
  ok(await page.locator('[data-mk-afford][aria-pressed="false"]').count() === 1, 'and the page shows it as off')
  await pickDeal(page, 'loan')
  ok(await page.locator('[data-mk-afford]').count() === 0, 'it is not offered on the page for loans')
  await openFilters(page)
  ok(await page.locator('.fs-toggle:has-text("Within my budget")').count() === 0, 'and it is not offered for loans')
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
console.log('\nBUDGET FILTER PROBE PASSED: Within my budget narrows the market, resets and stays out of loans')
done(0)
