// O1 check: an imported 1.9.21 career played on a week, the next match kicked
// off straight after the week turns (or after a pause), the page reloaded
// mid-match. Does the career come back at the week it was on?
// node scripts/qa-ui/o1reload.mjs <origin> [fast=1]
import { chromium } from 'playwright-core'
const [origin, FAST = '1'] = process.argv.slice(2)
const SAVE = process.env.SAVE ?? '/tmp/qa-ux/s121-leicester.json'
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--disable-dev-shm-usage'] })
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'en-GB' })
await ctx.addInitScript(() => localStorage.setItem('phase.matchPrefs', JSON.stringify({ screen: 'classic' })))
const page = await ctx.newPage()
const errors = []
page.on('pageerror', e => errors.push(String(e).slice(0, 200)))
await page.goto(`${origin}/?match=classic`)
await page.waitForFunction(() => !!window.rugbyStore, null, { timeout: 60000 })
await page.waitForTimeout(1500)
await page.evaluate(() => window.rugbyStore.getState().start('bath', 'Holder'))
await page.waitForTimeout(800)
await page.evaluate(() => window.rugbyStore.getState().go('saves'))
await page.waitForSelector('input[type=file]', { state: 'attached', timeout: 10000 })
await page.setInputFiles('input[type=file]', SAVE)
await page.waitForFunction(() => window.rugbyStore.getState().saveSlot === 'imported', null, { timeout: 60000 })
await page.waitForTimeout(2500)
const st = () => page.evaluate(() => { const s = window.rugbyStore.getState(); return { w: s.game.week, day: s.game.day, live: !!s.liveMatch, rec: !!s.matchRec, slot: s.saveSlot } })
const disk = () => page.evaluate(() => new Promise(res => {
  const r = indexedDB.open('rugby-manager'); r.onerror = () => res('no db')
  r.onsuccess = () => { const tx = r.result.transaction(['saves'], 'readonly'); const out = {}
    const m = tx.objectStore('saves').get('imported::meta'); m.onsuccess = () => { out.meta = m.result && `wk${m.result.week} day${m.result.day}` }
    const l = tx.objectStore('saves').get('imported::live'); l.onsuccess = () => { out.live = l.result && `wk${l.result.week} tick${l.result.tick}` }
    tx.oncomplete = () => res(out) }
}))
const kick = async () => {
  await page.locator('text=/^Kick off$/i').first().click()
  await page.locator('.talk-modal .speech-tile').first().click({ timeout: 5000 }).catch(() => {})
  await page.locator('text=/^Take the field$/i').click({ timeout: 2500 }).catch(() => {})
  await page.locator('text=Fix it & take the field').click({ timeout: 1000 }).catch(() => {})
  await page.waitForFunction(() => !!window.rugbyStore.getState().liveMatch, null, { timeout: 10000 })
}
/** play the live match out through the store, then Continue to results */
const playOut = () => page.evaluate(async () => {
  const S = window.rugbyStore
  for (let i = 0; i < 20000; i++) {
    const s = S.getState(), lm = s.liveMatch
    if (!lm) break
    const c = lm.ctx
    if (lm.cursor >= c.events.length && c.seg === 3 && !c.decision) { s.finishMatch(); await new Promise(r => setTimeout(r, 400)); continue }
    if (c.decision) { s.decide('posts'); continue }
    if (c.injWait?.length) { s.injuryPick(c.injWait[0].hurtId, null); continue }
    if (c.awaiting) { s.startSecondHalf(); continue }
    if (!lm.playing) S.setState(x => ({ liveMatch: { ...x.liveMatch, playing: true } }))
    s.advanceLive()
    if (i % 200 === 0) await new Promise(r => setTimeout(r, 0))
  }
  return !S.getState().liveMatch
})
/** the match run to its whistle, Continue to results not pressed (BACK) */
const playOutNoFinish = () => page.evaluate(async () => {
  const S = window.rugbyStore
  for (let i = 0; i < 20000; i++) {
    const s = S.getState(), lm = s.liveMatch
    if (!lm) break
    const c = lm.ctx
    if (lm.cursor >= c.events.length && c.seg === 3 && !c.decision) break
    if (c.decision) { s.decide('posts'); continue }
    if (c.injWait?.length) { s.injuryPick(c.injWait[0].hurtId, null); continue }
    if (c.awaiting) { s.startSecondHalf(); continue }
    if (!lm.playing) S.setState(x => ({ liveMatch: { ...x.liveMatch, playing: true } }))
    s.advanceLive()
    if (i % 200 === 0) await new Promise(r => setTimeout(r, 0))
  }
})
const w0 = (await st()).w
console.log('imported', JSON.stringify(await st()), JSON.stringify(await disk()))
let phase = 'first', kicked = null
for (let i = 0; i < 300 && !kicked; i++) {
  await page.evaluate(() => { const g = window.rugbyStore.getState().game; for (const n of g.news) n.read = true; for (const q of g.press ?? []) q.answered = true })
  await page.locator('.tut-close .btn').first().click({ timeout: 200 }).catch(() => {})
  const s = await st()
  if (await page.locator('text=/^Kick off$/i').count()) {
    if (phase === 'first' && (process.env.LEAVE || process.env.BACK)) {
      await kick(); await page.waitForTimeout(3000)
      // LEAVE: the store's go('home'), as the edge harness did; BACK: the phone's Back button (history)
      if (process.env.BACK) { await playOutNoFinish(); await page.goBack(); await page.waitForTimeout(800); await page.locator('.tut-close .btn').first().click({ timeout: 300 }).catch(() => {}) }
      else await page.evaluate(() => window.rugbyStore.getState().go('home'))
      await page.waitForTimeout(800)
      console.log('left the live match for Home', JSON.stringify(await st()), 'nav', await page.evaluate(() => JSON.stringify(window.rugbyStore.getState().nav.map(n => n.screen))), 'continue label', await page.locator('.continue-btn').first().innerText().catch(() => 'none'))
      for (let k = 0; k < 25; k++) { await page.locator('.continue-btn').first().click({ timeout: 1500 }).catch(() => {}); await page.waitForTimeout(400); await page.evaluate(() => { const g = window.rugbyStore.getState().game; for (const n of g.news) n.read = true; for (const q of g.press ?? []) q.answered = true }) }
      console.log('after 25 Continue taps', JSON.stringify(await st()), JSON.stringify(await disk()), 'screen', await page.evaluate(() => window.rugbyStore.getState().nav.at(-1)?.screen))
      if (process.env.BACK) {
        const btn = page.locator('button', { hasText: /results/i }).first()
        console.log('full-time button on screen:', await btn.count() ? await btn.innerText() : 'none')
        if (await btn.count()) await btn.click(); else await page.evaluate(() => window.rugbyStore.getState().finishMatch())
        await page.waitForTimeout(4000)
        console.log('after full time settled', JSON.stringify(await st()), JSON.stringify(await disk()))
      }
      await page.reload(); await page.waitForFunction(() => !!window.rugbyStore?.getState().game, null, { timeout: 60000 }); await page.waitForTimeout(6000)
      console.log('after reload', JSON.stringify(await st()))
      await browser.close(); process.exit(0)
    }
    if (phase === 'first' && process.env.SKIP) {
      // the edge harness's way through a classic match, logged tap by tap
      await kick(); await page.waitForTimeout(1500)
      let last = ''
      for (let k = 0; k < 60; k++) {
        if (!(await page.evaluate(() => !!window.rugbyStore.getState().liveMatch))) break
        const did = []
        if (await page.locator('[data-ctl="skip"]').count()) { await page.locator('[data-ctl="skip"]').click({ timeout: 1000 }).catch(() => {}); did.push('skip') }
        const mb = page.locator('.modal .btn, .sheet-top ~ * .btn').last()
        if (await mb.count()) { did.push('modal:' + (await mb.innerText().catch(() => '?')).slice(0, 30)); await mb.click({ timeout: 500 }).catch(() => {}) }
        for (const t of ['text=/^Continue$/i', 'text=/Second half/i', 'text=/^Done$/i', 'text=/Back to the match/i', 'text=/^Finish$/i', 'text=/Leave/i'])
          if (await page.locator(t).count()) { did.push(t + ':' + (await page.locator(t).first().innerText().catch(() => '?')).slice(0, 30)); await page.locator(t).first().click({ timeout: 1000 }).catch(() => {}); break }
        await page.waitForTimeout(500)
        const now = JSON.stringify(await st())
        if (now !== last || k % 10 === 0) console.log('  skip', k, did.join(' | '), now)
        last = now
      }
      console.log('first match (edge way)', JSON.stringify(await st()), JSON.stringify(await disk()))
      phase = 'next'; continue
    }
    if (phase === 'first') {
      await kick(); const done = await playOut()
      await page.waitForTimeout(3500)
      console.log('first match played out', done, JSON.stringify(await st()), JSON.stringify(await disk()))
      phase = 'next'; continue
    }
    if (FAST !== '1') await page.waitForTimeout(4000)
    console.log('before kick-off', JSON.stringify(s), JSON.stringify(await disk()))
    await kick(); await page.waitForTimeout(2500)
    kicked = await st()
    break
  }
  let clicked = false
  for (const t of ['button:text-is("Reject")', '.continue-btn', 'text=Get On With The Week', 'text=On to the week', 'text=/^Next story$/i', 'text=/^Continue$/i', 'text=/Start the season/i'])
    if (await page.locator(t).count()) { clicked = t + ':' + (await page.locator(t).first().innerText().catch(() => '?')).slice(0, 24); await page.locator(t).first().click({ timeout: 2000 }).catch(() => {}); break }
  if (!clicked) { clicked = 'go(home)'; await page.evaluate(() => window.rugbyStore.getState().go('home')) }
  await page.waitForTimeout(250)
  if (process.env.TRACE) { const n = JSON.stringify(await st()); const scr = await page.evaluate(() => window.rugbyStore.getState().nav.at(-1)?.screen); console.log('  step', i, clicked, scr, n) }
}
console.log('kicked off', JSON.stringify(kicked), 'disk', JSON.stringify(await disk()))
const pre = await page.evaluate(async () => { const s = window.rugbyStore.getState(); const r = await s.persistNow(); return { r, wk: s.game.week, live: !!s.liveMatch } })
console.log('persistNow mid-match', JSON.stringify(pre))
await page.reload(); await page.waitForFunction(() => !!window.rugbyStore?.getState().game, null, { timeout: 60000 }); await page.waitForTimeout(6000)
const after = await page.evaluate(() => { const s = window.rugbyStore.getState(); const g = s.game; const fx = g.fixtures.filter(f => (f.homeId === g.userClubId || f.awayId === g.userClubId) && f.played).map(f => f.week); return { w: g.week, slot: s.saveSlot, lastPlayedWeek: Math.max(...fx) } })
console.log('after reload', JSON.stringify(after))
const verdict = after && kicked ? (after.w >= kicked.w ? `OK: kicked off in week ${kicked.w}, came back at week ${after.w} with week ${after.lastPlayedWeek} played` : `REPRODUCED: kicked off in week ${kicked.w}, came back at week ${after.w}`) : 'inconclusive'
console.log('O1', verdict, '| page errors', errors.length, errors.slice(0, 2))
await browser.close()
