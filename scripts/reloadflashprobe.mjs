// ---- A RELOAD NEVER SHOWS THE TITLE FIRST (2.0.0) ----
//
// Craig, after the r2-snappy merge: on a reload in the same tab the title
// screen drew for a moment before the career came back and landed over it, and
// a tap on New career in that moment lost the restore. The restore was started
// in an effect after the title's first paint, so the gap was the time it takes
// to read a 5 to 7 MB career out of IndexedDB, longer on a slow phone.
//
// The fix (store.restoring, main.tsx, App's BootHold) decides before anything
// can be pressed: while a reload's career is on its way the boot splash stays
// up, and the title only ever draws when no career is coming. This drives a
// real career under a 4x CPU throttle and reloads it again and again:
//
//   no title, and no button at all, is ever in the page before the career is
//     back (a MutationObserver from the first byte of the document watches)
//   every reload lands on Home with the same career in memory
//   the last change made before each reload survives it, even one made in
//     the middle of a burst of taps (the save queue defers its write while a
//     thumb is moving; pagehide's flush must still carry it)
//   and a fresh tab, which is a launch rather than a reload, still opens on
//     the title as it always did
//
// Not to be confused with reloadprobe.mjs, which reloads in the middle of a
// match and holds the match to being played out once.
//
// Run: rm -rf dist && VITE_RELEASE2=step3 npx vite build && node scripts/reloadflashprobe.mjs
import { chromium } from 'playwright-core'
import { done, startPreview } from './lib/preview.mjs'

const RELOADS = Number(process.env.RELOADS ?? 6)
const THROTTLE = Number(process.env.THROTTLE ?? 4)

let fails = 0
const ok = (c, m) => { console.log(`${c ? '  ok  ' : 'FAIL  '}${m}`); if (!c) fails++ }

const server = await startPreview(0, 3000)
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM ?? '/opt/pw-browsers/chromium' })
const ctx = await browser.newContext({ viewport: { width: 412, height: 732 } })
await ctx.addInitScript(() => {
  localStorage.setItem('rm-night', '1')
  // THE WATCH, from the first byte of every document. Anything a thumb could
  // press, or the title itself, while no career is in memory is a flash. Read
  // through the store handle once main.tsx has published it; before that the
  // page has drawn nothing of React's at all.
  const seen = { title: 0, buttons: 0, first: '' }
  window.__flash = seen
  const look = () => {
    const s = window.rugbyStore?.getState?.()
    if (s?.game) return
    if (document.querySelector('.title-screen')) { seen.title++; seen.first ||= 'title' }
    if (document.querySelector('#root button')) { seen.buttons++; seen.first ||= 'button' }
  }
  new MutationObserver(look).observe(document, { childList: true, subtree: true })
})
const page = await ctx.newPage()
const errors = []
page.on('pageerror', e => errors.push(String(e).slice(0, 200)))
const cdp = await ctx.newCDPSession(page)

try {
  await page.goto(`${server.origin}/`)
  await page.waitForSelector('text=New Career', { timeout: 30000 })
  await page.click('text=New Career')
  await page.waitForSelector('text=English Premier Division')
  await page.click('text=English Premier Division')
  await page.waitForSelector('.club-tile')
  await page.click('.tile >> text=Northampton')
  await page.waitForSelector('text=Star player')  // sentence case since 2.0.0
  await page.click('.action-bar >> text=Confirm')
  await page.fill('input[placeholder="e.g. A. Gaffer"]', 'Flash')
  await page.click('.speech-tile >> text=Forward dominance')  // sentence case since 2.0.0
  await page.click('.action-bar >> text=Confirm')
  await page.click('text=/^Start career$/i')  // sentence case since 2.0.0
  await page.waitForSelector('.tut-box', { timeout: 30000 })
  await page.click('.tut-close .btn')
  // a few days in, so the save is a career rather than a fresh start
  for (let tap = 0; tap < 3; tap++) {
    await page.click('.continue-btn', { timeout: 5000 }).catch(() => {})
    await page.waitForTimeout(500)
  }
  // the career on disk before the first reload
  await page.evaluate(() => window.rugbyStore.getState().persist())
  await page.waitForTimeout(1500)

  await cdp.send('Emulation.setCPUThrottlingRate', { rate: THROTTLE })
  console.log(`  ${RELOADS} reloads at ${THROTTLE}x CPU throttle`)

  const id0 = await page.evaluate(() => window.rugbyStore.getState().game.managerName)
  const slot0 = await page.evaluate(() => window.rugbyStore.getState().saveSlot)
  for (let i = 1; i <= RELOADS; i++) {
    // THE LAST CHANGE, made the way a screen makes one (mutate, touch), and
    // on odd rounds in the middle of a burst of taps, which holds the queued
    // write back (saveQueue busyHands). Nothing waits for a write: the reload
    // follows at once, so only the flush on the way out can carry it.
    const mark = `marker ${i}`
    await page.evaluate(([m, busy]) => {
      const s = window.rugbyStore.getState()
      if (busy) for (let k = 0; k < 4; k++) document.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
      s.game.notepad = m
      s.touch()
    }, [mark, i % 2 === 1])
    if (process.env.PRE_WAIT) await page.waitForTimeout(Number(process.env.PRE_WAIT))
    const t0 = Date.now()
    await page.reload({ waitUntil: 'commit' })
    // a thumb that keeps trying the title while the page comes back
    let tapped = 0
    const until = Date.now() + 40000
    while (Date.now() < until) {
      const st = await page.evaluate(() => ({
        home: !!window.rugbyStore?.getState().game && !!document.querySelector('.bottom-nav, .side-nav, .app-rail'),
        newBtn: [...document.querySelectorAll('#root button')].some(b => /New Career/i.test(b.textContent ?? '')),
      })).catch(() => ({ home: false, newBtn: false }))
      if (st.newBtn) {
        tapped++
        await page.locator('button:has-text("New Career")').first().click({ timeout: 500 }).catch(() => {})
      }
      if (st.home) break
      await page.waitForTimeout(40)
    }
    const ms = Date.now() - t0
    await page.waitForFunction(() => !window.rugbyStore?.getState().resuming, null, { timeout: 20000 }).catch(() => {})
    const r = await page.evaluate(() => {
      const s = window.rugbyStore.getState()
      return {
        flash: window.__flash,
        nav: s.nav.map(n => n.screen).join(' > '),
        name: s.game?.managerName,
        slot: s.saveSlot,
        note: s.game?.notepad,
        restoring: s.restoring,
      }
    })
    ok(r.flash.title === 0 && r.flash.buttons === 0 && tapped === 0,
      `reload ${i}: nothing pressable before the career was back (title ${r.flash.title}, buttons ${r.flash.buttons}, New career seen ${tapped}) in ${ms} ms`)
    ok(r.nav === 'home' && r.name === id0 && r.slot === slot0 && !r.restoring,
      `reload ${i}: the same career, on Home (${r.nav}, ${r.slot})`)
    ok(r.note === mark, `reload ${i}: the last change survived${i % 2 ? ' a burst of taps' : ''} (${JSON.stringify(r.note)})`)
  }

  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 })
  // A LAUNCH, NOT A RELOAD: a new tab has no session, so it asks on the title
  const fresh = await ctx.newPage()
  await fresh.goto(`${server.origin}/`)
  const titled = await fresh.waitForSelector('.title-screen', { timeout: 30000 }).then(() => true).catch(() => false)
  const freshGame = await fresh.evaluate(() => !!window.rugbyStore?.getState().game)
  ok(titled && !freshGame, 'a fresh tab still opens on the title, with no career loaded behind it')
  await fresh.close()
} catch (e) {
  ok(false, `the harness threw: ${String(e).split('\n')[0].slice(0, 180)}`)
} finally {
  await browser.close()
  server.stop()
}

if (errors.length) {
  console.error(`\nuncaught page errors (${errors.length}):`)
  for (const e of [...new Set(errors)]) console.error('  ' + e)
  fails += errors.length
}
if (fails) { console.error(`\nRELOAD FLASH PROBE: ${fails} failures`); process.exit(1) }
console.log('\nRELOAD FLASH PROBE PASSED: a reload never shows the title first, and keeps its last change')
done(0)
