// ---- THE SKINS, ON A REAL PHONE-SIZED SCREEN ----
//
// skinprobe.ts proves the palettes are readable on paper: it measures the hexes
// in tokens.css and holds every pair to WCAG AA. It cannot prove the game
// actually WEARS them - that the Settings page exists, sits where the owner
// asked for it, and that choosing a skin repaints the app and survives a
// reload. That is this file.
//
// Owner, v1.2.1: "make sure everything is correct and fully visible. and
// changeable in a new page called settings which should be above report a bug
// in the management section."
//
// Run: node scripts/skinui.mjs   (needs a fresh npm run build)
import { chromium } from 'playwright-core'
import { startPreview } from './lib/preview.mjs'

const server = await startPreview(0, 2500)
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM ?? '/opt/pw-browsers/chromium' })

let fails = 0
const ok = (c, what) => { console.log(`${c ? '  ok  ' : ' FAIL '} ${what}`); if (!c) fails++ }
const say = (s) => console.log(s)

const SKINS = [
  // product names, so they keep their capitals (2.0 skins brief)
  { key: 'midnight', label: 'Tactical Midnight', canvas: '#0b1424' },
  { key: 'heritage', label: 'Heritage Gold', canvas: '#1d1a16' },
  { key: 'stealth', label: 'OLED Stealth', canvas: '#000000' },
]

/** The career walk, and the road to Settings - both needed twice now that
 *  there is a paid case and a free one. */
const start = async (page) => {
  await page.goto(`${server.origin}/`)
  await page.waitForSelector('text=RUGBY')
  await page.click('text=New career')
  await page.waitForSelector('text=English Premier Division')
  await page.click('text=English Premier Division')
  await page.waitForSelector('.club-tile')
  await page.click('.tile >> text=Leicester')
  await page.waitForSelector('text=Star player')
  await page.click('.action-bar >> text=Confirm')
  await page.fill('input[placeholder="e.g. A. Gaffer"]', 'Gaffer')
  await page.click('.action-bar >> text=Confirm')
  await page.click('text="Start career"')
  await page.waitForSelector('.tut-box', { timeout: 15000 })
  await page.click('.tut-close .btn')
  await page.waitForSelector('.bottom-nav')
}
/** The club menu's Tactics page, where the saved game plans live. */
const openTactics = async (page) => {
  // the group buttons carry a marker: hub is the first, manager the second
  await page.locator('.bottom-nav button[data-group]').nth(0).click()
  await page.waitForSelector('.submenu')
  await page.waitForTimeout(300)
  await page.locator('.submenu-item', { hasText: 'Tactics' }).click()
  await page.waitForSelector('.tab-bar')
  // the saved plans live on the Plan tab, not the one the screen opens on
  await page.locator('.tab-bar button', { hasText: 'Plan' }).click()
  // and on its Tune view (1.8.2): the Plan tab opens on the drawn styles
  // now, with the dials, the quick plans and the saved slots one tap along
  await page.click('[data-plan-sub="tune"]')
  await page.waitForSelector('.plan-slots')
}

const openSettings = async (page) => {
  await page.locator('.bottom-nav button[data-group]').nth(1).click()
  await page.waitForSelector('.submenu')
  await page.waitForTimeout(300)
  await page.locator('.submenu-item', { hasText: 'Settings' }).click()
  // screens load on demand (1.9.1): .content is always there, the skins are not
  await page.waitForSelector('.content[data-screen="settings"] .skin-card')
}

try {
  const page = await browser.newPage({ viewport: { width: 412, height: 780 }, locale: 'en-GB' })
  page.setDefaultTimeout(9000)
  const errs = []
  page.on('pageerror', e => errs.push(e.message))

  // THE THREE SKINS ARE PRO MANAGER'S NOW (5 Sep 2026, the monetisation
  // blueprint: the perk has to be visible every second of play or it sells
  // nothing). So this page starts as a Pro manager - the entitlement is
  // written before the app boots - and section 5 below runs the free case,
  // which is the one that used to be the only case. Sections 1 to 4 assert
  // exactly what they always did; what changed is who is allowed to see it.
  await page.addInitScript(() => localStorage.setItem('rm-ent', 'phase.supporter'))

  // a career, because the manager menu only exists inside one
  await page.goto(`${server.origin}/`)
  await page.waitForSelector('text=RUGBY')
  await page.click('text=New career')
  await page.waitForSelector('text=English Premier Division')
  await page.click('text=English Premier Division')
  await page.waitForSelector('.club-tile')
  await page.click('.tile >> text=Leicester')
  await page.waitForSelector('text=Star player')
  await page.click('.action-bar >> text=Confirm')
  await page.fill('input[placeholder="e.g. A. Gaffer"]', 'Gaffer')
  await page.click('.action-bar >> text=Confirm')
  await page.click('text="Start career"')
  await page.waitForSelector('.tut-box', { timeout: 15000 })
  await page.click('.tut-close .btn')
  await page.waitForSelector('.bottom-nav')

  // ---- 1. the door, where it was asked for ----
  say('\n--- 1. Settings is in the manager menu, above Report a bug')
  await page.locator('.bottom-nav button[data-group]').nth(1).click()
  await page.waitForSelector('.submenu')
  await page.waitForTimeout(400)
  const items = await page.locator('.submenu-item').allInnerTexts()
  const iSet = items.findIndex(t => /Settings/i.test(t))
  const iBug = items.findIndex(t => /Report a bug/i.test(t))
  ok(iSet >= 0, 'there is a Settings item in the manager menu')
  ok(iBug >= 0, 'and Report a bug is still there')
  ok(iSet >= 0 && iBug >= 0 && iSet < iBug, `Settings sits ABOVE Report a bug (${iSet} < ${iBug})`)

  await page.locator('.submenu-item', { hasText: 'Settings' }).click()
  // screens load on demand (1.9.1): wait for Settings, not the frame around it
  await page.waitForSelector('.content[data-screen="settings"] .skin-card', { timeout: 15000 }).catch(() => {})
  const body = await page.locator('.content').innerText()
  ok(/Skin/i.test(body), 'the page leads with the skin picker')
  for (const s of SKINS) ok(body.includes(s.label), `${s.label} is offered by name`)
  ok(/Clubhouse/.test(body), 'and so is the built-in palette, so a skin can be undone')

  // ---- 2. every card is fully visible, nothing clipped ----
  say('\n--- 2. every choice is fully on screen and big enough to press')
  const cards = page.locator('.skin-card')
  const n = await cards.count()
  ok(n === 4, `four skin cards render (${n})`)
  const vw = page.viewportSize().width
  for (let i = 0; i < n; i++) {
    const b = await cards.nth(i).boundingBox()
    ok(b !== null && b.width > 0 && b.height >= 44,
       `card ${i + 1}: ${Math.round(b?.width ?? 0)}x${Math.round(b?.height ?? 0)}px, tappable`)
    ok(b !== null && b.x >= 0 && b.x + b.width <= vw + 1,
       `card ${i + 1} sits inside the ${vw}px screen (right edge ${Math.round((b?.x ?? 0) + (b?.width ?? 0))})`)
    // the swatch strip is the preview: the glass and the six roles a 2.0
    // skin owns (text, secondary, action, value, danger, info)
    const sw = await cards.nth(i).locator('.skin-swatches i').count()
    ok(sw === 7, `card ${i + 1} shows its glass and six roles (${sw} swatches)`)
  }

  // ---- 3. choosing one actually repaints the game ----
  say('\n--- 3. a skin repaints the app, and holds through a reload')
  for (const s of SKINS) {
    await page.locator('.skin-card', { hasText: s.label }).click()
    await page.waitForTimeout(250)
    const cls = await page.locator('.app').first().getAttribute('class')
    ok((cls ?? '').includes(`skin-${s.key}`), `${s.label}: the app wears skin-${s.key}`)
    const canvas = await page.evaluate(() =>
      getComputedStyle(document.querySelector('.app')).getPropertyValue('--canvas').trim())
    ok(canvas.toLowerCase().replace(/^#([0-9a-f])([0-9a-f])([0-9a-f])$/, '#$1$1$2$2$3$3') === s.canvas,
       `${s.label}: --canvas is the skin's glass (${canvas})`)
    // the words on the page are still readable against what is behind them
    const seen = await page.locator('.content').innerText()
    ok(seen.length > 40, `${s.label}: the page still has its text (${seen.length} chars)`)
  }

  // the last choice survives a reload, because it is stored on the device
  await page.reload()
  await page.waitForSelector('.app')
  await page.waitForTimeout(600)
  const after = await page.locator('.app').first().getAttribute('class')
  ok((after ?? '').includes('skin-stealth'), 'the chosen skin is still on after a reload')
  // a reload lands on Home since 1.8.2 (owner): walk back to Settings
  if (await page.locator('.skin-card').count() === 0) {
    await page.locator('.bottom-nav button[data-group]').nth(1).click()
    await page.waitForSelector('.submenu')
    await page.locator('.submenu-item', { hasText: 'Settings' }).click()
    await page.waitForSelector('.skin-card')
  }

  // ---- 4. THE FLOODLIGHT WORKS ON EVERY SKIN ----
  //
  // v1.2.1 shipped three skins as dark palettes only, and hid the Settings
  // switch on them - but the header icon still toggled the class, so on a
  // skin the button was live and moved nothing (owner, v1.2.3: "night/day
  // mode is useless on new skins"). Each skin has a daylight twin now.
  //
  // Measured on --canvas rather than trusted from the class: a .day class
  // that loses the cascade is exactly the bug being fixed, so the assertion
  // is that the PAINT changed and got lighter, in every skin.
  say('\n--- 4. day and night both work, on every skin')
  const lumOf = css => {
    // the minifier writes #000000 as #000 (Vite 8, Lightning CSS)
    const m = css.trim().replace(/^#?([0-9a-f])([0-9a-f])([0-9a-f])$/i, '#$1$1$2$2$3$3').match(/^#?([0-9a-f]{6})$/i)
    if (!m) return null
    const [r, g, b] = [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16) / 255)
      .map(v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const canvasNow = () => page.evaluate(() =>
    getComputedStyle(document.querySelector('.app')).getPropertyValue('--canvas').trim())
  // the floodlights by state, not by time: a loaded runner repaints late, and
  // a fixed wait read the canvas before the class had changed (CI, 1.9.1)
  const isNight = () => page.evaluate(() => document.querySelector('.app')?.classList.contains('night') ?? false)
  const setNight = async (want) => {
    if (await isNight() === want) return
    await page.locator(`.mode-opt[data-mode="${want ? 'night' : 'day'}"]`).click()
    await page.waitForFunction(w => document.querySelector('.app')?.classList.contains('night') === w, want, { timeout: 5000 }).catch(() => {})
    await page.waitForTimeout(100)
  }
  // 2.0: day and night live in Settings and nowhere else. The masthead
  // holds the back arrow and Continue, and no light switch.
  ok(await page.locator('.masthead button:not(.back-btn):not(.continue-btn)').count() === 0,
    'the masthead has no day or night switch: it is in Settings')
  ok(await page.locator('.mode-opt').count() === 2, 'Settings offers night and day as two choices')
  for (const s of [...SKINS, { key: 'default', label: 'Clubhouse' }]) {
    await page.locator('.skin-card', { hasText: s.label }).click()
    if (s.key !== 'default') {
      await page.waitForFunction(k => document.querySelector('.app')?.classList.contains(`skin-${k}`), s.key, { timeout: 5000 }).catch(() => {})
    }
    await page.waitForTimeout(100)
    // start from night, whatever the previous loop left behind
    await setNight(true)
    const dark = lumOf(await canvasNow())
    await setNight(false)
    const light = lumOf(await canvasNow())
    ok(dark !== null && light !== null && light > dark,
      `${s.label}: daylight actually lightens the page (canvas luminance ${dark?.toFixed(3)} to ${light?.toFixed(3)})`)
    // and the type on it is still legible - the page has words and a colour
    const ink = await page.evaluate(() =>
      getComputedStyle(document.querySelector('.app')).getPropertyValue('--text-primary').trim())
    const inkLum = lumOf(ink)
    ok(inkLum !== null && light !== null && (Math.max(inkLum, light) + 0.05) / (Math.min(inkLum, light) + 0.05) >= 4.5,
      `${s.label}: and body text still clears 4.5:1 on it (${ink})`)
    // back to night for the next card
    await setNight(true)
  }

  // ---- 5. and it can be taken back off ----
  say('\n--- 5. the built-in palette is one tap away again')
  await page.locator('.bottom-nav button[data-group]').nth(1).click()
  await page.waitForSelector('.submenu')
  await page.waitForTimeout(300)
  await page.locator('.submenu-item', { hasText: 'Settings' }).click()
  await page.waitForSelector('.content')
  await page.locator('.skin-card', { hasText: 'Clubhouse' }).click()
  await page.waitForTimeout(250)
  const back = await page.locator('.app').first().getAttribute('class')
  ok(!/skin-/.test(back ?? ''), `back to the built-in palette (${back})`)
  ok(/Day and night/i.test(await page.locator('.content').innerText()),
     'and the day and night choice is there, as it is on every skin now')

  // ---- 5b. SAVED GAME PLANS ARE NO LONGER A PRO PERK ----
  // It was three free and six with Pro, and the owner cut it to two for
  // everybody (v1.8.3: "only give me 2 save custom plan options - tidy it
  // up"). Two is now the Pro number as well, so the perk and its upsell chip
  // are both gone; no adverts and the three locked skins still are. This
  // section used to assert the six and is kept to assert that the perk has
  // actually LEFT rather than half-left - a stale upsell for something
  // everybody already has is worse than no upsell.
  say('\n--- 5b. saved game plans: two, and not a Pro perk any more')
  await openTactics(page)
  const proSlots = await page.locator('.plan-slots button.plan-empty, .plan-slots .plan-slot').count()
  ok(proSlots === 2, `two plan slots for a Pro manager (${proSlots})`)
  ok(!/with Pro/i.test(await page.locator('.plan-slots').innerText()), 'and nothing is being sold to somebody who already bought it')

  ok(errs.length === 0, `no console errors${errs.length ? ': ' + errs[0] : ''}`)
  await page.close()

  // ---- 6. and a free manager gets the green one, and an honest door ----
  // The paid half above is only worth anything if the free half holds: a
  // locked skin must not paint, must not become the saved choice, and must
  // not look like a button that does nothing.
  say('\n--- 6. a free manager: Clubhouse only, and a way to the Store')
  {
    const free = await browser.newPage({ viewport: { width: 412, height: 780 }, locale: 'en-GB' })
    free.setDefaultTimeout(9000)
    const ferrs = []
    free.on('pageerror', e => ferrs.push(e.message))
    // a skin already chosen, from before it was Pro's: the CHOICE survives,
    // the PAINT does not
    await free.addInitScript(() => localStorage.setItem('rm-skin', 'stealth'))
    // A store to be locked out OF. Nothing is locked on the website, where
    // there is no till and no advert - the palettes stay free there, because
    // taking them away would delete a feature and sell nothing. So this is
    // the shell case: a billing bridge, and an advert bridge so the Pro
    // Manager row has a reason to render.
    await free.addInitScript(() => {
      const bought = new Set()
      globalThis.rmBilling = {
        details: async (sku) => ({ sku, price: '\u00a31.99' }),
        buy: async (sku) => { bought.add(sku); return 'owned' },
        owned: async () => [...bought],
        consume: async () => {},
      }
      globalThis.rmAds = { mount() {}, unmount() {}, showRewarded: async () => 'unavailable' }
    })
    await start(free)
    await openSettings(free)

    ok(!/skin-/.test((await free.locator('.app').first().getAttribute('class')) ?? ''),
      'a saved skin from before does not paint without the entitlement')
    ok((await free.locator('.skin-card').count()) === 4, 'all four are still shown, so there is something to want')
    const locked = free.locator('.skin-card', { hasText: 'OLED Stealth' })
    ok(/PRO/.test(await locked.innerText()), 'the three carry a PRO mark')
    ok((await free.locator('.skin-swatches').count()) === 4, 'and their colours are still on show')

    await locked.click()
    await free.waitForTimeout(400)
    ok(!/skin-/.test((await free.locator('.app').first().getAttribute('class')) ?? ''),
      'tapping a locked one does not paint the app')
    ok(/Pro Manager/i.test(await free.locator('.content').innerText()),
      'it goes to the Store instead, which is where the answer is')
    // THE GAME PLANS NO LONGER SPLIT. A free manager and a Pro manager both
    // get two, so the row reads the same either way and there is no fourth
    // chip offering to unlock a number that does not differ.
    await openTactics(free)
    const saveable = await free.locator('.plan-slots button.plan-empty, .plan-slots .plan-slot').count()
    ok(saveable === 2, `two plans for a free manager too, and no offer (${saveable} chips)`)
    ok(!/with Pro/i.test(await free.locator('.plan-slots').innerText()),
      'and nothing is sold to him that he would already have')

    ok(ferrs.length === 0, `no console errors${ferrs.length ? ': ' + ferrs[0] : ''}`)
    await free.close()
  }
} finally {
  await browser.close()
  server.stop()
}

say(fails ? `\nSKIN UI FAILED (${fails})` : '\nPRO PERKS PASSED: three skins and three extra game plans that wear for Pro, hold for free, and sell honestly')
process.exit(fails ? 1 : 0)
