// Can you reach the whole team sheet mid-match, on a real phone?
//
// Two reports now, from two different phones. The first: "when she tried to make
// subs in game she couldn't scroll" - the two columns each kept their own
// scroller in portrait, so the bench was there and unreachable. The second, a
// screenshot at the 60' break with the list starting at shirt 3 and no heading
// above it: "Mid Match it blocks off the top players to sub."
//
// subsprobe.mjs was written for the first report and it checks the BOTTOM of the
// sheet - the last bench row visible, no nested scrollers. It never once looked
// at the TOP. A probe that only checks the end of a list cannot see a list whose
// beginning is missing, and that is exactly the second report.
//
// So this one holds the whole sheet to account, at both entry points the game
// offers (half-time and the 60' break) and at the height a phone actually has:
//
//   - all fifteen shirts are in the sheet, 1 through 15, none missing
//   - shirt 1 is inside the sheet's visible box the moment the sheet opens,
//     with no scrolling asked of anybody
//   - the heading is visible at the same moment, because it names the casualty
//   - shirt 1 can be tapped and arms for substitution: "the top players" are
//     not blocked off
//   - and the bench is still reachable, so fixing the top does not lose the end
import { chromium } from 'playwright-core'
import { done, startPreview } from './lib/preview.mjs'
import { writeSync } from 'node:fs'

const server = await startPreview(0, 2500)

// UNBUFFERED, ON PURPOSE. Piped to a file, node buffers stdout in blocks, so the
// two runs of this probe that were killed by a timeout left a log containing the
// single word "Terminated" and nothing else - three sweeps' worth of findings lost
// because the process never got to flush. writeSync to fd 1 goes straight out, so
// a probe that dies half way still says what it had learned.
const say = s => writeSync(1, s + '\n')

let fails = 0
const ok = (cond, what) => { say(`${cond ? '  ok' : 'FAIL'} ${what}`); if (!cond) fails++ }

const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM ?? '/opt/pw-browsers/chromium' })

/**
 * @param label   what to print
 * @param height  the viewport height. 640 is the usable height of a 412x915
 *                phone once the browser chrome is on the screen, and it is the
 *                number that matters: the sheet fits at 915 and overflows at 640,
 *                so measuring at 915 is measuring a phone nobody owns.
 * @param stopAt  'HT' for half-time, 'BRK' for the 60' break
 */
async function sweep(label, height, stopAt, width = 412) {
  say(`\n=== ${label}: ${width}x${height}, ${stopAt === 'HT' ? 'half-time' : "the 60' break"} ===`)
  const page = await browser.newPage({ viewport: { width, height } })
  await page.addInitScript(() => localStorage.setItem('rm-night', '1'))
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
    await page.fill('input[placeholder="e.g. A. Gaffer"]', 'Reach')
    await page.click('.speech-tile >> text=Forward dominance')  // sentence case since 2.0.0
    await page.click('.action-bar >> text=Confirm')
    await page.click('text=/^Start career$/i') // sentence case since 2.0.0
    await page.waitForSelector('.tut-box', { timeout: 15000 })
    await page.click('.tut-close .btn')

    for (let tap = 0; tap < 10; tap++) {
      if (await page.locator('text="Kick off"').count()) break  // sentence case since 2.0.0
      // a turning week covers the button for a moment: try again next tap
      await page.click('.continue-btn', { timeout: 5000 }).catch(() => {})
      await page.waitForTimeout(450)
    }
    await page.waitForSelector('text="Kick off"', { timeout: 20000 })  // sentence case since 2.0.0
    await page.locator('text="Kick off"').first().click()  // sentence case since 2.0.0
    await page.locator('.talk-modal').waitFor({ timeout: 5000 })
    await page.click('.talk-modal .speech-tile >> nth=0'); await page.locator('.talk-heard .btn.gold').click({ timeout: 1500 }).catch(() => {})
    try {
      await page.locator('text="Take the field"').waitFor({ timeout: 2500 })  // sentence case since 2.0.0
      await page.click('text="Take the field"'); await page.locator('.talk-heard .btn.gold').click({ timeout: 1500 }).catch(() => {})  // sentence case since 2.0.0
    } catch { /* clean sheet */ }
    await page.waitForSelector('.scoreboard', { timeout: 20000 })

    // Play forward until the touchline panel we want is on screen. Half-time
    // comes first; the break is one resume further on.
    const reachPanel = async want => {
      // 240 steps, and four minutes at most: a loaded runner plays fewer
      // minutes a step (1.9.1), and nothing may hold the suite for longer
      const until = Date.now() + 240000
      for (let i = 0; i < 240 && Date.now() < until; i++) {
        // A TOUCHLINE CALL STOPS EVERYTHING, INCLUDING SKIP. The Skip button is
        // disabled while a penalty decision is unanswered ("The touchline call is
        // yours first"), so a loop that only presses Skip sits at the same minute
        // until it gives up - which is why this probe timed out twice without
        // ever reporting anything. Answer the call, then carry on.
        if (await page.locator('.btn', { hasText: 'Take the points' }).count()) {  // sentence case since 2.0.0
          await page.locator('.btn', { hasText: 'Take the points' }).first().click().catch(() => {})  // sentence case since 2.0.0
          await page.waitForTimeout(300)
          continue
        }
        // any injury stop has to be answered before play goes on, and before
        // the panel under it: the sheet covers the panel's buttons, so a loop
        // that tried Resume first tapped a covered button until time ran out
        if (await page.locator('.squad-sheet').count()) {
          await answerSheet(page)
          await page.waitForTimeout(300)
          continue
        }
        const panel = page.locator('.ticker.panel-area .card h3')
        if (await panel.count()) {
          const t = (await panel.first().textContent()) ?? ''
          if (want === 'HT' && /Half-time/i.test(t)) return true
          if (want === 'BRK' && /break in play/.test(t)) return true
          // the wrong panel: resume and keep going
          const resume = page.locator('.ticker.panel-area .btn.gold')
          if (await resume.count()) { await resume.first().click({ timeout: 5000 }).catch(() => {}); await page.waitForTimeout(400); continue }
        }
        const skip = page.locator('.speed-controls .btn').nth(1)
        if (await skip.count()) await skip.click({ timeout: 3000 }).catch(() => {})
        await page.waitForTimeout(500)
      }
      return false
    }
    ok(await reachPanel(stopAt), `the ${stopAt === 'HT' ? 'half-time' : 'break'} panel is reached`)

    // open the match-day squad the way a manager does
    const openBtn = page.locator('.ticker.panel-area button', { hasText: 'Match-day squad' })  // sentence case since 2.0.0
    if (!(await openBtn.count())) { ok(false, 'the panel offers a way into the match-day squad'); return }
    // an injury stop at the same moment opens the injury-wait sheet first
    // (1.9.1), which greys every row but the ones that answer it. That is not
    // the sheet this sweep measures: answer it, then open the manager's own
    for (let i = 0; i < 6 && await page.locator('.squad-sheet').count(); i++) {
      await answerSheet(page)
      await page.waitForTimeout(400)
    }
    await openBtn.first().click()
    await page.waitForSelector('.squad-sheet', { timeout: 5000 })
    await page.waitForTimeout(350)

    // ---- what the sheet holds, and where it holds it
    const geo = await page.evaluate(() => {
      const sheet = document.querySelector('.squad-sheet')
      const body = document.querySelector('.squad-sheet .sheet-body')
      const head = document.querySelector('.squad-sheet .sheet-head')
      const cols = [...document.querySelectorAll('.squad-sheet .sheet-col')]
      const xvCol = cols[0]
      const rows = xvCol ? [...xvCol.querySelectorAll('.sheet-row')] : []
      const box = e => { const r = e.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height) } }
      const sb = sheet ? box(sheet) : null
      const inSheet = e => {
        if (!sheet || !e) return false
        const r = e.getBoundingClientRect(), s = sheet.getBoundingClientRect()
        // its middle has to be inside the sheet's visible box AND on the screen
        const mid = r.top + r.height / 2
        return mid > s.top && mid < s.bottom && mid > 0 && mid < window.innerHeight
      }
      const shirts = rows.map(r => (r.querySelector('.sh-num')?.textContent ?? '').trim())
      const bench = cols[1] ? [...cols[1].querySelectorAll('.sheet-row')] : []
      return {
        sheet: sb,
        viewportH: window.innerHeight,
        // the list scrolls in .sheet-body, under the brief (1.9.12)
        scrollTop: body ? Math.round(body.scrollTop) : null,
        scrollH: body ? Math.round(body.scrollHeight) : null,
        headVisible: inSheet(head),
        headText: head?.textContent?.trim().slice(0, 40) ?? '',
        shirts,
        // EVERY ROW IS ONE LINE. A row is number, position, name, rating and
        // condition on a single line; anything that wraps has torn it open.
        // 25D-2 put "out on his feet" into a 32px column and every tiring man
        // became a four-line row - reported from real play, invisible to every
        // probe here because none of them measured a row's height.
        rowHs: rows.map(r => Math.round(r.getBoundingClientRect().height)),
        posLabels: rows.map(r => (r.querySelector('.sh-pos')?.textContent ?? '').trim()),
        nrgLabels: rows.map(r => (r.querySelector('.sh-nrg')?.textContent ?? '').trim()),
        // NO SCROLLER AROUND IT (1.9.12). The half-time sheet was drawn inside
        // the touchline panel, which scrolls; iPhone Safari is known to misplace
        // fixed boxes there. It is drawn at the app root now (Veil portal).
        scrollingAncestor: (() => {
          for (let e = sheet?.parentElement; e && e !== document.body; e = e.parentElement) {
            const oy = getComputedStyle(e).overflowY
            if (oy === 'auto' || oy === 'scroll') return e.className || e.tagName
          }
          return null
        })(),
        firstShirtVisible: rows.length ? inSheet(rows[0]) : false,
        // AND NOTHING ON TOP OF IT (1.9.12, iPhone: "I don't seem to be able
        // to scroll up to change out my 1"). In the sheet's box is not enough:
        // the brief used to float over the rows, so ask what a finger on the
        // middle of shirt 1 would actually touch.
        firstShirtUncovered: rows.length ? (() => {
          const r = rows[0].getBoundingClientRect()
          const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
          return !!hit && rows[0].contains(hit)
        })() : false,
        firstShirtDisabled: rows.length ? rows[0].disabled === true : null,
        // a disabled shirt 1 is legitimate when the man is visibly OFF - in
        // the bin or injured, both flagged on the row. The sim runs while the
        // probe navigates, so whether shirt 1 is in the bin when the sheet
        // opens is a coin toss per run; one suite run failed exactly there.
        firstShirtFlagged: rows.length ? !!rows[0].querySelector('.sh-flag') : false,
        lastShirtVisible: rows.length ? inSheet(rows[rows.length - 1]) : false,
        benchCount: bench.length,
        // a nested scroller inside the sheet is the first report's bug
        innerScrollers: [...document.querySelectorAll('.squad-sheet *')]
          .filter(e => !e.classList.contains('sheet-body') && e.scrollHeight > e.clientHeight + 4 &&
            ['auto', 'scroll'].includes(getComputedStyle(e).overflowY)).length,
      }
    })
    say(`  sheet ${geo.sheet?.h}px tall at top ${geo.sheet?.top} in a ${geo.viewportH}px window, ` +
      `content ${geo.scrollH}px, scrolled to ${geo.scrollTop}`)
    say(`  head "${geo.headText}" visible: ${geo.headVisible}`)
    say(`  XV shirts in the sheet: [${geo.shirts.join(' ')}]`)
    say(`  bench rows: ${geo.benchCount}, inner scrollers: ${geo.innerScrollers}`)

    ok(geo.shirts.length === 15, `all fifteen shirts are in the sheet (found ${geo.shirts.length})`)
    // the loosehead's slot heads the list. Since 1.8.16 a replacement wears
    // his bench number on the pitch, so if the loosehead has already gone off
    // the first row reads 17 (or any bench number): one CI run failed on
    // exactly that. The rows are in slot order, so the first row is the
    // loosehead's slot: shirt 1, or the bench number of whoever replaced him.
    ok(geo.shirts[0] === '1' || Number(geo.shirts[0]) >= 16, `the list starts at the loosehead's slot (shirt ${geo.shirts[0]})`)
    ok(geo.scrollTop === 0, `the sheet opens at its top, not part-way down (scrollTop ${geo.scrollTop})`)
    ok(geo.headVisible, 'the heading is on screen when the sheet opens')
    ok(geo.scrollingAncestor === null, `the sheet sits in no scrolling panel (${geo.scrollingAncestor ?? 'none'})`)
    ok(geo.firstShirtVisible, 'shirt 1 is on screen when the sheet opens, with no scrolling')
    ok(geo.firstShirtUncovered || geo.firstShirtFlagged, 'and nothing sits on top of shirt 1: a tap on it reaches the row')
    ok(geo.firstShirtDisabled === false || geo.firstShirtFlagged,
      `shirt 1 is tappable or visibly off (${geo.firstShirtDisabled ? 'off, flagged' : 'tappable'}): the top of the sheet is not blocked off`)
    ok(geo.innerScrollers === 0, `the sheet is one scrolling page, not nested scrollers (${geo.innerScrollers})`)
    ok(geo.benchCount > 0, `the bench is in the sheet (${geo.benchCount} rows)`)

    // ---- the row is one line, and it says what a man is and how he is
    {
      const tallest = Math.max(...geo.rowHs)
      say(`  row heights ${Math.min(...geo.rowHs)}-${tallest}px · positions [${geo.posLabels.slice(0, 4).join(' ')}] · condition [${geo.nrgLabels.slice(0, 3).join(' ')}]`)
      ok(tallest < 46, `no row has wrapped: the tallest is ${tallest}px, which is still one line`)
      ok(geo.posLabels.every(t => t.length > 0 && t.length <= 3),
        `every man on the pitch says what he is (e.g. ${geo.posLabels.slice(0, 3).join(', ')})`)
      ok(geo.nrgLabels.every(t => /^\d{1,3}%$/.test(t)),
        `and how much petrol he has left, as a number (e.g. ${geo.nrgLabels.slice(0, 3).join(', ')})`)
    }

    // ---- and tapping shirt 1 actually arms him
    // the first ENABLED shirt: shirt 1 himself may legitimately be in the bin
    const row1 = page.locator('.squad-sheet .sheet-col').first().locator('.sheet-row:not([disabled])').first()
    await row1.click()
    await page.waitForTimeout(200)
    const armed = await page.evaluate(() => {
      const r = document.querySelector('.squad-sheet .sheet-col .sheet-row:not([disabled])')
      return { armed: !!r && r.className.includes('armed'), hint: document.querySelector('.sheet-hint')?.textContent?.trim().slice(0, 60) ?? '' }
    })
    say(`  after tapping shirt 1: armed ${armed.armed}, hint "${armed.hint}"`)
    ok(armed.armed, 'tapping shirt 1 arms him for replacement')

    // ---- the bench end still reachable after scrolling down
    await page.evaluate(() => {
      const s = document.querySelector('.squad-sheet .sheet-body')
      if (s) s.scrollTop = s.scrollHeight
    })
    await page.waitForTimeout(250)
    const tail = await page.evaluate(() => {
      const sheet = document.querySelector('.squad-sheet')
      const cols = [...document.querySelectorAll('.squad-sheet .sheet-col')]
      const bench = cols[1] ? [...cols[1].querySelectorAll('.sheet-row')] : []
      const last = bench[bench.length - 1]
      if (!sheet || !last) return { ok: false, headVisible: false }
      const r = last.getBoundingClientRect(), s = sheet.getBoundingClientRect()
      const head = document.querySelector('.squad-sheet .sheet-head')
      const hr = head?.getBoundingClientRect()
      // and the instruction, which used to scroll away with the list: "she could
      // see the team xv but couldnt see the text above it"
      const hint = document.querySelector('.squad-sheet .sheet-hint')
      const nr = hint?.getBoundingClientRect()
      const pinned = b => !!b && b.top >= s.top - 2 && b.bottom <= window.innerHeight
      return {
        ok: r.top >= s.top - 1 && r.bottom <= s.bottom + 1 && r.bottom <= window.innerHeight + 1,
        headVisible: pinned(hr),
        hintVisible: pinned(nr),
      }
    })
    ok(tail.ok, 'scrolled to the end, the last bench man is fully on screen')
    ok(tail.headVisible, 'and the heading is still naming the casualty')
    ok(tail.hintVisible, 'and the line telling you what to tap next is still on screen')

    // ---- AND BACK UP AGAIN (1.9.12, iPhone at half-time: "I don't seem to be
    // able to scroll up to change out my 1"). Down to the bench and back to the
    // top, as a thumb does: shirt 1 must be on screen and nothing on top of it.
    await page.mouse.move(Math.round((await page.viewportSize()).width / 2), Math.round((await page.viewportSize()).height * 0.7))
    await page.mouse.wheel(0, -5000)
    await page.waitForTimeout(300)
    const back = await page.evaluate(() => {
      const body = document.querySelector('.squad-sheet .sheet-body')
      const row = document.querySelector('.squad-sheet .sheet-col .sheet-row')
      if (!body || !row) return { top: null, on: false, uncovered: false, flagged: false }
      const r = row.getBoundingClientRect(), b = body.getBoundingClientRect()
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
      return {
        top: Math.round(body.scrollTop),
        on: r.top >= b.top - 1 && r.bottom <= b.bottom + 1 && r.bottom <= window.innerHeight,
        uncovered: !!hit && row.contains(hit),
        flagged: !!row.querySelector('.sh-flag'),
      }
    })
    ok(back.top === 0 && back.on, `scrolled back up, the list is at its top and shirt 1 is on screen (scrollTop ${back.top})`)
    ok(back.uncovered || back.flagged, 'and a tap on shirt 1 reaches the row, not the heading')

    // ---- a sent-off man says so (round 23). Staged, not waited for: a red
    // card landing on the exact XV this probe is watching is a once-in-many-
    // suites event, which is precisely how the gap survived until one suite
    // run found shirt 1 dead grey with no reason on it. Substituted men leave
    // the lineup, binned men show the yellow, injured men the cross - so a
    // man off the pitch with none of those is sent off, and the row must say
    // so. Take a man off through the store exactly the way a red does.
    const red = await page.evaluate(() => {
      const st = window.rugbyStore.getState()
      const ctx = st.liveMatch?.ctx
      if (!ctx) return null
      const mine = ctx.home.teamId === ctx.userSideId ? ctx.home : ctx.away
      const id = mine.lineup.slice(0, 15).find(pid => pid != null &&
        mine.onPitch.has(pid) && !((mine.yellowUntil.get(pid) ?? 0) > ctx.tick * 4) &&
        !st.game.players[pid]?.injury)
      if (id == null) return null
      mine.onPitch.delete(id)
      mine.sent += 1
      // a fresh liveMatch reference, or nothing repaints: zustand skips
      // subscribers whose selected value is identical, and ctx is mutated
      // in place - the same trick every store action uses (store.ts)
      window.rugbyStore.setState(s => ({ liveMatch: { ...s.liveMatch }, tick: s.tick + 1 }))
      return { id, shirtIdx: mine.lineup.indexOf(id) }
    })
    await page.waitForTimeout(300)
    if (red) {
      const row = await page.evaluate((idx) => {
        const col = document.querySelector('.squad-sheet .sheet-col')
        const r = col ? [...col.querySelectorAll('.sheet-row')][idx] : null
        return {
          disabled: r?.disabled === true,
          flagged: r?.querySelector('.sh-flag[title="Sent off"]') != null,
        }
      }, red.shirtIdx)
      ok(row.disabled, 'the sent-off man cannot be tapped')
      ok(row.flagged, 'and his row says why: the red-card flag is on it')
      // put him back, so the rest of the probe plays a fifteen-man game
      await page.evaluate((id) => {
        const st = window.rugbyStore.getState()
        const ctx = st.liveMatch?.ctx
        const mine = ctx.home.teamId === ctx.userSideId ? ctx.home : ctx.away
        mine.onPitch.add(id)
        mine.sent -= 1
        window.rugbyStore.setState(s => ({ liveMatch: { ...s.liveMatch }, tick: s.tick + 1 }))
      }, red.id)
    } else {
      ok(false, 'a red card could be staged through the live ctx')
    }
  } finally {
    await page.close()
  }
}

// Answer an open squad sheet the way a manager would: the man the match is
// waiting on (or any man on), then each tappable bench row in turn until one
// is taken, then back to the match. Bounded, so a refused row cannot spin it.
async function answerSheet(page) {
  await page.locator('.squad-sheet .sheet-col >> nth=0').locator('.sheet-row:not([disabled])').first().click({ timeout: 3000 }).catch(() => {})
  const rows = page.locator('.squad-sheet .sheet-col >> nth=1').locator('.sheet-row:not([disabled])')
  const n = await rows.count().catch(() => 0)
  for (let k = 0; k < Math.min(n, 8); k++) {
    const done = page.locator('.squad-sheet .btn.gold:not([disabled])')
    if (await done.count()) break
    await rows.nth(k).click({ timeout: 3000 }).catch(() => {})
    await page.waitForTimeout(150)
  }
  await page.locator('.squad-sheet .btn.gold:not([disabled])').first().click({ timeout: 3000 }).catch(() => {})
}

try {
  // the height that matters first, and the entry point from the screenshot
  await sweep('the break, real phone height', 640, 'BRK')
  await sweep('half-time, real phone height', 640, 'HT')
  await sweep('the break, tall phone', 915, 'BRK')
  // THE PHONE THE BUG WAS REPORTED ON. Every sweep above is 412 wide, which is
  // an Android. Reported from an iPhone: "when you are trying to do subs -
  // player number 1 is out of shot". 390x664 is an iPhone 14/15 with Safari's
  // chrome on the screen, and 390x568 is the same phone with the keyboard
  // accessory bar and a shorter window - the sheet has to open on shirt 1 at
  // both, because the man in the number one shirt is the first thing a manager
  // looks for and the first thing the list offers.
  await sweep('half-time, iPhone', 664, 'HT', 390)
  await sweep('the break, short iPhone', 568, 'BRK', 390)
} finally {
  await browser.close()
  server.stop()
}

if (fails) { say(`\nSUB REACH PROBE: ${fails} failures`); process.exit(1) }
say('\nSUB REACH PROBE PASSED')
done(0)
