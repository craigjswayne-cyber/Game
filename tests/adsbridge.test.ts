/**
 * ---- THE SHELL'S ADVERT BRIDGE (2.0.2, HSMS-01 and HSMS-03) ----
 *
 * packaging/shell/ads-bridge.js run against a stand-in page and plugin: the
 * banner comes down for every full-screen layer, and Pro is asked nothing.
 */
import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const SRC = readFileSync('packaging/shell/ads-bridge.js', 'utf8')
const tick = () => vi.advanceTimersByTimeAsync(3000)

function run(store: Record<string, string> = {}, flags: Record<string, unknown> = {}) {
  const calls: string[] = []
  const listeners: Record<string, (e: unknown) => void> = {}
  const props: Record<string, string> = {}
  let veil = ''
  const mutate: (() => void)[] = []
  const plugin = new Proxy({}, {
    get: (_t, name: string) => name === 'then' ? undefined : (...args: unknown[]) => {
      calls.push(name)
      if (name === 'addListener') listeners[args[0] as string] = args[1] as (e: unknown) => void
      if (name === 'requestConsentInfo') return Promise.resolve({ canRequestAds: true, privacyOptionsRequirementStatus: 'REQUIRED' })
      if (name === 'trackingAuthorizationStatus') return Promise.resolve({ status: 'authorized' })
      return Promise.resolve()
    },
  })
  const win: Record<string, unknown> = {
    __phaseAds: { android: { appId: 'a', rewarded: 'r', banner: { 'home-foot': 'b' } } },
    Capacitor: { isNativePlatform: () => true, getPlatform: () => 'android', PluginHeaders: [{ name: 'AdMob' }], registerPlugin: () => plugin },
    ...flags,
  }
  const document = {
    documentElement: { style: { setProperty(k: string, v: string) { props[k] = v } } }, body: {},
    querySelector: (sel: string) => veil && sel.split(', ').includes(veil) ? {} : null,
    addEventListener() {},
  }
  const localStorage = { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v } }
  class MutationObserver { constructor(fn: () => void) { mutate.push(fn) } observe() {} }
  new Function('window', 'document', 'localStorage', 'MutationObserver', 'console', SRC)(win, document, localStorage, MutationObserver, { log() {} })
  return {
    calls, win, store, listeners, props,
    ads: win.rmAds as { mount: (el: unknown, place: string) => void; privacyOptionsRequired: () => boolean },
    cover: (cls: string) => { veil = cls; mutate.forEach(f => f()) },
  }
}

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers() })

describe('full-screen layers take the banner down', () => {
  for (const cls of ['.modal-veil', '.nat-unveil', '.career-over', '.intro']) {
    it(cls, async () => {
      const b = run()
      b.ads.mount({}, 'home-foot')
      await tick()
      expect(b.calls).toContain('showBanner')
      b.cover(cls)
      await tick()
      expect(b.calls).toContain('hideBanner')
    })
  }
})

describe('Pro is asked nothing', () => {
  for (const sku of ['phase.supporter', 'phase.supporter.intro']) {
    it(sku, async () => {
      const b = run({ 'rm-ent': `phase.pinnacle,${sku}` })
      await tick()
      expect(b.calls.filter(c => c !== 'addListener')).toEqual([])
    })
  }
  it('a free player is still asked at launch', async () => {
    const b = run()
    await tick()
    expect(b.calls).toContain('requestConsentInfo')
    expect(b.calls).toContain('prepareRewardVideoAd')
    expect(b.store['rm-adpriv']).toBe('1')
  })
  it('a reinstall waits for the restore before asking', async () => {
    const store: Record<string, string> = {}
    const b = run(store, { __phaseRestore: 'pending' })
    await tick()
    expect(b.calls).not.toContain('requestConsentInfo')
    store['rm-ent'] = 'phase.supporter'
    b.win.__phaseRestore = 'done'
    await tick()
    expect(b.calls).not.toContain('requestConsentInfo')
  })
  it('keeps the privacy choices button for one who consented before buying', () => {
    expect(run({ 'rm-ent': 'phase.supporter', 'rm-adpriv': '1' }).ads.privacyOptionsRequired()).toBe(true)
  })
})

describe('the room asked of the page', () => {
  it('is the banner and a gap above it, so nothing tappable touches the advert', async () => {
    const b = run()
    b.ads.mount({}, 'home-foot')
    await tick()
    b.listeners.bannerAdSizeChanged({ width: 390, height: 61 })
    expect(b.props['--ad-inset']).toBe('69px')
  })
})
