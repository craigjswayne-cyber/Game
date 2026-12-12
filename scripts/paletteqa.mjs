// The two-accent contract.
//
// The colour system lives in src/ui/tokens.css: night (default) and day from
// one variable swap, semantic roles only, green = positive/actionable, gold =
// value/attention, red = loss/risk, key numbers neutral, hero gradient on the
// club header and matchday hero only. scripts/tokenlint.ts guarantees no hex
// escapes the token file; THIS probe guarantees the rendered page honours the
// meanings. Red on any tree before the token system: the anchors resolve to
// the old palette or to nothing at all.
//
// Run: node scripts/paletteqa.mjs   (needs a fresh npm run build)
import { chromium } from 'playwright-core'
import { startPreview } from './lib/preview.mjs'
import { ok, failures } from './lib/probe.mjs'

const server = await startPreview(0, 2500)
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM ?? '/opt/pw-browsers/chromium' })

const hex = (h) => {
  const n = h.replace('#', '')
  return `rgb(${parseInt(n.slice(0, 2), 16)}, ${parseInt(n.slice(2, 4), 16)}, ${parseInt(n.slice(4, 6), 16)})`
}

const readTokens = (page) => page.evaluate(() => {
  const el = document.querySelector('.app') ?? document.documentElement
  const cs = getComputedStyle(el)
  // the build's CSS minifier writes #ffffff as #fff (Vite 8, 1.9.1): read
  // every short hex at full length so the comparisons below stay exact
  const get = (t) => cs.getPropertyValue(t).trim().toLowerCase()
    .replace(/#([0-9a-f])([0-9a-f])([0-9a-f])(?![0-9a-f])/g, '#$1$1$2$2$3$3')
  return {
    night: el.classList?.contains('night') ?? false,
    canvas: get('--canvas'), s1: get('--surface-1'), border: get('--border'),
    tp: get('--text-primary'), ts: get('--text-secondary'), tm: get('--text-muted'),
    primary: get('--primary'), gold: get('--gold'), danger: get('--danger'),
    positive: get('--text-positive'), hero: get('--hero-gradient'),
  }
})

try {
  // ---- NIGHT IS THE DEFAULT: no localStorage at all ----
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })
  await page.goto(`${server.origin}/`)
  await page.waitForSelector('text=RUGBY', { timeout: 15000 })
  const t = await readTokens(page)
  ok(t.night, 'a fresh install opens under the floodlights (night default)')
  ok(t.canvas === '#1a201e', `night canvas #1a201e (saw ${t.canvas})`)
  ok(t.s1 === '#242b29', `night surface-1 #242b29 (saw ${t.s1})`)
  ok(t.border === '#333c3a', `night border #333c3a (saw ${t.border})`)
  ok(t.tp === '#f0f4f2' && t.ts === '#b3bdb9' && t.tm === '#a5afa9',
    `chalk text ramp resolves (saw ${t.tp}/${t.ts}/${t.tm})`)
  ok(t.primary === '#34c06f' && t.gold === '#e9be68' && t.danger === '#f27a71',
    `the three signals resolve: green ${t.primary}, gold ${t.gold}, red ${t.danger}`)
  ok(t.positive === '#34c06f', 'the --text-positive alias follows --primary through the mode')
  ok(t.hero.includes('#16523a') && t.hero.includes('#135c39'), 'night hero gradient is the deep green pair')

  // ---- into a save: the applied rules ----
  await page.click('text=New career')
  await page.waitForSelector('text=English Premier Division')
  await page.click('text=English Premier Division')
  await page.waitForSelector('.club-tile')
  await page.click('.tile >> text=Northampton')
  await page.waitForSelector('text=Star player')
  await page.click('.action-bar >> text=Confirm')
  await page.fill('input[placeholder="e.g. A. Gaffer"]', 'Palette QA')
  await page.click('.speech-tile >> text=Forward dominance')
  await page.click('.action-bar >> text=Confirm')
  await page.click('text=Start career')
  await page.waitForSelector('.tut-box', { timeout: 15000 })
  await page.click('.tut-close .btn')
  await page.waitForSelector('.masthead', { timeout: 20000 })
  await page.waitForTimeout(600)

  const chrome = await page.evaluate(() => {
    const bg = (sel) => {
      const el = document.querySelector(sel)
      if (!el) return null
      const cs = getComputedStyle(el)
      return { image: cs.backgroundImage, color: cs.backgroundColor, ink: cs.color }
    }
    const filledPrimary = [...document.querySelectorAll('button')].filter(b => {
      const c = getComputedStyle(b).backgroundColor
      return c === 'rgb(52, 192, 111)'
    })
    const board = document.querySelector('.hm-row[data-w="board"]')
    return {
      masthead: bg('.masthead'), nav: bg('.bottom-nav'), continueBtn: bg('.continue-btn'),
      filledPrimaryCount: filledPrimary.length,
      boardNumber: board ? getComputedStyle(board.querySelector('.hm-v')).color : null,
    }
  })
  // 2.0 stage 4 (the Art Bible): no gradients on the interface. The club
  // header is glass like every panel, its ink the reading ink.
  ok(!!chrome.masthead && chrome.masthead.image === 'none' && chrome.masthead.ink === hex('f0f4f2'),
    'the club header is glass with the reading ink, no gradient')
  ok(!!chrome.nav && !chrome.nav.image.includes('22, 82, 58') && !chrome.nav.image.includes('52, 192, 111'),
    'the bottom nav does not - the gradient is rationed to its two homes')
  ok(!!chrome.continueBtn && chrome.continueBtn.color === hex('34c06f') && chrome.continueBtn.ink === hex('070d0a'),
    'Continue is the filled primary action, on-primary ink')
  ok(chrome.filledPrimaryCount <= 1,
    `at most one filled-primary button in the view (saw ${chrome.filledPrimaryCount})`)
  // Home's rows (12 Dec) are settings-style: the value is the quiet ink,
  // and still never the action green
  ok(chrome.boardNumber === hex('b3bdb9'),
    `a key number renders in a reading ink, not green (saw ${chrome.boardNumber})`)

  const nav = await page.evaluate(() => {
    const btns = [...document.querySelectorAll('.bottom-nav button')]
    const active = btns.find(b => b.classList.contains('active'))
    const idle = btns.find(b => !b.classList.contains('active'))
    return { active: active && getComputedStyle(active).color, idle: idle && getComputedStyle(idle).color }
  })
  ok(nav.active === hex('34c06f'), `the selected nav icon is primary (saw ${nav.active})`)
  ok(nav.idle === hex('a5afa9'), `a resting nav icon is muted, not coloured (saw ${nav.idle})`)
  await page.close()

  // ---- DAY: the same names, the other values ----
  const day = await browser.newPage({ viewport: { width: 390, height: 844 } })
  await day.addInitScript(() => localStorage.setItem('rm-night', '0'))
  await day.goto(`${server.origin}/`)
  await day.waitForSelector('text=RUGBY', { timeout: 15000 })
  const d = await readTokens(day)
  ok(!d.night, 'rm-night=0 turns the daylight on')
  ok(d.canvas === '#f1f4f1' && d.s1 === '#ffffff', `day surfaces resolve (saw ${d.canvas}/${d.s1})`)
  ok(d.primary === '#0f7a43' && d.gold === '#7a5a12' && d.danger === '#c0362c',
    `day signals resolve: green ${d.primary}, gold ${d.gold}, red ${d.danger}`)
  ok(d.positive === '#0f7a43', 'the alias follows the mode: --text-positive is the day green')
  await day.close()

  console.log(failures() ? `PALETTE QA FAILED (${failures()})` : 'PALETTE QA PASSED: two accents, both modes, meanings held')
  process.exitCode = failures() ? 1 : 0
} catch (e) {
  console.error('PALETTE QA FAILED:', String(e).slice(0, 400))
  process.exitCode = 1
} finally {
  await browser.close()
  server.stop()
}
