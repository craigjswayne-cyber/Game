// ---- THE MAN YOU SOLD, ON SCREEN (1.8.5) ----
//
// memoryauditprobe holds that a notable man you let go is named before you
// meet him (the team report among them) and that one who decides it is said
// so at full time; this holds
// that the line REACHES THE SCREEN. A career is opened, its second-best man
// is sold (by hand: moved and written into the memory as executeTransfer
// would) to the side it meets first, and then:
//
//   NO OLD BOYS CARD on the match preview (1.9.6, owner: "remove the old
//     boys feature"): no data-former line and no "Old Boys" heading.
//   THE MATCH PLAYS to full time with nothing thrown, and the full-time card
//     does not name him either (no data-former-ft).
//   NO CONSOLE ERRORS along the way.
//
// Run: npm run build && node scripts/formerui.mjs
import { chromium } from 'playwright-core'
import { startPreview, done } from './lib/preview.mjs'
import { writeSync } from 'node:fs'
import { ok, failures } from './lib/probe.mjs'
import { tapPast } from './lib/sheet.mjs'

const say = (s) => writeSync(1, s + '\n')

const server = await startPreview(0, 3000)
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM ?? '/opt/pw-browsers/chromium' })
const page = await browser.newPage({ viewport: { width: 412, height: 915 } })
const errors = []
page.on('pageerror', e => errors.push(String(e)))
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
page.setDefaultTimeout(4000)

try {
  await page.goto(`${server.origin}/`)
  await page.waitForSelector('text=RUGBY', { timeout: 20000 })
  await page.click('text=New Career')
  await page.waitForSelector('text=English Premier Division')
  await page.click('text=English Premier Division')
  await page.waitForSelector('.club-tile')
  await page.click('.tile >> text=Northampton')
  await page.waitForSelector('text=Star player')  // sentence case since 2.0.0
  await page.click('.action-bar >> text=Confirm')
  await page.fill('input[placeholder="e.g. A. Gaffer"]', 'Former Probe')
  await page.click('.speech-tile >> text=Forward dominance')  // sentence case since 2.0.0
  await page.click('.action-bar >> text=Confirm')
  await page.click('text=/^Start career$/i') // sentence case since 2.0.0
  await page.waitForSelector('.tut-box', { timeout: 20000 })
  await page.click('.tut-close .btn')
  await page.waitForSelector('.bottom-nav', { timeout: 20000 })

  // ---- the sale, by hand ----------------------------------------------------
  const sold = await page.evaluate(() => {
    const S = window.rugbyStore.getState(), g = S.game, me = g.clubs[g.userClubId]
    const fx = g.fixtures.filter(f => !f.played && (f.homeId === me.id || f.awayId === me.id) && g.clubs[f.homeId] && g.clubs[f.awayId])
      .sort((a, b) => a.week - b.week)[0]
    const oppId = fx.homeId === me.id ? fx.awayId : fx.homeId
    const opp = g.clubs[oppId]
    const p = me.players.map(id => g.players[id]).filter(x => x && !x.acad && !x.injury).sort((a, b) => b.ca - a.ca)[1]
    me.players = me.players.filter(id => id !== p.id)
    me.tactic.lineup = me.tactic.lineup.map(id => (id === p.id ? null : id))
    if (me.captain === p.id) me.captain = null
    opp.players.push(p.id)
    p.clubId = oppId
    const log = (g.memory ??= { entries: [], next: 1 })
    log.entries.push({
      id: log.next++, season: g.season, week: g.week, kind: 'sold', playerId: p.id, clubId: me.id, sal: 3,
      payload: { name: p.name, from: me.id, to: oppId, buyer: oppId, fee: 1_500_000, caps: p.caps ?? 0, ca: p.ca, a0: p.stats.apps, t0: p.stats.tries, nb: 1 },
    })
    S.touch()
    return { name: p.name, opp: opp.short, week: fx.week }
  })
  say(`  sold ${sold.name} to ${sold.opp}, met in week ${sold.week}`)

  // ---- to the match preview -------------------------------------------------
  await page.click('.bottom-nav button[title="Home"]').catch(() => {})
  await page.waitForSelector('.continue-btn', { timeout: 15000 })
  for (let tap = 0; tap < 40; tap++) {
    if (await page.locator('text=Kick off').count()) break  // sentence case since 2.0.0
    await page.click('.continue-btn', { timeout: 5000 }).catch(() => {})
    await page.waitForTimeout(400)
  }
  ok(await page.locator('text=Kick off').count() > 0, 'Continue walked to the matchday')  // sentence case since 2.0.0
  await page.evaluate(() => window.rugbyStore.getState().go('matchday'))
  await page.waitForTimeout(800)
  // the card is on the preview's briefing tab
  await page.click('text=Briefing').catch(() => {})
  await page.waitForTimeout(500)
  const card = await page.evaluate(() => [...document.querySelectorAll('[data-former]')].map(e => (e.textContent ?? '').trim()))
  for (const c of card) say(`  old boys card: ${c}`)
  if (process.env.DBG) say((await page.evaluate(() => document.body.innerText)).slice(0, 3000))
  ok(card.length === 0, `the preview carries no old boys line (${card.length})`)
  ok(!(await page.evaluate(() => document.body.innerText)).includes('Old Boys'), 'and no Old Boys card')

  // ---- play it ------------------------------------------------------------------
  await page.locator('button:has-text("Kick off")').first().click().catch(() => {})  // sentence case since 2.0.0
  await page.locator('.talk-modal').waitFor({ timeout: 3000 })
    .then(() => page.click('.talk-modal .speech-tile >> text=Calm the nerves')).catch(() => {})
  await page.locator('text="Take the field"').waitFor({ timeout: 2500 })  // sentence case since 2.0.0
    .then(() => page.click('text="Take the field"')).catch(() => {})  // sentence case since 2.0.0
  // selling Pollock left a hole in the XV: the gate offers to repair the sheet
  await page.locator('text="Fix it & take the field"').waitFor({ timeout: 2500 })  // sentence case since 2.0.0
    .then(() => page.click('text="Fix it & take the field"')).catch(() => {})  // sentence case since 2.0.0
  // the room's reaction before kick-off (2.0.0, release2 talkReact)
  await page.locator('.talk-heard .btn.gold').click({ timeout: 4000 }).catch(() => {})
  await page.waitForSelector('.scoreboard', { timeout: 20000 })
  for (let i = 0; i < 200; i++) {
    const s = await page.evaluate(() => {
      const body = document.body.textContent ?? ''
      return {
        ft: !!document.querySelector('.ft-stamp') || body.includes('Continue to results'),  // sentence case since 2.0.0
        call: body.includes('your call from the touchline'),
        interval: /Start second half|Play the final quarter/.test(body),  // sentence case since 2.0.0
      }
    })
    if (s.ft) break
    if (s.call) await page.click('text=Take the points').catch(() => {})  // sentence case since 2.0.0
    else if (s.interval) {
      await tapPast(page, 'text="Start second half"')  // sentence case since 2.0.0
        .catch(() => tapPast(page, 'text="Play the final quarter"').catch(() => {}))  // sentence case since 2.0.0
    } else await page.click('.speed-controls [data-ctl=skip]').catch(() => {})
    await page.waitForTimeout(250)
  }
  const ft = await page.evaluate(() => !!document.querySelector('.ft-stamp') || (document.body.textContent ?? '').includes('Continue to results'))  // sentence case since 2.0.0
  ok(ft, 'the match reached full time')
  const ftLine = await page.evaluate(() => (document.querySelector('[data-former-ft]')?.textContent ?? '').trim())
  if (ftLine) say(`  full time: ${ftLine}`)
  ok(!ftLine, 'the full-time card names no old boy')
  ok(errors.length === 0, `no console errors${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`)
} catch (e) {
  ok(false, `walk threw: ${e}`)
} finally {
  await browser.close()
  server.stop()
}
say(failures() ? `\n${failures()} FAILED` : '\nFORMER UI PASSED')
done(failures())
