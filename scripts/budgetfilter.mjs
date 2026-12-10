// Probe: the transfer filters' budget and interest switches.
//
//   - "Within my budget" (1.9.13) and its Can afford box (Option A) are gone:
//     "remove can afford as this makes it too easy" (Craig, 10 Dec 2026).
//     Neither the page nor the filter sheet offers it, for Buy, Free or Loan.
//   - "Interested" (Craig, 10 Dec 2026: "Have an 'interested' for those
//     players who may leave - put it in filters"): a switch in the filter
//     sheet, never on the page's row, that keeps only the men the game reads
//     as unsettled (unsettled.ts unsettledRead): asked to leave, listed by
//     his club, or unhappy once the scouts have a detailed report. It narrows
//     the market, shows as an "Interested" box with an x, keeps a listed man
//     and drops a settled one, and Reset clears it.
//   - the boxes of filters that are on stay short and on the screen (Craig,
//     10 Dec 2026: "age 28 or younger is too big and off screen"): "Age ≤28"
//     and "≤£3m", none wider than 120px, and at 360 and 390 the row scrolls
//     so the first box starts and the last box ends inside the screen, with
//     the page itself never wider than the screen.
import { chromium } from 'playwright-core'
import { done, startPreview } from './lib/preview.mjs'
import { foundCount, openFilters, pickDeal, pickFs, showResults } from './lib/market.mjs'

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

  // ---- Interested: the men who may leave
  await pickDeal(page, 'buy')
  // one man his club has listed and one who is settled in every way, from
  // other clubs, so the filter has a known answer either side
  const pair = await page.evaluate(() => {
    const S = window.rugbyStore.getState(), g = S.game
    const others = Object.values(g.players).filter(p => p.clubId && p.clubId !== g.userClubId && !p.acad)
    const names = new Set(), dup = new Set()
    for (const p of others) (names.has(p.name) ? dup : names).add(p.name)
    const [a, b] = others.filter(p => !dup.has(p.name))
    a.transferListed = true
    b.transferListed = false; b.wantsOut = 0; b.morale = Math.max(b.morale, 8)
    S.touch()
    return { listed: a.name, settled: b.name }
  })
  const before = await foundCount(page)
  ok(await page.locator('[data-mk-filter-row] :text("Interested")').count() === 0, 'Interested is not on the page row')
  await openFilters(page)
  const sw = page.locator('.fs-toggle:has-text("Interested in a move") input')
  ok(await sw.count() === 1, 'the filter sheet offers "Interested in a move"')
  await sw.check()
  await page.waitForTimeout(250)
  await showResults(page)
  const after = await foundCount(page)
  ok(after > 0 && after < before, `it narrows the market to the men who may leave (${before} to ${after})`)
  ok(await page.locator('[data-chip="mayleave"]').innerText().then(x => x.replace('×', '').trim()).catch(() => '') === 'Interested', 'and the page shows it on, as an "Interested" box with an x')
  const search = page.locator('.mk-search')
  await search.fill(pair.listed)
  await page.waitForTimeout(400)
  ok(await foundCount(page) === 1, `a man his club has listed is in it (${pair.listed})`)
  await search.fill(pair.settled)
  await page.waitForTimeout(400)
  ok(await foundCount(page) === 0, `a settled man is not (${pair.settled})`)
  await page.locator('[data-chip="mayleave"]').click()
  await page.waitForTimeout(300)
  ok(await foundCount(page) === 1, 'the box\'s x takes it off')
  await search.fill('')
  await openFilters(page)
  await sw.check()
  await page.click('.filter-sheet [data-fs-reset]')
  await page.waitForTimeout(200)
  ok(!(await sw.isChecked()), 'Reset clears it')

  // ---- the boxes of the filters that are on: short, and all on the screen
  await pickFs(page, 'age', '28')
  await pickFs(page, 'value', '3000000')
  await pickFs(page, 'league', 'prem')
  await page.locator('.fs-toggle:has-text("Transfer-listed only") input').check()
  await sw.check()
  await showResults(page)
  const label = k => page.locator(`[data-chip="${k}"]`).innerText().then(x => x.replace('×', '').trim())
  ok(await label('age') === 'Age ≤28', `the age box says "Age ≤28" ("${await label('age')}")`)
  ok(/^≤£3m$/.test(await label('value')), `the value box says "≤£3m" ("${await label('value')}")`)
  for (const width of [360, 390]) {
    await page.setViewportSize({ width, height: 746 })
    await page.waitForTimeout(250)
    const m = await page.evaluate(() => {
      const row = document.querySelector('[data-mk-filter-row]')
      const box = () => [...row.children].map(b => b.getBoundingClientRect())
      row.scrollLeft = 0
      const first = box()[0]
      row.scrollLeft = row.scrollWidth
      const all = box(), last = all[all.length - 1]
      const r = row.getBoundingClientRect()
      return {
        vw: document.documentElement.clientWidth, page: document.documentElement.scrollWidth,
        firstL: first.left, lastR: last.right, rowL: r.left, rowR: r.right, n: all.length,
        widest: Math.max(...[...row.querySelectorAll('[data-chip]')].map(b => b.getBoundingClientRect().width)),
        clipped: [...row.querySelectorAll('.mk-box')].some(b => b.scrollWidth > b.clientWidth + 1),
      }
    })
    ok(m.n >= 7 && m.widest <= 120, `${width}: ${m.n} boxes on the row, the widest filter box ${Math.round(m.widest)}px`)
    ok(m.firstL >= 0 && m.lastR <= m.vw && m.rowL >= 0 && m.rowR <= m.vw, `${width}: the first box starts (${Math.round(m.firstL)}px) and, scrolled, the last ends (${Math.round(m.lastR)}px) inside the screen`)
    ok(!m.clipped && m.page <= m.vw, `${width}: no box cuts its words, and the page is no wider than the screen (${m.page}px)`)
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
console.log('\nBUDGET FILTER PROBE PASSED: no Can afford; Interested keeps the men who may leave; the boxes stay short and on screen')
done(0)
