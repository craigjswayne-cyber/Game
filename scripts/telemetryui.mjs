// ---- THE TEAM SHEET AS TELEMETRY, AND HOME WITH ONE THING ON TOP (1.9.0) ----
//
// Two screens changed shape in 1.9.0 and neither is on any other probe's path
// in the form it now has, so this drives both in a real browser at 412x915:
//
//   HOME: the decisions and the next match on top, then one plain list.
//     A question waiting is answered right there, with exactly the press
//     room's effect, and the next match carries its words (competition and
//     ground, hook, stakes, the run) as quiet lines, never chips.
//
//   THE MATCH MENU'S FIRST PANEL: all 23 of the manager's men in one table,
//     every row on the screen without scrolling AND the scoreboard still in
//     view above it; an energy bar on every row with a width from 0 to 100;
//     the 2px rule between the XV and the bench; a man the store puts in the
//     bin is flagged on his row; the opposition's 23 one tap away.
//
// It also saves the pictures the release notes describe, under
// shots/telemetry/: the panel in night and day and Home, at 412px.
//
// A match is driven the way subsprobe drives it: paused before any press, the
// store asked whether a press took, a kickable penalty answered with the
// points and an injury (the forced squad sheet over everything) answered with
// a free positional swap, as reloadprobe and subsprobe both learned to.
//
// Run: npm run build && node scripts/telemetryui.mjs
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
import { tapPast } from './lib/sheet.mjs'
import { startPreview, done } from './lib/preview.mjs'

const server = await startPreview(0, 2500)
const SHOTS = 'shots/telemetry'
mkdirSync(SHOTS, { recursive: true })

const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM ?? '/opt/pw-browsers/chromium' })
const page = await browser.newPage({ viewport: { width: 412, height: 915 } })
await page.addInitScript(() => { if (localStorage.getItem('rm-night') == null) localStorage.setItem('rm-night', '1') })
const errors = []
page.on('pageerror', e => errors.push(String(e).slice(0, 200)))

let fails = 0
const ok = (c, what) => { console.log(`${c ? '  ok  ' : 'FAIL  '}${what}`); if (!c) fails++ }

const settle = async () => {
  try {
    await page.locator('.btn').filter({ hasText: 'Take the points' }).first().click({ timeout: 1200 })
    await page.waitForTimeout(300)
    return true
  } catch { return false }
}
// AN INJURY STOPS PLAY AND OPENS THE FORCED SQUAD SHEET: answered with a free
// positional swap, which the sheet accepts as the change a stop demands
const clearInjury = async () => {
  if (!(await page.locator('.sheet-casualty').count())) return false
  const gold = page.locator('.squad-sheet .btn.gold')
  const goldOpen = async () => await gold.isEnabled().catch(() => false)
  if (!(await goldOpen())) {
    const pitch = page.locator('.squad-sheet .sheet-col').nth(0).locator('.sheet-row:not([disabled])')
    const n = await pitch.count()
    for (let i = 0; i + 1 < n && !(await goldOpen()); i++) {
      const armed = page.locator('.squad-sheet .sheet-row.armed')
      if (await armed.count()) await armed.first().click({ timeout: 800 }).catch(() => {})
      await pitch.nth(i).click({ timeout: 800 }).catch(() => {})
      await pitch.nth(i + 1).click({ timeout: 800 }).catch(() => {})
      await page.waitForTimeout(200)
    }
  }
  try { await gold.click({ timeout: 1500 }); return true } catch { return false }
}

try {
  await page.goto(`${server.origin}/`)
  await page.waitForSelector('text=RUGBY', { timeout: 15000 })
  await page.click('text=New career')
  await page.click('text=English Premier Division')
  await page.waitForSelector('.club-tile'); await page.click('.tile >> text=Northampton')
  await page.waitForSelector('text=Star player'); await page.click('.action-bar >> text=Confirm')
  await page.fill('input[placeholder="e.g. A. Gaffer"]', 'Tele'); await page.click('.speech-tile >> text=Forward dominance')
  await page.click('.action-bar >> text=Confirm'); await page.click('text="Start career"')
  await page.waitForSelector('.tut-box', { timeout: 15000 }); await page.click('.tut-close .btn')
  await page.waitForTimeout(400)

  // ---- HOME
  // Craig's left option (12 Dec): the decisions and the next match on top
  // ([data-home-hero]), then one plain list with hairlines and chevrons in
  // his order, each row a label, one quiet value and a chevron, never boxed
  // and never wrapped, the Discord link the last row. The old tiles, panels
  // and widgets are gone.
  const home = await page.evaluate(() => {
    const hero = document.querySelector('[data-home-hero]')
    const list = document.querySelector('.hm-list')
    const rows = list ? [...list.querySelectorAll(':scope > .hm-row')] : []
    const r = el => el.getBoundingClientRect()
    const clear = c => c === 'rgba(0, 0, 0, 0)' || c === 'transparent'
    const boxed = [...document.querySelectorAll('.content .hm-row, .content .hm-next, .content [data-home-hero]')].filter(el => {
      const cs = getComputedStyle(el)
      return !clear(cs.backgroundColor) || parseFloat(cs.borderLeftWidth) > 0 || parseFloat(cs.borderRightWidth) > 0 || parseFloat(cs.borderBottomWidth) > 0
    })
    const wraps = rows.filter(x => [...x.querySelectorAll('.hm-l, .hm-v')].some(e => r(e).height > parseFloat(getComputedStyle(e).lineHeight) * 1.5))
    return {
      hero: !!hero,
      heroTop: hero ? r(hero).top : 0,
      listTop: list ? r(list).top : 0,
      n: rows.length,
      labels: rows.map(x => (x.querySelector('.hm-l')?.textContent ?? '').trim()),
      doors: rows.filter(x => x.tagName === 'BUTTON' || x.tagName === 'A').length,
      minH: rows.length ? Math.min(...rows.map(x => r(x).height)) : 0,
      last: rows.length ? rows[rows.length - 1].matches('a.home-community') : false,
      boxed: boxed.length,
      wraps: wraps.length,
      old: document.querySelectorAll('.home-tile, .hub-widget, .dash-panel, .home-tiles').length,
      continueBtn: !!document.querySelector('.continue-btn'),
      match: !!document.querySelector('[data-home-match] .hm-prep'),
    }
  })
  const ORDER = ['Finances', 'Dressing room', 'Season', 'Form', 'Board', 'Fans', 'Objectives', 'Season ahead', 'Fixtures', 'Medical', 'Rival watch']
  const seen = home.labels.filter(l => ORDER.includes(l))
  ok(home.hero, 'Home has the decisions and the match on top ([data-home-hero])')
  ok(home.hero && home.heroTop < home.listTop, `the top sits above the list (top ${Math.round(home.heroTop)}px, list ${Math.round(home.listTop)}px)`)
  ok(JSON.stringify(seen) === JSON.stringify(ORDER), `the list has Craig's eleven rows in his order (${seen.join(', ')})`)
  ok(home.n > 0 && home.doors === home.n, `every row is a door (${home.doors} of ${home.n})`)
  ok(home.minH >= 44, `every row meets the 44px tap rule (${Math.round(home.minH)}px)`)
  ok(home.last, 'the Discord link is the last row')
  ok(home.boxed === 0, `no row, and not the top, is a box (${home.boxed})`)
  ok(home.wraps === 0, `no row wraps onto a second line (${home.wraps})`)
  ok(home.old === 0, `the old tiles, panels and widgets are gone (${home.old})`)
  ok(home.continueBtn && home.match, 'Continue and the next match with its prep link are both there')
  await page.screenshot({ path: `${SHOTS}/home-night-412.png`, fullPage: true })

  // ---- A QUESTION ANSWERED ON HOME (Craig, 12 Dec 11:33, "Yes to both")
  // The first question waiting is drawn in the Decisions as itself, its
  // answers under it as subtle boxes (a faint fill, no outline, small
  // corners), nothing boxing the whole. A tap answers it, and it must do
  // exactly what the press room's own button does: the same start, answered
  // once from Home and once from the room, ends in the same save.
  await page.evaluate(() => {
    const st = window.rugbyStore.getState(); const g = st.game
    for (const q of g.press) q.answered = true
    g.press.push({ id: g.nextId++, week: g.week, season: g.season, outlet: 'The Probe', answered: false,
      question: 'Is the pack good enough to win the league?',
      options: [{ label: 'They will answer on the pitch', morale: 3, board: -1 }, { label: 'We have work to do', morale: -1, board: 2 }, { label: 'Ask me in May', morale: 0, board: 0 }] })
    window.__home4 = structuredClone(g)
    st.touch(); st.go('home')
  })
  await page.waitForSelector('[data-home-hero] .hm-q', { timeout: 5000 })
  const q = await page.evaluate(() => {
    const el = document.querySelector('[data-home-hero] .hm-q')
    const opts = [...el.querySelectorAll('.hm-opt')]
    const cs = e => getComputedStyle(e)
    const rgba = c => (c.match(/[\d.]+/g) ?? []).map(Number)
    const fill = opts.map(o => rgba(cs(o).backgroundColor))
    return {
      inDecisions: !!el.closest('.hm-dec'),
      text: el.querySelector('.hm-qrow .hm-qtext')?.textContent ?? '',
      rowDoor: el.querySelector('.hm-qrow')?.tagName === 'BUTTON',
      n: opts.length,
      words: opts.map(o => o.textContent),
      minH: Math.min(...opts.map(o => o.getBoundingClientRect().height)),
      outline: opts.filter(o => parseFloat(cs(o).borderTopWidth) > 0 || parseFloat(cs(o).borderLeftWidth) > 0).length,
      radius: opts.map(o => parseFloat(cs(o).borderTopLeftRadius)),
      faint: fill.every(f => f.length === 4 ? f[3] > 0 && f[3] <= 0.08 : false),
      wrapBoxed: (() => { const c = cs(el); return (c.backgroundColor !== 'rgba(0, 0, 0, 0)' && c.backgroundColor !== 'transparent') || parseFloat(c.borderLeftWidth) > 0 || parseFloat(c.borderBottomWidth) > 0 })(),
      chips: el.querySelectorAll('.chip').length,
    }
  })
  ok(q.inDecisions && q.text.includes('Is the pack good enough'), `the question is the row's words, in the Decisions ("${q.text}")`)
  ok(q.rowDoor, 'and the row still opens the press room')
  ok(q.n === 3 && q.words.every(w => w.length > 2), `its three answers sit under it (${q.words.join(' / ')})`)
  ok(q.minH >= 44, `every answer meets the 44px tap rule (${Math.round(q.minH)}px)`)
  ok(q.outline === 0 && q.chips === 0, `the answers are subtle boxes: no outline, no chips (${q.outline} outlined, ${q.chips} chips)`)
  ok(q.radius.every(r => r >= 4 && r <= 6), `with small corners (${q.radius.join(', ')}px)`)
  ok(q.faint, 'and a fill only a shade off the page')
  ok(!q.wrapBoxed, 'nothing boxes the question and its answers as a whole')
  await page.locator('[data-home-hero] .hm-q .hm-opt').nth(1).click()
  await page.waitForTimeout(300)
  const viaHome = await page.evaluate(() => {
    const g = window.rugbyStore.getState().game
    return { left: document.querySelectorAll('[data-home-hero] .hm-q').length, save: JSON.stringify(g), answered: g.press[g.press.length - 1].answered }
  })
  ok(viaHome.answered && viaHome.left === 0, `a tap answers it on Home and the question goes (${viaHome.left} left)`)
  await page.evaluate(() => { const st = window.rugbyStore; st.setState({ game: structuredClone(window.__home4) }); st.getState().touch(); st.getState().go('press') })
  await page.waitForSelector('.pr9-opts button', { timeout: 5000 })
  await page.locator('.pr9-opts button').nth(1).click()
  await page.waitForTimeout(300)
  const viaRoom = await page.evaluate(() => JSON.stringify(window.rugbyStore.getState().game))
  ok(viaRoom === viaHome.save, `the answer on Home does exactly what the press room's does (${viaRoom.length === viaHome.save.length ? 'same length' : `${viaHome.save.length} v ${viaRoom.length}`})`)
  await page.evaluate(() => window.rugbyStore.getState().go('home'))
  await page.waitForSelector('[data-home-hero]', { timeout: 5000 })

  // ---- THE NEXT MATCH IN WORDS (Craig, 12 Dec 11:33)
  // Under "vs X (h) in n days": the competition and the ground on one quiet
  // line that never wraps (a ground that does not fit is not shown), the
  // derby or grudge hook in sentence case, the stakes, and the run as words,
  // in the danger ink only for a run without a win. No chips anywhere on top.
  // Planted on a copy of the save and put back before the match: the next
  // match made the East Midlands derby, four results without a win.
  await page.evaluate(() => {
    const st = window.rugbyStore.getState(); const g = st.game; const me = g.userClubId
    window.__home4 = structuredClone(g)
    const fx = g.fixtures.filter(f => !f.played && f.week >= g.week && (f.homeId === me || f.awayId === me)).sort((a, b) => a.week - b.week)[0]
    const key = fx.homeId === me ? 'awayId' : 'homeId'
    const was = fx[key]
    const lf = g.fixtures.find(f => f.week === fx.week && !f.played && (f.homeId === 'leicester' || f.awayId === 'leicester'))
    if (lf && was !== 'leicester') { if (lf.homeId === 'leicester') lf.homeId = was; else lf.awayId = was; fx[key] = 'leicester' }
    ;['bath', 'saracens', 'sale', 'gloucester'].forEach((o, i) => g.fixtures.push({ id: 990000 + i, compId: fx.compId === 'fr' ? 'prem' : fx.compId, week: g.week - 1 - i, season: g.season,
      homeId: i % 2 ? me : o, awayId: i % 2 ? o : me, played: true, homeScore: i % 2 ? 12 : 27, awayScore: i % 2 ? 19 : 10, homeTries: 1, awayTries: 2 }))
    st.touch()
  })
  await page.waitForSelector('[data-home-streak]', { timeout: 5000 })
  const det = await page.evaluate(() => {
    const m = document.querySelector('[data-home-meta]')
    const line = e => e ? parseFloat(getComputedStyle(e).lineHeight) : 0
    const v = m?.querySelector('.hm-venue')
    const hook = document.querySelector('[data-home-hook]')?.textContent ?? ''
    const streak = document.querySelector('[data-home-streak]')
    const fx = document.querySelector('[data-home-match] .hm-fx')
    return {
      meta: m?.textContent ?? '', metaH: m ? m.getBoundingClientRect().height : 0, metaLine: line(m),
      venueIn: v ? v.getBoundingClientRect().bottom <= m.getBoundingClientRect().bottom + 1 : false,
      underFx: !!(m && fx && m.getBoundingClientRect().top >= fx.getBoundingClientRect().bottom - 1),
      hook, shouty: hook.length > 4 && hook === hook.toUpperCase(),
      stakes: document.querySelector('[data-home-stakes]')?.textContent ?? '',
      streak: streak?.textContent ?? '', streakInk: streak ? getComputedStyle(streak).color : '',
      danger: getComputedStyle(document.documentElement).getPropertyValue('--text-negative').trim(),
      chips: document.querySelectorAll('[data-home-hero] .chip').length,
    }
  })
  ok(det.meta.length > 0 && det.metaH <= det.metaLine * 1.2 && det.underFx, `the competition and the ground on one line under the fixture ("${det.meta}", ${Math.round(det.metaH)}px)`)
  ok(det.venueIn, 'the ground fits beside the competition at 412px')
  ok(/East Midlands Derby/.test(det.hook) && !det.shouty, `the derby hook in sentence case ("${det.hook}")`)
  ok(det.stakes.length > 0, `the stakes line ("${det.stakes}")`)
  ok(/4 without a win/.test(det.streak), `the run as words ("${det.streak}")`)
  ok(det.chips === 0, `no chips on top (${det.chips})`)
  // the danger ink: the streak's colour is the role's, whatever the skin
  const inkOk = await page.evaluate(() => {
    const s = document.querySelector('[data-home-streak]'); const probe = document.createElement('span')
    probe.style.color = 'var(--text-negative)'; s.parentElement.appendChild(probe)
    const same = getComputedStyle(probe).color === getComputedStyle(s).color; probe.remove(); return same
  })
  ok(inkOk, `a run without a win is in the danger ink (${det.streakInk})`)
  // a ground too long to sit beside the competition is not shown, and the line still does not wrap
  await page.evaluate(() => { const st = window.rugbyStore.getState(); const g = st.game; const me = g.userClubId
    const fx = g.fixtures.filter(f => !f.played && f.week >= g.week && (f.homeId === me || f.awayId === me)).sort((a, b) => a.week - b.week)[0]
    g.clubs[fx.homeId].stadium = 'The Extraordinarily Long Named Memorial Ground and Community Stadium'; st.touch() })
  await page.waitForTimeout(300)
  const long = await page.evaluate(() => {
    const m = document.querySelector('[data-home-meta]'); const v = m.querySelector('.hm-venue')
    return { h: m.getBoundingClientRect().height, line: parseFloat(getComputedStyle(m).lineHeight), shown: v.getBoundingClientRect().top < m.getBoundingClientRect().bottom - 2 }
  })
  ok(long.h <= long.line * 1.2 && !long.shown, `a ground that will not fit is left off, and the line stays one line (${Math.round(long.h)}px, shown ${long.shown})`)
  await page.screenshot({ path: `${SHOTS}/home-match-words-412.png`, fullPage: true })
  await page.evaluate(() => { const st = window.rugbyStore; st.setState({ game: structuredClone(window.__home4) }); st.getState().touch() })
  await page.waitForTimeout(300)

  // ---- TO THE MATCH
  for (let tap = 0; tap < 8; tap++) {
    if (await page.locator('text="Kick off"').count()) break
    await page.click('.continue-btn', { timeout: 5000 }).catch(() => {}); await page.waitForTimeout(450)
  }
  await page.locator('text="Kick off"').first().click()
  await page.locator('.talk-modal').waitFor({ timeout: 5000 }); await page.click('.talk-modal .speech-tile >> nth=0')
  try { await page.locator('text="Take the field"').waitFor({ timeout: 2500 }); await page.click('text="Take the field"') } catch {}
  await page.waitForSelector('.scoreboard', { timeout: 20000 })

  // skip to half time, so the bars have drained and the bench has moved
  const atHT = () => page.evaluate(() => window.rugbyStore.getState().liveMatch?.ctx?.awaiting === 'HT').catch(() => false)
  const skip = page.locator('.speed-controls [data-ctl=skip]').first()
  let ht = false
  for (let attempt = 0; attempt < 60 && !ht; attempt++) {
    if (await atHT()) { ht = true; break }
    await page.evaluate(() => { const st = window.rugbyStore.getState(); if (st.liveMatch?.playing) st.matchCursor(st.liveMatch.cursor, false) }).catch(() => {})
    if (await atHT()) { ht = true; break }
    try {
      await skip.click({ timeout: 1500 })
      ht = await page.waitForFunction(() => window.rugbyStore.getState().liveMatch?.ctx?.awaiting === 'HT', { timeout: 2500 }).then(() => true).catch(() => false)
      if (ht) break
    } catch { /* a call or a casualty is in the way */ }
    await settle()
    await clearInjury()
    const awaiting = await page.evaluate(() => window.rugbyStore.getState().liveMatch?.ctx?.awaiting ?? null).catch(() => null)
    if (awaiting === 'HT') { ht = true; break }
    if (!awaiting) {
      const play = page.locator('.speed-controls [data-ctl=play]').first()
      if (await play.getAttribute('data-playing').catch(() => null) === 'false') await play.click({ timeout: 1500 }).catch(() => {})
    }
    await page.waitForTimeout(400)
  }
  // a half-time with the panel still revealing its last lines: let the
  // cursor reach the break so the screen is still
  for (let w = 0; w < 60; w++) {
    if (await page.locator('text=Start second half').count()) break
    await settle(); await clearInjury(); await page.waitForTimeout(500)
  }
  ok(ht, 'the match reached half time')

  // ---- THE TELEMETRY PANEL
  await tapPast(page, '[data-ctl=menu]')
  await page.waitForSelector('.tele', { timeout: 5000 })
  await page.waitForTimeout(500) // the bars grow in
  const read = () => page.evaluate(() => {
    const rows = [...document.querySelectorAll('.tele tbody tr')]
    const vh = window.innerHeight
    const sb = document.querySelector('.scoreboard')?.getBoundingClientRect()
    const modal = document.querySelector('.mpanels')?.getBoundingClientRect()
    const body = document.querySelector('.mp-body')
    const bars = rows.map(r => {
      const i = r.querySelector('.tele-bar i')
      return i ? Number(i.getAttribute('data-e')) : NaN
    })
    const widths = rows.map(r => {
      const bar = r.querySelector('.tele-bar'), i = r.querySelector('.tele-bar i')
      return bar && i ? i.getBoundingClientRect().width / bar.getBoundingClientRect().width * 100 : NaN
    })
    const div = rows[15]
    return {
      n: rows.length,
      rowH: rows.map(r => r.getBoundingClientRect().height),
      lastBottom: rows.length ? rows[rows.length - 1].getBoundingClientRect().bottom : 0,
      firstTop: rows.length ? rows[0].getBoundingClientRect().top : 0,
      vh,
      sbTop: sb?.top ?? -1, sbBottom: sb?.bottom ?? -1,
      modalTop: modal?.top ?? -1, modalBottom: modal?.bottom ?? -1,
      scrolls: body ? body.scrollHeight > body.clientHeight + 1 : true,
      bars, widths,
      divider: div ? getComputedStyle(div.querySelector('td')).borderTopWidth : '',
      team: document.querySelector('.tele-team')?.textContent ?? '',
      binnedRows: rows.filter(r => r.querySelector('.tele-yc')).map(r => r.getAttribute('data-pid')),
      offRows: rows.filter(r => r.classList.contains('off')).length,
    }
  })
  const s = await read()
  ok(s.n === 23, `23 rows (${s.n})`)
  ok(s.rowH.every(h => h >= 23 && h <= 25.5), `every row is 24px (${Math.min(...s.rowH).toFixed(1)} to ${Math.max(...s.rowH).toFixed(1)})`)
  ok(!s.scrolls && s.lastBottom <= s.vh && s.firstTop >= 0, `all 23 on screen with no scrolling (rows ${Math.round(s.firstTop)} to ${Math.round(s.lastBottom)} of ${s.vh})`)
  ok(s.sbTop >= 0 && s.sbBottom <= s.modalTop, `the scoreboard is still in view above the panel (scoreboard ends ${Math.round(s.sbBottom)}px, panel starts ${Math.round(s.modalTop)}px)`)
  ok(s.bars.every(e => Number.isFinite(e) && e >= 0 && e <= 100), `an energy figure from 0 to 100 on every row (${Math.min(...s.bars)} to ${Math.max(...s.bars)})`)
  ok(s.widths.every((w, i) => Number.isFinite(w) && Math.abs(w - s.bars[i]) < 3), 'every bar is as wide as the number says')
  ok(s.bars.some(e => e < 100), 'the bars have drained by half time')
  ok(s.divider === '2px', `the 2px rule between the XV and the bench (${s.divider || 'none'})`)
  await page.screenshot({ path: `${SHOTS}/telemetry-night-412.png` })

  // ---- A MAN IN THE BIN
  const pid = await page.evaluate(() => {
    const st = window.rugbyStore.getState()
    const lm = st.liveMatch
    const ctx = lm.ctx
    const mine = ctx.home.teamId === st.game.userClubId ? ctx.home : ctx.away
    const id = mine.lineup.slice(0, 15).find(x => x != null && mine.onPitch.has(x))
    mine.yellowUntil.set(id, ctx.lastMin + 10)
    mine.binned.add(id)
    mine.onPitch.delete(id)
    window.rugbyStore.setState({ liveMatch: { ...lm }, tick: st.tick + 1 })
    return String(id)
  })
  await page.waitForTimeout(300)
  const b = await read()
  // THE BIN AS THE MATCH HAS IT (1.9.1). This asked for exactly one flagged
  // row, so it failed whenever the match itself had already sent somebody to
  // the bin by half time (nightly 16 Oct: rows 259 and 298, the planted man
  // and a real yellow). Every flagged row must be a man the store has binned.
  const binnedNow = await page.evaluate(() => {
    const st = window.rugbyStore.getState()
    const ctx = st.liveMatch.ctx
    const pick = (s) => [...s.binned].map(String)
    const mine = ctx.home.teamId === st.game.userClubId ? ctx.home : ctx.away
    const opp = mine === ctx.home ? ctx.away : ctx.home
    return { mine: pick(mine), opp: pick(opp) }
  })
  ok(b.binnedRows.includes(pid) && b.binnedRows.every(r => binnedNow.mine.includes(r)) && b.binnedRows.length === binnedNow.mine.length,
    `the binned man is flagged on his row, and only the binned are (${b.binnedRows.join(',') || 'none'} of ${binnedNow.mine.join(',')})`)
  await page.screenshot({ path: `${SHOTS}/telemetry-binned-night-412.png` })

  // ---- THE OTHER SIDE
  const before = s.team
  const tog = page.locator('.tele-toggle')
  ok(await tog.count() === 1, 'a toggle for the opposition')
  const tb = await tog.boundingBox()
  ok(tb && tb.height >= 44 && tb.width >= 44, `the toggle meets the 44px tap rule (${tb ? `${Math.round(tb.width)}x${Math.round(tb.height)}` : '-'})`)
  await tog.click()
  await page.waitForTimeout(300)
  const o = await read()
  ok(o.n === 23 && o.team !== before && o.binnedRows.length === binnedNow.opp.length && o.binnedRows.every(r => binnedNow.opp.includes(r)),
    `the opposition's 23 (${o.team}, from ${before}), flagged only where the match binned them (${o.binnedRows.join(',') || 'none'})`)
  await tog.click()
  await page.waitForTimeout(200)

  // ---- DAY
  await page.evaluate(() => window.rugbyStore.getState().toggleNight())
  await page.waitForTimeout(400)
  await page.screenshot({ path: `${SHOTS}/telemetry-day-412.png` })
  await page.evaluate(() => window.rugbyStore.getState().toggleNight())

  // the panel still closes and hands back the match
  await tapPast(page, '.mpanels .btn.gold.block')
  ok(await page.locator('.mpanels').count() === 0, 'Back to the match closes the panel')
  ok(errors.length === 0, `no page errors${errors.length ? ': ' + errors[0] : ''}`)
} catch (e) {
  console.log(`FAIL  the walk broke: ${e.message.split('\n')[0]}`); fails++
}
await browser.close()
server.stop()
console.log(fails ? `\nTELEMETRY UI FAILED (${fails})` : '\nTELEMETRY UI PASSED: 23 on one screen under the scoreboard, and Home has one thing on top')
done(fails)
