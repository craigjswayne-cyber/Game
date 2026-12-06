// QA 2.0: walk every screen, tab, menu and the main sheets of the career that
// is open in the QA browser, at a phone size, and flag on each what a tester
// flags on sight:
//   keys      a raw locale key painted as text ("arc.aimWin")
//   emdash    an em dash in painted text
//   title     a run of Title Case Words in normal case (sentence case rule)
//   overflow  an element painted past the right edge of the screen
//   small     a button or link under 44 by 44 CSS px
//   clipped   text cut off by an ellipsis or hidden overflow
//   english   (with QA_LANG other than en) a run of common English words
//   slow      a screen that took over 1500 ms to paint after the route change
//   crash     the error boundary, a page error, or an empty page
// Every screen is photographed to /tmp/qa-shots/qa-<tag>-<screen>.png.
//
// Run (QA browser up, a career open):  node scripts/qa-screens.mjs [tag]
//   W, H        viewport (384x832 by default)
//   QA_LANG     switch the game to this language first (en fr es it ja af)
//   QA_ONLY     comma list of screen ids to walk
//   QA_NOSHOTS  skip the photographs
import { open, done, say, pause } from './qa-lib.mjs'
import { writeFileSync } from 'node:fs'

const TAG = process.argv[2] ?? 'walk'
const W = +(process.env.W ?? 384), H = +(process.env.H ?? 832)
const LANG = process.env.QA_LANG ?? null
const ONLY = process.env.QA_ONLY?.split(',') ?? null
const o = await open({ width: W, height: H })
const { browser, page, errors, store, st, shot, go, home, scan, closeVeil } = o

if (LANG) {
  await store(l => { localStorage.setItem('rm-lang', l); const s = window.rugbyStore.getState(); s.setLang?.(l) }, LANG)
  await page.reload(); await pause(2500)
  // the title screen: carry on with the save that is there
  const cont = page.locator('.title-screen button').first()
  if (!(await store(() => !!window.rugbyStore?.getState?.().game))) { await cont.click().catch(() => {}); await pause(2000) }
}

/** English words that should not be painted in another language. */
const ENGLISH = /\b(the|and|your|with|this|next|week|season|players?|squad|match|club|board|money|budget|contract|training)\b/gi
const findings = []
const add = (where, kind, detail) => findings.push({ where, kind, detail })

async function look(name) {
  const r = await scan()
  for (const k of ['keys', 'emdash', 'title', 'overflow', 'small', 'clipped']) for (const d of r[k]) add(name, k, d)
  if (r.docW > W + 1) add(name, 'overflow', `page is ${r.docW}px wide`)
  if (LANG && LANG !== 'en') {
    const txt = await page.locator('.content, .modal, .sheet').first().innerText().catch(() => '')
    const lines = txt.split('\n').filter(l => (l.match(ENGLISH) ?? []).length >= 2 && l.length > 12)
    for (const l of lines.slice(0, 6)) add(name, 'english', l.slice(0, 90))
  }
  if (await page.locator('.crash').count()) add(name, 'crash', 'error boundary shown')
  if (!process.env.QA_NOSHOTS) await shot(`${TAG}-${name.replace(/[^\w]+/g, '-').replace(/^-|-$/g, '')}`)
}

async function tabs(name) {
  const bar = page.locator('.content .tab-bar').first()
  const n = await bar.locator('button').count().catch(() => 0)
  if (n < 2) return
  const first = await bar.locator('button').evaluateAll(bs => Math.max(0, bs.findIndex(b => b.classList.contains('active') || b.getAttribute('aria-selected') === 'true')))
  for (let i = 0; i < n; i++) {
    if (i === first) continue
    if (await bar.locator('button').count() <= i) break
    const b = bar.locator('button').nth(i)
    const label = ((await b.innerText().catch(() => '')) || `tab${i}`).replace(/\s+/g, ' ').replace(/[^\p{L}\p{N} ]/gu, '').trim().slice(0, 20)
    await b.scrollIntoViewIfNeeded({ timeout: 1500 }).catch(() => {})
    await b.click({ timeout: 2500 }).catch(() => b.evaluate(el => el.click()))
    await pause(350)
    await look(`${name}-${label}`)
  }
  await bar.locator('button').nth(first).evaluate(el => el.click()).catch(() => {})
}

const ids = await store(() => {
  const g = window.rugbyStore.getState().game
  const other = Object.values(g.clubs).find(c => c.id !== g.userClubId && c.leagueId === g.clubs[g.userClubId].leagueId)
  return { player: g.clubs[g.userClubId].players[0], other: other?.id }
})
const SCREENS = [
  ['home'], ['inbox'], ['offers'], ['squad'], ['player', ids.player], ['tactics'], ['selection'], ['fixtures'],
  ['tables'], ['transfers'], ['training'], ['scouting'], ['finances'], ['club'], ['club', ids.other, 'club-other'],
  ['press'], ['nations'], ['history'], ['legacy'], ['handbook'], ['settings'], ['bug'], ['about'],
  ['supporter'], ['jobs'], ['wire'], ['medical'], ['report'], ['profile'], ['saves'], ['day'], ['draw'],
  ['annual'], ['dreamteam'], ['results'], ['seasonreview'], ['agency'], ['country'], ['infra'], ['academy'], ['stats'],
]
const timings = []
for (const [s, param, label] of SCREENS) {
  const name = label ?? s
  if (ONLY && !ONLY.includes(name)) continue
  await home(); await pause(150)
  for (let i = 0; i < 2 && await page.locator('.modal-veil, .fb-veil, .pro-veil, .tut-veil').count(); i++) await closeVeil()
  const t0 = Date.now()
  await go(s, param).catch(e => add(name, 'crash', 'go threw ' + String(e).slice(0, 80)))
  // painted: the content has text
  let ms = 0
  for (let i = 0; i < 60; i++) {
    const len = await page.evaluate(() => (document.querySelector('.content')?.innerText ?? '').trim().length).catch(() => 0)
    if (len > 20) { ms = Date.now() - t0; break }
    await pause(50)
  }
  const now = (await st()).screen
  if (now !== s) { add(name, 'route', `go('${s}') landed on ${now}`); continue }
  if (!ms) add(name, 'crash', 'empty page after 3 s')
  else { timings.push([name, ms]); if (ms > 1500) add(name, 'slow', `${ms} ms to paint`) }
  await pause(300)
  await look(name)
  await tabs(name)
}

// the three menus on the rail
await home()
for (const g of ['hub', 'world', 'manager']) {
  try {
    await page.click(`.bottom-nav button[data-group="${g}"]`)
    await page.waitForSelector('.submenu', { timeout: 3000 })
    await pause(300)
    await look(`menu-${g}`)
  } catch (e) { add(`menu-${g}`, 'route', String(e).split('\n')[0].slice(0, 100)) }
  await closeVeil()
}

writeFileSync(`/tmp/qa-work/screens-${TAG}.json`, JSON.stringify({ findings, timings, errors }, null, 1))
const by = {}
for (const f of findings) by[f.kind] = (by[f.kind] ?? 0) + 1
say(`${TAG}: ${findings.length} findings ${JSON.stringify(by)}`)
for (const f of findings.filter(f => !['small'].includes(f.kind))) say(`  ${f.where.padEnd(28)} ${f.kind.padEnd(8)} ${f.detail}`)
say('slowest: ' + timings.sort((a, b) => b[1] - a[1]).slice(0, 6).map(([n, ms]) => `${n} ${ms}ms`).join(', '))
await done(browser, errors)
