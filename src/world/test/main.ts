/**
 * 2.0 TECHNICAL TEST (stage 3 of the build plan, 5 Dec 2026).
 *
 * A real 1.9.20 match, played by the untouched engine, shown in the new
 * world: a ground built in code from the home club's data, thirty discs in
 * real kit colours, the glass scoreboard, commentary cards, control bar and
 * the bottom ad. Open /world-test.html on the dev server.
 *
 *   ?club=leicester   the home side (default leicester: a green kit, so the
 *                     flip-to-second-colour rule shows)
 *   ?look=sun|flood|wet|golden
 *   ?lite=1           the lighter mode for weaker phones
 *   ?speed=2          playback speed
 *   ?hud=1            frame times on screen
 */
import './test.css'
import { newGame } from '../../game/newgame'
import { beginMatch, playHalf } from '../../game/matchEngine'
import { mulberry32 } from '../../game/rng'
import { buildClip, momentAt, frameAt, clipLength, type ClipSpec } from '../../ui/HighlightClip'
import { matchKits } from '../kit'
import { createWorldView, type PitchFrame } from '../view'
import { backdropCss, type LightLook } from '../light'
import type { MatchEvent } from '../../game/model'
import { matchStats } from '../../game/match/stats'

const q = new URLSearchParams(location.search)
const CLUB = q.get('club') ?? 'leicester'
const LOOK = (q.get('look') ?? 'sun') as LightLook
const LITE = q.get('lite') === '1'
let speed = Number(q.get('speed') ?? 1) || 1

// ---- the match: the 1.9.20 engine, seeded, untouched ----
const g = newGame(CLUB, 'World Test', 2026)
const fx = g.fixtures.find(f => f.homeId === CLUB && g.clubs[f.awayId])!
const ctx = beginMatch(g, fx, mulberry32(77), true)
playHalf(g, ctx); playHalf(g, ctx)
const events: MatchEvent[] = ctx.events
const homeClub = g.clubs[fx.homeId], awayClub = g.clubs[fx.awayId]
const kits = matchKits(homeClub.colors, awayClub.colors)

const shirtOf = (pid?: number) => {
  if (pid == null) return undefined
  for (const sd of [ctx.home, ctx.away]) { const i = sd.lineup.indexOf(pid); if (i >= 0 && i < 15) return i + 1 }
  return undefined
}
const labels = { try: 'TRY', review: 'TMO', notry: 'NO TRY', good: 'GOOD', wide: 'WIDE', turnover: 'TURNOVER', saved: 'TRY SAVER', heldup: 'HELD UP' }
const clips: { at: number; spec: ClipSpec; len: number }[] = []
for (let i = 0; i < events.length; i++) {
  const kind = momentAt(events, i, fx.homeId, 'extended')
  if (!kind) continue
  const spec = buildClip(events, i, kind, fx.homeId, shirtOf,
    { home: [kits.home.fill, kits.home.ring], away: [kits.away.fill, kits.away.ring] }, labels,
    pid => (pid != null ? g.players[pid]?.name : undefined),
    (home, shirt) => { const id = (home ? ctx.home : ctx.away).lineup[shirt - 1]; return id != null ? g.players[id]?.a.pac : undefined })
  clips.push({ at: i, spec, len: clipLength(spec) })
}

// ---- the screen ----
const root = document.getElementById('root')!
root.innerHTML = `
<div class="match">
  <div class="sky"></div>
  <div class="world"></div>
  <div class="focus"></div>
  <div class="vignette"></div>
  <div class="shafts"></div>
  <div class="rain"></div>
  <div class="grain"></div>
  <div class="scorebug glass">
    <div class="sb-row">
      <div class="sb-team home"><i class="sb-dot"></i><span></span></div>
      <div class="sb-score">0 – 0</div>
      <div class="sb-team away"><span></span><i class="sb-dot"></i></div>
    </div>
    <div class="sb-clock">0'</div>
    <div class="sb-poss"><span class="h"></span><i><b></b></i><span class="a"></span></div>
    <div class="sb-label">Possession</div>
  </div>
  <div class="spacer"></div>
  <div class="feed"></div>
  <div class="controls">
    <div class="btn glass" data-act="back" aria-label="Back">&#x23EE;</div>
    <div class="btn glass" data-act="speed" aria-label="Speed">&#x23E9;</div>
    <div class="btn glass" data-act="pause" aria-label="Pause">&#x23F8;</div>
    <div class="btn glass">Tactic</div>
    <div class="btn glass primary">Replacements<small>8/8</small></div>
  </div>
  <div class="ad">50px banner ad</div>
  <div class="moment"></div>
  ${q.get('hud') ? '<div class="hud"></div>' : ''}
</div>`
const $ = <T extends HTMLElement>(s: string) => root.querySelector(s) as T
$('.sky').style.background = backdropCss(LOOK)
$('.match').classList.add(`look-${LOOK}`)
if (LITE) $('.match').classList.add('lite')
const [hName, aName] = [$('.sb-team.home span'), $('.sb-team.away span')]
hName.textContent = homeClub.short ?? homeClub.name; aName.textContent = awayClub.short ?? awayClub.name
const [hDot, aDot] = [$('.sb-team.home .sb-dot'), $('.sb-team.away .sb-dot')]
hDot.style.background = kits.home.fill; hDot.style.borderColor = kits.home.ring
aDot.style.background = kits.away.fill; aDot.style.borderColor = kits.away.ring

// the engine's own possession figure for the match (1.9.20 matchStats)
{
  const st = matchStats(ctx as never) as unknown as { possession: [number, number] }
  const [hp, ap] = st.possession.map(v => Math.round((v <= 1 ? v * 100 : v)))
  $('.sb-poss .h').textContent = `${hp}%`; $('.sb-poss .a').textContent = `${ap}%`
  ;($('.sb-poss b') as HTMLElement).style.width = `${hp}%`
}
const view = createWorldView(
  { seed: homeClub.name.length * 97 + 3, capacity: homeClub.capacity, seat: homeClub.colors[0], trim: homeClub.colors[1],
    // the real attendance where the engine has one, against the ground's capacity
    fill: Math.min(1, Math.max(0.25, (fx.att ?? homeClub.capacity * 0.7) / Math.max(1, homeClub.capacity))) },
  kits, { lite: LITE })
view.setLook(LOOK)
const host = $('.world'); host.appendChild(view.canvas)
const fit = () => {
  view.resize(host.clientWidth, host.clientHeight)
  const top = $('.scorebug').getBoundingClientRect().bottom + 6
  // room for one commentary card above the controls; a second may sit over the near grass
  const controlsTop = $('.controls').getBoundingClientRect().top
  view.setBand(top, host.clientHeight - controlsTop + 84)
}
new ResizeObserver(fit).observe(host); fit()

// ---- score and commentary, read off the events up to the clock ----
const pts: Record<string, number> = { TRY: 5, CON: 2, PEN: 3, DG: 3 }
function scoreTo(i: number): [number, number] {
  let h = 0, a = 0
  for (let k = 0; k <= i && k < events.length; k++) {
    const e = events[k], p = pts[e.type] ?? 0
    if (e.teamId === fx.homeId) h += p; else a += p
  }
  return [h, a]
}
let shownTo = -1
const feed = $('.feed')
function showLines(upTo: number) {
  if (upTo <= shownTo) return
  shownTo = upTo
  const recent = events.slice(0, upTo + 1).filter(e => e.text && e.type !== 'SUB').slice(-2)
  feed.innerHTML = recent.map((e, i) => `<div class="card glass${e.type === 'TRY' || e.type === 'PEN' || e.type === 'YC' ? ' key' : ''}" style="animation-delay:${i * 60}ms"><span class="min">${e.min}'</span><span>${e.text}</span></div>`).join('')
  const [h, a] = scoreTo(upTo)
  $('.sb-score').textContent = `${h} – ${a}`
  $('.sb-clock').textContent = `${events[upTo]?.min ?? 0}'`
}

// ---- the moment: big type, confetti, a floating gain ----
const moment = $('.moment')
function celebrate(word: string, delta: string, ours = true) {
  moment.innerHTML = `<h1 class="${ours ? '' : 'theirs'}">${word}</h1>${ours ? `<div class="delta">${delta}</div>` : ''}`
  if (!ours) { moment.querySelector('h1')!.addEventListener('animationend', e => { if ((e as AnimationEvent).animationName === 'out') moment.innerHTML = '' }); return }
  const colours = ['#34c06f', '#ffffff', '#e9be68']
  for (let i = 0; i < 34; i++) {
    const c = document.createElement('i'); c.className = 'conf'
    c.style.left = `${(i * 37) % 100}%`; c.style.background = colours[i % 3]
    c.style.animationDuration = `${1.6 + (i % 5) * 0.35}s`; c.style.animationDelay = `${(i % 7) * 0.05}s`
    root.querySelector('.match')!.appendChild(c)
    c.addEventListener('animationend', () => c.remove())
  }
  // the moment clears itself when its own fade ends (not on a wall-clock timer)
  moment.querySelector('h1')!.addEventListener('animationend', e => { if ((e as AnimationEvent).animationName === 'out') moment.innerHTML = '' })
}

// ---- playback: each clip from the engine, one after another ----
let ci = 0, t = 0, paused = false, hold = 0
let lastNow = performance.now()
function toFrame(spec: ClipSpec, time: number): PitchFrame {
  const f = frameAt(spec, time)
  const homeAtt = spec.attackHome
  const carrierIdx = f.carrying.findIndex(c => c > 0.5)
  return {
    ball: f.ball, lift: f.lift, ref: f.ref,
    home: homeAtt ? f.att : f.def, away: homeAtt ? f.def : f.att,
    carrier: carrierIdx < 0 ? -1 : homeAtt ? carrierIdx : (carrierIdx + 15) % 30,
    down: homeAtt ? f.down : [...f.down.slice(15), ...f.down.slice(0, 15)],
    aloft: homeAtt ? f.aloft : [...f.aloft.slice(15), ...f.aloft.slice(0, 15)],
  }
}
let celebrated = -1
function tick(now: number) {
  const dt = Math.min(0.1, (now - lastNow) / 1000) * speed; lastNow = now
  if (!paused && clips.length) {
    const c = clips[ci]
    if (hold > 0) { hold -= dt; if (hold <= 0) { ci = (ci + 1) % clips.length; t = 0; if (ci === 0) shownTo = -1 } }
    else {
      t += dt
      if (t >= c.len) {
        t = c.len; hold = 1.2
        showLines(c.at)
        if (c.spec.kind === 'try' && celebrated !== ci) {
          celebrated = ci
          // your try gets the full moment; theirs is called, not celebrated
          celebrate('TRY', '+5', c.spec.attackHome === (fx.homeId === CLUB))
        }
      } else if (t > 0.05) showLines(Math.max(0, c.at - 1))
    }
    view.setFrame(toFrame(c.spec, t))
  }
  const hud = root.querySelector('.hud') as HTMLElement | null
  if (hud && Math.floor(now / 500) !== Math.floor((now - 16) / 500)) {
    const ft = (window as unknown as { __ft?: number[] }).__ft ?? []
    ft.push(...view.takeFrameTimes()); (window as unknown as { __ft?: number[] }).__ft = ft.slice(-240)
    const s = [...ft].sort((a, b) => a - b), p = (x: number) => s[Math.floor(s.length * x)] ?? 0
    hud.textContent = `frame ${p(0.5).toFixed(1)} ms · p95 ${p(0.95).toFixed(1)} ms · clips ${clips.length}`
  }
  requestAnimationFrame(tick)
}
requestAnimationFrame(tick)

// ---- THE SPEED CHECK: ten seconds of real frames on this phone, then a plain
// verdict Craig can screenshot. 60 frames a second is smooth; under 40 the
// lighter mode is offered. ----
{
  const chip = document.createElement('div')
  chip.className = 'speed glass'
  chip.textContent = 'Checking speed on this phone…'
  root.querySelector('.match')!.appendChild(chip)
  const gpu = (() => {
    try {
      const gl = view.canvas.getContext('webgl2') as WebGL2RenderingContext | null
      const ext = gl?.getExtension('WEBGL_debug_renderer_info')
      return ext && gl ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : 'graphics unknown'
    } catch { return 'graphics unknown' }
  })()
  setTimeout(() => {
    view.takeFrameTimes()
    setTimeout(() => {
      const ft = view.takeFrameTimes().filter(x => x > 0 && x < 500)
      const s = [...ft].sort((a, b) => a - b)
      const med = s[Math.floor(s.length / 2)] ?? 0, p95 = s[Math.floor(s.length * 0.95)] ?? 0
      const fps = med ? Math.round(1000 / med) : 0
      const slow = ft.filter(x => x > 33.4).length / Math.max(1, ft.length)
      const verdict = fps >= 55 && slow < 0.05 ? 'Smooth' : fps >= 40 ? 'Fine' : 'Struggling'
      chip.innerHTML = `<b>${verdict}: ${fps} fps</b><span>${Math.round(slow * 100)}% slow frames · p95 ${p95.toFixed(0)} ms${LITE ? ' · lite' : ''}</span><span>${screen.width}×${screen.height} @${devicePixelRatio} · ${gpu}</span>` +
        (verdict === 'Struggling' && !LITE ? '<button type="button">Try lite mode</button>' : '') + '<button type="button" class="x" aria-label="Close">×</button>'
      chip.querySelector('button:not(.x)')?.addEventListener('click', () => { q.set('lite', '1'); location.search = q.toString() })
      chip.querySelector('.x')!.addEventListener('click', () => chip.remove())
    }, 10000)
  }, 3000)
}

root.querySelector('[data-act=pause]')!.addEventListener('click', () => { paused = !paused })
root.querySelector('[data-act=speed]')!.addEventListener('click', () => { speed = speed >= 4 ? 1 : speed * 2 })
root.querySelector('[data-act=back]')!.addEventListener('click', () => { t = 0; hold = 0 })

// for the speed check and screenshots
Object.assign(window, {
  __world: {
    view, clips: clips.length, events: events.length, kits,
    kinds: clips.map(c => c.spec.kind), lens: clips.map(c => c.len), ats: clips.map(c => c.at),
    showLines: (i: number) => { shownTo = -1; showLines(i) },
    seek: (i: number, time: number) => { ci = i % clips.length; t = time; hold = 0; view.setFrame(toFrame(clips[ci].spec, t)) },
    pause: (p: boolean) => { paused = p },
    look: (l: LightLook) => { view.setLook(l); $('.sky').style.background = backdropCss(l); const m = $('.match'); m.className = `match look-${l}` },
    celebrate,
  },
})
