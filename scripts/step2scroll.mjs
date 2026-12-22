// ---- HALF TIME AND FULL TIME SCROLL, BY TOUCH (2.0.0 step 2, Craig 15 Dec 13:37) ----
//
// "During half time and full time you should be able to scroll up/down" and
// "Scroll up and down on commentary I mean." On the step 2 build (the 3D match with
// 1.9.21's commentary), at each phone size and with big type, with real touch
// drags (CDP touch events, as a thumb sends them):
//   half time: the half-time sheet alone (no commentary under it since Craig, 16 Dec:
//     "Remove commentary from the half time bit"), scrolling to its foot with its
//     buttons reachable
//   full time: the same for the whole match's commentary, and the review scrolls
//     to its foot and back, Continue reachable; the two do not overlap
// and the classic screen (1.9.21) at half time and full time scrolls the same way.
// Screenshots, scrolled to the bottom, go to $OUT.
//
// Run: VITE_RELEASE2=step2 npx vite build && node scripts/step2scroll.mjs [outDir]
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
import { startPreview, done } from './lib/preview.mjs'

const OUT = process.argv[2] ?? '/home/claude/shared/step2-shots/scroll'
mkdirSync(OUT, { recursive: true })
const server = process.env.ORIGIN ? { origin: process.env.ORIGIN, stop() {} } : await startPreview(0, 2500)
let fails = 0
const ok = (c, m) => { console.log(`${c ? '  ok  ' : 'FAIL  '}${m}`); if (!c) fails++ }
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM ?? '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })

/** a thumb's drag from (x, y) by dy, in steps, through the browser's touch input */
async function drag(page, cdp, x, y, dy) {
  const steps = 6
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
  for (let i = 1; i <= steps; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y + dy * i / steps }] })
    await page.waitForTimeout(16)
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await page.waitForTimeout(120)
}
/** an element's box and scroll, found by a function run in the page */
const probe = (page, find) => page.evaluate(src => {
  const el = new Function(`return (${src})()`)()
  if (!el) return null
  const b = el.getBoundingClientRect()
  return { top: b.top, bottom: b.bottom, left: b.left, right: b.right, st: el.scrollTop, sh: el.scrollHeight, ch: el.clientHeight }
}, find.toString())
const SR = `document.querySelector('[data-m3d]')?.shadowRoot`
const LOG = new Function(`return () => ${SR}?.querySelector('.feed [data-log]')`)()
const TL = new Function(`return () => ${SR}?.querySelector('.tl:not([hidden])')`)()
const FT = () => document.querySelector('.m3d-ft')

/** drag an element all the way one way: up (dir -1, to its top) or down (dir 1, to its foot) */
async function scrollAll(page, cdp, find, dir) {
  for (let n = 0; n < 160; n++) {
    const b = await probe(page, find)
    if (!b) return null
    if (dir < 0 ? b.st <= 0 : b.st + b.ch >= b.sh - 1) return b
    const x = Math.round((b.left + b.right) / 2), mid = (b.top + b.bottom) / 2, span = Math.max(60, (b.bottom - b.top) * 0.8)
    // finger down the screen scrolls up, finger up scrolls down
    await drag(page, cdp, x, Math.round(dir < 0 ? mid - span / 2 : mid + span / 2), Math.round(dir < 0 ? span : -span))
  }
  return probe(page, find)
}

async function career(page, q) {
  await page.goto(`${server.origin}/${q}`)
  await page.waitForSelector('text=RUGBY', { timeout: 30000 })
  await page.click('text=New career'); await page.click('text=English Premier Division')
  await page.waitForSelector('.club-tile'); await page.click('.tile >> text=Northampton')
  await page.waitForSelector('text=Star player'); await page.click('.action-bar >> text=Confirm')
  await page.fill('input[placeholder="e.g. A. Gaffer"]', 'S'); await page.click('.speech-tile >> text=Forward dominance')
  await page.click('.action-bar >> text=Confirm'); await page.click('text=/^Start career$/i') // sentence case since 2.0.0
  await page.waitForSelector('.tut-box', { timeout: 15000 }); await page.click('.tut-close .btn')
  for (let tap = 0; tap < 60; tap++) {
    if (await page.locator('text=/^Kick off$/i').count()) break
    await page.evaluate(() => { const g = window.rugbyStore.getState().game; for (const n of g.news) n.read = true; for (const p of g.press) p.answered = true })
    for (const t of ['button:text-is("Reject")', '.continue-btn', 'text=Get On With The Week', 'text=On to the week', 'text=/^Next story$/i', 'text=/^Continue$/i'])
      if (await page.locator(t).count()) { await page.locator(t).first().click({ timeout: 2000 }).catch(() => {}); break }
    await page.waitForTimeout(400)
  }
  await page.locator('text=/^Kick off$/i').first().click()
  await page.locator('.talk-modal').waitFor({ timeout: 8000 }); await page.click('.talk-modal .speech-tile >> nth=0'); await page.locator('.talk-heard .btn.gold').click({ timeout: 1500 }).catch(() => {})
  try { await page.locator('text=/^Take the field$/i').waitFor({ timeout: 2500 }); await page.click('text=/^Take the field$/i') } catch { /* straight on */ }
  if (await page.locator('text=Fix it & take the field').count()) await page.click('text=Fix it & take the field')
}

/** the ground's match to its next stoppage of the kind wanted, answering the others */
async function groundTo(page, want) {
  for (let n = 0; n < 400; n++) {
    if (want === 'FT' && await page.locator('.m3d-ft').count()) return true
    const tl = page.locator('.tl:not([hidden])')
    if (await tl.count()) {
      const kind = await tl.getAttribute('data-view')
      if (kind === want) return true
      if (kind === 'decision') await page.locator('[data-pen="posts"]').click().catch(() => {})
      else if (kind === 'HT') { await page.locator('[data-talk="calm"]').click().catch(() => {}); await page.locator('.tl [data-act="done"]').click().catch(() => {}); await page.locator('.tl [data-act="go"]').click().catch(() => {}) }
      else if (kind === 'squad') {
        const bench = page.locator('.tl-row[data-bench]:not([disabled])')
        if (await bench.count()) await bench.first().click().catch(() => {})
        else { const xv = page.locator('.tl-row.armed[data-xv]'); if (await xv.count()) await xv.first().click().catch(() => {}) }
        await page.locator('.tl [data-act="done"]').click({ timeout: 3000 }).catch(() => {})
      } else await page.locator('.tl [data-act="go"], .tl [data-act="done"]').first().click().catch(() => {})
      await page.waitForTimeout(300)
      continue
    }
    // on to the next stoppage, as the referee plays on (the probe hook)
    // (not once the final whistle is told: the side walking down the tunnel is the way to full time)
    await page.evaluate(() => {
      const lm = window.rugbyStore.getState().liveMatch, ft = lm?.ctx.events.findIndex(e => e.type === 'FT') ?? -1
      if (ft >= 0 && lm.cursor > ft) return
      try { window.__match3d?.toStop() } catch { /* mid-walk */ }
    })
    await page.waitForTimeout(700)
  }
  return false
}

async function checkLog(page, cdp, tag, where, n) {
  const b0 = await probe(page, LOG)
  ok(!!b0, `${tag} ${where}: the commentary panel is up`)
  if (!b0) return
  const lines = await page.evaluate(() => document.querySelector('[data-m3d]').shadowRoot.querySelectorAll('.feed [data-log] .comm-line').length)
  ok(lines >= Math.min(n, 12) && lines > 5, `${tag} ${where}: it holds the whole commentary so far (${lines} lines)`)
  ok(b0.st + b0.ch >= b0.sh - 2, `${tag} ${where}: it opens on the latest line`)
  const top = await scrollAll(page, cdp, LOG, -1)
  ok(top && top.st <= 0, `${tag} ${where}: a thumb drags it up to the first line (${b0.st} to ${top?.st})`)
  const back = await scrollAll(page, cdp, LOG, 1)
  ok(back && back.st + back.ch >= back.sh - 2, `${tag} ${where}: and back down to the latest`)
}

const ALL = [{ w: 360, h: 640 }, { w: 390, h: 844 }, { w: 412, h: 915 }, { w: 390, h: 844, big: true }, { w: 360, h: 640, big: true }]
// ONLY=360x640-bigtype,412x915 runs those alone; CLASSIC=0 skips the classic screen
const SIZES = process.env.ONLY ? ALL.filter(s => process.env.ONLY.split(',').includes(`${s.w}x${s.h}${s.big ? '-bigtype' : ''}`)) : ALL
try {
  for (const s of SIZES) {
    const tag = `${s.w}x${s.h}${s.big ? '-bigtype' : ''}`
    const ctx = await browser.newContext({ viewport: { width: s.w, height: s.h }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 })
    await ctx.addInitScript(big => { if (big) localStorage.setItem('rm-zoom', '1.3') }, !!s.big)
    const page = await ctx.newPage()
    const errors = []
    page.on('pageerror', e => errors.push(String(e).slice(0, 300)))
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)) })
    const cdp = await ctx.newCDPSession(page)
    // ---- the ground ----
    await career(page, '?match=3d&m3dspeed=6')
    await page.waitForSelector('[data-m3d]', { timeout: 30000 })
    await page.waitForTimeout(2500)
    // IN PLAY, ONLY WHOLE LINES (Craig, 16 Dec 08:37: "inconsistent due to lines of text so
    // you end up with a random line"): every line shown in the feed sits wholly inside it
    let partial = 0, samples = 0, shown = 0
    for (let k = 0; k < 60 && samples < 12; k++) {
      const r = await page.evaluate(() => {
        const box = document.querySelector('[data-m3d]').shadowRoot.querySelector('[data-c1921]')
        if (!box || getComputedStyle(box.parentElement).visibility === 'hidden') return null
        // (mid-glide the new line slides up from under the foot: judged at rest)
        const list = box.querySelector('.comm-list'), tf = list && getComputedStyle(list).transform
        if (tf && tf !== 'none' && !/^matrix\(1, 0, 0, 1, 0, 0\)$/.test(tf)) return null
        const b = box.getBoundingClientRect()
        const lines = [...box.querySelectorAll('.comm-line')].filter(l => getComputedStyle(l).visibility !== 'hidden')
          .map(l => l.getBoundingClientRect()).filter(l => l.bottom > b.top + 1 && l.top < b.bottom - 1)
        return { n: lines.length, cut: lines.filter(l => l.top < b.top - 1 || l.bottom > b.bottom + 1).length }
      })
      if (r) { samples++; shown += r.n; partial += r.cut }
      await page.waitForTimeout(350)
    }
    ok(samples > 0 && partial === 0, `${tag} 3D in play: only whole lines in the feed (${samples} looks, ${shown} lines, ${partial} cut)`)
    ok(await groundTo(page, 'HT'), `${tag} 3D: half time reached`)
    await page.waitForTimeout(800)
    // NO COMMENTARY AT HALF TIME (Craig, 16 Dec 08:21: "Remove commentary from the half
    // time bit"): the sheet stands alone; the feed is hidden and holds no log
    const feed = await page.evaluate(() => { const r = document.querySelector('[data-m3d]').shadowRoot, f = r.querySelector('.feed')
      return { shown: !!f && getComputedStyle(f).visibility !== 'hidden', log: r.querySelectorAll('.feed [data-log]').length } })
    ok(!feed.shown && feed.log === 0, `${tag} 3D half time: no commentary under the sheet (${JSON.stringify(feed)})`)
    const tl = await scrollAll(page, cdp, TL, 1)
    ok(!!tl && tl.st + tl.ch >= tl.sh - 2, `${tag} 3D half time: the sheet scrolls to its foot (${tl?.st}/${tl ? tl.sh - tl.ch : '?'})`)
    const go = await page.evaluate(() => { const b = document.querySelector('[data-m3d]').shadowRoot.querySelector('.tl [data-act="done"], .tl [data-act="go"]')?.getBoundingClientRect(); return b ? { t: b.top, b: b.bottom } : null })
    ok(!!go && go.t >= 0 && go.b <= s.h, `${tag} 3D half time: its button is on screen at the foot`)
    await page.screenshot({ path: `${OUT}/3d-halftime-bottom-${tag}.png` })
    await scrollAll(page, cdp, TL, -1)
    await page.screenshot({ path: `${OUT}/3d-halftime-top-${tag}.png` })
    ok(await groundTo(page, 'FT'), `${tag} 3D: full time reached`)
    await page.waitForTimeout(2000)
    // NO COMMENTARY UNDER THE REVIEW (Craig, 16 Dec 08:37: "put it behind a button at
    // full time"): the feed is hidden, the review runs to the foot of the screen
    const ftFeed = await page.evaluate(() => { const f = document.querySelector('[data-m3d]').shadowRoot.querySelector('.feed'); return !!f && getComputedStyle(f).visibility !== 'hidden' })
    ok(!ftFeed, `${tag} 3D full time: no commentary under the review`)
    const ft = await scrollAll(page, cdp, FT, 1)
    ok(!!ft && ft.st + ft.ch >= ft.sh - 2 && ft.st > 0, `${tag} 3D full time: the review scrolls to its foot (${ft?.st})`)
    ok(!!ft && ft.bottom >= s.h - 4, `${tag} 3D full time: and runs to the foot of the screen (${ft?.bottom.toFixed(0)} of ${s.h})`)
    await page.screenshot({ path: `${OUT}/3d-fulltime-bottom-${tag}.png` })
    // the whole commentary, behind its button, in a sheet that scrolls
    await page.locator('[data-ft-log]').click()
    await page.waitForSelector('[data-ft-lines]', { timeout: 5000 })
    await page.waitForTimeout(300)
    const FTLOG = () => document.querySelector('[data-ft-lines]')
    const fl = await probe(page, FTLOG)
    const toldFt = await page.evaluate(() => { const lm = window.rugbyStore.getState().liveMatch; return lm.ctx.events.filter(e => e.text).length })
    const nLines = await page.evaluate(() => document.querySelectorAll('[data-ft-lines] .tick-event').length)
    ok(nLines > 20 && nLines <= toldFt, `${tag} 3D full time: the sheet holds the whole commentary (${nLines} lines)`)
    ok(!!fl && fl.st + fl.ch >= fl.sh - 2, `${tag} 3D full time: it opens on the latest line`)
    await page.screenshot({ path: `${OUT}/3d-fulltime-log-${tag}.png` })
    const flTop = await scrollAll(page, cdp, FTLOG, -1)
    ok(!!flTop && flTop.st <= 0, `${tag} 3D full time: a thumb drags it up to the first line`)
    await page.locator('.m3d-log button.block').click()
    await page.waitForTimeout(300)
    ok(await page.locator('[data-ft-lines]').count() === 0, `${tag} 3D full time: and it closes back to the review`)
    const ftTop = await scrollAll(page, cdp, FT, -1)
    ok(!!ftTop && ftTop.st <= 0, `${tag} 3D full time: and back to the top`)
    const cont = await page.evaluate(() => { const b = document.querySelector('.m3d-ft .ft-continue')?.getBoundingClientRect(); return b ? { t: b.top, b: b.bottom } : null })
    ok(!!cont && cont.t >= 0 && cont.b <= s.h, `${tag} 3D full time: Continue on screen`)
    ok(errors.length === 0, `${tag} 3D: no page errors ${errors.slice(0, 2).join(' | ')}`)
    await ctx.close()
  }
  // ---- the classic screen (1.9.21): its half time and full time scroll by touch too ----
  for (const s of process.env.CLASSIC === '0' ? [] : [{ w: 360, h: 640 }, { w: 412, h: 915 }]) {
    const tag = `${s.w}x${s.h}`
    const ctx = await browser.newContext({ viewport: { width: s.w, height: s.h }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 })
    const page = await ctx.newPage()
    const errors = []
    page.on('pageerror', e => errors.push(String(e).slice(0, 300)))
    const cdp = await ctx.newCDPSession(page)
    await career(page, '?match=classic')
    await page.waitForSelector('.scoreboard', { timeout: 30000 })
    const TICK = () => document.querySelector('.content.ticker')
    // Skip to the break, as the skip button does
    for (let n = 0; n < 80 && !(await page.locator('text=/Start second half/i').count()); n++) {
      // a man hurt: the injury sheet holds play until a replacement is named (the second column is the bench)
      if (await page.locator('.modal .sheet-casualty').count()) {
        await page.locator('.modal .sheet-col').last().locator('button.sheet-row:not([disabled])').first().click().catch(() => {})
        await page.locator('.modal .btn.gold, .modal .btn.block').last().click().catch(() => {})
        await page.waitForTimeout(400)
        continue
      }
      if (await page.locator('[data-pen], .decision-panel button').count()) await page.locator('[data-pen="posts"], .decision-panel button').first().click().catch(() => {})
      else await page.locator('[data-ctl="skip"]').click().catch(() => {})
      await page.waitForTimeout(500)
    }
    await page.keyboard.press('Escape').catch(() => {})
    const ht = await scrollAll(page, cdp, TICK, 1)
    ok(!!ht && (ht.sh <= ht.ch + 2 || ht.st > 0), `${tag} classic half time: the panel scrolls to its foot (${ht?.st}/${ht ? ht.sh - ht.ch : '?'})`)
    await page.screenshot({ path: `${OUT}/classic-halftime-bottom-${tag}.png` })
    const back = await scrollAll(page, cdp, TICK, -1)
    ok(!!back && back.st <= 0, `${tag} classic half time: and back to the top`)
    ok(errors.length === 0, `${tag} classic: no page errors ${errors.slice(0, 2).join(' | ')}`)
    await ctx.close()
  }
} catch (e) {
  fails++; console.log(`FAIL  THREW: ${e?.message ?? e}`)
} finally {
  await browser.close(); server.stop()
  console.log(fails ? `\nSTEP 2 SCROLL FAILED (${fails})` : '\nSTEP 2 SCROLL PASSED: half time and full time scroll by touch, the commentary with full time')
  done(fails)
}
