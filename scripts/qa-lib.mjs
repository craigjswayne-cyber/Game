// Shared helpers for the 2.0 QA probes (scripts/qa-*.mjs).
//
// The probes drive one long-lived headless Chrome over CDP, so a career can be
// built up across several runs (play a season in one, look at the rollover in
// the next) without starting again. Start the browser once with
//   node scripts/qa-lib.mjs start      (Chrome on QA_CDP, default 9783)
//   node scripts/qa-lib.mjs stop
// and point QA_URL at a dev server (default http://127.0.0.1:7833).
//
// Each probe calls open(), does its work on the one page, and calls done().
import { chromium } from 'playwright-core'
import { spawn, execSync } from 'node:child_process'
import { mkdirSync, writeSync } from 'node:fs'

export const CDP = process.env.QA_CDP ?? '9783'
export const URL = process.env.QA_URL ?? 'http://127.0.0.1:7833'
export const SHOTS = process.env.QA_SHOTS ?? '/tmp/qa-shots'
mkdirSync(SHOTS, { recursive: true })
export const say = s => writeSync(1, s + '\n')
export const pause = ms => new Promise(r => setTimeout(r, ms))

if (process.argv[1]?.endsWith('qa-lib.mjs')) {
  const cmd = process.argv[2]
  if (cmd === 'start') {
    const p = spawn('/usr/bin/google-chrome', [
      '--headless=new', `--remote-debugging-port=${CDP}`, '--user-data-dir=/tmp/qa-chrome',
      '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
      '--no-first-run', '--disable-background-networking', '--disable-sync', '--disable-component-update',
      'about:blank'], { detached: true, stdio: 'ignore' })
    p.unref(); say(`chrome on ${CDP}`)
  } else if (cmd === 'stop') {
    try { execSync(`pkill -f "remote-debugging-port=${CDP}"`) } catch { /* not running */ }
    say('stopped')
  }
  process.exit(0)
}

/** Connect to the running Chrome and hand back its first page, sized like a phone. */
export async function open({ width = 384, height = 832, fresh = false } = {}) {
  const browser = await chromium.connectOverCDP(`http://127.0.0.1:${CDP}`)
  const ctx = browser.contexts()[0]
  let page = ctx.pages()[0] ?? await ctx.newPage()
  if (fresh) { await page.close().catch(() => {}); page = await ctx.newPage() }
  await page.setViewportSize({ width, height })
  page.setDefaultTimeout(8000)
  const errors = []
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)) })
  page.on('pageerror', e => errors.push('PAGEERROR ' + String(e).split('\n')[0].slice(0, 300)))
  const q = makeHelpers(page)
  return { browser, ctx, page, errors, ...q }
}

export function makeHelpers(page) {
  const store = (fn, arg) => page.evaluate(fn, arg)
  const st = () => store(() => {
    const s = window.rugbyStore?.getState?.()
    const g = s?.game
    const n = s?.nav ?? []
    return g ? {
      screen: n[n.length - 1]?.screen, season: g.season, week: g.week, club: g.userClubId,
      name: g.clubs[g.userClubId]?.name, played: g.fixtures.filter(f => f.played).length,
      live: !!s.liveMatch, phase: g.phase,
    } : { screen: n[n.length - 1]?.screen ?? null, noGame: true }
  })
  const shot = async (name, opts = {}) => {
    const path = `${SHOTS}/qa-${name}.png`
    await page.screenshot({ path, ...opts }).catch(e => say('shot failed ' + e))
    return path
  }
  const go = (screen, param) => store(([s, p]) => window.rugbyStore.getState().go(s, p), [screen, param])
  const home = () => store(() => window.rugbyStore.getState().home())
  const text = sel => page.locator(sel ?? 'body').first().innerText().catch(() => '')
  /** Scan what is painted for the things a tester flags on sight. */
  const scan = () => page.evaluate(() => {
    const out = { keys: [], emdash: [], overflow: [], small: [], title: [], clipped: [] }
    const vw = innerWidth
    const seen = new Set()
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    const visible = el => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity > 0.05 }
    let n
    while ((n = walker.nextNode())) {
      const t = n.textContent.trim(); if (!t) continue
      const el = n.parentElement; if (!el || !visible(el)) continue
      if (['SCRIPT', 'STYLE'].includes(el.tagName)) continue
      if (/\b[a-z][a-zA-Z0-9]*\.[a-z][a-zA-Z0-9_]*(\.[a-zA-Z0-9_]+)*\b/.test(t) && /^[a-z]+(\.[a-zA-Z0-9_]+){1,}$/.test(t.split(/\s+/).find(w => /^[a-z]+\.[a-zA-Z]/.test(w)) ?? '')) {
        const w = t.split(/\s+/).find(w => /^[a-z]+(\.[a-zA-Z0-9_]+)+$/.test(w))
        if (w && !/\.(com|uk|org|net|io|js|ts|json|png|html)$/.test(w) && !seen.has(w)) { seen.add(w); out.keys.push(w) }
      }
      if (/—/.test(t)) out.emdash.push(t.slice(0, 80))
      // a run of three or more capitalised words in normal case reads as title case
      if (getComputedStyle(el).textTransform === 'none' && /^(?:[A-Z][a-z]{2,} ){2,}[A-Z][a-z]{2,}$/.test(t) && t.length < 40) out.title.push(t)
    }
    for (const el of document.querySelectorAll('body *')) {
      if (!visible(el)) continue
      const r = el.getBoundingClientRect()
      const cs = getComputedStyle(el)
      if (r.right > vw + 1 && cs.position !== 'fixed' && !el.closest('[class*="scroll"], .tab-bar, .table-wrap, table, .hscroll, canvas') ) {
        if (el.children.length === 0 || el.innerText?.trim()) out.overflow.push(`${el.tagName.toLowerCase()}.${[...el.classList].join('.')} right=${Math.round(r.right)} "${(el.innerText ?? '').trim().slice(0, 30)}"`)
      }
      const tag = el.tagName
      if ((tag === 'BUTTON' || tag === 'A' || el.getAttribute('role') === 'button' || (tag === 'INPUT' && ['checkbox', 'radio', 'button'].includes(el.type))) && (r.height < 44 || r.width < 44) && r.height > 0) {
        out.small.push(`${tag.toLowerCase()}.${[...el.classList].slice(0, 2).join('.')} ${Math.round(r.width)}x${Math.round(r.height)} "${(el.innerText ?? el.getAttribute('aria-label') ?? '').trim().slice(0, 24)}"`)
      }
      if (el.children.length === 0 && el.innerText && cs.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth + 1) out.clipped.push(`"${el.innerText.trim().slice(0, 40)}"`)
      else if (el.children.length === 0 && el.innerText?.trim() && cs.overflow === 'hidden' && el.scrollWidth > el.clientWidth + 2 && cs.whiteSpace === 'nowrap') out.clipped.push(`hidden: "${el.innerText.trim().slice(0, 40)}"`)
    }
    const dedupe = a => [...new Set(a)]
    for (const k of Object.keys(out)) out[k] = dedupe(out[k]).slice(0, 25)
    out.docW = document.documentElement.scrollWidth
    return out
  })
  const closeVeil = async () => {
    await page.keyboard.press('Escape').catch(() => {})
    await pause(200)
    if (await page.locator('.modal-veil, .submenu-veil').count()) { await page.mouse.click(4, 4).catch(() => {}); await pause(200) }
  }
  return { store, st, shot, go, home, text, scan, closeVeil }
}

export async function done(browser, errors) {
  if (errors?.length) { say('CONSOLE ERRORS:'); for (const e of [...new Set(errors)].slice(0, 15)) say('  ' + e) }
  // a CDP connection: leave Chrome running for the next probe
  await browser.close().catch(() => {})
  process.exit(0)
}

/**
 * Play the live match that is on screen to full time through the controls.
 *   watch   true: let it run at the chosen speed; false: Skip to each break
 *   tag     photographs go to qa-<tag>-<what>.png, once per kind of moment
 *   pick    (options: string[], n) => index of the penalty call to take
 * Returns what it saw: the calls made, intervals, injuries, the final score.
 */
export async function playLive(page, { watch = false, tag = 'm', pick = (opts, n) => n % opts.length, maxMs = 240000, onTick } = {}) {
  const h = makeHelpers(page)
  const seen = new Set()
  const log = { calls: [], intervals: 0, injurySheets: 0, ticks: 0 }
  const once = async (k) => { if (!seen.has(k)) { seen.add(k); await h.shot(`${tag}-${k}`) } }
  const t0 = Date.now()
  let n = 0
  while (Date.now() - t0 < maxMs) {
    log.ticks++
    const lm = await page.evaluate(() => { const s = window.rugbyStore.getState(); const l = s.liveMatch; if (!l) return null; const caught = l.cursor >= (l.events?.length ?? 0); return { done: !!l.done, seg: l.ctx?.seg, awaiting: caught ? (l.ctx?.awaiting ?? null) : null, decision: !!l.ctx?.decision, caught, cursor: l.cursor, n: l.events?.length } })
    if (!lm) break
    if (lm.done) break
    if (onTick) await onTick(page, lm, log)
    const pen = page.locator('[data-pen-call]').first()
    if (await pen.isVisible().catch(() => false)) {
      await once('pencall')
      const btns = pen.locator('button')
      const opts = await btns.allInnerTexts()
      const i = pick(opts, n++)
      log.calls.push(opts[i]?.split('\n')[0])
      await btns.nth(i).click().catch(() => {})
      await pause(400); continue
    }
    if (await page.locator('.sheet-col').first().isVisible().catch(() => false)) {
      log.injurySheets++
      await once('forcedsub')
      await page.locator('.sheet-col >> nth=0').locator('.sheet-row:not([disabled])').first().click({ timeout: 3000 }).catch(() => {})
      await page.locator('.sheet-col >> nth=1').locator('.sheet-row:not([disabled])').first().click({ timeout: 3000 }).catch(() => {})
      await page.locator('.btn', { hasText: /Back to the match|Done|Close/ }).first().click({ timeout: 3000 }).catch(() => {})
      await pause(400); continue
    }
    if (lm.awaiting) {
      log.intervals++
      await once(`break-${log.intervals}`)
      await page.click('[data-ctl="play"]', { timeout: 3000 }).catch(() => {})
      await pause(500); continue
    }
    if (watch) {
      const playing = await page.locator('[data-ctl="play"][data-playing="true"]').count()
      if (!playing) await page.click('[data-ctl="play"]:not([disabled])', { timeout: 1500 }).catch(() => {})
      await pause(1500)
    } else {
      await page.click('[data-ctl="skip"]:not([disabled])', { timeout: 1500 }).catch(() => {})
      await pause(500)
    }
  }
  await pause(800)
  await once('fulltime')
  log.ms = Date.now() - t0
  log.score = await page.evaluate(() => { const l = window.rugbyStore.getState().liveMatch; const f = l?.fixture; return l ? `${l.ctx?.home?.score ?? '?'}-${l.ctx?.away?.score ?? '?'} done=${!!l.done}` : 'no live match' })
  return log
}
