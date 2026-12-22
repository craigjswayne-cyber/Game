// Quick visual review: capture key screens without the full E2E flow.
import { chromium } from 'playwright-core'
import { startPreview } from './lib/preview.mjs'
import { mkdirSync } from 'node:fs'
import { tapPast } from './lib/sheet.mjs'

const SHOTS = process.env.SHOTS_DIR || 'shots'
mkdirSync(SHOTS, { recursive: true })

const server = await startPreview(0, 2500)

const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM ?? '/opt/pw-browsers/chromium' })
const page = await browser.newPage({ viewport: { width: Number(process.env.W || 390), height: Number(process.env.H || 844) }, deviceScaleFactor: 2 })
const errors = []
page.on('pageerror', e => errors.push(String(e)))
const shot = (n) => page.screenshot({ path: `${SHOTS}/${n}.png` })

try {
  await page.goto(`${server.origin}/`)
  await page.waitForSelector('text=RUGBY', { timeout: 15000 })
  await shot('r1-title')
  await page.click('text=New Career')
  await page.waitForSelector('text=English Premier Division')
  await page.click('text=English Premier Division')
  await page.waitForSelector('.club-tile')
  await page.click('.tile >> text=Leicester')
  await page.waitForSelector('text=Star player')  // sentence case since 2.0.0
  await page.click('.action-bar >> text=Confirm')
  await page.fill('input[placeholder="e.g. A. Gaffer"]', 'Gaffer')
  await page.click('.action-bar >> text=Confirm')
  await page.click('text=/^Start career$/i') // sentence case since 2.0.0
  await page.waitForSelector('.tut-box', { timeout: 15000 })
  await page.click('.tut-close .btn')
  // 'Leicester', not 'Leicester Tigers': the club is Leicester RFC since the IP
  // rename, and the welcome story names it the way the save has it
  await page.waitForSelector('.continue-btn', { timeout: 15000 })
  await shot('r2-inbox')
  await page.click('.bottom-nav button[title="Team"]')
  await page.waitForSelector('.dtable')
  await page.click('.tab-bar >> text=Info')
  await page.waitForTimeout(300)
  await shot('r3-squad')
  await page.click('.dtable tbody tr >> nth=7')
  await page.waitForSelector('text=Set piece & contact')  // sentence case since 2.0.0
  await shot('r4-player')
  await page.click('.back-btn')
  await page.click('.bottom-nav >> text=Comps')
  await page.waitForSelector('.dtable')
  await shot('r5-tables')
  await page.click('text="Continue"')
  await page.waitForSelector('text=Kick off', { timeout: 15000 })  // sentence case since 2.0.0
  await shot('r6-preview')
  await page.click('text="Kick off"')  // sentence case since 2.0.0
  // the room's reaction before kick-off (2.0.0, release2 talkReact)
  await page.locator('.talk-heard .btn.gold').click({ timeout: 4000 }).catch(() => {})
  await page.waitForSelector('.scoreboard', { timeout: 15000 })
  await page.waitForTimeout(4500)
  await shot('r7-live')
  await page.click('.speed-controls [data-ctl=skip]')
  await page.waitForSelector('text=Start second half', { timeout: 15000 })  // sentence case since 2.0.0
  await shot('r8a-halftime')
  await tapPast(page, 'text="Start second half"')  // sentence case since 2.0.0
  await page.waitForTimeout(400)
  await page.click('.speed-controls [data-ctl=skip]')
  await page.waitForSelector('text=Play the final quarter', { timeout: 15000 })  // sentence case since 2.0.0
  await tapPast(page, 'text="Play the final quarter"')  // sentence case since 2.0.0
  await page.waitForTimeout(400)
  await page.click('.speed-controls [data-ctl=skip]')
  await page.waitForSelector('text=Continue to results', { timeout: 15000 })  // sentence case since 2.0.0
  await shot('r8-fulltime')

  // floodlit mode
  await page.click('text=Continue to results')  // sentence case since 2.0.0
  await page.waitForSelector('.news-item', { timeout: 15000 })
  // the switch is in Settings since 1.9.2 (it left the masthead)
  await page.click('.bottom-nav >> text=Manager')
  await page.click('text=Settings')
  await page.locator('.card:has(.row-ico) .btn.ghost.block').first().click()
  await page.click('.bottom-nav >> text=News')
  await page.waitForTimeout(400)
  await shot('n1-inbox-night')
  await page.click('.bottom-nav button[title="Team"]')
  await page.waitForTimeout(400)
  await page.click('.tab-bar >> text=Info')
  await page.waitForTimeout(300)
  await shot('n2-squad-night')
  await page.click('.dtable tbody tr >> nth=7')
  await page.waitForSelector('text=Set piece & contact')  // sentence case since 2.0.0
  await shot('n3-player-night')
  await page.click('.back-btn')
  await page.click('.bottom-nav >> text=Comps')
  await page.waitForTimeout(400)
  await shot('n4-tables-night')
  console.log('SHOTS DONE')
} catch (e) {
  await shot('r9-fail')
  console.error('FAIL', e.message)
  // QA-GATE-01 (1.6.5): a caught failure used to be followed by exit(0) in
  // finally, so the harness reported success. The failure sets the exit code
  // and finally exits WITH it.
  process.exitCode = 1
} finally {
  console.log('errors:', errors.length ? errors : 'none')
  if (errors.length) process.exitCode = 1
  await browser.close()
  server.stop()
  process.exit(process.exitCode ?? 0)
}
