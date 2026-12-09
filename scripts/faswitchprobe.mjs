// Probe: the Transfer centre offers Everyone and Free agents (owner, 6 Dec
// 2026, on screens batch one: the filter must include both, as 1.9.20 did).
// Since Option A (Craig, 9 Dec 2026) they are Buy and Free in one Buy / Loan
// / Free choice on the page; the sheet's League list still has Free agents.
// The Only free agents tick went with the switch it repeated.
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
import { dealChosen, foundCount, fsOptions, fsValue, openFilters, pickDeal, pickFs, showResults } from './lib/market.mjs'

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
  await page.waitForSelector('[data-deal]')

  // OPTION A (Craig, 9 Dec 2026): Everyone and Free agents are Buy and Free
  // in one Buy / Loan / Free choice above the list
  const choices = await page.$$eval('[data-deal][role="radio"]', bs => bs.map(b => [b.dataset.deal, b.textContent.trim()]))
  ok(choices.length === 3, `${width}: three choices above the list (${choices.map(c => c[1]).join(' | ')})`)
  ok(choices[0]?.[0] === 'buy' && /^Buy$/.test(choices[0]?.[1] ?? ''), `${width}: the first is Buy`)
  ok(choices[2]?.[0] === 'free' && /^Free$/.test(choices[2]?.[1] ?? ''), `${width}: the last is Free`)
  ok(await dealChosen(page) === 'buy', `${width}: Buy is chosen on arrival`)

  const freeAgents = await page.evaluate(() => Object.values(window.rugbyStore.getState().game.players).filter(p => !p.clubId).length)
  const all = await foundCount(page)
  await pickDeal(page, 'free')
  ok(await dealChosen(page) === 'free', `${width}: Free can be chosen`)
  const fa = await foundCount(page)
  ok(fa > 0 && fa < all && fa === Math.min(120, freeAgents), `${width}: the market narrows to the free agents (${all} found to ${fa}; the world has ${freeAgents})`)

  // the filter sheet says the same thing: its League row reads Free agents
  await openFilters(page)
  const opts = await fsOptions(page, 'league')
  ok(opts.includes('ALL') && opts.includes('FA'), `${width}: the League list has Any and Free agents`)
  ok(await fsValue(page, 'league') === 'FA', `${width}: and it shows the choice made above`)
  // and choosing Any there takes the market back to Buy, everyone
  await pickFs(page, 'league', 'ALL')
  await showResults(page)
  ok(await dealChosen(page) === 'buy' && await foundCount(page) === all, `${width}: Any in the League list brings the whole market back, on Buy`)
  await pickDeal(page, 'free')
  await pickDeal(page, 'buy')
  ok(await foundCount(page) === all, `${width}: Buy brings the whole market back`)
  await page.close()
}

ok(errors.length === 0, `no console errors (${errors.length})${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`)
await browser.close()
await server.stop?.()
done('FA SWITCH PROBE', 'the Transfer centre offers Buy (everyone) and Free agents, as 1.9.20 did', { exit: true })
