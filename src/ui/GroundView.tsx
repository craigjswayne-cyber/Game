import { useEffect, useRef, useState } from 'react'
import type { EstateStyle, FacilityId, GameState } from '../game/model'
import { FACILITY_INFO, MAX_FACILITY, groundLevel } from '../game/model'
import type { CampusId } from '../game/campusPlots'
import { t, localeTag } from '../game/i18n'
import type { EstateView } from '../world/estate'
import type { SiteId } from '../world/facilities'
import { groundFor } from '../world/fromgame'
import { worldDay } from '../world/season'
import { canDraw, liteOn, motionOn } from '../world/device'
import { ESTATE_STYLES, canChooseStyle, canKeepStyle, estateStyleOf } from '../game/estatestyle'
import { Glyph } from './glyphs'
import './styles/groundview.css'

/**
 * THE CLUB'S OWN GROUND ON THE INFRASTRUCTURE SCREEN (2.0 stage 5).
 *
 * The 3D ground built from the save (world/fromgame.ts), a fixed camera, a
 * little dark glass over it. When a facility is bought (the board says yes and
 * the builders arrive) or opens, the ground is rebuilt and the new piece rises
 * out of the grass. What has been seen is remembered per career, so coming
 * back to the screen after the builders have gone shows the opening once.
 *
 * Three.js and the world code are fetched only when this mounts, so the app's
 * first download does not carry them. No WebGL, or a failure to start, and
 * the screen shows the 1.9.20 campus map exactly as it was (the fallback).
 */

const FACS = Object.keys(FACILITY_INFO) as FacilityId[]

/** what has been seen: facility levels, the builders' site, and the seats
 *  and the ground's level (absent on a record from before 2.0 fix I-8) */
type Seen = { f: Record<string, number>; b: string | null; cap?: number; lvl?: number }
const seenKey = (g: GameState) => `rm-ground-seen:${g.seed}:${g.userClubId}`
const readSeen = (g: GameState): Seen | null => { try { const s = localStorage.getItem(seenKey(g)); return s ? JSON.parse(s) as Seen : null } catch { return null } }
const writeSeen = (g: GameState, s: Seen) => { try { localStorage.setItem(seenKey(g), JSON.stringify(s)) } catch { /* private mode: the reveal just plays again */ } }

/** the card's size in its own CSS pixels: the text size setting zooms the page, and the
 *  canvas, the outlines and the badges all live inside that zoom (getBoundingClientRect
 *  would give the zoomed size and put every badge off its plot) */
const layoutSize = (el: HTMLElement | null) => (el ? { width: el.offsetWidth, height: el.offsetHeight } : null)

/** a plot's outline on the canvas, as an SVG polygon's points */
const pts = (h: [number, number][]) => h.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')

/**
 * EACH STYLE DRAWN ON ITS CHIP (QA MIN-11: "no preview before Keep"). From above,
 * the estate shows a style only in its roofs, so each choice carries a small
 * elevation of a club building in that style's own walls, plinth, trim and roof:
 * a gable for brick and timber, a flat roof behind a fascia for concrete, a
 * shallow steel shed as built. Colours from world/style.ts (KITS) and
 * world/facilities.ts (the standard cladding), copied rather than imported so the
 * menu does not load the 3D code to draw four chips.
 */
const SKETCH: Record<EstateStyle, { wall: string; base: string; trim: string; roof: string; rise: number }> = {
  standard: { wall: '#c3c6c4', base: '#8d887e', trim: '#aeb2b1', roof: '#6f757c', rise: 3 },
  brick: { wall: '#9a5844', base: '#5f3a32', trim: '#ece6d9', roof: '#5c646e', rise: 8 },
  timber: { wall: '#35322e', base: '#6a5448', trim: '#b78d5e', roof: '#596066', rise: 7 },
  concrete: { wall: '#c3beb3', base: '#8d887e', trim: '#4c5359', roof: '#dcd8ce', rise: 0 },
}
function StyleSketch({ style }: { style: EstateStyle }) {
  const k = SKETCH[style]
  // a 40x24 elevation: plinth, wall, two windows and a door, the roof over it
  const top = 9
  return (
    <svg className="gv-sketch" width="40" height="24" viewBox="0 0 40 24" aria-hidden="true">
      {k.rise > 0
        ? <polygon points={`2,${top} 20,${top - k.rise} 38,${top}`} fill={k.roof} />
        : <rect x="3" y={top - 3} width="34" height="3" fill={k.roof} />}
      <rect x="5" y={top} width="30" height="12" fill={k.wall} />
      <rect x="5" y="21" width="30" height="2" fill={k.base} />
      <rect x="8" y={top + 3} width="6" height="4" fill={k.trim} />
      <rect x="26" y={top + 3} width="6" height="4" fill={k.trim} />
      <rect x="17" y={top + 4} width="6" height="8" fill={k.trim} />
    </svg>
  )
}

export default function GroundView({ game, onPick, fallback, onStyle, overhead, selected, lit }: {
  game: GameState
  onPick?: (fid: CampusId) => void
  /** THE ESTATE FROM ABOVE (Infrastructure, owner 6 Dec 2026): the high, near top-down camera
   *  over the whole estate, in a taller card */
  overhead?: boolean
  /** the facility picked: ringed on the picture, everything else a shade darker */
  selected?: CampusId | null
  /** the facilities the filter row is showing (null: all of them); the rest a shade darker */
  lit?: CampusId[] | null
  /** what to show when the ground cannot be drawn: the 1.9.20 map */
  fallback: React.ReactNode
  /** THE ESTATE IN YOUR CLUB'S STYLE (game/estatestyle.ts): keep a chosen style. Given,
   *  and the manager can choose, the chooser shows under the picture */
  onStyle?: (style: EstateStyle) => void
}) {
  const [mode, setMode] = useState<'on' | 'off'>(() => (canDraw() ? 'on' : 'off'))
  const box = useRef<HTMLDivElement>(null)
  const view = useRef<EstateView | null>(null)
  const pickRef = useRef(onPick)
  pickRef.current = onPick
  const [caption, setCaption] = useState<{ text: string; key: number } | null>(null)
  const [backdrop, setBackdrop] = useState('transparent')
  // bumped when the renderer has arrived, so the first build runs
  const [ready, setReady] = useState(0)
  // where each facility falls on the canvas, measured after every build and resize
  const [marks, setMarks] = useState<{ w: number; h: number; at: Partial<Record<CampusId, [number, number][]>>; foot: Partial<Record<CampusId, [number, number][]>> }>({ w: 1, h: 1, at: {}, foot: {} })
  const measure = () => {
    const v = view.current, r = layoutSize(box.current)
    if (!v || !r) return
    const at: Partial<Record<CampusId, [number, number][]>> = {}
    // the briefing room is inside the performance building: its ring is that building's
    const foot: Partial<Record<CampusId, [number, number][]>> = {}
    for (const id of [...FACS, 'stadium'] as CampusId[]) {
      const h = v.hull(id === 'briefing' ? 'gym' : id); if (h && h.length > 2) at[id] = h
      const f = v.footprint(id === 'briefing' ? 'gym' : id); if (f && f.length > 2) foot[id] = f
    }
    setMarks({ w: r.width, h: r.height, at, foot })
  }
  const measureRef = useRef(measure)
  measureRef.current = measure
  const club = game.clubs[game.userClubId]
  const build: SiteId | null = game.facilityBuild?.id ?? (game.stadiumBuild ? 'stadium' : null)
  const levels: Record<string, number> = {}
  for (const id of FACS) levels[id] = club?.facilities?.[id] ?? 0
  // everything that changes the picture: the estate, the builders, the seats and the week (the light, the grass)
  const siteName = (id: SiteId) => (id === 'stadium' ? club?.stadium ?? '' : t(FACILITY_INFO[id].name))
  // THE STYLE CHOOSER: the style being looked at (null: the sheet is shut), shown in the
  // picture until it is kept or the sheet is shut again
  const [preview, setPreview] = useState<EstateStyle | null>(null)
  const styleNow = estateStyleOf(game, game.userClubId)
  const chooser = !!onStyle && canChooseStyle(game)
  const key = JSON.stringify([levels, build, club?.capacity, game.season, game.week, game.userClubId, styleNow, preview])

  // start the renderer once, on demand
  useEffect(() => {
    if (mode !== 'on') return
    let dead = false
    import('../world/estate').then(m => {
      if (dead || !box.current) return
      const v = m.createEstateView({ lite: liteOn(), motion: motionOn(), overhead })
      view.current = v
      v.canvas.className = 'gv-canvas'
      v.canvas.setAttribute('role', 'img')
      v.canvas.setAttribute('aria-label', t('world.gvLabel'))
      box.current.prepend(v.canvas)
      // A TAP ON A BUILDING walks you to its card, as the map's plots did. A pointer
      // convenience only: every card is in the list below for the keyboard and a reader.
      v.canvas.addEventListener('click', e => {
        // (the text size setting zooms the page: the tap is brought back to the canvas's own pixels)
        const r = v.canvas.getBoundingClientRect(), kx = v.canvas.offsetWidth / (r.width || 1), ky = v.canvas.offsetHeight / (r.height || 1)
        const id = v.pick((e.clientX - r.left) * kx, (e.clientY - r.top) * ky)
        if (id) pickRef.current?.(id)
      })
      const ro = new ResizeObserver(() => { const r = layoutSize(box.current); if (r) { v.resize(r.width, r.height); measureRef.current() } })
      ro.observe(box.current)
      ;(v as EstateView & { ro?: ResizeObserver }).ro = ro
      setReady(n => n + 1)
    }).catch(() => { if (!dead) setMode('off') })
    return () => {
      dead = true
      const v = view.current as (EstateView & { ro?: ResizeObserver }) | null
      v?.ro?.disconnect(); v?.dispose(); view.current = null
    }
  }, [mode])

  // build (and on a change, reveal) whenever the estate moves
  useEffect(() => {
    const v = view.current
    if (!v || !club) return
    const before = readSeen(game)
    const reveal: SiteId[] = []
    let text: string | null = null
    if (before) {
      for (const id of FACS) if ((levels[id] ?? 0) > (before.f[id] ?? 0)) reveal.push(id)
      if (build && build !== before.b && !reveal.includes(build)) reveal.push(build)
      // A STAND OPENS (review I-8): new seats get their line, and a ground
      // that has gone up a level rises out of the grass like any building
      const cap = club.capacity, lvl = groundLevel(cap)
      const more = before.cap != null && cap > before.cap ? cap - before.cap : 0
      if (before.lvl != null && lvl > before.lvl && !reveal.includes('stadium')) reveal.push('stadium')
      const opened = reveal.find(id => id !== build && id !== 'stadium') as FacilityId | undefined
      if (opened) text = t('world.gvOpened', { name: t(FACILITY_INFO[opened].name), n: levels[opened] })
      else if (more > 0) text = t('world.gvSeats', { n: more.toLocaleString(localeTag()), name: club.stadium })
      else if (build && build !== before.b) text = t('world.gvSite', { name: siteName(build) })
    }
    try {
      // the season's own light at this ground this week, on a dry day
      const spec = groundFor(game, game.userClubId, { reveal })
      if (preview) spec.style = preview
      v.rebuild(spec, worldDay(game, { week: game.week, homeId: game.userClubId }, 'Dry').look)
      const r = layoutSize(box.current)
      if (r) v.resize(r.width, r.height)
      setBackdrop(v.backdrop())
      measure()
    } catch { setMode('off'); return }
    writeSeen(game, { f: levels, b: build, cap: club.capacity, lvl: groundLevel(club.capacity) })
    if (text) setCaption({ text, key: Date.now() })
    // the dev build's hook for the screenshots and the budget check
    if (import.meta.env.DEV) (window as unknown as { __estate?: EstateView }).__estate = v
  }, [key, ready])

  // a caption about an opening stays a few seconds; the builders' line stays while they are there
  useEffect(() => {
    if (!caption) return
    const id = window.setTimeout(() => setCaption(null), 5200)
    return () => window.clearTimeout(id)
  }, [caption])

  if (mode === 'off' || !club) return <>{fallback}</>
  const siteLine = build ? t('world.gvSite', { name: siteName(build) }) : null
  const word = (st: EstateStyle) => t(`world.style${st[0].toUpperCase()}${st.slice(1)}`)
  const shown = preview ?? styleNow
  // THE PICKED BUILDING AND THE FILTER on the picture: a ring round the one picked and a
  // light shade over everything the filter is not showing (or, with no filter, everything
  // but the one picked). Drawn over the canvas, so the ground is never rebuilt for a tap.
  // FROM ABOVE (Craig 16 Dec 07:11, "make it clearer which facilities you change"): every
  // facility's own plot is outlined on the picture, the scenery round them sits a shade back,
  // each badge sits inside its own plot, and the one picked glows with its name on its badge
  const shape = (id: CampusId) => (overhead ? marks.foot[id] : marks.at[id])
  // a narrow card (a 360 phone): smaller badges
  const compact = marks.w < 360
  const ring = selected ? shape(selected) : undefined
  const clear = (lit ?? (selected ? [selected] : null))
  const shade = !!clear && mode === 'on' && ready > 0
  const calm = overhead && !shade && mode === 'on' && ready > 0
  const plotIds = ([...FACS, 'stadium'] as CampusId[]).filter(id => id !== 'briefing' && marks.foot[id])
  // where each badge sits: inside its plot, just above the plot's lower edge (the briefing
  // room's at the top of the performance building it is in, the Game pitch's at the top of the
  // pitch, the ground's along the foot of its stands), then nudged apart where two would touch
  const badges = ([...FACS, 'stadium'] as CampusId[]).flatMap(id => {
    const h = shape(id)
    if (!h) return []
    const xs = h.map(q => q[0]), ys = h.map(q => q[1])
    const top = Math.min(...ys), bot = Math.max(...ys)
    const inset = Math.min(13, (bot - top) / 2)
    const y = id === 'pitch' ? top + inset : bot - inset
    return [{ id, x: (Math.min(...xs) + Math.max(...xs)) / 2, y, x0: Math.min(...xs), x1: Math.max(...xs) }]
  })
  // THE PERFORMANCE BUILDING holds three facilities (recovery's wing, the gym, the briefing room
  // inside) on a plot too small for three badges on a phone: theirs sit in a row along the top
  // edge of that plot, over the road above it where no other plot is
  {
    const g = shape('gym'), r = shape('recovery')
    if (g) {
      const all = [...g, ...(r ?? [])], top = Math.min(...all.map(q => q[1]))
      const cx = (Math.min(...all.map(q => q[0])) + Math.max(...all.map(q => q[0]))) / 2
      const gap = compact ? 50 : 56
      ;(['recovery', 'gym', 'briefing'] as CampusId[]).forEach((id, i) => {
        const b = badges.find(q => q.id === id)
        if (b) { b.x = cx + (i - 1) * gap; b.y = top - 1; b.x0 = b.x - 1; b.x1 = b.x + 1 }
      })
    }
  }
  const trio = (id: CampusId) => id === 'gym' || id === 'recovery' || id === 'briefing'
  for (let pass = 0; pass < 4; pass++) for (let i = 0; i < badges.length; i++) for (let j = i + 1; j < badges.length; j++) {
    if (trio(badges[i].id) && trio(badges[j].id)) continue
    const a = badges[i], b = badges[j], dx = b.x - a.x, need = 58 - Math.abs(dx)
    if (Math.abs(b.y - a.y) < 20 && need > 0) { const s = dx >= 0 ? 1 : -1; a.x -= s * need / 2; b.x += s * need / 2 }
  }
  // never pushed off its own plot
  for (const b of badges) {
    if (trio(b.id)) { /* placed above */ } else if (b.x1 - b.x0 > 56) b.x = Math.max(b.x0 + 28, Math.min(b.x1 - 28, b.x)); else b.x = (b.x0 + b.x1) / 2
    b.x = Math.max(28, Math.min(marks.w - 28, b.x)); b.y = Math.max(12, Math.min(marks.h - 12, b.y))
  }
  return (<>
    <div className={`gv${overhead ? ' gv-over' : ''}`} ref={box} style={{ background: backdrop }}>
      {(shade || ring || calm) && (
        <svg className="gv-mark" viewBox={`0 0 ${marks.w} ${marks.h}`} preserveAspectRatio="none" aria-hidden="true">
          {(shade || calm) && <>
            <defs>
              <mask id="gv-hole" maskUnits="userSpaceOnUse" x="0" y="0" width={marks.w} height={marks.h}>
                <rect width={marks.w} height={marks.h} fill="white" />
                {(shade ? clear! : plotIds).map(id => shape(id) && <polygon key={id} points={pts(shape(id)!)} fill="black" />)}
              </mask>
            </defs>
            <rect className={shade ? 'gv-shade' : 'gv-calm'} width={marks.w} height={marks.h} mask="url(#gv-hole)" />
          </>}
          {overhead && plotIds.map(id => id !== selected && (
            <polygon key={id} className={`gv-plot${id === 'pitch' ? ' inner' : ''}`} points={pts(marks.foot[id]!)} />
          ))}
          {ring && <polygon className={`gv-ring${overhead ? ' glow' : ''}`} points={pts(ring)} />}
        </svg>
      )}
      {/* the box is not empty while the world code arrives (QA, 6 Dec 2026) */}
      {ready === 0 && <div className="gv-wait" aria-hidden="true">{t('world.gvLoading')}</div>}
      {/* from above the panel under the picture names the ground; the tag would sit on the campus */}
      {!overhead && (
        <div className="gv-tag">
          <b>{club.stadium}</b>
          <span>{t('world.infSeats', { n: club.capacity.toLocaleString(localeTag()) })}</span>
        </div>
      )}
      {/* the picked building's name, small and quiet, just above its ring (the ground and
          its pitch need no name: the ring round them is the whole middle of the picture) */}
      {!overhead && ring && selected && selected !== 'stadium' && selected !== 'pitch' && (() => {
        const top = Math.min(...ring.map(q => q[1])), xs = ring.map(q => q[0])
        const x = (Math.min(...xs) + Math.max(...xs)) / 2
        // under the ring when the top of the picture is taken (its edge, or the caption there)
        const below = top < ((caption || siteLine) ? 84 : 30)
        const y = below ? Math.max(...ring.map(q => q[1])) + 4 : top - 4
        return (
          <div className={`gv-label${below ? ' below' : ''}`} aria-hidden="true"
            style={{ left: Math.max(60, Math.min(marks.w - 60, x)), top: Math.max(4, Math.min(marks.h - 24, y)) }}>
            {siteName(selected)}
          </div>
        )
      })()}
      {/* THE BADGES (as on 1.9.21's map): each facility's icon and level on its plot, and the
          ground's, tappable like the plot itself. Under each plot; the briefing room is inside
          the performance building, so its badge sits on that building's far side, and the Game
          pitch's sits on the pitch itself, the ground's under its stands */}
      {overhead && ready > 0 && badges.map(({ id, x, y }) => {
        const lvl = id === 'stadium' ? groundLevel(club.capacity) : levels[id] ?? 0
        const onSite = id === 'stadium' ? !!game.stadiumBuild : game.facilityBuild?.id === id
        const name = siteName(id)
        const text = !onSite ? `${lvl}/${MAX_FACILITY}`
          : id === 'stadium' ? `+${(game.stadiumBuild?.seats ?? 0).toLocaleString(localeTag())}` : `L${game.facilityBuild?.level ?? lvl + 1}`
        return (
          <button key={id} type="button" className={`gv-badge${compact ? ' sm' : ''}${onSite ? ' site' : ''}${selected === id ? ' on' : ''}`} data-badge={id}
            aria-label={`${name} ${text}`} title={name}
            style={{ left: x, top: y }}
            onClick={e => { e.stopPropagation(); onPick?.(id) }}>
            <Glyph name={onSite ? 'build' : id === 'stadium' ? 'stadium' : FACILITY_INFO[id].icon} />
            {selected === id && <span className="gv-badge-name">{name}</span>}
            <span>{text}</span>
          </button>
        )
      })}
      {(caption || siteLine) && (
        <div className={`gv-cap${caption ? ' gv-new' : ''}${overhead ? ' gv-cap-top' : ''}`} key={caption?.key ?? 'site'} aria-live="polite">
          {caption?.text ?? siteLine}
        </div>
      )}
      {chooser && !preview && (
        <button className="gv-style" onClick={e => { e.stopPropagation(); setPreview(styleNow) }} aria-haspopup="dialog">
          {t('world.styleOpen', { name: word(styleNow) })}
        </button>
      )}
    </div>
    {/* THE STYLE CHOOSER (free for every player, Craig 15 Dec 2026), in 1.9.21's own card,
        chips and buttons: each style shows in the picture as it is chosen, Keep saves it */}
    {chooser && preview && (
      <div className="card gv-styles" role="dialog" aria-label={t('world.styleTitle')}>
        <h3 style={{ fontSize: '0.875rem', margin: 0 }}>{t('world.styleTitle')}</h3>
        <div className="meta" style={{ fontSize: '0.6875rem' }}>{t('world.styleSub')}</div>
        <div className="gv-style-chips" role="radiogroup">
          {ESTATE_STYLES.map(st => (
            <button key={st} role="radio" aria-checked={shown === st} className={`chip${shown === st ? ' on' : ''}`} onClick={() => setPreview(st)}>
              <StyleSketch style={st} />
              {word(st)}
            </button>
          ))}
        </div>
        <div className="meta" style={{ fontSize: '0.75rem', minHeight: '2.7em' }}>{t(`world.style${shown[0].toUpperCase()}${shown.slice(1)}Line`)}</div>
        <div className="gv-styles-acts">
          <button className="btn ghost" onClick={() => setPreview(null)}>{t('world.styleCancel')}</button>
          <button className="btn gold" disabled={shown === styleNow || !canKeepStyle(shown)} onClick={() => { onStyle?.(shown); setPreview(null) }}>{t('world.styleKeep')}</button>
        </div>
      </div>
    )}
  </>)
}
