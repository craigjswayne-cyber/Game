// ---- EVERY SETTING IS REMEMBERED (2.0.0, Craig 16 Dec 08:21) ----
//
// "Make sure if someone selects a setting in the settings menu it remembers each
// time a game is played." Every in-match setting (commentary speed, what the ticker
// stops for, highlights, sound and buzz, large commentary, the match screen) and the
// Settings screen's own (lighter graphics, reduce motion, haptics, floodlights, the
// opening titles) are this device's (localStorage), so each must survive:
//   the next match, a reload of the app, and another career.
// Walked as a thumb walks it: the choices are made in the 3D match's gear sheet and
// on the Settings screen, then the next match's sheet and the Settings screen are
// read back after each step. Then the classic screen is chosen, and its own sheet
// must show the same choices in the next match.
//
// Run: VITE_RELEASE2=step3 npx vite build && node scripts/settingspersist.mjs [shotDir]
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
import { startPreview, done } from './lib/preview.mjs'

const SHOTS = process.argv[2] ?? null
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
const server = process.env.ORIGIN ? { origin: process.env.ORIGIN, stop() {} } : await startPreview(0, 2500)
let fails = 0
const ok = (c, m) => { console.log(`${c ? '  ok  ' : 'FAIL  '}${m}`); if (!c) fails++ }
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM ?? '/usr/bin/google-chrome', args: GL })
const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
const errors = []
page.on('pageerror', e => errors.push(String(e).slice(0, 300)))
const shot = async n => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${n}.png` }) }
const Q = '?match=3d&m3dspeed=6'

async function career(club, name) {
  await page.waitForSelector('text=RUGBY', { timeout: 30000 })
  await page.evaluate(([c, n]) => window.rugbyStore.getState().start(c, n), [club, name])
  await page.waitForTimeout(800)
  if (await page.locator('.tut-close .btn').count()) await page.click('.tut-close .btn').catch(() => {})
}
async function toKickOff() {
  for (let tap = 0; tap < 80; tap++) {
    if (await page.locator('text=/^Kick off$/i').count()) break
    await page.evaluate(() => { const g = window.rugbyStore.getState().game; for (const n of g.news) n.read = true; for (const q of g.press) q.answered = true })
    for (const t of ['button:text-is("Reject")', '.continue-btn', 'text=Get On With The Week', 'text=On to the week', 'text=/^Next story$/i', 'text=/^Continue$/i'])
      if (await page.locator(t).count()) { await page.locator(t).first().click({ timeout: 2000 }).catch(() => {}); break }
    await page.waitForTimeout(400)
  }
  await page.locator('text=/^Kick off$/i').first().click()
  await page.locator('.talk-modal').waitFor({ timeout: 8000 }); await page.click('.talk-modal .speech-tile >> nth=0'); await page.locator('.talk-heard .btn.gold').click({ timeout: 1500 }).catch(() => {})
  try { await page.locator('text=/^Take the field$/i').waitFor({ timeout: 2500 }); await page.click('text=/^Take the field$/i') } catch { /* straight on */ }
  if (await page.locator('text=Fix it & take the field').count()) await page.click('text=Fix it & take the field')
  // the room's reaction to the talk (release2 talkReact) waits for its Kick off, whenever it shows
  for (let i = 0; i < 40 && !(await page.locator('[data-m3d], .speed-controls').count()); i++) {
    if (await page.locator('.talk-heard .btn.gold').count()) await page.locator('.talk-heard .btn.gold').click({ timeout: 2000 }).catch(() => {})
    await page.waitForTimeout(250)
  }
}
/** the gear sheet, on either screen: which choice is lit in each row, and each switch */
async function openGear() {
  if (await page.locator('[data-m3d]').count()) {
    for (let i = 0; i < 100; i++) { if (await page.evaluate(() => window.__match3d?.mode() === 'story' && !window.__match3d.busy())) break; await page.waitForTimeout(200) }
    await page.evaluate(() => document.querySelector('[data-m3d]').shadowRoot.querySelector('[data-act="settings"]').click())
  } else await page.click('[data-ctl="settings"]')
  await page.waitForSelector('.settings-sheet', { timeout: 8000 })
  await page.waitForTimeout(300)
}
const readGear = () => page.evaluate(() => {
  const sh = document.querySelector('.settings-sheet')
  return {
    lit: [...sh.querySelectorAll('.ms-seg .btn.gold')].map(b => b.textContent.trim()),
    switches: [...sh.querySelectorAll('[role="switch"]')].map(b => `${b.querySelector('.toggle-label')?.textContent.trim()}=${b.getAttribute('aria-checked')}`),
  }
})
const closeGear = () => page.locator('.settings-sheet button.block').click()
const readSettings = async () => {
  await page.evaluate(() => window.rugbyStore.getState().go('settings'))
  await page.waitForSelector('[data-set="lite"]', { timeout: 8000 })
  return page.evaluate(() => ({
    lite: document.querySelector('[data-set="lite"] [aria-checked="true"]')?.getAttribute('data-lite-opt'),
    still: document.querySelector('[data-set="motion"] [role="switch"]')?.getAttribute('aria-checked'),
    switches: [...document.querySelectorAll('[role="switch"]')].map(b => `${b.querySelector('.toggle-label')?.textContent.trim()}=${b.getAttribute('aria-checked')}`),
    night: window.rugbyStore.getState().night,
  }))
}
const leaveMatch = async () => {
  // a reload mid-match plays it out and lands on Home (store resumeLiveMatch)
  await page.reload(); await page.waitForTimeout(3000)
}

try {
  await page.goto(`${server.origin}/${Q}`)
  await career('northampton', 'Persist One')

  // ---- the Settings screen ----
  await page.evaluate(() => window.rugbyStore.getState().go('settings'))
  await page.waitForSelector('[data-set="lite"]')
  const before = await readSettings()
  await page.click('[data-lite-opt="on"]')
  await page.click('[data-set="motion"] [role="switch"]')
  // by the switch's own name: Sound's description also says "opening titles"
  const flip = async label => page.locator('[role="switch"]', { has: page.locator('.toggle-label', { hasText: label }) }).first().click()
  await flip('Haptics')
  await flip('Opening titles').catch(() => {})
  await page.locator('button', { hasText: /^(Daylight|Floodlights on)$/ }).first().click().catch(() => {})
  const chosenSettings = await readSettings()
  ok(chosenSettings.lite === 'on' && chosenSettings.still !== before.still && chosenSettings.night !== before.night, `Settings chosen: lighter graphics on, reduce motion and floodlights flipped (${JSON.stringify(chosenSettings)})`)

  // ---- the gear sheet in the first match ----
  await toKickOff()
  await page.waitForSelector('[data-m3d]', { timeout: 30000 })
  await openGear()
  await page.click('[data-speed="2"]')
  await page.click('[data-ticker="highlights"]')
  await page.click('[data-hl="extended"]')
  await page.locator('.settings-sheet [role="switch"]', { hasText: 'Sound and buzz' }).click()
  await page.locator('.settings-sheet [role="switch"]', { hasText: 'Large commentary' }).click()
  await page.waitForTimeout(300)
  const chosen = await readGear()
  await shot('settings-chosen')
  ok(chosen.lit.length === 4 && chosen.switches.every(s => s.endsWith('=false')), `the gear sheet's choices made (${JSON.stringify(chosen)})`)
  await closeGear()

  // ---- the next match ----
  await leaveMatch()
  await toKickOff()
  await page.waitForSelector('[data-m3d]', { timeout: 30000 })
  await openGear()
  const next = await readGear()
  ok(JSON.stringify(next) === JSON.stringify(chosen), `the next match opens with every choice kept (${JSON.stringify(next)})`)
  ok(await page.evaluate(() => window.rugbyStore.getState().liveMatch.mode) === 'highlights', 'and the ticker plays big moments only from the first line')
  await shot('settings-next-match')
  await closeGear()

  // ---- a reload ----
  await leaveMatch()
  const afterReload = await readSettings()
  // Settings' Sound and the match's "Sound and buzz" are one switch (2.0.3),
  // and it was turned off on the gear sheet
  const kept = { ...chosenSettings, switches: chosenSettings.switches.map(s => s.replace('Sound=true', 'Sound=false')) }
  ok(JSON.stringify(afterReload) === JSON.stringify(kept), `after a reload the Settings screen is as chosen (${JSON.stringify(afterReload)})`)
  await shot('settings-after-reload')

  // ---- another career ----
  await page.evaluate(() => window.rugbyStore.getState().start('bath', 'Persist Two'))
  await page.waitForTimeout(800)
  if (await page.locator('.tut-close .btn').count()) await page.click('.tut-close .btn').catch(() => {})
  const otherSave = await readSettings()
  ok(JSON.stringify(otherSave) === JSON.stringify(kept), `another career keeps the Settings screen's choices (${JSON.stringify(otherSave)})`)
  await toKickOff()
  await page.waitForSelector('[data-m3d]', { timeout: 30000 })
  await openGear()
  const other = await readGear()
  ok(JSON.stringify(other) === JSON.stringify(chosen), `and its first match opens with every match choice kept (${JSON.stringify(other)})`)

  // ---- the classic screen, chosen in the gear, kept for the next match ----
  await page.click('[data-screen="classic"]')
  await page.waitForTimeout(1500)
  // (from here without ?match=3d, which chooses the ground for the page whatever is kept)
  await page.goto(`${server.origin}/?m3dspeed=6`); await page.waitForTimeout(3000)
  await toKickOff()
  await page.waitForSelector('.speed-controls', { timeout: 30000 })
  ok(await page.locator('[data-m3d]').count() === 0, 'the classic screen, chosen last match, is the screen this match')
  await openGear()
  const classic = await readGear()
  const want = chosen.lit.map(x => x === 'The ground' ? 'Classic' : x)
  ok(JSON.stringify(classic.lit) === JSON.stringify(want) && JSON.stringify(classic.switches) === JSON.stringify(chosen.switches), `its sheet shows the same choices (${JSON.stringify(classic)})`)
  await shot('settings-classic')
  ok(errors.length === 0, `no page errors ${errors.slice(0, 2).join(' | ')}`)
} catch (e) {
  fails++; console.log(`FAIL  THREW: ${e?.message ?? e}`)
} finally {
  await browser.close(); server.stop()
  console.log(fails ? `\nSETTINGS PERSIST FAILED (${fails})` : '\nSETTINGS PERSIST PASSED: every setting is kept across matches, reloads and careers')
  done(fails)
}
