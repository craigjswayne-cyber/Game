// Infrastructure screen shots: the estate seen from above at a small, a mid and
// a big club, and a tapped building, at phone size (384x832 by default).
//
// Run with a dev server already up:
//   INFRA_URL=http://127.0.0.1:7977 node scripts/infrashots.mjs /tmp/infra-after
// Options (environment): INFRA_W, INFRA_H (viewport), INFRA_LANG (en, fr, es, it, ja, af),
// INFRA_DAY=1 (day mode), INFRA_SKIN (midnight, heritage, stealth), INFRA_CLASS=skin-tour,
// INFRA_LITE=1 (lite mode). Motion is off under automation (world/device.ts).
// Prints console errors; exit code 1 when there are any.
import { chromium } from 'playwright-core'
import { mkdirSync, writeSync } from 'node:fs'

const say = s => writeSync(1, s + '\n')
const BASE = process.env.INFRA_URL ?? 'http://127.0.0.1:7977'
const OUT = process.argv[2] ?? '/tmp/infra-shots'
const W = Number(process.env.INFRA_W ?? 384), H = Number(process.env.INFRA_H ?? 832)
const LANG = process.env.INFRA_LANG ?? 'en'
mkdirSync(OUT, { recursive: true })

const browser = await chromium.launch({
  executablePath: '/usr/bin/google-chrome', headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-first-run'],
})
const errors = []
try {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1, locale: 'en-GB' })
  page.setDefaultTimeout(15000)
  page.on('pageerror', e => errors.push(String(e).split('\n')[0].slice(0, 200)))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)) })
  await page.addInitScript(([lang, day, skin, motion, lite]) => {
    let a = 20261206
    Math.random = () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
    localStorage.setItem('rm-night', day ? '0' : '1'); localStorage.setItem('rm-lang', 'en')
    if (skin) localStorage.setItem('rm-skin', skin)
    if (motion === '0') localStorage.setItem('rm-motion', 'off')
    if (lite) localStorage.setItem('rm-lite', '1')
  }, [LANG, process.env.INFRA_DAY === '1', process.env.INFRA_SKIN ?? '', process.env.INFRA_MOTION ?? '', process.env.INFRA_LITE === '1'])
  const pause = ms => page.waitForTimeout(ms)
  const store = (fn, arg) => page.evaluate(fn, arg)

  await page.goto(`${BASE}/`)
  await page.waitForSelector('text=RUGBY', { timeout: 60000 })
  await pause(600)
  await page.click('text=New career')
  await page.click('text=English Premier Division')
  await page.waitForSelector('.club-tile')
  await page.click('.tile >> text=Northampton')
  await page.waitForSelector('text=Star player')
  await page.click('.action-bar >> text=Confirm')
  await page.fill('input[placeholder="e.g. A. Gaffer"]', 'Infra Gaffer')
  await page.click('.speech-tile >> text=Forward dominance')
  await page.click('.action-bar >> text=Confirm')
  await page.click('text="Start career"')
  await page.waitForSelector('.tut-box', { timeout: 30000 })
  await page.click('.tut-close .btn')
  await page.waitForSelector('.bottom-nav')
  await pause(800)
  for (let i = 0; i < 3 && await page.locator('.modal-veil, .intro, .fb-veil, .pro-veil').count(); i++) {
    await page.keyboard.press('Escape'); await pause(200)
    if (await page.locator('.modal-veil').count()) { await page.mouse.click(4, 4); await pause(200) }
  }
  if (LANG !== 'en') await store(l => window.rugbyStore.getState().setLang?.(l), LANG)
  // INFRA_CLASS=skin-tour: wear the tour's red without setting up a tour job (kept on through re-renders)
  if (process.env.INFRA_CLASS) await page.evaluate(c => {
    const keep = () => { const a = document.querySelector('.app'); if (a && !a.classList.contains(c)) a.classList.add(c) }
    keep(); new MutationObserver(keep).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'] })
  }, process.env.INFRA_CLASS)

  const setClub = (cap, fac) => store(([c, f]) => {
    const s = window.rugbyStore.getState(); const g = s.game; const club = g.clubs[g.userClubId]
    club.capacity = c; club.facilities = { ...club.facilities, ...f }
    g.facilityBuild = null; g.stadiumBuild = null
    s.touch()
  }, [cap, fac])
  const shot = async (name, full = false) => {
    await pause(2600)
    await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: full })
    say(`  ${OUT}/${name}.png`)
  }
  await store(() => window.rugbyStore.getState().go('infra'))
  await page.waitForSelector('.content')
  await shot('00-as-started')

  const CLUBS = {
    small: [2_000, { pitch: 1, gym: 1, recovery: 0, paddock: 1, kicking: 0, briefing: 0, academy: 1, shop: 0, hospitality: 0 }],
    mid: [9_500, { pitch: 3, gym: 3, recovery: 2, paddock: 3, kicking: 2, briefing: 2, academy: 2, shop: 2, hospitality: 2 }],
    big: [34_000, { pitch: 5, gym: 5, recovery: 5, paddock: 5, kicking: 4, briefing: 4, academy: 5, shop: 5, hospitality: 4 }],
  }
  for (const [name, [cap, fac]] of Object.entries(CLUBS)) {
    await setClub(cap, fac)
    await page.evaluate(() => { window.scrollTo(0, 0); document.querySelector('.content')?.scrollTo(0, 0) })
    await shot(`01-${name}`)
  }
  // a tapped building (the mid club's gym), when the view offers a way to find one
  await setClub(...CLUBS.mid)
  await page.evaluate(() => { window.scrollTo(0, 0); document.querySelector('.content')?.scrollTo(0, 0) })
  await pause(2600)
  const pt = await page.evaluate(() => {
    const v = window.__estate; const c = document.querySelector('.gv-canvas')
    if (!v?.centre || !c) return null
    const p = v.centre('gym'); const r = c.getBoundingClientRect()
    return p ? { x: r.left + p[0], y: r.top + p[1] } : null
  })
  if (pt) { await page.mouse.click(pt.x, pt.y); await shot('02-tapped-gym') }
  else {
    const c = await page.locator('.gv-canvas').boundingBox()
    if (c) { await page.mouse.click(c.x + c.width * 0.3, c.y + c.height * 0.5); await shot('02-tapped') }
  }
  await shot('03-tapped-full', true)
  // the filter row: fitness lights the gym and the recovery wing
  await page.locator('.inf-filter button').nth(2).click().catch(() => {})
  await page.evaluate(() => document.querySelector('.content')?.scrollTo(0, 0))
  await shot('04-filter-fitness')
  // a row in the list picks its building and goes back up to the picture
  await page.locator('.inf-filter button').nth(0).click().catch(() => {})
  await page.locator('#fac-academy .inf-rowpick').click().catch(() => {})
  await shot('05-row-academy')
  // the board's answer in the panel
  await page.locator('#inf-panel .btn.gold').click().catch(() => {})
  await shot('06-asked')
  // the style chooser still opens
  await page.locator('.gv-style').click().catch(() => {})
  await shot('07-style')
  await page.locator('.gv-sheet .btn.ghost').click().catch(() => {})
  await page.locator('.tab-bar button').nth(1).click().catch(() => {})
  await shot('08-league')
} finally {
  await browser.close()
}
if (errors.length) { say(`console errors (${errors.length}):`); for (const e of [...new Set(errors)]) say('  ' + e) } else say('no console errors')
process.exit(errors.length ? 1 : 0)
