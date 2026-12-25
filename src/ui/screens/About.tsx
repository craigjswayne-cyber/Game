import { useEffect, useState } from 'react'
import { useStore } from '../../store'
import { SectionTitle } from '../components'
import { CONTACT_MAILTO, DEV_CONTACT, PUBLISHER, PUBLISHER_ADDRESS } from '../../game/bugreport'
import { COMMUNITY_URL, IDEAS_URL, INSTAGRAM_URL, TIKTOK_URL } from '../../game/community'
import { Glyph } from '../glyphs'
import { adBridgePresent, adBridgeWhy, billingBridgePresent, tillHealth, tillOpen, type TillState } from '../../game/monetise'
import { nativePlatform } from '../../game/shell'
import { t } from '../../game/i18n'

/**
 * About and legal: the page a store reviewer looks for, and the page a player
 * ends up on when they want to know who made this and what it does with their
 * data.
 *
 * Four things live here because they have nowhere better to be, and because
 * having them SOMEWHERE reachable is the difference between a listing that
 * passes review and one that comes back:
 *
 *   the build, so a bug report can name it;
 *   the privacy policy, one tap away rather than only on a store page - it
 *     ships in public/ and is served from this same origin, so reading it costs
 *     no request to anybody else and works on a plane;
 *   what the game is not - unofficial, unaffiliated, no badges, real names used
 *     for identification and nothing else;
 *   the way to say something to a human, which is the same address the bug
 *     report screen uses.
 */
export default function About() {
  const platform = nativePlatform()
  const storeOn = billingBridgePresent()
  const adsOn = adBridgePresent()
  const adsWhy = adBridgeWhy()

  // WHICH PRODUCT, NOT JUST HOW MANY. The shop's own banner says "the store
  // answered for 10 of 11 products" and stops there, which is right for a
  // shopper and useless for the person who has to go and create the missing
  // one - it sent the owner hunting through two web consoles for a product
  // nobody had named. The ids are ugly and belong here, on the page that
  // already reports which bridges the shell brought, rather than on a shelf.
  const [till, setTill] = useState<TillState | null>(null)
  useEffect(() => {
    if (!platform || !storeOn) return
    let alive = true
    void tillHealth().then(h => { if (alive) setTill(h) })
    return () => { alive = false }
  }, [platform, storeOn])
  const go = useStore(s => s.go)

  return (
    <>
      <SectionTitle sub={t('about.sub')}>{t('about.title')}</SectionTitle>

      <div className="card">
        <div className="fact-label">{t('about.buildLabel')}</div>
        <div className="meta">{__BUILD_TAG__}</div>
      </div>

      <div className="card">
        <div className="fact-label">{t('about.unofficialLabel')}</div>
        <div className="meta">{t('about.unofficialBody')}</div>
        <div className="meta" style={{ marginTop: 6 }}>{t('about.madeUp')}</div>
      </div>

      {/* the news partner (owner, 1.8.7): Ruck is the named source over the
          league news, the rumour mill and the law talk. The independence
          line above stays exactly as it is. */}
      <div className="card">
        <div className="fact-label">{t('about.newsPartnerLabel')}</div>
        <div className="meta">{t('about.newsPartnerBody', { site: 'ruck.co.uk' })}</div>
      </div>

      <div className="card">
        <div className="fact-label">{t('about.privacyLabel')}</div>
        <div className="meta">{t('about.privacyBody')}</div>
        {/* same origin, shipped in public/: no request to anybody else, and it
            opens offline once the app has been opened once */}
        <a className="btn ghost block" style={{ marginTop: 8 }} href="./privacy.html" target="_blank" rel="noreferrer">
          {t('about.privacyBtn')}
        </a>
      </div>

      {/* one card, one line, one door (v1.1.4: the store speaks for itself) */}
      {tillOpen() && (
        <div className="card">
          <div className="fact-label">{t('about.storeLabel')}</div>
          <div className="meta">{t('about.storeBody')}</div>
          <button className="btn gold block" style={{ marginTop: 8 }} onClick={() => go('supporter')}>
            {t('about.storeBtn')}
          </button>
        </div>
      )}

      {/* ---- WHAT THE SHELL BROUGHT WITH IT ----
          Reported from a phone: "the store on iPhone doesn't seem to be
          working" and "ads aren't showing". Both come from the app AROUND the
          game - StoreKit or Play Billing for one, AdMob for the other - and
          both are injected by the native shell at boot. When the shell is
          built without them the game sees nothing and, until now, said
          nothing: the store row simply did not render and the adverts simply
          did not appear, with no way to tell a missing bridge from a working
          one that had nothing to show. The packaging walkthrough even warns
          about it - "if PhaseBilling.m is not in the target, the purchase
          bridge is invisible to the game and every product reads unavailable,
          with no error anywhere to tell you why".
          This is that error. Inside a native shell only, because in a browser
          neither is expected and saying so would read as a fault. */}
      {platform && (
        <div className="card">
          <div className="fact-label">{t('about.bridgeLabel')}</div>
          <div className="meta">{t('about.bridgeBody')}</div>
          <div className="meta bridge-line" style={{ marginTop: 6 }}>
            {t('about.bridgeShell', { platform })}
          </div>
          <div className="meta bridge-line">
            {t('about.bridgeStore')}: <b style={{ color: storeOn ? 'var(--positive)' : 'var(--text-negative)' }}>
              {t(storeOn ? 'about.bridgeOn' : 'about.bridgeOff')}
            </b>
          </div>
          <div className="meta bridge-line">
            {t('about.bridgeAds')}: <b style={{ color: adsOn ? 'var(--positive)' : 'var(--text-negative)' }}>
              {t(adsOn ? 'about.bridgeOn' : 'about.bridgeOff')}
            </b>
          </div>
          {/* A bridge that is present and still shows nothing has a reason, and
              the reason has until now only ever gone to a console nobody on a
              phone can open. It is the bridge's own English string, so it is
              not translated: it is a diagnostic to read back to us, not copy
              for a player. */}
          {adsOn && adsWhy && adsWhy !== 'ready' && (
            <div className="meta bridge-line">{t('about.bridgeAdsWhy')}: {adsWhy}</div>
          )}
          {till && (
            <div className="meta bridge-line">
              {t('about.bridgeProducts', { live: till.live, asked: till.asked })}
              {till.missing.length > 0 && (
                <>: <b style={{ color: 'var(--text-negative)' }}>{till.missing.join(', ')}</b></>
              )}
            </div>
          )}
        </div>
      )}

      <div className="card">
        <div className="fact-label">{t('about.communityLabel')}</div>
        <div className="meta">{t('about.communityBody')}</div>
        <a className="btn gold block" style={{ marginTop: 8 }} href={COMMUNITY_URL} target="_blank" rel="noopener noreferrer">
          {t('about.communityLink')}
        </a>
        <a className="btn ghost block ideas-discord" style={{ marginTop: 8 }} href={IDEAS_URL} target="_blank" rel="noopener noreferrer">
          <Glyph name="gossip" /> {t('menu.ideasDiscord')}
        </a>
        {/* the game's own accounts (1.9.3): brand names, so not translated */}
        <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
          <a className="btn ghost" style={{ flex: 1 }} href={TIKTOK_URL} target="_blank" rel="noopener noreferrer">TikTok</a>
          <a className="btn ghost" style={{ flex: 1 }} href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer">Instagram</a>
        </div>
      </div>

      <div className="card">
        <div className="fact-label">{t('about.contactLabel')}</div>
        <div className="meta">{t('about.contactBody')}</div>
        <a className="btn ghost block" style={{ marginTop: 8 }} href={CONTACT_MAILTO}>{DEV_CONTACT}</a>
        {/* the company's own name and address are not translated: they are
            what is on the register, in every language */}
        <div className="meta muted" style={{ marginTop: 10 }}>
          {t('about.publishedBy')} <b>{PUBLISHER}</b>, {PUBLISHER_ADDRESS}
        </div>
      </div>

      <div className="muted" style={{ padding: '4px 16px 0', fontSize: '0.75rem' }}>{t('about.thanks')}</div>
      <div className="spacer" />
    </>
  )
}
