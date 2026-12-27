// ---- THE HOSTILE PLAYTHROUGH ----
//
// Every other harness in this repo tests one thing: e2e walks the screens once,
// the soak tests drive the ENGINE for twenty seasons with no browser attached,
// and the layout audits measure a screen that was navigated to directly. None of
// them plays the game.
//
// This one does. Five full seasons on the phone viewport the game is actually
// played on, pressing the button a real thumb presses and dealing with whatever
// appears, and after every single interaction it asks the questions a tester asks:
//
//   did anything reach the console
//   did the error boundary catch a render
//   is there a NaN, an undefined, an [object Object] or an Infinity on screen
//   is the screen blank
//   is the button still doing something, or has the game stopped moving
//   does a mid-season reload come back to the same career
//   do the numbers still add up after 200 weeks
//
// It is deliberately not a script of steps. It is a loop that looks at what is in
// front of it, and the only thing it insists on is that the week keeps advancing.
import { chromium } from 'playwright-core'
import { startPreview } from './lib/preview.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'

const SEASONS = Number(process.env.SOAK_SEASONS ?? 5)
const SHOTS = process.env.SHOTS_DIR || 'shots-soak'
mkdirSync(SHOTS, { recursive: true })

const server = await startPreview(0, 2500)

const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM ?? '/opt/pw-browsers/chromium' })
// the phone he plays on, in the orientation he plays in
const page = await browser.newPage({ viewport: { width: 412, height: 915 } })
// JS heap on the one page the whole run lives on (runtime brief, performance):
// read through CDP at the start, after every season and at the end, so a leak
// across a season of matches shows up as a number rather than a feeling.
const cdp = await page.context().newCDPSession(page)
await cdp.send('Performance.enable')
const heapMB = async () => {
  try {
    const { metrics } = await cdp.send('Performance.getMetrics')
    const m = metrics.find(x => x.name === 'JSHeapUsedSize')
    return m ? (m.value / 1048576).toFixed(1) : '?'
  } catch { return '?' }
}

// ---- THE WATCHDOG: A FROZEN PAGE MUST NAME THE LINE IT IS SPINNING ON ----
//
// Two five-season runs died as harness timeouts with the STUCK detector
// silent. That silence is the tell: the page's own JavaScript stopped
// yielding, so every evaluate and click hung, control never came back to the
// loop, and the kill line at the end read "browser has been closed" - a
// verdict with no clue in it, twice. Chasing it by re-rolling random careers
// is a coin flip an evening long, so instead ANY freeze now testifies: a side
// timer watches the loop's heartbeat, and when nothing has beaten for three
// minutes it pauses V8 over CDP - a pause is delivered as an interrupt, so it
// lands even inside a loop that never yields - and prints the frames it was
// standing in, plus the code around the top one, minified or not.
let lastBeat = Date.now()
const watchdog = setInterval(async () => {
  if (Date.now() - lastBeat < 300_000) return
  clearInterval(watchdog)
  console.log('\nWATCHDOG: the week has not moved in 5 minutes')
  // Two shapes produce that, and lane 1 of the hunt proved they need telling
  // apart: a page whose JavaScript stopped yielding (nothing answers, only a
  // V8 interrupt can name the line), and a page that is perfectly alive while
  // the DRIVER ping-pongs on a screen it cannot clear - every early branch of
  // the main loop ends in `continue`, which skips the STUCK counter at the
  // bottom, so the loop cycles forever and no detector fires. Ask the page
  // first; only a page that will not answer gets the debugger.
  const alive = await Promise.race([
    look().then(v => v).catch(() => null),
    new Promise(r => setTimeout(() => r(null), 10_000)),
  ])
  if (alive) {
    console.log('  the page is RESPONSIVE - the driver is ping-ponging on a screen it cannot clear:')
    console.log(`  title: "${alive.title}"  day:${!!alive.day} live:${!!alive.live} cont:"${alive.cont ?? ''}"`)
    console.log(`  buttons: ${alive.buttons.slice(0, 14).join(' / ')}`)
    await shot('watchdog-pingpong').catch(() => {})
    flaw('PINGPONG', `5 minutes on "${alive.title}" without the week moving; screen saved`, 'watchdog')
    try { writeFileSync(`${SHOTS}/findings.json`, JSON.stringify(findings, null, 2)) } catch { /* logged */ }
    process.exit(3)
  }
  console.log('  the page did not answer - pausing V8 mid-spin')
  try {
    const cdp = await page.context().newCDPSession(page)
    const scriptUrls = new Map()
    cdp.on('Debugger.scriptParsed', e => scriptUrls.set(e.scriptId, e.url))
    await cdp.send('Debugger.enable')
    const paused = new Promise(res => cdp.once('Debugger.paused', res))
    await cdp.send('Debugger.pause')
    const ev = await Promise.race([paused, new Promise(r => setTimeout(() => r(null), 20_000))])
    if (!ev) {
      console.log('  the renderer did not answer the debugger: a process-level hang, not a JS loop')
    } else {
      for (const f of ev.callFrames.slice(0, 10)) {
        const url = (scriptUrls.get(f.location.scriptId) ?? '').split('/').pop() || f.location.scriptId
        console.log(`  at ${f.functionName || '(anonymous)'}  ${url}:${f.location.lineNumber + 1}:${f.location.columnNumber}`)
      }
      // the bundle is minified onto one line, so line:column alone is not
      // readable - print the code standing at the top frame's exact offset
      const top = ev.callFrames[0]
      try {
        const { scriptSource } = await cdp.send('Debugger.getScriptSource', { scriptId: top.location.scriptId })
        const line = scriptSource.split('\n')[top.location.lineNumber] ?? ''
        const col = top.location.columnNumber ?? 0
        console.log(`  spinning at: ...${line.slice(Math.max(0, col - 200), col + 200)}...`)
      } catch { /* the stack alone still names it */ }
    }
  } catch (e) {
    console.log(`  watchdog could not attach: ${String(e).slice(0, 200)}`)
  }
  flaw('FROZEN-PAGE', 'the page stopped yielding for 3 minutes; the stack is printed above', 'watchdog')
  try { writeFileSync(`${SHOTS}/findings.json`, JSON.stringify(findings, null, 2)) } catch { /* the log has it */ }
  process.exit(3)
}, 15_000)
watchdog.unref?.()
// night mode, because that is what he plays in. Nothing else is preset: portrait
// needs no permission any more, and the clean-profile check below is what keeps
// it that way.
await page.addInitScript(() => {
  localStorage.setItem('rm-night', '1')
})

/** Every problem found, with enough context to fix it. */
const findings = []
const seen = new Set()
function flaw(kind, detail, where) {
  const key = `${kind}|${detail}`.slice(0, 160)
  if (seen.has(key)) return
  seen.add(key)
  findings.push({ kind, detail, where })
  console.log(`  !! ${kind}: ${detail}${where ? `  [${where}]` : ''}`)
}

const consoleErrors = []
page.on('console', m => {
  if (m.type() !== 'error') return
  const t = m.text()
  // a 404 for a favicon is not a game bug
  if (/favicon|manifest\.json|sw\.js/.test(t)) return
  consoleErrors.push(t)
})
page.on('pageerror', e => consoleErrors.push(`pageerror: ${e.message}`))

const shot = async n => { await page.screenshot({ path: `${SHOTS}/${n}.png` }) }

/** Read the whole visible state in one round trip: cheap, and it is the only
 *  thing this loop does thousands of times. */
async function look() {
  return page.evaluate(() => {
    const txt = el => (el?.innerText ?? '').trim()
    const q = s => document.querySelector(s)
    return {
      crash: !!q('.crash'),
      crashMsg: txt(q('.crash-err')),
      saveWarn: !!q('.save-warn'),
      tut: !!q('.tut-box'),
      celebrate: !!q('.celebrate-veil'),
      sack: !!q('.sack-veil'),
      talk: !!q('.talk-modal'),
      heard: !!q('.talk-heard'),
      modal: !!q('.modal-veil'),
      rotate: !!q('.rotate-veil'),
      title: txt(q('.masthead h1')),
      date: txt(q('.masthead .date')),
      cont: txt(q('.continue-btn')),
      day: txt(q('.day-head .dh-day')),
      contentLen: (q('.content')?.innerText ?? '').trim().length,
      body: (q('.app')?.innerText ?? ''),
      // when the shell is missing there is no title to name the screen by, so
      // carry enough of a fingerprint to identify it from the log alone
      shell: !!q('.masthead'),
      live: !!q('.live-wrap'),
      root: (q('.app')?.className ?? '(no .app)'),
      firstLine: (q('.app')?.innerText ?? '').trim().split('\n').slice(0, 2).join(' | ').slice(0, 90),
      // every button a thumb could reach, so the loop can decide what to press
      buttons: [...document.querySelectorAll('button')]
        .filter(b => !b.disabled && b.offsetParent !== null)
        .map(b => (b.innerText || b.getAttribute('title') || '').trim())
        .filter(Boolean),
    }
  })
}

/** Hand the match to the assistant, wherever the chips happen to be.
 *
 *  The "how will you watch this one" chips are rendered twice, in the dressing
 *  room and in the ready check, and nowhere else - never on the preview. This is
 *  a tester's shortcut, not a workflow claim: five seasons of tick-by-tick
 *  commentary is tens of thousands of ticks, and the thing under test here is
 *  the week, not the pitch. */
async function pickAssistant() {
  const chip = page.locator('.preset-chip', { hasText: 'Assistant' }).first()
  if (!await chip.count()) return false
  await chip.click({ timeout: 3000 }).catch(() => {})
  await page.waitForTimeout(120)
  return true
}

/** The things that must never be on screen, whatever screen it is. */
const POISON = [
  [/\bNaN\b/, 'NaN on screen'],
  [/\bundefined\b/, 'the word undefined on screen'],
  [/\[object Object\]/, '[object Object] on screen'],
  [/\bInfinity\b/, 'Infinity on screen'],
  [/\bnull\b/, 'the word null on screen'],
  [/£NaN|£undefined/, 'a broken money figure'],
  [/NaN%|undefined%/, 'a broken percentage'],
]

let checks = 0
async function audit(v, where) {
  checks++
  if (v.crash) { flaw('CRASH', `the error boundary caught a render: ${v.crashMsg || 'no message'}`, where); return false }
  if (v.saveWarn) flaw('SAVE', 'the save-failure warning is showing', where)
  if (v.rotate) flaw('ROTATE', 'the rotate veil is blocking portrait play', where)
  for (const [re, what] of POISON) {
    const m = v.body.match(re)
    if (m) {
      // the surrounding words make it findable
      const i = v.body.indexOf(m[0])
      const ctx = v.body.slice(Math.max(0, i - 60), i + 60).replace(/\s+/g, ' ')
      flaw('TEXT', `${what}: "...${ctx}..."`, where)
    }
  }
  if (consoleErrors.length) {
    for (const e of consoleErrors.splice(0)) flaw('CONSOLE', e.slice(0, 200), where)
  }
  return true
}

/** Where the game thinks it is, straight out of the store. */
async function state() {
  return page.evaluate(() => {
    const w = window
    const g = w.__rmDebug?.()
    return g ?? null
  })
}

// ---------------------------------------------------------------- the run
let interactions = 0
let matchesPlayed = 0
let bulletins = 0
let reloads = 0
let screenVisits = 0
let seasonsPlayed = 0   // seasonsDone is scoped to the run; the verdict prints outside it
const weekTrail = []

try {
  await page.goto(`${server.origin}/`)
  await page.waitForSelector('text=RUGBY', { timeout: 20000 })
  await audit(await look(), 'title')

  // ---- a fresh install in portrait used to be met by a full-screen veil
  // telling the player to turn the phone round. That was found here and the veil
  // has gone; this is the tripwire that keeps it gone, measured on a profile
  // that has never answered the question.
  {
    const clean = await browser.newPage({ viewport: { width: 412, height: 915 } })
    await clean.goto(`${server.origin}/`)
    await clean.waitForTimeout(900)
    const veil = await clean.evaluate(() => !!document.querySelector('.rotate-veil'))
    if (veil) flaw('PORTRAIT-NAG', 'a first run in portrait is covered by the rotate-your-phone veil before anything can be touched', 'clean profile')
    await clean.close()
  }

  // ---- a real user starts a career
  await page.click('text=New Career')
  await page.waitForSelector('text=English Premier Division', { timeout: 15000 })
  await page.click('text=English Premier Division')
  await page.waitForSelector('.club-tile', { timeout: 15000 })
  await page.click('.tile >> text=Northampton')
  await page.waitForSelector('text=Star player', { timeout: 15000 })  // sentence case since 2.0.0
  await page.click('.action-bar >> text=Confirm')
  await page.fill('input[placeholder="e.g. A. Gaffer"]', 'Soak Tester')
  await page.click('.speech-tile >> nth=0')
  await page.click('.action-bar >> text=Confirm')
  await page.click('text=/^Start career$/i') // sentence case since 2.0.0
  await page.waitForSelector('.tut-box', { timeout: 20000 })
  await page.click('.tut-close .btn')
  await page.waitForSelector('.bottom-nav', { timeout: 20000 })
  await audit(await look(), 'career start')
  await shot('00-start')

  /** Read the week and season out of the masthead date line: "MON 11 AUG · 2025-26 · WK 3" */
  const clock = async () => {
    const d = await page.evaluate(() => document.querySelector('.masthead .date')?.textContent ?? '')
    const wk = /WK\s*(\d+)/i.exec(d)
    const se = /(\d{4})-\d\d/.exec(d)
    return { week: wk ? Number(wk[1]) : null, seasonYear: se ? Number(se[1]) : null, raw: d }
  }

  const start = await clock()
  console.log(`start: ${start.raw}`)
  console.log(`  JS heap at start: ${await heapMB()} MB`)
  let seasonsDone = 0
  let pressAnswers = 0   // rotates the press tone deterministically (see below)
  let lastYear = start.seasonYear
  let lastWeek = start.week
  let sinceProgress = 0
  // the week cannot move while a match is being played, so watching one gets its
  // own patience counter rather than counting against the stuck detector
  let livePatience = 0
  let sackAnswers = 0

  // every screen the rail can reach, checked periodically
  const HUB = ['Fixtures & results', 'Finances', 'Transfer centre',  // sentence case since 2.0.0
    'Medical centre', 'Academy', 'Training & Staff', 'Club Infrastructure', 'Team Report']  // sentence case since 2.0.0
  // the Job Centre moved from Manager to World in round 4
  const MANAGER = ['Manager Profile', 'Press Room', 'Manager Legacy', "The Manager's Handbook", 'Save / Load Game']
  const WORLD = ['Competitions', 'Job Centre', 'International Rugby', 'Team of the Week', 'Scouting Agency', 'Roll of Honour']

  // A SACKING CAN LAND JUST AS A SWEEP STARTS (2.0.3): its veil covers every
  // screen until it is answered and closed, as the main loop does
  async function closeSacking() {
    for (let c = 0; c < 4 && await page.locator('.sack-veil').count() > 0; c++) {
      const said = page.locator('.sack-box .btn.ghost')
      const n = await said.count()
      if (n) await said.nth(sackAnswers++ % n).click({ timeout: 2000 }).catch(() => {})
      else await page.click('.sack-box .btn.gold', { timeout: 2000 }).catch(() => {})
      await page.waitForTimeout(200)
    }
  }

  async function sweepScreens(tag) {
    // A manager can be sacked, and this run's fifth season is where that first
    // happened: the board went, the fixtures stopped, and the rail swapped the
    // Hub button for a Jobs button - correctly, because there is no squad to
    // look at any more. The sweep did not know that and reported all ten Hub
    // screens as unreachable. Read the rail instead of assuming a club.
    await closeSacking()
    const employed = await page.locator('.bottom-nav button[title="Team"]').count() > 0
    if (!employed) {
      console.log(`  .. ${tag}: out of work, sweeping the rail a sacked manager actually has`)
      screenVisits++
      await page.click('.bottom-nav button[title="Jobs"]', { timeout: 4000 }).catch(() => {})
      await page.waitForTimeout(250)
      const jv = await look()
      if (!await audit(jv, `${tag} / Job Centre (unemployed)`)) return false
      if (jv.contentLen < 12) flaw('BLANK', `the Jobs screen rendered ${jv.contentLen} characters with no club`, tag)
    }
    const groups = employed
      ? [['More', HUB], ['More', MANAGER], ['More', WORLD]]
      : [['More', MANAGER], ['More', WORLD]]
    for (const [group, items] of groups) {
      for (const item of items) {
        lastBeat = Date.now()
        try {
          // A CELEBRATION OVER THE MENU (1.9.12). The cause of the menu taps
          // that timed out in three Release checks, named by the diagnostics
          // below: "<div class="celebrate-veil"> intercepts pointer events".
          // A trophy or milestone raised while the sweep is under way covers
          // the whole screen until it is tapped, which a player does and the
          // sweep did not.
          for (let c = 0; c < 4 && await page.locator('.celebrate-veil').count() > 0; c++) {
            await page.locator('.celebrate-veil').click({ position: { x: 5, y: 5 }, timeout: 2000 }).catch(() => {})
            await page.waitForTimeout(150)
          }
          await closeSacking()
          await page.click(`.bottom-nav button[title="${group}"]`, { timeout: 4000 })
          await page.waitForSelector('.submenu-item', { timeout: 4000 })
          const has = await page.locator(`.submenu-item >> text=${item}`).count()
          // Escape does not shut the sub-menu, and aiming a click at its veil is
          // unreliable because the panel covers most of it - fire the veil's own
          // handler, which is what a tap outside the panel reaches
          if (!has) { await page.evaluate(() => document.querySelector('.submenu-veil')?.click()); continue }
          await page.click(`.submenu-item >> text=${item}`, { timeout: 4000 })
          await page.waitForTimeout(220)
          screenVisits++
          const v = await look()
          if (!await audit(v, `${tag} / ${item}`)) return false
          // a screen with nothing on it is a bug, not a state
          if (v.contentLen < 12) flaw('BLANK', `"${item}" rendered ${v.contentLen} characters`, tag)
          // and a screen whose tabs cannot be reached
          const tabs = await page.locator('.tab-bar button').count()
          for (let t = 0; t < Math.min(tabs, 6); t++) {
            await page.locator('.tab-bar button').nth(t).click({ timeout: 3000 }).catch(() => {})
            await page.waitForTimeout(120)
            const tv = await look()
            if (!await audit(tv, `${tag} / ${item} / tab ${t}`)) return false
            if (tv.contentLen < 12) flaw('BLANK', `"${item}" tab ${t} rendered ${tv.contentLen} characters`, tag)
          }
        } catch (e) {
          flaw('NAV', `could not reach "${item}": ${String(e).split('\n')[0].slice(0, 110)}`, tag)
          // WHY THE TAP DID NOT LAND (1.9.12). A Playwright timeout on a click
          // means the element was found and could not be tapped, and the reason
          // ("<div ...> intercepts pointer events", "element is not stable",
          // "not visible") is in the call log under the first line, which the
          // flaw line cuts off. Release check twice failed on exactly two items,
          // the first of one menu and the last of another, with nothing more to
          // go on. Printed and photographed, so the next failure names its cause.
          const why = String(e).split('\n').filter(l => /intercepts|not stable|not visible|not enabled|outside of the viewport|waiting for|retrying/.test(l))
          // FAIL-prefixed on purpose: suite.sh copies a probe's FAIL lines and
          // the three after them into the CI log, and nothing else
          console.log(`  FAIL NAV detail for "${item}": ${why.slice(-6).map(l => l.trim()).join(' | ').slice(0, 900)}`)
          const hit = await page.evaluate(() => {
            const el = [...document.querySelectorAll('.submenu-item')].pop()
            const r = el?.getBoundingClientRect()
            const at = r ? document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) : null
            return { items: document.querySelectorAll('.submenu-item').length, lastItemBox: r ? [Math.round(r.top), Math.round(r.bottom)] : null, vh: innerHeight,
              atLastItem: at ? `${at.tagName}.${at.className}` : null,
              veils: [...document.querySelectorAll('[class*="veil"], .save-warn, .toast')].map(v => v.className) }
          }).catch(() => null)
          console.log(`    NAV page state: ${JSON.stringify(hit).slice(0, 900)}`)
          await shot(`nav-${item.replace(/\W+/g, '')}-${tag.replace(/\W+/g, '')}`).catch(() => {})
        }
      }
    }
    await page.click('.bottom-nav button[title="Home"]').catch(() => {})
    await page.waitForTimeout(150)
    return true
  }

  await sweepScreens('week 1')

  // ---------------------------------------------------------- the main loop
  while (seasonsDone < SEASONS) {
    if (interactions > 40000) { flaw('STUCK', 'gave up after 40,000 interactions', 'main loop'); break }
    interactions++

    const v = await look()
    if (!await audit(v, `s${seasonsDone + 1} wk${lastWeek}`)) break

    // ---- clear whatever is in the way, in the order a thumb would
    if (v.tut) { await page.click('.tut-close .btn').catch(() => {}); await page.waitForTimeout(120); continue }
    // ---- THE SACKING IS ANSWERED, THEN CLOSED (1.7.1 audit).
    //
    // A sacked manager gets a veil over every screen: three things to say to
    // the cameras, then the reply and a button to close it. The driver knew no
    // .sack-veil, so the first career of 1.7.1 that was sacked mid-round-up
    // sat tapping "Back to the dressing room" underneath it until the watchdog
    // photographed it. A player answers in one tap and closes in a second; so
    // does this, rotating the answer (never random: see the press room below).
    if (v.sack) {
      const said = page.locator('.sack-box .btn.ghost')
      const n = await said.count()
      if (n) await said.nth(sackAnswers++ % n).click().catch(() => {})
      else await page.click('.sack-box .btn.gold').catch(() => {})
      await page.waitForTimeout(200)
      continue
    }
    if (v.celebrate) {
      // the celebration wants a tap to move on
      const btn = page.locator('.celebrate-veil button').first()
      if (await btn.count()) await btn.click().catch(() => {})
      else await page.click('.celebrate-veil').catch(() => {})
      await page.waitForTimeout(180)
      continue
    }
    // the room's reaction before kick-off (2.0.0, release2 talkReact)
    if (v.heard) {
      await page.locator('.talk-heard .btn.gold').click({ timeout: 1500 }).catch(() => {})
      await page.waitForTimeout(250)
      continue
    }
    if (v.talk) {
      await pickAssistant()
      await page.click('.talk-modal .speech-tile >> nth=0').catch(() => {}); await page.locator('.talk-heard .btn.gold').click({ timeout: 1500 }).catch(() => {})
      await page.waitForTimeout(250)
      continue
    }

    const has = t => v.buttons.some(b => b.includes(t))

    // ---- the match. Assistant + Instant result: five seasons of full
    // commentary is forty thousand ticks and this is about the WORKFLOW.
    if (has('Kick off') || has('Instant result')) {  // sentence case since 2.0.0
      // The big button opens the dressing room; the how-will-you-watch chips
      // live INSIDE it, not on the preview. Getting that order wrong is how the
      // first run of this harness sat through a hundred seconds of full
      // commentary and reported the match as frozen.
      const go = page.locator('button', { hasText: /Instant result|Kick off/ }).first()  // sentence case since 2.0.0
      await go.click().catch(() => {})
      await page.waitForTimeout(250)
      await pickAssistant()
      const tl = page.locator('.talk-modal .speech-tile').first()
      if (await tl.count()) { await tl.click().catch(() => {}); await page.waitForTimeout(250) }
      // and the ready check, which carries its own copy of the chips
      await pickAssistant()
      for (const label of ['Let him take it', 'Take the field']) {  // sentence case since 2.0.0
        const b = page.locator('button', { hasText: label }).first()
        if (await b.count()) { await b.click().catch(() => {}); await page.waitForTimeout(200); break }
      }
      // then the room's reaction, and out (2.0.0, release2 talkReact)
      await page.locator('.talk-heard .btn.gold').click({ timeout: 2000 }).catch(() => {})
      await page.waitForTimeout(400)
      matchesPlayed++
      continue
    }

    // ---- the screens that gate the week
    if (has('Continue to results')) {  // sentence case since 2.0.0
      await page.click('text=Continue to results').catch(() => {})  // sentence case since 2.0.0
      await page.waitForTimeout(300); continue
    }
    if (has('Back to the dressing room')) {  // sentence case since 2.0.0
      await page.click('text=Back to the dressing room').catch(() => {})  // sentence case since 2.0.0
      await page.waitForTimeout(250); continue
    }
    if (has('Next story')) { await page.click('text=Next story').catch(() => {}); await page.waitForTimeout(120); continue }  // sentence case since 2.0.0
    if (has('On to the week')) { await page.click('text=On to the week').catch(() => {}); await page.waitForTimeout(180); continue }  // sentence case since 2.0.0
    if (has('Skip the rest')) { await page.click('text=Skip the rest').catch(() => {}); await page.waitForTimeout(180); continue }

    // ---- A QUESTION ON SCREEN IS ANSWERED BEFORE ANYTHING ELSE.
    //
    // This block used to sit BELOW the offers branch, and that ordering was a
    // live-lock the watchdog had to photograph to prove: the ban-appeal
    // question's middle option reads "Accept the ban with dignity", the offers
    // branch matches any screen whose buttons contain the word Accept, its
    // anchored locators (/^Accept/) then match nothing because the rendered
    // label opens with a curly quote - so it fell through to tapping Continue,
    // and under the hard press hold Continue just reopens the Press Room.
    // Forever. v1.1.16 never hung on the same flaw because the hold was soft
    // then: the mis-branch tapped Continue and the week moved anyway. The
    // player was never stuck - answering the question is one tap - only a
    // driver that reads words instead of screens was.
    // ---- THE PRESS ROOM IS ANSWERED, NOT TAPPED PAST (v1.1.17).
    //
    // The press hold is hard now: a question with options on it stops the week
    // until it is answered. A driver that only knows Continue would sit on this
    // room forever and report FROZEN - which is exactly what it did when a hard
    // hold was tried once before, and the reason it went soft again. But a
    // player does not tap Continue at a question; he answers it. So does this.
    //
    // ROTATED, NOT RANDOM. The first cut of this used Math.random() to pick the
    // tone, and that was the only randomness in the whole probe. It made a
    // deterministic soak non-deterministic: the answers steer the career, so
    // one run had the manager sacked in season two and coasting through 38
    // matches in thirteen minutes, while another kept him in a job and ran past
    // the ninety-minute limit until the harness killed it. Both were the same
    // commit. A soak that can report green and red on identical code is worth
    // less than no soak, and it cost a full suite run to work that out.
    //
    // A counter still exercises every tone across the run - there are only a
    // handful, and a season asks far more questions than that - but the run is
    // the same run every time, so a red one can actually be chased.
    {
      const q = page.locator('.press-q')
      if (await q.count()) {
        const opts = page.locator('.content .btn.ghost')
        const n = await opts.count()
        if (n) {
          await opts.nth(pressAnswers++ % n).click({ timeout: 5000 }).catch(() => {})
          await page.waitForTimeout(160)
          continue
        }
      }
    }

    // ---- an offer for one of your men must be answered before the week moves
    if (/Offers|Bids/i.test(v.title) || has('Reject') || has('Accept')) {
      const rej = page.locator('button', { hasText: /^Reject/ }).first()
      const acc = page.locator('button', { hasText: /^Accept/ }).first()
      if (await rej.count()) await rej.click().catch(() => {})
      else if (await acc.count()) await acc.click().catch(() => {})
      else await page.click('.continue-btn').catch(() => {})
      await page.waitForTimeout(220)
      continue
    }

    // ---- a day bulletin: read it and walk on
    if (v.day) {
      bulletins++
      // and read one of the day's stories now and then, which is the flow the
      // day screen exists for
      if (bulletins % 7 === 0) {
        const st = page.locator('.day-story').first()
        if (await st.count()) {
          await st.click().catch(() => {})
          await page.waitForTimeout(200)
          const wv = await look()
          if (!await audit(wv, 'wire from a bulletin')) break
          for (let i = 0; i < 4; i++) {
            const nx = page.locator('button', { hasText: /Next story|On to the week/ }).first()  // sentence case since 2.0.0
            if (!await nx.count()) break
            await nx.click().catch(() => {})
            await page.waitForTimeout(120)
          }
          continue
        }
      }
    }

    // ---- a match is actually being watched. The live view is full screen by
    // design: no masthead, no back arrow, and for stretches of it no labelled
    // button either, because the ticker is running. That is not a dead end, so
    // let it run - but on its own patience counter, because the week cannot
    // move while a match is on and the ordinary stuck detector would cry wolf.
    if (v.live && !has('Continue to results') && !has('Team talk')) {  // sentence case since 2.0.0
      livePatience++
      if (livePatience > 250) {
        flaw('FROZEN', `a live match sat for ${livePatience} looks without reaching an interval or full time`,
          `s${seasonsDone + 1} wk${lastWeek}`)
        await shot(`frozen-s${seasonsDone + 1}-w${lastWeek}`)
        break
      }
      await page.waitForTimeout(400)
      continue
    }
    livePatience = 0
    // ---- otherwise: the button a thumb presses
    const cb = page.locator('.continue-btn')
    if (await cb.count()) {
      await cb.click({ timeout: 5000 }).catch(() => {})
      await page.waitForTimeout(190)
    } else {
      // SOME SCREENS PUT THE DOOR ON THE PAGE, not in the masthead: the Annual
      // is held open by its own gold button, deliberately, so that finishing a
      // season is a decision rather than a reflex. A driver that only knows
      // .continue-btn is not modelling a player, it is modelling a thumb with
      // its eyes shut - and it reported the Annual as STUCK for that reason.
      const door = page.locator('.content .btn.gold').first()
      if (await door.count()) {
        await door.click({ timeout: 5000 }).catch(() => {})
        await page.waitForTimeout(190)
      } else {
      // no Continue and no page door: this is the shape of a dead end
      const back = page.locator('.back-btn')
      if (await back.count()) { await back.click().catch(() => {}); await page.waitForTimeout(150) }
      else {
        flaw('DEADEND', `no Continue and no back button. shell=${v.shell} root="${v.root}" top="${v.firstLine}" buttons: ${v.buttons.slice(0, 8).join(' / ')}`,
          `s${seasonsDone + 1} wk${lastWeek}`)
        await shot(`deadend-s${seasonsDone + 1}-w${lastWeek}`)
        await page.click('.bottom-nav button[title="Home"]').catch(() => {})
        await page.waitForTimeout(200)
      }
      }
    }

    // ---- has the game actually moved?
    const c = await clock()
    if (c.week != null && (c.week !== lastWeek || c.seasonYear !== lastYear)) {
      if (c.seasonYear !== lastYear) {
        seasonsPlayed = ++seasonsDone
        console.log(`  --- season ${seasonsDone} done, now ${c.raw} (${interactions} taps, ${matchesPlayed} matches), JS heap ${await heapMB()} MB`)
        await shot(`season-${seasonsDone}`)
        // a full sweep of every screen at each season boundary, when the world
        // has history in it and the tables are full
        if (!await sweepScreens(`season ${seasonsDone} rollover`)) break
        // and a reload, because a phone reloads tabs whenever it feels like it
        await page.reload()
        await page.waitForTimeout(1200)
        reloads++
        const rv = await look()
        if (!await audit(rv, `reload after season ${seasonsDone}`)) break
        if (/RUGBY MANAGER/i.test(rv.title) || !rv.title) {
          flaw('RESUME', `a reload after season ${seasonsDone} dropped to the title screen`, 'reload')
          // get back in so the run can continue
          await page.click('text=Continue -').catch(() => {})
          await page.waitForTimeout(800)
        }
      }
      weekTrail.push(`${c.seasonYear}w${c.week}`)
      // a heartbeat, so a run that is merely slow can be told apart from a run
      // that has quietly stopped moving
      if (c.week % 6 === 0) {
        console.log(`  .. ${c.raw} (${interactions} taps, ${matchesPlayed} matches, ${bulletins} bulletins)`)
      }
      lastWeek = c.week
      lastYear = c.seasonYear
      sinceProgress = 0
      lastBeat = Date.now()
    } else {
      sinceProgress++
      if (sinceProgress > 60) {
        const sv = await look()
        flaw('STUCK', `60 taps without the week moving on "${sv.title}" (buttons: ${sv.buttons.slice(0, 6).join(' / ')})`,
          `s${seasonsDone + 1} wk${lastWeek}`)
        await shot(`stuck-s${seasonsDone + 1}-w${lastWeek}`)
        break
      }
    }
  }

  console.log(`\nplayed ${seasonsDone} season(s): ${interactions} interactions, ${matchesPlayed} matches, ${bulletins} bulletins, ${screenVisits} screen visits, ${reloads} reloads, ${checks} audits`)
  console.log(`JS heap at the end: ${await heapMB()} MB (${reloads} reloads along the way reset it)`)
  if (seasonsDone < SEASONS) flaw('SHORT', `only reached ${seasonsDone} of ${SEASONS} seasons`, 'main loop')

  // ---- the week is supposed to be revealed a day at a time, and this run plays
  // every match through the assistant. The first time it ran, it produced 30
  // bulletins across 36 weeks: the instant result was pushing the whole week's
  // stories into the Wire the moment the final whistle blew, so Monday to Friday
  // had nothing left to carry and Continue jumped from one match to the next.
  // The engine's own day probe measures 3.1 bulletins a week, so anything near
  // one a week means something upstream is eating them again.
  const weeksPlayed = weekTrail.length
  const perWeek = weeksPlayed ? bulletins / weeksPlayed : 0
  console.log(`bulletins per week: ${perWeek.toFixed(2)} over ${weeksPlayed} weeks`)
  if (weeksPlayed >= 40 && perWeek < 1.6) {
    flaw('DAY-WALK', `only ${perWeek.toFixed(2)} bulletins a week over ${weeksPlayed} weeks - the day reveal is being bypassed`, 'whole run')
  }

  // ---- the save survives a round trip after all that
  await page.click('.bottom-nav button[data-group="more"]').catch(() => {})
  await page.click('.submenu-item >> text=Save / Load Game').catch(() => {})
  await page.waitForTimeout(400)
  const sv = await look()
  await audit(sv, 'save screen after the run')
  await shot('99-saves')
} catch (e) {
  flaw('THREW', String(e).split('\n').slice(0, 2).join(' ').slice(0, 300), 'harness')
} finally {
  for (const e of consoleErrors.splice(0)) flaw('CONSOLE', e.slice(0, 200), 'end of run')
  writeFileSync(`${SHOTS}/findings.json`, JSON.stringify(findings, null, 2))
  await browser.close()
  server.stop()
}

console.log(`\n${'='.repeat(64)}`)
if (!findings.length) {
  console.log(`SOAK UI PASSED: ${seasonsPlayed} season(s) played, nothing broke`)
} else {
  const byKind = {}
  for (const f of findings) (byKind[f.kind] ??= []).push(f)
  console.log(`SOAK UI FOUND ${findings.length} PROBLEM(S)`)
  for (const [k, list] of Object.entries(byKind)) {
    console.log(`\n${k} (${list.length}):`)
    for (const f of list.slice(0, 12)) console.log(`  - ${f.detail}${f.where ? `  [${f.where}]` : ''}`)
    if (list.length > 12) console.log(`  ... and ${list.length - 12} more`)
  }
}
process.exit(findings.length ? 1 : 0)
