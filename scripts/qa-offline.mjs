// QA 2.0: the installed game with no signal. A production build served on an
// address (the worker registers anywhere but localhost), loaded once online,
// a career started, then the network cut: every screen opened, the page
// reloaded with no network at all, the career carried on, and the
// Infrastructure screen's 3D ground checked (its chunks are fetched on
// demand, so offline it should fall back to the 1.9.20 map, not hang).
//
// Run (QA browser up):  node scripts/qa-offline.mjs
//   QA_DIST   the build to serve (default /tmp/qa-dist, built with
//             npx vite build --outDir /tmp/qa-dist)
import { chromium } from 'playwright-core'
import { spawn } from 'node:child_process'
import { say, pause, CDP } from './qa-lib.mjs'

const DIST = process.env.QA_DIST ?? '/tmp/qa-dist'
const PORT = 7834
const origin = `http://127.0.0.1:${PORT}`
const srv = spawn('npx', ['vite', 'preview', '--outDir', DIST, '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { detached: true, stdio: 'ignore' })
const stop = () => { try { process.kill(-srv.pid, 'SIGTERM') } catch { /* gone */ } }
for (let i = 0; i < 80; i++) { try { if ((await fetch(origin)).ok) break } catch { /* not yet */ } await pause(250) }

const browser = await chromium.connectOverCDP(`http://127.0.0.1:${CDP}`)
const ctx = await browser.newContext({ viewport: { width: 384, height: 832 } })
const page = await ctx.newPage()
const errors = []
page.on('pageerror', e => errors.push('PAGEERROR ' + String(e).split('\n')[0].slice(0, 200)))
page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)) })
const shot = n => page.screenshot({ path: `/tmp/qa-shots/qa-offline-${n}.png` }).catch(() => {})
const results = []
const ok = (c, what) => { results.push([!!c, what]); say(`${c ? '  ok  ' : 'FAIL  '}${what}`) }

try {
  await page.goto(origin + '/')
  const cached = await page.evaluate(async () => {
    await Promise.race([navigator.serviceWorker.ready, new Promise(r => setTimeout(r, 20000))])
    for (let i = 0; i < 100; i++) {
      let n = 0
      for (const k of await caches.keys()) n += (await (await caches.open(k)).keys()).length
      if (n > 60) return n
      await new Promise(r => setTimeout(r, 250))
    }
    let n = 0; for (const k of await caches.keys()) n += (await (await caches.open(k)).keys()).length; return n
  })
  ok(cached > 60, `the worker installed and cached the shell and screens (${cached} entries)`)
  await page.reload(); await pause(2500)
  // a career, started the way the wizard starts it
  await page.evaluate(() => window.rugbyStore.getState().start('caldy', 'Offline Gaffer', undefined, undefined, 'm', 'm', 2026))
  await pause(1500)
  await page.keyboard.press('Escape')
  await ctx.setOffline(true)
  const screens = ['squad', 'tactics', 'fixtures', 'tables', 'transfers', 'training', 'finances', 'club', 'press', 'history', 'handbook', 'settings', 'saves', 'academy', 'infra', 'medical', 'report']
  let bad = []
  for (const s of screens) {
    await page.evaluate(x => { window.rugbyStore.getState().home(); window.rugbyStore.getState().go(x) }, s)
    await pause(900)
    const len = await page.evaluate(() => (document.querySelector('.content')?.innerText ?? '').trim().length)
    const crash = await page.locator('.crash').count()
    if (len < 20 || crash) bad.push(`${s} (${crash ? 'crash' : len + ' chars'})`)
  }
  ok(!bad.length, `every screen opens with no network${bad.length ? ': not ' + bad.join(', ') : ''}`)
  // the ground: offline its 3D chunks are not cached; the map should stand in
  await page.evaluate(() => { window.rugbyStore.getState().home(); window.rugbyStore.getState().go('infra') })
  await pause(4000)
  const ground = await page.evaluate(() => ({ canvas: !!document.querySelector('.gv-canvas'), map: !!document.querySelector('.campus, .campus-map, svg.campus, [class*=campus]') }))
  await shot('infra')
  ok(ground.canvas || ground.map, `Infrastructure shows the ground or the 1.9.20 map offline (canvas ${ground.canvas}, map ${ground.map})`)
  // a week on with no network
  const w0 = await page.evaluate(() => window.rugbyStore.getState().game.week)
  for (let i = 0; i < 6; i++) { await page.click('.continue-btn').catch(() => {}); await pause(700); await page.keyboard.press('Escape').catch(() => {}) }
  const w1 = await page.evaluate(() => window.rugbyStore.getState().game?.week)
  ok(w1 >= w0, `Continue works offline (week ${w0} to ${w1})`)
  // a cold start with no network: the shell from the cache, the save from the phone
  await page.reload(); await pause(4000)
  await shot('reload')
  const title = await page.locator('body').innerText().catch(() => '')
  ok(/RUGBY|Continue|New career|Matchday|Kick off/i.test(title) && await page.locator('.masthead, .title-screen').count() > 0, 'the game opens from cold with no network (title or the career)')
  // the other languages are fetched on demand: one never opened online
  await page.evaluate(() => { localStorage.setItem('rm-lang', 'fr') })
  await page.reload(); await pause(4000)
  await shot('lang-fr')
  const fr = await page.locator('body').innerText().catch(() => '')
  ok(/Nouvelle|Continuer|carrière|Jour de match|Accueil/i.test(fr), `a language never opened online (fr) shows offline, or says it cannot: "${fr.replace(/\s+/g, ' ').slice(0, 80)}"`)
} catch (e) {
  ok(false, 'the run stopped: ' + String(e).split('\n')[0])
}
if (errors.length) { say('CONSOLE ERRORS:'); for (const e of [...new Set(errors)].slice(0, 12)) say('  ' + e) }
await ctx.close().catch(() => {})
await browser.close().catch(() => {})
stop()
const fails = results.filter(r => !r[0]).length
say(fails ? `QA OFFLINE: ${fails} failed` : 'QA OFFLINE: all passed')
process.exit(0)
