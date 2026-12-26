import { useEffect, useState } from 'react'
import { useStore } from '../../store'
import { PINNACLE_SKU, hasEntitlement, tillOpen } from '../../game/monetise'
import { deleteSave, peekResumes, type SaveMeta } from '../../game/save'
import type { LiveStamp } from '../../game/resume'
import { seasonLabel } from '../../game/model'
import { LANGS, t } from '../../game/i18n'
import { DeleteConfirm, SavesUnread, openSlot, useSaveList } from './Saves'
import { BrandMark, StudioMark } from '../components'
import logoArt from '../phase-logo.webp'
import { R2 } from '../../game/release2'
import { dismiss, dismissed, isAndroidShell } from '../../game/shell'

export default function Menu() {
  const go = useStore(s => s.go)
  const lang = useStore(s => s.lang)
  const supporter = useStore(s => s.supporter)
  const setLang = useStore(s => s.setLang)
  const { saves: listed, failed, refresh } = useSaveList()
  const saves = listed ?? []
  const [showLoad, setShowLoad] = useState(false)
  const [, redraw] = useState(0)
  const [loadMsg, setLoadMsg] = useState<string | null>(null)
  const [confirmDel, setConfirmDel] = useState<string | null>(null)

  // THE MATCH STILL GOING (1.8.2). A career left mid-match has that match
  // played out as it opens (round 5: store.resumeLiveMatch), so the tile says
  // so before it is pressed rather than surprising anybody. Read from the
  // live-match records, never from the career itself.
  const [live, setLive] = useState<{ slot: string; rec: LiveStamp }[]>([])
  useEffect(() => { void peekResumes<LiveStamp>().then(setLive).catch(() => {}) }, [])
  const liveFor = (m: SaveMeta) => live.find(l => l.slot === m.slot
    && l.rec.season === m.season && l.rec.week === m.week && !!l.rec.opp)?.rec.opp

  const load = async (slot: string, keepPlace = false) => {
    setLoadMsg(await openSlot(slot, keepPlace))
  }

  return (
    <div className="title-screen">
      {R2.brand ? (
        /* THE 2.0.0 LOGO (Craig, 14 Dec; release2.ts brand): the wordmark and its panel
           as one picture, in place of the drawn badge and the three set lines; the
           name in words as well, for a screen reader and for every harness that
           knows the title screen by its RUGBY */
        <h1 className="title-logo">
          <img src={logoArt} alt="" width={859} height={381} draggable={false} />
          <span className="sr-only">PHASE: RUGBY MANAGER</span>
        </h1>
      ) : <>
        <BrandMark size={60} />
        <hr className="rules" />
        {/* three lines, as the key art sets it (owner: "Phase Rugby Manager
            should be over three lines on the title screen") */}
        <h1 aria-label="PHASE: Rugby Manager"><b>PHASE</b><br />RUGBY<br />MANAGER</h1>
      </>}
      {/* set in caps at the user's request, so it reads as a strapline under the
          title rather than as a sentence someone left there */}
      <div className={R2.brand ? 'tagline tagline2' : 'tagline'}>{t(R2.brand ? 'menu.tagline2' : 'menu.tagline')}</div>
      {/* the release under the strapline reads from the same build stamp as the
          footer (vite.config.ts defines it from package.json), so the version
          on the tin can never drift from the version in the box */}
      <div className="muted" style={{ marginTop: 10, letterSpacing: 1 }}>{__BUILD_TAG__.split(' ')[0]}</div>
      <hr className="rules" />
      <div className="menu-btns">
        {failed && <SavesUnread onRetry={() => void refresh()} />}
        {loadMsg && <div className="card" role="alert" data-sv-loadmsg><div className="meta" style={{ fontWeight: 600 }}>{loadMsg}</div></div>}
        {(() => {
          // One tap back into the most recent save, landing on the screen it was
          // left on. Opening the game asks this question rather than answering it:
          // for a while the app honoured the same bookmark automatically on a cold
          // start, which skipped the title screen entirely and made this tile
          // unreachable. A refresh still resumes in place - see store.resume.
          const newest = [...saves].sort((a, b) => b.savedAt - a.savedAt)[0]
          if (!newest) return null
          return (
            <button className="btn gold continue-tile" onClick={() => void load(newest.slot, true)}>
              {/* one line, always: the longest club name in the game is
                  "Montpellier Hérault Rugby" and a manager can be called
                  anything, so the line ellipsises rather than wrapping */}
              <div className="ct-line">{t('menu.continue', { manager: newest.managerName, club: newest.club })}</div>
              <div className="ct-sub">{t('menu.savedAt', { season: seasonLabel(newest.season), week: newest.week })}</div>
              {liveFor(newest) && <div className="ct-sub">{t('menu.matchLive', { opp: liveFor(newest)! })}</div>}
            </button>
          )
        })()}
        {/* NEW CAREER, and nothing about which game (v1.5.3 asked it here,
            v1.5.4 does not). The picker sat one line under Continue, which
            made it look like a switch on the career already running - the
            owner selected the women's game, pressed Continue and arrived back
            in the men's one, which is exactly what the layout promised and not
            what the code does. It cannot do it either: a save holds one game
            and cannot change (src/game/gender.ts).

            So the question moves to the top of the new-career wizard, where it
            is the first thing that screen asks and the league list underneath
            answers to it. This screen offers the door; what is behind it is
            chosen once you are through. */}
        <button className={saves.length ? 'btn ghost' : 'btn gold'}
          style={saves.length ? { color: 'var(--text-primary)', borderColor: 'var(--border-strong)', fontSize: '1rem' } : { fontSize: '1rem', padding: '13px' }}
          onClick={() => go('newgame')}>
          {t('menu.newCareer')}
        </button>
        {saves.length > 0 && (
          <button className="btn ghost" style={{ color: 'var(--text-primary)', borderColor: 'var(--border-strong)', fontSize: '1rem' }}
            onClick={() => setShowLoad(!showLoad)}>
            {t('menu.loadCareer')}
          </button>
        )}
        {/* START AS AN INTERNATIONAL COACH (1.9.16). Owner: "there should be an
            option on the first page - start as an international coach - this
            should be a paid option on the main menu - the other route of
            coaching a club should still be free. It should be the style of
            the store button." Shown where there is a store to buy it from, or
            to somebody who already owns it; the website has neither. */}
        {(tillOpen() || hasEntitlement(PINNACLE_SKU)) && (
          <button className="card store-card intl-start-card" data-intl-start onClick={() => go('newgame', 'intl')}>
            <div className="store-word">{t('menu.intlStart')}</div>
            <div className="store-sub">{t(hasEntitlement(PINNACLE_SKU) ? 'menu.intlStartOwned' : 'menu.intlStartSub')} ›</div>
          </button>
        )}
        {/* The Discord link lived here for a day and moved into the game
            (owner, 1.8.1): the foot of Home and the manager's menu, where a
            player in a career will actually see it. */}
        {/* FIRST RUN OF THE NEW PLAY APP (v1.2.9): a player who backed up in
            the old one needs to find Import before they start a fresh career
            and lose heart. Only in the Android shell, only with nothing saved,
            and only until it is put away. */}
        {isAndroidShell() && listed?.length === 0 && !dismissed('rm-import-hint') && (
          // 1.8.3 (owner: "make it more premium looking"): one quiet panel
          // instead of a card with a gold stripe and two equal buttons. The
          // import is the one action, full width; starting fresh is the way
          // out, set as a text button under it.
          <div className="import-hint">
            <div className="import-hint-title">{t('menu.importHintTitle')}</div>
            <div className="import-hint-body">{t('menu.importHintBody')}</div>
            <button className="btn gold import-hint-go" onClick={() => go('saves')}>{t('menu.importHintGo')}</button>
            <button className="import-hint-no" onClick={() => { dismiss('rm-import-hint'); redraw(n => n + 1) }}>{t('menu.importHintNo')}</button>
          </div>
        )}
        {showLoad && saves.map(s => (
          <div key={s.slot} style={{ display: 'flex', gap: 6 }}>
            <button className="btn" style={{ flex: 1, background: 'var(--surface-3)' }} onClick={() => void load(s.slot)}>
              {s.managerName} - {s.club}
              <div style={{ fontSize: '0.6875rem', opacity: .8 }}>{t('menu.savedAt', { season: seasonLabel(s.season), week: s.week })}</div>
              {liveFor(s) && <div style={{ fontSize: '0.6875rem', opacity: .8 }}>{t('menu.matchLive', { opp: liveFor(s)! })}</div>}
            </button>
            {/* a cross beside the Load button, a thumb's width from the career
                you meant to open: it only asks (DeleteConfirm, B-12) */}
            <button className="btn danger" style={{ padding: '0 12px' }} aria-label={t('world.svDelete')} title={t('world.svDelete')}
              onClick={() => setConfirmDel(s.slot)}>✕</button>
          </div>
        ))}
      </div>
      {confirmDel && (() => {
        const meta = saves.find(s => s.slot === confirmDel)
        return meta ? <DeleteConfirm slot={confirmDel} meta={meta} onNo={() => setConfirmDel(null)}
          onYes={() => { setConfirmDel(null); void deleteSave(meta.slot).then(refresh) }} /> : null
      })()}
      {/* Language stays on the title screen so it can be answered BEFORE a
          career exists - a French speaker should never have to start one in
          English to find the switch. Text size used to sit above it and no
          longer does: Settings owns that now, and one control in two places
          is one place too many (owner, v1.2.3: "remove text size from the
          main menu now we have it in settings"). Language is the exception
          because Settings is unreachable until a career is running.

          The labels are written in their own language ("Français", not
          "French"): somebody hunting for their language is scanning for the
          word they would use for it. */}
      <div className="lang-row" style={{ marginTop: 32, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
        <span className="muted" style={{ fontSize: '0.75rem', letterSpacing: 1 }}>{t('menu.language')}</span>
        {/* a dropdown, not a button row (owner, v1.2.0: "languages to be a
            drop down menu"): five names no longer fit across a phone, and a
            native select is the one control every platform renders well at
            the bottom of a title screen. Each option keeps its own lang
            attribute so a screen reader pronounces Français in French and
            日本語 in Japanese. */}
        <select className="inline-input lang-select" value={lang}
          aria-label={t('menu.language')}
          style={{ fontSize: '0.8125rem', padding: '4px 10px', lineHeight: 1.2 }}
          onChange={ev => setLang(ev.target.value as typeof lang)}>
          {LANGS.map(l => (
            <option key={l.code} value={l.code} lang={l.code}>{l.label}</option>
          ))}
        </select>
      </div>
      {/* The mark somebody paid for. It is deliberately the whole of what the
          purchase shows: a line on the screen they see most, and nothing
          anywhere that another player could be measured against. */}
      {supporter && (
        <div className="supporter-mark" style={{ marginTop: 18 }}>★ {t('supporter.badge')}</div>
      )}
      {/* two lines (owner, 27 Sep 2026: "unofficial and independent on a
          single line, then the not affiliated on the line below"): split
          after the first sentence, in every language */}
      <div style={{ marginTop: 22, fontSize: '0.6875rem', opacity: .65 }}>
        {(() => {
          const d = t('menu.disclaimer'), m = /^(.+?[.。])\s*(.+)$/.exec(d)
          return m ? <><div>{m[1]}</div><div>{m[2]}</div></> : d
        })()}
      </div>
      {/* WHICH BUILD IS THIS? Two phones, two people, and no way to tell a stale
          tab from a fresh deploy except by hunting for a feature. Stamped in at
          build time by vite.config.ts, and deliberately the quietest thing on
          the screen. */}
      <div className="build-tag">{__BUILD_TAG__}</div>
      {/* the studio, under the build line (owner, circling the space at the
          foot of the title screen: "Put the logo here instead") */}
      <div className="studio-foot"><StudioMark size={52} /></div>
    </div>
  )
}
