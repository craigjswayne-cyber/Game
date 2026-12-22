// ---- THE STEP 2 BUILD, SMOKED (2.0.0, Craig 15 Dec) ----
// Infrastructure on the step 2 build: the 3D grounds draw (a canvas, not the campus
// map), the facility detail shows (the ground's stage, the next rung), no page errors.
// (A full match on the ground: scripts/step2shots.mjs on the same build.)
// Run: VITE_RELEASE2=step2 npx vite build && node scripts/step2smoke.mjs [shot.png]
import { chromium } from 'playwright-core'
import { startPreview, done } from './lib/preview.mjs'
const server = await startPreview(0, 2500)
let fails = 0
const ok = (c, m) => { console.log(`${c ? '  ok  ' : 'FAIL  '}${m}`); if (!c) fails++ }
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM ?? '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const page = await browser.newPage({ viewport: { width: 412, height: 915 } })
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
  await page.evaluate(() => window.rugbyStore.getState().go('infra'))
  await page.waitForTimeout(9000)
  const s = await page.evaluate(() => ({
    canvas: !!document.querySelector('.content canvas, main canvas'), campus: !!document.querySelector('.campus, .campus-map, [data-campus]'),
    word: document.querySelector('[data-ground-word]')?.textContent ?? '', next: document.querySelectorAll('[data-next-level]').length,
  }))
  ok(s.canvas, 'Infrastructure: the 3D grounds are drawn')
  ok(!!s.word, `Infrastructure: the ground's stage (${s.word})`)
  ok(s.next > 0, `Infrastructure: the next rung on the cards (${s.next})`)
  if (process.argv[2]) await page.screenshot({ path: process.argv[2] })
  ok(errors.length === 0, `no page errors ${errors.slice(0, 2).join(' | ')}`)
} catch (e) { fails++; console.log(`FAIL  THREW: ${e?.message ?? e}`) }
finally { await browser.close(); server.stop(); console.log(fails ? `\nSTEP 2 SMOKE FAILED (${fails})` : '\nSTEP 2 SMOKE PASSED'); done(fails) }
