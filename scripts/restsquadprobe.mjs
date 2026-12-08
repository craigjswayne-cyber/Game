// Probe: the 1.9.18 team sheet in a real browser.
//
// A player's feedback, 1 Dec 2026: "it would be cool if all the players in the
// match day squad is listed below the playing 23 in order of position to swop
// out with". Not visible to a node probe, so this opens the game at phone sizes and asks the page:
//
//   1. Is the rest of the squad under the 23, shut until it is asked for and
//      then in position order, with nobody from the 23 in it?
//   2. Do two taps move a man: a name then a shirt, and a shirt then a name?
//   3. A sale agreed and waiting on the window is said on the player's own
//      page and nowhere on the sheet (owner, 1 Dec: "Sold should just be in
//      their profile not on the XV page").
//   4. Do three tired starters bring up the one line that says why?
//   5. Nothing wider than the screen at 412 and 360.
//
// Screenshots go to $SHOTS (default: /tmp/restsquadprobe) to be looked at.
//
// Run: npm run build && node scripts/restsquadprobe.mjs
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
import { startPreview } from './lib/preview.mjs'
import { ok, done } from './lib/probe.mjs'

const SHOTS = process.env.SHOTS ?? '/tmp/restsquadprobe'
mkdirSync(SHOTS, { recursive: true })
const ORDER = ['LP', 'HK', 'TP', 'LK', 'FL', 'N8', 'SH', 'FH', 'CE', 'WG', 'FB']

const server = await startPreview(0, 3000)
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM ?? '/opt/pw-browsers/chromium' })

for (const width of [412, 360]) {
  const page = await browser.newPage({ viewport: { width, height: 915 } })
  page.setDefaultTimeout(8000)
  await page.addInitScript(() => { localStorage.setItem('rm-night', '1'); localStorage.setItem('rm-lang', 'en') })
  await page.goto(`${server.origin}/`)
  await page.waitForSelector('text=RUGBY', { timeout: 20000 })
  await page.evaluate(() => window.rugbyStore.getState().start('northampton', 'Rest Probe'))
  await page.waitForTimeout(700)
  await page.locator('.tut-close .btn').click({ timeout: 4000 }).catch(() => {})
  await page.evaluate(() => window.rugbyStore.getState().go('squad'))
  await page.waitForSelector('[data-rest-toggle]')
  // shut until asked for: one line and a count, then the list
  ok(await page.locator('[data-rest-squad] .tl-row[data-rest]').count() === 0, `${width}: the list is shut until it is asked for`)
  await page.locator('[data-rest-toggle]').click()
  await page.waitForSelector('[data-rest-squad] .tl-row[data-rest]')

  const state = () => page.evaluate(() => {
    const g = window.rugbyStore.getState().game
    const c = g.clubs[g.userClubId]
    return { lineup: c.tactic.lineup, pos: Object.fromEntries(c.players.map(id => [id, g.players[id].pos])) }
  })
  const restIds = () => page.$$eval('[data-rest-squad] .tl-row[data-rest]', rows => rows.map(r => Number(r.getAttribute('data-rest'))))

  let s = await state()
  let rest = await restIds()
  ok(rest.length > 0, `${width}: the rest of the squad is listed (${rest.length} names)`)
  ok(rest.every(id => !s.lineup.includes(id)), `${width}: nobody from the 23 is on it`)
  // forwards then backs, each run in position order (two tables, read in turn)
  const idx = rest.map(id => ORDER.indexOf(s.pos[id]))
  ok(idx.every((v, i) => i === 0 || v >= idx[i - 1]), `${width}: in position order`)
  await page.locator('[data-rest-squad]').scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${SHOTS}/rest-${width}.png` })

  // a name, then a shirt
  const tappable = await page.$$eval('[data-rest-squad] .tl-row[data-rest]:not(.off)', rows => rows.map(r => Number(r.getAttribute('data-rest'))))
  const incoming = tappable[0]
  const out = s.lineup[0]
  await page.locator(`[data-rest-squad] .tl-row[data-rest="${incoming}"]`).click()
  ok(await page.locator(`[data-rest-squad] .tl-row[data-rest="${incoming}"].held`).count() === 1, `${width}: a tapped name is held`)
  await page.locator('[data-tl-slot] .tl-main').first().click()
  s = await state(); rest = await restIds()
  ok(s.lineup[0] === incoming, `${width}: name then shirt puts him in the 1 shirt`)
  ok(rest.includes(out) && !rest.includes(incoming), `${width}: the man he replaced is on the rest list, and he is off it`)

  // a shirt, then a name
  await page.locator('[data-tl-slot] .tl-main').first().click()
  await page.locator(`[data-rest-squad] .tl-row[data-rest="${out}"]`).click()
  s = await state()
  ok(s.lineup[0] === out, `${width}: shirt then name puts the first man back`)

  // sold and waiting on the window; and three tired starters
  await page.evaluate(() => {
    const st = window.rugbyStore.getState()
    const g = st.game
    const c = g.clubs[g.userClubId]
    const other = Object.keys(g.clubs).find(id => id !== g.userClubId)
    g.pendingDeals = [{ id: 999999, kind: 'sell', playerId: c.tactic.lineup[1], clubId: other, myClubId: g.userClubId, fee: 100000, season: g.season, week: g.week }]
    for (const id of c.tactic.lineup.slice(2, 6)) g.players[id].cond = 40
    st.touch()
  })
  await page.waitForTimeout(200)
  ok(await page.locator('[data-sold]').count() === 0, `${width}: an agreed sale puts no mark on the team sheet`)
  ok(await page.locator('[data-tired-hint]').count() === 1, `${width}: the tired line shows with four tired starters`)
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  ok(wide <= 0, `${width}: nothing wider than the screen (${wide}px over)`)
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.locator('.xv-split').first().scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${SHOTS}/sheet-${width}.png` })
  await page.close()
}

await browser.close()
await server.stop?.()
done('REST SQUAD PROBE', 'the rest of the squad sits under the 23 and swaps in two taps', { exit: true })
