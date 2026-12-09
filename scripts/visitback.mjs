// Probe: Back returns to the list as you left it.
//
// Player report, 1.9.5 (France): filters set on the transfer centre, a player
// opened, Back, and the filters were gone; on Team, Back from a player always
// landed on the team sheet whatever tab had been open. Back pops the nav stack
// and the screen underneath used to mount from scratch. visitState.ts keeps
// each screen's controls and scroll against its own nav entry, so Back finds
// them and a fresh visit from the menu still starts clean.
//
// Also held here, from the same report: the ability column on Team > General
// Info, and the shortlist and agency file offered for a free agent.
import { chromium } from 'playwright-core'
import { done, startPreview } from './lib/preview.mjs'
import { dealChosen, fsOptions, fsValue, openFilters, pickDeal, pickFs, showResults } from './lib/market.mjs'

const server = await startPreview(0, 3000)

let fails = 0
const ok = (c, what) => { console.log(`${c ? '  ok  ' : 'FAIL  '}${what}`); if (!c) fails++ }

const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM ?? '/opt/pw-browsers/chromium' })
const page = await browser.newPage({ viewport: { width: 360, height: 640 } })
const errors = []
page.on('pageerror', e => errors.push(String(e).slice(0, 200)))

const screen = () => page.evaluate(() => window.rugbyStore.getState().nav.at(-1)?.screen)
const go = (s, p) => page.evaluate(([s, p]) => window.rugbyStore.getState().go(s, p), [s, p])
const back = () => page.evaluate(() => window.rugbyStore.getState().back())
const home = () => page.evaluate(() => window.rugbyStore.getState().home())

try {
  await page.goto(`${server.origin}/`)
  await page.waitForSelector('text=RUGBY', { timeout: 15000 })
  await page.click('text=New career')
  await page.waitForSelector('text=English Premier Division')
  await page.click('text=English Premier Division')
  await page.waitForSelector('.club-tile')
  await page.click('.tile >> text=Leicester')
  await page.waitForSelector('text=Star player')
  await page.click('.action-bar >> text=Confirm')
  await page.fill('input[placeholder="e.g. A. Gaffer"]', 'Visit Tester')
  await page.click('.speech-tile >> text=Forward dominance')
  await page.click('.action-bar >> text=Confirm')
  await page.click('text="Start career"')
  await page.waitForSelector('.tut-box', { timeout: 15000 })
  await page.click('.tut-close .btn')
  await page.waitForTimeout(600)

  // ---- the transfer centre keeps its filters ----
  await go('transfers')
  await page.waitForSelector('[data-mk-filters]')
  await openFilters(page)
  await pickFs(page, 'pos', 'FL')
  const ageOpts = await fsOptions(page, 'age')
  await pickFs(page, 'age', ageOpts[2])
  const ageSet = await fsValue(page, 'age')
  await showResults(page)
  await page.waitForTimeout(150)
  const firstRow = 'main.content tbody tr'
  await page.waitForSelector(firstRow)
  const listBefore = await page.$$eval(firstRow, rs => rs.slice(0, 5).map(r => r.textContent))
  await page.click(firstRow)
  await page.waitForTimeout(400)
  ok(await screen() === 'player', 'a row opens the player')
  await back()
  await page.waitForTimeout(400)
  ok(await screen() === 'transfers', 'Back returns to the transfer centre')
  const listAfter = await page.$$eval(firstRow, rs => rs.slice(0, 5).map(r => r.textContent))
  ok(JSON.stringify(listAfter) === JSON.stringify(listBefore), 'the same filtered list is there after Back')
  await openFilters(page)
  ok(await fsValue(page, 'pos') === 'FL', 'the position filter is kept')
  ok(await fsValue(page, 'age') === ageSet, 'the age filter is kept')
  await showResults(page)

  // SHOW MORE IS KEPT TOO (Option A: rows, not pages). Was the page number.
  await openFilters(page)
  await page.click('.filter-sheet .btn.ghost:has-text("Reset")')
  await showResults(page)
  await page.click('[data-mk-more]')
  await page.waitForTimeout(300)
  const longList = await page.$$eval(firstRow, rs => rs.length)
  ok(longList === 50, `Show more adds 25 rows (${longList})`)
  const deep = await page.$$eval(firstRow, rs => rs[39].textContent)
  await page.locator(firstRow).nth(39).click()
  await page.waitForTimeout(400)
  ok(await screen() === 'player', 'the 40th man opens his page')
  await back()
  await page.waitForTimeout(400)
  ok(await page.$$eval(firstRow, rs => rs.length) === longList && await page.$$eval(firstRow, rs => rs[39].textContent) === deep,
    'Back returns to the longer list, the 40th man where he was')

  // and the tab: a man opened from Shortlist comes back to Shortlist
  await page.evaluate(() => {
    const s = window.rugbyStore.getState(); const g = s.game
    const p = Object.values(g.players).find(x => x.clubId && x.clubId !== g.userClubId && !x.acad)
    if (!g.shortlist.includes(p.id)) s.toggleShortlist(p.id)
  })
  await page.click('main.content .tab-bar button:has-text("Shortlist")')
  await page.waitForSelector('[data-shortlist] .scout-row')
  await page.click('[data-shortlist] .scout-row')
  await page.waitForSelector('.scout-sheet')
  await page.locator('.scout-sheet button', { hasText: 'Attributes' }).first().click()
  await page.waitForTimeout(400)
  ok(await screen() === 'player', 'a shortlisted man opens his page')
  await back()
  await page.waitForTimeout(400)
  const tabNow = await page.$eval('main.content .tab-bar button.active', b => b.textContent.trim()).catch(() => '')
  ok(tabNow === 'Shortlist', `Back returns to the Shortlist tab (on "${tabNow}")`)

  // a fresh visit from the menu starts clean, as it always did
  await home()
  await go('transfers')
  await page.waitForSelector('[data-mk-filters]')
  await openFilters(page)
  ok(await fsValue(page, 'pos') === 'ALL', 'a new visit opens with no filters')
  await showResults(page)

  // ---- Team keeps its tab, its place in the list, and shows the rating ----
  await home()
  await go('squad')
  await page.click('main.content button >> text="General info"')
  await page.waitForSelector(firstRow)
  const heads = await page.$$eval('main.content thead th', hs => hs.map(h => h.textContent.trim().toLowerCase()))
  ok(heads.includes('abl'), `General info has an ability column (${heads.join(', ')})`)
  const abl = await page.$$eval(`${firstRow} .ovr`, els => els.map(e => e.textContent))
  ok(abl.length > 10 && abl.every(x => /^\d+$/.test(x)), 'every man of ours shows a number, never "?"')
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  ok(overflow <= 0, `no sideways scroll at 360px (${overflow}px over)`)
  await page.evaluate(() => { document.querySelector('main.content').scrollTop = 600; document.querySelector('main.content').dispatchEvent(new Event('scroll')) })
  await page.waitForTimeout(200)
  const was = await page.$eval('main.content', el => el.scrollTop)
  const rows = await page.$$(firstRow)
  await rows[Math.min(14, rows.length - 1)].click()
  await page.waitForTimeout(400)
  ok(await screen() === 'player', 'a man on General info opens his page')
  await back()
  await page.waitForTimeout(400)
  const active = await page.$eval('main.content button.active', b => b.textContent.trim()).catch(() => '')
  ok(active === 'General info', `Back returns to General info, not the team sheet (on "${active}")`)
  const now = await page.$eval('main.content', el => el.scrollTop)
  ok(was > 0 && Math.abs(now - was) < 4, `and to the same place in the list (${now} of ${was})`)
  // Team opened from the menu while Team is showing: the same component, a
  // new visit, so it opens on the team sheet; Back still finds General info
  await go('squad')
  await page.waitForTimeout(400)
  const fresh = await page.$eval('main.content button.active', b => b.textContent.trim()).catch(() => '')
  ok(fresh !== 'General info', `Team opened again from the menu starts on its first tab (on "${fresh}")`)
  await back()
  await page.waitForTimeout(400)
  const again = await page.$eval('main.content button.active', b => b.textContent.trim()).catch(() => '')
  ok(again === 'General info', `and Back from it returns to General info (on "${again}")`)

  // ---- Team report keeps its tab (player report, 1.9.7: Depth) ----
  await home()
  await go('report')
  await page.click('main.content button >> text="Depth"')
  await page.waitForSelector('.depth-man')
  await page.click('.depth-man >> nth=0')
  await page.waitForTimeout(400)
  ok(await screen() === 'player', 'a man on the Depth chart opens his page')
  await back()
  await page.waitForTimeout(400)
  const rt = await page.$eval('main.content button.active', b => b.textContent.trim()).catch(() => '')
  ok(rt === 'Depth', `Back returns to Depth, not the first tab (on "${rt}")`)

  // ---- a man on the loan list has a road to his page (1.9.7) ----
  await home()
  await go('transfers')
  await page.waitForSelector('[data-deal]')
  await pickDeal(page, 'loan')
  await page.waitForTimeout(200)
  const loanRows = await page.$$(firstRow)
  ok(loanRows.length > 0, `the loan list has men on it (${loanRows.length})`)
  if (loanRows.length) {
    await loanRows[0].click()
    await page.waitForSelector('.loan-sheet')
    const open = page.locator('.loan-sheet button', { hasText: 'profile' })
    ok(await open.count() === 1, 'the loan sheet offers his profile')
    await open.click()
    await page.waitForTimeout(400)
    ok(await screen() === 'player', 'and it opens his page')
    ok(await page.locator('main.content button', { hasText: 'Shortlist' }).count() > 0, 'where he can be shortlisted')
    await back()
    await page.waitForTimeout(400)
    ok(await dealChosen(page) === 'loan', 'Back returns to the loan list, still on Loan')
  }

  // ---- the filter ticks several attributes, out of 100 (player report, 1.9.8) ----
  await home()
  await go('transfers')
  await page.waitForSelector('[data-mk-filters]')
  await openFilters(page)
  const mins = (await fsOptions(page, 'attr-min')).map(Number)
  ok(mins.length && mins.every(n => n >= 40 && n <= 90 && n % 10 === 0), `the minimum is out of 100 (${mins.join(', ')})`)
  const count = () => page.$eval('.filter-sheet .btn.gold', b => Number((b.textContent.match(/\d+/) ?? ['0'])[0]))
  const all = await count()
  await pickFs(page, 'attr-min', '70')
  await page.click('.fs-attrs label:has-text("Pace")')
  const one = await count()
  await page.click('.fs-attrs label:has-text("Strength")')
  const two = await count()
  // the list shows the best 120, so one tick can leave it full: two must bite
  ok(two < all && two <= one, `each ticked attribute narrows the list (${all} >= ${one} >= ${two}, and ${two} < ${all})`)
  await page.click('.filter-sheet .btn.gold')
  ok(await page.locator('[data-chip="attr-pac"]').count() === 1 && await page.locator('[data-chip="attr-str"]').count() === 1,
    'each ticked attribute shows on the page as a box')
  await openFilters(page)
  const ticked = await page.$$eval('.fs-attrs input:checked', xs => xs.length)
  ok(ticked === 2, `the ticks are kept when the sheet opens again (${ticked})`)
  await page.click('.filter-sheet .btn.ghost')
  ok(await page.$$eval('.fs-attrs input:checked', xs => xs.length) === 0, 'Reset clears the ticks')
  await page.click('.filter-sheet .btn.gold')

  // ---- his rating in other shirts, on Attributes (player report, 1.9.8) ----
  const mineId = await page.evaluate(() => {
    const g = window.rugbyStore.getState().game
    return g.clubs[g.userClubId].players.map(id => g.players[id]).find(p => p && !p.acad && p.pos === 'FL')?.id ?? null
  })
  if (mineId != null) {
    await go('player', mineId)
    await page.click('main.content .tab-bar button:has-text("Attributes")')
    await page.waitForSelector('.by-pos .chip')
    const chips = await page.$$eval('.by-pos .chip', cs => cs.map(c => ({ pos: c.querySelector('.pos-badge, [class*=pos]')?.textContent.trim() ?? '', v: Number(c.querySelector('.ovr')?.textContent ?? 'NaN') })))
    const want = await page.evaluate(id => Math.round(window.rugbyStore.getState().game.players[id].ca), mineId)
    ok(chips.length >= 3, `a flanker lists the positions he can play (${chips.map(c => `${c.pos} ${c.v}`).join(', ')})`)
    ok(chips[0]?.v === want, `his own position comes first at his rating (${chips[0]?.v} vs ${want})`)
    const lk = chips.find(c => c.pos === 'LK')
    ok(!!lk && lk.v < want, `and lock is there, lower (${lk?.v})`)
  } else ok(false, 'the squad has a flanker to read')

  // ---- the physio, on the staff, signs the conditioning warning (1.9.8) ----
  const physio = await page.evaluate(() => {
    const s = window.rugbyStore.getState()
    s.game.dialStreak = { tempo: 4 }
    s.touch()
    return s.game.staffPeople?.physio?.name ?? null
  })
  await home()
  await go('tactics')
  await page.waitForTimeout(400)
  const warn = await page.$$eval('main.content .fact-label', ls => ls.map(l => l.textContent.trim()).find(x => /wants a word/.test(x)) ?? '')
  ok(!/conditioning coach/i.test(warn) && (physio ? warn.includes(physio) : /physio/i.test(warn)),
    `the fatigue warning comes from the physio on the staff ("${warn}")`)

  // ---- a free agent can be shortlisted ----
  const fa = await page.evaluate(() => {
    const g = window.rugbyStore.getState().game
    return Object.values(g.players).find(p => !p.clubId && !p.retiring)?.id ?? null
  })
  ok(fa != null, 'the world has a free agent to look at')
  if (fa != null) {
    await go('player', fa)
    await page.waitForTimeout(400)
    const shortlist = page.locator('main.content button', { hasText: 'Shortlist' }).first()
    ok(await shortlist.count() > 0, 'a free agent offers the shortlist')
    await shortlist.click()
    const listed = await page.evaluate(id => window.rugbyStore.getState().game.shortlist.includes(id), fa)
    ok(listed, 'and tapping it puts him on the shortlist for the scouts')
    ok(await page.locator('main.content button', { hasText: 'Sign' }).count() > 0, 'Sign is still there')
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

if (fails) { console.error(`\nVISIT BACK PROBE: ${fails} failures`); process.exit(1) }
console.log('\nVISIT BACK PROBE PASSED: Back returns to the list as it was left')
done(0)
