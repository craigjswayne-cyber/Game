// Can you read it with the lights off?
//
// The draw room shipped its tie rows with a hard-coded white background, because
// the rule reached for a --card token this stylesheet does not define and the
// fallback took over. In daylight it looked right. At night the card stayed white
// while the team names followed --ink and turned pale, so the draw was four white
// rectangles with the names ghosted out inside them.
//
// Every existing harness looked straight past it. The density audit measures how
// much ink is on the page, and there was plenty. The overlap audit measures
// collisions, and nothing collided. The pick audit compares a selected box to an
// unselected one, and both were equally unreadable. The night sweep takes
// screenshots, which only helps if somebody happens to open the one screen that
// broke. Nothing in the game had ever compared a piece of text to the thing
// painted behind it.
//
// So this does. Portrait, every screen it can reach: for each run of text, find
// the colour it is painted in and the first real background above it, and work out
// the contrast ratio the way the accessibility standards do. The threshold is
// deliberately far below the AA reading standard - this is not a design review,
// and an argument about whether a caption should be 4.2 or 4.8 is not what this is
// for. It catches text you cannot read at all.
//
// BOTH THEMES, and the day half was added for a reason. The first cut only walked
// floodlit mode, because that is the theme the bug turned up in and the theme the
// game is played in. Then the palette changed wholesale for the FAB Rugby rebrand
// and the ghost stars landed at 1.87:1 in DAYLIGHT - a number this harness would
// have sailed straight past while reporting the night side clean. A checker that
// only looks where the last bug was is a checker that finds the last bug.
import { chromium } from 'playwright-core'
import { startPreview } from './lib/preview.mjs'

// WCAG 2.1 AA, 1.4.3. This used to fire at a flat 2.2, the "something is wrong"
// line rather than the reading standard, and an accessibility audit found the
// mastheads and scoreboards sitting at 2.6 and 3.8 on the hero gradient with the
// harness green. So it holds the real bar now: 4.5:1 for normal text, 3:1 for
// large text, which WCAG defines as 24px and up, or 18.66px (14pt) and up when
// bold. The size and weight are the computed ones, so the in-app zoom counts.
const FLOOR = 4.5
const FLOOR_LARGE = 3.0

// EVERY PALETTE, not only the built-in pair. The four skins (Midnight, Heritage,
// Stealth, and the tour red the game puts on by itself) each repaint every token,
// so each one is its own pair of themes to read. CONTRAST_SKINS=default,tour
// narrows the run while a palette is being tuned; the suite runs all of them.
const SKINS = (process.env.CONTRAST_SKINS ?? 'default,midnight,heritage,stealth,tour').split(',')
const THEMES = (process.env.CONTRAST_THEMES ?? 'night,day').split(',')

const server = await startPreview(0, 2500)
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM ?? '/opt/pw-browsers/chromium' })

const findings = []
let measured = 0
/** The page and the theme name for the sweep currently running. */
let page = null
let theme = 'floodlit'
const ratios = []

/** One pass over the visible text on whatever screen is open. */
const MEASURE = `(() => {
  const parse = (c) => {
    if (!c) return null
    const m = c.match(/[\\d.]+/g)
    if (!m) return null
    let [r, g, b, a] = m.slice(0, 4).map(Number)
    // color-mix() comes back as color(srgb 0..1)
    if (c.startsWith('color(') || (r <= 1 && g <= 1 && b <= 1 && m.length >= 3)) { r *= 255; g *= 255; b *= 255 }
    return { r, g, b, a: a == null ? 1 : a }
  }
  const lum = ({ r, g, b }) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4) }
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
  }
  const ratio = (a, b) => {
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x)
    return (hi + 0.05) / (lo + 0.05)
  }
  const out = []
  for (const el of document.querySelectorAll('*')) {
    // an inactive control is exempt under 1.4.3, and the game paints a
    // disabled button in muted ink on purpose so it reads as unavailable
    if (el.closest(':disabled, [aria-disabled="true"]')) continue
    // a visually hidden live region is read aloud, not seen
    if (el.closest('.sr-only')) continue
    // only elements that own text directly: a wrapper's colour is not what is read
    const own = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent.trim()).join(' ').trim()
    // one character counts: an arrow, a star and a tick are the entire message
    if (!own.length) continue
    const box = el.getBoundingClientRect()
    if (box.width < 6 || box.height < 6) continue
    const cs = getComputedStyle(el)
    if (cs.visibility === 'hidden' || cs.display === 'none') continue
    if (parseFloat(cs.opacity) < 0.25) continue          // deliberately faded out
    const fg = parse(cs.color)
    if (!fg || fg.a < 0.35) continue
    // Walk up for the first background that actually paints something.
    //
    // A GRADIENT USED TO END THE WALK. "A gradient cannot be reduced to one
    // colour, so those elements are skipped rather than guessed at" - true, and
    // it left every masthead, scoreboard and season card in the game
    // unmeasured, which is where a 1.26:1 live score sat in daylight until a
    // person noticed. A gradient cannot be reduced to ONE colour, but it can be
    // reduced to its WORST one: the contrast a reader gets is the contrast at
    // the least favourable stop, and that is a number, not a guess. An actual
    // image still ends the walk, because that really is unknowable here.
    let node = el, bg = null, painted = false, stops = null
    while (node && node !== document.documentElement) {
      const s = getComputedStyle(node)
      const bi = s.backgroundImage
      if (bi && bi !== 'none') {
        if (/gradient\\(/.test(bi)) {
          const found = []
          const re = /rgba?\\(([^)]+)\\)/g
          let m
          while ((m = re.exec(bi))) {
            const p = m[1].split(',').map(x => parseFloat(x))
            if (p.length >= 3 && (p[3] == null || p[3] > 0.5)) found.push({ r: p[0], g: p[1], b: p[2], a: 1 })
          }
          if (found.length) { stops = found; break }
        }
        painted = true
        break
      }
      const c = parse(s.backgroundColor)
      if (c && c.a > 0.5) { bg = c; break }
      node = node.parentElement
    }
    if (stops) {
      // the worst stop is the one the reader has to cope with
      let worstR = Infinity, worstC = stops[0]
      for (const c of stops) { const r = ratio(fg, c); if (r < worstR) { worstR = r; worstC = c } }
      bg = worstC
    }
    if (painted || !bg) continue
    const px = parseFloat(cs.fontSize) || 16
    const bold = (parseInt(cs.fontWeight, 10) || 400) >= 700
    const large = px >= 24 || (px >= 18.66 && bold)
    const hex = (c) => '#' + [c.r, c.g, c.b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('')
    out.push({
      text: own.slice(0, 42), cls: el.getAttribute('class') || el.tagName.toLowerCase(),
      r: Math.floor(ratio(fg, bg) * 100) / 100, fg: hex(fg), px, large, bg: hex(bg), on: (node.getAttribute && node.getAttribute('class')) || node.tagName.toLowerCase(),
    })
  }
  return out
})()`

async function look(label) {
  await page.waitForTimeout(350)
  // SETTLED COLOURS, NOT A FRAME OF A TRANSITION (1.9.1). A line fading in, or
  // a try flash easing back over its last fifth, passes through mixtures of
  // its two colour pairs that last a few frames; caught mid-way they read as
  // 4.17:1 or white on white and failed the run one time in two. Contrast is
  // judged on the colours a reader settles on, so every finite animation is
  // run to its end first. Endless ones (a pulse, a spinner) are left alone.
  await page.evaluate(() => {
    for (const a of document.getAnimations()) {
      const t = a.effect && a.effect.getComputedTiming ? a.effect.getComputedTiming() : null
      if (t && Number.isFinite(t.endTime)) { try { a.finish() } catch { /* already done */ } }
    }
  })
  let rows = []
  // NO SILENT CATCH. This swallowed a syntax error in MEASURE and every screen
  // returned early, so the harness measured 0 runs of text and printed
  // CONTRAST PASSED. A probe that measures nothing has not passed, it has not
  // run - and that is the most dangerous state a harness can be in.
  try {
    rows = await page.evaluate(MEASURE)
  } catch (e) {
    findings.push({ label: `${theme}/${label}`, cls: 'MEASURE threw', text: String(e).slice(0, 140), r: 0 })
    return
  }
  measured += rows.length
  const bad = rows.filter(x => x.r < (x.large ? FLOOR_LARGE : FLOOR))
  // one line per distinct class, not one per row of a table
  const seen = new Set()
  for (const b of bad) {
    const key = `${label}|${b.cls}`
    if (seen.has(key)) continue
    seen.add(key)
    findings.push({ label: `${theme}/${label}`, ...b })
  }
  if (!rows.length) {
    // a screen painted entirely over a gradient or an image measures nothing, and
    // saying "ok" there would be claiming coverage this harness does not have
    console.log(`  ---- ${label}: nothing measurable (painted over an image or a gradient)`)
    return
  }
  const worst = Math.min(...rows.map(x => x.r))
  ratios.push(...rows.map(x => x.r))
  // The FAIL sits at column 0 on purpose. suite.sh keeps only lines matching
  // ^FAIL (plus the three under each) when a harness goes red - the indented
  // "  FAIL" this used to print was thrown away with everything else, so main
  // run 33108669176 said "1 PLACE(S) BELOW 2.2:1" and could not say WHERE,
  // and finding the place again cost a local reproduction hunt. A harness
  // that diagnoses itself into a bin does not diagnose.
  console.log(`${bad.length ? 'FAIL ' : '   ok'} ${label}: ${rows.length} runs of text, worst ratio ${worst}${bad.length ? ` (${new Set(bad.map(b => b.cls)).size} unreadable)` : ''}`)
}

const hub = async (item, label) => {
  if (item === 'Team' || item === 'Tactics') await page.click(`.bottom-nav button[title="${item}"]`)
  else { await page.click('.bottom-nav button[data-group="more"]'); await page.click(`.submenu-item >> text=${item}`) }
  await look(label)
}
const world = async (item, label) => {
  if (item === 'Team' || item === 'Tactics') await page.click(`.bottom-nav button[title="${item}"]`)
  else { await page.click('.bottom-nav button[data-group="more"]'); await page.click(`.submenu-item >> text=${item}`) }
  await look(label)
}

/** One full pass over the game in one theme. */
async function sweep(night, skin) {
  theme = `${skin}/${night ? 'floodlit' : 'daylight'}`
  console.log(`\n---- ${theme} ----`)
  // bypassCSP: the live match is staged with a string evaluate, which the CSP refuses
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1, bypassCSP: true })
  page = await ctx.newPage()
  await page.addInitScript(v => localStorage.setItem('rm-night', v), night ? '1' : '0')
  // The three chosen skins are a Settings choice, free on the website build
  // this harness drives. The tour skin is not a choice at all - the game puts
  // it on for the weeks of an Isles tour - so it is pinned onto the app root
  // here and held there through React's re-renders.
  if (skin !== 'default' && skin !== 'tour') await page.addInitScript(v => localStorage.setItem('rm-skin', v), skin)
  if (skin === 'tour') {
    await page.addInitScript(() => {
      const pin = () => document.querySelectorAll('.app').forEach(a => { if (!a.classList.contains('skin-tour')) a.classList.add('skin-tour') })
      new MutationObserver(pin).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] })
    })
  }
  try {
      await page.goto(`${server.origin}/`)
      await page.waitForSelector('text=RUGBY', { timeout: 15000 })
      await look('title screen')
      await page.click('text=New Career')
      await page.waitForSelector('text=English Premier Division')
      await look('league picker')
      await page.click('text=English Premier Division')
      await page.waitForSelector('.club-tile')
      await look('club picker')
      await page.click('.tile >> text=Northampton')
      await page.waitForSelector('text=Star player')  // sentence case since 2.0.0
      await look('club brief')
      await page.click('.action-bar >> text=Confirm')
      await page.fill('input[placeholder="e.g. A. Gaffer"]', 'Night Reader')
      await page.click('.speech-tile >> text=Forward dominance')  // sentence case since 2.0.0
      await page.click('.action-bar >> text=Confirm')
      await page.click('text=/^Start career$/i') // sentence case since 2.0.0
      await page.waitForSelector('.tut-box', { timeout: 15000 })
      await look('tutorial')
      await page.click('.tut-close .btn')
      await look('home')
  
      await page.click('.bottom-nav button[title="News"]')
      await look('inbox')
      await page.click('.bottom-nav button[title="Home"]')
  
      await hub('Team', 'squad')
      await page.click('.tab-bar >> text=Contracts').catch(() => {})
      await look('squad: contracts')
      await hub('Team Report', 'team report')
      await hub('Transfer centre', 'transfers')  // sentence case since 2.0.0
      await hub('Finances', 'finances')
      await page.click('.tab-bar >> text=Cap & Squad')
      await look('finances: cap and squad')
      await page.click('.tab-bar >> text=The Board')
      await look('finances: the board')
      await hub('Training & Staff', 'training')
      await hub('Medical centre', 'medical')  // sentence case since 2.0.0
      await hub('Fixtures & results', 'fixtures')  // sentence case since 2.0.0
      await hub('Club Infrastructure', 'infrastructure')
      await hub('Club Information', 'club information')
      await world('Competitions', 'competitions')
      await world('Scouting Agency', 'agency')
      await world('International Rugby', 'nations')
      await world('Roll of Honour', 'roll of honour')
  
      // The draw room, which is where this harness came from. It only exists when a
      // draw is waiting, so one is staged into the live save the same way the draw
      // probe does it, and the Continue tap that opens the bulletin is also what makes
      // react notice the write.
      const staged = await page.evaluate(`(() => {
        const root = document.getElementById('root')
        const key = Object.keys(root).find(k => k.startsWith('__reactContainer'))
        const seen = new Set(); const stack = [root[key]]
        let g = null
        while (stack.length && !g) {
          const f = stack.pop(); if (!f || seen.has(f)) continue; seen.add(f)
          let h = f.memoizedState, guard = 0
          while (h && guard++ < 60) {
            const v = h.memoizedState
            if (v && typeof v === 'object' && v.userClubId && v.clubs && v.players) { g = v; break }
            h = h.next
          }
          if (f.child) stack.push(f.child); if (f.sibling) stack.push(f.sibling)
        }
        if (!g) return false
        const ids = Object.keys(g.clubs).filter(id => id !== g.userClubId)
        const comp = Object.values(g.comps)[0]
        g.draw = { compId: comp.id, stage: 'SF', week: g.week, season: g.season, revealed: 2, ties: [
          { homeId: ids[0], awayId: g.userClubId }, { homeId: ids[1], awayId: ids[2] },
        ] }
        return true
      })()`)
      if (!staged) throw new Error('could not stage a draw for the draw room')
      await page.click('.bottom-nav button[title="Home"]')
      await page.click('.continue-btn')
      await look('day bulletin')
      await page.locator('.day-draw').first().click()
      await look('the draw room')

      // MATCH DAY, which this sweep had never visited.
      //
      // The live score sat at 1.26:1 in daylight - gold on the hero gradient -
      // until a person noticed. Two blind spots hid it: text over a gradient
      // was skipped outright (fixed in MEASURE above), and the eighty minutes
      // the game is about were not on this tour.
      //
      // DRIVEN THROUGH THE REAL BUTTONS, like motionprobe and subsprobe. The
      // first attempt called store.kickOff() directly, which quietly does
      // nothing off the match-day screen - and the flag that was supposed to
      // report that only checked whether a fixture EXISTED, so the harness
      // measured the Home screen twice and called it match-day coverage. A
      // false claim of coverage is worse than an admitted gap.
      let reachedMatch = false
      for (let i = 0; i < 60; i++) {
        if (await page.locator('text="Kick off"').count()) { reachedMatch = true; break }  // sentence case since 2.0.0
        await page.evaluate(() => {
          const s = window.rugbyStore.getState()
          for (const n of s.game.news) n.read = true
          for (const q of s.game.press) q.answered = true
          window.rugbyStore.setState({ lastAdvanceAt: 0 })
        })
        const cont = page.locator('.continue-btn')
        if (!(await cont.count())) break
        await cont.first().click().catch(() => {})
        await page.waitForTimeout(140)
      }
      if (reachedMatch) {
        await look('match day: the tunnel')
        await page.locator('text="Kick off"').first().click()  // sentence case since 2.0.0
        // two gates between the tunnel and the pitch, and missing either leaves
        // the scoreboard unrendered while the harness thinks it kicked off
        try {
          await page.locator('.talk-modal').waitFor({ timeout: 3000 })
          await look('match day: the team talk')
          await page.click('.talk-modal .speech-tile >> text=Calm the nerves'); await page.locator('.talk-heard .btn.gold').click({ timeout: 1500 }).catch(() => {})
        } catch { /* a talk was already given this week */ }
        try {
          await page.locator('text="Take the field"').waitFor({ timeout: 2500 })  // sentence case since 2.0.0
          await page.click('text="Take the field"'); await page.locator('.talk-heard .btn.gold').click({ timeout: 1500 }).catch(() => {})  // sentence case since 2.0.0
        } catch { /* no ready check on a clean sheet */ }
        await page.waitForSelector('.scoreboard', { timeout: 15000 }).catch(() => {})
        await page.waitForTimeout(900)
        // the clock has to run before the scoreboard carries a score
        for (let i = 0; i < 8; i++) {
          await page.evaluate(() => window.rugbyStore.getState().advanceLive?.())
          await page.waitForTimeout(120)
        }
        const live = await page.locator('.live-wrap .scoreboard .score').count()
        if (live) await look('match day: the live scoreboard')
        else console.log('  ---- match day: kicked off but no live scoreboard rendered')
      } else {
        console.log('  ---- match day: never reached a kick-off, NOT covered')
      }
  } catch (e) {
    findings.push({ label: `the ${theme} sweep itself`, cls: 'threw', text: String(e).slice(0, 120), r: 0 })
    console.log('THREW', e)
  }
  await ctx.close()
}

try {
  for (const skin of SKINS) for (const th of THEMES) await sweep(th === 'night', skin)
} catch (e) {
  findings.push({ label: 'the harness itself', cls: 'threw', text: String(e).slice(0, 120), r: 0 })
  console.log('THREW', e)
} finally {
  await browser.close()
  server.stop()
}

if (findings.length) {
  console.log('\nunreadable in the dark:')
  // FAIL-prefixed so the lines survive suite.sh's ^FAIL filter into the CI
  // log - see the note in look(). The element and its colours ARE the
  // diagnosis; a count without them is a symptom.
  for (const f of findings) {
    console.log(`FAIL  ${f.label}: .${f.cls} at ${f.r}:1 (${f.px}px${f.large ? ' large' : ''}) - "${f.text}"`)
    if (f.fg) console.log(`FAIL    ${f.fg} text on ${f.bg}, painted by .${f.on}`)
  }
}
console.log(`\n${measured} runs of text measured against the background painted behind them, across ${SKINS.length} palette(s) x ${THEMES.length} theme(s)`)
if (ratios.length) console.log(`worst ratio anywhere: ${Math.min(...ratios)}:1`)
// the floor under the floor: a sweep that reads nothing is a broken sweep
const TOO_FEW = 400
if (measured < TOO_FEW) {
  console.log(`CONTRAST DID NOT RUN: only ${measured} runs of text measured, expected at least ${TOO_FEW}`)
  process.exit(1)
}
console.log(findings.length
  ? `CONTRAST FOUND ${findings.length} PLACE(S) BELOW AA (${FLOOR}:1, large text ${FLOOR_LARGE}:1)`
  : `CONTRAST PASSED: nothing on any screen, in any palette or theme, falls below AA (${FLOOR}:1, large text ${FLOOR_LARGE}:1)`)
process.exit(findings.length ? 1 : 0)
