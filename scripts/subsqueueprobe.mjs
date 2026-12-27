// Probe (2.0.3, release2 subsQueued): the bench opens the moment it is asked
// for, the change waits, it can be taken back, and it goes on later. One bench
// man to a full-width row. Both match screens, 390x844.
//
// Run: npm run build && node scripts/subsqueueprobe.mjs   (SHOTS=dir keeps pictures)
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
import { startPreview, done } from './lib/preview.mjs'
import { toKickOff, takeField } from './lib/kickoff.mjs'

const SHOTS = process.env.SHOTS
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
let fails = 0
const ok = (c, what) => { console.log(`${c ? '  ok  ' : 'FAIL  '}${what}`); if (!c) fails++ }
const server = await startPreview(0, 3000)
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM ?? '/opt/pw-browsers/chromium' })
const live = page => page.evaluate(() => {
  const l = window.rugbyStore.getState().liveMatch
  if (!l) return null
  const { ctx } = l
  return { queue: ctx.subQueue?.map(q => q.inId) ?? [], used: ctx.subsUsed, seg: ctx.seg, tick: ctx.tick,
    on: ctx.events.filter(e => e.k === 'comm.subFromBench' && e.teamId === ctx.userSideId).map(e => e.playerId) }
})
const shot = (page, n) => SHOTS && page.screenshot({ path: `${SHOTS}/${n}.png` })

try {
  for (const screen of ['3d', 'classic']) {
    console.log(`--- the ${screen} match screen`)
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, locale: 'en-GB' })
    page.setDefaultTimeout(30000)
    await toKickOff(page, `${server.origin}/?match=${screen}&m3dspeed=1`)
    await takeField(page)
    const squad = page.locator('[data-act=squad], [data-ctl=squad]').first()
    const sheet = page.locator('.tl:not([hidden]) [data-bench-col], .squad-sheet')
    await squad.waitFor()
    await page.waitForTimeout(4000)

    // ask for the bench until the ball is not dead at a set piece, then change
    let queued = null
    const answer = async () => {
      for (const sel of ['[data-pen=posts]', '[data-act=go]', 'button:has-text("Take the points")']) {
        const b = page.locator(sel).first()
        if (await b.isVisible().catch(() => false)) await b.click({ timeout: 1000 }).catch(() => {})
      }
    }
    for (let tries = 0; tries < 30 && !queued; tries++) {
      await answer()
      // on a slow runner a sheet of the match's own (injury, half time) can be
      // over the button: answer it and try again
      if (!(await squad.click({ timeout: 3000 }).then(() => true, () => false))) {
        const gold = page.locator('.modal-veil .btn.gold:enabled').first()
        if (await gold.isVisible().catch(() => false)) await gold.click({ timeout: 1000 }).catch(() => {})
        continue
      }
      await sheet.first().waitFor({ timeout: 2500 }).catch(() => {})
      if (!tries) ok(await sheet.count() > 0, 'the bench opens at the first tap, in play')
      if (!(await sheet.count())) break
      // the last of the pack on the list off, the first man who can on
      await page.locator(screen === '3d' ? '[data-xv]:not([disabled])' : '.sheet-col >> nth=0 >> button.sheet-row:not([disabled])').nth(7).click()
      const bench = page.locator(screen === '3d' ? '[data-bench]:not([disabled])' : 'button[data-bench]:not([disabled])').first()
      const box = await bench.boundingBox()
      await bench.click()
      const s = await live(page)
      if (s.queue.length) {
        queued = s.queue[0]
        ok(box.width > 300 && box.height >= 44, `a bench row is full width and tappable (${Math.round(box.width)}x${Math.round(box.height)})`)
        ok(await page.locator('[data-queued]').count() === 1, 'the sheet shows what is waiting')
        await page.locator('[data-queued]').scrollIntoViewIfNeeded()
        await shot(page, `${screen}-queued`)
        await page.locator('[data-bench]').first().scrollIntoViewIfNeeded()
        await page.locator('[data-bench]').last().scrollIntoViewIfNeeded()
        await shot(page, `${screen}-bench`)
        await page.locator('[data-unq]').first().click()
        ok((await live(page)).queue.length === 0 && await page.locator('[data-queued]').count() === 0, 'and Cancel takes it back')
        // and ask for it again, to see it through
        await page.locator(screen === '3d' ? '[data-xv]:not([disabled])' : '.sheet-col >> nth=0 >> button.sheet-row:not([disabled])').nth(7).click()
        await page.locator(screen === '3d' ? '[data-bench]:not([disabled])' : 'button[data-bench]:not([disabled])').first().click()
        queued = (await live(page)).queue[0]
      }
      await page.locator(screen === '3d' ? '.tl [data-act=done]' : '.squad-sheet .btn.gold').click()
      if (!queued) await page.waitForTimeout(2500)
    }
    ok(!!queued, 'a change was left waiting')
    await page.waitForTimeout(250)
    await shot(page, `${screen}-waiting`)
    for (let i = 0; i < 160 && queued; i++) {
      const s = await live(page)
      if (s.on.includes(queued)) break
      await answer()
      await page.waitForTimeout(500)
    }
    ok((await live(page)).on.includes(queued), 'and he came on as play went on')
    await page.close()
  }
} catch (e) { console.log('PROBE THREW ' + String(e).slice(0, 600)); fails++ }
console.log(fails ? `SUBS QUEUE PROBE FAILED (${fails})` : 'SUBS QUEUE PROBE PASSED')
await browser.close()
server.stop?.()
done(fails)
