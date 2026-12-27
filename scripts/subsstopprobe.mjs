// ---- NO BENCH IN OPEN PLAY, BY ANY ROUTE (2.0.0, QA E3) ----
//
// Craig, 15 Dec 22:35: "Substitutions should wait for a stoppage in play. You
// shouldn't be able to make a sub while the pitch is shown" (release2
// subsAtStoppage). QA found the assistant's note about a tiring man opened the
// bench at once on the 3D screen, mid-phase (touchline.ts called openSquad
// directly). Now every way in goes through the same ask (screen.ts squadTap).
//
// Walked on the step3 build, 390x844, touch, the squad's condition set low so a
// man tires early:
//   A. 3D: the Squad puck in open play is an ask, never the bench
//   B. 3D: the tired-player note in open play is an ask, never the bench; the
//      bench then opens only on a line that stops the game
//   C. classic: the Squad button in open play waits too
// A tap at a dead ball may open the bench at once (that is the rule), so each
// check reads the last line told before judging.
//
// 2.0.3: this is the rule with release2 subsQueued OFF. With it on (the build
// default) the bench opens at once: scripts/subsqueueprobe.mjs. To run this one,
// set subsQueued false in the step3 preset for the build.
//
// Run: VITE_RELEASE2=step3 npx vite build && node scripts/subsstopprobe.mjs
//      (ORIGIN=http://localhost:PORT to use a server already up)
import { chromium } from 'playwright-core'
import { startPreview, done } from './lib/preview.mjs'

const server = process.env.ORIGIN ? { origin: process.env.ORIGIN, stop() {} } : await startPreview(0, 2500)
let fails = 0
const ok = (c, m) => { console.log(`${c ? '  ok  ' : 'FAIL  '}${m}`); if (!c) fails++ }
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--renderer-process-limit=1', '--disable-dev-shm-usage']
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM ?? '/opt/pw-browsers/chromium', args: GL })
const errors = []
// the lines that stop the game, exactly as game/stoppage.ts reads them (for the classic screen;
// the 3D screen is asked directly, window.__match3d.dead and stopLine)
const STOP_TYPES = new Set(['TRY', 'CON', 'PEN', 'DG', 'YC', 'RC', 'INJ', 'HT', 'BRK', 'FT'])
const STOP_FX = new Set(['SCRUM', 'LINEOUT', 'TMO', 'MISS', 'NOTRY'])
const STOP_KEY = /^comm\.(pen|off_|fk_|kickTouch|outFull|subComesOn|injury|hia|tmo|scrum|lineout|yc|rc|halfTime|hourMark|fullTime)/
const isStop = e => !!e && (STOP_TYPES.has(e.type) || STOP_FX.has(e.fx) || STOP_KEY.test(e.k ?? ''))

async function career(page, club, name) {
  await page.waitForSelector('text=RUGBY', { timeout: 90000 })
  await page.evaluate(([c, n]) => window.rugbyStore.getState().start(c, n), [club, name])
  await page.waitForTimeout(800)
  if (await page.locator('.tut-close .btn').count()) await page.click('.tut-close .btn').catch(() => {})
  // a tired squad, so the assistant's note comes early
  await page.evaluate(() => { const g = window.rugbyStore.getState().game; for (const id of g.clubs[g.userClubId].players) g.players[id].cond = 52 })
}
async function toKickOff(page) {
  for (let tap = 0; tap < 90; tap++) {
    if (await page.locator('text=/^Kick off$/i').count()) break
    await page.evaluate(() => { const g = window.rugbyStore.getState().game; for (const n of g.news) n.read = true; for (const q of g.press ?? []) q.answered = true })
    for (const t of ['button:text-is("Reject")', '.continue-btn', 'text=Get On With The Week', 'text=On to the week', 'text=/^Next story$/i', 'text=/^Continue$/i'])
      if (await page.locator(t).count()) { await page.locator(t).first().click({ timeout: 2000 }).catch(() => {}); break }
    await page.waitForTimeout(400)
  }
  await page.locator('text=/^Kick off$/i').first().click()
  await page.locator('.talk-modal').waitFor({ timeout: 10000 }); await page.click('.talk-modal .speech-tile >> nth=0'); await page.locator('.talk-heard .btn.gold').click({ timeout: 1500 }).catch(() => {})
  try { await page.locator('text=/^Take the field$/i').waitFor({ timeout: 2500 }); await page.click('text=/^Take the field$/i') } catch { /* straight on */ }
  if (await page.locator('text=Fix it & take the field').count()) await page.click('text=Fix it & take the field')
  // the room's reaction to the talk (release2 talkReact) waits for its Kick off, whenever it shows
  for (let i = 0; i < 40 && !(await page.locator('[data-m3d], [data-ctl="squad"]').count()); i++) {
    if (await page.locator('.talk-heard .btn.gold').count()) await page.locator('.talk-heard .btn.gold').click({ timeout: 2000 }).catch(() => {})
    await page.waitForTimeout(250)
  }
}
const S = fn => `(() => { const r = document.querySelector('[data-m3d]')?.shadowRoot; if (!r) return null; ${fn} })()`

async function threeD() {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  await page.addInitScript(() => { localStorage.setItem('rm-lite', '1') })
  page.on('pageerror', e => errors.push('3d: ' + String(e).slice(0, 200)))
  await page.goto(`${server.origin}/?match=3d&m3dspeed=4`)
  await career(page, 'leicester', 'Subs Stop')
  await toKickOff(page)
  await page.waitForSelector('[data-m3d]', { timeout: 90000 })
  for (let i = 0; i < 240; i++) { if (await page.evaluate(() => window.__match3d?.mode() === 'story' && !window.__match3d.busy())) break; await page.waitForTimeout(250) }
  const events = () => page.evaluate(() => window.__match3d.facts().events)
  const state = () => page.evaluate(S(`const m = r.querySelector('.match'); const p = r.querySelector('[data-act=squad]'); return { open: m.classList.contains('tl-open'), asked: p.classList.contains('asked'), at: window.__match3d.at(), len: window.__match3d.length(), mode: window.__match3d.mode(), nudge: !(r.querySelector('.tl-nudge')?.hidden ?? true) }`))
  const closeSheet = async () => {
    for (let k = 0; k < 6; k++) {
      const r = await page.evaluate(S(`const tk = r.querySelector('[data-talk="calm"]'); if (tk) tk.click(); const pen = r.querySelector('[data-pen=posts]'); if (pen) { pen.click(); return 'closed' } const go = r.querySelector('.tl [data-act=go]'); if (go && !go.disabled) { go.click(); return 'closed' } const b = r.querySelector('[data-act=done]'); if (!b) return 'none'; if (!b.disabled) { b.click(); return 'closed' }
        const bench = [...r.querySelectorAll('[data-bench]')].find(x => !x.disabled); if (bench) { bench.click(); return 'bench' }
        const xv = [...r.querySelectorAll('[data-xv]')].find(x => !x.disabled); if (xv) { xv.click(); return 'xv' } return 'stuck'`))
      if (r === 'closed' || r === 'none' || r === 'stuck') return r
      await page.waitForTimeout(200)
    }
  }
  /** a tap made, read what followed it: in open play an ask, then the bench at a stoppage */
  async function judge(label, tap) {
    for (let i = 0; i < 80; i++) { const s = await state(); if (!s.open && s.mode === 'story' && !s.asked) break; if (s.open) await closeSheet(); await page.waitForTimeout(200) }
    const s0 = await state()
    if (s0.asked || s0.open) return false
    // read the ball's state and tap in the same turn of the page, so the story cannot move between
    const dead = await tap()
    await page.waitForTimeout(250)
    const s1 = await state()
    const ev1 = await events()
    if (s1.open) {
      const last = ev1[s1.at - 1]
      // (or the ask, made in open play, met a stoppage in the quarter-second since)
      ok(dead || (s1.at > s0.at && await page.evaluate(i => window.__match3d.stopLine(i), s1.at - 1)), `${label}: the bench opened at once only at a dead ball (line ${s1.at}: ${last?.min}' ${last?.type} ${last?.k})`)
      await closeSheet()
      return true
    }
    ok(s1.asked, `${label}: in open play (line ${s1.at}: ${ev1[s1.at - 1]?.k}) it is an ask and the match plays on`)
    const t0 = Date.now()
    let s2 = s1
    while (Date.now() - t0 < 120000) { s2 = await state(); if (s2.open) break; await page.waitForTimeout(150) }
    if (!s2.open) { ok(false, `${label}: the bench never opened after the ask (asked=${s2.asked} at ${s2.at}/${s2.len})`); return true }
    const ev2 = await events()
    const last = ev2[s2.at - 1]
    // the engine plays no further once a line that stops the game is told; the story tells
    // what was already played, then the bench opens: a stoppage between the ask and the bench
    const stopped = await page.evaluate(([a, b]) => { for (let i = Math.max(0, a - 1); i < b; i++) if (window.__match3d.stopLine(i)) return true; return false }, [s1.at, s2.at])
    ok(stopped, `${label}: the bench opened only after a line that stops the game (line ${s2.at}: ${last?.min}' ${last?.type} ${last?.k})`)
    await closeSheet()
    return true
  }
  // A. the puck, twice
  let n = 0
  for (let r = 0; r < 6 && n < 2; r++) if (await judge(`3D Squad puck ${n + 1}`, () => page.evaluate(S(`const d = window.__match3d.dead(); r.querySelector('[data-act=squad]').click(); return d`)))) n++
  ok(n >= 1, `the Squad puck was tried in play (${n})`)
  // B. the tired-player note
  let tried = 0
  const t1 = Date.now()
  while (tried < 2 && Date.now() - t1 < 300000) {
    const s = await state()
    if (s.open) { await closeSheet(); await page.waitForTimeout(200); continue }
    if (s.len > 0 && s.at >= s.len && (await events()).some(e => e.type === 'FT')) break
    if (s.nudge && s.mode === 'story' && !s.asked) {
      if (await judge(`3D tired-player note ${tried + 1}`, () => page.evaluate(S(`const d = window.__match3d.dead(); r.querySelector('.tl-nudge').click(); return d`)))) tried++
      continue
    }
    await page.waitForTimeout(150)
  }
  ok(tried >= 1, `the assistant's tired-player note showed in play and was tapped (${tried})`)
  await page.close()
}

async function classic() {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  page.on('pageerror', e => errors.push('classic: ' + String(e).slice(0, 200)))
  await page.goto(`${server.origin}/?match=classic`)
  await career(page, 'bath', 'Subs Classic')
  await toKickOff(page)
  await page.waitForSelector('[data-ctl="squad"]', { timeout: 90000 })
  const cs = () => page.evaluate(() => {
    const b = document.querySelector('[data-ctl="squad"]')
    const lm = window.rugbyStore.getState().liveMatch
    const c = lm?.cursor ?? 0, e = lm?.ctx.events[c - 1]
    return { wait: b?.hasAttribute('data-wait') ?? false, sheet: !!document.querySelector('.sheet-head'), cursor: c, last: e && { min: e.min, type: e.type, k: e.k, fx: e.fx } }
  })
  await page.locator('[data-ctl="play"], button[aria-label*="Play" i]').first().click().catch(() => {})
  let judged = 0
  for (let round = 0; round < 10 && judged < 2; round++) {
    await page.waitForTimeout(1500)
    // a kickable penalty waits for the manager: take the points, so the ticker runs on
    await page.evaluate(() => { const st = window.rugbyStore.getState(); if (st.liveMatch?.ctx.decision) st.decide('posts'); const lm = window.rugbyStore.getState().liveMatch; if (lm && !lm.playing && !lm.done) document.querySelector('[data-ctl="play"]')?.click() })
    await page.waitForTimeout(1200)
    const s0 = await cs()
    if (s0.sheet || s0.wait) { await page.keyboard.press('Escape').catch(() => {}); continue }
    const dead = isStop(s0.last)
    await page.click('[data-ctl="squad"]')
    const s1 = await cs()
    // at a dead ball (Live.tsx stopNow) the sheet opens at once: that is the rule, noted
    if (s1.sheet) { console.log(`  note  classic ${round}: the sheet opened at once (last line ${s1.last?.k}, read as a stoppage: ${dead})`); await page.keyboard.press('Escape'); continue }
    ok(s1.wait, `classic ${round}: in open play the Squad button waits (${s1.last?.k})`)
    const t0 = Date.now()
    let s2 = s1
    while (Date.now() - t0 < 120000) { s2 = await cs(); if (s2.sheet) break; await page.waitForTimeout(200) }
    if (!s2.sheet) { ok(false, `classic ${round}: the sheet never opened after the ask`); continue }
    const told = await page.evaluate(([a, b]) => window.rugbyStore.getState().liveMatch.ctx.events.slice(Math.max(0, a - 1), b).map(e => ({ type: e.type, k: e.k, fx: e.fx })), [s1.cursor, s2.cursor])
    ok(told.some(isStop), `classic ${round}: the sheet opened only after a line that stops the game (${s2.last?.min}' ${s2.last?.type} ${s2.last?.k})`)
    await page.keyboard.press('Escape').catch(() => {})
    await page.locator('.modal button', { hasText: /back|close|done/i }).first().click({ timeout: 1500 }).catch(() => {})
    judged++
  }
  ok(judged >= 1, `the classic Squad button was tried in play (${judged})`)
  await page.close()
}

try {
  if (!process.env.NO3D) await threeD().catch(e => { fails++; console.log('FAIL  3D threw ' + (e?.message ?? e)) })
  if (!process.env.NOCLASSIC) await classic().catch(e => { fails++; console.log('FAIL  classic threw ' + (e?.message ?? e)) })
  ok(errors.length === 0, `no page errors (${errors.slice(0, 3).join(' | ')})`)
} finally {
  await browser.close(); server.stop()
  console.log(fails ? `SUBS AT A STOPPAGE FAILED (${fails})` : 'SUBS AT A STOPPAGE PASSED: no bench in open play, by the puck, the note or the classic button')
  done(fails)
}
