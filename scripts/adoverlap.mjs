// Probe: with the shell's advert bridge and a banner drawn where the plugin
// draws it (above the home indicator, over the web view), no control anywhere
// on the way through a match lies under it. Both match screens.
//
// Owner, 2.0.3, from an iPhone: "Advert sitting over the play button".
//
// The banner here is a stand-in: a 60 px strip standing 34 px off the foot,
// with the safe area set as the shell sets it. What a real device draws can
// only be seen on a device.
//
// Run: node scripts/adoverlap.mjs   (needs a fresh npm run build)
//      SHOTS=/tmp/dir keeps screenshots
import { chromium } from 'playwright-core'
import { readFileSync, mkdirSync } from 'node:fs'
import { startPreview, done } from './lib/preview.mjs'
import { toKickOff, takeField } from './lib/kickoff.mjs'

const SHOTS = process.env.SHOTS
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
const BAR = 34, AD = 60
let fails = 0
const ok = (c, what) => { console.log(`${c ? '  ok  ' : 'FAIL  '}${what}`); if (!c) fails++ }
const BRIDGE = readFileSync('packaging/shell/ads-bridge.js', 'utf8')
const ADS = JSON.parse(readFileSync('packaging/shell/ads.json', 'utf8'))
const server = await startPreview(0, 3000)
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM ?? '/opt/pw-browsers/chromium' })

/** every button on the page (the 3D screen's shadow root too) that shows under the banner */
const under = (page) => page.evaluate(() => {
  const ad = document.getElementById('fake-ad')
  if (!ad || ad.style.display === 'none') return null
  const a = ad.getBoundingClientRect()
  const out = []
  const walk = root => {
    for (const el of root.querySelectorAll('*')) {
      if (el.shadowRoot) walk(el.shadowRoot)
      if (!el.matches('button, a[href], input, select, summary, [role=button]')) continue
      const cs = getComputedStyle(el)
      if (cs.visibility === 'hidden' || cs.pointerEvents === 'none') continue
      let r = el.getBoundingClientRect()
      let box = { l: r.left, t: r.top, r: r.right, b: r.bottom }
      // only what a scrolling parent lets through counts
      for (let p = el.parentElement; p; p = p.parentElement) {
        const s = getComputedStyle(p)
        if (!/(auto|scroll|hidden)/.test(s.overflowY)) continue
        const q = p.getBoundingClientRect()
        box = { l: Math.max(box.l, q.left), t: Math.max(box.t, q.top), r: Math.min(box.r, q.right), b: Math.min(box.b, q.bottom) }
      }
      if (box.r - box.l < 2 || box.b - box.t < 2) continue
      if (box.b > a.top + 0.5 && box.t < a.bottom - 0.5) out.push((el.getAttribute('aria-label') || el.textContent || el.tagName).trim().slice(0, 30) + ' @' + Math.round(box.b) + '>' + Math.round(a.top))
    }
  }
  walk(document)
  return out
})

async function open(screen) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, locale: 'en-GB' })
  page.setDefaultTimeout(30000)
  await page.addInitScript(screen => {
    let a = 1
    Math.random = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
    localStorage.setItem('rm-night', '1')
  }, screen)
  await page.addInitScript(([cfg, BAR, AD]) => {
    globalThis.__phaseAds = { platform: 'ios', testing: true, testDevices: [], ios: cfg }
    const listeners = {}
    const fire = (ev, d) => (listeners[ev] ?? []).forEach(fn => fn(d))
    document.addEventListener('DOMContentLoaded', () => {
      const s = document.documentElement.style
      s.setProperty('--safe-area-inset-bottom', BAR + 'px')
      s.setProperty('--safe-area-inset-top', '47px')
    })
    const banner = on => {
      let el = document.getElementById('fake-ad')
      if (!el) {
        el = document.createElement('div'); el.id = 'fake-ad'; el.textContent = 'ADVERT'
        el.style.cssText = `position:fixed;left:0;right:0;bottom:${BAR}px;height:${AD}px;background:#fff;color:#000;z-index:2147483647;display:grid;place-items:center;font:700 20px sans-serif;pointer-events:none`
        document.body.appendChild(el)
      }
      el.style.display = on ? 'grid' : 'none'
      setTimeout(() => fire('bannerAdSizeChanged', on ? { width: 390, height: AD } : { width: 0, height: 0 }), 0)
    }
    const plugin = {
      addListener: async (ev, fn) => { (listeners[ev] ??= []).push(fn); return { remove() {} } },
      requestConsentInfo: async () => ({ canRequestAds: true }),
      trackingAuthorizationStatus: async () => ({ status: 'authorized' }),
      initialize: async () => {}, prepareRewardVideoAd: async () => ({}),
      showBanner: async () => banner(true), resumeBanner: async () => banner(true),
      hideBanner: async () => banner(false), removeBanner: async () => banner(false),
    }
    globalThis.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios', PluginHeaders: [{ name: 'AdMob' }], Plugins: {}, registerPlugin: n => n === 'AdMob' ? plugin : {} }
  }, [ADS.ios, BAR, AD])
  await page.addInitScript(BRIDGE)
  return page
}

async function check(page, what, shot) {
  await page.waitForTimeout(700)
  const u = await under(page)
  if (SHOTS && shot) await page.screenshot({ path: `${SHOTS}/${shot}.png` })
  ok(u === null || u.length === 0, `${what}: ${u === null ? 'no banner up' : u.length ? 'UNDER THE BANNER ' + JSON.stringify(u) : 'banner up, nothing under it'}`)
}

try {
  for (const screen of ['3d', 'classic']) {
    console.log(`--- the ${screen} match screen`)
    const page = await open(screen)
    await toKickOff(page, `${server.origin}/?match=${screen}&m3dspeed=3&hl=1`, p => check(p, 'on the way (Home and the week)', null))
    await takeField(page)
    await page.locator('[data-ctl=skip], [data-act=speed]').first().waitFor()
    await page.waitForTimeout(3000)
    await check(page, 'in play', `${screen}-play`)
    const seen = new Set()
    for (let i = 0; i < 80 && !seen.has('ft'); i++) {
      const where = await page.evaluate(() => {
        const deep = [document, ...[...document.querySelectorAll('[data-m3d]')].map(h => h.shadowRoot).filter(Boolean)]
        const has = s => deep.some(r => r.querySelector(s))
        const text = deep.map(r => r.querySelector('.tl:not([hidden])')?.dataset.view ?? '').join('')
        if (has('.ft-continue') || [...document.querySelectorAll('button')].some(b => /Continue to results/i.test(b.textContent))) return 'ft'
        if (text) return text
        return ''
      })
      if (where && !seen.has(where)) { seen.add(where); await check(page, where, `${screen}-${where}`) }
      if (where === 'ft') break
      // answer whatever waits, then on to the next break
      for (const sel of ['[data-pen=posts]', '[data-act=go]', 'button:has-text("Start second half")', 'button:has-text("Play the final quarter")', 'button:has-text("Take the points")']) {
        const b = page.locator(sel).first()
        if (await b.isVisible().catch(() => false)) await b.click({ timeout: 2000 }).catch(() => {})
      }
      if (await page.locator('.tl:not([hidden]) [data-bench-col], .squad-sheet').count()) {
        const row = page.locator('[data-bench-col] button:not([disabled]), .sheet-col >> nth=1').first()
        await row.click({ timeout: 2000 }).catch(() => {})
        await page.locator('[data-act=back], .tl-foot button, button:has-text("Back to the match")').last().click({ timeout: 2000 }).catch(() => {})
      }
      await page.locator('[data-ctl=skip]:not([disabled]), [data-act=speed]').first().click({ timeout: 2000 }).catch(() => {})
      await page.waitForTimeout(900)
    }
    ok(seen.has('ft'), 'reached full time')
    await page.waitForTimeout(1500)
    await check(page, 'full time, settled', `${screen}-ft2`)
    await page.close()
  }
} catch (e) { console.log('PROBE THREW ' + String(e).slice(0, 600)); fails++ }
console.log(fails ? `AD OVERLAP FAILED (${fails})` : 'AD OVERLAP PASSED')
await browser.close()
server.stop?.()
done(fails)
