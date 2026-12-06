import { useEffect, useRef, useState } from 'react'
import type { FacilityId, GameState } from '../game/model'
import { FACILITY_INFO, groundLevel } from '../game/model'
import type { CampusId } from '../game/campusPlots'
import { t, localeTag } from '../game/i18n'
import type { EstateView } from '../world/estate'
import type { SiteId } from '../world/facilities'
import { groundFor } from '../world/fromgame'
import { worldDay } from '../world/season'
import { liteOn, motionOn } from '../world/device'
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

/** can this browser draw the ground at all. Asked once a session, and the
 *  probe's context is given straight back: each visit used to leave one
 *  open, and iOS kills the oldest when there are too many (review I-10). */
let drawable: boolean | null = null
function canDraw(): boolean {
  if (drawable != null) return drawable
  try {
    const c = document.createElement('canvas')
    const gl = (c.getContext('webgl2') ?? c.getContext('webgl')) as WebGLRenderingContext | null
    drawable = !!gl
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
  } catch { drawable = false }
  return drawable
}

/** what has been seen: facility levels, the builders' site, and the seats
 *  and the ground's level (absent on a record from before 2.0 fix I-8) */
type Seen = { f: Record<string, number>; b: string | null; cap?: number; lvl?: number }
const seenKey = (g: GameState) => `rm-ground-seen:${g.seed}:${g.userClubId}`
const readSeen = (g: GameState): Seen | null => { try { const s = localStorage.getItem(seenKey(g)); return s ? JSON.parse(s) as Seen : null } catch { return null } }
const writeSeen = (g: GameState, s: Seen) => { try { localStorage.setItem(seenKey(g), JSON.stringify(s)) } catch { /* private mode: the reveal just plays again */ } }

export default function GroundView({ game, onPick, fallback }: {
  game: GameState
  onPick?: (fid: CampusId) => void
  /** what to show when the ground cannot be drawn: the 1.9.20 map */
  fallback: React.ReactNode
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
  const club = game.clubs[game.userClubId]
  const build: SiteId | null = game.facilityBuild?.id ?? (game.stadiumBuild ? 'stadium' : null)
  const levels: Record<string, number> = {}
  for (const id of FACS) levels[id] = club?.facilities?.[id] ?? 0
  // everything that changes the picture: the estate, the builders, the seats and the week (the light, the grass)
  const siteName = (id: SiteId) => (id === 'stadium' ? club?.stadium ?? '' : t(FACILITY_INFO[id].name))
  const key = JSON.stringify([levels, build, club?.capacity, game.season, game.week, game.userClubId])

  // start the renderer once, on demand
  useEffect(() => {
    if (mode !== 'on') return
    let dead = false
    import('../world/estate').then(m => {
      if (dead || !box.current) return
      const v = m.createEstateView({ lite: liteOn(), motion: motionOn() })
      view.current = v
      v.canvas.className = 'gv-canvas'
      v.canvas.setAttribute('role', 'img')
      v.canvas.setAttribute('aria-label', t('world.gvLabel'))
      box.current.prepend(v.canvas)
      // A TAP ON A BUILDING walks you to its card, as the map's plots did. A pointer
      // convenience only: every card is in the list below for the keyboard and a reader.
      v.canvas.addEventListener('click', e => {
        const r = v.canvas.getBoundingClientRect()
        const id = v.pick(e.clientX - r.left, e.clientY - r.top)
        if (id) pickRef.current?.(id)
      })
      const ro = new ResizeObserver(() => { const r = box.current?.getBoundingClientRect(); if (r) v.resize(r.width, r.height) })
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
      v.rebuild(groundFor(game, game.userClubId, { reveal }), worldDay(game, { week: game.week, homeId: game.userClubId }, 'Dry').look)
      const r = box.current?.getBoundingClientRect()
      if (r) v.resize(r.width, r.height)
      setBackdrop(v.backdrop())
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
  return (
    <div className="gv" ref={box} style={{ background: backdrop }}>
      <div className="gv-tag">
        <b>{club.stadium}</b>
        <span>{t('world.infSeats', { n: club.capacity.toLocaleString(localeTag()) })}</span>
      </div>
      {(caption || siteLine) && (
        <div className={`gv-cap${caption ? ' gv-new' : ''}`} key={caption?.key ?? 'site'} aria-live="polite">
          {caption?.text ?? siteLine}
        </div>
      )}
    </div>
  )
}
