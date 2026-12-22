// Probe: the game still tells you things when the phone says "calm down".
//
// Twenty-five animations and no answer for prefers-reduced-motion, found in the
// studio audit. The fix is the standard recipe - collapse every duration - with
// two deliberate exceptions, and the exceptions are the whole reason this probe
// exists.
//
// The full-time stamp and the live event banner both END their keyframes at
// opacity 0 and hold it forwards, because that fade IS how they dismiss
// themselves; nothing unmounts them. So the two obvious implementations are both
// broken, in opposite directions:
//
//   animation-duration: .01ms  -> the stamp jumps straight to its last frame and
//                                is never seen. Full time passes in silence.
//   animation: none            -> the fill no longer applies, so the stamp sits
//                                over the pitch for the rest of the match.
//
// Neither is something a static CSS read would catch, and neither is something a
// person testing in day mode with motion enabled would ever see. Hence: play a
// real match with reduced motion emulated, and watch the stamp arrive and leave.
import { chromium } from 'playwright-core'
import { startPreview, done } from './lib/preview.mjs'
import { writeSync } from 'node:fs'
import { skipTo, tapPast } from './lib/sheet.mjs'

const say = (s) => writeSync(1, s + '\n')
let fails = 0
const ok = (c, what) => { say(`${c ? '  ok  ' : 'FAIL  '}${what}`); if (!c) fails++ }

const server = await startPreview(0, 3000)
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM ?? '/opt/pw-browsers/chromium' })
const page = await browser.newPage({
  viewport: { width: 412, height: 780 },
  reducedMotion: 'reduce',
})
page.setDefaultTimeout(8000)
await page.addInitScript(() => localStorage.setItem('rm-night', '1'))
const errs = []
page.on('pageerror', e => errs.push(e.message))
page.on('console', m => { if (m.type() === 'error') errs.push(m.text()) })

/** animation-name / duration / opacity for a live element. */
const anim = (sel) => page.evaluate((s) => {
  const el = document.querySelector(s)
  if (!el) return null
  const cs = getComputedStyle(el)
  return { name: cs.animationName, dur: cs.animationDuration, opacity: Number(cs.opacity) }
}, sel)

try {
  await page.goto(`${server.origin}/`)
  await page.waitForSelector('text=RUGBY', { timeout: 15000 })
  await page.click('text=New Career')
  await page.waitForSelector('text=English Premier Division')
  await page.click('text=English Premier Division')
  await page.waitForSelector('.club-tile')
  await page.click('.tile >> text=Northampton')
  await page.waitForSelector('text=Star player')  // sentence case since 2.0.0
  await page.click('.action-bar >> text=Confirm')
  await page.fill('input[placeholder="e.g. A. Gaffer"]', 'Still Motion')
  await page.click('.speech-tile >> text=Forward dominance')  // sentence case since 2.0.0
  await page.click('.action-bar >> text=Confirm')
  await page.click('text=/^Start career$/i') // sentence case since 2.0.0
  await page.waitForSelector('.tut-box')
  await page.click('.tut-close .btn')
  await page.waitForSelector('.bottom-nav')

  // walk to the first kick-off
  for (let i = 0; i < 40; i++) {
    if (await page.locator('text=Kick off').count()) break  // sentence case since 2.0.0
    if (await page.locator('text=On to the week').count()) { await page.click('text=On to the week'); continue }  // sentence case since 2.0.0
    if (await page.locator('text="Next story"').count()) { await page.click('text="Next story"'); continue }  // sentence case since 2.0.0
    await page.click('.continue-btn')
    await page.waitForTimeout(160)
  }
  await page.locator('text="Kick off"').first().click()  // sentence case since 2.0.0
  try {
    await page.locator('.talk-modal').waitFor({ timeout: 3000 })
    await page.click('.talk-modal .speech-tile >> text=Calm the nerves'); await page.locator('.talk-heard .btn.gold').click({ timeout: 1500 }).catch(() => {})
  } catch { /* a talk was already given */ }
  try {
    await page.locator('text="Take the field"').waitFor({ timeout: 2500 })  // sentence case since 2.0.0
    await page.click('text="Take the field"'); await page.locator('.talk-heard .btn.gold').click({ timeout: 1500 }).catch(() => {})  // sentence case since 2.0.0
  } catch { /* clean sheet, no ready check */ }
  await page.waitForSelector('.scoreboard', { timeout: 15000 })

  // the decoration IS off
  const score = await anim('.scoreboard .score')
  say(`  score pop under reduced motion: ${score?.name} ${score?.dur}`)
  ok(!!score && parseFloat(score.dur) < 0.01, 'the score pop is collapsed to nothing')

  // and the highlight banner (1.8.0) is SHOWN, not animated in: under reduced
  // motion the clip jumps to the grounding and the banner has to be there at
  // once, at full opacity, rather than collapsed to its hidden first frame
  const banner = await page.evaluate(async () => {
    const d = document.createElement('div')
    d.className = 'hl-banner'
    document.body.appendChild(d)
    // wait for the animation itself to finish, not two frames: on a loaded
    // machine two frames came round before the 0.01ms animation had been
    // ticked, and the opacity read was its first frame (full suite, 1.8.0)
    await Promise.all(d.getAnimations().map(a => a.finished.catch(() => null)))
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))
    const cs = getComputedStyle(d)
    const out = { dur: cs.animationDuration, opacity: cs.opacity }
    d.remove()
    return out
  })
  say(`  highlight banner under reduced motion: ${banner.dur}, opacity ${banner.opacity}`)
  ok(parseFloat(banner.dur) < 0.01, 'the highlight banner does not slide in')
  ok(Number(banner.opacity) === 1, 'and is fully shown, so the try is still announced')

  // ---- the possession strip moves on the compositor -----------------------
  //
  // Reported by a closed-testing tester on 13 Sep 2026: "the graphs/charts that
  // update over time do not animate smoothly ... the graph appears to lag,
  // stutter, or update in small jumps rather than transitioning fluidly."
  //
  // The strip was `transition: width` on the fill and `transition: left` on the
  // needle. Both are LAYOUT properties, computed on the main thread every
  // frame, so they stutter exactly when the main thread is busy - which during
  // a live match it was, because every state change also cost a structured
  // clone of the whole career (see the save queue in store.ts).
  //
  // Reduced motion collapses the DURATION of these, not the property, so this
  // reads the property and holds the strip to transform. A future edit that
  // puts width or left back would pass every visual check and quietly move the
  // animation back onto the thread the engine is using.
  const strip = await page.evaluate(() => {
    const pick = (sel) => {
      const el = document.querySelector(sel)
      if (!el) return null
      const cs = getComputedStyle(el)
      return { prop: cs.transitionProperty, transform: cs.transform !== 'none' }
    }
    return { home: pick('.l10-home'), track: pick('.momo-track') }
  })
  const layoutish = /\b(width|left|top|height|margin|padding)\b/
  ok(!!strip.home, 'the possession fill is on the match screen')
  ok(!!strip.home && /transform/.test(strip.home.prop),
     `the fill transitions transform (${strip.home?.prop})`)
  ok(!!strip.home && !layoutish.test(strip.home.prop),
     'and transitions no layout property at all')
  ok(!!strip.track, 'the momentum needle rides a track')
  ok(!!strip.track && /transform/.test(strip.track.prop),
     `the needle's track transitions transform (${strip.track?.prop})`)
  ok(!!strip.track && !layoutish.test(strip.track.prop),
     'and not left, which is what made it judder')

  // play it out
  await skipTo(page, 'Start second half')  // sentence case since 2.0.0
  await tapPast(page, 'text="Start second half"')  // sentence case since 2.0.0
  await page.waitForTimeout(300)
  await skipTo(page, 'Play the final quarter')  // sentence case since 2.0.0
  await tapPast(page, 'text="Play the final quarter"')  // sentence case since 2.0.0
  await page.waitForTimeout(300)
  await skipTo(page, 'Continue to results')  // sentence case since 2.0.0

  // NO STAMP AT FULL TIME (Craig, 17 Dec, ac34965c: "full time goes straight
  // to the review: the victory/defeat stamp is gone"). The reduced-motion
  // guard it needed has nothing left to guard, so the check is that nothing is
  // parked over the pitch at the whistle, with motion reduced or allowed.
  const early = await anim('.ft-stamp')
  ok(!early, 'no full-time stamp over the pitch at the whistle (it was removed, 17 Dec)')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const normal = await anim('.ft-stamp')
  ok(!normal, 'nor with motion allowed')
  await page.waitForSelector('text=Continue to results', { timeout: 5000 }).then(() => ok(true, 'full time still offers the way on to the results')).catch(() => ok(false, 'full time still offers the way on to the results'))  // sentence case since 2.0.0

  ok(errs.length === 0, `no console errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
} catch (e) {
  say('PROBE THREW: ' + (e?.message ?? e))
  fails++
  await page.screenshot({ path: '/tmp/motionprobe-fail.png' }).catch(() => {})
} finally {
  await browser.close().catch(() => {})
  server.stop()
}

say(fails ? `\nMOTION PROBE FAILED (${fails})` : '\nMOTION PROBE PASSED: calm, and still says what happened')
done(fails)
