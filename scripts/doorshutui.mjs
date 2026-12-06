// Probe: after the board refuses a building, the Infrastructure screen says
// the door is shut and its request buttons are off (1.9.21).
//
// A player on Discord: "I'm currently sat on 1.8 mil in the bank ... and the
// board isn't letting me upgrade the training field or any other amenities."
// A refusal closes the boardroom to every building request for eight weeks
// (requestFacility), and a request inside that window is pressing the board,
// which halves its confidence. The buttons used to look the same as before
// the refusal, so the second tap carried a price nobody had been shown.
//
// The walk, at 412 and 360: a refused request puts up the notice with the
// weeks left; every request button and the stand button are disabled; tapping
// one changes nothing, the board's confidence least of all; a building the
// chairman has granted keeps a live button; when the eight weeks are up the
// notice goes and the buttons come back.
//
// Run: npm run build && node scripts/doorshutui.mjs
import { chromium } from 'playwright-core'
import { done, startPreview } from './lib/preview.mjs'
import { writeSync } from 'node:fs'

const server = await startPreview(0, 2500)
const say = s => writeSync(1, s + '\n')
let fails = 0
const ok = (cond, what) => { say(`${cond ? '  ok  ' : 'FAIL  '}${what}`); if (!cond) fails++ }
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM ?? '/opt/pw-browsers/chromium' })

try {
  for (const width of [412, 360]) {
    const page = await browser.newPage({ viewport: { width, height: 915 } })
    page.setDefaultTimeout(8000)
    await page.addInitScript(() => { localStorage.setItem('rm-lang', 'en') })
    await page.goto(`${server.origin}/`)
    await page.waitForSelector('text=RUGBY', { timeout: 20000 })
    await page.evaluate(() => window.rugbyStore.getState().start('dings', 'Door'))
    await page.waitForTimeout(700)
    await page.locator('.tut-close .btn').click({ timeout: 4000 }).catch(() => {})
    const G = (fn, a) => page.evaluate(fn, a)
    const asks = () => page.locator('button', { hasText: 'Ask board' })
    const conf = () => G(() => { const g = window.rugbyStore.getState().game; return g.clubs[g.userClubId].boardConfidence })

    // a board that likes him well enough, and a bank that cannot find the share
    await G(() => { const S = window.rugbyStore.getState(); const g = S.game; const c = g.clubs[g.userClubId]; c.balance = 1000; c.boardConfidence = 60; g.boardGrant = []; g.boardGrace = 999_999; S.touch(); S.go('infra') })
    await asks().first().waitFor()
    const total = await asks().count()
    ok(await page.locator('[data-door-shut]').count() === 0, `${width}: before any refusal there is no notice`)
    ok(total >= 6 && await asks().evaluateAll(bs => bs.every(b => !b.disabled)), `${width}: and every request button is live (${total})`)

    await asks().first().click()
    await page.waitForSelector('[data-door-shut]')
    const note = (await page.locator('[data-door-shut]').innerText()).replace(/\s+/g, ' ')
    ok(/turned down/.test(note) && /about 8 weeks/.test(note), `${width}: the refusal puts up the notice with the weeks left ("${note}")`)
    ok(await page.locator('[data-door-shut-list]').isVisible(), `${width}: and says it again above the list, where the refusal landed`)
    ok(await asks().evaluateAll(bs => bs.every(b => b.disabled)), `${width}: every request button is off`)
    const stand = page.locator('button', { hasText: /Ask to expand|Expand/ })
    ok(await stand.count() === 0 || await stand.first().isDisabled(), `${width}: and so is the stand`)

    // a tap on a dead button is nothing: the board is not pressed
    const before = await conf()
    await asks().nth(1).click({ force: true }).catch(() => {})
    await page.waitForTimeout(200)
    const strikes = await G(() => window.rugbyStore.getState().game.boardAsks?.capital?.strikes ?? 0)
    ok(await conf() === before && strikes === 0, `${width}: tapping one presses nobody (confidence ${before} to ${await conf()}, ${strikes} strikes)`)
    ok(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth) <= 0, `${width}: the screen is no wider than the phone`)

    // a building the chairman already granted is not a request
    await G(() => { const S = window.rugbyStore.getState(); S.game.boardGrant = ['gym']; S.touch() })
    await page.waitForTimeout(200)
    const live = await asks().evaluateAll(bs => bs.filter(b => !b.disabled).length)
    ok(live === 1 && !(await page.locator('#fac-gym button').first().isDisabled()), `${width}: a granted building keeps its button (${live} live)`)

    // one week left reads as one week
    await G(() => { const S = window.rugbyStore.getState(); const g = S.game; g.boardGrant = []; g.week += 7; S.touch() })
    await page.waitForTimeout(200)
    const one = (await page.locator('[data-door-shut]').innerText()).replace(/\s+/g, ' ')
    ok(/about 1 week\./.test(one), `${width}: with a week to go it says one week ("${one.slice(-40)}")`)

    // and when the eight weeks are up the door opens
    await G(() => { const S = window.rugbyStore.getState(); S.game.week += 1; S.touch() })
    await page.waitForTimeout(200)
    ok(await page.locator('[data-door-shut], [data-door-shut-list]').count() === 0 && await asks().evaluateAll(bs => bs.every(b => !b.disabled)), `${width}: after eight weeks the notice goes and the buttons come back`)
    await page.close()
  }
} catch (e) {
  say('FAIL  ' + String(e).slice(0, 400)); fails++
}
await browser.close()
server.stop()
say(fails ? `DOOR SHUT UI FAILED (${fails})` : 'DOOR SHUT UI PASSED: a refused building request says when the board will listen again, and nothing can be pressed before then')
done(fails)
