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
  await page.click('text=New Career')
  await page.waitForSelector('text=English Premier Division')
  await page.click('text=English Premier Division')
  await page.waitForSelector('.club-tile')
  await page.click('.tile >> text=Leicester')
  await page.waitForSelector('text=Star player')  // sentence case since 2.0.0
  await page.click('.action-bar >> text=Confirm')
  await page.fill('input[placeholder="e.g. A. Gaffer"]', 'Visit Tester')
  await page.click('.speech-tile >> text=Forward dominance')  // sentence case since 2.0.0
  await page.click('.action-bar >> text=Confirm')
  await page.click('text=/^Start career$/i') // sentence case since 2.0.0
  await page.waitForSelector('.tut-box', { timeout: 15000 })
  await page.click('.tut-close .btn')
  await page.waitForTimeout(600)

  // ---- the transfer centre keeps its filters ----
  await go('transfers')
  await page.waitForSelector('.filter-btn')
  await page.click('.filter-btn')
  await page.waitForSelector('#fs-pos')
  await page.selectOption('#fs-pos', 'FL')
  await page.selectOption('#fs-age', { index: 2 })
  const ageSet = await page.$eval('#fs-age', el => el.value)
  await page.click('.filter-sheet .btn.gold')
  await page.waitForTimeout(400)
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
  await page.click('.filter-btn')
  await page.waitForSelector('#fs-pos')
  ok(await page.$eval('#fs-pos', el => el.value) === 'FL', 'the position filter is kept')
  ok(await page.$eval('#fs-age', el => el.value) === ageSet, 'the age filter is kept')
  await page.click('.filter-sheet .btn.gold')

  // a fresh visit from the menu starts clean, as it always did
  await home()
  await go('transfers')
  await page.waitForSelector('.filter-btn')
  await page.click('.filter-btn')
  await page.waitForSelector('#fs-pos')
  ok(await page.$eval('#fs-pos', el => el.value) === 'ALL', 'a new visit opens with no filters')
  await page.click('.filter-sheet .btn.gold')

  // ---- Team keeps its tab, its place in the list, and shows the rating ----
  await home()
  await go('squad')
  await page.click('main.content button >> text=/^Info$/i')
  await page.waitForSelector(firstRow)
  const heads = await page.$$eval('main.content thead th', hs => hs.map(h => h.textContent.trim().toLowerCase()))
  ok(heads.includes('abl'), `General Info has an ability column (${heads.join(', ')})`)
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
  ok(await screen() === 'player', 'a man on General Info opens his page')
  await back()
  await page.waitForTimeout(400)
  const active = await page.$eval('main.content button.active', b => b.textContent.trim()).catch(() => '')
  ok(/^Info$/i.test(active), `Back returns to General Info, not the team sheet (on "${active}")`)
  const now = await page.$eval('main.content', el => el.scrollTop)
  ok(was > 0 && Math.abs(now - was) < 4, `and to the same place in the list (${now} of ${was})`)
  // Team opened from the menu while Team is showing: the same component, a
  // new visit, so it opens on the team sheet; Back still finds General Info
  await go('squad')
  await page.waitForTimeout(400)
  const fresh = await page.$eval('main.content button.active', b => b.textContent.trim()).catch(() => '')
  ok(fresh !== 'General Info', `Team opened again from the menu starts on its first tab (on "${fresh}")`)
  await back()
  await page.waitForTimeout(400)
  const again = await page.$eval('main.content button.active', b => b.textContent.trim()).catch(() => '')
  ok(/^Info$/i.test(again), `and Back from it returns to General Info (on "${again}")`)

  // ---- Team Report keeps its tab (player report, 1.9.7: Depth) ----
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
  await page.waitForSelector('.filter-btn')
  await page.click('.filter-btn')
  await page.waitForSelector('#fs-deal')
  await page.selectOption('#fs-deal', 'loan')
  await page.click('.filter-sheet .btn.gold')
  await page.waitForTimeout(400)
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
    await page.click('.filter-btn')
    await page.waitForSelector('#fs-deal')
    ok(await page.$eval('#fs-deal', el => el.value) === 'loan', 'Back returns to the loan list, still on Loan')
    await page.click('.filter-sheet .btn.gold')
  }

  // ---- the filter ticks several attributes, out of 100 (player report, 1.9.8) ----
  await home()
  await go('transfers')
  await page.waitForSelector('.filter-btn')
  await page.click('.filter-btn')
  await page.waitForSelector('#fs-attr-min')
  const mins = await page.$$eval('#fs-attr-min option', os => os.map(o => Number(o.value)))
  ok(mins.length && mins.every(n => n >= 40 && n <= 90 && n % 10 === 0), `the minimum is out of 100 (${mins.join(', ')})`)
  const count = () => page.$eval('.filter-sheet .btn.gold', b => Number((b.textContent.match(/\d+/) ?? ['0'])[0]))
  const all = await count()
  await page.selectOption('#fs-attr-min', '70')
  await page.click('.fs-attrs label:has-text("Pace")')
  const one = await count()
  await page.click('.fs-attrs label:has-text("Strength")')
  const two = await count()
  // the list shows the best 120, so one tick can leave it full: two must bite
  ok(two < all && two <= one, `each ticked attribute narrows the list (${all} >= ${one} >= ${two}, and ${two} < ${all})`)
  await page.click('.filter-sheet .btn.gold')
  await page.click('.filter-btn')
  await page.waitForSelector('#fs-attr-min')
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
