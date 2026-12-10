// Probe: the help "?" sits in the middle of its circle, everywhere (2.0).
//
// Craig, 10 Dec 2026: "On training split by unit the ? is not perfectly
// central in the circle. This needs to be fixed moving forward. It should be
// perfectly positioned." The mark was a typed "?", placed by the font's
// ascender and baseline; it is now Barlow Bold's question mark drawn as a
// shape in the middle of the circle (components.tsx HelpGlyph).
//
// The walk, at 390x844, in night and in day: Training split by unit,
// Transfers, Finances, Medical, a Player page and Tactics. On each screen
// every "?" on show is measured twice:
//
//   - the shape: the middle of its circle (the button's box) against the
//     middle of the glyph (the drawn path's box);
//   - the pixels: the "?" is photographed at three device pixels to the CSS
//     pixel with its ring hidden, and the middle of the ink that differs from
//     the ground is set against the middle of the photograph. This is what a
//     player sees, so it would catch a glyph centred on paper and drawn off.
//
// Both must agree to within half a pixel across and down. Every screen but
// the Player page must show at least one "?", so an empty walk cannot pass;
// the Player page has none today and is held to centring any it grows.
// RAW=1 swaps the drawn glyph back for a typed "?" in the page, to show the
// pixel measure catches the old mark.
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

const DSF = 3
const RAW = process.env.RAW === '1'

/** The "?" as a player sees it: photographed twice on the same clip of the
 *  page, three device pixels to the CSS pixel, once as the ring alone (the
 *  glyph hidden) and once as the glyph alone (the ring hidden). The middle of
 *  the glyph's ink against the middle of the ring's, in CSS pixels. Both are
 *  read from pixels, so whatever the browser does to place either on the
 *  screen is what is measured. Only the ring's own box is read, so a
 *  heading's letters beside it never count. */
async function inkOffset(page, i) {
  const b = page.locator('.help-q').nth(i)
  const box = await b.evaluate(el => {
    el.scrollIntoView({ block: 'center' })
    const r = el.getBoundingClientRect()
    return { l: r.left, t: r.top, w: r.width, h: r.height }
  })
  const clip = { x: Math.floor(box.l) - 2, y: Math.floor(box.t) - 2, width: Math.ceil(box.w) + 5, height: Math.ceil(box.h) + 5 }
  const shot = async (ring, glyph) => {
    await b.evaluate((el, [ring, glyph]) => {
      el.style.borderColor = ring ? '' : 'transparent'
      el.querySelector('.help-g').style.visibility = glyph ? '' : 'hidden'
    }, [ring, glyph])
    await page.waitForTimeout(60)
    return (await page.screenshot({ clip, animations: 'disabled' })).toString('base64')
  }
  const ground = await shot(false, false), ring = await shot(true, false), glyph = await shot(false, true)
  await b.evaluate(el => { el.style.borderColor = ''; el.querySelector('.help-g').style.visibility = '' })
  return page.evaluate(async ([pngs, dsf, box, clip]) => {
    const read = async png => {
      const img = new Image()
      img.src = `data:image/png;base64,${png}`
      await img.decode()
      const c = document.createElement('canvas')
      c.width = img.width; c.height = img.height
      const x = c.getContext('2d')
      x.drawImage(img, 0, 0)
      return { w: c.width, h: c.height, d: x.getImageData(0, 0, c.width, c.height).data }
    }
    const [g, r, q] = await Promise.all(pngs.map(read))
    // the button's own box, a device pixel wider each way, in the photograph
    const x0 = Math.floor((box.l - clip.x) * dsf) - 1, x1 = Math.ceil((box.l + box.w - clip.x) * dsf) + 1
    const y0 = Math.floor((box.t - clip.y) * dsf) - 1, y1 = Math.ceil((box.t + box.h - clip.y) * dsf) + 1
    /** the box round what differs from the bare ground, and how much it differs */
    const inkBox = im => {
      const diff = (i, j) => { const k = (j * im.w + i) * 4; return Math.hypot(im.d[k] - g.d[k], im.d[k + 1] - g.d[k + 1], im.d[k + 2] - g.d[k + 2]) }
      let max = 0
      for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) max = Math.max(max, diff(i, j))
      let l = Infinity, rr = -Infinity, t = Infinity, bt = -Infinity
      for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) if (diff(i, j) > max * 0.35) {
        l = Math.min(l, i); rr = Math.max(rr, i + 1); t = Math.min(t, j); bt = Math.max(bt, j + 1)
      }
      return { cx: (l + rr) / 2, cy: (t + bt) / 2, w: (rr - l) / dsf, h: (bt - t) / dsf, max }
    }
    const ring = inkBox(r), ink = inkBox(q)
    return { dx: (ink.cx - ring.cx) / dsf, dy: (ink.cy - ring.cy) / dsf, w: ink.w, h: ink.h, ringW: ring.w, ringH: ring.h, contrast: ink.max }
  }, [[ground, ring, glyph], DSF, box, clip])
}

const check = async (page, label, { mayBeNone = false } = {}) => {
  if (RAW) await page.$$eval('.help-q', bs => bs.forEach(b => { b.innerHTML = '<span class="help-g" style="width:auto;height:auto">?</span>' }))
  const all = await measure(page)
  const marks = all.filter(m => m.shown)
  if (mayBeNone && !marks.length) { say(`  --  ${label}: no "?" on this page`); return }
  ok(marks.length > 0, `${label}: ${marks.length} "?" on show`)
  let worst = 0, worstInk = 0
  for (const [i, m] of all.entries()) {
    if (!m.shown) continue
    if (!RAW) {
      const off = Math.max(Math.abs(m.dx), Math.abs(m.dy))
      worst = Math.max(worst, Number.isNaN(off) ? Infinity : off)
      if (!(off <= TOL)) ok(false, `${label}: "?" by ${m.where || 'a heading'} is off centre by ${m.dx.toFixed(2)}, ${m.dy.toFixed(2)}px (circle ${m.w}x${m.h}, glyph ${m.gw.toFixed(1)}x${m.gh.toFixed(1)})`)
      if (!(m.gw > 3 && m.gh > 5)) ok(false, `${label}: the "?" by ${m.where} has no glyph to see (${m.gw}x${m.gh})`)
    }
    const ink = await inkOffset(page, i)
    if (process.env.DEBUG) say(`     ${label} #${i}: ink ${ink.dx.toFixed(3)}, ${ink.dy.toFixed(3)} size ${ink.w.toFixed(2)}x${ink.h.toFixed(2)} ring ${ink.ringW.toFixed(2)}x${ink.ringH.toFixed(2)} contrast ${ink.contrast.toFixed(0)}`)
    const offInk = Math.max(Math.abs(ink.dx), Math.abs(ink.dy))
    worstInk = Math.max(worstInk, Number.isNaN(offInk) ? Infinity : offInk)
    if (!(offInk <= TOL && ink.w > 3 && ink.h > 5)) ok(false, `${label}: the ink of the "?" by ${m.where || 'a heading'} is off centre by ${ink.dx.toFixed(2)}, ${ink.dy.toFixed(2)}px (ink ${ink.w.toFixed(1)}x${ink.h.toFixed(1)})`)
  }
  if (!RAW) ok(worst <= TOL, `${label}: every "?" shape within ${TOL}px of its circle's middle (worst ${worst.toFixed(3)}px)`)
  ok(worstInk <= TOL, `${label}: and every "?" as drawn on screen within ${TOL}px (worst ${worstInk.toFixed(3)}px)`)
}

try {
  for (const night of [true, false]) {
    const mode = night ? 'night' : 'day'
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: DSF })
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

    await go('medical')
    await check(page, `${mode} medical`)

    // his page has no "?" today (all four tabs, yours and another club's)
    const pid = await G(() => { const g = window.rugbyStore.getState().game; return Object.values(g.players).find(p => p.clubId === g.userClubId).id })
    await go('player', pid)
    for (let i = 0; i < await page.locator('[role="tab"]').count(); i++) {
      await page.locator('[role="tab"]').nth(i).click()
      await page.waitForTimeout(250)
      await check(page, `${mode} player tab ${i + 1}`, { mayBeNone: true })
    }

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
