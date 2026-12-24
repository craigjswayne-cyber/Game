// Probe: the 1.8.1 screens and saves pass (technical manual, tester notes for
// sections 1 and 10, and the UI sweep).
//
// One assertion per fix, each written against the thing a tester saw:
//
//   a screen that changes the career through touch() marks it for saving, so
//     the change is on the disk without waiting for the next Continue
//   a story read in the inbox stays read after a reload
//   nothing is written to the career slot while a match is half played
//   the Matchday game plan cannot be applied twice by leaving and coming back
//   another club's page wears that club's name, not "Club"
//   the World rankings movement column is not a stripe of lone dots
//   Continue says Offers when a bid is what it will open
//   the Country badge counts what the hold counts, and the squad label has
//     one arrow, not two
//   the Store route with no till lands on Home, not on an empty page
//   a till with no advert bridge locks no skin behind a product it never sells
//   a file that is shaped like a save but has nothing to play is refused on
//     import, the same as on load
//   the title screen's Load Career list asks before it deletes a career
//   a match left mid-play is still going when the game reopens, and says so
//     (1.8.2, tester note 1.4: no more closing the game on a losing match)
//
// and the four the owner added for 1.8.1:
//
//   the Discord link is off the title screen, at the foot of Home and on the
//     manager's menu under Main Menu, a plain link opened in a new tab
//   the pre-match choice no longer promises "every minute"
//   the goal kickers are two rows that open a sheet, like the leadership card
//   the About page's contact mail opens with the game's name as its subject
//
// Run: npm run build && node scripts/screensave.mjs
import { chromium } from 'playwright-core'
import { done, startPreview } from './lib/preview.mjs'

const server = await startPreview(0, 3000)
let fails = 0
const ok = (c, what) => { console.log(`${c ? '  ok  ' : 'FAIL  '}${what}`); if (!c) fails++ }
const say = s => console.log(s)

const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM ?? '/opt/pw-browsers/chromium' })
// bypassCSP: onDisk() reads a save with new Function, which the page's CSP
// (no unsafe-eval, 1.9.1) refuses. The rest of the browser list runs under it.

async function career(page, club = 'Leicester') {
  await page.goto(`${server.origin}/`)
  await page.waitForSelector('text=RUGBY', { timeout: 15000 })
  await page.click('text=New Career')
  await page.click('text=English Premier Division')
  await page.waitForSelector('.club-tile')
  await page.click(`.tile >> text=${club}`)
  await page.waitForSelector('text=Star player')  // sentence case since 2.0.0
  await page.click('.action-bar >> text=Confirm')
  await page.fill('input[placeholder="e.g. A. Gaffer"]', 'Save Tester')
  await page.click('.speech-tile >> text=Forward dominance')  // sentence case since 2.0.0
  await page.click('.action-bar >> text=Confirm')
  await page.click('text=/^Start career$/i') // sentence case since 2.0.0
  await page.waitForSelector('.tut-box', { timeout: 15000 })
  await page.click('.tut-close .btn')
  await page.waitForSelector('.bottom-nav', { timeout: 15000 })
  await page.waitForTimeout(1200)
}
const stats = page => page.evaluate(() => ({ ...window.rugbySaveStats }))
/** What is actually on the disk for the open slot, read straight from IndexedDB. */
const onDisk = (page, pick) => page.evaluate(async (pick) => {
  const slot = window.rugbyStore.getState().saveSlot
  const db = await new Promise((res, rej) => { const r = indexedDB.open('rugby-manager'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error) })
  const rec = await new Promise((res, rej) => { const q = db.transaction('saves').objectStore('saves').get(slot); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error) })
  db.close()
  // eslint-disable-next-line no-new-func
  return rec ? new Function('s', `return (${pick})(s)`)(rec.state) : null
}, pick.toString())
const go = (page, screen, param) => page.evaluate(([s, p]) => window.rugbyStore.getState().go(s, p), [screen, param])

try {
  const page = await browser.newPage({ viewport: { width: 412, height: 915 }, bypassCSP: true })
  const errors = []
  page.on('pageerror', e => errors.push(String(e).slice(0, 200)))
  await career(page)

  say('\n--- the Discord link, in the game rather than on the title')
  {
    const home = page.locator('.content a.home-community')
    ok(await home.count() === 1, 'the foot of Home carries the Discord link')
    ok(await home.getAttribute('href') === 'https://discord.gg/kJg5NdsRnq' && await home.getAttribute('target') === '_blank'
      && /noopener/.test(await home.getAttribute('rel') ?? ''), 'a plain link to the invite, opened in a new tab')
    ok(await home.locator('svg').count() === 1 && /Join us on Discord/.test(await home.innerText()), 'with an icon and the words, no emoji')
    await page.click('.bottom-nav button[data-group="more"]')
    await page.waitForSelector('.submenu')
    const rows = await page.locator('.submenu .submenu-item').evaluateAll(els => els.map(e => ({ tag: e.tagName, text: e.textContent.trim(), href: e.getAttribute('href') })))
    const i = rows.findIndex(r => /Discord/.test(r.text))
    ok(i > 0 && rows[i].tag === 'A' && rows[i].href === 'https://discord.gg/kJg5NdsRnq', `the manager's menu has it as a link (${rows[i]?.tag} ${rows[i]?.href})`)
    ok(i > 0 && /Main menu/i.test(rows[i - 1].text), `directly under ${rows[i - 1]?.text}`)
    // the 2.0.0 More sheet is wide: close it with Escape, not a tap beside it
    await page.keyboard.press('Escape')
    await page.waitForSelector('.submenu-veil', { state: 'detached' })
  }

  say('\n--- the goal kickers open a sheet')
  {
    // the kickers are on Tactics, Set Piece, Kicking again (2.0.0; the Team
    // screen's leadership card had them from 11 Dec 2026)
    await go(page, 'tactics')
    await page.waitForSelector('.tab-bar')
    await page.locator('.tab-bar button').nth(1).click()
    await page.locator('[data-sp-sub="kicking"]').click()
    await page.waitForSelector('button.kick-btn')
    const btns = page.locator('button.kick-btn')
    ok(await btns.count() === 2, `two kicker rows (${await btns.count()})`)
    ok(await page.locator('.card:has(button.kick-btn) select').count() === 0, 'and no dropdowns left in the card')
    await btns.nth(1).click()
    await page.waitForSelector('.lead-sheet', { timeout: 3000 })
    const second = await page.locator('.lead-sheet tbody tr').nth(1)
    const name = (await second.locator('td.name').textContent()).trim()
    const before = await stats(page)
    await second.click()
    await page.waitForTimeout(250)
    ok(await page.locator('.lead-sheet').count() === 0, 'a tap on a name closes the sheet')
    ok((await btns.nth(1).innerText()).includes(name), `and the second kicker row now names ${name}`)
    ok((await stats(page)).marks > before.marks, 'and the choice is marked for saving')
    await page.evaluate(() => window.rugbyStore.getState().home())
  }

  say('\n--- the About contact mail has a subject')
  {
    await go(page, 'about')
    await page.waitForTimeout(300)
    const mails = await page.locator('.content a[href^="mailto:"]').evaluateAll(els => els.map(e => e.getAttribute('href')))
    ok(mails.length > 0 && mails.every(h => h === 'mailto:info@fwdsandbcks.com?subject=PHASE%3A%20Rugby%20Manager'), `About's mail link opens with "PHASE: Rugby Manager" (${mails.join(' ')})`)
    await page.evaluate(() => window.rugbyStore.getState().home())
  }

  say('\n--- touch() marks the save')
  await go(page, 'training')
  await page.waitForTimeout(300)
  const was = await page.evaluate(() => window.rugbyStore.getState().game.training)
  const before = await stats(page)
  const pick = page.locator('.club-pick:not(.sel)').first()
  const picked = (await pick.locator('.cname').textContent()).trim()
  await pick.click()
  const now = await page.evaluate(() => window.rugbyStore.getState().game.training)
  ok(now !== was, `the training focus changed on screen (${was} to ${now}, "${picked}")`)
  const mid = await stats(page)
  ok(mid.marks > before.marks, `and the tap marked the save (${mid.marks - before.marks} mark)`)
  // the queue writes 600ms after the last mark and then waits for an idle
  // moment, two seconds at most (1.9.1): give a busy runner the whole window
  for (let t = 0; t < 60 && (await stats(page)).writes <= before.writes; t++) await page.waitForTimeout(100)
  ok((await stats(page)).writes > before.writes, 'and the queue wrote it')
  ok(await onDisk(page, s => s.training) === now, 'the new focus is on the disk without a Continue')
  // the phone's way out: change it again and leave at once
  const second = page.locator('.club-pick:not(.sel)').first()
  await second.click()
  const now2 = await page.evaluate(() => window.rugbyStore.getState().game.training)
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')))
  await page.waitForTimeout(1200)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(5000)
  ok(await page.evaluate(() => window.rugbyStore.getState().game?.training) === now2,
    'a change made just before pagehide survives the reload')

  say('\n--- a story read stays read')
  const story = await page.evaluate(() => {
    const st = window.rugbyStore.getState()
    const n = st.game.news.find(x => !x.read && !x.cleared)
    if (!n) return null
    st.openInbox()
    return st.game.news.find(x => x.id === window.rugbyStore.getState().inboxId)?.id ?? null
  })
  ok(story != null, `the inbox opened an unread story (${story})`)
  await page.waitForTimeout(1500)
  ok(await onDisk(page, `s => s.news.find(n => n.id === ${story})?.read`) === true, 'and it is marked read on the disk')

  say('\n--- another club wears its own name')
  const other = await page.evaluate(() => {
    const st = window.rugbyStore.getState()
    const c = Object.values(st.game.clubs).find(c => c.id !== st.game.userClubId && c.leagueId === st.game.clubs[st.game.userClubId].leagueId)
    return { id: c.id, name: c.name }
  })
  await go(page, 'club', other.id)
  await page.waitForTimeout(300)
  const h1 = (await page.locator('.masthead h1').textContent()).trim()
  ok(h1 === other.name, `the masthead reads "${h1}" (${other.name})`)
  await go(page, 'club')
  await page.waitForTimeout(200)
  ok((await page.locator('.masthead h1').textContent()).trim() === 'Club information', 'your own club keeps its title') // sentence case since 2.0.0 // the masthead now matches the Hub menu's word (page audit, 21 Dec)

  say('\n--- the World rankings movement column')
  // the snapshot the arrows compare against, as season.ts republishes it:
  // stage one with a few players moved so both the still and the moving show
  await page.evaluate(() => {
    const st = window.rugbyStore.getState()
    const g = st.game
    const now = Object.values(g.players).filter(p => p.clubId).sort((a, b) => b.value - a.value).slice(0, 60).map(p => p.id)
    const prev = [...now]
    ;[prev[2], prev[7]] = [prev[7], prev[2]]
    g.agency = { ...(g.agency ?? {}), seniors: prev, kids: g.agency?.kids ?? [], at: { season: g.season, week: g.week } }
    st.go('agency')
  })
  await page.waitForTimeout(400)
  const cells = await page.locator('.dtable.ranks tbody tr td:nth-child(2)').allTextContents()
  const dots = cells.filter(c => c.trim() === '·').length
  const shaped = cells.every(c => /^([▲▼]\d+|★)?$/.test(c.trim()))
  ok(cells.length > 10 && dots === 0, `no lone dots down the column (${dots} of ${cells.length})`)
  ok(shaped, `each mark says how far, or is blank (${JSON.stringify(cells.slice(0, 10))})`)

  say('\n--- Continue names the offer it is holding for')
  await page.evaluate(() => {
    const st = window.rugbyStore.getState()
    const g = st.game
    const pid = g.clubs[g.userClubId].players[3]
    const from = Object.keys(g.clubs).find(id => id !== g.userClubId)
    g.offers.push({ id: g.nextId++, playerId: pid, fromClubId: from, toClubId: g.userClubId, fee: 250000, week: g.week, forUser: true, status: 'pending' })
    st.touch()
    st.go('home')
  })
  await page.waitForTimeout(300)
  const label = (await page.locator('.continue-btn').textContent()).trim()
  ok(/^Offers/.test(label), `the button reads "${label}"`)
  await page.click('.continue-btn')
  await page.waitForTimeout(400)
  ok(await page.evaluate(() => { const n = window.rugbyStore.getState().nav; return n[n.length - 1].screen }) === 'offers',
    'and a tap opens Offers, as it says')
  await page.evaluate(() => { const g = window.rugbyStore.getState().game; for (const o of g.offers) o.status = 'rejected'; window.rugbyStore.getState().home() })

  say('\n--- the Store route with no till')
  await go(page, 'supporter')
  await page.waitForTimeout(300)
  const store = await page.evaluate(() => ({ text: document.querySelector('.content')?.innerText.trim().length ?? 0, h1: document.querySelector('.masthead h1')?.textContent }))
  ok(store.text > 80 && store.h1 !== 'Support the game', `lands on Home, not a titled empty page (${store.text} chars, "${store.h1}")`)
  await page.evaluate(() => window.rugbyStore.getState().home())

  say('\n--- the game plan, applied once')
  for (let tap = 0; tap < 10; tap++) {
    if (await page.locator('text="Kick off"').count()) break  // sentence case since 2.0.0
    await page.click('.continue-btn', { timeout: 5000 }).catch(() => {})
    await page.waitForTimeout(450)
  }
  const onMd = await page.locator('text="Kick off"').count() > 0  // sentence case since 2.0.0
  ok(onMd, 'Continue walks to the match day')
  const brief = page.locator('.tab-bar button', { hasText: 'Brief' })
  if (await brief.count()) await brief.first().click()
  await page.waitForTimeout(300)
  const apply = page.locator('button', { hasText: 'Apply the plan' })
  if (await apply.count()) {
    const dials = () => page.evaluate(() => { const g = window.rugbyStore.getState().game; const t = g.clubs[g.userClubId].tactic; return [t.style, t.tempo, t.kicking, t.aggression].join(',') })
    await apply.first().click()
    await page.waitForTimeout(200)
    const once = await dials()
    await page.evaluate(() => window.rugbyStore.getState().go('squad'))
    await page.waitForTimeout(200)
    await page.evaluate(() => window.rugbyStore.getState().back())
    await page.waitForTimeout(300)
    if (await brief.count()) await brief.first().click()
    await page.waitForTimeout(200)
    const again = page.locator('button', { hasText: 'Plan applied' })
    ok(await again.count() > 0 && await again.first().isDisabled(), 'back on Matchday the plan still reads applied, and the button is shut')
    ok(await dials() === once, `the dials did not move a second time (${once})`)
  } else {
    ok(true, 'no game plan this week to apply (nothing to stack)')
  }

  say('\n--- nothing written mid-match')
  await page.click('text="Kick off"')  // sentence case since 2.0.0
  await page.locator('.talk-modal').waitFor({ timeout: 5000 })
  {
    const modal = await page.locator('.talk-modal').innerText()
    ok(!/every minute|ruck by ruck/i.test(modal) && /Full commentary/.test(modal),
      'the pre-match choice says "Full commentary" and promises no minute-by-minute watching')
  }
  await page.click('.talk-modal .speech-tile >> nth=0'); await page.locator('.talk-heard .btn.gold').click({ timeout: 1500 }).catch(() => {})
  try { await page.locator('text="Take the field"').waitFor({ timeout: 2500 }); await page.click('text="Take the field"'); await page.locator('.talk-heard .btn.gold').click({ timeout: 1500 }).catch(() => {}) } catch { /* clean sheet */ }  // sentence case since 2.0.0
  await page.waitForSelector('.scoreboard', { timeout: 20000 })
  await page.waitForTimeout(3000)
  const inMatch = await stats(page)
  await page.evaluate(() => window.rugbyStore.getState().touch())
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')))
  await page.waitForTimeout(1500)
  const after = await stats(page)
  ok(after.writes === inMatch.writes, `a touch and a pagehide mid-match wrote nothing to the career slot (${after.writes - inMatch.writes})`)
  ok(await onDisk(page, s => !!s) === true, 'and the slot still holds a career')

  say('\n--- the title screen asks before deleting')
  await page.evaluate(() => window.rugbyStore.getState().toTitle())
  await page.waitForSelector('text=Load Career', { timeout: 10000 })
  ok(await page.locator('.title-screen a[href*="discord"]').count() === 0, 'the title screen no longer carries the Discord link')
  await page.click('text=Load Career')
  await page.waitForTimeout(300)
  const cross = page.locator('.title-screen .btn.danger').first()
  const count0 = await page.locator('.title-screen .btn.danger').count()
  await cross.click()
  await page.waitForTimeout(400)
  const still = await page.evaluate(async () => {
    const db = await new Promise(r => { const q = indexedDB.open('rugby-manager'); q.onsuccess = () => r(q.result) })
    const keys = await new Promise(r => { const q = db.transaction('saves').objectStore('saves').getAllKeys(); q.onsuccess = () => r(q.result) })
    db.close()
    return keys.filter(k => !String(k).includes('::')).length
  })
  ok(count0 > 0 && still >= 1, `one tap on the cross deleted nothing (${still} saved)`)
  ok(await page.locator('[data-sv-yes]').count() === 1, 'and it now asks on its own sheet')
  // the second half of a double tap lands on a sheet that is still deaf (B-12)
  await page.click('[data-sv-no]')
  await page.waitForTimeout(300)
  await cross.click()
  await page.locator('[data-sv-yes]').click()
  ok(await page.locator('[data-sv-yes]').count() === 1, 'a tap on Delete the instant it opens does nothing')
  await page.waitForTimeout(500)
  await page.click('[data-sv-no]')
  ok(await page.locator('[data-sv-yes]').count() === 0, 'and Cancel puts it away')

  // 1.8.2, tester note 1.4: closing the game on a losing match and reopening
  // it threw the match away and offered it again. The match left running
  // above, from the title screen, is the one to find when the game reopens.
  // 1.8.16 changed the answer on purpose: the unfinished match is PLAYED OUT
  // on load ("Match v X unfinished: it plays out when you load") rather than
  // resumed on its scoreboard, and reloadprobe holds that in the suite. What
  // this still holds is the tester's complaint: the match is neither thrown
  // away nor offered again (the title said so, and the career lands past it).
  say('\n--- a match left mid-play is finished when the game reopens, not offered again')
  await page.evaluate(() => sessionStorage.clear())
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.continue-tile', { timeout: 15000 })
  await page.waitForTimeout(600)
  const tile = (await page.locator('.continue-tile').innerText()).replace(/\s+/g, ' ')
  ok(/Match v \S.* unfinished: it plays out when you load/.test(tile), `the title's Continue tile says so ("${tile.slice(0, 90)}")`)
  await page.click('.continue-tile')
  await page.waitForSelector('.bottom-nav', { timeout: 30000 })
  await page.waitForTimeout(800)
  const end = await page.evaluate(() => { const st = window.rugbyStore.getState(); return { live: !!st.liveMatch, rec: !!st.matchRec, top: st.nav.at(-1)?.screen } })
  ok(!end.live && !end.rec, `the match was played out on load, nothing left half-played (${JSON.stringify(end)})`)
  ok(await page.locator('text="Kick off"').count() === 0, 'no Kick off: the match is not offered a second time')  // sentence case since 2.0.0

  ok(errors.length === 0, `no page errors (${errors.join(' | ')})`)
  await page.close()

  say('\n--- a save shaped file with nothing to play is refused on import')
  {
    const p2 = await browser.newPage({ viewport: { width: 412, height: 915 }, bypassCSP: true })
    await career(p2, 'Bath')
    await p2.evaluate(() => window.rugbyStore.getState().go('saves'))
    await p2.waitForTimeout(400)
    const junk = JSON.stringify({ clubs: { X: { id: 'X' } }, players: { 1: { id: 1 } }, userClubId: 'ZZZ', week: 3, comps: {} })
    await p2.setInputFiles('input[type=file]', { name: 'junk.json', mimeType: 'application/json', buffer: Buffer.from(junk) })
    // WAIT FOR THE WORDS, NOT THE CLOCK (22 Dec): the file is read and checked
    // asynchronously, and a fixed 800ms flaked under load on plain v2.0-lite
    await p2.locator('.content', { hasText: /not a PHASE: Rugby Manager save/ }).waitFor({ timeout: 15000 }).catch(() => {})
    const txt = await p2.locator('.content').innerText()
    ok(/not a PHASE: Rugby Manager save/.test(txt), 'the import says it is not a save')
    const slots = await p2.evaluate(async () => {
      const db = await new Promise(r => { const q = indexedDB.open('rugby-manager'); q.onsuccess = () => r(q.result) })
      const keys = await new Promise(r => { const q = db.transaction('saves').objectStore('saves').getAllKeys(); q.onsuccess = () => r(q.result) })
      db.close()
      return keys
    })
    ok(!slots.includes('imported'), `and nothing was written to a slot (${JSON.stringify(slots)})`)
    ok(await p2.evaluate(() => window.rugbyStore.getState().game.userClubId) !== 'ZZZ', 'and the career on screen is still the real one')

    say('\n--- the Country badge and the hold agree')
    const staged = await p2.evaluate(() => {
      const st = window.rugbyStore.getState()
      const g = st.game
      g.natTeam = 'SCO'
      const intl = g.fixtures.filter(f => ['aut', 'sn'].includes(f.compId))
      if (!intl.length) return null
      g.week = Math.min(...intl.map(f => f.week))
      const scots = Object.values(g.players).filter(p => p.nat === 'SCO' && p.clubId && !p.injury && !p.onLoan).sort((a, b) => b.ca - a.ca).slice(0, 20)
      g.natSquads.SCO = scots.map(p => p.id)
      for (const p of scots) p.natSquad = true
      st.go('home')
      st.touch()
      return scots.length
    })
    await p2.waitForTimeout(400)
    if (staged == null) ok(true, 'no Test window this season to stage (skipped)')
    else {
      const badge = (await p2.locator('.bottom-nav button[title="Country"] .dot').textContent().catch(() => '')).trim()
      const cont = (await p2.locator('.continue-btn').textContent()).trim()
      const owed = /Name (\d+) more/.exec(cont)?.[1]
      ok(owed != null && badge === owed, `the badge says ${badge}, the button asks for ${owed} more ("${cont}")`)
      ok(!/▸/.test(cont), `the squad label carries no arrow since 1.9.2 ("${cont}")`)
    }
    await p2.close()
  }

  say('\n--- a till with no advert bridge locks no skin')
  {
    const p3 = await browser.newPage({ viewport: { width: 412, height: 915 }, bypassCSP: true })
    await p3.addInitScript(() => {
      globalThis.rmBilling = {
        details: async (sku) => ({ sku }), buy: async () => 'cancelled', owned: async () => [], consume: async () => {},
      }
    })
    await career(p3, 'Sale')
    await p3.evaluate(() => window.rugbyStore.getState().go('settings'))
    await p3.waitForTimeout(400)
    const txt = await p3.locator('.content').innerText()
    ok(!/\bPRO\b/.test(txt) && !/Get the other three/i.test(txt), 'no PRO marks and no door to a Store that cannot sell them')
    await p3.evaluate(() => window.rugbyStore.getState().go('supporter'))
    await p3.waitForTimeout(400)
    ok((await p3.locator('.masthead h1').textContent()).trim() === 'Support the game' && /Support the game/.test(await p3.locator('.content').innerText()),
      'and with a till the Store itself still opens')
    await p3.close()
  }
} catch (e) {
  console.error(`FAIL  stopped early: ${e.message.split('\n')[0]}`)
  fails++
}
await browser.close()
server.stop()
console.log(fails ? `\nSCREENSAVE FAILED (${fails})` : '\nSCREENSAVE PASSED: what the screens change is saved, and they say what they hold')
done(fails)
