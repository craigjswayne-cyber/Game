// Probe: a try line flashes in its side's colours the other way round for
// about a second, then settles back to its own look, and nothing else does.
//
// Owner: "when a try is scored it should flash with inverted team colours for
// 1 second just to make it feel different - it should go back to normal in the
// commentary after."
//
// Holds, on the phone's feed at Fast (the pace where a line goes old before its
// second is up):
//   a try line gets .try-flash and, while it has it, wears the inverted pair:
//     its fill is the colour its text would have been, its text the fill
//   the class is gone and the line looks like itself again by ~1.2s
//   only one line flashes at a time, and only a TRY line
//   Skip to half time flashes nothing, however many tries it jumps over
//
// Run: npm run build && node scripts/tryflash.mjs
import { chromium } from 'playwright-core'
import { startPreview, done } from './lib/preview.mjs'
import { writeSync } from 'node:fs'
import { answerSheet, tapPast } from './lib/sheet.mjs'

const say = (s) => writeSync(1, s + '\n')
let fails = 0
const ok = (c, what) => { say(`${c ? '  ok  ' : 'FAIL  '}${what}`); if (!c) fails++ }

const server = await startPreview(0, 3000)
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM ?? '/opt/pw-browsers/chromium' })
const page = await browser.newPage({ viewport: { width: 412, height: 860 }, locale: 'en-GB' })
// ONE KNOWN MATCH. Everything here needs tries, and a career's seed was a
// Math.random draw, so some runs met a match with none in a half and failed
// on the dice (CI on main after #35). Math.random is seeded, so the career,
// and with it the match, is the same every run: TF_SEED picks another.
// SEED 1, NOT 3 (1.9.15). The Nations Trophy moved the world's dice and seed
// 3's match has no try in the opening minutes now. Measured on the branch:
// seeds 1, 2, 4, 5 and 6 all pass (TF_SEED=n picks one).
await page.addInitScript(seed => {
  let a = seed >>> 0
  Math.random = () => {
    a = (a + 0x6D2B79F5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}, Number(process.env.TF_SEED ?? 1))
page.setDefaultTimeout(15000)
await page.addInitScript(() => {
  localStorage.setItem('phase.matchPrefs', JSON.stringify({ highlights: 'key', bigText: true, speed: 2 }))
})

const answer = async () => {
  // an injury, or since 1.9.2 a head assessment, stops the match until the
  // manager names who goes on (the seeded match has an HIA in the first half)
  if (await page.locator('.squad-sheet').count()) { await answerSheet(page); return true }
  for (const label of ['Take the points', 'Kick for the Corner', 'Scrum']) {  // sentence case since 2.0.0
    const b = page.locator(`button:has-text("${label}")`)
    if (await b.count()) { await b.first().click().catch(() => {}); await page.waitForTimeout(200); return true }
  }
  return false
}

try {
  await page.goto(`${server.origin}/`)
  await page.waitForSelector('text=RUGBY', { timeout: 15000 })
  await page.click('text=New Career')
  await page.waitForSelector('text=English Premier Division')
  await page.click('text=English Premier Division')
  await page.waitForSelector('.club-tile')
  await page.click('.tile >> text=Leicester')
  await page.waitForSelector('text=Star player')  // sentence case since 2.0.0
  await page.click('.action-bar >> text=Confirm')
  await page.fill('input[placeholder="e.g. A. Gaffer"]', 'Test Gaffer')
  await page.click('.speech-tile >> text=Forward dominance')  // sentence case since 2.0.0
  await page.click('.action-bar >> text=Confirm')
  await page.click('text=/^Start career$/i') // sentence case since 2.0.0
  await page.waitForSelector('.tut-box', { timeout: 15000 })
  await page.click('.tut-close .btn')
  for (let tap = 0; tap < 10; tap++) {
    if (await page.locator('text=Kick off').count()) break  // sentence case since 2.0.0
    for (const label of ['On to the week', 'Next story', 'Get On With The Week']) {  // sentence case since 2.0.0
      const b = page.locator(`text=${label}`)
      if (await b.count()) { await b.first().click(); await page.waitForTimeout(200) }
    }
    const rej = page.locator('.btn.danger >> text=Reject')
    if (await rej.count()) { await rej.first().click(); await page.waitForTimeout(200); continue }
    const cont = page.locator('.continue-btn')
    if (!(await cont.count())) break
    await cont.click()
    await page.waitForTimeout(450)
  }
  await page.waitForSelector('text=Kick off', { timeout: 20000 })  // sentence case since 2.0.0
  await page.locator('text="Kick off"').first().click()  // sentence case since 2.0.0
  try {
    await page.locator('.talk-modal').waitFor({ timeout: 3000 })
    await page.click('.talk-modal .speech-tile >> text=Calm the nerves'); await page.locator('.talk-heard .btn.gold').click({ timeout: 1500 }).catch(() => {})
  } catch { /* no dressing room */ }
  try {
    await page.locator('text="Take the field"').waitFor({ timeout: 2500 })  // sentence case since 2.0.0
    await page.click('text="Take the field"'); await page.locator('.talk-heard .btn.gold').click({ timeout: 1500 }).catch(() => {})  // sentence case since 2.0.0
  } catch { /* straight down the tunnel */ }
  await page.waitForSelector('.scoreboard', { timeout: 20000 })

  // a frame-by-frame watch inside the page: every line that carries
  // .try-flash, when it got it and lost it, and how it looked on the way
  await page.evaluate(() => {
    const W = (globalThis.__tf = { lines: {}, maxAtOnce: 0, nonTry: 0, stop: false, ks: [] })
    const t0 = performance.now()
    const frame = () => {
      const now = performance.now() - t0
      // how far the feed has moved in the last 600ms. At Fast a beat is 400ms,
      // so live play moves it one or two lines; a skip moves it many at once.
      let top = -1
      for (const el of document.querySelectorAll('.comm-line')) top = Math.max(top, Number(el.dataset.k))
      W.ks.push([now, top])
      while (W.ks.length && now - W.ks[0][0] > 600) W.ks.shift()
      const jump = top - W.ks[0][1]
      const on = [...document.querySelectorAll('.comm-line.try-flash')]
      W.maxAtOnce = Math.max(W.maxAtOnce, on.length)
      for (const el of on) {
        const k = el.dataset.k
        if (!el.classList.contains('big')) W.nonTry++
        const cs = getComputedStyle(el)
        const L = (W.lines[k] ??= { k, from: now, to: now, txt: el.textContent, inverted: null, fill: null, jump })
        L.to = now
        if (L.inverted == null && now - L.from > 60) {
          // the pair it should wear, resolved by the browser
          const probe = document.createElement('div')
          probe.style.cssText = `background:${cs.getPropertyValue('--flash-bg')};color:${cs.getPropertyValue('--flash-fg')}`
          document.body.appendChild(probe)
          const want = getComputedStyle(probe)
          L.inverted = cs.backgroundColor === want.backgroundColor && cs.color === want.color
          L.want = [want.backgroundColor, want.color]
          L.got = [cs.backgroundColor, cs.color]
          probe.remove()
        }
      }
      // a line that has lost the class: what does it look like now
      for (const L of Object.values(W.lines)) {
        if (L.after || now - L.to < 300) continue
        const el = document.querySelector(`.comm-line[data-k="${L.k}"]`)
        if (!el) { L.after = 'gone'; continue }
        const cs = getComputedStyle(el)
        L.after = { flashing: el.classList.contains('try-flash'), bg: cs.backgroundColor, color: cs.color, anims: el.getAnimations().map(a => a.animationName) }
      }
      if (!W.stop) requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
  })

  // watch play until two tries have flashed (or the first half runs out)
  for (let i = 0; i < 400; i++) {
    if (await answer()) continue
    const n = await page.evaluate(() => Object.values(globalThis.__tf.lines).filter(l => l.after).length)
    if (n >= 2) break
    if (await page.locator('text=Start second half').count()) break  // sentence case since 2.0.0
    await page.waitForTimeout(250)
  }
  const W = await page.evaluate(() => globalThis.__tf)
  // only the flashes that have run their course. The watch stops the moment
  // the second has settled, and since the Welsh clubs joined (1.9.19) this
  // match scores quickly enough for a third to be a few frames old by then:
  // it read as "flashed 0ms" and failed three checks that it had not reached.
  const lines = Object.values(W.lines).filter(L => L.after)
  for (const L of lines) say(`      line ${L.k}: flashed ${Math.round(L.to - L.from)}ms, inverted ${L.inverted} ${JSON.stringify(L.got)} want ${JSON.stringify(L.want)}, after ${JSON.stringify(L.after)}`)
  ok(lines.length > 0, `a try line flashed (${lines.length})`)
  ok(lines.every(L => L.inverted), 'while flashing it wears its colours the other way round')
  ok(lines.every(L => L.to - L.from >= 700 && L.to - L.from <= 1400), 'the flash lasts about a second')
  ok(lines.every(L => L.after === 'gone' || (!L.after.flashing && !L.after.anims.includes('try-flash') && L.after.bg !== L.want[0])), 'and then the line is back to its own look')
  ok(W.maxAtOnce <= 1, `never more than one line flashing (${W.maxAtOnce})`)
  ok(W.nonTry === 0, 'only score lines flash')

  // ---- skipping flashes nothing ----
  for (let i = 0; i < 60; i++) {
    if (await page.locator('text=Start second half').count()) break  // sentence case since 2.0.0
    await answer()
    // skip only between flashes, so one already running does not count
    if (!(await page.locator('.comm-line.try-flash').count())) {
      const b = page.locator('.speed-controls [data-ctl=skip]:not([disabled])')
      if (await b.count()) await b.first().click().catch(() => {})
    }
    await page.waitForTimeout(400)
  }
  await page.waitForSelector('text=Start second half', { timeout: 25000 })  // sentence case since 2.0.0
  // The rule in Live.tsx: a try flashes only when the ticker has just stepped
  // onto it, never when the feed jumped over it. A skip stops for a sheet or
  // a penalty call and play runs on at Fast until the button is live again,
  // so a try scored in that gap flashes, and should. Counting every new flash
  // against the skip failed on main on 4 Dec 2026 ("1 new"). What must never
  // happen is a flash on a line the feed jumped to.
  const jumped = await page.evaluate(() => Object.values(globalThis.__tf.lines).filter(l => l.jump > 3).map(l => `line ${l.k} after a jump of ${l.jump}`))
  const scored = await page.evaluate(() => document.querySelector('.scoreboard')?.textContent)
  ok(jumped.length === 0, `skipping to half time flashed nothing it jumped over (${jumped.join(', ') || 'none'}; score ${scored?.replace(/\s+/g, ' ')})`)
  await tapPast(page, 'text="Start second half"')  // sentence case since 2.0.0
  await page.waitForSelector('.comm-line', { timeout: 5000 })
  await page.waitForTimeout(100)
  ok((await page.locator('.comm-line.try-flash').count()) === 0, 'coming back from half time does not replay old flashes')

  // ---- reduced motion: a still highlight, no animation ----
  await page.emulateMedia({ reducedMotion: 'reduce' })
  // A real flash needs a try in the second half, and some matches have none:
  // one CI run on main reached full time without one and read null. So when
  // play has not produced one by full time, a score line is put into the
  // feed with the class and the colours flashStyle gives it, and the same
  // measurement is taken: what is under test is the reduced-motion rule.
  const measure = (fake) => page.evaluate((fake) => {
      let el = document.querySelector('.comm-line.try-flash')
      if (!el && fake) {
        const list = document.querySelector('.comm-list') ?? document.querySelector('.live-wrap')
        if (!list) return null
        el = document.createElement('div')
        el.className = 'comm-line big kit old a1 try-flash'
        el.style.setProperty('--flash-bg', '#ffffff'); el.style.setProperty('--flash-fg', '#1b5e20')
        el.innerHTML = '<span class="min">60\'</span><span class="txt">TRY!</span>'
        list.appendChild(el)
      }
      if (!el) return null
      const cs = getComputedStyle(el)
      const probe = document.createElement('div')
      probe.style.cssText = `background:${cs.getPropertyValue('--flash-bg')};color:${cs.getPropertyValue('--flash-fg')}`
      document.body.appendChild(probe)
      const want = getComputedStyle(probe)
      const r = { anims: el.getAnimations().filter(a => a.animationName).length, inverted: cs.backgroundColor === want.backgroundColor && cs.color === want.color }
      probe.remove()
      if (fake) el.remove()
      return r
    }, fake)
  let still = null, staged = false
  for (let i = 0; i < 600 && !still; i++) {
    if (await answer()) continue
    if (await page.locator('text=Play the final quarter').count()) await tapPast(page, 'text="Play the final quarter"')  // sentence case since 2.0.0
    if (await page.locator('text=Continue to results').count()) break  // sentence case since 2.0.0
    still = await measure(false)
    if (!still) await page.waitForTimeout(100)
  }
  if (!still) { still = await measure(true); staged = true }
  say(`      reduced motion measured on ${staged ? 'a staged score line (no try in the second half)' : 'a real try'}`)
  ok(!!still && still.inverted && still.anims === 0, `with reduced motion a try is a still highlight (${JSON.stringify(still)})`)
  await page.evaluate(() => { globalThis.__tf.stop = true })
} catch (e) {
  say('PROBE THREW ' + String(e).slice(0, 400))
  fails++
}

say('')
say(fails === 0 ? 'TRY FLASH PASSED' : `TRY FLASH FAILED (${fails})`)
await browser.close()
server.stop?.()
done(fails)
