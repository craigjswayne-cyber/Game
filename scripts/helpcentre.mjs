// Probe: the help "?" sits in the middle of its circle, everywhere (2.0).
//
// Craig, 10 Dec 2026: "On training split by unit the ? is not perfectly
// central in the circle. This needs to be fixed moving forward. It should be
// perfectly positioned." The mark was a typed "?", placed by the font's
// ascender and baseline; it is now Barlow Bold's question mark drawn as a
// shape in the middle of the circle (components.tsx HelpGlyph).
//
// The walk, at 390x844, in night and in day: Training split by unit,
// Transfers, Finances, a Player page and Tactics. On each screen every "?"
// on show is measured: the middle of its circle (the button's box) against
// the middle of the glyph's ink (the drawn path's box). Both must agree to
// within half a pixel across and down, and there must be at least one "?" on
// every screen, so an empty walk cannot pass.
//
// Run: npm run build && node scripts/helpcentre.mjs
import { chromium } from 'playwright-core'
import { done, startPreview } from './lib/preview.mjs'
import { writeSync } from 'node:fs'

const server = await startPreview(0, 2500)
const say = s => writeSync(1, s + '\n')
let fails = 0
const ok = (cond, what) => { say(`${cond ? '  ok  ' : 'FAIL  '}${what}`); if (!cond) fails++ }
const TOL = 0.5
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM ?? '/opt/pw-browsers/chromium' })
const errors = []

/** every help mark on the page: its circle's middle and its glyph's middle */
const measure = page => page.$$eval('.help-q', bs => bs.map(b => {
  const c = b.getBoundingClientRect()
  const g = b.querySelector('.help-g path')?.getBoundingClientRect()
  const cs = getComputedStyle(b)
  return {
    shown: c.width > 0 && cs.visibility !== 'hidden' && cs.display !== 'none',
    w: c.width, h: c.height,
    dx: g ? (g.left + g.width / 2) - (c.left + c.width / 2) : NaN,
    dy: g ? (g.top + g.height / 2) - (c.top + c.height / 2) : NaN,
    gw: g?.width ?? 0, gh: g?.height ?? 0,
    where: (b.closest('[data-help]')?.getAttribute('data-help')) ?? (b.closest('.k-h, .sect, h2, h3')?.textContent ?? '').trim().slice(0, 30),
  }
}))

const check = async (page, label) => {
  const marks = (await measure(page)).filter(m => m.shown)
  ok(marks.length > 0, `${label}: ${marks.length} "?" on show`)
  let worst = 0
  for (const m of marks) {
    const off = Math.max(Math.abs(m.dx), Math.abs(m.dy))
    worst = Math.max(worst, Number.isNaN(off) ? Infinity : off)
    if (!(off <= TOL)) ok(false, `${label}: "?" by ${m.where || 'a heading'} is off centre by ${m.dx.toFixed(2)}, ${m.dy.toFixed(2)}px (circle ${m.w}x${m.h}, glyph ${m.gw.toFixed(1)}x${m.gh.toFixed(1)})`)
    if (!(m.gw > 3 && m.gh > 5)) ok(false, `${label}: the "?" by ${m.where} has no glyph to see (${m.gw}x${m.gh})`)
  }
  ok(worst <= TOL, `${label}: every "?" within ${TOL}px of its circle's middle (worst ${worst.toFixed(3)}px)`)
}

try {
  for (const night of [true, false]) {
    const mode = night ? 'night' : 'day'
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
    page.setDefaultTimeout(8000)
    page.on('pageerror', e => errors.push(String(e).slice(0, 200)))
    await page.addInitScript(v => { localStorage.setItem('rm-lang', 'en'); localStorage.setItem('rm-night', v) }, night ? '1' : '0')
    await page.goto(`${server.origin}/`)
    await page.waitForSelector('text=RUGBY', { timeout: 20000 })
    await page.evaluate(() => window.rugbyStore.getState().start('northampton', 'Help centre'))
    await page.waitForTimeout(700)
    await page.locator('.tut-close .btn').click({ timeout: 4000 }).catch(() => {})
    const G = fn => page.evaluate(fn)
    const go = async (s, p) => { await page.evaluate(([s, p]) => window.rugbyStore.getState().go(s, p), [s, p]); await page.waitForTimeout(400) }

    // Training, split by unit (past pre-season, where the plan runs the squad)
    await G(() => { const S = window.rugbyStore.getState(); S.game.week = 12; S.game.unitFocus = undefined; S.touch(); S.go('training') })
    await page.waitForSelector('[data-unit-toggle]')
    await page.locator('[data-unit-toggle]').click()
    await page.waitForSelector('[data-unit-sessions]')
    await check(page, `${mode} training split by unit`)

    await go('transfers')
    await page.waitForSelector('[data-mk-filters]')
    await check(page, `${mode} transfers`)

    await go('finances')
    await check(page, `${mode} finances`)

    const pid = await G(() => { const g = window.rugbyStore.getState().game; return Object.values(g.players).find(p => p.clubId === g.userClubId).id })
    await go('player', pid)
    await check(page, `${mode} player`)

    await go('tactics')
    await check(page, `${mode} tactics`)
    await page.close()
  }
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
if (fails) { console.error(`\nHELP CENTRE PROBE: ${fails} failures`); process.exit(1) }
say('\nHELP CENTRE PROBE PASSED: every "?" is in the middle of its circle, day and night')
done(0)
