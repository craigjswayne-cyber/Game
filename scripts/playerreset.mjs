// Probe: a player's page starts fresh for each man.
//
// Found while redoing the Player page for 2.0: going straight from one man's
// page to another's (a go('player', id) while a player page is open) kept the
// first page's React state, so contract talks opened on one man were still
// open on the next, on whichever tab had been left open. App.tsx now keys the
// screen on the player's id.
//
// Opens talks on one of your men, moves to the Notes tab, goes straight to a
// second man, and asks: are the talks closed, and is the page on Profile?
//
// Run: node scripts/playerreset.mjs   (needs a fresh npm run build)
import { chromium } from 'playwright-core'
import { startPreview, until } from './lib/preview.mjs'
import { ok, done } from './lib/probe.mjs'

const server = await startPreview(0, 3000)
const browser = await chromium.launch({
  executablePath: process.env.PW_CHROMIUM ?? '/opt/pw-browsers/chromium',
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
const errors = []

try {
  const page = await browser.newPage({ viewport: { width: 384, height: 832 } })
  page.setDefaultTimeout(8000)
  page.on('pageerror', e => errors.push(String(e).slice(0, 160)))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 160)) })
  await page.addInitScript(() => { localStorage.setItem('rm-night', '1'); localStorage.setItem('rm-lang', 'en') })
  await page.goto(`${server.origin}/`)
  await page.waitForSelector('text=RUGBY', { timeout: 20000 })
  await page.evaluate(() => window.rugbyStore.getState().start('northampton', 'Player Reset'))
  await until(page, () => !!window.rugbyStore.getState().game && !!document.querySelector('.bottom-nav'), null, 8000)
  await page.locator('.tut-close .btn').click({ timeout: 4000 }).catch(() => {})

  const [a, b] = await page.evaluate(() => {
    const g = window.rugbyStore.getState().game
    return g.clubs[g.userClubId].players.map(id => g.players[id])
      .filter(p => p && !p.acad && !p.onLoan && !p.loanFrom).slice(0, 2).map(p => p.id)
  })
  ok(a != null && b != null, 'the squad has two men to open')

  await page.evaluate(id => window.rugbyStore.getState().go('player', id), a)
  await page.getByRole('button', { name: 'Open contract talks' }).click()
  await page.waitForTimeout(200)
  const open = await page.locator('h3', { hasText: 'Contract talks with' }).count()
  ok(open === 1, 'talks open on the first man')
  await page.click('.tab-bar button:has-text("Notes")')
  await page.waitForTimeout(200)

  // straight to the second man, with no other screen in between
  await page.evaluate(id => window.rugbyStore.getState().go('player', id), b)
  await page.waitForTimeout(400)
  const tab = (await page.locator('.tab-bar button.active').innerText()).trim()
  ok(tab === 'Profile', `the second man's page opens on Profile (it opened on "${tab}")`)
  // look on Profile whatever tab it opened on: talks live there
  await page.click('.tab-bar button:has-text("Profile")')
  await page.waitForTimeout(200)
  const still = await page.locator('h3', { hasText: 'Contract talks with' }).count()
  ok(still === 0, 'and no contract talks are open on it')
  ok(await page.getByRole('button', { name: 'Open contract talks' }).count() === 1, 'his own Open contract talks button is there')
  ok(errors.length === 0, `no page errors${errors.length ? `: ${errors[0]}` : ''}`)
} catch (e) {
  ok(false, `the harness threw: ${String(e).split('\n')[0].slice(0, 180)}`)
} finally {
  await browser.close().catch(() => {})
  server.stop()
}

done('PLAYER RESET', 'each player\'s page starts fresh, on Profile, with no talks carried over', { exit: true })
