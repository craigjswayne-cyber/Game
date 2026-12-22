// ---- THE PRESSURE NEEDLE STAYS ON THE PHONE ----
//
// Release audit, 1.7.1 (pass 4, every screen at the real dimensions). The
// scoreboard's pressure needle rides a .momo-track that is the whole bar wide
// and slides by translateX - on the compositor, which motionprobe holds it to.
// Nothing clipped the track, so as momentum swung towards one side the track's
// box ran up to 94% of a bar-width past the bar and out past the edge of the
// screen: the live match page grew to 451px on a 412px phone and could be
// dragged sideways mid-match. It came and went with the momentum, which is why
// no screenshot-at-a-moment harness ever caught it.
//
// This forces momentum to both extremes and measures the page each time.
//
// Run: node scripts/pressureprobe.mjs   (needs a fresh npm run build)
import { chromium } from 'playwright-core'
import { writeSync } from 'node:fs'
import { startPreview } from './lib/preview.mjs'
import { ok, done } from './lib/probe.mjs'

const server = await startPreview(0, 3000)
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM ?? '/opt/pw-browsers/chromium' })
try {
  for (const [w, h] of [[412, 915], [360, 740], [768, 1024]]) {
    const page = await browser.newPage({ viewport: { width: w, height: h } })
    await page.addInitScript(() => localStorage.setItem('rm-night', '1'))
    await page.goto(`${server.origin}/`)
    await page.waitForSelector('text=RUGBY', { timeout: 20000 })
    await page.click('text=New Career'); await page.click('text=English Premier Division'); await page.waitForSelector('.club-tile')
    await page.click('.tile >> text=Northampton'); await page.waitForSelector('text=Star player'); await page.click('.action-bar >> text=Confirm')  // sentence case since 2.0.0
    await page.fill('input[placeholder="e.g. A. Gaffer"]', 'Pressure'); await page.click('.speech-tile >> text=Forward dominance'); await page.click('.action-bar >> text=Confirm')  // sentence case since 2.0.0
    await page.click('text=/^Start career$/i'); await page.waitForSelector('.tut-box', { timeout: 20000 }); await page.click('.tut-close .btn') // sentence case since 2.0.0
    for (let t = 0; t < 10 && !(await page.locator('text="Kick off"').count()); t++) { await page.click('.continue-btn'); await page.waitForTimeout(400) }  // sentence case since 2.0.0
    await page.locator('text="Kick off"').first().click(); await page.click('.talk-modal .speech-tile >> nth=0'); await page.locator('.talk-heard .btn.gold').click({ timeout: 1500 }).catch(() => {})  // sentence case since 2.0.0
    try { await page.locator('text="Take the field"').waitFor({ timeout: 2500 }); await page.click('text="Take the field"'); await page.locator('.talk-heard .btn.gold').click({ timeout: 1500 }).catch(() => {}) } catch {}  // sentence case since 2.0.0
    await page.waitForSelector('.momo-track', { timeout: 20000 })
    for (const momo of [1, -1]) {
      const sw = await page.evaluate(async (m) => {
        const S = window.rugbyStore.getState()
        S.matchCursor(S.liveMatch.cursor, false)
        S.liveMatch.ctx.momo = m
        S.touch()
        await new Promise(r => setTimeout(r, 1200))     // the track's own transition
        return document.documentElement.scrollWidth
      }, momo)
      ok(sw <= w, `${w}x${h}, momentum ${momo > 0 ? 'all home' : 'all away'}: the page is ${sw}px on a ${w}px screen`)
    }
    await page.close()
  }
} catch (e) {
  ok(false, `the harness threw: ${String(e).split('\n')[0].slice(0, 200)}`)
} finally {
  await browser.close().catch(() => {})
  server.stop()
}
done('PRESSURE PROBE', 'the needle swings inside the bar, and the page never scrolls sideways', { exit: true })
