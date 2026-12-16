// The 2.0 match screen: the club's own ground, the walk-out, the moments on the pitch.

import { useEffect, useRef, useState } from 'react'
import { useStore } from '../../../store'
import { t } from '../../../game/i18n'
import { tieWinner, eventText } from '../../../game/model'
import { isKnockoutTie } from '../../../game/season'
import { adBridge, adsAllowed } from '../../../game/monetise'
import { liteOn, motionOn } from '../../../world/device'
import type { MatchScreen } from '../../../world/match/screen'
import { TestVerdict } from '../../TestVerdict'
import { MatchFindings } from '../../OppReport'
import { MatchPanels } from '../../MatchPanels'
import { AdSlot } from '../../AdSlot'
import { Toggle } from '../../components'
import { Veil } from '../../Veil'
import { matchSfx, soundOn, toggleSound } from '../../audio'
import { readMatchPrefs, writeMatchPrefs, setMatchScreen, type MatchPrefs } from '../../matchPrefs'
import { RatingsPanel } from './Ratings'
import { ScoreCard } from './ScoreCard'
import { StatsPanel } from './Stats'
import { MatchVerdict } from './Verdict'
import { RotateNotice, usePhoneTurned } from './RotateGuard'
import { SLOW_NOTE } from '../../matchPrefs'
import { R2 } from '../../../game/release2'
import { Comm1921 } from './Comm1921'
import { HlTip } from './HlTip'

/**
 * THE MATCH IN THE GROUND (2.0 stage 6). The screen the test page built
 * (world/match/screen.ts), on the game's own live match: the store steps the
 * engine and takes every answer (world/match/game.ts), so a result, a save and
 * a reload are what they were on the 1.9.20 screen (Live.tsx), which is still
 * here for a phone that cannot draw the ground or a manager who picks it.
 *
 * This component is the frame: the shadow host the screen is drawn in, and the
 * app's own sheets over it (the match menu, the match settings, and full time
 * with the 1.9.20 verdict, findings, stats and ratings, and Continue).
 *
 * Three.js and the world code are fetched when it mounts; if that fails, or the
 * ground cannot be drawn, it hands over to the classic screen (onFail).
 */

/** the story's pace for each of the three commentary speeds (matchPrefs.speed) */
const PACE = [0.7, 1, 1.6] as const
/** a probe's own pace (?m3dspeed=6), so a match is not three real minutes */
const probePace = (() => { try { return Number(/[?&]m3dspeed=([\d.]+)/.exec(location.search)?.[1]) || 0 } catch { return 0 } })()

export function Live3D({ onFail }: { onFail: () => void }) {
  const live = useStore(s => s.liveMatch)!
  useStore(s => s.tick)
  const host = useRef<HTMLDivElement>(null)
  const screen = useRef<MatchScreen | null>(null)
  const [fullTime, setFullTime] = useState(false)
  const [menu, setMenu] = useState(false)
  const [settings, setSettings] = useState(false)
  const [showLog, setShowLog] = useState(false)
  const [showRatings, setShowRatings] = useState(false)
  const [sound, setSound] = useState(soundOn())
  const [prefs, setPrefs] = useState(readMatchPrefs)
  // 1.9.21'S COMMENTARY OVER THE GROUND (release2 commentary1921): read once, for the
  // match, and drawn into the ground's band once the screen is up (Comm1921.tsx)
  const [c1921] = useState(() => R2.match3d && R2.commentary1921)
  const [band, setBand] = useState<HTMLElement | null>(null)
  // written over what is stored, not over this screen's copy: a choice made elsewhere since
  // it opened (the ticker, the screen) must not be put back (settingspersist.mjs)
  const setPref = (p: Partial<MatchPrefs>) => setPrefs(o => { writeMatchPrefs({ ...readMatchPrefs(), ...p }); return { ...o, ...p } })
  const pace = useRef<number>(PACE[prefs.speed] ?? 1)
  pace.current = probePace || (PACE[prefs.speed] ?? 1)
  // the highlight level, read by the screen as it draws each moment
  const level = useRef(prefs.highlights)
  level.current = prefs.highlights
  // LARGE COMMENTARY (Match settings): the screen's own sizes; off, 1.9.20's smaller type
  useEffect(() => { host.current?.classList.toggle('small-text', !prefs.bigText) }, [prefs.bigText])
  // ONE THING AT A TIME (G8): with a sheet open the stats and the commentary behind it go,
  // so they never show through its glass; at full time the review stands alone, without
  // the ground's own full-time card and the controls under it (game.ts)
  useEffect(() => { host.current?.classList.toggle('sheet-open', menu || settings) }, [menu, settings])
  useEffect(() => { host.current?.classList.toggle('ft-open', fullTime) }, [fullTime])
  /** the screen is being let go (its own context loss is not a failure) */
  const leaving = useRef(false)
  const failRef = useRef(onFail)
  failRef.current = onFail
  const ad = adsAllowed('match-foot') && !!adBridge()
  // UPRIGHT ONLY (G4): on its side the match holds behind the notice
  const turned = usePhoneTurned()
  const turnedRef = useRef(turned)
  turnedRef.current = turned

  // TOO SLOW FOR THE GROUND (2.0.0, launch: "a working fallback if the phone is too
  // slow, and the choice remembered"). Once the walk-out is under way the page's own
  // frames are timed for eight seconds; a phone that cannot keep a frame inside 80 ms
  // (about 12 a second) half the time is handed the classic screen on the line he
  // had read, and Match settings remembers it (setMatchScreen), so the next match
  // opens there too. He is told once, on the classic screen (SLOW_NOTE), and can
  // switch back in Match settings. Automated browsers draw the ground in software
  // at 4 to 8 frames a second, so they are left alone unless a probe asks (?slowtest=1).
  useEffect(() => {
    let auto = false
    try { auto = !!navigator.webdriver && !/[?&]slowtest=1\b/.test(location.search) } catch { /* no navigator */ }
    if (auto) return
    let raf = 0, last = 0, dead = false
    const gaps: number[] = []
    const start = window.setTimeout(() => {
      const step = (now: number) => {
        if (dead) return
        if (last && !document.hidden && !host.current?.classList.contains('sheet-open')) gaps.push(now - last)
        last = now
        if (gaps.length < 400 && gaps.reduce((a, b) => a + b, 0) < 8000) { raf = requestAnimationFrame(step); return }
        const slow = gaps.filter(g => g > 80).length / Math.max(1, gaps.length)
        if (gaps.length >= 20 && slow >= 0.5 && !leaving.current) {
          try { sessionStorage.setItem(SLOW_NOTE, '1') } catch { /* private mode: no note */ }
          const lm = useStore.getState().liveMatch
          if (lm) useStore.getState().matchCursor(lm.cursor, false)
          setMatchScreen('classic')
        }
      }
      raf = requestAnimationFrame(step)
    }, 6000)
    return () => { dead = true; clearTimeout(start); cancelAnimationFrame(raf) }
  }, []) // once, for the match

  // the screen, once: everything after this is the store and the screen talking
  useEffect(() => {
    let dead = false
    leaving.current = false
    if (import.meta.env.DEV) console.info('[match] the ground screen mounts')
    /** the last line the story has passed, for the whistles and the cursor */
    let passed = -1
    import('../../../world/match/game').then(m => {
      if (dead || !host.current) return
      // before the screen is built, so its first framing already leaves 1.9.21's box
      host.current.classList.toggle('c1921', c1921)
      const st = useStore.getState()
      const lm = st.liveMatch
      if (!lm) return
      try {
        screen.current = m.mountGameMatch({
          host: host.current, store: useStore as unknown as Parameters<typeof m.mountGameMatch>[0]['store'],
          lite: liteOn(), motion: motionOn(), speed: () => pace.current, ad,
          level: () => level.current,
          keyMoments: () => useStore.getState().liveMatch?.mode === 'highlights',
          preTalkMsg: lm.preTalkMsg,
          ownFeed: c1921,
          subsAtStoppage: R2.subsAtStoppage,
          // a match already under way (switched to from the classic screen) carries on from where he was
          from: lm.cursor > 0 ? lm.cursor : undefined,
          probe: typeof navigator !== 'undefined' && navigator.webdriver,
          onSettings: () => { screen.current?.pause(true); setSettings(true) },
          onMenu: () => { screen.current?.pause(true); setMenu(true) },
          onFullTime: () => {
            const s = useStore.getState()
            const n = s.liveMatch?.ctx.events.length ?? 0
            s.matchCursor(n, false)
            setFullTime(true)
          },
          onPassed: i => {
            const s = useStore.getState()
            const lm2 = s.liveMatch
            if (!lm2 || i <= passed) return
            const from = passed
            passed = i
            // the whistles and the buzz for what has just happened (1.9.20 plays the last line's)
            const e = lm2.ctx.events[i]
            if (e && i - from <= 3) matchSfx(e.fx === 'NOTRY' ? 'NOTRY' : e.type, !lm2.ctx.userSideId || e.teamId === lm2.ctx.userSideId)
            // the story's place, so a reload comes back to the line he had read
            if (i + 1 > lm2.cursor) s.matchCursor(i + 1, true)
          },
        })
        if (turnedRef.current) screen.current.pause(true)
        if (c1921) setBand(host.current.shadowRoot?.querySelector<HTMLElement>('.feed') ?? null)
      } catch (err) {
        console.warn('[match] the ground could not be drawn, using the classic screen', err)
        failRef.current()
      }
    }).catch(err => {
      if (dead) return
      console.warn('[match] the ground could not be fetched, using the classic screen', err)
      failRef.current()
    })
    return () => { dead = true; leaving.current = true; setBand(null); screen.current?.dispose(); screen.current = null }
  }, [])

  // a lost drawing context (a phone that runs out of graphics memory) is a fallback too
  useEffect(() => {
    const el = host.current
    if (!el) return
    const lost = (e: Event) => {
      if (leaving.current || (e.target as HTMLElement)?.tagName !== 'CANVAS') return
      console.warn('[match] the ground lost its drawing context, using the classic screen')
      failRef.current()
    }
    el.shadowRoot?.addEventListener('webglcontextlost', lost, true)
    el.addEventListener('webglcontextlost', lost, true)
    return () => { el.shadowRoot?.removeEventListener('webglcontextlost', lost, true); el.removeEventListener('webglcontextlost', lost, true) }
  })

  // turned on its side: held; upright again: on, unless one of the sheets is open
  useEffect(() => {
    if (turned) screen.current?.pause(true)
    else if (!menu && !settings) screen.current?.pause(false)
  }, [turned]) // the turn alone, on purpose

  // FULL TIME: the review runs from under the scorebug to the foot of the screen. The
  // whole match's commentary is behind its button, in a sheet of its own (Craig, 16 Dec
  // 08:37: "put it behind a button at full time so you click and it opens up and you
  // scroll"), not a panel under the review
  const wrap = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!band || !fullTime) return
    const place = () => {
      const el = wrap.current, sb = band.getRootNode() instanceof ShadowRoot ? (band.getRootNode() as ShadowRoot).querySelector('.scorebug') : null
      if (!el) return
      const box = el.getBoundingClientRect()
      // in the page's own pixels: the text size is a zoom, and rects come back zoomed
      const z = el.offsetHeight > 0 ? box.height / el.offsetHeight : 1
      el.style.setProperty('--c1921-foot', '0px')
      el.style.setProperty('--c1921-head', `${Math.round(((sb?.getBoundingClientRect().bottom ?? box.top + 120) - box.top) / z + 8)}px`)
    }
    place()
    const ro = new ResizeObserver(place); ro.observe(band); if (wrap.current) ro.observe(wrap.current)
    const late = window.setTimeout(place, 400)
    return () => { ro.disconnect(); window.clearTimeout(late) }
  }, [band, fullTime])

  const { ctx, fixture } = live
  const resume = () => { if (!turnedRef.current) screen.current?.pause(false) }
  const last = ctx.events[ctx.events.length - 1]
  const hs = last?.homeScore ?? 0, as = last?.awayScore ?? 0

  return (
    <div className={`m3d${band ? ' c1921' : ''}`} ref={wrap}>
      <div className="m3d-host" ref={host} data-m3d />
      {band && <Comm1921 target={band} />}
      {ad && !fullTime && <div className="m3d-ad"><AdSlot place="match-foot" /></div>}
      {/* the first match's tip: where Key, Extended and Full commentary are (2.0.0) */}
      {!fullTime && <HlTip where="3d" onShow={() => { screen.current?.pause(true); setSettings(true) }} />}

      {menu && <MatchPanels onClose={() => { setMenu(false); resume() }} />}

      {settings && (
        // MATCH SETTINGS IN THE GROUND'S OWN LOOK (Craig, 15 Dec 22:35: "The in-game
        // settings in 1.9.21 should be in 2.0.0 in the new style"): every choice 1.9.21's
        // sheet has (speed, what the ticker stops for, highlights, sound and buzz, large
        // commentary), saved the same way (matchPrefs, audio), plus the screen choice,
        // drawn in the touchline's glass (13-live.css .m3d-set)
        <Veil onClose={() => { setSettings(false); resume() }} boxClassName="modal settings-sheet m3d-set">
          <div className="grab" />
          <h3 style={{ fontSize: '1rem', margin: '2px 16px 8px' }}>{t('matchday.matchSettings')}</h3>
          <div className="ms-rows">
            <div className="set-label">{t('matchday.commentarySpeed')}</div>
            <div className="btn-row ms-seg">
              {(['matchday.spdSlow', 'matchday.spdNormal', 'matchday.spdFast'] as const).map((k, i) => (
                <button key={k} className={`btn ${i === prefs.speed ? 'gold' : 'ghost'}`} style={{ flex: 1 }}
                  data-speed={i} onClick={() => setPref({ speed: i as 0 | 1 | 2 })}>{t(k)}</button>
              ))}
            </div>
            <div className="set-label">{t('matchday.tickerStops')}</div>
            <div className="btn-row ms-seg">
              <button className={`btn ${live.mode === 'full' ? 'gold' : 'ghost'}`} style={{ flex: 1 }} data-ticker="full"
                onClick={() => useStore.getState().matchMode('full')}>{t('matchday.everyMinute')}</button>
              <button className={`btn ${live.mode === 'highlights' ? 'gold' : 'ghost'}`} style={{ flex: 1 }} data-ticker="highlights"
                onClick={() => useStore.getState().matchMode('highlights')}>{t('matchday.highlightsBtn')}</button>
            </div>
            <div className="set-label">{t('mset.highlights')}</div>
            <div className="btn-row ms-seg">
              <button className={`btn ${prefs.highlights === 'key' ? 'gold' : 'ghost'}`} style={{ flex: 1 }} data-hl="key"
                title={t((R2.defHighlights ? 'mset.hlKeySubDef' : 'mset.hlKeySub'))} onClick={() => setPref({ highlights: 'key' })}>{t('mset.hlKey')}</button>
              <button className={`btn ${prefs.highlights === 'extended' ? 'gold' : 'ghost'}`} style={{ flex: 1 }} data-hl="extended"
                title={t((R2.defHighlights ? 'mset.hlExtendedSubDef' : 'mset.hlExtendedSub'))} onClick={() => setPref({ highlights: 'extended' })}>{t('mset.hlExtended')}</button>
            </div>
            <div className="ms-note">{t(prefs.highlights === 'key' ? (R2.defHighlights ? 'mset.hlKeySubDef' : 'mset.hlKeySub') : (R2.defHighlights ? 'mset.hlExtendedSubDef' : 'mset.hlExtendedSub'))}</div>
            <div className="set-label">{t('world.mScreen')}</div>
            <div className="btn-row ms-seg">
              <button className="btn gold" style={{ flex: 1 }} data-screen="3d">{t('world.mScreen3d')}</button>
              <button className="btn ghost" style={{ flex: 1 }} data-screen="classic"
                onClick={() => { setSettings(false); setMatchScreen('classic') }}>{t('world.mScreenClassic')}</button>
            </div>
            <div className="ms-note">{t('world.mScreenSub')}</div>
          </div>
          <div className="ms-toggles">
            <Toggle on={sound} onChange={() => setSound(toggleSound())}
              label={t('matchday.soundAndBuzz')} sub={t(sound ? 'matchday.soundOn' : 'matchday.soundOff')} />
            <Toggle on={prefs.bigText} onChange={v => setPref({ bigText: v })}
              label={t('mset.bigText')} sub={t('mset.bigTextSub')} />
          </div>
          <button className="btn gold block" style={{ marginTop: 10 }} onClick={() => { setSettings(false); resume() }}>
            {t(fullTime ? 'matchday.close' : 'matchday.backToMatch')}
          </button>
        </Veil>
      )}

      {/* the 1.9.20 stamp, over the top of the screen for two seconds (outside the sheet: its
          blur would make it the box the stamp is fixed to) */}
      {fullTime && <>
        {ctx.userSideId && !(isKnockoutTie(fixture) && hs === as && !fixture.decider) && (() => {
          const isHome = ctx.userSideId === fixture.homeId
          const us = isHome ? hs : as, them = isHome ? as : hs
          const dec = us === them && fixture.decider && fixture.homeScore === fixture.awayScore ? fixture.decider : null
          const won = dec ? tieWinner(fixture) === ctx.userSideId : us > them
          const lost = dec ? !won : us < them
          return (
            <div className={`ft-stamp ${won ? 'w' : lost ? 'l' : 'd'}`}>
              <b>{t(won ? 'matchday.victory' : lost ? 'matchday.defeat' : 'matchday.drawn')}</b>
              {dec && <span>{hs} - {as} {t(dec.by === 'tries' ? 'matchday.onTries' : 'matchday.onKicks')}</span>}
            </div>
          )
        })()}
      </>}
      {/* FULL TIME: the side has gone down the tunnel; the 1.9.20 review, and the way on first */}
      {fullTime && (
        <div className="m3d-ft" role="region" aria-label={t('matchday.fullTime')}>
          <ScoreCard label={t('matchday.fullTime')} count />
          <button className="btn gold block ft-continue" onClick={() => useStore.getState().finishMatch()}>
            {t('matchday.continueToResults')}
          </button>
          <div className="review-grid">
            <div>
              <TestVerdict fxId={fixture.id} />
              <MatchVerdict />
              <MatchFindings />
            </div>
            <div><StatsPanel /></div>
          </div>
          <div className="btn-row" style={{ margin: '4px 14px' }}>
            <button className="btn ghost" onClick={() => setShowRatings(!showRatings)}>
              {t(showRatings ? 'matchday.hideRatings' : 'matchday.showRatings')}
            </button>
            <button className="btn ghost" data-ft-log onClick={() => setShowLog(true)}>
              {t('matchday.showCommentary', { n: ctx.events.filter(e => eventText(e)).length })}
            </button>
          </div>
          {showRatings && <RatingsPanel />}
        </div>
      )}
      {/* THE WHOLE COMMENTARY, ON A TAP (Craig, 16 Dec 08:37): a sheet that scrolls,
          oldest at the top, opened on the latest line, closed back to the review */}
      {fullTime && showLog && (
        <Veil onClose={() => setShowLog(false)} boxClassName="modal settings-sheet m3d-set m3d-log">
          <div className="grab" />
          <h3 style={{ fontSize: '1rem', margin: '2px 16px 8px' }}>{t('matchday.showCommentary', { n: ctx.events.filter(e => eventText(e)).length })}</h3>
          <FullLog />
          <button className="btn gold block" style={{ marginTop: 10 }} onClick={() => setShowLog(false)}>{t('matchday.close')}</button>
        </Veil>
      )}
      {turned && <RotateNotice />}
    </div>
  )
}

/** the whole commentary at full time, as the 1.9.20 screen lists it: every line that
 *  says something, in its own scroll box, opened on the latest line */
function FullLog() {
  const live = useStore(s => s.liveMatch)!
  const box = useRef<HTMLDivElement>(null)
  // on the latest line, and again once the sheet has finished rising and the type has
  // settled (big type lays the list out a frame late), unless he has started scrolling
  useEffect(() => {
    const b = box.current
    if (!b) return
    let touched = false
    const mark = () => { touched = true }
    const go = () => { if (!touched) b.scrollTop = b.scrollHeight }
    go()
    const raf = requestAnimationFrame(go), late = window.setTimeout(go, 300)
    b.addEventListener('touchstart', mark, { passive: true }); b.addEventListener('wheel', mark, { passive: true })
    return () => { cancelAnimationFrame(raf); window.clearTimeout(late); b.removeEventListener('touchstart', mark); b.removeEventListener('wheel', mark) }
  }, [])
  return (
    <div className="m3d-log-list" ref={box} data-ft-lines>
      {live.ctx.events.filter(e => eventText(e)).map((e, i) => (
        <div key={i} className="tick-event">
          <span className="min">{Math.min(80, e.min)}'</span>
          <span className="txt">{eventText(e)}</span>
        </div>
      ))}
    </div>
  )
}
