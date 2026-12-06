import { createContext, useContext, type CSSProperties, type ReactNode } from 'react'
import { discKit, inkOn, matchKits, type Kit } from '../world/kit'
import { natKit } from '../data/natcolours'
import type { GameState } from '../game/model'
import { t } from '../game/i18n'
import './styles/disc.css'

/**
 * THE SHARED DISC (2.0, stage 4 item 7). The art bible asks for one disc
 * everywhere: on the pitch, the team sheet, the tactics board and the menus.
 * This is the 3D match disc (world/discs.ts) drawn flat, from the same kit
 * (world/kit.ts discKit, so the green-kit flip comes with it): the face in
 * the kit colour, a hairline rim in the second colour, a broad band set in
 * from the edge, the shirt number in white or ink, whichever reads, the
 * puck's side showing below the face, and a soft contact shadow (CSS, in
 * styles/disc.css, which the foundation audit lets pass on class "disc").
 *
 * The bands keep a floor in screen pixels, so a 20px disc in a table row is
 * still a ringed counter and not a coloured dot.
 */

/** the side of the puck: the kit colour in shade, as discs.ts sideOf */
function shade(hex: string, k = 0.38): string {
  const h = hex.replace('#', '')
  const n = h.length === 3 ? h.split('').map(c => c + c).join('') : h.slice(0, 6)
  const ch = (i: number, to: number) => Math.round(parseInt(n.slice(i, i + 2), 16) * (1 - k) + to * k)
  const out = [ch(0, 0x14), ch(2, 0x14), ch(4, 0x14)]
  return '#' + out.map(v => v.toString(16).padStart(2, '0')).join('')
}

/** the band inside the rim: white, or on a pale kit its second colour (discs.ts faceTexture) */
function bandOf(kit: Kit): string {
  if (inkOn(kit.fill) === '#ffffff') return '#f6f3ec'
  return kit.ring.toLowerCase() === kit.fill.toLowerCase() ? '#1b1f24' : kit.ring
}

/** the referee: bright yellow, a dark rim, an R (discs.ts makeRef) */
export const REF_KIT: Kit = { fill: '#ffe11a', ring: '#111417', ink: '#111417' }

export interface DiscProps {
  /** the kit to wear; or the club's two colours, or the club itself */
  kit?: Kit
  colors?: [string, string]
  club?: { colors: [string, string] }
  /** the shirt number; left out, the disc is the club's own counter */
  num?: number | string
  /** the referee's disc, with an R */
  referee?: boolean
  /** on-screen size in CSS pixels */
  size?: number
  /** read aloud; by default "Shirt 7" (or "Referee"), and a disc with no
   *  number and no label is decoration beside a name and stays silent */
  label?: string
  className?: string
}

export function Disc({ kit, colors, club, num, referee, size = 28, label, className }: DiscProps) {
  const k: Kit = referee ? REF_KIT : kit ?? discKit(colors ?? club?.colors ?? ['#f4f1ea', '#1b1f24'])
  const text = referee ? 'R' : num != null && num !== '' ? String(num) : null
  const name = label ?? (referee ? t('common.discReferee') : text ? t('common.discShirt', { n: text }) : null)
  // a 64 by 64 frame: the face is a circle of radius 28 at (32, 30), the
  // side shows 3 units below it
  const R = 28, cx = 32, cy = 30
  const u = 64 / size // frame units per screen pixel
  // below 28px the inner band would crowd the number, so a small disc is
  // the rim and the face only, with the rim a little bolder to carry the kit
  const small = size < 28
  const rim = small ? Math.max(R * 0.12, 1.5 * u) : Math.max(R * 5 / 128 * 2, 1 * u)
  const band = referee || small ? 0 : Math.max(R * 16 / 128, 1.6 * u)
  const gap = Math.max(R * 16 / 128, 1.2 * u)
  // the number fills the face; with the band in, it sits inside the band
  const fs = (text && text.length > 1 ? 30 : 35) * (band > 0 ? 0.84 : 1)
  return (
    <svg className={`disc${className ? ' ' + className : ''}`} viewBox="0 0 64 64" width={size} height={size}
      style={{ '--disc-size': `${size}px` } as CSSProperties}
      {...(name ? { role: 'img', 'aria-label': name } : { 'aria-hidden': true })} focusable="false">
      <circle cx={cx} cy={cy + 3} r={R} fill={shade(k.fill)} />
      <circle cx={cx} cy={cy} r={R} fill={k.ring} />
      <circle cx={cx} cy={cy} r={R - rim} fill={k.fill} />
      {band > 0 && <>
        <circle cx={cx} cy={cy} r={R - rim - gap} fill={bandOf(k)} />
        <circle cx={cx} cy={cy} r={R - rim - gap - band} fill={k.fill} />
      </>}
      {text && (
        <text x={cx} y={cy} dy="0.355em" textAnchor="middle" fill={k.ink} className="disc-num"
          fontSize={referee ? 34 : fs} aria-hidden="true">{text}</text>
      )}
    </svg>
  )
}

/** a side's two colours: a club's, or a nation's for a Test */
export function teamColours(game: GameState, id: string): [string, string] | null {
  return game.clubs[id]?.colors ?? natKit(id) ?? null
}

/** The two discs for one fixture, home first, with the kit-clash rule the
 *  match itself uses (kit.ts matchKits): the away side changes colour when
 *  the two would look alike, so the preview and the sheets show the discs
 *  that will walk out. A side with no colours on file gets null. */
export function fixtureKits(game: GameState, homeId: string, awayId: string): { home: Kit | null; away: Kit | null } {
  const h = teamColours(game, homeId), a = teamColours(game, awayId)
  if (h && a) return matchKits(h, a)
  return { home: h ? discKit(h) : null, away: a ? discKit(a) : null }
}

/* ---- the discs inside the tactics diagrams --------------------------------
 * The whiteboard pictures (tacticsArt.tsx, MovePreview.tsx) draw men a few
 * frame units across inside their own SVG, so they take a <g>, not an <svg>:
 * the puck's side, the rim and the face, no number. Our side wears the club's
 * kit from the nearest DiscScope; theirs a plain disc that reads against it. */

interface Sides { us: Kit; them: Kit }
const PLAIN: Sides = {
  us: { fill: '#f4f1ea', ring: '#1b1f24', ink: '#14201b' },
  them: { fill: '#1b1f24', ring: '#8a948f', ink: '#ffffff' },
}
const DiscSides = createContext<Sides>(PLAIN)

/** Puts a club's kit on every diagram disc inside it. Adds no element. */
export function DiscScope({ colors, children }: { colors?: [string, string]; children: ReactNode }) {
  if (!colors) return <>{children}</>
  const us = discKit(colors)
  const them = inkOn(us.fill) === '#ffffff' ? PLAIN.us : PLAIN.them
  return <DiscSides.Provider value={{ us, them }}>{children}</DiscSides.Provider>
}

/** one man in a diagram: centre (x, y), radius r in the diagram's units,
 *  and (2.0 playbook) his shirt number on the face where the board has room */
export function DiscDot({ x, y, r, side, num }: { x: number; y: number; r: number; side: 'us' | 'them'; num?: string }) {
  const k = useContext(DiscSides)[side]
  return (
    <g className="disc-dot" data-disc={side}>
      <circle cx={x} cy={y + r * 0.16} r={r} fill={shade(k.fill)} />
      <circle cx={x} cy={y} r={r} fill={k.ring} />
      <circle cx={x} cy={y} r={r * (num ? 0.84 : 0.72)} fill={k.fill} />
      {num && <text x={x} y={y} dy="0.36em" textAnchor="middle" fill={k.ink} className="disc-num"
        fontSize={r * (num.length > 1 ? 0.95 : 1.15)} aria-hidden="true">{num}</text>}
    </g>
  )
}
