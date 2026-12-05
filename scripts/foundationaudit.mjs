// 2.0 STAGE 4 PASS MARK: the foundation, measured on the painted page.
//
// The art bible says the interface is frosted glass with no shadows, no
// gradients, Barlow only, and colour only in its four roles. Opinions about a
// screenshot drift; computed styles do not. This walks every screen and tab,
// reads what the browser actually painted for each visible element, and
// counts what breaks the bible. It also saves a screenshot of every screen,
// so the before and after can be shown side by side.
//
//   npx vite build && PW_CHROMIUM=/usr/bin/google-chrome node scripts/foundationaudit.mjs [shotsDir]
//
// Allowed: shadows on the focus ring and on discs (.disc), gradients in the
// world layer (.world, .sky), the token colours below plus transparent and
// translucent versions of them.
import { chromium } from 'playwright-core'
import { mkdirSync, writeFileSync } from 'node:fs'
import { writeSync } from 'node:fs'
import { startPreview, until } from './lib/preview.mjs'

const say = s => writeSync(1, s + '\n')
const SHOTS = process.argv[2] ?? 'audit-shots'
mkdirSync(SHOTS, { recursive: true })

const SCREENS = [
  'home', 'inbox', 'squad', 'tactics', 'selection', 'fixtures', 'tables',
  'transfers', 'training', 'finances', 'club', 'press', 'nations', 'history',
  'legacy', 'medical', 'report', 'profile', 'saves', 'agency', 'wire', 'infra',
  'academy', 'jobs', 'handbook', 'about', 'dreamteam', 'offers',
]

// the bible's colours (night), as r,g,b
const TOKENS = {
  canvas: [26, 32, 30], text: [240, 244, 242], text2: [179, 189, 185],
  green: [52, 192, 111], gold: [233, 190, 104], red: [242, 122, 113], blue: [90, 169, 230],
  white: [255, 255, 255], black: [0, 0, 0],
}

const server = await startPreview(0, 3000)
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM ?? '/opt/pw-browsers/chromium' })
const report = {}
try {
  const page = await browser.newPage({ viewport: { width: 412, height: 915 } })
  page.setDefaultTimeout(8000)
  await page.addInitScript(() => { localStorage.setItem('rm-night', '1'); localStorage.setItem('rm-lang', 'en') })
  await page.goto(`${server.origin}/`)
  await page.waitForSelector('text=RUGBY', { timeout: 20000 })
  await page.evaluate(() => window.rugbyStore.getState().start('northampton', 'Foundation Audit'))
  await until(page, () => !!window.rugbyStore.getState().game && !!document.querySelector('.bottom-nav'), null, 5000)
  await page.locator('.tut-close .btn').click({ timeout: 4000 }).catch(() => {})

  for (const screen of SCREENS) {
    const went = await page.evaluate(s => { try { window.rugbyStore.getState().go(s); return true } catch { return false } }, screen)
    if (!went) continue
    await page.waitForTimeout(250)
    await page.screenshot({ path: `${SHOTS}/${screen}.png` })
    report[screen] = await page.evaluate(TOKENS => {
      const near = (rgb) => Object.values(TOKENS).some(t => Math.abs(t[0] - rgb[0]) + Math.abs(t[1] - rgb[1]) + Math.abs(t[2] - rgb[2]) <= 24)
      const parse = c => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,/]+/).map(Number); return { rgb: p.slice(0, 3), a: p[3] ?? 1 } }
      const out = { shadows: 0, gradients: 0, fonts: new Set(), offColours: new Set(), elements: 0 }
      for (const el of document.querySelectorAll('body *')) {
        const r = el.getBoundingClientRect()
        if (!r.width || !r.height || r.bottom < 0 || r.top > innerHeight) continue
        const cs = getComputedStyle(el)
        if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) continue
        out.elements++
        const inWorld = el.closest('.world, .sky, .disc, canvas')
        if (!inWorld && !el.matches(':focus-visible')) {
          // a SHADOW is a layer with blur, or one thrown outside the box; a
          // hairline keyline (0 0 0 1px) or an inset bar is a border, and stays
          const real = v => v !== 'none' && v.split(/,(?![^(]*\))/).some(l => {
            const n = (l.match(/-?\d*\.?\d+px/g) || []).map(parseFloat)
            const [x = 0, y = 0, blur = 0] = n
            return blur > 0 || (!/inset/.test(l) && (x !== 0 || y !== 0))
          })
          if (real(cs.boxShadow)) out.shadows++
          if (real(cs.textShadow)) out.shadows++
          if (/gradient\(/.test(cs.backgroundImage)) out.gradients++
        }
        for (const f of cs.fontFamily.split(',')) { const n = f.trim().replace(/["']/g, ''); if (n) { out.fonts.add(n); break } }
        if (inWorld) continue
        for (const prop of ['color', 'backgroundColor', 'borderTopColor']) {
          const p = parse(cs[prop]); if (!p || p.a === 0) continue
          if (prop === 'borderTopColor' && cs.borderTopWidth === '0px') continue
          if (!near(p.rgb)) out.offColours.add(`rgb(${p.rgb.join(',')})`)
        }
      }
      return { ...out, fonts: [...out.fonts], offColours: [...out.offColours] }
    }, TOKENS)
  }
} finally {
  await browser.close()
  server.stop?.()
}

let sh = 0, gr = 0, oc = new Set(), fonts = new Set()
for (const [s, r] of Object.entries(report)) {
  sh += r.shadows; gr += r.gradients; r.offColours.forEach(c => oc.add(c)); r.fonts.forEach(f => fonts.add(f))
  say(`  ${s.padEnd(10)} shadows ${String(r.shadows).padStart(3)}  gradients ${String(r.gradients).padStart(3)}  off-token colours ${r.offColours.length}`)
}
const badFonts = [...fonts].filter(f => !/^Barlow( Semi Condensed)?$/.test(f) && !/system-ui|sans-serif/.test(f))
say(`\nTOTAL across ${Object.keys(report).length} screens: shadows ${sh}, gradients ${gr}, off-token colours ${oc.size}, fonts ${[...fonts].join(' / ')}`)
writeFileSync(`${SHOTS}/report.json`, JSON.stringify(report, null, 2))
const pass = sh === 0 && gr === 0 && oc.size === 0 && badFonts.length === 0
say(pass ? 'FOUNDATION AUDIT PASSED' : 'FOUNDATION AUDIT: not there yet (expected before stage 4)')
process.exit(pass ? 0 : 1)
