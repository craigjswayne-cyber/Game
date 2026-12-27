// first, before anything can read storage: a sandboxed page has none
import './safeStorage'
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './ui/App'
import ErrorBoundary from './ui/ErrorBoundary'
import { installCrashCapture } from './game/bugreport'
import { askPersistentStorage } from './game/save'
import { installDialogA11y } from './ui/a11y'
import { installKeyboardScrollFix } from './ui/keyboardScroll'
import { noteShell } from './game/shell'
import { attachPlayBilling } from './game/playbilling'
import { attachStoreKit } from './game/storekit'
import { bridge, restore } from './game/monetise'
import { settleInSlices, useStore } from './store'
import { recoverSpends } from './ui/purchase'
import { ensureLang, getLang, t } from './game/i18n'
import './ui/tokens.css'
import './ui/theme.css'
import { applyMotion, liteOn } from './world/device'
import { R2 } from './game/release2'
import { installTablet } from './ui/tablet'
import { installPlayClock } from './ui/playclock'

// the boundary sits outside App on purpose: a boundary can only catch what its
// children throw, so anything inside App would go down with it.
// a throw in an event handler or an unawaited promise never unmounts the tree,
// so the ErrorBoundary never sees it and the game carries on looking fine.
// Those are the ones players report as "it just stopped responding" - the
// report screen attaches them, so they no longer depend on being noticed.
installCrashCapture()
// how long the game is really played (2.0.3, ui/playclock.ts)
installPlayClock()
// html.tablet before the first paint (ui/tablet.ts: the one tablet switch)
installTablet()
// ask the browser not to evict the saves under disk pressure (1.9.3)
askPersistentStorage()
installDialogA11y()
// iOS can leave the page scrolled after the keyboard, and every tap then
// lands a row low (1.8.8, ui/keyboardScroll.ts)
installKeyboardScrollFix()
// which box the game is in has to be read off the first navigation's referrer
noteShell()
// THE MOTION LAYER (1.8.0): screens, sheets and cards arrive rather than
// appear. Switched on here for people and off for automated browsers, which
// measure layout and colour mid-frame and would read a card 6px low or half
// faded; motionprobe turns it on with ?motion=1. The OS reduce-motion setting
// still wins in theme.css.
// The game's own motion switch (Settings) turns it off too (device.ts).
try { applyMotion(!!navigator.webdriver) } catch { /* no DOM */ }
// the 2.0.0 brand (release2.ts): index.html carries it from the build; this keeps
// the page in step with the switch as the game reads it (the dev server's override)
try { if (R2.brand) document.documentElement.dataset.brand = '2'; else delete document.documentElement.dataset.brand } catch { /* no DOM */ }
// THE LIGHTER GLASS (2.0 stage 4): a phone the world code calls weak draws its
// panels without the blur behind them (tokens.css, html[data-lite="on"])
try {
  if (liteOn()) document.documentElement.dataset.lite = 'on'
} catch { /* no DOM */ }

/**
 * A RESTORE NOBODY HAS TO ASK FOR.
 *
 * Reinstalling, or moving to a new phone, loses the receipt in localStorage but
 * not the purchase on the store account. So the store is asked once at boot,
 * quietly: it grants, it revokes only on the slow rule in monetise.ts
 * (revokeMissing: two real answers, two launches), and everywhere that is not a
 * billing-enabled wrapper it does nothing at all and costs one rejected promise.
 * Deliberately not awaited - a slow store must not hold up the first paint.
 *
 * Two shells, one door. Android builds its bridge out of browser APIs and iOS
 * reads a Capacitor plugin; a device has at most one of them, and both refuse
 * to overwrite a bridge that is already there, so this order is convenience
 * rather than law. StoreKit is tried after the Play handshake has settled,
 * which also gives Capacitor's own runtime a tick to register its plugins.
 */
// the advert bridge (packaging/shell) waits on this before asking anything, so a
// reinstalled Pro is known first (2.0.2, HSMS-03)
const shellFlags = globalThis as { __phaseRestore?: 'pending' | 'done' }
shellFlags.__phaseRestore = 'pending'
void attachPlayBilling()
  .then(attached => attached || attachStoreKit())
  .then(() => { watchPurchases(); return restore() })
  .then(changed => { if (changed) useStore.getState().claimSupporter() })
  .catch(() => { /* no store, no bridge, nothing to restore */ })
  .finally(() => { shellFlags.__phaseRestore = 'done' })

/**
 * PURCHASES THAT LAND WHILE THE GAME IS OPEN (1.8.18).
 *
 * The boot restore above used to be the only time the store was asked, so a
 * purchase that finished after the game stopped waiting (a bank check longer
 * than the 90-second ceiling, a cash payment at a shop clearing, a parent's
 * Ask-to-Buy approval) paid for Pro and showed adverts until the next launch:
 * the "I paid and got nothing" review. Two doors now lead to the same restore:
 *
 *   - the shell says so ('purchasesUpdated', shells from 1.8.18), and
 *   - the player comes back to the app (a pending payment usually clears while
 *     they are somewhere else), at most once a minute.
 *
 * restore() only grants what is not already held, so the same purchase seen by
 * both doors and by the boot pass is granted once. It also carries the slow
 * refund rule, which needs a later launch to act, so a foreground return
 * cannot take anything away by itself.
 */
function watchPurchases(): void {
  const recheck = () => {
    void restore()
      .then(changed => { if (changed) useStore.getState().claimSupporter() })
      .catch(() => { /* the cache stands */ })
  }
  bridge()?.watch?.(recheck)
  let last = Date.now()
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return
    if (Date.now() - last < 60_000) return
    last = Date.now()
    recheck()
  })
}

// Dictionaries are lazy chunks (v1.2.0): the chosen language is fetched
// before the first paint so a French phone never flashes English at boot.
// ensureLang fails soft - offline with a cold cache, the game opens in
// English rather than not at all, and the switch lands when the network does.
void ensureLang(getLang()).finally(() => {
  // the week settles in slices in the game, so the screen paints through it
  // (store.settleWeekAsync); the probes, run in node, settle in one go
  settleInSlices(true)
  // A RELOAD DECIDES BEFORE THE FIRST RENDER (2.0.0, reload fix). The restore
  // used to start in an effect after the title had drawn, and land over it a
  // beat later: a tap on New career in that beat lost the career on its way
  // back. resume() raises store.restoring before it reads the disk, so the
  // first frame React draws is already the boot splash (App), and the title
  // only ever comes up once there is no career coming. Started after the
  // dictionary, as it always was, so a migration that writes a line writes it
  // in the manager's language.
  void useStore.getState().resume()
  // a paid credit spent as the app was killed is given back (2.0.2, HSMS-09)
  void recoverSpends()
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </React.StrictMode>,
  )
})

// PWA service worker. New builds take control mid-session (skipWaiting +
// claim), so a long play session can run stale JS without knowing - offer a
// one-tap refresh, but never force it: a reload mid-match would lose the
// live match state.
// ONLY A BUILT GAME HAS A WORKER (QA, 6 Dec 2026). On the dev server, opened
// on a phone by its LAN address, the worker cached the unhashed /src/ modules
// cache-first and served old code after an edit. A dev page now removes any
// worker an earlier visit left behind.
if (import.meta.env.DEV && 'serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations().then(rs => { for (const r of rs) void r.unregister() }).catch(() => {})
}
if (import.meta.env.PROD && 'serviceWorker' in navigator && !location.hostname.includes('localhost')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').then((reg) => {
      // long sessions still hear about new deploys without a navigation
      setInterval(() => { reg.update().catch(() => {}) }, 15 * 60 * 1000)
      // styled by .upd-pill (styles/09-news.css). The wrapper is a polite
      // status region so a screen reader hears that an update is ready; the
      // button goes in a beat after the region exists, because words written
      // into a region as it is created are not reliably read out.
      const showUpdatePill = () => {
        if (document.getElementById('upd-pill')) return
        const wrap = document.createElement('div')
        wrap.id = 'upd-pill'
        wrap.className = 'upd-pill'
        wrap.setAttribute('role', 'status')
        wrap.setAttribute('aria-live', 'polite')
        document.body.appendChild(wrap)
        const el = document.createElement('button')
        el.textContent = t('common.updateReady')
        el.onclick = () => location.reload()
        setTimeout(() => wrap.appendChild(el), 100)
      }
      // a controller swap while a controller already existed = a new build
      let hadController = !!navigator.serviceWorker.controller
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (hadController) showUpdatePill()
        hadController = true
      })
    }).catch(() => {})
  })
}
