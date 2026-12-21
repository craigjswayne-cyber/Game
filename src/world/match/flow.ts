/**
 * THE MATCH FLOW (2.0.0, tablet, Craig, 21 Dec 23:15: "treat the iPad/tablets as
 * its own separate model ... maximise the space ... make it really fun").
 *
 * One strip that tells the match at a glance: who has had the upper hand, minute
 * by minute (the momentum needle the engine already writes on its lines, `mo`,
 * eased so a single line does not spike it), above the line for the home side and
 * below it for the away side in their own colours, and on it every score and card
 * where it happened. The live screen shows it under the top bar on a tablet on its
 * side (screen.ts), the touchline sheets on the left beside the talk (touchline.ts),
 * and full time at the top of the review (Live3D.tsx).
 *
 * Words and pictures only: it reads the lines as they have been told and never
 * anything the story has not reached, and it changes nothing in the match.
 */
import type { MatchEvent } from '../../game/model'

export interface FlowSide { id: string; colour: string; name?: string }
export interface FlowWords { try: string; pen: string; drop: string; yc: string; rc: string; label: string }

const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
const BALL = '<svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="12" rx="9" ry="5.5" transform="rotate(-35 12 12)" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M9 15l6-6" stroke="currentColor" stroke-width="2.2"/></svg>'
const POSTS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3v18M17 3v18M7 12h10" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>'

let seq = 0
/** ink that reads on a side's colour: dark on a light shirt, white otherwise */
export const inkOn = (c: string) => {
  let h = c.trim().toLowerCase()
  if (/^#[0-9a-f]{3}$/.test(h)) h = `#${h[1]}${h[1]}${h[2]}${h[2]}${h[3]}${h[3]}`
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/.exec(h)
  if (!m) return h === 'white' ? '#14201a' : '#fff'
  const [r, g, b] = [m[1], m[2], m[3]].map(x => parseInt(x, 16))
  return 0.299 * r + 0.587 * g + 0.114 * b > 165 ? '#14201a' : '#fff'
}

/** the strip as markup: `upTo` is the last line told; `full` adds the minute marks and the names */
export function flowHtml(events: MatchEvent[], upTo: number, home: FlowSide, away: FlowSide, words: FlowWords, full = false, newFrom = -1): string {
  const last = Math.min(upTo, events.length - 1)
  const endMin = Math.max(80, ...events.slice(0, last + 1).map(e => e.min || 0))
  const nowMin = Math.max(0, Math.min(endMin, events[Math.max(0, last)]?.min ?? 0))
  const X = (m: number) => Math.max(0, Math.min(1, m / endMin))
  // the momentum, eased: each line moves it a third of the way to where it says
  const pts: [number, number][] = [[0, 0]]
  let v = 0
  for (let i = 0; i <= last; i++) {
    const e = events[i]
    if (e?.mo == null) continue
    v = e.moSnap ? v + (e.mo - v) * 0.6 : v + (e.mo - v) * 0.34
    pts.push([X(e.min || 0) * 800, v])
  }
  pts.push([X(nowMin) * 800, v])
  // scaled to the biggest swing so far, so a tight match still reads as a contest
  const big = Math.max(0.3, ...pts.map(p => Math.abs(p[1])))
  for (const p of pts) p[1] /= big
  const W = 800, MID = 30
  const path = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${(MID - y * 26).toFixed(1)}`).join('')
  const area = `${path}L${(X(nowMin) * W).toFixed(1)},${MID}L0,${MID}Z`
  const id = `fl${++seq}`
  const svg = `<svg class="fl-wave" viewBox="0 0 ${W} 60" preserveAspectRatio="none" aria-hidden="true">
    <defs><clipPath id="${id}h"><rect x="0" y="0" width="${W}" height="${MID}"/></clipPath><clipPath id="${id}a"><rect x="0" y="${MID}" width="${W}" height="${MID}"/></clipPath></defs>
    <rect class="fl-ahead" x="${(X(nowMin) * W).toFixed(1)}" y="0" width="${((1 - X(nowMin)) * W).toFixed(1)}" height="60"/>
    <line class="fl-ht" x1="${X(40) * W}" x2="${X(40) * W}" y1="0" y2="60"/>
    <line class="fl-mid" x1="0" x2="${W}" y1="${MID}" y2="${MID}"/>
    <path d="${area}" fill="${home.colour}" clip-path="url(#${id}h)" class="fl-fill"/>
    <path d="${area}" fill="${away.colour}" clip-path="url(#${id}a)" class="fl-fill"/>
    <path d="${path}" class="fl-line"/>
  </svg>`
  // the scores and the cards where they happened, the home side's above the line
  let marks = ''
  for (let i = 0; i <= last; i++) {
    const e = events[i]
    if (!e || (e.teamId !== home.id && e.teamId !== away.id)) continue
    const side = e.teamId === home.id ? 'h' : 'a'
    const c = side === 'h' ? home.colour : away.colour
    const who = e.playerName ? `${e.playerName}, ` : ''
    const fresh = newFrom >= 0 && i > newFrom ? ' new' : ''
    const at = `left:${(X(e.min || 0) * 100).toFixed(2)}%;--c:${c};--k:${inkOn(c)}`
    if (e.type === 'TRY') marks += `<i class="fl-m try ${side}${fresh}" style="${at}" title="${esc(`${who}${words.try} ${e.min}'`)}">${BALL}</i>`
    else if (e.type === 'PEN' || e.type === 'DG') marks += `<i class="fl-m kick ${side}${fresh}" style="${at}" title="${esc(`${who}${e.type === 'DG' ? words.drop : words.pen} ${e.min}'`)}">${POSTS}</i>`
    else if (e.type === 'YC' || e.type === 'RC') marks += `<i class="fl-m fl-card ${e.type === 'YC' ? 'yc' : 'rc'} ${side}${fresh}" style="${at}" title="${esc(`${who}${e.type === 'YC' ? words.yc : words.rc} ${e.min}'`)}"></i>`
  }
  const now = `<u class="fl-now" style="left:${(X(nowMin) * 100).toFixed(2)}%"></u>`
  const ticks = full ? `<div class="fl-ticks">${[0, 20, 40, 60, 80].map(m => `<span style="left:${(X(m) * 100).toFixed(2)}%">${m}'</span>`).join('')}</div>` : ''
  const names = full && home.name && away.name
    ? `<div class="fl-names"><b style="--c:${home.colour}">${esc(home.name)}</b><b style="--c:${away.colour}">${esc(away.name)}</b></div>` : ''
  return `<div class="flow${full ? ' full' : ''}" role="img" aria-label="${esc(words.label)}">${names}<div class="fl-plot">${svg}<div class="fl-marks">${marks}</div>${upTo < events.length - 1 ? now : ''}</div>${ticks}</div>`
}

/** the strip's look, for any root it is drawn in (the match's shadow root, the page) */
export const FLOW_CSS = `
.flow { position: relative; color: #f3f5f4; }
.flow .fl-plot { position: relative; height: 100%; min-height: 34px; }
.flow .fl-wave { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.flow .fl-fill { opacity: .7; }
.flow .fl-line { fill: none; stroke: rgba(255, 255, 255, .7); stroke-width: 1.4; vector-effect: non-scaling-stroke; }
.flow .fl-mid { stroke: rgba(255, 255, 255, .22); stroke-width: 1; vector-effect: non-scaling-stroke; }
.flow .fl-ht { stroke: rgba(255, 255, 255, .28); stroke-width: 1; stroke-dasharray: 3 3; vector-effect: non-scaling-stroke; }
.flow .fl-ahead { fill: rgba(255, 255, 255, .035); }
.flow .fl-marks { position: absolute; inset: 0; pointer-events: none; }
.flow .fl-m { position: absolute; display: grid; place-items: center; transform: translateX(-50%); color: var(--k, #fff); }
.flow .fl-m.h { top: -2px; } .flow .fl-m.a { bottom: -2px; }
.flow .fl-m.try { width: 20px; height: 20px; border-radius: 50%; background: var(--c); box-shadow: 0 0 0 2px rgba(10, 14, 13, .9), 0 2px 6px rgba(0, 0, 0, .4); }
.flow .fl-m.try svg { width: 14px; height: 14px; filter: drop-shadow(0 0 1px rgba(0, 0, 0, .6)); }
.flow .fl-m.kick { width: 18px; height: 18px; border-radius: 5px; background: var(--c); box-shadow: 0 0 0 2px rgba(10, 14, 13, .9); }
.flow .fl-m.kick svg { width: 11px; height: 11px; }
.flow .fl-m.fl-card { width: 9px; height: 13px; border-radius: 2px; box-shadow: 0 0 0 1.5px rgba(10, 14, 13, .9); }
.flow .fl-m.fl-card.yc { background: #f2c94c; } .flow .fl-m.fl-card.rc { background: #e5484d; }
.flow .fl-now { position: absolute; top: -3px; bottom: -3px; width: 2px; margin-left: -1px; background: #fff; border-radius: 1px; box-shadow: 0 0 8px rgba(255, 255, 255, .7); }
.flow .fl-ticks { position: relative; height: 14px; margin-top: 4px; font: 600 .6875rem/14px var(--display, system-ui); color: rgba(243, 245, 244, .55); letter-spacing: .04em; }
.flow .fl-ticks span { position: absolute; transform: translateX(-50%); }
.flow .fl-ticks span:first-child { transform: none; } .flow .fl-ticks span:last-child { transform: translateX(-100%); }
.flow.full .fl-plot { height: 84px; }
.flow.full .fl-m.try { width: 24px; height: 24px; } .flow.full .fl-m.try svg { width: 16px; height: 16px; }
.flow .fl-names { display: flex; justify-content: space-between; gap: 12px; margin-bottom: 8px; }
.flow .fl-names b { font: 700 .75rem/1.2 var(--display, system-ui); letter-spacing: .08em; text-transform: uppercase; color: rgba(243, 245, 244, .85); }
.flow .fl-names b::before { content: ''; display: inline-block; width: 9px; height: 9px; border-radius: 2px; margin-right: 6px; background: var(--c); }
@media (prefers-reduced-motion: no-preference) {
  .flow .fl-m.new { animation: flPop .5s cubic-bezier(.2, 1.4, .4, 1) backwards; }
}
@keyframes flPop { from { transform: translateX(-50%) scale(.2); opacity: 0; } }
`
