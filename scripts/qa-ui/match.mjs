// Before-and-after shots of the 3D match fixes: MIN-1 (bench when play waits on a
// replacement), MIN-3 (penalty call score order), MIN-4 (surname clash).
// node scripts/qa-ui/match.mjs <origin> <tag> [w h] [maxMatches]
// The user's XV are all renamed "<first> Smith" so any two scorers or cards clash.
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
const [origin, tag, W = '412', H = '915', MAXM = '4'] = process.argv.slice(2)
const OUT = `/home/claude/shared/audit-ui-shots/${tag}`
mkdirSync(OUT, { recursive: true })
const size = `${W}x${H}`
const GL = ['--renderer-process-limit=1', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: GL })
const page = await browser.newPage({ viewport: { width: +W, height: +H }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })
const errors = []
page.on('pageerror', e => errors.push(String(e).slice(0, 300)))
await page.addInitScript(() => { localStorage.setItem('rm-lite', '1') })
const S = fn => `(() => { const r = document.querySelector('[data-m3d]')?.shadowRoot; if (!r) return null; ${fn} })()`
const got = { pen: false, wait: false, ht: false, ft: false }
const shot = async name => { await page.waitForTimeout(400); await page.screenshot({ path: `${OUT}/${name}-${size}.png` }); console.log('shot', name) }
await page.goto(`${origin}/?match=3d&m3dspeed=4`)
await page.waitForFunction(() => !!window.rugbyStore, null, { timeout: 90000 })
await page.waitForTimeout(1200)
await page.evaluate(() => window.rugbyStore.getState().start('leicester', 'UI Audit'))
await page.waitForTimeout(800)
if (await page.locator('.tut-close .btn').count()) await page.click('.tut-close .btn').catch(() => {})
const prep = () => page.evaluate(() => {
  const g = window.rugbyStore.getState().game
  for (const id of g.clubs[g.userClubId].players) {
    const p = g.players[id]
    p.name = `${p.name.split(' ')[0]} Smith`
    p.rust = Math.max(1, p.rust ?? 0)  // no knocks: a man hurt goes off (screenshot set-up only)
  }
})
async function toKickOff() {
  for (let tap = 0; tap < 120; tap++) {
    if (await page.locator('text=/^Kick off$/i').count()) break
    await page.evaluate(() => { const g = window.rugbyStore.getState().game; for (const n of g.news) n.read = true; for (const q of g.press ?? []) q.answered = true })
    for (const t of ['button:text-is("Reject")', '.continue-btn', 'text=Get On With The Week', 'text=On to the week', 'text=/^Next story$/i', 'text=/^Continue$/i'])
      if (await page.locator(t).count()) { await page.locator(t).first().click({ timeout: 2000 }).catch(() => {}); break }
    await page.waitForTimeout(400)
  }
  await prep()
  await page.locator('text=/^Kick off$/i').first().click()
  await page.locator('.talk-modal').waitFor({ timeout: 10000 }); await page.click('.talk-modal .speech-tile >> nth=0'); await page.locator('.talk-heard .btn.gold').click({ timeout: 1500 }).catch(() => {})
  try { await page.locator('text=/^Take the field$/i').waitFor({ timeout: 2500 }); await page.click('text=/^Take the field$/i') } catch { /* straight on */ }
  if (await page.locator('text=Fix it & take the field').count()) await page.click('text=Fix it & take the field')
}
const sheet = () => page.evaluate(S(`const h = r.querySelector('.tl'); if (!h || h.hidden) return null
  return { view: h.dataset.view, text: h.innerText.slice(0, 400), wait: /pick (his|her) replacement from the bench/i.test(h.innerText), scroll: h.scrollTop,
    bench: (() => { const b = r.querySelector('.tl-bench') ?? [...r.querySelectorAll('.tl-col')][1]; if (!b) return null; const bb = b.getBoundingClientRect(), hb = h.getBoundingClientRect(); return { top: Math.round(bb.top), sheetTop: Math.round(hb.top), sheetBottom: Math.round(hb.bottom), vh: innerHeight } })() }`))
const clickIn = sel => page.evaluate(S(`const b = [...r.querySelectorAll(${JSON.stringify(sel)})].find(x => !x.disabled); if (b) { b.click(); return true } return false`))
for (let m = 0; m < +MAXM && !(got.pen && got.wait && got.ht); m++) {
  await toKickOff()
  await page.waitForSelector('[data-m3d]', { timeout: 90000 })
  for (let i = 0; i < 240; i++) { if (await page.evaluate(() => window.__match3d?.mode() === 'story' && !window.__match3d.busy())) break; await page.waitForTimeout(250) }
  for (let step = 0; step < 80; step++) {
    const facts = await page.evaluate(() => ({ at: window.__match3d?.at(), len: window.__match3d?.length() }))
    if (facts.at == null) break
    let s = await sheet()
    if (!s) { await page.evaluate(() => window.__match3d.toStop()); await page.waitForTimeout(900); s = await sheet() }
    if (!s) {
      if (await page.locator('.score-card').count()) { if (!got.ft) { await shot('match-ft'); got.ft = true } break }
      await page.waitForTimeout(300); continue
    }
    if (s.view === 'decision') {
      // the score order shows only when the manager's side is away (QA MIN-3)
      const away = await page.evaluate(() => { const f = window.__match3d.facts(); return f.awayId === window.rugbyStore.getState().game.userClubId })
      if (!got.pen && away) { await shot('match-pen-away'); got.pen = true }
      await clickIn('[data-pen=posts]'); await page.waitForTimeout(500); continue
    }
    if (s.view === 'squad') {
      if (s.wait && !got.wait) { await page.waitForTimeout(500); s = await sheet(); console.log('WAIT SHEET', JSON.stringify({ scroll: s.scroll, bench: s.bench })); await shot('match-injwait'); got.wait = true }
      for (let k = 0; k < 6; k++) {
        if (await clickIn('[data-act=done]')) break
        if (!(await clickIn('[data-bench]'))) await clickIn('[data-xv]')
        await page.waitForTimeout(250)
      }
      await page.waitForTimeout(500); continue
    }
    // half time, the hour: the board
    if ((s.view === 'HT' || s.view === 'BRK') && !got.ht) { await shot('match-' + s.view.toLowerCase()); got.ht = true }
    await clickIn('[data-act=go]'); await page.waitForTimeout(600)
  }
  // to the next week
  for (let k = 0; k < 20 && await page.locator('[data-m3d]').count(); k++) {
    for (const t of ['text=/^Continue to results$/i', 'text=/^Continue$/i', 'text=/^Done$/i', '.continue-btn']) if (await page.locator(t).count()) { await page.locator(t).first().click({ timeout: 2000 }).catch(() => {}); break }
    await page.waitForTimeout(700)
  }
  console.log(`match ${m + 1}: ${JSON.stringify(got)}`)
}
console.log('page errors', errors.length, errors.slice(0, 3))
await browser.close()
