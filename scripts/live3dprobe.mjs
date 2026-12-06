// ---- THE 2.0 MATCH SCREEN IN THE GAME (stage 6) ----
//
// The other match probes drive the 1.9.20 screen: automated browsers get it
// unless they ask for the ground with ?match=3d (ui/matchPrefs.ts), as they
// get no highlights unless they ask with ?hl=1. This one asks, and plays real
// matches of a new career on the ground, through its own controls:
//
//   the walk-out, then the story and the moments on the pitch
//   a kickable penalty stops the match and the call is his: the corner once,
//     the posts after, each one noted for a resume (matchRec.cmds)
//   half time: the talk, a replacement from the squad sheet, the restart
//   the hour: the touchline, then the final quarter
//   an injury stops the match and the sheet opens on him; he names the man
//   full time: down the tunnel, then the 1.9.20 review and Continue, and the
//     result the screen showed is the result the career keeps
//   a reload mid-match plays the match out and lands on Home, as 1.9.20 does
//   a browser with no WebGL gets the classic screen
//   no console errors
//
// Screenshots go to $SHOTS (default /tmp/live-) at 384 by 832.
//
// Run: npm run build && node scripts/live3dprobe.mjs
//      or against a dev server: ORIGIN=http://127.0.0.1:5173 node scripts/live3dprobe.mjs
import { chromium } from 'playwright-core'
import { startPreview, done } from './lib/preview.mjs'

const server = process.env.ORIGIN ? { origin: process.env.ORIGIN, stop() {} } : await startPreview(0, 2500)
const SHOTS = process.env.SHOTS ?? '/tmp/live-'
const EXE = process.env.PW_CHROMIUM ?? '/usr/bin/google-chrome'
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
let fails = 0
const ok = (c, what) => { console.log(`${c ? '  ok  ' : 'FAIL  '}${what}`); if (!c) fails++ }
const Q = '?match=3d&m3dspeed=5'

let lastPage = null
async function open(args) {
  const browser = await chromium.launch({ executablePath: EXE, args })
  const page = lastPage = await browser.newPage({ viewport: { width: 384, height: 832 } })
  const errors = []
  page.on('pageerror', e => errors.push(String(e.stack ?? e).slice(0, 300)))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)) })
  return { browser, page, errors }
}
async function newCareer(page, q = Q) {
  await page.goto(`${server.origin}/${q}`)
  await page.waitForSelector('text=RUGBY', { timeout: 30000 })
  await page.click('text=New career'); await page.click('text=English Premier Division')
  await page.waitForSelector('.club-tile'); await page.click('.tile >> text=Northampton')
  await page.waitForSelector('text=Star player'); await page.click('.action-bar >> text=Confirm')
  await page.fill('input[placeholder="e.g. A. Gaffer"]', 'S'); await page.click('.speech-tile >> text=Forward dominance')
  await page.click('.action-bar >> text=Confirm'); await page.click('text="Start career"')
  await page.waitForSelector('.tut-box', { timeout: 15000 }); await page.click('.tut-close .btn')
}
async function toKickOff(page) {
  for (let tap = 0; tap < 60; tap++) {
    if (await page.locator('text="Kick off"').count()) break
    // the week's own questions, answered so it can turn
    await page.evaluate(() => { const g = window.rugbyStore.getState().game; for (const n of g.news) n.read = true; for (const q of g.press) q.answered = true })
    // a bid on the desk holds the week until it is answered
    for (const t of ['button:text-is("Reject")', '.continue-btn', 'text=Get On With The Week', 'text=On to the week', 'text="Next story"', 'text="Continue"'])
      if (await page.locator(t).count()) { await page.locator(t).first().click({ timeout: 2000 }).catch(() => {}); break }
    await page.waitForTimeout(400)
  }
  await page.locator('text="Kick off"').first().click()
  await page.locator('.talk-modal').waitFor({ timeout: 8000 }); await page.click('.talk-modal .speech-tile >> nth=0')
  try { await page.locator('text="Take the field"').waitFor({ timeout: 2500 }); await page.click('text="Take the field"') } catch { /* straight on */ }
  // a man hurt last week still on the sheet: the assistant mends it, as the button offers
  if (await page.locator('text=Fix it & take the field').count()) await page.click('text=Fix it & take the field')
}
const M = (page, fn) => page.evaluate(f => { const m = window.__match3d; return m ? m[f]() : null }, fn)
const shot = (page, name) => page.screenshot({ path: `${SHOTS}${name}.png` })
const sheet = page => page.locator('.tl:not([hidden])')
const shownScore = page => page.evaluate(() => (document.querySelector('[data-m3d]')?.shadowRoot?.querySelector('.sb-score')?.textContent ?? '').replace(/\s/g, '').replace('–', '-'))

/** play one match on the ground through to the full-time review; what it saw */
async function playMatch(page, n, want) {
  const saw = { pens: 0, corner: false, ht: false, talk: false, sub: false, brk: false, inj: false, try: false, tense: false, tunnel: false, ft: false }
  await page.waitForSelector('[data-m3d]', { timeout: 30000 })
  ok(await page.locator('.scoreboard').count() === 0, `match ${n}: the ground screen, not the classic one`)
  await page.waitForTimeout(1800)
  if (n === 1) await shot(page, '01-walkout')
  const t0 = Date.now()
  let lastAt = -1, still = 0, story = 0
  while (Date.now() - t0 < 420000) {
    if (await page.locator('.m3d-ft').count()) { saw.ft = true; break }
    const tl = sheet(page)
    if (await tl.count()) {
      const kind = await tl.getAttribute('data-view')
      if (kind === 'decision') {
        if (!saw.pens && n === 1) await shot(page, '03-penalty')
        const choice = !saw.corner ? 'corner' : 'posts'
        await page.locator(`[data-pen="${choice}"]`).click()
        saw.pens++; if (choice === 'corner') saw.corner = true
        continue
      }
      if (kind === 'HT') {
        saw.ht = true
        if (want.ht) await shot(page, `05-halftime`)
        await page.locator('[data-talk="calm"]').click()
        saw.talk = await page.locator('[data-talk-reactions], .tl-room, .tl .tl-meta').count() > 0
        if (want.ht) { await page.locator('.tl [data-talk-reactions], .tl-room').first().scrollIntoViewIfNeeded().catch(() => {}); await shot(page, '06-talk') }
        // a replacement from the squad sheet: the first man on the pitch, the first fit man on the bench
        await page.locator('.tl [data-act="squad"]').click()
        await page.locator('.tl-row[data-xv]:not([disabled])').nth(3).click()
        await page.locator('.tl-row[data-bench]:not([disabled])').first().click()
        saw.sub = (await page.evaluate(() => window.rugbyStore.getState().liveMatch.ctx.subsUsed)) > 0
        if (want.ht) await shot(page, '07-sub')
        await page.locator('.tl [data-act="done"]').click()
        await page.locator('.tl [data-act="go"]').click()
        want.ht = false
        continue
      }
      if (kind === 'BRK') {
        saw.brk = true
        if (want.brk) { await shot(page, '09-hour'); want.brk = false }
        await page.locator('.tl [data-act="go"]').click()
        continue
      }
      if (kind === 'squad') {
        if (await page.locator('.tl-casualty').count()) {
          saw.inj = true
          if (want.inj) { await shot(page, '08-injury'); want.inj = false }
        }
        // the man the match waits on is armed: send on the first fit man that can take the shirt
        const bench = page.locator('.tl-row[data-bench]:not([disabled])')
        if (await bench.count()) await bench.first().click()
        else { const xv = page.locator('.tl-row.armed[data-xv]'); if (await xv.count()) await xv.first().click() }
        const doneBtn = page.locator('.tl [data-act="done"]')
        if (await doneBtn.isDisabled()) { await page.locator('.tl-row[data-xv]:not([disabled])').first().click().catch(() => {}); await page.locator('.tl-row[data-bench]:not([disabled])').first().click().catch(() => {}) }
        await doneBtn.click({ timeout: 4000 }).catch(() => {})
        continue
      }
      await page.locator('.tl [data-act="go"], .tl [data-act="done"]').first().click().catch(() => {})
      continue
    }
    // what is on the pitch now
    const st = await page.evaluate(() => {
      const r = document.querySelector('[data-m3d]')?.shadowRoot
      return { sting: !!r?.querySelector('.sting b'), word: r?.querySelector('.sting b')?.textContent ?? '', tense: !!r?.querySelector('.scorebug.tense'),
        card: !!r?.querySelector('.ft-card.in'), story: !!r?.querySelector('.match.story-on'), clip: window.__match3d?.mode() === 'clip' }
    })
    if (st.sting && /TRY|ESSAI/.test(st.word) && !saw.try) { saw.try = true; if (want.try) { await shot(page, '04-try'); want.try = false } }
    if (st.tense && !saw.tense) { saw.tense = true; if (want.tense) { await shot(page, '10-tense'); want.tense = false } }
    if (st.card && !saw.tunnel) { saw.tunnel = true; if (want.tunnel) { await shot(page, '11-tunnel'); want.tunnel = false } }
    if (st.clip && want.moment) { await page.waitForTimeout(500); await shot(page, '02-moment'); want.moment = false }
    // between the moments the story is skipped on to the next one, as the skip puck does
    if (st.story && !st.tense && ++story % 3 === 0) await page.evaluate(() => document.querySelector('[data-m3d]')?.shadowRoot?.querySelector('[data-act="speed"]')?.click())
    const at = await M(page, 'at')
    if (at === lastAt) { if (++still > 120) { ok(false, `match ${n}: the story stalled at line ${at} (${await M(page, 'stop')})`); break } } else { still = 0; lastAt = at }
    await page.waitForTimeout(250)
  }
  return saw
}

try {
  // ---- a career on the ground ----
  const { browser, page, errors } = await open(GL)
  await newCareer(page)
  const want = { ht: true, brk: true, inj: true, try: true, tense: true, tunnel: true, moment: true }
  const seen = { pens: 0, corner: false, ht: false, talk: false, sub: false, brk: false, inj: false }
  for (let n = 1; n <= 4; n++) {
    await toKickOff(page)
    const saw = await playMatch(page, n, want)
    for (const k of Object.keys(seen)) seen[k] = typeof seen[k] === 'number' ? seen[k] + saw[k] : seen[k] || saw[k]
    ok(saw.ft, `match ${n}: full time, down the tunnel and the review`)
    if (!saw.ft) break
    const screenScore = await shownScore(page)
    const rec = await page.evaluate(() => window.rugbyStore.getState().matchRec?.cmds?.map(c => c.kind) ?? [])
    if (n === 1) await shot(page, '12-fulltime')
    const fxId = await page.evaluate(() => window.rugbyStore.getState().liveMatch.fixture.id)
    await page.locator('.m3d-ft .ft-continue').click()
    await page.waitForFunction(() => !window.rugbyStore.getState().liveMatch, null, { timeout: 30000 })
    const kept = await page.evaluate(id => { const f = window.rugbyStore.getState().game.fixtures.find(x => x.id === id); return f && f.played ? `${f.homeScore}-${f.awayScore}` : null }, fxId)
    ok(kept === screenScore, `match ${n}: the career keeps the score the ground showed (${screenScore}, kept ${kept})`)
    ok(saw.pens === 0 || rec.includes('decide'), `match ${n}: each penalty call is noted for a resume (${rec.join(',')})`)
    if (seen.inj && seen.ht && seen.brk && seen.pens) break
  }
  ok(seen.pens > 0 && seen.corner, `kickable penalties stop the match and the call is his (${seen.pens}, the corner taken once)`)
  ok(seen.ht && seen.talk, 'half time: the touchline and the talk')
  ok(seen.sub, 'a replacement made from the squad sheet at half time')
  ok(seen.brk, 'the hour: the touchline, then the final quarter')
  ok(seen.inj, 'an injury stops the match and he names the man')

  // ---- a reload mid-match: played out, landed on Home ----
  await toKickOff(page)
  await page.waitForSelector('[data-m3d]', { timeout: 30000 })
  for (let i = 0; i < 400 && !(await M(page, 'stop')); i++) await page.waitForTimeout(200)
  await page.evaluate(() => window.__match3d.toStop())
  for (let i = 0; i < 6 && await sheet(page).count(); i++) {
    const kind = await sheet(page).getAttribute('data-view')
    if (kind === 'decision') await page.locator('[data-pen="posts"]').click()
    else if (kind === 'squad') { await page.locator('.tl-row[data-bench]:not([disabled])').first().click().catch(() => {}); await page.locator('.tl [data-act="done"]').click().catch(() => {}) }
    else await page.locator('.tl [data-act="go"]').click().catch(() => {})
    await page.waitForTimeout(300)
  }
  await page.waitForTimeout(3000)
  await shot(page, '13-before-reload')
  const before = await page.evaluate(() => { const lm = window.rugbyStore.getState().liveMatch; return { id: lm.fixture.id, h: lm.ctx.home.score, a: lm.ctx.away.score, week: window.rugbyStore.getState().game.week } })
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 })
  await page.waitForFunction(() => { const s = window.rugbyStore?.getState(); return s && s.game && !s.liveMatch && !s.resuming }, null, { timeout: 60000 })
  await page.waitForTimeout(1500)
  await shot(page, '14-after-reload')
  const after = await page.evaluate(id => { const s = window.rugbyStore.getState(); const f = s.game.fixtures.find(x => x.id === id); return { played: !!f?.played, h: f?.homeScore, a: f?.awayScore, screen: s.nav[s.nav.length - 1]?.screen, week: s.game.week } }, before.id)
  ok(after.played && after.h >= before.h && after.a >= before.a, `a reload mid-match plays it out from where it was (${before.h}-${before.a} at the reload, ${after.h}-${after.a} at the whistle)`)
  ok(after.screen === 'home' && after.week === before.week + 1, `and lands on Home with the week turned (${after.screen}, week ${before.week} to ${after.week})`)
  ok(errors.length === 0, `no console errors on the ground${errors.length ? ': ' + errors[0] : ''}`)
  await browser.close()

  // ---- no WebGL: the classic screen ----
  const nogl = await open(['--disable-gpu', '--disable-webgl', '--disable-3d-apis'])
  await newCareer(nogl.page)
  await toKickOff(nogl.page)
  await nogl.page.waitForSelector('.scoreboard', { timeout: 30000 })
  await nogl.page.waitForTimeout(2500)
  await shot(nogl.page, '15-nowebgl')
  ok(await nogl.page.locator('[data-m3d]').count() === 0, 'no WebGL: the 1.9.20 screen, not the ground')
  const moved = await nogl.page.evaluate(() => window.rugbyStore.getState().liveMatch?.cursor ?? 0)
  ok(moved > 0, `and the match plays on it (${moved} lines)`)
  ok(nogl.errors.length === 0, `no console errors without WebGL${nogl.errors.length ? ': ' + nogl.errors[0] : ''}`)
  await nogl.browser.close()
} catch (e) {
  await lastPage?.screenshot({ path: `${SHOTS}fail.png` }).catch(() => {})
  console.log(`FAIL  the walk broke: ${String(e.stack ?? e).slice(0, 400)}`); fails++
}
server.stop?.()
console.log(fails ? `\nLIVE 3D PROBE FAILED (${fails})` : '\nLIVE 3D PROBE PASSED: matches are played on the ground, and the classic screen is there without WebGL')
done(fails)
