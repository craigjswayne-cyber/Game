import { useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../../store'
import { t } from '../../game/i18n'
import { KIND_OF, OFF, OFFICE_STYLES, type OfficePrefs } from '../../game/officeplaces'
import { officeFor, officeItemsFor, officePrefs } from '../../world/fromgame'
import { worldDay } from '../../world/season'
import { canDraw, liteOn } from '../../world/device'
import type { OfficeSpec, OfficeView } from '../../world/office'
import { SectionTitle } from '../components'
import '../styles/office.css'

/**
 * THE MANAGER'S OFFICE (2.0, proposal 1: the office kept with the career).
 *
 * The room built in code (world/office.ts) from the save (fromgame.ts officeFor),
 * from the door, one fixed camera. The things the career has earned sit in
 * their places; one glass panel over the lower part of the room holds the few
 * choices: the room's style, the jacket on the hook, and Arrange, which shows
 * the empty places and moves a thing to one with two taps. A book on the
 * bookcase opens that season's Annual.
 *
 * Three.js and the office code are fetched only when this opens. No WebGL, or
 * lighter graphics on, or a failure to start, and the screen is a plain list of
 * what the career has earned instead.
 */
type Box = { id: string; kind: string; item: string | null; x: number; y: number; w: number; h: number; cx: number; cy: number }

export default function Office() {
  const game = useStore(s => s.game)!
  const go = useStore(s => s.go)
  const touch = useStore(s => s.touch)
  const lang = useStore(s => s.lang)
  useStore(s => s.tick)
  const [mode, setMode] = useState<'on' | 'off'>(() => (canDraw() && !liteOn() ? 'on' : 'off'))
  const [arranging, setArranging] = useState(false)
  const [sel, setSel] = useState<string | null>(null)
  const [ready, setReady] = useState(0)
  const [boxes, setBoxes] = useState<Box[]>([])
  const host = useRef<HTMLDivElement>(null)
  const layer = useRef<HTMLDivElement>(null)
  const view = useRef<OfficeView | null>(null)
  const labels = useRef<{ update: () => void; dispose: () => void } | null>(null)
  const slotsMod = useRef<typeof import('../../world/officeslots') | null>(null)
  const arrRef = useRef(arranging)
  arrRef.current = arranging

  const prefs = officePrefs(game)
  // the day outside: the season's own light at the club's ground this week, a dry day
  const look = useMemo(() => worldDay(game, { week: game.week, homeId: game.userClubId }, 'Dry').look, [game, game.week, game.season, game.userClubId])
  const spec: OfficeSpec = officeFor(game, { look })
  if (spec.ground) spec.ground = { ...spec.ground, fill: 0 }
  spec.showSlots = arranging
  const items = officeItemsFor(spec)
  const specRef = useRef(spec)
  specRef.current = spec
  const key = JSON.stringify([prefs, arranging, lang, game.season, game.week, game.userClubId, items.map(i => i.id)])

  /** where every place falls on the screen, for the arrange taps */
  const measure = () => {
    const v = view.current
    if (!v) return
    setBoxes(v.places.map(pl => {
      const ps = pl.corners.map(c => v.pin(c))
      const xs = ps.map(p => p.x), ys = ps.map(p => p.y)
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys)
      return { id: pl.id, kind: pl.kind, item: pl.item, x: x0, y: y0, w: x1 - x0, h: y1 - y0,
        cx: xs.reduce((a, b) => a + b, 0) / xs.length, cy: ys.reduce((a, b) => a + b, 0) / ys.length }
    }))
    labels.current?.update()
  }
  const measureRef = useRef(measure)
  measureRef.current = measure
  const remountLabels = () => {
    labels.current?.dispose(); labels.current = null
    const v = view.current, m = slotsMod.current
    if (v && m && layer.current && arrRef.current) labels.current = m.mountSlotLabels(layer.current, v, { key: false })
  }

  // start the room once, on demand
  useEffect(() => {
    if (mode !== 'on') return
    let dead = false, ro: ResizeObserver | null = null
    Promise.all([
      import('../../world/office'), import('../../world/officeslots'),
      // the paper is printed in the game's faces: wait for them before the room is built
      document.fonts?.load('700 40px "Barlow Semi Condensed"'), document.fonts?.load('400 20px "Barlow"'),
    ]).then(([o, sl]) => {
      if (dead || !host.current) return
      slotsMod.current = sl
      const v = o.createOfficeView(specRef.current, { shot: 'office', lite: false })
      view.current = v
      v.canvas.className = 'of-canvas'
      v.canvas.setAttribute('role', 'img')
      v.canvas.setAttribute('aria-label', t('office.sceneLabel', { club: game.clubs[game.userClubId]?.name ?? '' }))
      host.current.prepend(v.canvas)
      // A BOOK FROM THE SHELF: that season's Annual, read only (not while arranging)
      v.onSeason = p => { if (!arrRef.current) go('annual', p.season) }
      ro = new ResizeObserver(() => { const r = host.current?.getBoundingClientRect(); if (r) { v.resize(r.width, r.height); measureRef.current() } })
      ro.observe(host.current)
      remountLabels()
      setReady(n => n + 1)
      if (import.meta.env.DEV) (window as unknown as { __officeView?: OfficeView }).__officeView = v
    }).catch(() => { if (!dead) setMode('off') })
    return () => {
      dead = true
      ro?.disconnect(); labels.current?.dispose(); labels.current = null
      view.current?.dispose(); view.current = null
    }
  }, [mode])

  // the room again when the choices change (the window's picture is kept)
  const built = useRef('')
  useEffect(() => {
    const v = view.current
    if (!v) return
    if (built.current && built.current !== key) {
      try { v.rebuild(spec) } catch { setMode('off'); return }
    }
    built.current = key
    remountLabels()
    measure()
  }, [key, ready])

  // A TAP WHILE ARRANGING goes to the nearest place it can mean, within a finger's width: from the
  // door the sideboard's places are a few centimetres of screen apart and overlap. A pointer
  // convenience only: each place is a button for the keyboard and a reader
  const tapRef = useRef<(x: number, y: number) => void>(() => {})
  tapRef.current = (x, y) => {
    if (!arranging) return
    let best: Box | null = null, bestD = 44
    for (const b of boxes) {
      const fits = b.item ? true : !!selItem && KIND_OF[selItem.kind] === b.kind
      const d = Math.hypot(b.cx - x, b.cy - y)
      if (fits && d < bestD) { best = b; bestD = d }
    }
    if (!best) return
    if (best.item) setSel(sel === best.item ? null : best.item)
    else moveTo(best.id)
  }
  useEffect(() => {
    const el = layer.current
    if (!el) return
    const on = (e: MouseEvent) => { if (e.target !== el) return; const r = el.getBoundingClientRect(); tapRef.current(e.clientX - r.left, e.clientY - r.top) }
    el.addEventListener('click', on)
    return () => el.removeEventListener('click', on)
  }, [mode])

  /** write the office back to the save. The first move fixes the whole room as it stands, so
   *  taking one thing down never lets another slide into its place on its own */
  const save = (next: Partial<OfficePrefs>, pin?: (p: Record<string, string>) => void) => {
    let placements = prefs.placements
    if (pin) {
      placements = {}
      for (const it of items) placements[it.id] = prefs.placements[it.id] ?? it.place ?? OFF
      pin(placements)
    }
    game.office = { ...prefs, ...next, placements }
    touch()
  }
  const selItem = items.find(i => i.id === sel) ?? null
  const moveTo = (place: string) => { if (selItem) { save({}, p => { p[selItem.id] = place }); setSel(null) } }
  const takeDown = () => { if (selItem) { save({}, p => { p[selItem.id] = OFF }); setSel(null) } }
  const offShow = items.filter(i => !i.place)
  const styleWord = (s: string) => t(`office.style${s[0].toUpperCase()}${s.slice(1)}`)
  const seasons = spec.seasons ?? []

  // ---- NO ROOM: the plain list of what the career has earned ----
  if (mode === 'off') {
    return (
      <div className="of-list">
        <div className="of-lite meta">{t('office.liteLine')}</div>
        <SectionTitle sub={items.length ? undefined : t('office.earnedNone')}>{t('office.listTitle')}</SectionTitle>
        {items.length > 0 && (
          <div className="card of-rows">
            {items.map(it => (
              <div key={it.id} className="of-li">
                <span className="of-li-name">{it.name}</span>
                {it.line && <span className="of-li-line">{it.line}</span>}
              </div>
            ))}
          </div>
        )}
        {seasons.length > 0 && <>
          <SectionTitle sub={t('office.seasonsSub')}>{t('office.seasonsTitle')}</SectionTitle>
          <div className="card of-rows">
            {[...seasons].reverse().map(s => (
              <button key={s.season} className="of-li of-li-btn" onClick={() => go('annual', s.season)}>
                <span className="of-li-name">{s.text}</span>
              </button>
            ))}
          </div>
        </>}
      </div>
    )
  }

  const slotLines = view.current?.slots ?? []
  return (
    <div className="of" ref={host} data-office={arranging ? 'arrange' : 'room'}>
      {ready === 0 && <div className="of-wait" aria-hidden="true">{t('office.loading')}</div>}
      <div className={`of-layer${arranging ? ' on' : ''}`} ref={layer}>
        {/* THE PLACES while arranging: a thing to pick up, or an empty place of its kind to put it */}
        {arranging && boxes.map(b => {
          if (b.item) {
            const it = items.find(i => i.id === b.item)
            return (
              <button key={b.id} className={`of-spot full${sel === b.item ? ' sel' : ''}`} style={{ left: b.x, top: b.y, width: b.w, height: b.h }}
                aria-pressed={sel === b.item} aria-label={it?.name ?? ''} onClick={e => { e.stopPropagation(); setSel(sel === b.item ? null : b.item) }} />
            )
          }
          if (!selItem || KIND_OF[selItem.kind] !== b.kind) return null
          return (
            <button key={b.id} className="of-spot open" style={{ left: b.x, top: b.y, width: b.w, height: b.h }}
              aria-label={t('office.putHere', { name: selItem.name })} onClick={e => { e.stopPropagation(); moveTo(b.id) }} />
          )
        })}
      </div>

      <div className="of-panel">
        {!arranging ? <>
          <div className="of-head">
            <div className="of-title">
              <b>{t('office.title')}</b>
              <span>{items.length ? t('office.earnedN', { n: items.length }) : t('office.earnedNone')}</span>
            </div>
            <button className="btn ghost of-btn" onClick={() => { setArranging(true); setSel(null) }}>{t('office.arrange')}</button>
          </div>
          <div className="of-line">
            <span className="of-lab">{t('office.style')}</span>
            <div className="of-chips" role="radiogroup" aria-label={t('office.style')}>
              {OFFICE_STYLES.map(s => (
                <button key={s} role="radio" aria-checked={prefs.style === s} className={`of-chip${prefs.style === s ? ' on' : ''}`}
                  onClick={() => { if (prefs.style !== s) save({ style: s }) }}>{styleWord(s)}</button>
              ))}
            </div>
          </div>
          <div className="of-line">
            <span className="of-lab">{t('office.jacket')}</span>
            <button role="switch" aria-checked={prefs.jacket} className={`of-switch${prefs.jacket ? ' on' : ''}`}
              aria-label={t('office.jacket')} onClick={() => save({ jacket: !prefs.jacket })}><i /></button>
          </div>
          {seasons.length > 0 && <div className="of-note">{t('office.booksLine')}</div>}
        </> : <>
          <div className="of-head">
            <div className="of-title">
              <b>{t('office.arrange')}</b>
              <span>{selItem
                // a cutting's line is a sentence: its own full stop goes, the line adds one
                ? t(boxes.some(b => !b.item && b.kind === KIND_OF[selItem.kind]) ? 'office.moving' : 'office.noRoom', { name: selItem.name.replace(/[.。]\s*$/, '') })
                : items.length ? t('office.arrangeHint') : t('office.arrangeNone')}</span>
            </div>
            <button className="btn gold of-btn" onClick={() => { setArranging(false); setSel(null) }}>{t('office.done')}</button>
          </div>
          {selItem?.place && (
            <div className="of-line">
              <span className="of-lab">{selItem.line || t('office.onShow')}</span>
              <button className="btn ghost of-btn" onClick={takeDown}>{t('office.takeDown')}</button>
            </div>
          )}
          {offShow.length > 0 && <>
            <div className="of-sub">{t('office.offShow')}</div>
            {offShow.map(it => (
              <button key={it.id} className={`of-pick${sel === it.id ? ' sel' : ''}`} aria-pressed={sel === it.id} onClick={() => setSel(sel === it.id ? null : it.id)}>
                <span>{it.name}</span>{it.line && <em>{it.line}</em>}
              </button>
            ))}
          </>}
          {slotLines.length > 0 && <>
            <div className="of-sub">{t('office.slotsTitle')}</div>
            <ol className="of-key">
              {slotLines.map((s, i) => <li key={s.key}><b>{i + 1}</b><span>{s.label}</span></li>)}
            </ol>
          </>}
        </>}
      </div>
    </div>
  )
}
