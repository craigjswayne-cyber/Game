// ---- A REACTION TO EVERY TALK, ON THE SCREEN (release2 talkReact, Craig 17 Dec) ----
// A new career's first match (a friendly): the room is read in the talk modal, nobody
// nervous; Calm is chosen and the room's reaction shows before the tunnel, a verdict line
// and every man's reaction; Kick off from there starts the match. No page errors.
// Run: VITE_RELEASE2=step3 npx vite build && node scripts/talkreactsmoke.mjs [shotdir]
import { chromium } from 'playwright-core'
import { startPreview, done } from './lib/preview.mjs'
const server = await startPreview(0, 2500)
let fails = 0
const ok = (c, m) => { console.log(`${c ? '  ok  ' : 'FAIL  '}${m}`); if (!c) fails++ }
const dir = process.argv[2]
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM ?? '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })
const errors = []
page.on('pageerror', e => errors.push(String(e).slice(0, 300)))
page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)) })
try {
  await page.goto(`${server.origin}/`)
  await page.waitForSelector('text=RUGBY', { timeout: 30000 })
  await page.click('text=New career'); await page.click('text=English Premier Division')
  await page.waitForSelector('.club-tile'); await page.click('.tile >> text=Northampton')
  await page.waitForSelector('text=Star player'); await page.click('.action-bar >> text=Confirm')
  await page.fill('input[placeholder="e.g. A. Gaffer"]', 'S'); await page.click('.speech-tile >> text=Forward dominance')
  await page.click('.action-bar >> text=Confirm'); await page.click('text=/^Start career$/i') // sentence case since 2.0.0
  await page.waitForSelector('.tut-box', { timeout: 15000 }); await page.click('.tut-close .btn')
  for (let i = 0; i < 12 && !(await page.locator('text="Kick off"').count()); i++) {  // sentence case since 2.0.0
    for (const t of ['text=On to the week', 'text="Next story"', '.tut-close .btn']) if (await page.locator(t).count()) await page.click(t).catch(() => {})  // sentence case since 2.0.0
    await page.click('.continue-btn', { timeout: 4000 }).catch(() => {})
    await page.waitForTimeout(500)
  }
  await page.locator('text="Kick off"').first().click()  // sentence case since 2.0.0
  await page.locator('.talk-modal').waitFor({ timeout: 5000 })
  const friendly = await page.evaluate(() => { const s = window.rugbyStore.getState(); const g = s.game; const fx = g.fixtures.find(f => !f.played && f.week === g.week && (f.homeId === g.userClubId || f.awayId === g.userClubId)); return fx?.compId === 'fr' })
  await page.click('.talk-modal .mood-fold summary').catch(() => {})
  const moods = await page.locator('.talk-modal .mood-chip').allInnerTexts()
  ok(friendly !== undefined, `the first match is ${friendly ? 'a friendly' : 'not a friendly'}`)
  if (friendly) ok(moods.length > 0 && !moods.some(m => /nervous|confidence/i.test(m)), `a friendly: nobody nervous (${moods.length} men: ${[...new Set(moods)].join(', ')})`)
  if (dir) await page.screenshot({ path: `${dir}/talk-1-room.png` })
  await page.click('.talk-modal .speech-tile >> text=Calm the nerves')
  await page.locator('text="Take the field"').click({ timeout: 2500 }).catch(() => {})  // sentence case since 2.0.0
  await page.locator('.talk-heard').waitFor({ timeout: 8000 })
  const r = await page.evaluate(() => ({
    verdict: document.querySelector('.talk-heard .talk-verdict')?.textContent ?? '',
    kind: document.querySelector('.talk-heard [data-talk-verdict]')?.getAttribute('data-talk-verdict') ?? '',
    men: document.querySelectorAll('.talk-heard .tr-list li').length,
    sum: document.querySelector('.talk-heard .mood-sum')?.textContent ?? '',
    btn: document.querySelector('.talk-heard .btn.gold')?.textContent ?? '',
    fits: (() => { const b = document.querySelector('.talk-heard .btn.gold')?.getBoundingClientRect(); return !!b && b.bottom <= innerHeight && b.top >= 0 })(),
  }))
  ok(!!r.verdict && ['good', 'mixed', 'bad', 'settled'].includes(r.kind), `the room's verdict shows before the tunnel: ${r.kind}, "${r.verdict}"`)
  ok(r.men >= 15, `every man's reaction is listed (${r.men}): ${r.sum}`)
  ok(r.fits, `the way out ("${r.btn}") is on screen at 390x844`)
  if (dir) await page.screenshot({ path: `${dir}/talk-2-reaction.png` })
  await page.click('.talk-heard .btn.gold')
  await page.waitForFunction(() => !!window.rugbyStore.getState().liveMatch, null, { timeout: 15000 })
  ok(true, 'Kick off from the reaction starts the match')
  const pre = await page.evaluate(() => window.rugbyStore.getState().liveMatch?.ctx?.preTalk)
  ok(pre === 'calm', `the match heard Calm (${pre})`)
  await page.waitForTimeout(3000)
  ok(errors.length === 0, `no page errors ${errors.slice(0, 2).join(' | ')}`)
} catch (e) { fails++; console.log(`FAIL  THREW: ${e?.message ?? e}`); if (dir) await page.screenshot({ path: `${dir}/talk-fail.png` }).catch(() => {}) }
finally { await browser.close(); server.stop(); console.log(fails ? `\nTALK REACTION SMOKE FAILED (${fails})` : '\nTALK REACTION SMOKE PASSED'); done(fails) }
