// QA 2.0: the 3D test page (world-test.html) watched the way the owner will
// watch it on his phone: portrait 384 by 832, a whole match through the
// controls, every touchline call answered, half time, the squad sheet, the
// settings puck, a turn to landscape and back, the app put away and brought
// back, and the speed control.
//
// For each seed it records what it saw (calls, breaks, the squad sheet, the
// score at the end, the clock at each photograph), console errors, and the
// frame times the page itself measures (window.__ft).
//
// Run (QA browser up, a dev server on QA_URL):  node scripts/qa-worldtest.mjs [seeds]
//   seeds     comma list, default 4,8,14 ("plain" for the page with no params)
//   QA_EXTRA  more query string for every load (e.g. "lite=1" or "motion=1")
//   QA_MAXMS  give up on a match after this long (default 420000)
import { open, done, say, pause, URL } from './qa-lib.mjs'
import { writeFileSync } from 'node:fs'

const SEEDS = (process.argv[2] ?? '4,8,14').split(',')
const EXTRA = process.env.QA_EXTRA ?? ''
const MAXMS = +(process.env.QA_MAXMS ?? 420000)
const o = await open()
const { browser, ctx, errors, shot } = o
// a page of its own, so the career tab is left as it was
const page = await ctx.newPage()
await page.setViewportSize({ width: 384, height: 832 })
page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)) })
page.on('pageerror', e => errors.push('PAGEERROR ' + String(e).split('\n')[0].slice(0, 300)))
const snap = (name) => page.screenshot({ path: `/tmp/qa-shots/qa-wt-${name}.png` }).catch(() => {})
const report = []

const clock = () => page.evaluate(() => {
  const sb = document.querySelector('.scorebug')
  return sb ? sb.innerText.replace(/\s+/g, ' ').slice(0, 80) : ''
})
const vis = (sel) => page.locator(sel).first().isVisible().catch(() => false)

/** Put the page away and bring it back, as an app switch does. */
async function appSwitch() {
  await page.evaluate(() => {
    const set = (v) => { Object.defineProperty(document, 'visibilityState', { value: v, configurable: true }); Object.defineProperty(document, 'hidden', { value: v === 'hidden', configurable: true }) }
    set('hidden'); document.dispatchEvent(new Event('visibilitychange'))
    window.__qaHiddenAt = performance.now()
  })
  await pause(4000)
  await page.evaluate(() => {
    const set = (v) => { Object.defineProperty(document, 'visibilityState', { value: v, configurable: true }); Object.defineProperty(document, 'hidden', { value: v === 'hidden', configurable: true }) }
    set('visible'); document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('pageshow')); window.dispatchEvent(new Event('focus'))
  })
}

for (const seed of SEEDS) {
  const qs = [seed === 'plain' ? '' : `seed=${seed}`, EXTRA].filter(Boolean).join('&')
  const url = `${URL}/world-test.html${qs ? '?' + qs : ''}`
  const r = { seed, url, calls: [], breaks: [], squad: 0, shots: [], notes: [] }
  const e0 = errors.length
  const t0 = Date.now()
  await page.goto(url)
  try { await page.waitForSelector('.scorebug', { timeout: 60000 }) } catch { r.notes.push('no scorebug in 60 s'); report.push(r); continue }
  r.loadMs = Date.now() - t0
  await pause(2500); await snap(`${seed}-01-open`)
  // the walk-out, then the match: answer what comes
  let i = 0, rotated = false, switched = false, puck = false, sped = false, sq = false
  const tStart = Date.now()
  let last = '', same = 0
  while (Date.now() - tStart < MAXMS) {
    i++
    // a penalty call
    if (await vis('.tl-opt')) {
      const opts = await page.locator('.tl-opt').allInnerTexts()
      const k = r.calls.length % opts.length
      if (!r.calls.length) await snap(`${seed}-pencall`)
      r.calls.push(`${await clock()} -> ${opts[k].split('\n')[0]}`)
      await page.locator('.tl-opt').nth(k).click().catch(() => {})
      await pause(600); continue
    }
    // a forced change: a man to name
    if (await vis('.tl-row[data-xv]') && !(await page.locator('.tl-go[data-act=done]:not([disabled])').count())) {
      r.squad++
      await snap(`${seed}-squad-forced-${r.squad}`)
      await page.locator('.tl-row[data-xv]:not([disabled])').first().click().catch(() => {})
      await pause(200)
      await page.locator('.tl-row.bench:not([disabled])').first().click().catch(() => {})
      await pause(200)
      await page.locator('.tl-go[data-act=done]').click().catch(() => {})
      await pause(500); continue
    }
    if (await vis('.tl-go[data-act=done]')) { await page.locator('.tl-go[data-act=done]').click().catch(() => {}); await pause(400); continue }
    // half time or the hour: photograph and go on
    if (await vis('.tl-go[data-act=go]')) {
      const label = (await page.locator('.tl-go[data-act=go]').innerText()).trim()
      r.breaks.push(`${await clock()} ${label}`)
      await snap(`${seed}-break-${r.breaks.length}`)
      // once, at the first break: a voluntary change through the squad sheet
      if (!sq && await vis('.tl-wide[data-act=squad]')) {
        sq = true
        await page.locator('.tl-wide[data-act=squad]').click().catch(() => {})
        await pause(600); await snap(`${seed}-squad-sheet`)
        await page.locator('.tl-row[data-xv]:not([disabled])').nth(1).click().catch(() => {})
        await pause(200)
        await page.locator('.tl-row.bench:not([disabled])').first().click().catch(() => {})
        await pause(300); await snap(`${seed}-squad-change`)
        await page.locator('.tl-go[data-act=done]').click().catch(() => {})
        await pause(500)
      }
      await page.locator('.tl-go[data-act=go]').click().catch(() => {})
      await pause(800); continue
    }
    const c = await clock()
    if (/full|FT\b/i.test(c) || await page.evaluate(() => /full time/i.test(document.querySelector('.scorebug')?.innerText ?? ''))) { r.end = c; break }
    if (c === last) same++; else same = 0
    last = c
    // the moments to try along the way
    if (!puck && i > 6) {
      puck = true
      await page.click('[data-act=settings]').catch(() => {})
      await pause(700); await snap(`${seed}-puck`)
      r.puck = (await page.locator('.sheet.glass').innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 200)
      await page.click('[data-act=settings]').catch(() => {})
      await pause(300)
    }
    if (!rotated && i > 10) {
      rotated = true
      await page.setViewportSize({ width: 832, height: 384 }); await pause(1500); await snap(`${seed}-landscape`)
      await page.setViewportSize({ width: 384, height: 832 }); await pause(1500); await snap(`${seed}-portrait-again`)
    }
    if (!switched && i > 14) {
      switched = true
      const before = await clock()
      await appSwitch(); await pause(1500)
      r.appSwitch = `${before} -> ${await clock()}`
      await snap(`${seed}-after-switch`)
    }
    if (!sped && i > 18) { sped = true; await snap(`${seed}-mid`) }
    if (same > 40) { r.notes.push(`clock stuck at "${c}" for 40 polls`); await snap(`${seed}-stuck`); break }
    // move on: skip to the next moment
    await page.click('[data-act=speed]').catch(() => {})
    await pause(900)
  }
  r.ms = Date.now() - tStart
  if (!r.end) r.end = await clock()
  await pause(1500); await snap(`${seed}-zz-end`)
  r.ft = await page.evaluate(() => {
    const ft = window.__ft ?? []
    const s = [...ft].sort((a, b) => a - b)
    return ft.length ? { n: ft.length, med: +s[Math.floor(s.length / 2)].toFixed(1), p95: +s[Math.floor(s.length * 0.95)].toFixed(1) } : null
  })
  r.chip = await page.locator('.speed.glass').innerText().catch(() => '')
  r.errors = errors.slice(e0)
  report.push(r)
  say(`seed ${seed}: load ${r.loadMs}ms, ${Math.round(r.ms / 1000)}s, end "${r.end}", calls ${r.calls.length}, breaks ${r.breaks.length}, forced ${r.squad}, errors ${r.errors.length}`)
  for (const x of [...r.calls, ...r.breaks, ...r.notes]) say('   ' + x)
  if (r.appSwitch) say('   app switch: ' + r.appSwitch)
}
writeFileSync('/tmp/qa-work/worldtest.json', JSON.stringify(report, null, 1))
await page.close()
await done(browser, errors)
