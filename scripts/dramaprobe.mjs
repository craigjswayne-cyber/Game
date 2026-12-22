// Probe: the match ANIMATION reads the match, not the clock.
//
// The owner played four games live on 25 August and said: "the animation of
// match play needs working on to be more realistic. it should reflect momentum
// and possession. it should build and make you edgy if the score is close."
//
// He was right, and the cause was one line. The ball on the pitch mock-up sat
// at `50 + dir * (10 + min % 20)` - a SAWTOOTH ON THE CLOCK. It crawled up the
// field for twenty minutes, snapped back to halfway and did it again, and none
// of it had ever had anything to do with the game being played. Two centimetres
// above it the scoreboard drew ctx.momo, a real tuned momentum figure, on a
// needle. The presentation had the number and did not read it.
//
// v1.1.1 (docs/match-drama.md) reads it:
//   territory = 50 + momo * 30, nudged +-9 by whose event this was
//   tension   = late * close, and the beat between events stretches by up to
//               60% when both are true
//   a band on the scoreboard names the state, STATIC, because reduced motion
//               collapses every duration in this codebase
//
// So this probe holds all three, and holds them the only way that means
// anything: by driving a real match and reading the actual pixels the actual
// renderer produced.
//
//   1. the territory the live stats show is the mean of where the engine has
//      had the ball (1.8.0: the always-on pitch is gone; the numbers are what
//      carry the state of the game between highlights)
//   2. and it settles into a rugby-looking share rather than swinging
//   3. a one-score finish paces slower than a rout, measured on the wall clock
//   4. the band appears only when late AND close, and says the right thing
//
// Run: node scripts/dramaprobe.mjs   (needs a fresh npm run build)
import { chromium } from 'playwright-core'
import { writeSync, readFileSync } from 'node:fs'
import { startPreview } from './lib/preview.mjs'
import { ok, done } from './lib/probe.mjs'

const say = s => writeSync(1, s + '\n')

const server = await startPreview(0, 3000)
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM ?? '/opt/pw-browsers/chromium' })
const page = await browser.newPage({ viewport: { width: 412, height: 915 } })
await page.addInitScript(() => localStorage.setItem('rm-night', '1'))
// Pin the world. store.start() draws its seed from Math.random(), so every run
// of this probe used to drive a DIFFERENT match, and the sample it measures is
// one half of it: across three local runs the open-play count came out 12, 19
// and 17 against a floor of 10. On main @ab1b7e7 it came out 9 and took the
// Gate red on a commit that had touched nothing but another probe. The
// measurement here is about the renderer, not about which match turns up, so
// the match is made repeatable - a real generator, not a constant, because the
// app is entitled to expect Math.random() to vary.
await page.addInitScript(() => {
  let a = 0x9e3779b9
  Math.random = () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
})

try {
  await page.goto(`${server.origin}/`)
  await page.waitForSelector('text=RUGBY', { timeout: 20000 })
  await page.click('text=New Career')
  await page.waitForSelector('text=English Premier Division')
  await page.click('text=English Premier Division')
  await page.waitForSelector('.club-tile')
  await page.click('.tile >> text=Northampton')
  await page.waitForSelector('text=Star player')  // sentence case since 2.0.0
  await page.click('.action-bar >> text=Confirm')
  await page.fill('input[placeholder="e.g. A. Gaffer"]', 'Drama')
  await page.click('.speech-tile >> text=Forward dominance')  // sentence case since 2.0.0
  await page.click('.action-bar >> text=Confirm')
  await page.click('text=/^Start career$/i') // sentence case since 2.0.0
  await page.waitForSelector('.tut-box', { timeout: 20000 })
  await page.click('.tut-close .btn')

  for (let tap = 0; tap < 10; tap++) {
    if (await page.locator('text="Kick off"').count()) break  // sentence case since 2.0.0
    await page.click('.continue-btn', { timeout: 5000 }).catch(() => {})
    await page.waitForTimeout(450)
  }
  await page.waitForSelector('text="Kick off"', { timeout: 20000 })  // sentence case since 2.0.0
  await page.locator('text="Kick off"').first().click()  // sentence case since 2.0.0
  await page.locator('.talk-modal').waitFor({ timeout: 6000 })
  await page.click('.talk-modal .speech-tile >> nth=0'); await page.locator('.talk-heard .btn.gold').click({ timeout: 1500 }).catch(() => {})
  try {
    await page.locator('text="Take the field"').waitFor({ timeout: 2500 })  // sentence case since 2.0.0
    await page.click('text="Take the field"'); await page.locator('.talk-heard .btn.gold').click({ timeout: 1500 }).catch(() => {})  // sentence case since 2.0.0
  } catch { /* clean sheet, no warning to clear */ }
  await page.waitForSelector('.scoreboard', { timeout: 20000 })

  // ---- 0. what Skip decided for you
  //
  // The owner played four matches and asked whether the touchline calls were
  // still in the game. They were - Skip was taking every one of them at the
  // posts and never saying a word. A decision is forced here rather than
  // waited for, so this tests the reporting on every run and not on the 70%
  // of first halves that happen to produce a kickable penalty.
  const skipped = await page.evaluate(async () => {
    const S = () => window.rugbyStore.getState()
    const frame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))
    S().liveMatch.ctx.decision = { kind: 'penalty', min: S().liveMatch.ctx.events.at(-1)?.min ?? 5 }
    S().skipToBreak()
    await frame()
    const el = document.querySelector('.skip-took')
    const took = S().liveMatch.skipTook
    S().startSecondHalf()
    await frame()
    return { took, note: el ? el.textContent.trim() : null, after: !!document.querySelector('.skip-took') }
  })
  ok(skipped.took >= 1, `Skip counts the calls it answers (${skipped.took})`)
  ok(!!skipped.note && /\d/.test(skipped.note), `and the scoreboard says so: "${skipped.note}"`)
  ok(skipped.after === false, 'and the note goes when play restarts - it is about the skip, not the match')

  // ---- 1-2. drive the rest of the match, sampling what the renderer drew
  //
  // The reveal is driven by hand rather than by the component's own timer, for
  // one reason that matters: advanceLive() sets the store and THEN React
  // renders, so the momo read after the call is exactly the momo the render
  // used. Waiting on a heartbeat would sample a moving target - which is how
  // the first two attempts at measuring the kick animation went wrong.
  const samples = await page.evaluate(async () => {
    const S = () => window.rugbyStore.getState()
    const frame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))
    const out = []
    const homeId = S().liveMatch.fixture.homeId
    for (let i = 0; i < 500; i++) {
      const lm = S().liveMatch
      if (!lm) break
      if (lm.ctx.seg === 3 && lm.cursor >= lm.ctx.events.length) break
      if (lm.ctx.decision) { S().decide('posts'); continue }   // answer the touchline
      if (lm.ctx.awaiting) { S().startSecondHalf(); continue } // and the intervals
      if (!lm.playing) S().matchCursor(lm.cursor, true)
      S().advanceLive()
      await frame()
      const now = S().liveMatch
      if (!now) break
      const ev = now.ctx.events[now.cursor - 1]
      // 1.8.0: no always-on pitch; territory is a row of the live stats
      const row = [...document.querySelectorAll('.live-stats .ls-row')][1]
      if (!ev || !row) continue
      const shown = now.ctx.events.slice(0, now.cursor).filter(e => e.fld != null)
      const mean = shown.length ? shown.reduce((a, e) => a + e.fld, 0) / shown.length : 50
      // and the scoring rows read the ticker, not the engine a tick ahead:
      // the tries and kicks on the stats must add up to the scoreboard
      const byLabel = l => [...document.querySelectorAll('.live-stats .ls-row')].find(r => r.querySelector('.ls-label')?.textContent === l)
      const two = r => [...r.querySelectorAll(':scope > b')].map(b => b.textContent)
      const tries = two(byLabel('Tries')).map(Number)
      const kicks = two(byLabel('Kicks at goal')).map(x => x.split('/').map(Number))
      const score = [ev.homeScore ?? 0, ev.awayScore ?? 0]
      const adds = [0, 1].every(i => { const kp = score[i] - 5 * tries[i]; return kicks[i][0] <= kicks[i][1] && kp >= 2 * kicks[i][0] && kp <= 3 * kicks[i][0] })
      out.push({
        home: parseInt(row.querySelector('b').textContent), away: parseInt(row.querySelectorAll('b')[1].textContent),
        want: Math.round(mean), fld: ev.fld ?? null, type: ev.type, fx: ev.fx ?? null,
        adds, sheet: `${score.join('-')} tries ${tries.join('-')} kicks ${kicks.map(k => k.join('/')).join(' ')}`,
      })
    }
    return out
  })

  say(`  drove the rest of the match: ${samples.length} revealed events with the live stats up`)
  // a floor against a broken harness, not a claim about the match: the drive
  // is one second half, and its length is whatever that half produced
  ok(samples.length >= 15, `enough of the match to measure (${samples.length})`)
  // TERRITORY IS WHERE THE ENGINE HAS HAD THE BALL: the mean of every line's
  // field position so far, home share out of 100. Not a count of lines either
  // side of halfway, which swung to 0 and 100 on a handful of early lines.
  const wrong = samples.filter(s => s.home !== s.want || s.home + s.away !== 100)
  ok(wrong.length === 0, `territory on screen IS the mean field position, every line (${wrong.length} wrong${wrong[0] ? `, e.g. ${JSON.stringify(wrong[0])}` : ''})`)
  const ahead = samples.filter(s => !s.adds)
  ok(ahead.length === 0, `the tries and kicks on the stats add up to the scoreboard on every line (${ahead.length} that did not${ahead[0] ? `, e.g. ${ahead[0].sheet}` : ''})`)
  const late = samples.slice(Math.floor(samples.length / 2))
  ok(late.every(s => s.home >= 10 && s.home <= 90), 'and by the second half of the drive it reads like rugby, not 0% or 100%')
  const steps = samples.slice(1).map((s, i) => Math.abs(s.home - samples[i].home))
  ok(Math.max(...steps.slice(10)) <= 4, `and settles: after the first few lines it moves a point or two a line (max ${Math.max(...steps.slice(10))})`)

  // ---- 3-4. pacing and the band, on fabricated end-games
  //
  // The match is at full time and every event is on the books, so the cursor
  // can be wound back and the tail REPLAYED - advanceLive only reveals when
  // the cursor trails the events, so nothing is re-simulated and the engine is
  // not touched. Rewriting the scores on those stored events is what lets one
  // real match be both a nail-biter and a rout.
  const measure = (margin, fromMin, k) => page.evaluate(async ([margin, fromMin, k]) => {
    const S = () => window.rugbyStore.getState()
    const frame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))
    const lm = S().liveMatch
    const evs = lm.ctx.events
    // the last k events at or past that minute, backed off the end so the
    // window always fits: a cursor at events.length is full time, and full
    // time reveals nothing
    const first = evs.findIndex(e => e.min >= fromMin)
    const start = Math.max(1, Math.min(first < 0 ? evs.length : first, evs.length - 1 - k))
    if (start + k >= evs.length) return { bad: `no ${fromMin}' tail (${evs.length} events)` }
    for (const e of evs) { e.homeScore = 40; e.awayScore = 40 - margin }
    // THE MINUTE IS FABRICATED TOO (1.9.17), as bandAt's is below and for the
    // same reason. The stretch is late x close, so three lines at 68' stretch
    // far less than three at 76', and which minutes one generated match puts
    // its lines on is not what this measures: 1.9.17's penalty mark re-dealt
    // the match, the window landed earlier, and the ratio read 1.12x with the
    // pacing code untouched. Both runs now replay the same lines at 76'.
    const kept = evs.slice(start - 1, start + k + 1).map(e => e.min)
    for (let i = start - 1; i <= start + k; i++) if (evs[i]) evs[i].min = Math.max(evs[i].min, 76)
    S().matchCursor(start, true)
    await frame()
    const t0 = performance.now()
    while (S().liveMatch && S().liveMatch.cursor < start + k) {
      if (performance.now() - t0 > 40000) break
      await new Promise(r => setTimeout(r, 15))
    }
    const ms = performance.now() - t0
    S().matchCursor(start, false)
    kept.forEach((m, j) => { if (evs[start - 1 + j]) evs[start - 1 + j].min = m })
    return { ms, per: ms / k }
  }, [margin, fromMin, k])

  /** Park the ticker on an event at roughly `atMin` with a fabricated margin,
   *  and report what the scoreboard says about it. */
  const bandAt = (margin, atMin) => page.evaluate(async ([margin, atMin]) => {
    const S = () => window.rugbyStore.getState()
    const frame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))
    const evs = S().liveMatch.ctx.events
    for (const e of evs) { e.homeScore = 40; e.awayScore = 40 - margin }
    // An event to stand on - any event, never the final one: a cursor at
    // events.length is full time, and full time is not tense, it is over.
    // The minute is then FABRICATED onto it, exactly like the scores above,
    // and for the same reason. Two rounds of depending on the generated
    // match's own minutes both lost: asking for an event at 76' failed the
    // run whose match had nothing past 74', and falling back to the last
    // event "while it is still late" (≥70') failed the next run, because
    // late is not one threshold - the band needs late × close > 0.45, so
    // level shows from 67', a kick in it from 70', but a SCORE in it
    // (close = 4/7) needs 75' - and a 74' stand-in banded for two margins
    // and rendered null for the third. This assertion is about what the
    // band SAYS at a margin, not about where one match's events happened
    // to land, so the minute is now part of the fixture: park on the event
    // and make it minute atMin. Every run tests the same three sentences.
    let idx = -1
    for (let i = 0; i < evs.length - 1; i++) if (evs[i].min >= atMin) { idx = i; break }
    if (idx < 0) idx = evs.length - 2
    if (idx < 0) return { bad: `a match with ${evs.length} events has no event to park on` }
    evs[idx].min = atMin
    S().matchCursor(idx + 1, false)
    await frame()
    const band = document.querySelector('.tense-band')
    return { min: evs[idx].min, band: band ? band.textContent.trim() : null }
  }, [margin, atMin])

  const K = 3
  const rout = await measure(30, 68, K)   // 40-10 with a dozen to go: over
  const tight = await measure(0, 68, K)   // 40-40 with a dozen to go: not over
  for (const [name, r] of [['rout', rout], ['tight', tight]]) if (r.bad) ok(false, `${name}: ${r.bad}`)

  say(`  pacing: rout ${rout.per?.toFixed(0)}ms/event, one-score ${tight.per?.toFixed(0)}ms/event`)
  ok(tight.per > rout.per * 1.2, `a one-score finish is paced slower than a rout (${(tight.per / rout.per).toFixed(2)}x)`)
  // The base tick comes out of MatchDay itself rather than a number typed in
  // here. It was 900ms and became 1600ms in 1.5.5, when Slow was found not to
  // be slow, and this line failed for no reason except that it had memorised
  // the old one. A rout gets no tension stretch, so the tick a rout runs at IS
  // the base; the 15% is measurement slack, not a tolerance on the pacing.
  const slowMs = Number(readFileSync('src/ui/screens/matchday/Live.tsx', 'utf8')
    .match(/matchday\.spdSlow['"],\s*ms:\s*(\d+)/)?.[1] ?? 0)
  ok(slowMs > 0, `MatchDay still names the Slow tick (${slowMs}ms)`)
  ok(rout.per < slowMs * 1.15, `and the rout keeps the speed the manager chose (${rout.per?.toFixed(0)}ms, Slow is ${slowMs})`)

  const bBlow = await bandAt(30, 74)   // late, but long since decided
  const bEarly = await bandAt(0, 20)   // level, but it is the first quarter
  const bLevel = await bandAt(0, 74)   // both
  const bKick = await bandAt(3, 76)    // a penalty in it
  const bScore = await bandAt(6, 76)   // a converted try in it
  for (const [name, r] of [['blowout', bBlow], ['early', bEarly], ['level', bLevel], ['kick', bKick], ['score', bScore]]) {
    if (r.bad) ok(false, `${name}: ${r.bad}`)
  }
  ok(bBlow.band === null, `no tension band in a blowout (${bBlow.min}', 30 points in it)`)
  ok(bEarly.band === null, `and none at ${bEarly.min}', level or not - it is not late`)
  ok(!!bLevel.band && /\d/.test(bLevel.band), `level and late says so: "${bLevel.band}"`)
  ok(!!bKick.band && bKick.band !== bLevel.band, `three points in it says something else: "${bKick.band}"`)
  ok(!!bScore.band && bScore.band !== bKick.band && bScore.band !== bLevel.band, `and a try in it a third: "${bScore.band}"`)
} catch (e) {
  ok(false, `the harness threw: ${String(e).split('\n')[0].slice(0, 200)}`)
} finally {
  await browser.close().catch(() => {})
  server.stop()
}

done('DRAMA PROBE', 'the pitch reads the match, and the clock knows when to slow down', { exit: true })
