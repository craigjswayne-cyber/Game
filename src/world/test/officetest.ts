/**
 * THE OFFICE AND THE TITLE DESK, ON THEIR OWN (2.0 test page).
 *
 *   ?scene=office|title   the room from the door, or the desk from the chair
 *   ?style=timber|painted|modern
 *   ?look=sun|summer|autumn|frost|snow|wet|flood|golden   the day outside
 *   ?club=leicester       the club (its colours, crest and ground)
 *   ?items=new|season|full   a new career (bare desk), a career a season in
 *                         (the mockups' Leicester at week 9), or a long one
 *   ?slots=1              outline the empty places for earned things, each with its line
 *   ?save=/tmp/x.json     a saved career instead (scripts/officecareer.ts writes one): its own
 *                         office from officeFor, the seasons on the shelf, the real back page
 *   ?seasons=40           that many finished seasons on the shelf (the folding into volumes)
 *   ?lang=fr              the room's words in another language
 *   ?grain=0              without the film grain
 *   ?motion=1             the dust in the window light moves (off for a webdriver, as the match)
 *   ?cam=x,y,z,ax,ay,az,hfov   try a camera for the shot; window.__office.tune(shot, [..]) re-frames
 *   ?wcam=x,y,z,ax,ay,az,hfov  the same for the shot on a phone on its side (wider than tall)
 *   ?lite=1               the lighter mode
 *   ?cap=7000             another size of ground outside the window
 *   ?win=1&seat=x,y,z,ax,ay,az,fov   the window's view alone, from a trial seat
 *
 * window.__office carries the draw counts and the pins for the screenshots.
 */
import '../match/screen.css'
import { newGame } from '../../game/newgame'
import { migrate } from '../../game/save'
import { ensureLang, setLang, type Lang } from '../../game/i18n'
import type { GameState } from '../../game/model'
import { groundFor, officeFor } from '../fromgame'
import { createOfficeView, windowView, OUT_ASPECT, setWindowSeat, tuneShot, type OfficeSpec, type OfficeStyle, type OfficeShot } from '../office'
import { mountSlotLabels } from '../officeslots'
import type { LightLook } from '../light'

const q = new URLSearchParams(location.search)
const SHOT: OfficeShot = q.get('scene') === 'title' ? 'title' : q.get('scene') === 'wall' ? 'wall' : 'office'
const CLUB = q.get('club') ?? 'leicester'
const items = q.get('items') ?? (SHOT === 'title' ? 'season' : 'season')
const look = (q.get('look') ?? 'autumn') as LightLook
const LANG = q.get('lang') as Lang | null
void (async () => {
// the room's words in the language asked for, before officeFor writes them
if (LANG) { await ensureLang(LANG); setLang(LANG) }
const SAVE = q.get('save')
const g: GameState = SAVE ? migrate(await (await fetch(`/@fs${SAVE}`)).json() as GameState) : newGame(CLUB, 'Test', 2026)
const clubId = SAVE ? g.userClubId : CLUB
const club = g.clubs[clubId]
const spec: OfficeSpec = officeFor(g, { style: (q.get('style') ?? 'timber') as OfficeStyle, look, fresh: SAVE ? undefined : items === 'new' })
// the window: the club's ground on a quiet weekday, nobody in it
spec.ground = { ...groundFor(g, clubId), fill: 0 }
// ?cap=7000: another size of ground outside the window (the match page's presets)
if (Number(q.get('cap')) > 0) spec.ground = { ...spec.ground, capacity: Number(q.get('cap')), level: undefined }
// ?gstyle=brick: the ground through the window in the club's style (style.ts)
if (q.get('gstyle') && spec.ground) spec.ground = { ...spec.ground, style: q.get('gstyle') as NonNullable<OfficeSpec['ground']>['style'] }
if (!SAVE && items !== 'new') {
  // THE MOCKUPS' CAREER: a season in at Leicester (pages-2.0 save, week 9)
  const bath = g.clubs.bath
  spec.lastResult = { home: club.short, away: bath?.short ?? 'Bath', hs: 24, as: 23, headline: 'Held on at the death', date: 'Sat 26 Sep' }
  spec.recordGate = { att: 25184, opp: bath?.short ?? 'Bath', date: '26 Sep 2026' }
  spec.cuttings = [{ headline: `${club.short} edge ${bath?.short ?? 'Bath'} in front of record crowd`, sub: 'Twenty-five thousand see it', date: '27 Sep 2026' },
    { headline: 'First win of the new era', date: '6 Sep 2026' }]
  spec.shirts = [{ club: club.short, colors: club.colors }]
  spec.trophies = []
  spec.plan = 'PODS 1-3-3-1'
  if (items === 'full') {
    const other = g.clubs.bristol ?? Object.values(g.clubs).find(c => c.id !== CLUB)!
    spec.shirts.unshift({ club: other.short, colors: other.colors })
    spec.trophies = [{ kind: 'league', name: 'Premiership', season: '2027-28' }, { kind: 'cup', name: 'Cup', season: '2026-27' }, { kind: 'europe', name: 'Champions Cup', season: '2028-29' }]
    spec.caps = [{ nation: 'SCO', colour: '#0e1e46', trim: '#ffffff' }]
    spec.cuttings.unshift({ headline: 'Champions of Europe', sub: 'The long road ends in Bilbao', date: '24 May 2029' })
  }
}
// ?seasons=40: a long career's shelf, the seasons alternating between two clubs' colours
if (Number(q.get('seasons')) > 0) {
  const other = g.clubs.bristol ?? Object.values(g.clubs).find(c => c.id !== clubId)!
  spec.seasons = Array.from({ length: Number(q.get('seasons')) }, (_, i) => {
    const label = `${2026 + i}-${String((27 + i) % 100).padStart(2, '0')}`, pos = 1 + (i * 7) % 12
    return { season: i, label, text: `${label} · ${pos}${pos === 1 ? 'st' : pos === 2 ? 'nd' : pos === 3 ? 'rd' : 'th'}`, colors: (Math.floor(i / 8) % 2 ? other.colors : club.colors), trophy: pos === 1 }
  })
}
spec.jacket = q.get('jacket') !== '0'
spec.showSlots = q.get('slots') === '1'
// ?ticket=0: the record gate ticket not yet on the wall (the arrange screen places it)
if (q.get('ticket') === '0') spec.recordGate = undefined

// the paper is printed in the game's faces: wait for them before the room is built
await Promise.all([document.fonts.load('700 40px "Barlow Semi Condensed"'), document.fonts.load('400 20px "Barlow"')])
start(spec)
})()
function start(spec: OfficeSpec) {
if (q.get('motion') === '1' || (q.get('motion') !== '0' && !navigator.webdriver)) document.documentElement.dataset.motion = 'on'
else delete document.documentElement.dataset.motion
if (q.get('cam')) tuneShot(SHOT, q.get('cam')!.split(',').map(Number))
// ?wcam=: the same for the shot on a phone on its side
if (q.get('wcam')) tuneShot(SHOT, q.get('wcam')!.split(',').map(Number), true)
const root = document.getElementById('root')!
root.innerHTML = `<div class="match office-test"><div class="world"></div>${q.get('grain') === '0' ? '' : '<div class="grain"></div>'}</div>`
const host = root.querySelector('.world') as HTMLElement
if (q.get('seat')) setWindowSeat(q.get('seat')!.split(',').map(Number))
// ?win=1: the view from the window on its own, for setting the seat
if (q.get('win') === '1') {
  void (async () => {
    const THREE = await import('three')
    const r = new THREE.WebGLRenderer({ antialias: true }); r.shadowMap.enabled = true; r.toneMapping = THREE.ACESFilmicToneMapping; r.outputColorSpace = THREE.SRGBColorSpace
    r.setSize(host.clientWidth, host.clientHeight, false); host.appendChild(r.domElement)
    const wv = windowView(r, spec.ground, look, 800, Math.round(800 / OUT_ASPECT))
    const sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
    sc.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: wv.texture })))
    r.render(sc, cam)
    Object.assign(window, { __office: { ready: true, view: { render: () => r.render(sc, cam), stats: () => wv.stats }, pins: () => ({}) } })
  })()
  return
}
const view = createOfficeView(spec, { shot: SHOT, lite: q.get('lite') === '1' })
host.appendChild(view.canvas)
// the lines that say what fills each empty place, in the glass over the room
const labels = spec.showSlots ? mountSlotLabels(host, view, { lite: q.get('lite') === '1' }) : null
const fit = () => { view.resize(host.clientWidth, host.clientHeight); labels?.update() }
new ResizeObserver(fit).observe(host); fit()
// A BOOK TAKEN FROM THE SHELF: the app opens that season's Annual page here (App.tsx: the
// 'annual' screen); the test page says which season was picked
const picked = document.createElement('div')
picked.className = 'office-picked'
picked.style.cssText = 'position:absolute;left:50%;bottom:24px;transform:translateX(-50%);padding:8px 14px;border-radius:14px;background:rgba(26,32,30,.85);border:1px solid rgba(240,244,242,.1);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);color:#f0f4f2;font:400 14px/1.3 Barlow,system-ui,sans-serif;display:none;white-space:nowrap'
host.appendChild(picked)
let lastPick: unknown = null
view.onSeason = p => {
  lastPick = p
  picked.textContent = `Annual: ${p.text}${p.seasons.length > 1 ? ` (${p.seasons.length} seasons)` : ''}`
  picked.style.display = 'block'
}
Object.assign(window, { __office: { view, spec, ready: true, lastPick: () => lastPick, tune: (s: OfficeShot, v: number[]) => { tuneShot(s, v); view.setShot(s); labels?.update() }, pins: () => Object.fromEntries(Object.entries(view.anchors).map(([k, p]) => [k, view.pin(p)])) } })
}
