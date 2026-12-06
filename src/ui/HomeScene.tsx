import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Fixture, GameState } from '../game/model'
import { FACILITY_INFO } from '../game/model'
import { MIDWEEK_OFF, fixtureDayOff } from '../game/model/calendar'
import { t } from '../game/i18n'
import { hashString } from '../game/rng'
import { matchConditions } from '../game/conditions'
import { dayOf } from '../game/postpone'
import { floodsOf } from '../game/match/elements'
import { today } from '../game/days'
import type { HomeView } from '../world/home'
import { groundFor } from '../world/fromgame'
import { worldDay } from '../world/season'
import { canDraw, liteOn, motionOn } from '../world/device'
import './styles/homescene.css'

/**
 * THE CLUB'S GROUNDS, ON HOME (2.0 stage 7). The ground as it is now, in 3D,
 * with the club's header, the next match and the big doors on glass over it
 * (Home.tsx gives those as children). World code is fetched when this mounts,
 * as the Infrastructure screen's is, and is never in the offline precache.
 *
 * Who draws it: a phone that can draw WebGL and is not on lighter graphics
 * (homeSceneOn). Anything else, or a failure to start, and Home is the 1.9.20
 * glass Home it was (onFail).
 */
export function homeSceneOn(): boolean {
  return canDraw() && !liteOn()
}

/** the day a fixture kicks off, counted from the Monday of week 1 (as Home's DaysTo) */
const fxDayNo = (fx: Pick<Fixture, 'week' | 'midweek' | 'id'>) => (fx.week - 1) * 7 + 5 + (fx.midweek ? MIDWEEK_OFF : fixtureDayOff(fx.id))

/** today is a matchday at the club's own ground */
export function homeMatchday(game: GameState, fx: Fixture | undefined): boolean {
  if (!fx || fx.played || fx.venue || fx.homeId !== game.userClubId) return false
  return fxDayNo(fx) === (game.week - 1) * 7 + today(game)
}

/** the clock: the phone's, or (dev build) ?hhour= for the screenshots */
function hourNow(): number {
  if (import.meta.env.DEV) {
    try { const q = new URLSearchParams(location.search).get('hhour'); if (q != null && Number.isFinite(Number(q))) return Number(q) } catch { /* no location */ }
  }
  const d = new Date()
  return d.getHours() + d.getMinutes() / 60
}

/** a coat for every walker: mostly the club's colours, the rest winter coats */
const coatsFor = (seat: string, trim: string, away?: string) =>
  [seat, seat, seat, seat, trim, '#2c3440', '#5a4a3a', '#7d8a94', '#e6e1d6', '#3d4f3a', ...(away ? [away] : [])]

export default function HomeScene({ game, fx, onFail, children }: {
  game: GameState
  /** this week's match the manager is at, if any (a Test is never at the club's ground) */
  fx?: Fixture
  onFail: () => void
  children: ReactNode
}) {
  const box = useRef<HTMLDivElement>(null)
  const view = useRef<HomeView | null>(null)
  const mod = useRef<typeof import('../world/home') | null>(null)
  const [ready, setReady] = useState(0)
  const [backdrop, setBackdrop] = useState('transparent')
  // the hour, to the quarter, so the light moves with the clock without a rebuild a minute
  const [hour, setHour] = useState(() => Math.round(hourNow() * 4) / 4)
  const failRef = useRef(onFail)
  failRef.current = onFail
  const club = game.clubs[game.userClubId]
  const matchday = homeMatchday(game, fx)
  const facs = Object.keys(FACILITY_INFO).map(id => club?.facilities?.[id as keyof typeof FACILITY_INFO] ?? 0).join('')
  const build = game.facilityBuild?.id ?? (game.stadiumBuild ? 'stadium' : '')
  const key = [club?.id, club?.capacity, facs, build, club?.estateStyle ?? '', game.season, game.week, matchday ? fx?.id : '', hour].join('|')

  useEffect(() => {
    const id = window.setInterval(() => setHour(Math.round(hourNow() * 4) / 4), 60_000)
    return () => window.clearInterval(id)
  }, [])

  // start the renderer once
  useEffect(() => {
    let dead = false
    let io: IntersectionObserver | null = null, ro: ResizeObserver | null = null
    const vis = () => view.current?.pause(document.hidden)
    import('../world/home').then(m => {
      if (dead || !box.current) return
      mod.current = m
      const v = m.createHomeView({ lite: liteOn(), motion: motionOn() })
      view.current = v
      v.canvas.className = 'hs-canvas'
      v.canvas.setAttribute('role', 'img')
      v.canvas.setAttribute('aria-label', t('home.sceneLabel', { stadium: club?.stadium ?? '' }))
      box.current.querySelector('.hs-sky')?.after(v.canvas)
      ro = new ResizeObserver(() => { const r = box.current?.getBoundingClientRect(); if (r) v.resize(r.width, r.height) })
      ro.observe(box.current)
      // the walkers only walk while they can be seen
      io = new IntersectionObserver(es => { for (const e of es) v.pause(!e.isIntersecting || document.hidden) })
      io.observe(box.current)
      document.addEventListener('visibilitychange', vis)
      setReady(n => n + 1)
    }).catch(() => { if (!dead) failRef.current() })
    return () => {
      dead = true
      ro?.disconnect(); io?.disconnect()
      document.removeEventListener('visibilitychange', vis)
      view.current?.dispose(); view.current = null
    }
  }, [])

  // build and light the ground whenever the club, the week, the day or the hour moves
  useEffect(() => {
    const v = view.current, m = mod.current
    if (!v || !m || !club) return
    try {
      const weather = matchday && fx ? fx.weather ?? matchConditions(game, fx) : 'Dry'
      const day = worldDay(game, { week: game.week, homeId: club.id }, weather)
      // a home matchday is shown in the hour before kick-off, the gates open
      const at = matchday && fx ? dayOf(game, fx, weather).ko - 1 : hour
      const end: 1 | -1 = ((hashString(`sun|${club.id}`) >>> 16) & 1) ? 1 : -1
      const light = m.lightAt(day.look, day.winter, at, end, {
        floods: floodsOf(club.capacity), matchday,
        rain: weather === 'Rain' ? 0.7 : weather === 'Damp' ? 0.35 : 0, snow: weather === 'Snow' ? 0.7 : 0,
      })
      const spec = groundFor(game, club.id, matchday && fx ? { fixture: fx, weather, fill: 0.42 } : {})
      const away = matchday && fx ? game.clubs[fx.awayId]?.colors[0] : undefined
      v.show(spec, light, { walk: matchday && motionOn(), coats: coatsFor(club.colors[0], club.colors[1], away) })
      const r = box.current?.getBoundingClientRect()
      if (r) v.resize(r.width, r.height)
      setBackdrop(v.backdrop())
      v.canvas.setAttribute('aria-label', t('home.sceneLabel', { stadium: club.stadium }))
      box.current?.setAttribute('data-scene-matchday', matchday ? '1' : '0')
      box.current?.setAttribute('data-scene-dark', light.sky.dayLight < 0.5 ? '1' : '0')
    } catch { failRef.current(); return }
    // the dev build's hook for the screenshots and the budget check
    if (import.meta.env.DEV) (window as unknown as { __home?: HomeView }).__home = v
  }, [key, ready])

  return (
    <section className="hs" ref={box} data-home-scene>
      {/* the sky behind the ground: the world layer's, not the interface's */}
      <div className="hs-sky" data-world aria-hidden="true" style={{ background: backdrop }} />
      {ready === 0 && <div className="hs-wait" aria-hidden="true" />}
      <div className="hs-over">{children}</div>
    </section>
  )
}
