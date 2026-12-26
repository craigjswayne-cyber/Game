import { SKINS, skinLocked, useStore, type Skin } from '../../store'
import { useState } from 'react'
import { SectionTitle, Toggle } from '../components'
import { introOn, setIntroOn } from '../Intro'
import { hapticsOn, setHapticsOn, soundOn, toggleSound } from '../audio'
import { LANGS, getLang, t } from '../../game/i18n'
import { Glyph } from '../glyphs'
import { adPrivacyAvailable, showAdPrivacy } from '../../game/monetise'
import { liteGuess, litePref, reduceMotionOn, setLitePref, setReduceMotion, type LitePref } from '../../world/device'

/**
 * SETTINGS. Above Report a Bug in the manager's menu, because it is the page a
 * player looks for before they conclude something is broken.
 *
 * It holds the choices that change how the game LOOKS and READS and nothing
 * that changes how it plays - the skin, the floodlights, the language, the type
 * size and, since v1.5.3, whether the press call the manager he or she. The
 * first four are stored on the device, so a career carried to another phone
 * arrives in that phone's colours and its owner's language; the pronoun is the
 * exception and is kept in the save, because it is a fact about the manager
 * rather than a preference of the handset. The type size joined them in v1.2.3,
 * when the title screen's copy of it was removed and this became its one
 * address.
 *
 * THE SWATCHES ARE THE REAL TOKENS. Each card paints itself from the same CSS
 * variables the skin ships, scoped by the skin's own class, so the preview
 * cannot drift from the theme: if a colour changes in tokens.css this page
 * changes with it, and if a skin were ever missing from tokens.css its card
 * would render unstyled and say so loudly.
 */

/** The four choices, in the order they are offered. Every one of them is a
 *  PAIR from v1.2.3 - a night palette and a daylight one - so the floodlight
 *  switch below means the same thing whichever is chosen. */
const SKIN_KEYS: Record<Skin, { name: string; line: string }> = {
  default: { name: 'settings.skinDefault', line: 'settings.skinDefaultLine' },
  midnight: { name: 'settings.skinMidnight', line: 'settings.skinMidnightLine' },
  heritage: { name: 'settings.skinHeritage', line: 'settings.skinHeritageLine' },
  stealth: { name: 'settings.skinStealth', line: 'settings.skinStealthLine' },
}

/** A row of the colours that carry meaning, drawn in the skin being offered.
 *  Five swatches, because five is what the eye can compare at a glance: the
 *  page behind, a card on it, the button, a win and a loss.
 *
 *  It carries the floodlight state too (v1.2.3): every skin has a daylight
 *  palette now, so a preview that always drew the night one would be showing
 *  a player in daylight a set of colours they would not get. */
function Swatches({ skin, night }: { skin: Skin; night: boolean }) {
  return (
    <div className={`skin-swatches skin-${skin}${night ? '' : ' day'}`} aria-hidden="true">
      <i style={{ background: 'var(--canvas)' }} />
      <i style={{ background: 'var(--surface-1)' }} />
      <i style={{ background: 'var(--primary)' }} />
      <i style={{ background: 'var(--positive)' }} />
      <i style={{ background: 'var(--danger)' }} />
      <i style={{ background: 'var(--gold)' }} />
    </div>
  )
}

export default function Settings() {
  const [adPrivacyMsg, setAdPrivacyMsg] = useState<string | null>(null)
  const go = useStore(s => s.go)
  const skin = useStore(s => s.skin)
  const setSkin = useStore(s => s.setSkin)
  const night = useStore(s => s.night)
  const toggleNight = useStore(s => s.toggleNight)
  const lang = useStore(s => s.lang)
  const setLang = useStore(s => s.setLang)
  const game = useStore(s => s.game)
  const mgrGender = game?.mgrGender === 'w' ? 'w' : 'm'
  const setMgrGender = useStore(s => s.setMgrGender)
  const textScale = useStore(s => s.textScale)
  const setTextScale = useStore(s => s.setTextScale)
  const [intro, setIntro] = useState(introOn)
  const [haptics, setHaptics] = useState(hapticsOn)
  const [sound, setSound] = useState(soundOn)
  const [still, setStill] = useState(reduceMotionOn)
  const [lite, setLite] = useState<LitePref>(litePref)

  return (
    <>
      <SectionTitle sub={t('settings.sub')}>{t('settings.title')}</SectionTitle>

      {/* ---- the skins ---- */}
      <div className="card">
        <div style={{ fontWeight: 700, fontSize: '0.875rem' }}>{t('settings.skin')}</div>
        <div className="meta" style={{ marginTop: 1 }}>{t('settings.skinLine')}</div>
      </div>
      {/* A locked skin still shows its name, its line and its full swatch row.
          Hiding what is behind the door sells nothing: the point of putting
          the three palettes on this page is that somebody scrolls past them,
          likes one, and finds out it is a pound ninety-nine away. Tapping a
          locked card goes to the Store rather than doing nothing, because a
          card that looks pressable and is not is a bug report. */}
      {SKINS.map(s => {
        const locked = skinLocked(s)
        return (
          <button key={s} className={`card skin-card${skin === s ? ' on' : ''}`}
            aria-pressed={skin === s}
            onClick={() => locked ? go('supporter') : setSkin(s)}>
            <div className="skin-card-top">
              <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
                <div style={{ fontWeight: 700, fontSize: '0.875rem' }}>{t(SKIN_KEYS[s].name)}</div>
                <div className="meta" style={{ marginTop: 1 }}>{t(SKIN_KEYS[s].line)}</div>
              </div>
              {skin === s && !locked && <span className="chip" style={{ flexShrink: 0, color: 'var(--gold)', fontWeight: 700 }}>✓</span>}
              {locked && <span className="chip" style={{ flexShrink: 0, color: 'var(--gold)', fontWeight: 700 }}>{t('settings.skinPro')}</span>}
            </div>
            <Swatches night={night} skin={s} />
          </button>
        )
      })}
      {SKINS.some(skinLocked) && (
        <button className="btn ghost block" onClick={() => go('supporter')}>
          {t('settings.skinProCta')}
        </button>
      )}

      {/* ---- floodlights: the same switch as the title bar, said in words ----
          The icon in the header is quicker once you know what it is; this is
          where somebody who does not goes looking.

          It was hidden behind `skin === 'default'` in v1.2.1, on the reasoning
          that each skin was a dark palette with no daylight twin. That was
          true and it was still the wrong call: hiding the switch did not stop
          the header icon toggling the class, so on a skin the button was live
          and did nothing (owner, v1.2.3: "night/day mode is useless on new
          skins"). Every skin has a daylight twin now - see the second half of
          tokens.css - so the switch is offered on all four and works on all
          four. */}
      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="row-ico" style={{ fontSize: '1.25rem' }}><Glyph name={night ? 'moon' : 'sun'} /></span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: '0.875rem' }}>{t('settings.floodlights')}</div>
            <div className="meta" style={{ marginTop: 1 }}>{t(night ? 'settings.floodOn' : 'settings.floodOff')}</div>
          </div>
        </div>
        <button className="btn ghost block" style={{ marginTop: 8 }} onClick={toggleNight}>
          {t(night ? 'settings.goDay' : 'settings.goNight')}
        </button>
      </div>

      {/* ---- sound: the same stored value as the match screen's Sound and buzz,
          here so the opening titles can be silenced without playing a match ---- */}
      <div className="card" data-set="sound">
        <Toggle on={sound} onChange={() => setSound(toggleSound())}
          label={t('settings.sound')} sub={t('settings.soundLine')} />
      </div>

      {/* ---- haptics (1.9.13): the buzz on its own switch, audio.ts ---- */}
      <div className="card">
        <Toggle on={haptics} onChange={v => { setHapticsOn(v); setHaptics(v) }}
          label={t('settings.haptics')} sub={t('settings.hapticsLine')} />
      </div>

      {/* ---- lighter graphics and reduce motion (2.0.0, Craig 15 Dec: for cheaper
          phones). Both kept on this device (world/device.ts). Lighter graphics is the
          weak-phone path for the 3D match and grounds: fewer pixels, simpler shadows,
          no antialiasing, a thinner crowd, fewer raindrops; Automatic guesses from
          the phone and says what it chose. Reduce motion follows the phone's own
          setting until it is touched, and stills the camera moves, shakes, flashes
          and glides. ---- */}
      <div className="card" data-set="lite">
        <div style={{ fontWeight: 700, fontSize: '0.875rem' }}>{t('settings.lite')}</div>
        <div className="meta" style={{ marginTop: 1 }}>{t('settings.liteLine')}</div>
        <div className="btn-row" style={{ marginTop: 8 }} role="radiogroup" aria-label={t('settings.lite')}>
          {(['auto', 'on', 'off'] as const).map(v => (
            <button key={v} className={`btn ${lite === v ? 'gold' : 'ghost'}`} style={{ flex: 1 }}
              role="radio" aria-checked={lite === v} data-lite-opt={v}
              onClick={() => { setLitePref(v); setLite(v) }}>
              {t(v === 'auto' ? 'settings.liteAuto' : v === 'on' ? 'settings.liteOn' : 'settings.liteOff')}
            </button>
          ))}
        </div>
        {lite === 'auto' && <div className="meta" style={{ marginTop: 6 }}>{t(liteGuess() ? 'settings.liteGuessOn' : 'settings.liteGuessOff')}</div>}
      </div>
      <div className="card" data-set="motion">
        <Toggle on={still} onChange={v => { setReduceMotion(v, typeof navigator !== 'undefined' && navigator.webdriver); setStill(v) }}
          label={t('settings.reduceMotion')} sub={t('settings.reduceMotionLine')} />
      </div>

      {/* ---- the opening titles (1.8.0): on by default, off for good here ---- */}
      <div className="card">
        <Toggle on={intro} onChange={v => { setIntroOn(v); setIntro(v) }}
          label={t('settings.intro')} sub={t('settings.introLine')} />
      </div>

      {/* ---- language: the same picker as the title screen ----
          THE SELECT GETS ITS OWN LINE. Sitting it beside the label made a
          three-way fight for one row's width between an icon, a sentence and
          a native picker that will not shrink - and the sentence lost, coming
          out one word per line down the left with the picker overlapping it.
          Exactly the fault the Sugar Daddy row had. Stacked, every language
          name fits at every type size, in all five languages. */}
      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="row-ico" style={{ fontSize: '1.25rem' }}><Glyph name="nations" /></span>
          <div style={{ flex: 1, minWidth: 0 }}>
            {/* the title screen's label is capitals; here it sits among
                sentence-case titles, so it is put into their case (UI QA) */}
            <div className="set-title-case" style={{ fontWeight: 700, fontSize: '0.875rem' }}>{t('menu.language')}</div>
            <div className="meta" style={{ marginTop: 1 }}>{t('settings.langLine')}</div>
          </div>
        </div>
        <select className="inline-input lang-select" value={lang} aria-label={t('menu.language')}
          style={{ width: '100%', marginTop: 8, fontSize: '0.8125rem', padding: '6px 10px', lineHeight: 1.2 }}
          onChange={ev => setLang(ev.target.value as typeof lang)}>
          {LANGS.map(l => <option key={l.code} value={l.code} lang={l.code}>{l.label}</option>)}
        </select>
      </div>

      {/* ---- advert privacy choices (1.8.11) ----
          Google requires players in the EEA and UK to be able to change their
          advert consent from inside the app at any time. Shown only where the
          consent SDK says it is required, and only in a shell with adverts. */}
      {adPrivacyAvailable() && (
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="row-ico" style={{ fontSize: '1.25rem' }}><Glyph name="paper" /></span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: '0.875rem' }}>{t('settings.adPrivacy')}</div>
              <div className="meta" style={{ marginTop: 1 }}>{adPrivacyMsg ?? t('settings.adPrivacyLine')}</div>
            </div>
          </div>
          <button className="btn ghost block" style={{ marginTop: 8 }}
            onClick={() => { void showAdPrivacy().then(okd => setAdPrivacyMsg(okd ? null : t('settings.adPrivacyFail'))) }}>
            {t('settings.adPrivacyOpen')}
          </button>
        </div>
      )}

      {/* ---- he or she ----
          Asked at the end of the new-career wizard until v1.5.3, on the
          reasoning that it is a fact about the manager rather than a
          preference. It is both, and the wizard was the wrong place for it:
          somebody who wants to be called she reads eight screens of a career
          being set up before the game mentions that it can, and if they miss
          the tile there is no way back short of starting again (owner: "move
          he/she section to the settings"). Here it can be changed on the
          Tuesday of any week, and the stories already in the inbox re-render
          in the new pronoun the same way they re-render in a new language -
          they are keys and variables, not sentences (i18n.ts).

          The one thing on this page that is kept in the SAVE rather than on
          the device, because it belongs to the manager and not to the phone.
          The device remembers the last answer as well, so the next career
          starts where this one left off. */}
      {game && (
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="row-ico" style={{ fontSize: '1.25rem' }}><Glyph name="paper" /></span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: '0.875rem' }}>{t('settings.pronoun')}</div>
              <div className="meta" style={{ marginTop: 1 }}>{t('settings.pronounLine')}</div>
            </div>
          </div>
          <div className="btn-row" style={{ marginTop: 8 }} role="radiogroup" aria-label={t('settings.pronoun')}>
            {(['m', 'w'] as const).map(g => (
              <button key={g} className={`btn mgr-gender-btn ${mgrGender === g ? 'gold' : 'ghost'}`}
                style={{ flex: 1 }} role="radio" aria-checked={mgrGender === g}
                onClick={() => setMgrGender(g)}>
                {t(g === 'w' ? 'settings.pronounShe' : 'settings.pronounHe')}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ---- type size: the only place it lives now ----
           The title screen carried a second copy of this control until v1.2.3
           ("remove text size from the main menu now we have it in settings").
           It keeps the .text-scale-row / .text-scale-btn class names the old
           row had, because they are how textscale.mjs and langprobe.mjs find
           the control - the same control, at its one address. */}
      <div className="card text-scale-row">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="row-ico" style={{ fontSize: '1.25rem' }}><Glyph name="text" /></span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="ts-label" style={{ fontWeight: 700, fontSize: '0.875rem' }}>{t('settings.textSize')}</div>
            <div className="meta" style={{ marginTop: 1 }}>{t('settings.textSizeLine')}</div>
          </div>
        </div>
        <div className="btn-row" style={{ marginTop: 8 }}>
          {[1, 1.15, 1.3].map(v => (
            <button key={v} className={`btn text-scale-btn ${textScale === v ? 'gold' : 'ghost'}`}
              style={{ flex: 1 }} aria-pressed={textScale === v}
              onClick={() => setTextScale(v)}>
              {t(v === 1 ? 'settings.textNormal' : v === 1.15 ? 'settings.textBigger' : 'settings.textBiggest')}
            </button>
          ))}
        </div>
      </div>

      <div className="muted" style={{ padding: '10px 16px', fontSize: '0.75rem' }}>
        {t('settings.fineprint', { lang: LANGS.find(l => l.code === getLang())?.label ?? '' })}
      </div>
      <div className="spacer" />
    </>
  )
}
