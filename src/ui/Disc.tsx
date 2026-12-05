/**
 * THE PLAYER DISC FOR THE MENUS (2.0 art bible): the same disc the 3D pitch
 * draws, as SVG, so a player looks like himself on every screen. A solid
 * kit-colour body, a thin ring in the second kit colour, the shirt number in
 * Barlow Semi Condensed Bold, a soft shadow. A green kit flips to its second
 * colour (owner, 5 Dec 2026), through the same rule the pitch uses.
 *
 * Not yet wired into any screen: Tactics uses shirts at the owner's request
 * ("Can you use jerseys instead of blocks?"), so where the disc replaces the
 * shirt is the owner's call.
 */
import { matchKits } from '../world/kit'

export function Disc({ colors, num, size = 32, carrier = false, title }: {
  colors: [string, string]
  num: number | string
  size?: number
  /** the ball carrier: the small white ball sits on the disc */
  carrier?: boolean
  title?: string
}) {
  // one kit on its own: matchKits against a neutral opponent applies the green flip only
  const kit = matchKits(colors, ['#777777', '#777777']).home
  const n = String(num)
  return (
    <svg width={size} height={size * 1.08} viewBox="0 0 40 43" role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true} style={{ flex: 'none', display: 'block' }}>
      <ellipse cx="21.5" cy="23.5" rx="18" ry="18" fill="rgba(0,0,0,.28)" />
      <circle cx="20" cy="20" r="18.5" fill={kit.ring} />
      <circle cx="20" cy="20" r="15.6" fill={kit.fill} />
      <text x="20" y="20" dy=".36em" textAnchor="middle" fill={kit.ink}
        style={{ font: `700 ${n.length > 1 ? 15 : 17}px var(--cond, 'Barlow Semi Condensed'), 'Barlow', sans-serif` }}>{n}</text>
      {carrier && <ellipse cx="31" cy="9" rx="5.2" ry="3.4" fill="#f6f2e8" stroke="rgba(0,0,0,.35)" strokeWidth="0.8" transform="rotate(-30 31 9)" />}
    </svg>
  )
}
