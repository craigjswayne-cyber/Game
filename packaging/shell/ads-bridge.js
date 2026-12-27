/*
 * ads-bridge.js - the shell's advert provider, in the shape the game speaks.
 *
 * THIS FILE IS NOT PART OF THE WEB BUILD. scripts/netprobe.ts holds that the
 * web build carries no ad SDK, no tracker and no network call, and it still
 * does: this script is copied into the Android and iOS shells by
 * packaging/shell/install-ads.mjs and loaded from the shell's index.html
 * BEFORE the game bundle, so that by the time src/game/monetise.ts reads
 * globalThis.rmAds, it is there. On the website there is no such script and
 * the game renders no advert, no frame and no placeholder.
 *
 * WHAT THE GAME EXPECTS (src/game/monetise.ts, AdBridge):
 *
 *   mount(el, place)      draw a banner for this slot: one of the game's
 *                         AD_PLACES (home, week, results, match, news, press, finance foot);
 *                         a place with no unit id uses the Home unit
 *   unmount(el)           take it down when the slot leaves the screen
 *   showRewarded(place)   play a rewarded spot the player asked for, and
 *                         resolve 'completed' | 'skipped' | 'unavailable' -
 *                         only 'completed' earns the favour
 *
 * WHAT THE PLUGIN GIVES US (@capacitor-community/admob 8): a native banner
 * that OVERLAYS the bottom of the web view rather than shrinking it, so the
 * page has to leave room itself. We do that with one CSS custom property,
 * --ad-inset, set to the banner's height while one is showing and to 0px
 * otherwise; the game's bottom navigation adds it to its safe-area padding
 * (src/ui/theme.css .bottom-nav), so the banner sits under the nav, never
 * over content and never over a button.
 *
 * THE RULES, and where each is kept:
 *
 *   consent before the first request   ready(): UMP form (and on iOS the ATT
 *                                      prompt) resolve before initialize(),
 *                                      and no banner or spot is asked for
 *                                      until ready() answered true. If consent
 *                                      cannot be gathered, there are no ads
 *                                      and the game is untouched.
 *   never over a sheet                 a MutationObserver watches for
 *                                      .modal-veil / .tut-veil and hides the
 *                                      banner while one is open, resuming it
 *                                      after. The ROOM is held meanwhile, so
 *                                      nothing under a finger moves (holding).
 *   never on the title, in a match,    the game only mounts a slot on Home and
 *   between a tap and its result       Results (AdSlot.tsx); the bridge draws
 *                                      nothing anywhere it was not mounted.
 *   a supporter never sees a banner    adsAllowed() in the game refuses before
 *                                      mount() is ever called; the bridge does
 *                                      not need to know.
 *   rewarded is capped per real day    REWARDED_CAP below, counted in
 *                                      localStorage against today's date.
 *
 * IDs come from window.__phaseAds, written into index.html by install-ads.mjs
 * from packaging/shell/ads.json: Google's TEST ids until the owner's real
 * ones are pasted in. Live ids in a debug build are a policy strike; test ids
 * in a store build earn nothing. ads.json says which is which.
 */
(function () {
  'use strict'
  try { start() } catch (e) {
    try { console.log('[phase-ads] the bridge STOPPED with an error, so there are no adverts:', e && (e.stack || e.message) || e) } catch (e2) {}
  }
  function start() {
  var w = window
  var cfg = w.__phaseAds
  var C = w.Capacitor
  // Every line here reaches the Xcode / Android Studio console as
  // "[log] - [phase-ads] ...": when a device shows no advert, this is how we
  // learn which rule said no. Nothing is logged on the website, where there
  // is no cfg and the script is not even present.
  var why = 'not started'
  function log() { try { console.log.apply(console, ['[phase-ads]'].concat([].slice.call(arguments))) } catch (e) {} }
  if (!cfg) return   // the website: this file is not there at all, and this is belt and braces
  if (!C || typeof C.isNativePlatform !== 'function' || !C.isNativePlatform()) { log('not a native shell - no adverts'); return }
  // ask the NATIVE side whether the plugin is really in this build - the
  // registerPlugin proxy answers every property name, so the proxy alone
  // proves nothing (the lesson of src/game/storekit.ts)
  var headers = C.PluginHeaders || []
  var present = false
  for (var i = 0; i < headers.length; i++) if (headers[i] && headers[i].name === 'AdMob') present = true
  if (!present) {
    log('the AdMob plugin is NOT in this build (PluginHeaders lacks "AdMob") - no adverts. Plugins present:', headers.map(function (h) { return h && h.name }).join(', '))
    return
  }
  var platform = typeof C.getPlatform === 'function' ? C.getPlatform() : cfg.platform
  var ids = cfg[platform] || cfg.android
  if (!ids) { log('no ids for platform', platform); return }
  log('bridge loaded for', platform, cfg.testing ? '(TEST ids)' : '(live ids)', 'app', ids.appId)

  // ---- reaching the plugin, LATER --------------------------------------
  //
  // This script runs before the game bundle, on purpose: globalThis.rmAds has
  // to exist by the time src/game/monetise.ts looks for it. But the natively
  // injected window.Capacitor is only half of Capacitor. It carries
  // isNativePlatform, getPlatform, PluginHeaders and the native call plumbing
  // from the moment the document starts - and NOT registerPlugin, which
  // @capacitor/core adds to the same object when the app bundle loads.
  //
  // Calling C.registerPlugin at script time therefore found nothing, and the
  // bridge gave up before publishing itself. An iPhone Simulator on 5 Sep:
  // PluginHeaders listing AdMob, window.__phaseAds correct, window.rmAds
  // undefined, and not one error to say why.
  //
  // So the plugin is fetched the first time it is actually needed - by which
  // point the game is running, which means the bundle has loaded, which means
  // registerPlugin is there. Capacitor.Plugins.AdMob is tried too, for a
  // runtime that fills that in instead.
  var ad = null
  function plugin() {
    if (ad) return ad
    if (typeof C.registerPlugin === 'function') ad = C.registerPlugin('AdMob')
    else if (C.Plugins && C.Plugins.AdMob) ad = C.Plugins.AdMob
    if (!ad) { why = 'the Capacitor runtime has not published registerPlugin yet'; log(why); return null }
    // Registering listeners is the plugin's code running, not ours. If it
    // throws, we still want a bridge - the game asks rmAds for a banner and
    // gets an honest nothing, rather than finding no rmAds at all and every
    // later call landing in the dark.
    try {
      ad.addListener('bannerAdSizeChanged', function (s) {
        log('banner size', JSON.stringify(s))
        var h = s && s.height ? s.height : 0
        if (h > 0 && !up) {
          // A banner that drew AFTER it was told to go. The request went out
          // during a highlight, the final whistle took the slot down while the
          // advert was still loading, and the load finished over full time
          // with nothing on the page to say so (owner, 1.8.8: an advert over
          // "Continue to Results"). It is put away again, and no room is made.
          log('a banner drew after it was hidden - hiding it again')
          enqueue(async function () { if (!up) { try { await ad.hideBanner() } catch (e) {} } })
          return
        }
        if (h > 0) { held = h; setInset(h); return }
        // A zero is what hideBanner and removeBanner report. While a slot still
        // wants its banner (a sheet is over it, or it is swapping units) the
        // room is HELD, so nothing on the page moves; see holding() below.
        if (!holding()) setInset(0)
      })
      // A banner that asked and got nothing is an empty grey box sitting over
      // the game. Google does not retry it and neither do we: the strip comes
      // down, the page takes its space back, and the next screen that mounts a
      // slot asks again. An advert that did not arrive should leave no trace.
      ad.addListener('bannerAdFailedToLoad', function (e) {
        log('banner FAILED to load:', JSON.stringify(e), '- taking the empty strip down')
        // The commonest shape of "ads aren't showing" is not a broken bridge,
        // it is a bridge that asked and was told no - a brand-new ad unit with
        // no fill yet, an unlinked AdMob app, a region with no demand. Kept
        // here so About & legal can show it on the phone, because that console
        // line above needs a Mac to read.
        why = 'the advert network refused the banner: ' + (e && (e.message || e.code || JSON.stringify(e)) || 'no reason given')
        held = 0; up = false
        setInset(0)
        enqueue(async function () {
          try { await ad.removeBanner() } catch (e2) {}
          created = null; visible = false
        })
      })
      ad.addListener('bannerAdLoaded', function () {
        log('banner loaded'); why = 'ready'
        // the same late arrival, reported the other way
        if (!up) enqueue(async function () { if (!up) { try { await ad.hideBanner() } catch (e) {} } })
      })
    } catch (e) { log('could not listen for banner events:', e && (e.message || e.code) || e) }
    return ad
  }

  // Spots per real day. Raised from 6 on 6 Sep: the four placements each hold
  // their own limits inside the game, so this ceiling only ever bites a player
  // rattling through weeks in one sitting - and that player is volunteering
  // the money. Six stopped them short of where they would have stopped.
  var REWARDED_CAP = 10
  var SHOW_TIMEOUT_MS = 300000 // a spot that neither rewards nor closes in five minutes is over

  // ---- room at the bottom -------------------------------------------------
  // The page may not have a document element yet: this script runs before the
  // game and, injected by a test, before the page itself, so every DOM touch
  // is deferred to the moment there is a DOM to touch.
  // A GAP ABOVE THE BANNER (2.0.3). AdMob's policy is that a banner never
  // sits on or against anything tappable, and the plugin reports the banner's
  // own height only. So the room asked of the page is that height plus a gap.
  // The banner itself stands above the home indicator or navigation bar, which
  // is why everything that reads --ad-inset adds the safe area to it.
  var AD_GAP = 8
  function setInset(px) {
    var root = document.documentElement
    if (root) root.style.setProperty('--ad-inset', (px > 0 ? px + AD_GAP : 0) + 'px')
  }
  function whenDom(fn) {
    if (document.documentElement && document.body) fn()
    else document.addEventListener('DOMContentLoaded', fn, { once: true })
  }
  whenDom(function () { setInset(0) })

  // ---- consent, then the SDK ---------------------------------------------
  // Runs lazily, the first time anything is asked for. Nothing here throws out
  // to the game: every failure is "no ads", which is the honest outcome and
  // the one the game is built to render.
  //
  // THE ORDER IS THE CONSENT FORM FIRST, APPLE'S TRACKING PROMPT SECOND.
  // That is Google's documented order for the User Messaging Platform, and on
  // 5 Sep an iPhone Simulator showed why it is not merely a preference. With
  // the tracking prompt on screen, the plugin's showConsentForm could not find
  // a screen to present on and rejected with "No ViewController": Apple puts
  // that alert up in a window of its own, and the plugin looks for the app's
  // key window, which is not the one on top. Two system sheets cannot queue
  // for the same screen. So consent is gathered, and only once that is done
  // does Apple get asked about tracking.
  var readyP = null
  var attempts = 0
  var MAX_ATTEMPTS = 3

  // A form that could not be presented is worth asking for again a moment
  // later: the reasons it fails - an alert still dismissing, the app not yet
  // frontmost, a window not yet attached - all pass on their own.
  async function openConsentForm(ad) {
    for (var n = 1; ; n++) {
      try { return await ad.showConsentForm() } catch (e) {
        var msg = e && (e.message || e.code) || e
        if (n >= 3) { log('the consent form would not open after', n, 'tries:', msg); throw e }
        log('the consent form would not open (' + msg + ') - trying again in a moment')
        await new Promise(function (r) { setTimeout(r, 900) })
      }
    }
  }

  var started = false
  async function start(ad) {
    if (started) return
    await ad.initialize({
      maxAdContentRating: 'General',
      initializeForTesting: !!cfg.testing,
      testingDevices: cfg.testDevices || []
    })
    started = true
    log('SDK initialised')
  }

  function ready() {
    if (readyP) return readyP
    // A refusal is not always permanent - a form that would not open at the
    // title screen may open perfectly on the next one - so a failed attempt
    // is allowed to be retried by whatever asks next, a few times over.
    if (attempts >= MAX_ATTEMPTS) return Promise.resolve(false)
    attempts++
    readyP = (async function () {
      try {
        var ad = plugin()
        // no plugin yet is not a try: the bundle simply has not loaded
        if (!ad) { attempts--; return false }

        var opts = cfg.consentDebug ? { debugGeography: 1, testDeviceIdentifiers: cfg.testDevices || [] } : undefined
        var info = await ad.requestConsentInfo(opts)
        log('consent info:', JSON.stringify(info))
        // the UMP SDK says whether this player must be able to reopen their
        // choices (EEA, UK); the game shows a Settings button only then
        privacyRequired = !!(info && info.privacyOptionsRequirementStatus === 'REQUIRED')
        consentAsked = true
        // remembered, so the button stays for somebody who has since bought Pro
        try { localStorage.setItem('rm-adpriv', privacyRequired ? '1' : '0') } catch (e) {}
        if (info && !info.canRequestAds && info.isConsentFormAvailable) {
          try {
            info = await openConsentForm(ad)
          } catch (e) {
            // The plugin wires itself to its own view controller inside
            // initialize(), so on a build where scaffold.sh has not patched
            // that, the form can never open until initialize() has run. Doing
            // it in this order is second best - Google asks for consent first
            // - but starting the SDK is not requesting an advert, and not one
            // advert is asked for below unless consent came back yes. The
            // alternative is a game that shows nothing and says nothing.
            log('the form needs the SDK started first - doing that, then asking once more')
            await start(ad)
            info = await openConsentForm(ad)
          }
          log('after consent form:', JSON.stringify(info))
        }
        if (!info || !info.canRequestAds) {
          why = info && !info.isConsentFormAvailable
            ? 'consent required but no consent form exists - is the AdMob "European regulations" message Published for this app?'
            : 'consent not given - no adverts'
          log(why)
          return false
        }

        // Now, with the screen free again, Apple's question.
        if (platform === 'ios') {
          var s = await ad.trackingAuthorizationStatus()
          log('tracking (ATT) status before asking:', s && s.status)
          if (s && s.status === 'notDetermined') {
            await ad.requestTrackingAuthorization()
            var after = await ad.trackingAuthorizationStatus()
            log('tracking (ATT) status after asking:', after && after.status)
          } else if (s && s.status !== 'authorized') {
            log('ATT prompt skipped: the system already answered', s && s.status, '- on a Simulator check Settings > Privacy & Security > Tracking')
          }
        }

        await start(ad)
        why = 'ready'
        return true
      } catch (e) {
        why = 'error before the SDK could start: ' + (e && (e.message || e.code) || e)
        log(why)
        return false
      }
    })()
    readyP.then(function (v) { if (!v) readyP = null })
    return readyP
  }

  // ---- banner --------------------------------------------------------------
  // One native banner, hidden and resumed as slots come and go; recreated
  // only when the slot asks for a different unit. Every plugin call goes
  // through one queue so a fast screen flip cannot interleave a show and a
  // hide.
  var q = Promise.resolve()
  function enqueue(job) { q = q.then(job, job).catch(function () {}); return q }
  var privacyRequired = false
  try { privacyRequired = localStorage.getItem('rm-adpriv') === '1' } catch (e) {}
  var consentAsked = false
  var wantedEl = null, wantedPlace = null, created = null /* place the live banner was made for */, visible = false
  // the height of the last banner that really drew, while it is worth holding
  // room for (see holding); 0 once a banner failed or the bridge gave up
  var held = 0
  // whether the banner is MEANT to be on screen: set before each show or
  // resume is sent and cleared before each hide, so an event that lands while
  // a call is still in flight is read against what was last asked for
  var up = false

  // ROOM IS HELD, NOT RELEASED, WHILE THE SLOT STILL WANTS ITS BANNER.
  //
  // 1.8.8 on an iPhone: "I'm clicking on the buttons in the menu but it is
  // selecting the one below". Opening a sheet or the club menu hid the banner,
  // which set --ad-inset to 0 a few hundred milliseconds AFTER the sheet
  // appeared, and everything sized by it (the bottom nav's floor, the room
  // under the tutorial and Pro cards, a Home list scrolled to its end) jumped
  // by the banner's height, under a finger already on its way down. Closing
  // the sheet put it all back, the other way.
  //
  // So hiding the banner for a veil, or swapping one unit for another, keeps
  // the room. The strip under the nav shows the page's own background behind
  // the veil, and the layout under the finger does not move. This is NOT the
  // black band of 1.8.4 ("room is only ever held for a banner that is there"):
  // that was room left standing with NO slot on the screen at all. Room is
  // still released the moment no slot wants a banner, when a banner fails to
  // fill, and when the bridge cannot get one; and it is only ever held at the
  // height of a banner that really drew.
  function holding() { return !!wantedEl && held > 0 && !!created }

  // Everything the game puts OVER the screen. The banner is a native view
  // laid on top of the web page, so it does not go behind these the way a
  // page element would: it has to be told to get out of the way. Missing one
  // is not cosmetic - on 5 Sep the slide-out menu had its bottom rows sitting
  // under an advert. The rule is simple enough to state: if it covers the
  // game, the advert comes down.
  var VEILS = [
    '.modal-veil',      // any sheet or dialog
    '.tut-veil',        // how to play
    '.submenu-veil',    // the slide-out club menu
    '.celebrate-veil',  // the trophy moment
    '.sack-veil',       // the sack
    '.ft-stamp',        // full time
    '.crash',           // the crash screen
    '.nat-unveil',      // the national coach's unveiling (2.0.2, HSMS-01)
    '.career-over',     // the end of a career
    '.intro'            // the opening titles
  ].join(', ')
  function veiled() { return !!document.querySelector(VEILS) }

  function unitOf(place) { return ids.banner[place] || ids.banner['home-foot'] }
  function reconcile() {
    return enqueue(async function () {
      var shouldShow = !!wantedEl && !veiled()
      var ad = plugin()
      if (!ad) return
      // ROOM IS ONLY EVER HELD FOR A BANNER THAT IS THERE.
      //
      // --ad-inset told the nav how much room to leave at the bottom, and it
      // was cleared on exactly one path: the hideBanner branch below. Two
      // others left it standing. Switching placement calls removeBanner and
      // takes the strip down without a word to the inset, and ANY throw inside
      // this queued call - a plugin that rejects, a ready() that gives up -
      // walked out with the old height still set. Either way the nav went on
      // reserving fifty-odd pixels for an advert that was not on screen, which
      // is the black band under the menu the owner reported as the bar sitting
      // too high.
      //
      // So the inset is no longer something each branch has to remember. It is
      // a fact about `visible`, settled in one place, on every exit including
      // the ones that throw.
      try {
        if (shouldShow) {
          if (!(await ready())) { held = 0; return }
          // THE SAME UNIT IS THE SAME BANNER (1.9.17). Every page of a career
          // carries a slot now, and most places share the Home unit. Taking
          // the banner down and asking for it again on every change of page
          // was a fresh request and a blink of empty space per tap; a banner
          // is only replaced when the new place has a different unit id.
          if (created && unitOf(created) !== unitOf(wantedPlace)) { up = false; await ad.removeBanner(); created = null; visible = false }
          else if (created) created = wantedPlace
          if (!created) {
            log('asking for banner', wantedPlace, ids.banner[wantedPlace] || ids.banner['home-foot'])
            up = true
            await ad.showBanner({
              adId: ids.banner[wantedPlace] || ids.banner['home-foot'],
              adSize: 'ADAPTIVE_BANNER', position: 'BOTTOM_CENTER', margin: 0,
              isTesting: !!cfg.testing
            })
            created = wantedPlace; visible = true
          } else if (!visible) { up = true; await ad.resumeBanner(); visible = true }
        } else if (visible) {
          up = false
          await ad.hideBanner(); visible = false
        } else up = false
      } catch (e) {
        // a plugin call that threw leaves no banner we can vouch for: no room
        held = 0
        throw e
      } finally {
        // bannerAdSizeChanged sets the real height while one is up; this only
        // ever takes room back, and never fights it. Held room (a sheet over a
        // slot that still wants its banner) is the one exception: see holding.
        if (!visible) { if (holding()) setInset(held); else setInset(0) }
      }
    })
  }

  whenDom(function () {
    try {
      new MutationObserver(function () { if (wantedEl) reconcile() })
        .observe(document.documentElement, { childList: true, subtree: true })
    } catch (e) { log('could not watch for sheets:', e && e.message || e) }
  })

  // ---- rewarded ------------------------------------------------------------
  function today() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate() }
  function spotsToday() {
    try { var v = (localStorage.getItem('rm-rw') || '').split(':'); return v[0] === today() ? (+v[1] || 0) : 0 } catch (e) { return 0 }
  }
  function countSpot() { try { localStorage.setItem('rm-rw', today() + ':' + (spotsToday() + 1)) } catch (e) {} }

  // ---- keeping one spot loaded ---------------------------------------------
  //
  // prepareRewardVideoAd is a NETWORK FETCH. It used to be called on the tap,
  // so the first tap on "ask the agency for their file" asked AdMob for an ad
  // that was not there yet, got a refusal, and returned 'unavailable' - and the
  // player, who had asked for something and been given a shrug, tapped again.
  // By the third tap the fetch had landed and the spot played. Reported exactly
  // that way: "click ask the agency for a file and it doesnt do anything - a
  // couple of repeated taps and it loads an ad."
  //
  // So a spot is fetched in the background and kept ready, and another is
  // fetched as soon as one is spent. The tap then shows what is already there.
  var priming = null
  // when the waiting spot was fetched. AdMob lets a loaded rewarded ad go
  // stale after an hour, and showing a stale one fails, so a spot fetched at
  // launch and tapped in the second hour was a "no spot available" (owner,
  // 1.9.6: "Ask the agency for their file" said exactly that). Older than
  // this, it is fetched again before it is shown.
  var primedAt = 0
  var STALE_MS = 50 * 60 * 1000
  // why the last ask came to nothing: 'cap' (today's ten are spent), 'load'
  // (no advert to fetch), 'show' (the SDK refused one it had). Read by the
  // game through __state, so the cap is not reported as a passing shortage.
  var lastFail = null

  function prime() {
    if (priming) return priming
    priming = (async function () {
      if (!(await ready())) return false
      var ad = plugin()
      if (!ad) return false
      try {
        await ad.prepareRewardVideoAd({ adId: ids.rewarded, isTesting: !!cfg.testing })
        primedAt = Date.now()
        log('a rewarded spot is loaded and waiting')
        return true
      } catch (e) {
        log('rewarded spot could not be prepared:', e && (e.message || e.code) || e)
        return false
      }
    })()
    // a failed fetch must not stick: the next tap tries again rather than
    // remembering for ever that there was no ad three hours ago
    priming.then(function (okd) { if (!okd) priming = null }).catch(function () { priming = null })
    return priming
  }

  // ONE SPOT AT A TIME. The listeners below are the plugin's, not this
  // call's: every rewarded event reaches every show still waiting. Two taps
  // on two different buttons while the first spot was still loading (two
  // injured men on Medical, each with his own button) both waited on the
  // same prime, both asked the plugin to show, and the second show of an
  // advert already on screen fails - which fired FailedToShow into BOTH
  // waits. The player sat through the whole first advert and was given
  // nothing for it. A second ask while one is in the air is a polite no.
  var spotBusy = false
  async function showRewarded(place) {
    if (spotBusy) return 'unavailable'
    spotBusy = true
    lastFail = null
    try {
      var out = await showOneSpot(place)
      // a spot the SDK would not show (stale, or spent elsewhere) is not the
      // player's problem: fetch a fresh one and try once more on the same tap,
      // while the button still says it is finding one
      if (out === 'unavailable' && lastFail === 'show') { lastFail = null; out = await showOneSpot(place) }
      return out
    } finally { spotBusy = false }
  }

  async function showOneSpot(place) {
    if (spotsToday() >= REWARDED_CAP) { lastFail = 'cap'; return 'unavailable' }
    if (priming && primedAt && Date.now() - primedAt > STALE_MS) { log('the waiting spot is stale, fetching another'); priming = null }
    // whatever is loading now, wait for it: the button shows a busy state while
    // this runs, so waiting reads as loading rather than as nothing happening.
    // A failed fetch clears itself, so one more is asked for before giving up:
    // the network that had no advert a minute ago often has one now.
    if (!(await prime()) && !(await prime())) { lastFail = 'load'; return 'unavailable' }
    priming = null   // this one is about to be spent
    primedAt = 0
    var ad = plugin()
    if (!ad) return 'unavailable'
    return new Promise(function (resolve) {
      var earned = false, done = false, handles = [], shown = 0, impressions = 0
      function finish(v) {
        if (done) return
        done = true
        clearTimeout(timer)
        handles.forEach(function (p) { p.then(function (h) { h && h.remove && h.remove() }).catch(function () {}) })
        // ONE TAP, ONE CALL (owner, 18 Oct 2026: three adverts for one reward,
        // two for another, no second tap). The game makes exactly one show
        // call per tap; this counts what the SDK reports for it, so a device
        // log tells us whether the extras are separate shows or what the
        // advert network serves inside one rewarded slot.
        log('rewarded spot over: ' + v + ', shown ' + shown + 'x, impressions ' + impressions + ' (' + place + ')')
        if (v === 'completed') countSpot()
        // and start fetching the next one, so the following tap is instant too
        setTimeout(prime, 1500)
        resolve(v)
      }
      function on(ev, fn) { handles.push(Promise.resolve(ad.addListener(ev, fn))) }
      on('onRewardedVideoAdShowed', function () { shown++ })
      on('onRewardedVideoAdImpression', function () { impressions++ })
      on('onRewardedVideoAdReward', function () { earned = true })
      on('onRewardedVideoAdDismissed', function () { finish(earned ? 'completed' : 'skipped') })
      on('onRewardedVideoAdFailedToShow', function () { lastFail = 'show'; finish('unavailable') })
      var timer = setTimeout(function () { finish(earned ? 'completed' : 'unavailable') }, SHOW_TIMEOUT_MS)
      // the plugin resolves this on the reward and never on a dismissal, so
      // the events above are what decide; the call itself only reports a
      // refusal to show
      Promise.resolve(ad.showRewardVideoAd({ adId: ids.rewarded })).catch(function () { lastFail = 'show'; finish('unavailable') })
    })
  }

  // ---- the bridge ----------------------------------------------------------
  w.rmAds = {
    mount: function (el, place) {
      wantedEl = el; wantedPlace = place
      // coming back to a screen whose banner is only hidden: make the room in
      // the same frame the screen draws, so the nav does not settle and then
      // jump when the banner resumes a moment later
      if (created && unitOf(created) === unitOf(place) && held > 0 && !veiled()) setInset(held)
      reconcile()
    },
    unmount: function (el) { if (wantedEl === el || !el) { wantedEl = null; wantedPlace = null; reconcile() } },
    showRewarded: showRewarded,
    // ADVERT PRIVACY CHOICES (1.8.11). Google requires players in the EEA and
    // UK to be able to change their consent at any time from inside the app;
    // the device log showed privacyOptionsRequirementStatus REQUIRED. The
    // form is Google's own; the SDK applies the new choice to every later
    // advert request, so nothing else here needs to change.
    privacyOptionsRequired: function () { return privacyRequired },
    showPrivacyOptions: async function () {
      var ad = plugin()
      if (!ad || typeof ad.showPrivacyOptionsForm !== 'function') return false
      try {
        // Google's SDK wants the consent info first in each launch
        if (!consentAsked) { await ad.requestConsentInfo(); consentAsked = true }
        await ad.showPrivacyOptionsForm(); log('privacy options form shown'); return true
      } catch (e) { log('privacy options form failed:', e && e.message || e); return false }
    },
    // for the probe and for a debugging session on a device: never read by the game
    __state: function () { return { created: created, visible: visible, wanted: wantedPlace, spotsToday: spotsToday(), cap: REWARDED_CAP, lastFail: lastFail, why: why } }
  }
  // CONSENT AT FIRST LAUNCH (1.9.4, owner: "make sure the ad agreement is at
  // the start of the first time loading the app"). It used to ride on the
  // rewarded prime three seconds in, and if the app bundle had not yet added
  // registerPlugin by then (a slow phone) that attempt found no plugin, spent
  // one of the three tries, and the form waited for the first advert slot -
  // weeks into a career. Now the bridge waits for the plugin, up to thirty
  // seconds, and asks for consent as soon as it can; Google's form only
  // appears when consent is actually needed, so a returning player sees
  // nothing. The rewarded spot is fetched once that has answered.
  // PRO SEES NO ADVERT, SO NOTHING IS ASKED (2.0.2, HSMS-03). No consent
  // form, no tracking prompt, no SDK for somebody who has bought Pro. The game
  // never mounts a banner or calls for a spot for him, so launch is the only
  // place to stop; a refunded Pro is asked at his first advert.
  function isPro() {
    try {
      var owned = (localStorage.getItem('rm-ent') || '').split(',')
      return owned.indexOf('phase.supporter') >= 0 || owned.indexOf('phase.supporter.intro') >= 0 || owned.indexOf('supporter') >= 0
    } catch (e) { return false }
  }
  var waited = 0, restoreWaited = 0
  function atLaunch() {
    if (typeof C.registerPlugin !== 'function' && !(C.Plugins && C.Plugins.AdMob)) {
      waited += 500
      if (waited <= 30000) setTimeout(atLaunch, 500)
      else log('the plugin never became reachable at launch - consent waits for the first advert')
      return
    }
    // A REINSTALL: the receipt comes back from the store, not from this phone,
    // so wait for the game's restore (main.tsx), ten seconds at most
    if (w.__phaseRestore === 'pending' && restoreWaited < 10000) { restoreWaited += 500; setTimeout(atLaunch, 500); return }
    if (isPro()) { log('Pro - no consent form and no adverts'); why = 'Pro - no adverts'; return }
    // no spot fetched on a day the cap is already reached (adsprobe)
    ready().then(function (okd) { if (okd && ids.rewarded && spotsToday() < REWARDED_CAP) prime() })
  }
  setTimeout(atLaunch, 1500)
  log('bridge ready - window.rmAds is live')
  }
})()
