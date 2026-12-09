// Foundation audit: the stage 4 pass mark (docs/2.0-stage4-foundation.md).
//
// Stage 4 changes every screen at once: glass panels, the final colours and
// fonts, no shadows or gradients. "Did it?" is not a question for a screenshot,
// so this opens the game, walks every screen it can reach, and reads what the
// browser actually painted (getComputedStyle on every visible element and its
// ::before and ::after) for five things:
//
//   shadow    a box-shadow, text-shadow or filter drop-shadow, other than the
//             focus ring (on the focused element, in the focus ring colour)
//             and the discs
//   gradient  any gradient in a background, outside the 3D world layer
//   colour    a text, background or border colour that is not one of the
//             token values in src/ui/tokens.css, as the active palette
//             resolves them (night, the default)
//   font      a first font family other than Barlow or Barlow Semi Condensed
//   weight    a font weight other than 400, 500 or 700
//
// Counts are elements (and pseudo-elements) per screen. The masthead, the
// bottom nav and the page frame (html, body, #root, .app) are counted once, in
// their own "shell" row, so they do not repeat on every screen. A sheet or a
// menu counts only what is inside it.
//
// For each offender it also says where the value comes from: the style rule
// that sets it (best guess: the most specific matching rule, last in order),
// the file that rule lives in, an inline style, or the browser default.
//
// Exit code: 0 when nothing is found, 1 when anything is. The baseline file is
// written either way.
//
// Run: node scripts/foundationaudit.mjs
//   AUDIT_URL=http://localhost:7299  use a server that is already running
//   AUDIT_OUT=docs/foundation-baseline.md  where the report goes ('' for none)
//   AUDIT_DATE, AUDIT_BUILD  the date and build named in the report
//   node scripts/foundationaudit.mjs audit-shots  also saves a screenshot of
//     every screen read into that folder (git ignores audit-shots/), for the
//     before and after the pass mark asks for
// With no server on 7299 it starts `vite` there itself and stops it at the end.
import { chromium } from 'playwright-core'
import { spawn } from 'node:child_process'
import { mkdirSync, readdirSync, readFileSync, writeFileSync, writeSync } from 'node:fs'

const t0 = Date.now()
const say = s => writeSync(1, s + '\n')
const PORT = 7299
const BASE = process.env.AUDIT_URL ?? `http://localhost:${PORT}`
const OUT = process.env.AUDIT_OUT ?? 'docs/foundation-baseline.md'
const DATE = process.env.AUDIT_DATE ?? '6 Dec 2026'
const BUILD = process.env.AUDIT_BUILD ?? 'v2.0-conditions'
const SHOTS = process.argv[2] ?? process.env.AUDIT_SHOTS ?? null
if (SHOTS) mkdirSync(SHOTS, { recursive: true })

// ---- the rules, in one place -------------------------------------------------
const FONTS = ['Barlow', 'Barlow Semi Condensed']
const WEIGHTS = ['400', '500', '700']
/** The 3D world layer: gradients here are the world's, not the interface's. */
const WORLD = 'canvas, .gv, .hl-canvas, [data-world]'
/** The discs keep their soft shadow (the bible). Today the shirts are the
 *  Jersey SVG; the shared Disc component should carry class "disc". */
const DISCS = '.disc, [data-disc], svg[viewBox="0 0 48 34"]'
/** Counted once, in the shell row. */
const SHELL = '.masthead, .bottom-nav'
/** How close a painted colour must be to a token: per channel (0 to 255) and
 *  on alpha (0 to 1). */
const CH_TOL = 3
const ALPHA_TOL = 0.05

const TOKENS = [...new Set([...readFileSync('src/ui/tokens.css', 'utf8').matchAll(/(--[A-Za-z0-9_-]+)\s*:/g)].map(m => m[1]))]

// ---- the server ----------------------------------------------------------------
async function answers(url) {
  try { const r = await fetch(url); return r.ok } catch { return false }
}
let vite = null
if (!(await answers(BASE))) {
  if (process.env.AUDIT_URL) { say(`FAIL  nothing answers at ${BASE}`); process.exit(2) }
  vite = spawn('npx', ['vite', '--port', String(PORT), '--strictPort'], { detached: true, stdio: 'ignore' })
  for (let i = 0; i < 120 && !(await answers(BASE)); i++) await new Promise(r => setTimeout(r, 250))
  if (!(await answers(BASE))) { say(`FAIL  vite did not start on ${PORT}`); stopVite(); process.exit(2) }
}
function stopVite() {
  if (vite) { try { process.kill(-vite.pid, 'SIGTERM') } catch { /* gone */ } vite = null }
}

// ---- the measurement, run inside the page --------------------------------------
// One function, given everything it needs, so it can be sent to the page whole.
const MEASURE = ({ scope, shellOnly, rules }) => {
  const { TOKENS, FONTS, WEIGHTS, WORLD, DISCS, SHELL, CH_TOL, ALPHA_TOL } = rules

  // colours: anything the browser serialises, to [r, g, b, a]
  const cv = document.createElement('canvas'); cv.width = cv.height = 1
  const cx = cv.getContext('2d', { willReadFrequently: true })
  const rgbaOf = (s) => {
    if (!s) return null
    let m = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/.exec(s.trim())
    if (m) return [+m[1], +m[2], +m[3], m[4] == null ? 1 : (m[4].endsWith('%') ? parseFloat(m[4]) / 100 : +m[4])]
    m = /^color\(srgb\s+([-\d.e]+)\s+([-\d.e]+)\s+([-\d.e]+)(?:\s*\/\s*([\d.]+%?))?\s*\)$/.exec(s.trim())
    if (m) return [m[1] * 255, m[2] * 255, m[3] * 255, m[4] == null ? 1 : (m[4].endsWith('%') ? parseFloat(m[4]) / 100 : +m[4])]
    if (s === 'transparent') return [0, 0, 0, 0]
    // anything else (oklch, lab, a named colour): paint a pixel and read it
    cx.clearRect(0, 0, 1, 1); cx.fillStyle = '#000'; cx.fillStyle = s; cx.fillRect(0, 0, 1, 1)
    const d = cx.getImageData(0, 0, 1, 1).data
    return d[3] ? [d[0] * 255 / d[3], d[1] * 255 / d[3], d[2] * 255 / d[3], d[3] / 255] : [0, 0, 0, 0]
  }
  const COLOUR_FN = /(rgba?\([^)]*\)|color\([^)]*\)|oklch\([^)]*\)|oklab\([^)]*\)|lab\([^)]*\)|lch\([^)]*\)|hsla?\([^)]*\)|#[0-9a-f]{3,8}\b)/gi
  const coloursIn = (s) => (s && s !== 'none' ? s.match(COLOUR_FN) ?? [] : []).map(rgbaOf).filter(Boolean)
  const hex = ([r, g, b, a]) => '#' + [r, g, b].map(x => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, '0')).join('') + (a < 0.995 ? ` @${(+a.toFixed(2))}` : '')

  // the token palette, as the page resolves it right now (at the root and on
  // the app, whose class picks the mode)
  const paletteAt = (host) => {
    const out = []
    const wrap = document.createElement('div'); wrap.style.color = 'rgb(1, 2, 3)'
    const probe = document.createElement('div'); wrap.appendChild(probe); host.appendChild(wrap)
    for (const n of TOKENS) {
      probe.style.color = `var(${n})`
      const c = getComputedStyle(probe).color
      if (c !== 'rgb(1, 2, 3)') out.push(rgbaOf(c))
      probe.style.color = ''
      probe.style.backgroundImage = `var(${n})`; out.push(...coloursIn(getComputedStyle(probe).backgroundImage)); probe.style.backgroundImage = ''
      probe.style.boxShadow = `var(${n})`; out.push(...coloursIn(getComputedStyle(probe).boxShadow)); probe.style.boxShadow = ''
    }
    wrap.remove()
    return out
  }
  const palette = []
  const hosts = [document.body, document.querySelector('.app')].filter(Boolean)
  for (const host of hosts) palette.push(...paletteAt(host))
  const near = (c, t) => Math.abs(c[0] - t[0]) <= CH_TOL && Math.abs(c[1] - t[1]) <= CH_TOL && Math.abs(c[2] - t[2]) <= CH_TOL && Math.abs(c[3] - t[3]) <= ALPHA_TOL
  // A SKIN SWATCH IS READ IN ITS OWN SCOPE. The skin cards in Settings paint
  // the palette each skin offers, from that skin's own tokens: the strip
  // carries the skin's class (tokens.css, the second selector on every skin
  // block), so its colours are token values, just not the ones the app is
  // wearing. Inside a strip, the strip's own resolved palette counts too.
  const scoped = new Map()
  const scopeOf = (el) => {
    const sw = el?.closest?.('.skin-swatches')
    if (!sw) return null
    if (!scoped.has(sw)) scoped.set(sw, paletteAt(sw))
    return scoped.get(sw)
  }
  const isToken = (c, el) => palette.some(t => t && near(c, t)) || !!scopeOf(el)?.some(t => t && near(c, t))
  const focusRing = (() => { const w = hosts.at(-1); const p = document.createElement('i'); p.style.color = 'var(--focus-ring)'; w.appendChild(p); const c = rgbaOf(getComputedStyle(p).color); p.remove(); return c })()

  // ---- where a value comes from: the style rules, flattened once ----------------
  if (!window.__faRules || window.__faRules.sheets !== document.styleSheets.length) {
    const list = []
    let order = 0
    const fileOf = (sheet) => {
      const node = sheet.ownerNode
      const id = node?.dataset?.viteDevId ?? node?.href ?? sheet.href ?? 'inline <style>'
      const i = id.indexOf('/src/')
      return i >= 0 ? id.slice(i + 1) : id.replace(location.origin + '/', '')
    }
    // every style rule is numbered within its sheet (live or not), so the
    // runner can find it again in the source; only rules that can apply here
    // (not under a media query this page fails) are kept for matching
    const walk = (rulesList, file, live, n) => {
      for (const r of rulesList) {
        if (r.selectorText != null && r.style) {
          const idx = n.i++
          if (live) list.push({ sel: r.selectorText, style: r.style, file, idx, order: order++ })
        }
        if (r.cssRules && r.cssRules.length && !(r instanceof CSSKeyframesRule)) {
          const ok = !(r.media && r.conditionText && !matchMedia(r.conditionText).matches)
          walk(r.cssRules, file, live && ok, n)
        }
      }
    }
    for (const s of document.styleSheets) { try { walk(s.cssRules, fileOf(s), true, { i: 0 }) } catch { /* cross origin */ } }
    window.__faRules = { sheets: document.styleSheets.length, list, cache: new Map() }
  }
  const RULES = window.__faRules
  const spec = (sel) => {
    const s = sel.replace(/::?(before|after|placeholder|marker|selection)\b/g, '').replace(/"[^"]*"|'[^']*'/g, '')
    const ids = (s.match(/#[\w-]+/g) ?? []).length
    const cls = (s.match(/\.[\w-]+|\[[^\]]*\]|:(?!not|is|where)[\w-]+/g) ?? []).length
    const els = (s.replace(/[#.][\w-]+|\[[^\]]*\]|:[\w-]+(\([^)]*\))?/g, ' ').match(/[a-z][\w-]*/gi) ?? []).length
    return ids * 10000 + cls * 100 + els
  }
  const splitTop = (sel) => {
    const out = []; let depth = 0, cur = ''
    for (const ch of sel) {
      if (ch === '(') depth++; else if (ch === ')') depth--
      if (ch === ',' && depth === 0) { out.push(cur.trim()); cur = '' } else cur += ch
    }
    if (cur.trim()) out.push(cur.trim())
    return out
  }
  // a longhand set through a shorthand that holds a var() reads empty in the
  // CSSOM, so the shorthand is asked as well
  const SHORTHANDS = {
    'background-image': ['background'], 'background-color': ['background'],
    'border-top-color': ['border-top', 'border-color', 'border'], 'border-right-color': ['border-right', 'border-color', 'border'],
    'border-bottom-color': ['border-bottom', 'border-color', 'border'], 'border-left-color': ['border-left', 'border-color', 'border'],
    'font-family': ['font'], 'font-weight': ['font'],
  }
  /** The rule that sets `prop` on this element (or pseudo), as "file#n  selector". */
  const ruleFor = (el, prop, pseudo) => {
    const names = [prop, ...(SHORTHANDS[prop] ?? [])]
    const sets = (st) => names.some(n => st.getPropertyValue(n))
    if (!pseudo && el.style && sets(el.style)) return { file: `inline style in <${componentOf(el)}>`, sel: desc(el) }
    let best = null
    for (const r of RULES.list) {
      if (!sets(r.style)) continue
      for (const part of splitTop(r.sel)) {
        const hasPseudo = /::?(before|after)\b/.test(part)
        if (!!pseudo !== hasPseudo) continue
        if (pseudo && !new RegExp(`::?${pseudo}\\b`).test(part)) continue
        const bare = part.replace(/::?(before|after)\b/g, '') || '*'
        let hit = false
        try { hit = el.matches(bare) } catch { hit = false }
        if (!hit) continue
        const imp = r.style.getPropertyPriority(prop) === 'important' ? 1e7 : 0
        const sc = imp + spec(part)
        if (!best || sc > best.sc || (sc === best.sc && r.order > best.order)) best = { sc, order: r.order, file: `${r.file}#${r.idx}`, sel: part }
      }
    }
    return best
  }
  const INHERITS = new Set(['color', 'font-family', 'font-weight', 'text-shadow'])
  const ancestry = (el) => { const a = []; for (let e = el; e && a.length < 4; e = e.parentElement) a.push(e.tagName + '.' + [...e.classList].join('.')); return a.join('<') }
  const where = (el, prop, pseudo) => {
    const key = prop + '|' + (pseudo ?? '') + '|' + ancestry(el) + '|' + (el.getAttribute('style') ?? '')
    if (RULES.cache.has(key)) return RULES.cache.get(key)
    let found = ruleFor(el, prop, pseudo)
    if (!found && INHERITS.has(prop)) {
      // a pseudo inherits from its element, an element from its parent
      for (let e = pseudo ? el : el.parentElement, n = 0; e && n < 40 && !found; e = e.parentElement, n++) {
        const f = ruleFor(e, prop, null)
        if (f) found = { file: f.file, sel: f.sel + ' (inherited)' }
      }
    }
    const out = found ? `${found.file}  ${found.sel}` : 'browser default'
    RULES.cache.set(key, out)
    return out
  }
  // the React component that drew an element (dev builds keep the fiber on it)
  const componentOf = (el) => {
    const k = Object.keys(el).find(k => k.startsWith('__reactFiber$'))
    for (let f = k ? el[k] : null, n = 0; f && n < 60; f = f.return, n++) {
      const ty = f.type
      if (typeof ty === 'function' && ty.name) return ty.name
      if (ty && typeof ty === 'object' && (ty.render?.name || ty.type?.name)) return ty.render?.name || ty.type?.name
    }
    return '?'
  }
  const desc = (el) => el.tagName.toLowerCase() + [...el.classList].slice(0, 2).map(c => '.' + c).join('')

  // ---- the walk ------------------------------------------------------------------
  const roots = scope ? [...document.querySelectorAll(scope)] : [document.documentElement]
  const counts = { shadow: 0, gradient: 0, colour: 0, font: 0, weight: 0 }
  const found = [] // { cat, value, where, el }
  let elements = 0
  const seen = new Set()
  const inShell = (el) => el === document.documentElement || el === document.body || el.id === 'root' || el.classList.contains('app') || !!el.closest(SHELL)
  const ownText = (el) => {
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return true
    for (const n of el.childNodes) if (n.nodeType === 3 && n.textContent.trim()) return true
    return false
  }
  const hit = (cat, value, el, prop, pseudo) => {
    counts[cat]++
    found.push({ cat, value, where: where(el, prop, pseudo), el: desc(el) + (pseudo ? '::' + pseudo : '') })
  }
  const check = (el, cs, pseudo) => {
    // shadows
    for (const prop of ['box-shadow', 'text-shadow']) {
      const v = cs.getPropertyValue(prop)
      if (!v || v === 'none') continue
      const cols = coloursIn(v)
      const ring = focusRing && el.matches(':focus, :focus-visible, :focus-within') && cols.length && cols.every(c => near(c, focusRing))
      if (ring || el.closest(DISCS)) continue
      if (cols.length && cols.every(c => c[3] === 0)) continue // a shadow in a transparent colour paints nothing
      hit('shadow', `${prop}: ${v.slice(0, 80)}`, el, prop, pseudo)
    }
    const f = cs.getPropertyValue('filter')
    if (f && f.includes('drop-shadow') && !el.closest(DISCS)) hit('shadow', `filter: ${f.slice(0, 80)}`, el, 'filter', pseudo)
    // gradients
    const bi = cs.getPropertyValue('background-image')
    if (bi && bi.includes('gradient(') && !el.matches(WORLD)) hit('gradient', bi.slice(0, 90), el, 'background-image', pseudo)
    // colours
    const bg = rgbaOf(cs.getPropertyValue('background-color'))
    if (bg && bg[3] > 0.01 && !isToken(bg, el)) hit('colour', `background ${hex(bg)}`, el, 'background-color', pseudo)
    for (const side of ['top', 'right', 'bottom', 'left']) {
      if (parseFloat(cs.getPropertyValue(`border-${side}-width`)) <= 0) continue
      const st = cs.getPropertyValue(`border-${side}-style`)
      if (st === 'none' || st === 'hidden') continue
      const bc = rgbaOf(cs.getPropertyValue(`border-${side}-color`))
      if (bc && bc[3] > 0.01 && !isToken(bc, el)) { hit('colour', `border ${hex(bc)}`, el, `border-${side}-color`, pseudo); break }
    }
    const texty = pseudo ? /^["']./.test(cs.getPropertyValue('content')) : ownText(el)
    if (texty) {
      const c = rgbaOf(cs.getPropertyValue('color'))
      if (c && c[3] > 0.01 && !isToken(c, el)) hit('colour', `text ${hex(c)}`, el, 'color', pseudo)
      const fam = cs.getPropertyValue('font-family').split(',')[0].trim().replace(/^["']|["']$/g, '')
      if (!FONTS.includes(fam)) hit('font', fam, el, 'font-family', pseudo)
      const w = cs.getPropertyValue('font-weight')
      if (!WEIGHTS.includes(w)) hit('weight', w, el, 'font-weight', pseudo)
    }
  }
  for (const root of roots) {
    for (const el of [root, ...root.querySelectorAll('*')]) {
      if (seen.has(el)) continue
      seen.add(el)
      if (el.namespaceURI === 'http://www.w3.org/2000/svg' && el.tagName.toLowerCase() !== 'svg') continue
      if (/^(SCRIPT|STYLE|HEAD|META|LINK|TITLE|NOSCRIPT|TEMPLATE|BR)$/.test(el.tagName)) continue
      if (shellOnly ? !inShell(el) : (!scope && inShell(el))) continue
      const big = el === document.documentElement || el === document.body
      if (!big) {
        if (!el.getClientRects().length) continue
        if (el.checkVisibility && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true, checkOpacity: true, checkVisibilityCSS: true })) continue
      }
      elements++
      check(el, getComputedStyle(el), null)
      for (const p of ['before', 'after']) {
        const ps = getComputedStyle(el, '::' + p)
        const ct = ps.getPropertyValue('content')
        if (!ct || ct === 'none' || ct === 'normal') continue
        if (ps.getPropertyValue('display') === 'none') continue
        check(el, ps, p)
      }
    }
  }
  return { elements, counts, found }
}

// ---- the walk through the game --------------------------------------------------
const results = [] // { name, elements, counts, found }
const unreachable = [] // { name, why }
const pageErrors = []

// one browser, and a quiet one: Chrome on its own calls home to Google
const browser = await chromium.launch({
  executablePath: process.env.PW_CHROMIUM ?? '/usr/bin/google-chrome', headless: true,
  args: ['--no-first-run', '--disable-background-networking', '--disable-sync', '--disable-component-update'],
})
const page = await browser.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1, locale: 'en-GB' })
page.setDefaultTimeout(8000)
page.on('pageerror', e => pageErrors.push(String(e).split('\n')[0].slice(0, 160)))
// one world every run, night, English (the same as colouraudit)
await page.addInitScript(() => {
  let a = 20261206
  Math.random = () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  // motion is off under a driven browser already (main.tsx), so no screen is
  // read mid-animation
  localStorage.setItem('rm-night', '1'); localStorage.setItem('rm-lang', 'en')
})

const RULES = { TOKENS, FONTS, WEIGHTS, WORLD, DISCS, SHELL, CH_TOL, ALPHA_TOL }
const pause = ms => page.waitForTimeout(ms)
async function audit(name, scope = null, shellOnly = false) {
  await pause(150)
  const r = await page.evaluate(MEASURE, { scope, shellOnly, rules: RULES })
  if (!r.elements) { unreachable.push({ name, why: 'nothing visible to read' }); return }
  results.push({ name, ...r })
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${String(results.length).padStart(3, '0')}-${name.replace(/[^\w]+/g, '-').replace(/^-|-$/g, '')}.png` }).catch(() => {})
  const c = r.counts
  say(`  ${name.padEnd(34)} ${String(r.elements).padStart(5)} el  shadow ${c.shadow}  gradient ${c.gradient}  colour ${c.colour}  font ${c.font}  weight ${c.weight}`)
}
const store = (fn, arg) => page.evaluate(fn, arg)
const top = () => store(() => { const n = window.rugbyStore.getState().nav; return n[n.length - 1] })
const go = (screen, param) => store(([s, p]) => window.rugbyStore.getState().go(s, p), [screen, param])
const home = () => store(() => window.rugbyStore.getState().home())
const closeVeil = async () => {
  await page.keyboard.press('Escape').catch(() => {})
  await pause(150)
  if (await page.locator('.modal-veil, .submenu-veil').count()) {
    await page.mouse.click(4, 4).catch(() => {})
    await pause(150)
  }
}
/** Open every tab a screen has and read each one. */
async function tabs(name) {
  const bar = page.locator('.content .tab-bar').first()
  const n = await bar.locator('button').count().catch(() => 0)
  if (n < 2) return
  // the tab the screen opened on has been read already
  const first = await bar.locator('button').evaluateAll(bs => Math.max(0, bs.findIndex(b => b.classList.contains('active') || b.getAttribute('aria-selected') === 'true')))
  for (let i = 0; i < n; i++) {
    if (i === first) continue
    // a tab can change the bar it sits in (fewer tabs on another view)
    if (await bar.locator('button').count() <= i) break
    const b = bar.locator('button').nth(i)
    const label = ((await b.innerText().catch(() => '')) || `tab ${i}`).replace(/\s+/g, ' ').replace(/[•·]/g, '').trim().slice(0, 22)
    try {
      // a long tab bar scrolls sideways: a click on a tab off its edge can
      // miss, so the button is pressed the way a keyboard would
      await b.scrollIntoViewIfNeeded({ timeout: 1500 }).catch(() => {})
      await b.click({ timeout: 2500 }).catch(() => b.evaluate(el => el.click()))
      await audit(`${name} › ${label}`)
    } catch (e) { unreachable.push({ name: `${name} › ${label}`, why: String(e).split('\n')[0].slice(0, 90) }) }
  }
  await bar.locator('button').nth(first).evaluate(el => el.click()).catch(() => {})
}
/** Open a sheet, read only the sheet, close it. */
async function sheet(name, open, sel) {
  try {
    await open()
    await page.waitForSelector(sel, { timeout: 4000 })
    await pause(250)
    await audit(name, sel)
  } catch (e) {
    unreachable.push({ name, why: String(e).split('\n')[0].slice(0, 110) })
  }
  await closeVeil()
}
async function screen(name, s, param) {
  try {
    await go(s, param)
    await pause(350)
    const now = await top()
    const content = await page.evaluate(() => (document.querySelector('.content')?.innerText ?? '').trim().length)
    if (now?.screen !== s) { unreachable.push({ name, why: `go('${s}') landed on ${now?.screen}` }); return false }
    // the Store route with no till draws Home under the Store's name (App.tsx)
    if (s === 'supporter' && (await page.locator('.masthead h1').innerText().catch(() => '')).trim() !== 'Support the game') {
      unreachable.push({ name, why: 'no till in this browser, so the route draws Home' }); return false
    }
    if (await page.locator('.crash').count()) { unreachable.push({ name, why: 'the screen threw (error boundary)' }); return false }
    if (content < 20) { unreachable.push({ name, why: `go('${s}') opened an empty page (${content} chars)` }); return false }
    await audit(name)
    await tabs(name)
    return true
  } catch (e) {
    unreachable.push({ name, why: String(e).split('\n')[0].slice(0, 110) })
    return false
  }
}

let fatal = null
try {
  say(`\nFOUNDATION AUDIT  ${BASE}  (night, en, 412x915)\n`)
  await page.goto(`${BASE}/`)
  await page.waitForSelector('text=RUGBY', { timeout: 30000 })
  await pause(800)
  await audit('title')
  // the title's Settings view, where it has one
  const tset = page.locator('.title-screen button', { hasText: /^Settings$/ })
  if (await tset.count()) { await tset.first().click(); await audit('title › settings'); await page.goto(`${BASE}/`); await page.waitForSelector('text=RUGBY') }

  // a new career, the way a player starts one (screensave's route)
  await page.click('text=New career')
  await page.waitForSelector('text=English Premier Division')
  await audit('new game › league')
  await page.click('text=English Premier Division')
  await page.waitForSelector('.club-tile')
  await audit('new game › club')
  await page.click('.tile >> text=Northampton')
  await page.waitForSelector('text=Star player')
  await audit('new game › club preview')
  await page.click('.action-bar >> text=Confirm')
  await page.waitForSelector('input[placeholder="e.g. A. Gaffer"]')
  await page.fill('input[placeholder="e.g. A. Gaffer"]', 'Audit Gaffer')
  await audit('new game › manager')
  await page.click('.speech-tile >> text=Forward dominance')
  await page.click('.action-bar >> text=Confirm')
  await page.waitForSelector('text="Start career"')
  await audit('new game › confirm')
  await page.click('text="Start career"')
  await page.waitForSelector('.tut-box', { timeout: 20000 })
  await pause(400)
  await audit('tutorial', '.tut-veil, .tut-box')
  await page.click('.tut-close .btn')
  await page.waitForSelector('.bottom-nav', { timeout: 15000 })
  await pause(1200)
  // anything else that greets a new career (the intro, a prompt) out of the way
  for (let i = 0; i < 3 && await page.locator('.modal-veil, .intro, .fb-veil, .pro-veil').count(); i++) await closeVeil()

  await audit('shell (masthead, nav)', null, true)
  await audit('home')

  // the three menus on the rail
  for (const g of ['hub', 'world', 'manager']) {
    try {
      await page.click(`.bottom-nav button[data-group="${g}"]`)
      await page.waitForSelector('.submenu', { timeout: 3000 })
      await audit(`menu › ${g}`, '.submenu-veil, .submenu')
    } catch (e) { unreachable.push({ name: `menu › ${g}`, why: String(e).split('\n')[0].slice(0, 100) }) }
    await closeVeil()
  }

  // every screen the store can route to that a career in week one can show
  const ids = await store(() => {
    const g = window.rugbyStore.getState().game
    const other = Object.values(g.clubs).find(c => c.id !== g.userClubId && c.leagueId === g.clubs[g.userClubId].leagueId)
    return { player: g.clubs[g.userClubId].players[0], other: other?.id }
  })
  const SCREENS = [
    ['inbox'], ['offers'], ['squad'], ['player', ids.player], ['tactics'], ['selection'], ['fixtures'],
    ['tables'], ['transfers'], ['training'], ['scouting'], ['finances'], ['club'], ['club', ids.other, 'club (another)'],
    ['press'], ['nations'], ['history'], ['legacy'], ['handbook'], ['settings'], ['bug'], ['about'],
    ['supporter'], ['jobs'], ['wire'], ['medical'], ['report'], ['profile'], ['saves'], ['day'], ['draw'],
    ['annual'], ['dreamteam'], ['results'], ['seasonreview'], ['agency'], ['country'], ['infra'], ['academy'],
  ]
  for (const [s, param, label] of SCREENS) {
    await home(); await pause(120)
    await screen(label ?? s, s, param)
  }

  // the sheets a screen opens
  await home()
  await sheet('sheet › goal kickers', async () => {
    await go('tactics'); await pause(300)
    await page.locator('.tab-bar button', { hasText: 'Set piece' }).click()
    await page.click('[data-sp-sub="kicking"]')
    await pause(200)
    await page.locator('button.kick-btn').nth(1).click()
  }, '.lead-sheet')
  await sheet('sheet › squad status', async () => {
    await go('squad'); await pause(300)
    if (!await page.locator('td.gt-told').count()) await page.locator('.content .tab-bar button', { hasText: 'Game time' }).click()
    await pause(200)
    await page.locator('td.gt-told').first().click()
  }, '.gt-sheet')
  await sheet('sheet › transfer filters', async () => {
    await go('transfers'); await pause(300)
    await page.locator('[data-mk-filters]').first().click()
  }, '.filter-sheet')
  await sheet('sheet › transfer position', async () => {
    await go('transfers'); await pause(300)
    await page.locator('[data-mk-pos]').first().click()
  }, '.pos-sheet')
  await sheet('sheet › scout report', async () => {
    await go('scouting'); await pause(300)
    if (!await page.locator('button.scout-row').count()) throw new Error('no scouted player to open in week one (no scout-row on Scouting)')
    await page.locator('button.scout-row').first().click()
  }, '.scout-sheet')

  // the match: Continue to the day, the talk, the live match, full time
  await home(); await pause(300)
  for (let tap = 0; tap < 12; tap++) {
    if (await page.locator('text="Kick off"').count()) break
    for (let i = 0; i < 2 && await page.locator('.modal-veil, .fb-veil, .pro-veil').count(); i++) await closeVeil()
    await page.click('.continue-btn', { timeout: 5000 }).catch(() => {})
    await pause(500)
  }
  if (await page.locator('text="Kick off"').count()) {
    await audit('matchday')
    await tabs('matchday')
    await page.click('text="Kick off"')
    await page.locator('.talk-modal').waitFor({ timeout: 5000 })
    await pause(250)
    await audit('sheet › pre-match talk', '.talk-modal')
    await page.click('.talk-modal .speech-tile >> nth=0')
    try { await page.locator('text="Take the field"').waitFor({ timeout: 2500 }); await page.click('text="Take the field"') } catch { /* no clean sheet step */ }
    await page.waitForSelector('.scoreboard', { timeout: 20000 })
    await pause(1500)
    // stop the clock so the page holds still while it is read
    if (await page.locator('[data-ctl="play"][data-playing="true"]').count()) await page.click('[data-ctl="play"]')
    await audit('live match')
    await sheet('sheet › live settings', () => page.click('[data-ctl="settings"]'), '.settings-sheet')
    await sheet('sheet › live squad', () => page.click('[data-ctl="squad"]'), '.squad-sheet')
    await sheet('sheet › match panels', () => page.click('[data-ctl="menu"]'), '.mpanels')
    // through to full time: Skip to each break, a call answered when one waits
    for (let i = 0; i < 40; i++) {
      if (await store(() => window.rugbyStore.getState().liveMatch?.done ?? true)) break
      const skip = page.locator('[data-ctl="skip"]:not([disabled])')
      if (await skip.count()) { await skip.click().catch(() => {}); await pause(400); continue }
      const call = page.locator('.live-wrap .decision button, .live-wrap .call-opts button, .live-wrap .btn.gold').first()
      if (await call.count()) { await call.click().catch(() => {}); await pause(400); continue }
      const play = page.locator('[data-ctl="play"]:not([disabled])')
      if (await play.count()) { await play.click().catch(() => {}); await pause(600); continue }
      await pause(400)
    }
    if (await store(() => window.rugbyStore.getState().liveMatch?.done ?? false)) {
      await pause(600)
      await audit('full time')
    } else unreachable.push({ name: 'full time', why: 'Skip did not reach the end of the match in 40 taps' })
    await store(() => window.rugbyStore.getState().finishMatch?.())
    await pause(1500)
    for (let i = 0; i < 3 && await page.locator('.modal-veil, .celebrate-veil, .fb-veil, .pro-veil').count(); i++) await closeVeil()
    const after = await top()
    if (after && after.screen !== 'home' && after.screen !== 'matchday') await audit(`after the match (${after.screen})`)
    // the week's results, now there are some
    const done = await store(() => { const g = window.rugbyStore.getState().game; return g.fixtures.some(f => f.played) })
    if (done && !results.some(r => r.name === 'results')) {
      const i = unreachable.findIndex(u => u.name === 'results')
      if (await screen('results (after a round)', 'results') && i >= 0) unreachable.splice(i, 1)
    }
  } else unreachable.push({ name: 'matchday', why: 'Continue did not reach Kick off in 12 taps' })
} catch (e) {
  fatal = String(e).split('\n')[0].slice(0, 200)
  say(`FAIL  the walk stopped early: ${fatal}`)
}
await browser.close().catch(() => {})
stopVite()

// ---- from rule numbers back to source lines -----------------------------------------
// The dev server serves theme.css as ONE sheet with its sixteen @imports
// inlined, so the browser can only say "rule 812 of theme.css". The same file
// parsed here, imports expanded in place, numbers its rules the same way and
// gives back the file and line each one was written on.
const postcss = (await import('postcss')).default
const sourceRules = new Map()
function rulesOf(file) {
  if (sourceRules.has(file)) return sourceRules.get(file)
  const out = []
  const expand = (f) => {
    let root
    try { root = postcss.parse(readFileSync(f, 'utf8'), { from: f }) } catch { return }
    root.walk(n => {
      if (n.type === 'atrule' && n.name === 'import') {
        const m = /url\(\s*['"]?([^'")]+)|['"]([^'"]+)['"]/.exec(n.params)
        const rel = m && (m[1] ?? m[2])
        if (rel && !/^https?:/.test(rel)) expand(new URL(rel, `file://${process.cwd()}/${f}`).pathname.slice(process.cwd().length + 1))
        return
      }
      if (n.type !== 'rule') return
      for (let p = n.parent; p; p = p.parent) if (p.type === 'atrule' && /keyframes$/.test(p.name)) return
      out.push({ file: f, line: n.source?.start?.line ?? 0, sel: n.selector })
    })
  }
  expand(file)
  sourceRules.set(file, out)
  return out
}
const squash = s => s.replace(/nth-(child|of-type)\(\s*even\s*\)/g, 'nth-$1(2n)').replace(/nth-(child|of-type)\(\s*odd\s*\)/g, 'nth-$1(2n+1)').replace(/\s+/g, ' ').replace(/\s*([>+~,])\s*/g, '$1').replace(/["']/g, '').replace(/::?(before|after)/g, ':$1').trim()
// an inline style names its component; the component names its file
const tsx = []
const listTsx = (d) => { for (const e of readdirSync(d, { withFileTypes: true })) { if (e.isDirectory()) listTsx(`${d}/${e.name}`); else if (e.name.endsWith('.tsx')) tsx.push(`${d}/${e.name}`) } }
listTsx('src')
const fileOfComponent = new Map()
function componentFile(name) {
  if (!fileOfComponent.has(name)) {
    // a function of that name first: App.tsx names the lazy screens as consts
    const fn = new RegExp(`function\\s+${name}\\b`), other = new RegExp(`(const|class)\\s+${name}\\b(?!\\s*=\\s*lazy)`)
    fileOfComponent.set(name, tsx.find(f => fn.test(readFileSync(f, 'utf8'))) ?? tsx.find(f => other.test(readFileSync(f, 'utf8'))) ?? null)
  }
  return fileOfComponent.get(name)
}
function source(where) {
  const inl = /^inline style in <([\w$]+)>  (.*)$/.exec(where)
  if (inl) { const f = componentFile(inl[1]); return `inline style, ${inl[1]}${f ? ` (${f})` : ''}  ${inl[2]}` }
  const m = /^(.+?\.css)#(\d+)  (.*)$/.exec(where)
  if (!m) return where
  const [, file, idx, sel] = m
  const list = rulesOf(file)
  const at = list[+idx]
  const fits = r => r && squash(r.sel).split(',').includes(squash(sel.replace(/ \(inherited\)$/, '')))
  const r = fits(at) ? at : list.find(fits)
  return r ? `${r.file}:${r.line}  ${sel}` : `${file}  ${sel}`
}
for (const r of results) for (const f of r.found) f.where = source(f.where)

// ---- the report -------------------------------------------------------------------
const CATS = ['shadow', 'gradient', 'colour', 'font', 'weight']
const total = Object.fromEntries(CATS.map(c => [c, results.reduce((s, r) => s + r.counts[c], 0)]))
const all = results.reduce((s, r) => s + CATS.reduce((t, c) => t + r.counts[c], 0), 0)
const els = results.reduce((s, r) => s + r.elements, 0)
const byWhere = new Map() // cat|where -> { n, screens:Set, values:Set }
for (const r of results) for (const f of r.found) {
  const k = f.cat + '\u0000' + f.where
  const e = byWhere.get(k) ?? { cat: f.cat, where: f.where, n: 0, screens: new Set(), values: new Set() }
  e.n++; e.screens.add(r.name); e.values.add(f.value)
  byWhere.set(k, e)
}
const byFile = new Map()
for (const e of byWhere.values()) {
  const file = e.where.split('  ')[0].replace(/:\d+$/, '').replace(/^inline style, \S+ \((.+)\)$/, '$1 (inline style)')
  const f = byFile.get(file) ?? { file, n: 0, ...Object.fromEntries(CATS.map(c => [c, 0])) }
  f.n += e.n; f[e.cat] += e.n
  byFile.set(file, f)
}
const values = Object.fromEntries(CATS.map(c => [c, new Map()]))
for (const r of results) for (const f of r.found) {
  const v = f.cat === 'colour' ? f.value.replace(/^(text|background|border) /, '') : f.cat === 'shadow' ? f.value.split(':')[0] : f.value
  values[f.cat].set(v, (values[f.cat].get(v) ?? 0) + 1)
}
const secs = Math.round((Date.now() - t0) / 1000)
const sumOf = r => CATS.reduce((t, c) => t + r.counts[c], 0)
const worst = [...results].sort((a, b) => sumOf(b) - sumOf(a)).slice(0, 5)
const esc = s => String(s).replace(/\|/g, '\\|')

const md = []
md.push('# Foundation baseline')
md.push('')
md.push(`Measured ${DATE} on build ${BUILD} by \`scripts/foundationaudit.mjs\`, the stage 4 pass mark (see the "Pass mark" section of \`docs/2.0-stage4-foundation.md\`). Stage 4 passes when this reads zero in every column.`)
md.push('')
md.push('## How it measures')
md.push('')
md.push('The audit opens the game on a Vite dev server in headless Chrome (412 by 915, night, English, a seeded world), starts a new career at Northampton and walks every screen it can reach, each tab on those screens, the three menus on the rail, the sheets listed below and one match from the matchday screen to full time. On each it reads `getComputedStyle` for every visible element and its `::before` and `::after`, and counts:')
md.push('')
md.push('- **shadow**: a `box-shadow`, `text-shadow` or `filter: drop-shadow()`, except the focus ring on the focused element and the discs (today the Jersey SVG; the shared Disc should carry class `disc`)')
md.push('- **gradient**: any gradient in `background-image`, except the 3D world layer (`canvas`, `.gv`, `.hl-canvas`, `[data-world]`)')
md.push(`- **colour**: a text, background or border colour that is not a token value from \`src/ui/tokens.css\`, as the night palette resolves them. A match is within ${CH_TOL} per channel and ${ALPHA_TOL} on alpha, so a token at a different strength (a \`color-mix\` with transparent, an \`rgba()\` of a token colour) counts as a stray. Text colour is read only where the element has text of its own; SVG paint is not read`)
md.push('- **font**: a first font family other than Barlow or Barlow Semi Condensed, on elements with text')
md.push('- **weight**: a font weight other than 400, 500 or 700, on elements with text')
md.push('')
md.push('Counts are elements, so one rule used forty times counts forty. The masthead, the bottom nav and the page frame are counted once in the shell row and left out of every other row. A sheet or menu row counts only what is inside the sheet or menu. The "where" column is the audit\'s best guess at the rule that sets the value: the most specific matching rule, the later one on a tie; "(inherited)" means an ancestor sets it.')
md.push('')
md.push('## Totals')
md.push('')
md.push(`| Screens read | Elements read | Shadow | Gradient | Colour | Font | Weight | All |`)
md.push(`|---|---|---|---|---|---|---|---|`)
md.push(`| ${results.length} | ${els} | ${total.shadow} | ${total.gradient} | ${total.colour} | ${total.font} | ${total.weight} | ${all} |`)
md.push('')
md.push(`Distinct sources (rule and file) behind those: ${[...byWhere.values()].length}. Run time: ${secs} seconds.`)
md.push('')
md.push('## Per screen')
md.push('')
md.push('| Screen | Elements | Shadow | Gradient | Colour | Font | Weight | All |')
md.push('|---|---|---|---|---|---|---|---|')
for (const r of results) md.push(`| ${esc(r.name)} | ${r.elements} | ${r.counts.shadow} | ${r.counts.gradient} | ${r.counts.colour} | ${r.counts.font} | ${r.counts.weight} | ${sumOf(r)} |`)
md.push('')
md.push('## Worst five screens')
md.push('')
for (const r of worst) md.push(`- ${r.name}: ${sumOf(r)} (shadow ${r.counts.shadow}, gradient ${r.counts.gradient}, colour ${r.counts.colour}, font ${r.counts.font}, weight ${r.counts.weight})`)
md.push('')
md.push('## By file')
md.push('')
md.push('| File | All | Shadow | Gradient | Colour | Font | Weight |')
md.push('|---|---|---|---|---|---|---|')
for (const f of [...byFile.values()].sort((a, b) => b.n - a.n)) md.push(`| ${esc(f.file)} | ${f.n} | ${f.shadow} | ${f.gradient} | ${f.colour} | ${f.font} | ${f.weight} |`)
md.push('')
md.push('## Top sources in each check')
md.push('')
for (const c of CATS) {
  const list = [...byWhere.values()].filter(e => e.cat === c).sort((a, b) => b.n - a.n)
  md.push(`### ${c[0].toUpperCase() + c.slice(1)} (${total[c]} across ${list.length} sources)`)
  md.push('')
  if (!list.length) { md.push('None found.'); md.push(''); continue }
  md.push('| Count | Screens | Where | Values |')
  md.push('|---|---|---|---|')
  for (const e of list.slice(0, 15)) md.push(`| ${e.n} | ${e.screens.size} | \`${esc(e.where)}\` | ${esc([...e.values].slice(0, 3).join('; ').slice(0, 120))} |`)
  md.push('')
  const vs = [...values[c].entries()].sort((a, b) => b[1] - a[1]).slice(0, 12)
  md.push(`Most common values: ${vs.map(([v, n]) => `\`${esc(v)}\` (${n})`).join(', ')}.`)
  md.push('')
}
md.push('## Not reached')
md.push('')
if (!unreachable.length && !fatal) md.push('Every screen on the list was reached.')
for (const u of unreachable) md.push(`- ${u.name}: ${u.why}`)
if (fatal) md.push(`- The walk stopped early: ${fatal}`)
if (pageErrors.length) { md.push(''); md.push(`Page errors during the walk: ${[...new Set(pageErrors)].slice(0, 5).map(e => `\`${esc(e)}\``).join('; ')}.`) }
md.push('')
md.push('Only the night palette and English are read here. Day mode and the skins are held by scripts/skinprobe.ts, nightcontrast.mjs and paletteqa.mjs. A skin swatch in Settings is read in the scope of the skin it offers, because that is the palette it paints.')
md.push('')
const report = md.join('\n')

say('')
say(`TOTALS  ${results.length} screens, ${els} elements: shadow ${total.shadow}, gradient ${total.gradient}, colour ${total.colour}, font ${total.font}, weight ${total.weight} (all ${all})`)
say('\nWORST FIVE')
for (const r of worst) say(`  ${r.name}: ${sumOf(r)}`)
say('\nTOP SOURCES')
for (const c of CATS) {
  const list = [...byWhere.values()].filter(e => e.cat === c).sort((a, b) => b.n - a.n).slice(0, 5)
  for (const e of list) say(`  ${c.padEnd(8)} ${String(e.n).padStart(5)}  ${e.where}`)
}
say('\nBY FILE')
for (const f of [...byFile.values()].sort((a, b) => b.n - a.n).slice(0, 12)) say(`  ${String(f.n).padStart(5)}  ${f.file}`)
if (pageErrors.length) { say('\nPAGE ERRORS'); for (const e of [...new Set(pageErrors)].slice(0, 5)) say(`  ${e}`) }
if (unreachable.length) { say('\nNOT REACHED'); for (const u of unreachable) say(`  ${u.name}: ${u.why}`) }
if (OUT) { writeFileSync(OUT, report); say(`\nwritten to ${OUT}`) }
say(`run time ${secs}s`)
const failed = all > 0 || !!fatal
say(failed ? `\nFOUNDATION AUDIT FAILED (${all} found${fatal ? ', walk stopped early' : ''})` : '\nFOUNDATION AUDIT PASSED: no shadow, gradient, stray colour or stray font on any screen read')
process.exit(failed ? 1 : 0)
