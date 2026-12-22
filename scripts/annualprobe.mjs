// The Annual is a real gate (round 25C).
//
// User: "when a season is complete - there should be a forced page that says
// 'ready for a new season?' Records of the last season should be backed up."
// This drives a career to the rollover through the real UI, and holds the
// game to three promises: the Annual page appears, Continue cannot slip past
// it, and its one button is the only way into the new season.
import { chromium } from 'playwright-core'
import { done, startPreview } from './lib/preview.mjs'
import { writeSync } from 'node:fs'

const server = await startPreview(0, 2500)
const say = s => writeSync(1, s + '\n')
let fails = 0
const ok = (cond, what) => { say(`${cond ? '  ok  ' : 'FAIL  '}${what}`); if (!cond) fails++ }

const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM ?? '/opt/pw-browsers/chromium' })
const page = await browser.newPage({ viewport: { width: 412, height: 915 } })

/**
 * SAY WHICH STEP FAILED. This probe failed three suite runs with nothing but
 * "page.click: Timeout 30000ms exceeded" - no selector, no screen, no clue -
 * and passed every time it was run by hand. Two rounds were spent guessing at
 * it, which is two rounds too many: a harness that cannot say what it was
 * doing when it broke is not a harness, it is a rumour. Every step through the
 * wizard now names itself, and a failure prints the step, the URL and what was
 * actually on the screen at the time.
 */
const step = async (what, fn) => {
  try {
    await fn()
  } catch (e) {
    const seenNow = await page.evaluate(() => ({
      title: document.querySelector('h1')?.textContent?.trim() ?? '(no h1)',
      buttons: [...document.querySelectorAll('button')].slice(0, 8).map(b => (b.textContent || '').trim().slice(0, 24)),
      body: (document.body.innerText || '').replace(/\s+/g, ' ').slice(0, 160),
    })).catch(() => null)
    console.log(`FAIL  step "${what}" broke: ${(e.message || e).toString().split('\n')[0]}`)
    if (seenNow) {
      console.log(`        screen was "${seenNow.title}" · buttons: ${seenNow.buttons.join(' / ')}`)
      console.log(`        text: ${seenNow.body}`)
    }
    throw e
  }
}

try {
  await page.goto(`${server.origin}/`)
  await step('title screen appears', () => page.waitForSelector('text=RUGBY', { timeout: 15000 }))
  await step('tap New Career', () => page.click('text=New Career', { timeout: 15000 }))
  await step('league list appears', () => page.waitForSelector('text=English Premier Division', { timeout: 15000 }))
  await step('tap Gallagher Premiership', () => page.click('text=English Premier Division', { timeout: 15000 }))
  await step('club tiles appear', () => page.waitForSelector('.club-tile', { timeout: 15000 }))
  await step('tap Northampton', () => page.click('.tile >> text=Northampton', { timeout: 15000 }))
  await step('squad preview appears', () => page.waitForSelector('text=Star player', { timeout: 15000 }))  // sentence case since 2.0.0
  await step('confirm the club', () => page.click('.action-bar >> text=Confirm', { timeout: 15000 }))
  await step('name field appears', () => page.waitForSelector('input[placeholder="e.g. A. Gaffer"]', { timeout: 15000 }))
  await step('type a manager name', () => page.fill('input[placeholder="e.g. A. Gaffer"]', 'Annual'))
  await step('origin tiles appear', () => page.waitForSelector('.speech-tile >> text=Forward dominance', { timeout: 15000 }))  // sentence case since 2.0.0
  await step('pick an origin', () => page.click('.speech-tile >> text=Forward dominance', { timeout: 15000 }))  // sentence case since 2.0.0
  await step('confirm the manager', () => page.click('.action-bar >> text=Confirm', { timeout: 15000 }))
  await step('start button appears', () => page.waitForSelector('text=/^Start career$/i', { timeout: 15000 }))
  await step('tap Start Career', () => page.click('text=/^Start career$/i', { timeout: 15000 }))
  await step('tutorial appears', () => page.waitForSelector('.tut-box', { timeout: 15000 }))
  await step('close the tutorial', () => page.click('.tut-close .btn', { timeout: 15000 }))
  await step('the game is up', () => page.waitForSelector('.bottom-nav', { timeout: 15000 }))

  // Drive the settle loop through the store rather than 400 taps of Continue:
  // processWeekAndAdvance is what the button ultimately calls week by week, and
  // the store's continueWeek picks up the annual stamp on the LANDING, which is
  // the piece under test. So settle 44 weeks headless-in-page, then let the
  // real Continue button take the career across the boundary.
  await page.evaluate(async () => {
    // drive a whole season the way a real thumb would, at machine speed: clear
    // the desk, Continue through the day flow, and hand any matchday to the
    // assistant's Instant result. Stops the moment the rollover stamps annual.
    // 900 was sized before the desk gate existed. Continue spends taps on the
    // desk now - one to hand the unread pile to the reader and, in v1.1.12,
    // one more to leave it - so a 44-week season costs more iterations than it
    // did and the loop ran out before the rollover stamped anything: the
    // Annual never appeared and the wait timed out on a page that was fine.
    // The desk is cleared here too, which is what the comment above already
    // claimed this loop did.
    // BOUNDED BY PROGRESS, AND PROGRESS MEASURED IN SECONDS. This loop has been
    // given a bigger fixed budget twice (900, then 2500) and each time a later
    // change made a season cost more taps and it silently ran out again -
    // reporting "the rollover stamped the Annual" as a failure on a page that
    // was perfectly healthy. Watching the clock instead of counting taps fixed
    // that, but the stall was still counted in ITERATIONS (400 of them, 5ms
    // apart), and an iteration is not a unit of time: under the load of a full
    // suite - a hundred and fifty probes deep, Chromium after Chromium - the
    // same 400 iterations buy a fraction of the wall-clock they buy on an idle
    // machine. It failed inside the suite and passed alone on the identical
    // build, twice, which is the signature.
    //
    // So the stall is counted in SECONDS, which means the same thing on a loaded
    // machine as on an empty one. That was right and still not enough: it
    // watched the WEEK, and the week is the one thing that legitimately does
    // not move while a match is being resolved. Deep in the browser suite, a
    // matchday can spend longer than the stall window with the loop working
    // perfectly - and it failed on main, having passed alone on the same build,
    // for the fourth time in this loop's life.
    //
    // Progress is now anything moving: the week, the match appearing or
    // finishing, its cursor advancing through the events, the screen changing.
    // A stall is none of those for twenty seconds, and the loop SAYS it stalled
    // rather than leaving the next reader to infer it from a failed assertion
    // three lines further down - which is how the last three of these were
    // diagnosed, slowly and twice.
    let lastMark = ''
    let movedAt = Date.now()
    window.__annualStall = null
    try {
    const startSeason = window.rugbyStore.getState().game?.season ?? 0
    for (let guard = 0; guard < 20000; guard++) {
      const st = window.rugbyStore.getState()
      if (!st.game || st.game.annual) break
      // THE PROBE'S SUBJECT IS THE GATE, NOT SURVIVAL. Autopilot - instant
      // results, press unanswered, the board ignored - gets sacked about every
      // other run, and a sacked manager gets no Annual: rollover.ts stamps it
      // only when employed. So the loop rolled through twenty-seven seasons of
      // unemployment and the guard ran out in silence. That, not load, was
      // every "passed alone, failed in the suite" this probe has ever had.
      // Keep the board content; survival is careerprobe's business.
      const club = st.game.clubs?.[st.game.userClubId]
      if (club && !st.game.unemployed) club.boardConfidence = Math.max(club.boardConfidence ?? 50, 70)
      // and if the gate STILL fails to engage, say the true thing loudly: a
      // rollover has happened and no Annual was stamped
      if ((st.game.season ?? 0) > startSeason) {
        window.__annualStall = `rolled into season ${st.game.season} with no Annual (unemployed: ${!!st.game.unemployed})`
        break
      }
      if (st.game.unemployed) {
        window.__annualStall = `the manager was sacked in week ${st.game.week} - no club, no Annual`
        break
      }
      const lm = st.liveMatch
      const mark = [
        (st.game.season ?? 0) * 100 + (st.game.week ?? 0),
        lm ? `m${lm.cursor}${lm.done ? 'd' : ''}` : 'no-match',
        st.nav[st.nav.length - 1]?.screen ?? '',
      ].join('|')
      if (mark !== lastMark) { lastMark = mark; movedAt = Date.now() }
      else if (Date.now() - movedAt > 20000) {
        window.__annualStall = `nothing moved for 20s at ${mark} (iteration ${guard})`
        break
      }
      for (const o of st.game.offers) if (o.status === 'pending' && o.forUser) o.status = 'rejected'
      for (const n of st.game.news) { n.read = true }
      for (const q of st.game.press) q.answered = true
      const screen = st.nav[st.nav.length - 1]?.screen
      // the 220ms double-tap guard is for thumbs, not for this loop
      window.rugbyStore.setState({ lastAdvanceAt: 0 })
      if (st.liveMatch) { st.instantResult() }
      else if (screen === 'matchday') { st.instantResult() }
      else st.continueWeek()
      await new Promise(r => setTimeout(r, 5))
      if (guard === 19999) window.__annualStall = 'the 20000-iteration guard ran out - the loop was alive but the season never ended'
    }
    } catch (e) {
      // the loop used to die into a silent catch and surface three asserts
      // later as a failure about the Annual. Name the actual killer.
      window.__annualStall = `the drive loop THREW: ${e && e.stack ? e.stack.split('\n').slice(0, 4).join(' | ') : e}`
    }
  }).catch(() => {})
  await page.waitForTimeout(600)

  // if the settle loop gave up, say so HERE. Every previous time this happened
  // it surfaced as "the rollover stamped the Annual" failing, which is a true
  // statement about a symptom and tells you nothing about the cause.
  const stalled = await page.evaluate(() => window.__annualStall ?? null)
  if (stalled) console.log(`  note  the settle loop stalled: ${stalled}`)

  const annualSet = await page.evaluate(() => !!window.rugbyStore.getState().game.annual)
  if (!annualSet) {
    // final continue taps across the boundary through the real button
    for (let i = 0; i < 20; i++) {
      if (await page.evaluate(() => !!window.rugbyStore.getState().game.annual)) break
      await page.evaluate(() => { window.rugbyStore.setState({ lastAdvanceAt: 0 }); window.rugbyStore.getState().continueWeek() })
      await page.waitForTimeout(60)
    }
  }
  ok(await page.evaluate(() => !!window.rugbyStore.getState().game.annual),
    'the rollover stamped the Annual')

  // Continue must land on the page, not the new season
  await page.evaluate(() => { window.rugbyStore.setState({ lastAdvanceAt: 0 }); window.rugbyStore.getState().continueWeek() })
  await page.waitForTimeout(400)
  await page.waitForSelector('text=Ready for a new season', { timeout: 8000 })
  ok(true, 'Continue lands on the Annual page')

  // and pressing Continue again goes nowhere else
  await page.evaluate(() => { window.rugbyStore.setState({ lastAdvanceAt: 0 }); window.rugbyStore.getState().continueWeek() })
  await page.waitForTimeout(300)
  ok(await page.locator('text=Ready for a new season').count() > 0,
    'a second Continue stays on the Annual - the gate holds')

  // THE MATCH DOOR IS A DOOR TOO (user: "i haven't pressed new season yet
  // but its restarted in the background"). Continue was gated; the Team
  // screen's MATCHDAY button was not, and three quick pre-season kick-offs
  // played the new season to week 4 - then week 6 - behind the Annual. Walk
  // that exact path: stand on the matchday screen, ask for the assistant's
  // result and a kick-off, and the week must not turn - the tap must land
  // back on the Annual with the stamp intact.
  const leak = await page.evaluate(async () => {
    const st = window.rugbyStore.getState()
    const before = { week: st.game.week, season: st.game.season }
    st.go('matchday')
    window.rugbyStore.setState({ lastAdvanceAt: 0 })
    window.rugbyStore.getState().instantResult()
    await new Promise(r => setTimeout(r, 60))
    if (window.rugbyStore.getState().nav.at(-1)?.screen !== 'annual') {
      window.rugbyStore.getState().go('matchday')
    }
    window.rugbyStore.setState({ lastAdvanceAt: 0 })
    window.rugbyStore.getState().kickOff()
    await new Promise(r => setTimeout(r, 60))
    const s2 = window.rugbyStore.getState()
    return {
      before, after: { week: s2.game.week, season: s2.game.season },
      live: !!s2.liveMatch, screen: s2.nav[s2.nav.length - 1]?.screen, annual: !!s2.game.annual,
    }
  })
  ok(leak.after.week === leak.before.week && leak.after.season === leak.before.season && !leak.live,
    `a kick-off behind the Annual cannot turn the week (week ${leak.before.week} -> ${leak.after.week}, live ${leak.live})`)
  ok(leak.screen === 'annual' && leak.annual,
    `and the tap lands on the Annual with the stamp intact (landed on "${leak.screen}")`)

  // the one door out
  await step('the Annual door appears', () => page.waitForSelector('text=Ready for a new season', { timeout: 15000 }))

  // AND IF IT WILL NOT OPEN, SAY WHY. Main run 32901617528 failed here with
  // 'page.click: Timeout 15000ms exceeded' and nothing else - the button was
  // visible (the step above passed) and then would not take a click for
  // fifteen seconds. That message names no cause, and Playwright's actionability
  // checks are four different failures wearing one word: not stable, not
  // hit-testable, disabled, or covered. The path reproduces clean here, at 6x
  // CPU throttling as well, so the next occurrence has to arrive already
  // diagnosed or it costs another 34-minute round to learn nothing again.
  //
  // Every line is FAIL-prefixed on purpose: suite.sh reports a failing probe by
  // grepping for FAIL, so a diagnosis written any other way does not survive
  // the trip into the CI log. (It now keeps the three lines under each FAIL
  // too, but the prefix is what makes this readable on its own.)
  const doorLook = () => page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find(x => /Ready for a new season/.test(x.textContent || ''))
    const over = [...document.querySelectorAll('.modal, .tut-box, .sheet, .overlay, .backdrop, .talk-modal')]
      .map(e => e.className).slice(0, 4)
    if (!b) return { found: false, over }
    const r = b.getBoundingClientRect()
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
    const cs = getComputedStyle(b)
    return {
      found: true, over,
      box: `${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)}x${Math.round(r.height)} of ${innerWidth}x${innerHeight}`,
      inView: r.top >= 0 && r.bottom <= innerHeight,
      topAtCentre: top ? `${top.tagName}.${top.className}`.slice(0, 60) : '(nothing)',
      covered: top ? !(top === b || b.contains(top)) : true,
      disabled: b.disabled, pointerEvents: cs.pointerEvents, animation: cs.animationName,
    }
  }).catch(e => ({ lookFailed: String(e).slice(0, 80) }))
  // A TROPHY COVERS THE DOOR, and it is supposed to. Main run 33060497370
  // failed the click below with the diagnosis this file was built to give:
  // topAtCentre DIV.celebrate-veil, covered: true. The season the probe
  // played happened to end in silverware, and the trophy moment is a
  // full-screen tap-to-dismiss veil (z-index 200) drawn over whatever is
  // underneath - including the Annual. A player taps the celebration and
  // then presses the door; the probe now does the same. Bounded, because
  // a double can queue a second celebration behind the first.
  for (let i = 0; i < 5 && await page.locator('.celebrate-veil').count(); i++) {
    await page.locator('.celebrate-veil').click()
    await page.waitForTimeout(350)
  }
  try {
    await page.click('text=Ready for a new season', { timeout: 15000 })
  } catch (e) {
    say(`FAIL  the Annual door would not take a click: ${JSON.stringify(await doorLook())}`)
    for (const line of String(e.message || e).split('\n').slice(0, 8)) say(`FAIL    ${line.trim()}`)
    throw e
  }
  await page.waitForTimeout(500)
  const after = await page.evaluate(() => {
    const s = window.rugbyStore.getState()
    return { annual: !!s.game.annual, week: s.game.week, screen: s.nav[s.nav.length - 1]?.screen }
  })
  say(`  after the button: week ${after.week}, screen ${after.screen}`)
  ok(!after.annual, 'the button clears the stamp')
  ok(after.week === 1, 'and the new season stands at week 1')
} catch (e) {
  say(`FAIL  ${e.message.split('\n')[0]}`)
  fails++
} finally {
  await browser.close()
  server.stop()
}

if (fails) { say(`\nANNUAL PROBE FAILED (${fails})`); process.exit(1) }
say('\nANNUAL PROBE PASSED: no season starts without the manager saying so')
done(0)
