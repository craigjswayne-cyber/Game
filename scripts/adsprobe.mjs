// Probe: the shell's advert bridge, in a real browser, against the real build.
//
// packaging/shell/ads-bridge.js is the only code that ever talks to an ad SDK,
// and it ships in the Android and iOS shells only. This drives the REAL bridge
// script over the REAL game, with the native plugin faked underneath it - the
// same seam a device has, one layer down. What it holds:
//
//   consent comes first: no banner and no spot is asked for until the consent
//     form has answered and the SDK has been initialised, in that order;
//   consent refused means no adverts and an untouched game, not a broken one;
//   a banner is asked for only where the game mounted a slot, with that
//     slot's unit id, at the bottom, and the page makes room for it
//     (--ad-inset feeds the bottom nav's padding) and gives the room back;
//   a sheet over the page hides the banner and closing it brings it back;
//   leaving the screen hides it, coming back resumes it (no second request);
//   a rewarded spot earns the favour only when the plugin said it was
//     rewarded: dismissed early is 'skipped', failed is 'unavailable', and
//     ten in a real day is the ceiling, and one spot at a time;
//   on iOS the consent form comes first and the tracking prompt second, and
//     neither a plugin that arrives late, refuses to listen, will not open the
//     form until the SDK is started, or never fills a banner leaves the game
//     with a broken bridge or a grey box.
//
// Run: node scripts/adsprobe.mjs   (needs a fresh npm run build)
import { chromium } from 'playwright-core'
import { startPreview, done } from './lib/preview.mjs'
import { writeSync, readFileSync } from 'node:fs'

// A PAGE WITH NO BANNER (1.9.17). Every page of a career carries one now, so
// "leave for a screen with no slot" needs a page that refuses: the game's own
// refusal is the press room's `data-no-ad` mark while a question waits, and
// the shell's FloorAd stands down for it. The mark is put on the Squad here
// rather than waiting for a journalist, and taken off by the next page.
const noSlot = async (page) => {
  await page.evaluate(() => {
    document.querySelectorAll('main.content > [data-probe-no-ad]').forEach(n => n.remove())
    window.rugbyStore.getState().go('squad')
  })
  await page.waitForTimeout(250)
  await page.evaluate(() => {
    const m = document.createElement('span'); m.hidden = true
    m.setAttribute('data-no-ad', ''); m.setAttribute('data-probe-no-ad', '')
    document.querySelector('main.content').appendChild(m)
  })
}

const say = (s) => writeSync(1, s + '\n')
let fails = 0
const ok = (c, what) => { say(`${c ? '  ok  ' : 'FAIL  '}${what}`); if (!c) fails++ }

const ADS = JSON.parse(readFileSync('packaging/shell/ads.json', 'utf8'))
const BRIDGE = readFileSync('packaging/shell/ads-bridge.js', 'utf8')

const server = await startPreview(0, 3000)
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM ?? '/opt/pw-browsers/chromium' })

/**
 * A page booted the way the shell boots it: window.__phaseAds, a Capacitor
 * global whose native side says it has an AdMob plugin, and the bridge script
 * itself, all before the game. The fake plugin keeps a log of every call and
 * fires the same events the real one does.
 *   consent: 'required' (form shown, then allowed) | 'refused' | 'none' (not in EEA)
 *   spot: 'reward' | 'dismiss' | 'fail' | 'noload'  - how a rewarded spot ends
 */
const openPage = async ({ platform = 'android', consent = 'required', spot = 'reward', att = 'notDetermined', plugin: quirk = 'ok' } = {}) => {
  const page = await browser.newPage({ viewport: { width: 412, height: 780 }, locale: 'en-GB' })
  page.setDefaultTimeout(9000)
  await page.addInitScript(() => localStorage.setItem('rm-night', '1'))
  await page.addInitScript(([platform, cfg, consent, spot, att, quirk]) => {
    globalThis.__phaseAds = { platform, testing: true, consentDebug: false, testDevices: [], [platform]: cfg }
    const log = []
    const listeners = {}
    const fire = (ev, data) => (listeners[ev] ?? []).forEach(fn => fn(data))
    const plugin = {
      addListener: async (ev, fn) => { (listeners[ev] ??= []).push(fn); return { remove: () => { listeners[ev] = listeners[ev].filter(f => f !== fn) } } },
      trackingAuthorizationStatus: async () => { log.push('trackingAuthorizationStatus'); return { status: att } },
      requestTrackingAuthorization: async () => { log.push('requestTrackingAuthorization') },
      requestConsentInfo: async () => {
        log.push('requestConsentInfo')
        if (consent === 'none') return { status: 'NOT_REQUIRED', canRequestAds: true, isConsentFormAvailable: false, privacyOptionsRequirementStatus: 'NOT_REQUIRED' }
        return { status: 'REQUIRED', canRequestAds: false, isConsentFormAvailable: true, privacyOptionsRequirementStatus: 'REQUIRED' }
      },
      showPrivacyOptionsForm: async () => { log.push('showPrivacyOptionsForm') },
      showConsentForm: async () => {
        log.push('showConsentForm')
        // the iPhone Simulator, 5 Sep: the first ask fails because Apple's
        // tracking alert owns the screen, and a later one works
        if (quirk === 'novc' && log.filter(x => x === 'showConsentForm').length < 2) throw new Error('No ViewController')
        // the plugin as shipped: it only wires its executors to itself inside
        // initialize(), so until that has run there is no view controller to
        // present the form on, however many times it is asked
        if (quirk === 'needsinit' && !log.some(x => x.startsWith('initialize'))) throw new Error('No ViewController')
        return { status: 'OBTAINED', canRequestAds: consent !== 'refused' }
      },
      initialize: async (o) => { log.push('initialize:' + (o?.maxAdContentRating ?? '')) },
      showBanner: async (o) => {
        log.push('showBanner:' + o.adId + ':' + o.position)
        if (quirk === 'nofill') return setTimeout(() => fire('bannerAdFailedToLoad', { code: 3, message: 'no fill' }), 0)
        // 'lateload': the advert arrives 600ms after the request, whatever has
        // been asked of the banner since (a device on a slow network)
        if (quirk === 'lateload') return setTimeout(() => { fire('bannerAdSizeChanged', { width: 320, height: 50 }); fire('bannerAdLoaded', {}) }, 600)
        setTimeout(() => fire('bannerAdSizeChanged', { width: 320, height: 50 }), 0)
      },
      // 'slow' is a device: the native view takes a few hundred ms to go and come
      hideBanner: async () => { log.push('hideBanner'); if (quirk === 'slow') await new Promise(r => setTimeout(r, 300)); setTimeout(() => fire('bannerAdSizeChanged', { width: 0, height: 0 }), 0) },
      resumeBanner: async () => { log.push('resumeBanner'); if (quirk === 'slow') await new Promise(r => setTimeout(r, 300)); setTimeout(() => fire('bannerAdSizeChanged', { width: 320, height: 50 }), 0) },
      removeBanner: async () => { log.push('removeBanner'); setTimeout(() => fire('bannerAdSizeChanged', { width: 0, height: 0 }), 0) },
      prepareRewardVideoAd: async (o) => { log.push('prepareRewardVideoAd:' + o.adId); if (spot === 'noload') throw new Error('no fill') ; return { adUnitId: o.adId } },
      showRewardVideoAd: async () => {
        log.push('showRewardVideoAd')
        setTimeout(() => {
          fire('onRewardedVideoAdShowed', {})
          if (spot === 'fail') return fire('onRewardedVideoAdFailedToShow', { code: 1, message: 'x' })
          if (spot === 'reward') fire('onRewardedVideoAdReward', { type: 'coin', amount: 1 })
          fire('onRewardedVideoAdDismissed', {})
        }, 30)
        return spot === 'reward' ? { type: 'coin', amount: 1 } : new Promise(() => {})
      },
    }
    if (quirk === 'throws') plugin.addListener = () => { throw new Error('plugin refused to listen') }
    const register = (name) => { const p = name === 'AdMob' ? plugin : {}; globalThis.Capacitor.Plugins[name] = p; return p }
    globalThis.Capacitor = {
      isNativePlatform: () => true,
      getPlatform: () => platform,
      PluginHeaders: quirk === 'missing' ? [{ name: 'Console', methods: [] }] : [{ name: 'AdMob', methods: [] }],
      Plugins: {},
    }
    // 'late' is the real shape of an iPhone: the natively injected Capacitor
    // carries PluginHeaders from the first byte of the document and gains
    // registerPlugin only when the app bundle loads, a moment AFTER this
    // script runs.
    if (quirk === 'late') setTimeout(() => { globalThis.Capacitor.registerPlugin = register }, 250)
    else globalThis.Capacitor.registerPlugin = register
    globalThis.__adlog = log
  }, [platform, ADS[platform], consent, spot, att, quirk])
  await page.addInitScript(BRIDGE)
  const errs = []
  page.on('pageerror', e => errs.push(e.message))
  return { page, errs }
}

const startCareer = async (page) => {
  await page.goto(`${server.origin}/`)
  await page.waitForSelector('text=RUGBY')
  await page.click('text=New Career')
  await page.waitForSelector('text=English Premier Division')
  await page.click('text=English Premier Division')
  await page.waitForSelector('.club-tile')
  await page.click('.tile >> text=Leicester')
  await page.waitForSelector('text=Star player')  // sentence case since 2.0.0
  await page.click('.action-bar >> text=Confirm')
  await page.fill('input[placeholder="e.g. A. Gaffer"]', 'Gaffer')
  await page.click('.action-bar >> text=Confirm')
  await page.click('text=/^Start career$/i') // sentence case since 2.0.0
  await page.waitForSelector('.tut-box', { timeout: 15000 })
  await page.click('.tut-close .btn')
  await page.waitForSelector('.bottom-nav')
}

const log = (page) => page.evaluate(() => [...globalThis.__adlog])

/**
 * THE LAST THING THAT HAPPENED TO THE BANNER.
 *
 * The four assertions below are about the strip at the foot of the page: it
 * steps aside for a sheet, and it comes back afterwards without asking Google
 * for a second advert. They used to read the last entry in the whole call log,
 * which was the same thing right up until the bridge started fetching a
 * rewarded spot in the background at launch. That fetch is not a banner event,
 * and a probe about the banner should not fail because something else in the
 * bridge did its job while the menu was open.
 *
 * Filtering rather than loosening: "the last banner call was resumeBanner"
 * still proves no showBanner came after it, which is the half of the assertion
 * that matters.
 */
const BANNER_CALLS = ['showBanner', 'hideBanner', 'resumeBanner', 'removeBanner']
const lastBanner = async (page) =>
  (await log(page)).filter(x => BANNER_CALLS.some(c => x === c || x.startsWith(`${c}:`))).at(-1)
const inset = (page) => page.evaluate(() => document.documentElement.style.getPropertyValue('--ad-inset'))
// the floating bar (1.8.0) keeps its floor as a margin: the room under it is margin plus padding
const navPad = (page) => page.evaluate(() => { const cs = getComputedStyle(document.querySelector('.bottom-nav')); return parseFloat(cs.marginBottom) + parseFloat(cs.paddingBottom) })
const settle = (page, ms = 250) => page.waitForTimeout(ms)

try {
  // ---- 1. consent, then the SDK, then a banner where the slot is -----------
  say('--- 1. the Android shell: consent first, then the SDK, then the Home banner')
  {
    const { page, errs } = await openPage()
    await startCareer(page)
    await settle(page, 600)
    const l = await log(page)
    const i = (s) => l.findIndex(x => x.startsWith(s))
    ok(await page.evaluate(() => typeof globalThis.rmAds?.mount === 'function' && typeof globalThis.rmAds?.showRewarded === 'function'),
      'the bridge is on globalThis in the shape monetise.ts reads (mount, unmount, showRewarded)')
    ok(i('requestConsentInfo') >= 0 && i('showConsentForm') > i('requestConsentInfo'), 'the consent form was asked for and shown')
    ok(i('initialize') > i('showConsentForm'), 'the SDK was initialised only after consent answered')
    ok(i('showBanner') > i('initialize'), 'and the first banner request came after that, not before')
    ok(!l.some(x => x.startsWith('trackingAuthorizationStatus')), 'no tracking prompt on Android (it is an Apple thing)')
    // advert privacy choices (1.8.11): Google requires a way back into consent
    // for EEA/UK players, and the consent info said REQUIRED
    ok(await page.evaluate(() => globalThis.rmAds.privacyOptionsRequired() === true), 'the bridge reports that privacy options are required here')
    await page.evaluate(() => window.rugbyStore.getState().go('settings'))
    await settle(page, 400)
    const privBtn = page.locator('button', { hasText: 'Review choices' })
    ok(await privBtn.count() === 1, 'Settings offers "Advert privacy choices"')
    await privBtn.first().click()
    await settle(page, 300)
    ok((await log(page)).includes('showPrivacyOptionsForm'), "and the button opens Google's privacy options form")
    await page.evaluate(() => window.rugbyStore.getState().home())
    await settle(page, 400)
    ok(l.filter(x => x.startsWith('showBanner')).length === 1, 'exactly one banner request on Home')
    ok(l.some(x => x === `showBanner:${ADS.android.banner['home-foot']}:BOTTOM_CENTER`), `with the Home unit id, at the bottom (${l.find(x => x.startsWith('showBanner'))})`)
    ok(await page.evaluate(() => document.querySelectorAll('.ad-slot').length === 1), 'the game rendered one slot, on Home')
    ok((await inset(page)) === '58px', `the page was told to keep a 50px banner and its 8px gap (--ad-inset ${await inset(page)})`)
    ok((await navPad(page)) >= 50, `so the bottom nav made room under itself (${await navPad(page)}px)`)

    // a sheet over the page: the banner steps aside
    await page.evaluate(() => { const v = document.createElement('div'); v.className = 'modal-veil'; v.id = 'probe-veil'; document.body.appendChild(v) })
    await settle(page, 400)
    // 1.8.9: the room is HELD while the slot still wants its banner, so the
    // layout under a finger does not move when the banner steps aside (owner,
    // 1.8.8 on an iPhone: taps landing on the row below). It was '0px' here.
    ok((await lastBanner(page)) === 'hideBanner' && (await inset(page)) === '58px', 'a sheet over the page hides the banner and the room is held, so nothing moves')
    await page.evaluate(() => document.getElementById('probe-veil').remove())
    await settle(page, 400)
    ok((await lastBanner(page)) === 'resumeBanner' && (await inset(page)) === '58px', 'closing the sheet brings it back without a new request')

    // the real slide-out club menu, opened the way a player opens it. On
    // 5 Sep this one was missed and the advert sat over its bottom rows.
    await page.locator('.bottom-nav button[data-group="more"]').click()
    await page.waitForSelector('.submenu-veil')
    await settle(page, 400)
    ok((await lastBanner(page)) === 'hideBanner' && (await inset(page)) === '58px', 'the slide-out club menu is not sat on by the advert (and the room is held)')
    await page.locator('.submenu-veil').click({ position: { x: 400, y: 60 } })  // the panel is on the left; tap the bare strip beside it
    await page.waitForSelector('.submenu-veil', { state: 'detached' })
    await settle(page, 400)
    ok((await lastBanner(page)) === 'resumeBanner' && (await inset(page)) === '58px', 'and it comes back when the menu closes')

    // leave the screen: hidden; come back: resumed, not re-requested
    const before = (await log(page)).length
    // A page that says no (see noSlot above): every page of a career carries
    // a banner since 1.9.17, so a screen with none has to be one that refuses.
    await noSlot(page)
    await page.waitForTimeout(500)
    ok((await log(page)).slice(before).includes('hideBanner') && (await inset(page)) === '0px', 'leaving Home hides the banner (a page that carries none)')
    ok(await page.evaluate(() => document.querySelectorAll('.ad-slot').length === 0), 'and the game has no slot on that screen')
    await page.locator('.bottom-nav button').nth(1).click()   // home
    await page.waitForTimeout(500)
    const after = (await log(page)).slice(before)
    ok(after.includes('resumeBanner') && !after.some(x => x.startsWith('showBanner')), 'coming back resumes the same banner rather than requesting another')
    ok((await inset(page)) === '58px', 'and the room is made again')

    // a different slot wants a different unit
    await page.evaluate(() => globalThis.rmAds.mount(document.createElement('div'), 'results-foot'))
    await settle(page, 400)
    const tail = (await log(page)).slice(-2)
    ok(tail[0] === 'removeBanner' && tail[1] === `showBanner:${ADS.android.banner['results-foot']}:BOTTOM_CENTER`,
      `a slot with another unit id takes the old banner down and requests its own (${tail.join(' → ')})`)
    ok(errs.length === 0, `no page errors (${errs.join(' | ') || 'none'})`)
    await page.close()
  }

  // ---- 1b. nothing moves under a finger --------------------------------------
  // 1.8.8, iOS Simulator: "I'm clicking on the buttons in the menu but it is
  // selecting the one below". The banner was hidden a few hundred ms AFTER a
  // menu or sheet appeared, --ad-inset fell to 0, and the page jumped by the
  // banner's height under a tap already on its way. With a plugin as slow as a
  // device, every element's box is read the moment the veil appears and again
  // a second later: none may have moved.
  say('\n--- 1b. opening a menu or a sheet over a banner moves nothing')
  {
    const { page, errs } = await openPage({ plugin: 'slow' })
    await startCareer(page)
    await settle(page, 1200)
    ok((await inset(page)) === '58px', `a banner is up on Home (--ad-inset ${await inset(page)})`)
    const boxes = (sel) => page.evaluate((sel) => [...document.querySelectorAll(sel)].map(e => {
      const r = e.getBoundingClientRect(); return `${e.className}|${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.width)},${Math.round(r.height)}`
    }), sel)
    const SEL = '.bottom-nav button, .submenu-item, .modal, .modal .dtable tr, .content .card'
    const still = async (what) => {
      // the menu's own 180ms slide-in is motion, not a shift: let it land first.
      // The slow plugin's hide reports at 300ms, so a shift would still fall
      // between the two reads.
      await page.evaluate(() => Promise.all(document.getAnimations().map(a => a.finished.catch(() => {}))))
      const a = await boxes(SEL)
      await page.waitForTimeout(1000)
      const b = await boxes(SEL)
      const moved = a.filter((x, i) => x !== b[i])
      ok(a.length === b.length && moved.length === 0, `${what}: ${a.length} boxes, none moved in the next second${moved.length ? ` (moved: ${moved.slice(0, 3).join(' ; ')})` : ''}`)
    }
    for (const [n, name] of [[4, 'More']]) {
      await page.locator('.bottom-nav button[data-group="more"]').click()
      await page.waitForSelector('.submenu-item')
      await still(`the ${name} menu`)
      ok((await lastBanner(page)) === 'hideBanner', `and the banner stepped aside for the ${name} menu`)
      await page.locator('.submenu-veil').click({ position: { x: 400, y: 60 } })
      await page.waitForSelector('.submenu-veil', { state: 'detached' })
      await still(`closing the ${name} menu`)
    }
    // a bottom sheet, built from the game's own classes, over the Home slot
    await page.evaluate(() => {
      const v = document.createElement('div'); v.className = 'modal-veil'; v.id = 'probe-sheet'
      const rows = Array.from({ length: 8 }, (_, i) => `<tr><td class="name">Row ${i}</td><td class="num">${i}</td></tr>`).join('')
      v.innerHTML = `<div class="modal" role="dialog"><div class="grab"></div><table class="dtable"><tbody>${rows}</tbody></table><button class="btn ghost block">Close</button></div>`
      document.querySelector('main.content').appendChild(v)
    })
    await still('a bottom sheet')
    await page.evaluate(() => document.getElementById('probe-sheet').remove())
    await still('closing the sheet')
    ok((await lastBanner(page)) === 'resumeBanner' && (await inset(page)) === '58px', 'and the banner came back into the room it left')
    // room is still released where no slot wants a banner (the 1.8.4 band)
    await noSlot(page)
    await page.waitForTimeout(900)
    ok((await inset(page)) === '0px', 'a screen with no slot holds no room')
    // and coming back makes the room in the frame the screen draws
    await page.locator('.bottom-nav button').nth(1).click()
    const navAt = await page.evaluate(() => document.querySelector('.bottom-nav').getBoundingClientRect().top)
    await page.waitForTimeout(1000)
    const navLater = await page.evaluate(() => document.querySelector('.bottom-nav').getBoundingClientRect().top)
    ok(Math.abs(navAt - navLater) < 1, `back on Home the nav is where it stays (${Math.round(navAt)} then ${Math.round(navLater)})`)
    ok(errs.length === 0, `no page errors (${errs.join(' | ') || 'none'})`)
    await page.close()
  }

  // ---- 2. rewarded ---------------------------------------------------------
  say('\n--- 2. a rewarded spot earns the favour only when the plugin said so')
  for (const [spot, want] of [['reward', 'completed'], ['dismiss', 'skipped'], ['fail', 'unavailable'], ['noload', 'unavailable']]) {
    const { page, errs } = await openPage({ spot })
    await startCareer(page)
    const out = await page.evaluate(() => globalThis.rmAds.showRewarded('medical'))
    ok(out === want, `${spot} → '${out}'`)
    const l = await log(page)
    ok(l.some(x => x === `prepareRewardVideoAd:${ADS.android.rewarded}`), 'with the rewarded unit id')
    if (spot === 'noload') ok(!l.includes('showRewardVideoAd'), 'a spot that did not load is never shown')
    if (spot === 'reward') ok(await page.evaluate(() => localStorage.getItem('rm-rw')?.endsWith(':1')), 'and a completed spot counts one against today')
    ok(errs.length === 0, `no page errors (${errs.join(' | ') || 'none'})`)
    await page.close()
  }
  {
    const { page } = await openPage({ spot: 'reward' })
    await page.addInitScript(() => { const d = new Date(); localStorage.setItem('rm-rw', `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}:10`) })
    await startCareer(page)
    const out = await page.evaluate(() => globalThis.rmAds.showRewarded('medical'))
    const l = await log(page)
    ok(out === 'unavailable' && !l.some(x => x.startsWith('prepareRewardVideoAd')), `ten today is the ceiling: '${out}' without asking the plugin`)
    ok(await page.evaluate(() => !!document.querySelector('.bottom-nav')), 'and the game is untouched by the refusal')
    await page.close()
  }
  {
    // two buttons tapped while the first spot is still loading: the plugin's
    // events reach every waiting show, so a second show in the air either
    // pays twice for one advert or fails both (1.9.4 audit)
    const { page } = await openPage({ spot: 'reward' })
    await startCareer(page)
    const outs = await page.evaluate(() => Promise.all([globalThis.rmAds.showRewarded('medical'), globalThis.rmAds.showRewarded('medical')]))
    const l = await log(page)
    ok(l.filter(x => x === 'showRewardVideoAd').length === 1, `two asks at once show one spot (${l.filter(x => x === 'showRewardVideoAd').length})`)
    ok(outs.filter(o => o === 'completed').length === 1 && outs.includes('unavailable'), `and earn one favour: ${JSON.stringify(outs)}`)
    ok(await page.evaluate(() => localStorage.getItem('rm-rw')?.endsWith(':1')), 'counting one against today')
    await page.close()
  }

  // ---- 3. consent refused --------------------------------------------------
  say('\n--- 3. consent refused: no adverts, and the game plays on')
  {
    const { page, errs } = await openPage({ consent: 'refused' })
    await startCareer(page)
    await settle(page, 600)
    const l = await log(page)
    ok(l.includes('showConsentForm') && !l.some(x => x.startsWith('initialize')), 'the form was shown, the SDK never initialised')
    ok(!l.some(x => x.startsWith('showBanner')), 'no banner was ever requested')
    ok((await inset(page)) === '0px', 'the page kept all its room')
    const out = await page.evaluate(() => globalThis.rmAds.showRewarded('medical'))
    ok(out === 'unavailable' && !l.some(x => x.startsWith('prepareRewardVideoAd')), `a rewarded spot is politely 'unavailable' ('${out}')`)
    ok(await page.evaluate(() => !!document.querySelector('.bottom-nav') && document.body.innerText.includes('Leicester')), 'and Home rendered as it always does')
    ok(errs.length === 0, `no page errors (${errs.join(' | ') || 'none'})`)
    await page.close()
  }

  // ---- 4. outside Europe ----------------------------------------------------
  say('\n--- 4. outside the EEA and UK: no form to show, straight on')
  {
    const { page } = await openPage({ consent: 'none' })
    await startCareer(page)
    await settle(page, 600)
    const l = await log(page)
    ok(l.includes('requestConsentInfo') && !l.includes('showConsentForm') && l.some(x => x.startsWith('initialize')), 'consent info asked, no form needed, SDK initialised')
    ok(l.some(x => x.startsWith('showBanner')), 'and the Home banner requested')
    await page.evaluate(() => window.rugbyStore.getState().go('settings'))
    await settle(page, 400)
    ok(await page.locator('button', { hasText: 'Review choices' }).count() === 0, 'and no privacy-choices button where Google does not require one')
    await page.close()
  }

  // ---- 5. iOS ------------------------------------------------------------------
  // The order here was the other way round until 5 Sep, when an iPhone
  // Simulator rejected showConsentForm with "No ViewController": Apple's
  // tracking alert lives in its own window, the plugin presents on the app's
  // key window, and while the alert is up there is no such window to find.
  // Google's own UMP order is consent first, tracking second, and that is now
  // what the bridge does and what this holds it to.
  say('\n--- 5. the iOS shell: consent before the tracking prompt, and the iOS unit ids')
  {
    const { page, errs } = await openPage({ platform: 'ios' })
    await startCareer(page)
    await settle(page, 600)
    const l = await log(page)
    const i = (s) => l.findIndex(x => x.startsWith(s))
    ok(i('requestConsentInfo') >= 0 && i('showConsentForm') > i('requestConsentInfo'), 'consent was gathered first')
    ok(i('requestTrackingAuthorization') > i('showConsentForm'), 'and only then was Apple asked about tracking')
    ok(i('initialize') > i('requestTrackingAuthorization'), 'with the SDK started after both')
    ok(l.some(x => x === `showBanner:${ADS.ios.banner['home-foot']}:BOTTOM_CENTER`), 'and the banner carries the iOS unit id')
    ok(errs.length === 0, `no page errors (${errs.join(' | ') || 'none'})`)
    await page.close()
  }
  {
    // the Simulator's exact failure: the form will not open the first time
    const { page, errs } = await openPage({ platform: 'ios', plugin: 'novc' })
    await startCareer(page)
    await settle(page, 2600)
    const l = await log(page)
    ok(l.filter(x => x === 'showConsentForm').length > 1, 'a consent form that will not open is asked for again')
    ok(l.some(x => x.startsWith('initialize')) && l.some(x => x.startsWith('showBanner')), 'and once it opens, the adverts follow')
    ok(errs.length === 0, `no page errors (${errs.join(' | ') || 'none'})`)
    await page.close()
  }
  {
    const { page } = await openPage({ platform: 'ios', att: 'denied' })
    await startCareer(page)
    await settle(page, 600)
    const l = await log(page)
    ok(!l.includes('requestTrackingAuthorization') && l.some(x => x.startsWith('showBanner')), 'a tracking answer already given is not asked again, and adverts still show')
    await page.close()
  }

  // ---- 5b. a plugin that misbehaves --------------------------------------
  // 5 Sep, an iPhone Simulator: the AdMob plugin was registered, the ids were
  // in the page, and globalThis.rmAds was undefined - so the game had no
  // bridge at all and no way to say why. Whatever the plugin does to us, the
  // bridge must still exist and still answer honestly.
  say('\n--- 5b. the bridge survives a plugin that throws, and a Capacitor that is not ready')
  {
    // the 5 Sep iPhone, exactly: PluginHeaders has AdMob, registerPlugin
    // arrives later, and the bridge must still be there and still work
    const { page, errs } = await openPage({ platform: 'ios', plugin: 'late' })
    await startCareer(page)
    await settle(page, 900)
    ok(await page.evaluate(() => typeof globalThis.rmAds === 'object'), 'rmAds exists although registerPlugin was missing when the bridge ran')
    const l = await log(page)
    ok(l.some(x => x.startsWith('showBanner:')), 'and the banner is asked for once Capacitor finishes loading')
    ok(errs.length === 0, `no page errors (${errs.join(' | ') || 'none'})`)
    await page.close()
  }
  {
    const { page, errs } = await openPage({ platform: 'ios', plugin: 'throws' })
    await startCareer(page)
    await settle(page, 400)
    ok(await page.evaluate(() => typeof globalThis.rmAds === 'object' && typeof globalThis.rmAds.showRewarded === 'function'),
      'rmAds is published even when the plugin will not register a listener')
    ok(errs.length === 0, `and nothing escapes to the page (${errs.join(' | ') || 'none'})`)
    await page.close()
  }
  {
    // and with no plugin at all, the game is simply an advert-free game
    const { page, errs } = await openPage({ platform: 'ios', plugin: 'missing' })
    await startCareer(page)
    await settle(page, 300)
    ok(await page.evaluate(() => globalThis.rmAds === undefined), 'no plugin in the build means no bridge, not a broken one')
    ok(errs.length === 0, `and still no page errors (${errs.join(' | ') || 'none'})`)
    await page.close()
  }

  {
    // and the plugin as actually shipped, which cannot open the form at all
    // until its own initialize() has run: it wires its executors to itself in
    // there, and until then they have no view controller to present on
    say('\n--- 5d. a plugin that will not open the form until the SDK is started')
    const { page, errs } = await openPage({ platform: 'ios', plugin: 'needsinit' })
    await startCareer(page)
    await settle(page, 3400)
    const l = await log(page)
    const i = (s) => l.findIndex(x => x.startsWith(s))
    ok(i('initialize') >= 0, 'the SDK is started so the form has somewhere to open')
    ok(l.filter(x => x === 'showConsentForm').length > 1, 'and the form is asked for again after that')
    ok(i('showBanner') > l.lastIndexOf('showConsentForm'), 'with no advert asked for until consent came back')
    ok(errs.length === 0, `no page errors (${errs.join(' | ') || 'none'})`)
    await page.close()
  }

  // ---- 5c. an advert that never arrives leaves nothing behind --------------
  {
    say('\n--- 5c. a banner Google does not fill')
    const { page, errs } = await openPage({ platform: 'ios', plugin: 'nofill' })
    await startCareer(page)
    await settle(page, 700)
    const l = await log(page)
    ok(l.some(x => x.startsWith('showBanner:')), 'the banner was asked for')
    ok(l.includes('removeBanner'), 'and taken down again when nothing filled it')
    ok(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--ad-inset').trim()) === '0px',
      'the page takes its space back')
    ok(errs.length === 0, `no page errors (${errs.join(' | ') || 'none'})`)
    await page.close()
  }

  // ---- 5e. an advert that lands after its slot has gone -------------------
  // Owner, 1.8.8: a banner over the foot of the full-time screen, over
  // "Continue to results". The match slot is up only under a highlight; one
  // asked for in the last highlight of a match can finish loading after the
  // final whistle has taken the slot down. It must be put away again, and the
  // page must not make room for it.
  {
    say('\n--- 5e. a banner that finishes loading after its slot has gone')
    const { page, errs } = await openPage({ plugin: 'lateload' })
    await startCareer(page)
    // leave Home for a screen with no slot before Home's advert has landed
    await noSlot(page)
    await settle(page, 1500)
    const l = await log(page)
    const shown = l.findIndex(x => x.startsWith('showBanner:'))
    ok(shown >= 0, 'the banner was asked for on Home')
    ok((await lastBanner(page)) === 'hideBanner' && l.filter(x => x === 'hideBanner').length >= 2,
      `the late advert was hidden again (${l.filter(x => BANNER_CALLS.some(c => x.startsWith(c))).join(' > ')})`)
    ok((await inset(page)) === '0px', 'and no room was made for it')
    ok(errs.length === 0, `no page errors (${errs.join(' | ') || 'none'})`)
    await page.close()
  }

  // ---- 6. the ids file itself ----------------------------------------------
  say('\n--- 6. ads.json says what it is')
  ok(ADS.testing === true ? /3940256099942544/.test(ADS.android.appId) && /3940256099942544/.test(ADS.ios.appId) : !/3940256099942544/.test(ADS.android.appId + ADS.ios.appId),
    ADS.testing ? "testing is on and every id is Google's test publisher" : 'testing is off and no id is the test publisher')
  ok(/~/.test(ADS.android.appId) && /~/.test(ADS.ios.appId), 'App IDs carry a ~')
  // An EMPTY id is allowed and means one thing only: the place has no unit of
  // its own yet, and ads-bridge.js falls back to the home unit for it. That is
  // how the newer places ship - the slot earns from the first build and
  // reports against Home until the owner creates two units in AdMob. A
  // MALFORMED id is still a failure, because that is a typo rather than a plan.
  const units = Object.values(ADS.android.banner).concat(Object.values(ADS.ios.banner), [ADS.android.rewarded, ADS.ios.rewarded])
  ok(units.filter(s => s !== '').every(s => /\//.test(s)), 'every ad unit id that is set carries a /')
  const pending = Object.entries(ADS.android.banner).concat(Object.entries(ADS.ios.banner)).filter(([, v]) => v === '').map(([k]) => k)
  const AWAITING = ['week-foot', 'match-foot', 'news-foot', 'press-foot', 'finance-foot', 'stats-foot', 'table-foot', 'fixtures-foot', 'report-foot', 'roles-foot', 'medical-foot', 'profile-foot', 'history-foot', 'country-foot', 'transfers-foot', 'page-foot']
  ok(pending.every(k => AWAITING.includes(k)),
    pending.length ? `only the newer places await a unit id (${[...new Set(pending)].join(', ')})` : 'every place has its own unit id')

  // ---- SKADNETWORK, WHICH FAILS BY EARNING LESS ----
  //
  // Info.plist carried ONE identifier, Google's own, and the SDK said so on
  // every launch: "49 required SKAdNetwork identifier(s) missing". An ad
  // network not on the list cannot be credited for an install it caused, so
  // its advertisers do not bid here. Nothing breaks, nobody is told, the
  // adverts are simply worth less. That is exactly the shape of defect a
  // probe has to hold, because nothing else will notice it.
  //
  // The count is NOT asserted at fifty: Google's partner list moves, and a
  // probe that fails when a partner leaves would just get loosened. What is
  // asserted is that the list exists, is well formed, has no duplicates, and
  // still contains Google's own id. The short-list WARNING is the reminder.
  const sk = ADS.skAdNetworkIds
  ok(Array.isArray(sk) && sk.length > 0, `ads.json carries an skAdNetworkIds list (${sk?.length ?? 'missing'})`)
  if (Array.isArray(sk)) {
    ok(sk.every(id => /^[a-z0-9.-]+\.skadnetwork$/.test(id)),
      'every SKAdNetwork id is shaped like one')
    ok(new Set(sk).size === sk.length, 'and none of them is listed twice')
    ok(sk.includes('cstr6suwn9.skadnetwork'),
      "and Google's own id is among them, which is the one the SDK needs to attribute its own network")
    if (sk.length < 40) say(`  WARN: only ${sk.length} SKAdNetwork id(s). Google publishes about fifty and every one missing is a network that cannot bid - see ads.json`)
  }
  // and the installer has to actually write the list rather than the one
  const INSTALL = readFileSync('packaging/shell/install-ads.mjs', 'utf8')
  ok(/skAdNetworkIds/.test(INSTALL), 'install-ads.mjs reads the list out of ads.json')
  ok(/SKAdNetworkItems/.test(INSTALL) && /skIds\.map/.test(INSTALL),
    'and writes every entry into Info.plist, not just the first')
} catch (e) {
  say('PROBE THREW: ' + (e?.message ?? e))
  fails++
}

await browser.close()
say(fails ? `\nADS PROBE FAILED (${fails})` : '\nADS PROBE PASSED: consent first, banners only where the game put a slot, favours only for a spot that ran')
done(fails)
