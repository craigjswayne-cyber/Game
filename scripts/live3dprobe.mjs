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
// And the 1.9.20 features the ground gained after stage 6 (matchgaps, 6 Dec 2026):
//
//   the room's reactions to the pre-match talk in the stats' place, and Got it
//   a card on the scoreboard under the side's name with the minutes left in the bin
//   penalties conceded either side of the bar, and the momentum needle moving
//   the story so far (and the table as it stood) at a call and at the intervals
//   Match settings: key moments only, the highlight level, large commentary
//   bench brief icons in the squad sheet, the bench under the XV
//   a Test kicked off from the nation preview goes straight to the ground's own
//     walk-out and anthems (no 1.9.20 walk-out sheet first)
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
  await page.click('.action-bar >> text=Confirm'); await page.click('text=/^Start career$/i') // sentence case since 2.0.0
  await page.waitForSelector('.tut-box', { timeout: 15000 }); await page.click('.tut-close .btn')
}
async function toKickOff(page) {
  await toMatchDay(page)
  await page.locator('text=/^Kick off$/i').first().click()
  await page.locator('.talk-modal').waitFor({ timeout: 8000 }); await page.click('.talk-modal .speech-tile >> nth=0'); await page.locator('.talk-heard .btn.gold').click({ timeout: 5000 }).catch(() => {})
  try { await page.locator('text=/^Take the field$/i').waitFor({ timeout: 2500 }); await page.click('text=/^Take the field$/i') } catch { /* straight on */ }
  // the room's reaction to the talk comes after Take the field (release2 talkReact): its Kick Off
  await page.locator('.talk-heard .btn.gold').click({ timeout: 5000 }).catch(() => {})
  // a man hurt last week still on the sheet: the assistant mends it, as the button offers
  if (await page.locator('text=Fix it & take the field').count()) await page.click('text=Fix it & take the field')
  // the room's reaction can still be coming up (an away day, a slow phone): its Kick Off, whenever it shows
  for (let i = 0; i < 40 && !(await page.locator('[data-m3d]').count()); i++) {
    if (await page.locator('.talk-heard .btn.gold').count()) await page.locator('.talk-heard .btn.gold').click({ timeout: 2000 }).catch(() => {})
    await page.waitForTimeout(250)
  }
}
/** the week walked to its match day, where Kick off is offered */
async function toMatchDay(page) {
  for (let tap = 0; tap < 60; tap++) {
    if (await page.locator('text=/^Kick off$/i').count()) break
    // the week's own questions, answered so it can turn
    await page.evaluate(() => { const g = window.rugbyStore.getState().game; for (const n of g.news) n.read = true; for (const q of g.press) q.answered = true })
    // a bid on the desk holds the week until it is answered
    for (const t of ['button:text-is("Reject")', '.continue-btn', 'text=Get On With The Week', 'text=On to the week', 'text=/^Next story$/i', 'text=/^Continue$/i'])
      if (await page.locator(t).count()) { await page.locator(t).first().click({ timeout: 2000 }).catch(() => {}); break }
    await page.waitForTimeout(400)
  }
}
const M = (page, fn) => page.evaluate(f => { const m = window.__match3d; return m ? m[f]() : null }, fn)
const shot = (page, name) => page.screenshot({ path: `${SHOTS}${name}.png` })
const sheet = page => page.locator('.tl:not([hidden])')
const R = (page, fn) => page.evaluate(fn)
/** what the scorebug and the stats panel show now */
const board = page => R(page, () => {
  const r = document.querySelector('[data-m3d]')?.shadowRoot
  const q = s => r?.querySelector(s)
  return {
    cards: [...(r?.querySelectorAll('.sb-card') ?? [])].map(c => c.textContent), pens: [q('.sb-pen.hp b')?.textContent, q('.sb-pen.ap b')?.textContent].map(Number),
    needle: q('.sb-needle')?.style.left ?? '', react: !!q('.match.story-on .st-react:not([hidden]) .sr-head'), reacting: q('.st-react')?.hidden === false,
    mid: q('.sb-mid')?.getBoundingClientRect().height ?? 0, sb: q('.scorebug')?.getBoundingClientRect().height ?? 0,
    // the tense class read in the same frame as the height (the 1.9.21 merge's
    // closer finishes toggle it often enough that a read one call earlier
    // could pair a tense height with a calm label)
    tense: !!q('.scorebug.tense'),
    // the yellow cards the story has told whose ten minutes are not up, read in the same frame
    binned: (() => {
      const lm = window.rugbyStore.getState().liveMatch, at = window.__match3d?.at() ?? 0
      const ev = lm.ctx.events, i = Math.min(at, ev.length) - 1
      if (i < 0 || window.__match3d?.mode() !== 'story') return 0
      const min = ev[i].min, ft = ev.findIndex(e => e.type === 'FT')
      if (ft >= 0 && i >= ft) return 0
      const live = new Map()
      for (let k = 0; k <= i; k++) { const e = ev[k]; if ((e.type === 'YC' || e.type === 'RC') && e.playerId != null) live.set(e.playerId, e.type === 'RC' || e.min + 10 > min) }
      return [...live.values()].filter(Boolean).length
    })(),
  }
})
const shownScore = page => page.evaluate(() => (document.querySelector('[data-m3d]')?.shadowRoot?.querySelector('.sb-score')?.textContent ?? '').replace(/\s/g, '').replace('–', '-'))

/** play one match on the ground through to the full-time review; what it saw */
async function playMatch(page, n, want) {
  const saw = { pens: 0, corner: false, ht: false, talk: false, sub: false, brk: false, inj: false, try: false, tense: false, tunnel: false, ft: false,
    react: false, gotIt: false, card: false, cardMiss: 0, pensShown: false, needles: new Set(), storyAtCall: false, storyShownAtCall: false, storyAtHt: false, table: false,
    briefs: false, benchBelow: null, midH: new Set() }
  await page.waitForSelector('[data-m3d]', { timeout: 30000 })
  ok(await page.locator('.scoreboard').count() === 0, `match ${n}: the ground screen, not the classic one`)
  await page.waitForTimeout(1800)
  if (n === 1) await shot(page, '01-walkout')
  // THE ROOM'S REACTIONS to the pre-match talk, once the walk-out is over
  for (let i = 0; i < 120 && !saw.react; i++) {
    const b = await board(page)
    if (b.react) saw.react = true
    else if (await page.locator('.tl:not([hidden])').count() || await M(page, 'mode') === 'clip') break
    else await page.waitForTimeout(200)
  }
  if (saw.react) {
    if (want.react) { await shot(page, 'm-05-reactions'); want.react = false }
    // pressed from the page: the first moment can come up under the pointer
    await R(page, () => document.querySelector('[data-m3d]').shadowRoot.querySelector('.st-react [data-act="pre-seen"]')?.click())
    saw.gotIt = !(await board(page)).reacting
  }
  // MATCH SETTINGS, the second match: key moments only, extended highlights, large commentary off
  if (want.settings) {
    want.settings = false
    await page.locator('[data-m3d] [data-act="settings"]').click()
    await page.locator('[data-ticker="highlights"]').click()
    await page.locator('[data-hl="extended"]').click()
    await page.locator('.settings-sheet [role="switch"]', { hasText: 'Large commentary' }).click()
    await page.waitForTimeout(300)
    await shot(page, 'm-04-settings')
    saw.settings = await R(page, () => ({
      mode: window.rugbyStore.getState().liveMatch.mode,
      small: document.querySelector('[data-m3d]').classList.contains('small-text'),
      hl: JSON.parse(localStorage.getItem('phase.matchPrefs') ?? '{}').highlights,
    }))
    await page.locator('.settings-sheet button.block').click()
    saw.keyFrom = await M(page, 'clips')
  }
  const t0 = Date.now()
  let lastAt = -1, still = 0, story = 0, missed = 0
  while (Date.now() - t0 < 420000) {
    if (await page.locator('.m3d-ft').count()) { saw.ft = true; break }
    const tl = sheet(page)
    if (await tl.count()) {
      const kind = await tl.getAttribute('data-view')
      if (kind === 'decision') {
        if (!saw.pens && n === 1) await shot(page, '03-penalty')
        // the call no longer tells the story so far (2f, owner 17 Dec): the score line says it;
        // the league table as it stood still comes with it
        saw.storyAtCall = true
        saw.storyShownAtCall ||= await page.locator('.tl [data-story-so-far]').count() > 0
        saw.table ||= await page.locator('.tl [data-as-it-stood]').count() > 0
        if (want.storyCall) { await shot(page, 'm-03-story-call'); want.storyCall = false }
        const choice = !saw.corner ? 'corner' : 'posts'
        await page.locator(`[data-pen="${choice}"]`).click()
        saw.pens++; if (choice === 'corner') saw.corner = true
        continue
      }
      if (kind === 'HT') {
        saw.ht = true
        if (want.ht) await shot(page, `05-halftime`)
        if (await page.locator('.tl [data-story-so-far] .tl-sc').count()) {
          saw.storyAtHt = true
          saw.table ||= await page.locator('.tl [data-as-it-stood]').count() > 0
          if (want.storyHt) { await shot(page, 'm-03-story-halftime'); want.storyHt = false }
          if (want.table && await page.locator('.tl [data-as-it-stood]').count()) { await page.locator('.tl [data-as-it-stood]').scrollIntoViewIfNeeded(); await shot(page, 'm-03-table'); want.table = false }
        }
        await page.locator('[data-talk="calm"]').click()
        saw.talk = await page.locator('[data-talk-reactions], .tl-room, .tl .tl-meta').count() > 0
        if (want.ht) { await page.locator('.tl [data-talk-reactions], .tl-room').first().scrollIntoViewIfNeeded().catch(() => {}); await shot(page, '06-talk') }
        // a replacement from the squad sheet: the first man on the pitch, the first fit man on the bench
        await page.locator('.tl [data-act="squad"]').click()
        await page.locator('.tl-row[data-xv]:not([disabled])').nth(3).click()
        // the bench under the XV, each man with what he was told before kick-off
        saw.briefs = await page.locator('.tl-row[data-bench] .flag.brief').count() > 0
        saw.benchBelow = await R(page, () => {
          const r = document.querySelector('[data-m3d]').shadowRoot
          const xv = [...r.querySelectorAll('.tl-row[data-xv]')].pop()?.getBoundingClientRect(), b = r.querySelector('.tl-row[data-bench]')?.getBoundingClientRect()
          return !!xv && !!b && b.top >= xv.bottom
        })
        if (want.briefs) { await page.locator('.tl-row[data-bench]').first().scrollIntoViewIfNeeded(); await shot(page, 'm-06-bench'); want.briefs = false }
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
    // the scoreboard: a card for every man the story has put in the bin, the pens, the needle
    const b = await board(page)
    saw.midH.add(`${b.tense ? 't' : 'n'}${Math.round(b.mid)}`)
    if (b.pens.some(x => x > 0)) saw.pensShown = true
    if (b.needle) saw.needles.add(b.needle)
    if (b.binned && b.cards.length) { saw.card = true; missed = 0; if (want.card) { await shot(page, 'm-01-card'); want.card = false } }
    // a miss only counts if it is still a miss at the next look (the story moves between frames)
    else if (b.binned && !b.cards.length) { if (++missed === 2) saw.cardMiss++ }
    else missed = 0
    if (want.pens && b.pens.some(x => x > 0) && !st.clip) { await shot(page, 'm-02-pens'); want.pens = false }
    if (st.clip && want.moment) { await page.waitForTimeout(500); await shot(page, '02-moment'); want.moment = false }
    // between the moments the story is skipped on, as the skip puck does. SKIP
    // GOES TO THE NEXT BREAK since 21 Dec (screen.ts, f074fb19) and answers every
    // kickable penalty on the way as the assistant's (posts), so it waits until
    // this match has stopped for one call: pressed earlier, a fast runner skipped
    // every call of every match and the probe read "0 calls" (Gate, 22 Dec)
    if (st.story && !st.tense && saw.pens > 0 && ++story % 3 === 0) await page.evaluate(() => document.querySelector('[data-m3d]')?.shadowRoot?.querySelector('[data-act="speed"]')?.click())
    const at = await M(page, 'at')
    if (at === lastAt) { if (++still > 120) { ok(false, `match ${n}: the story stalled at line ${at} (${await M(page, 'stop')})`); break } } else { still = 0; lastAt = at }
    await page.waitForTimeout(250)
  }
  saw.keySkips = await M(page, 'keySkips')
  saw.kinds = await M(page, 'kinds')
  return saw
}

try {
  // ---- a career on the ground ----
  const { browser, page, errors } = await open(GL)
  await newCareer(page)
  const want = { ht: true, brk: true, inj: true, try: true, tense: true, tunnel: true, moment: true,
    react: true, table: true, storyCall: true, storyHt: true, briefs: true, card: true, pens: true, settings: false }
  const seen = { pens: 0, corner: false, ht: false, talk: false, sub: false, brk: false, inj: false,
    react: false, gotIt: false, card: false, cardMiss: 0, pensShown: false, storyAtCall: false, storyShownAtCall: false, storyAtHt: false, table: false, briefs: false, benchBelow: false }
  const needles = new Set(), mids = new Set()
  for (let n = 1; n <= 4; n++) {
    await toKickOff(page)
    if (n === 2) want.settings = true
    const saw = await playMatch(page, n, want)
    for (const x of saw.needles) needles.add(x)
    for (const x of saw.midH) mids.add(x)
    if (n === 1) ok(saw.keySkips === 0, `match 1, every line: the story tells each line (${saw.keySkips} skips)`)
    if (n === 2) {
      ok(saw.settings?.mode === 'highlights' && saw.settings?.hl === 'extended' && saw.settings?.small, `match settings on the ground: key moments, extended highlights, large commentary off (${JSON.stringify(saw.settings)})`)
      ok(saw.keySkips > 0, `key moments: the story goes straight on past the quiet lines (${saw.keySkips} times)`)
      const late = saw.kinds.slice(saw.keyFrom)
      ok(late.includes('kick'), `extended highlights: kicks at goal come up on the pitch after the switch (${late.join(',')})`)
    }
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
    if (n >= 2 && seen.inj && seen.ht && seen.brk && seen.pens && seen.storyAtCall && seen.table) break
  }
  ok(seen.pens > 0 && seen.corner, `kickable penalties stop the match and the call is his (${seen.pens}, the corner taken once)`)
  ok(seen.ht && seen.talk, 'half time: the touchline and the talk')
  ok(seen.sub, 'a replacement made from the squad sheet at half time')
  ok(seen.brk, 'the hour: the touchline, then the final quarter')
  ok(seen.inj, 'an injury stops the match and he names the man')
  ok(seen.react && seen.gotIt, "the room's verdict on the pre-match talk, one row over the stats (G2, 12 Dec), and Got it clears it")
  ok(seen.card || seen.cardMiss === 0, `a man in the bin is on the scoreboard with his minutes (${seen.card ? 'seen' : 'no card in these matches'}, missed ${seen.cardMiss})`)
  ok(seen.cardMiss === 0, 'no yellow card the story told was missing from the scoreboard')
  ok(seen.pensShown, 'penalties conceded counted either side of the bar')
  ok(needles.size > 2, `the momentum needle moves (${needles.size} places)`)
  ok([...mids].filter(x => x[0] === 'n').length <= 1 && [...mids].filter(x => x[0] === 't').length <= 1, `a card never changes the scorebug's height (clock row ${[...mids].join(',')} px)`)
  ok(seen.storyAtCall && !seen.storyShownAtCall, 'a kickable penalty call, without the story so far (2f, 17 Dec)')
  ok(seen.storyAtHt, 'the story so far (score and scorers) at half time')
  ok(seen.briefs, 'bench brief icons in the squad sheet')
  ok(seen.benchBelow, 'the bench sits under the XV in the squad sheet')

  // ---- a league afternoon after the first round (the first matches are friendlies):
  // the assistant takes the weeks until there is one, so the table can stand at a stoppage
  for (let i = 0; i < 8; i++) {
    await toMatchDay(page)
    const league = await page.evaluate(() => {
      const st = window.rugbyStore.getState(), g = st.game
      const fx = g.fixtures.find(f => !f.played && f.week === g.week && (f.homeId === g.userClubId || f.awayId === g.userClubId))
      const comp = fx && g.comps[fx.compId]
      if (fx && comp?.type === 'league' && comp.id === g.clubs[g.userClubId].leagueId && comp.table.some(r => r.teamId === g.userClubId && r.p > 0)) return true
      for (const n of g.news) n.read = true
      for (const q of g.press) q.answered = true
      g.bids = []
      st.instantResult()
      return false
    })
    if (league) break
    // the assistant's full time, then on to the next week
    await page.waitForTimeout(800)
    for (let k = 0; k < 10 && await page.evaluate(() => !!window.rugbyStore.getState().liveMatch); k++) {
      await page.evaluate(() => window.rugbyStore.getState().finishMatch())
      await page.waitForTimeout(500)
    }
  }
  // ---- a reload mid-match: played out, landed on Home ----
  await toKickOff(page)
  await page.waitForSelector('[data-m3d]', { timeout: 30000 })
  for (let i = 0; i < 400 && !(await M(page, 'stop')); i++) await page.waitForTimeout(200)
  // on to each stoppage in turn until a call or an interval puts the table up (half time always comes)
  let table = false
  for (let round = 0; round < 8 && !table; round++) {
    await page.evaluate(() => window.__match3d.toStop())
    await page.waitForTimeout(500)
    for (let i = 0; i < 6 && await sheet(page).count(); i++) {
      const kind = await sheet(page).getAttribute('data-view')
      if (!table && kind !== 'squad' && await page.locator('.tl [data-as-it-stood]').count()) {
        table = true
        await page.locator('.tl [data-as-it-stood]').scrollIntoViewIfNeeded(); await shot(page, 'm-03-table')
      }
      if (kind === 'decision') await page.locator('[data-pen="posts"]').click()
      else if (kind === 'squad') { await page.locator('.tl-row[data-bench]:not([disabled])').first().click().catch(() => {}); await page.locator('.tl [data-act="done"]').click().catch(() => {}) }
      else await page.locator('.tl [data-act="go"]').click().catch(() => {})
      await page.waitForTimeout(300)
    }
  }
  ok(table, 'the table as it stood at kick-off, at a stoppage of a league afternoon')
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

  // ---- A TEST FROM THE NATION PREVIEW: straight to the ground's own walk-out and anthems ----
  {
    const tb = await open(GL)
    const tp = tb.page
    await tp.goto(`${server.origin}/${Q}`)
    await tp.waitForSelector('text=RUGBY', { timeout: 30000 })
    await tp.click('text=New career'); await tp.click('text=English Premier Division')
    await tp.waitForSelector('.club-tile'); await tp.click('.tile >> text=Leicester')
    await tp.waitForSelector('text=Star player'); await tp.click('.action-bar >> text=Confirm')
    await tp.fill('input[placeholder="e.g. A. Gaffer"]', 'T'); await tp.click('.speech-tile >> text=Forward dominance')
    await tp.click('.action-bar >> text=Confirm'); await tp.click('text=/^Start career$/i') // sentence case since 2.0.0
    await tp.waitForSelector('.tut-box', { timeout: 15000 }); await tp.click('.tut-close .btn')
    // the England job by hand, and the weeks walked to a Test (scripts/testsheet.mjs)
    await tp.evaluate(() => { const g = window.rugbyStore.getState().game; g.natTeam = 'ENG'; g.natConfidence = 60; g.natRecord = { m: 0, w: 0, d: 0, l: 0 }; window.rugbyStore.getState().touch() })
    const tidy = () => tp.evaluate(() => {
      const st = window.rugbyStore.getState(), g = st.game
      g.bids = []
      for (const n of g.news) { n.read = true; n.cleared = true }
      for (const q of g.press) if (!q.answered) q.answered = true
      for (const o of g.offers ?? []) if (o.status === 'pending' && o.forUser) o.status = 'rejected'
      const camp = g.natSquads?.[g.natTeam]
      if (camp && camp.length < 23) for (const p of Object.values(g.players).filter(p => p.nat === g.natTeam && p.clubId && !p.injury && !p.natSquad).sort((a, b) => b.ca - a.ca).slice(0, 23 - camp.length)) { camp.push(p.id); p.natSquad = true }
      st.touch()
    })
    let reached = false
    for (let i = 0; i < 300 && !reached; i++) {
      await tidy()
      reached = await tp.evaluate(() => {
        const st = window.rugbyStore.getState(), g = st.game
        if (g.fixtures.some(f => !f.played && f.week === g.week && (f.homeId === g.natTeam || f.awayId === g.natTeam))) return true
        g.offers = []
        try { st.instantResult() } catch { /* no match this week */ }
        try { st.continueWeek() } catch { /* moved on */ }
        return false
      })
      await tp.waitForTimeout(40)
      for (const t of ['text=On to the week', 'text=/^Next story$/i']) if (await tp.locator(t).count()) { await tp.click(t, { timeout: 3000 }).catch(() => {}); await tp.waitForTimeout(80); break }
    }
    for (const until = Date.now() + 180_000; reached && Date.now() < until;) {
      await tidy()
      if (await tp.locator('text=YOUR TEST XV').count() && await tp.locator('button', { hasText: /Kick off/i }).count()) break
      let moved = false
      for (const t of ['text=On to the week', 'text=/^Next story$/i', 'button:text-is("Reject")', 'text=/^Matchday$/i', 'text=/^Continue$/i', '.continue-btn'])
        if (await tp.locator(t).count()) { await tp.locator(t).first().click({ timeout: 3000 }).catch(() => {}); await tp.waitForTimeout(300); moved = true; break }
      if (!moved) await tp.waitForTimeout(150)
    }
    const onSheet = await tp.locator('text=YOUR TEST XV').count() > 0
    ok(onSheet, 'a Test week with the England job, on the nation preview')
    if (onSheet) {
      await tp.locator('button', { hasText: /Kick off/i }).first().click()
      await tp.locator('.modal button.gold').last().click()
      // straight to the ground: no 1.9.20 walk-out sheet in between
      let sheetSeen = false
      for (let i = 0; i < 60 && !(await tp.locator('[data-m3d]').count()); i++) { if (await tp.locator('.walkout[data-walkout]').count()) sheetSeen = true; await tp.waitForTimeout(150) }
      ok(!sheetSeen, 'no 1.9.20 walk-out sheet before the ground')
      ok(await tp.locator('[data-m3d]').count() > 0, 'the Test opens on the ground')
      let cap = ''
      for (let i = 0; i < 80 && !cap; i++) { cap = await R(tp, () => document.querySelector('[data-m3d]')?.shadowRoot?.querySelector('.wo-cap.in')?.textContent ?? ''); if (!cap) await tp.waitForTimeout(150) }
      if (cap) await shot(tp, 'm-07-test-anthems')
      ok(!!cap, `and the ground's own walk-out plays the anthems (${cap.trim().slice(0, 60)})`)
    }
    ok(tb.errors.length === 0, `no console errors on the Test${tb.errors.length ? ': ' + tb.errors[0] : ''}`)
    await tb.browser.close()
  }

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
