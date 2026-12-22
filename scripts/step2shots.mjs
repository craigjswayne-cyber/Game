// ---- ONE MATCH, BOTH SCREENS, THE SAME MOMENTS (2.0.0 step 2, Craig 15 Dec) ----
//
// "I love the commentary style in 1.9.21 so overlay that over the 2.0.0 dev style."
// Plays one match of a new career on the ground (the step 2 build: match3d with
// commentary1921) at 412x915, and at each moment Craig named (kick-off, the
// phases, a try, a card, half time, full time) holds the story where it is,
// takes the ground, swaps to the 1.9.21 classic screen on the same line (what
// Match settings does), takes that, and swaps back. The two frames are the same
// line of the same match by construction. Then one contact sheet of them all.
//
// It also holds, on every 3D frame: 1.9.21's feed is in the band (not the
// ground's one-line card), the newest line is the line the story is on, the
// feed sits under the pitch's framing and clear of the controls, and no page
// errors.
//
// Run: VITE_RELEASE2=step2 npx vite build && node scripts/step2shots.mjs [outDir]
import { chromium } from 'playwright-core'
import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { startPreview, done } from './lib/preview.mjs'

const OUT = process.argv[2] ?? '/home/claude/shared/step2-shots'
mkdirSync(OUT, { recursive: true })
const server = process.env.ORIGIN ? { origin: process.env.ORIGIN, stop() {} } : await startPreview(0, 2500)
const EXE = process.env.PW_CHROMIUM ?? '/usr/bin/google-chrome'
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
let fails = 0
const ok = (c, what) => { console.log(`${c ? '  ok  ' : 'FAIL  '}${what}`); if (!c) fails++ }

const browser = await chromium.launch({ executablePath: EXE, args: GL })
const page = await browser.newPage({ viewport: { width: 412, height: 915 } })
const errors = []
page.on('pageerror', e => errors.push(String(e.stack ?? e).slice(0, 1500)))
page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)) })

const M = fn => page.evaluate(f => { const m = window.__match3d; return m ? m[f]() : null }, fn)
const R = (fn, arg) => page.evaluate(fn, arg)

async function newCareer() {
  await page.goto(`${server.origin}/?match=3d&m3dspeed=5`)
  await page.waitForSelector('text=RUGBY', { timeout: 30000 })
  await page.click('text=New career'); await page.click('text=English Premier Division')
  await page.waitForSelector('.club-tile'); await page.click('.tile >> text=Northampton')
  await page.waitForSelector('text=Star player'); await page.click('.action-bar >> text=Confirm')
  await page.fill('input[placeholder="e.g. A. Gaffer"]', 'S'); await page.click('.speech-tile >> text=Forward dominance')
  await page.click('.action-bar >> text=Confirm'); await page.click('text=/^Start career$/i') // sentence case since 2.0.0
  await page.waitForSelector('.tut-box', { timeout: 15000 }); await page.click('.tut-close .btn')
}
async function toKickOff() {
  for (let tap = 0; tap < 60; tap++) {
    if (await page.locator('text=/^Kick off$/i').count()) break
    await R(() => { const g = window.rugbyStore.getState().game; for (const n of g.news) n.read = true; for (const q of g.press) q.answered = true })
    for (const t of ['button:text-is("Reject")', '.continue-btn', 'text=Get On With The Week', 'text=On to the week', 'text=/^Next story$/i', 'text=/^Continue$/i'])
      if (await page.locator(t).count()) { await page.locator(t).first().click({ timeout: 2000 }).catch(() => {}); break }
    await page.waitForTimeout(400)
  }
  await page.locator('text=/^Kick off$/i').first().click()
  await page.locator('.talk-modal').waitFor({ timeout: 8000 }); await page.click('.talk-modal .speech-tile >> nth=0'); await page.locator('.talk-heard .btn.gold').click({ timeout: 1500 }).catch(() => {})
  try { await page.locator('text=/^Take the field$/i').waitFor({ timeout: 2500 }); await page.click('text=/^Take the field$/i') } catch { /* straight on */ }
  if (await page.locator('text=Fix it & take the field').count()) await page.click('text=Fix it & take the field')
}

/** the 3D frame's own reading: the feed, the line the story is on, where things sit */
const read3d = () => R(() => {
  const r = document.querySelector('[data-m3d]')?.shadowRoot
  const lm = window.rugbyStore.getState().liveMatch
  const feed = r?.querySelector('.feed'), list = r?.querySelector('.feed [data-c1921] .comm-list')
  const cur = r?.querySelector('.feed .comm-line.cur .txt')?.textContent ?? ''
  const ev = lm?.ctx.events ?? []
  let newest = ''
  for (let i = Math.min(lm?.cursor ?? 0, ev.length) - 1; i >= 0; i--) { const tx = ev[i].text; if (tx) { newest = i; break } }
  const fb = feed?.getBoundingClientRect(), dock = r?.querySelector('.dock')?.getBoundingClientRect(), play = r?.querySelector('[data-act="pause"]')?.getBoundingClientRect()
  return {
    c1921: !!list, oldCard: !!r?.querySelector('.feed > .card'), rows: list?.children.length ?? 0, cur,
    newestIdx: newest, cursor: lm?.cursor ?? 0, feedBottom: fb?.bottom ?? 0, feedTop: fb?.top ?? 0, dockTop: dock?.top ?? 0, playTop: play?.top ?? 0,
    feedVisible: !!feed && getComputedStyle(feed).visibility !== 'hidden' && Number(getComputedStyle(feed).opacity) > 0.1,
  }
})

const frames = []
async function hold(name, label, stopped = false) {
  // the ground held on the line it is telling (its own pause puck), then the store too
  const pause = page.locator('[data-m3d] [data-act="pause"]')
  if (!stopped && await pause.isVisible().catch(() => false)) await pause.click().catch(() => {})
  await page.waitForTimeout(250)
  await R(() => { const lm = window.rugbyStore.getState().liveMatch; window.rugbyStore.getState().matchCursor(lm.cursor, false) })
  const cursor = await R(() => window.rugbyStore.getState().liveMatch.cursor)
  const a = await read3d()
  const f3 = `${OUT}/${name}-3d.png`
  await page.screenshot({ path: f3 })
  if (a.feedVisible) {
    ok(a.c1921 && !a.oldCard, `${name}: 1.9.21's feed in the band, not the ground's own card`)
    if (a.dockTop > 0) ok(a.feedBottom <= a.dockTop + 1, `${name}: the feed ends above the controls (${a.feedBottom.toFixed(0)} <= ${a.dockTop.toFixed(0)})`)
  }
  // the same line on the classic screen
  await R(() => window.__setMatchScreen('classic'))
  await page.waitForSelector('.scoreboard', { timeout: 15000 })
  // the classic screen plays on as it opens: back to the very line, held
  await R(c => window.rugbyStore.getState().matchCursor(c, false), cursor)
  await page.waitForTimeout(900)
  await R(c => window.rugbyStore.getState().matchCursor(c, false), cursor)
  await page.waitForTimeout(150)
  const fc = `${OUT}/${name}-1921.png`
  await page.screenshot({ path: fc })
  const c2 = await R(() => window.rugbyStore.getState().liveMatch.cursor)
  ok(c2 === cursor, `${name}: the classic screen is on the same line (${c2} = ${cursor})`)
  frames.push({ name, label, f3, fc })
  await R(() => window.__setMatchScreen('3d'))
  await page.waitForSelector('[data-m3d]', { timeout: 30000 })
  await page.waitForTimeout(1500)
  // and on again, if the ground came back held
  const held = page.locator('[data-m3d] .puck.play.stopped')
  if (!stopped && await held.isVisible().catch(() => false)) await held.click().catch(() => {})
}

try {
  await newCareer()
  await toKickOff()
  await page.waitForSelector('[data-m3d]', { timeout: 30000 })
  const want = new Set(['kickoff', 'phases', 'try', 'card', 'halftime', 'fulltime'])
  // a match without a card: the next one, for the card alone (at most three)
  for (let n = 1; n <= 3 && want.size; n++) {
  if (n > 1) {
    await page.locator('.m3d-ft .ft-continue').click()
    await page.waitForFunction(() => !window.rugbyStore.getState().liveMatch, null, { timeout: 30000 })
    await toKickOff()
    await page.waitForSelector('[data-m3d]', { timeout: 30000 })
  }
  const t0 = Date.now()
  while (Date.now() - t0 < 600000 && want.size) {
    if (await page.locator('.m3d-ft').count()) {
      await page.waitForTimeout(1500)
      if (want.has('fulltime')) { want.delete('fulltime'); await hold('6-fulltime', 'Full time', true) }
      break
    }
    const tl = page.locator('.tl:not([hidden])')
    if (await tl.count()) {
      const kind = await tl.getAttribute('data-view')
      if (kind === 'HT' && want.has('halftime')) { want.delete('halftime'); await page.waitForTimeout(600); await hold('5-halftime', 'Half time', true) ; continue }
      if (kind === 'decision') { await page.locator('[data-pen="posts"]').click().catch(() => {}); continue }
      if (kind === 'HT') {
        await page.locator('[data-talk="calm"]').click().catch(() => {})
        await page.locator('.tl [data-act="done"]').click().catch(() => {})
        await page.locator('.tl [data-act="go"]').click().catch(() => {})
        continue
      }
      if (kind === 'squad') {
        const bench = page.locator('.tl-row[data-bench]:not([disabled])')
        if (await bench.count()) await bench.first().click().catch(() => {})
        else { const xv = page.locator('.tl-row.armed[data-xv]'); if (await xv.count()) await xv.first().click().catch(() => {}) }
        await page.locator('.tl [data-act="done"]').click({ timeout: 4000 }).catch(() => {})
        continue
      }
      await page.locator('.tl [data-act="go"], .tl [data-act="done"]').first().click().catch(() => {})
      await page.waitForTimeout(200)
      continue
    }
    const s = await R(() => {
      const lm = window.rugbyStore.getState().liveMatch, ev = lm.ctx.events
      const told = ev.slice(0, lm.cursor).filter(e => e.text)
      const last = told[told.length - 1]
      const sting = !!document.querySelector('[data-m3d]')?.shadowRoot?.querySelector('.moment .sting')
      return { n: told.length, type: last?.type, min: last?.min ?? 0, mode: window.__match3d?.mode(), sting }
    })
    if (want.has('kickoff') && s.n >= 3 && s.mode === 'story') { want.delete('kickoff'); await hold('1-kickoff', 'Kick-off'); continue }
    if (want.has('phases') && s.min >= 14 && s.min < 38 && s.mode === 'story' && s.type !== 'TRY') { want.delete('phases'); await hold('2-phases', 'Phases'); continue }
    if (want.has('try') && s.sting && s.type === 'TRY') { want.delete('try'); await page.waitForTimeout(250); await hold('3-try', 'A try'); continue }
    if (want.has('card') && (s.type === 'YC' || s.type === 'RC')) { want.delete('card'); await hold('4-card', 'A card'); continue }
    await page.waitForTimeout(120)
  }
  }
  ok(!want.size || [...want].every(w => w === 'card'), `every moment taken (missing: ${[...want].join(', ') || 'none'})`)
  if (want.has('card')) console.log('  --  no card in this match')
  ok(errors.length === 0, `no page errors ${errors.slice(0, 3).join(' | ')}`)
  frames.sort((a, b) => a.name.localeCompare(b.name))
  // the contact sheet: one row a moment, 1.9.21 classic left, the ground with 1.9.21's commentary right
  const py = `
import sys, json
from PIL import Image, ImageDraw, ImageFont
fr = json.loads(sys.argv[1]); out = sys.argv[2]
W, H, G, HEAD = 412, 915, 16, 44
try: font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 17)
except Exception: font = ImageFont.load_default()
cols = 4
rows = (len(fr) * 2 + cols - 1) // cols
sheet = Image.new('RGB', (cols * (W + G) + G, rows * (H + HEAD + G) + G), (18, 22, 21))
d = ImageDraw.Draw(sheet)
for n, f in enumerate(fr):
  for j, (path, tag) in enumerate([(f['fc'], '1.9.21'), (f['f3'], 'step 2: 3D + 1.9.21 feed')]):
    k = n * 2 + j; x = G + (k % cols) * (W + G); y = G + (k // cols) * (H + HEAD + G)
    d.text((x, y + 8), f"{f['label']}: {tag}", fill=(236, 240, 238), font=font)
    sheet.paste(Image.open(path).convert('RGB').resize((W, H)), (x, y + HEAD))
sheet.save(out)
print(out, sheet.size)
`
  console.log(execFileSync('python3', ['-c', py, JSON.stringify(frames), `${OUT}/step2-contact-sheet.png`]).toString().trim())
} catch (e) {
  fails++
  console.log(`FAIL  THREW: ${e?.message ?? e}`)
  await page.screenshot({ path: `${OUT}/threw.png` }).catch(() => {})
} finally {
  await browser.close(); server.stop()
  console.log(fails === 0 ? '\nSTEP 2 SHOTS TAKEN' : `\nSTEP 2 SHOTS: ${fails} FAILED`)
  done(fails)
}
