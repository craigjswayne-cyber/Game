// Where a kick at goal is taken from (1.9.16, owner: "kicking at goal, the
// placement seems too far back? It should be to get the best angle").
//
// THE LAW. A conversion is taken on a line through the place the try was
// grounded, parallel to the touchlines, and the kicker chooses how far back
// he goes. A penalty at goal is taken from the mark, and a mark inside five
// metres of the goal line is brought out to the five-metre line.
//
// THE ANGLE. The posts are 5.6 m apart, so each upright is a = 2.8 m from the
// middle. From x metres back on a line d metres from the middle, the posts
// fill the angle
//     atan((d + a) / x) - atan((d - a) / x)
// which is widest (set the derivative to nought) at x = sqrt(d*d - a*a) when
// d > a: all but as far back as the try was wide. Inside the posts there is
// no such point, the nearer the wider, and what keeps a kicker back is the
// bar three metres up and the chasers coming off the goal line. So he takes
// it CON_NEAR out under the posts, walks back along the line as the try gets
// wider, and stops at CON_FAR, where the length of the kick starts to cost
// more than the angle gives.
//
// Drawing only: the kick is decided by the engine before any of this is read.

/** half the gap between the uprights, in metres */
export const POST_HALF = 2.8
/** as near as a conversion is taken: over the bar and clear of the chase */
export const CON_NEAR = 11
/** as far back as a kicker goes for his angle */
export const CON_FAR = 30

/** the angle the posts fill, in radians, from `back` metres out on a line
 *  `wide` metres from the middle of the posts */
export function goalAngle(wide: number, back: number): number {
  const d = Math.abs(wide), x = Math.max(0.01, back)
  return Math.atan((d + POST_HALF) / x) - Math.atan((d - POST_HALF) / x)
}

/** How far from the goal line a conversion is taken, in metres, for a try
 *  grounded `wide` metres from the middle of the posts. */
export function conversionBack(wide: number): number {
  const d = Math.abs(wide)
  const best = d > POST_HALF ? Math.sqrt(d * d - POST_HALF * POST_HALF) : 0
  return Math.max(CON_NEAR, Math.min(CON_FAR, best))
}

/** How far from the goal line a penalty at goal is taken, in metres: the
 *  mark itself (`markOut` metres out), never walked back for the angle. */
export function penaltyBack(markOut: number): number {
  return Math.max(5, Math.min(60, markOut))
}

// ---------------------------------------------------------------- the flight

/**
 * HOW A KICK AT GOAL ENDS (owner, 6 Dec 2026: "a successful kick must visibly
 * go over the crossbar and between the posts; anything else is a miss and
 * must look like one"). Read off the engine's own line, never decided here:
 *   good     over the bar and between the uprights
 *   postIn   off the inside of an upright and over (penPostIn, conPostIn)
 *   postOut  off an upright and out (penPost1/2, conPost, dropMiss5/6)
 *   short    under the bar and down in the in-goal (dropMiss4: "falls short")
 *   wide     past the outside of an upright
 */
export type KickEnd = 'good' | 'postIn' | 'postOut' | 'wide' | 'short'
export function kickEndOf(e: { type: string; k?: string }): KickEnd {
  const k = e.k ?? ''
  if (/PostIn$/.test(k)) return 'postIn'
  if (e.type === 'PEN' || e.type === 'CON' || e.type === 'DG') return 'good'
  if (/^comm\.(penPost\d|conPost$|dropMiss[56]$)/.test(k)) return 'postOut'
  if (k === 'comm.dropMiss4') return 'short'
  return 'wide'
}
/** the crossbar's height and its half-width in the 3D ground (ground.ts posts) */
export const BAR_H = 3
/** the ball's centre sits this far above the grass at lift 0 in the 3D view */
export const BALL_BASE = 0.6
/** the time from the strike to the ball reaching the goal line, in seconds */
export function goalFlightTime(from: { x: number; y: number }, right: boolean, end: KickEnd, seed: number, half = POST_HALF): number {
  const t = goalTarget(from, right, end, seed, half)
  return Math.max(1.2, Math.hypot(t.x - from.x, t.y - from.y) / 24)
}
const frac = (n: number) => { const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return s - Math.floor(s) }
/** where, and how high (lift), the ball crosses or meets the goal line */
function goalTarget(from: { x: number; y: number }, right: boolean, end: KickEnd, seed: number, half: number) {
  const x = right ? 100 : 0
  const dist = Math.hypot(x - from.x, 35 - from.y)
  const near = from.y >= 35 ? 1 : -1
  const a = frac(seed * 3.1), b = frac(seed * 7.7)
  // a good kick passes well inside the uprights, a wide one well outside them,
  // so either reads at a glance from any angle the camera has
  const y = end === 'good' || end === 'short' ? 35 + (a - 0.5) * 2.2
    : end === 'wide' ? 35 + (b < 0.5 ? -1 : 1) * (half + 1.8 + 1.8 * a)
    : end === 'postIn' ? 35 + near * (half - 0.3)
    : 35 + near * (half + 0.1)
  // height over the line, above the ball's resting height: clear of the bar
  // by a metre and more on a good or wide kick, under it on a short one, and
  // on the upright itself above the bar off a post
  const lift = end === 'short' ? 1.2 : end === 'postIn' ? 4.4 : end === 'postOut' ? 3.1 + a
    : 3.4 + Math.min(3.6, dist * 0.07)
  return { x, y, lift }
}
/**
 * THE BALL t SECONDS AFTER THE STRIKE, in field metres with its lift (metres
 * above where the 3D view rests it). One flight for the 2D clip and the 3D
 * pitch, so they agree: a straight line over the ground at a steady speed and
 * a parabola in height, through the point decided above on the goal line.
 * `half` is half the gap between the uprights as that picture draws them
 * (2.8 m in 3D; the flat pitch draws them wider, so its posts are hit where
 * they are drawn).
 */
export function goalFlight(from: { x: number; y: number }, right: boolean, end: KickEnd, seed: number, t: number, half = POST_HALF): { x: number; y: number; lift: number } {
  const tg = goalTarget(from, right, end, seed, half)
  const T = goalFlightTime(from, right, end, seed, half)
  const dir = right ? 1 : -1
  const D = Math.max(1, Math.hypot(tg.x - from.x, tg.y - from.y))
  // how far past the line it comes down: in the in-goal, never past the dead-ball line
  const past = end === 'short' ? 2.5 : Math.max(3.5, Math.min(6.5, D * 0.25))
  const U = 1 + past / D
  const u = Math.max(0, t / T)
  const at = (v: number) => ({ x: from.x + (tg.x - from.x) * v, y: from.y + (tg.y - from.y) * v })
  const arc = (v: number) => Math.max(0, tg.lift * v * (U - v) / (U - 1))
  if (u <= 1 || end === 'good' || end === 'wide' || end === 'short') {
    // on past the line to where it lands, then still
    const v = Math.min(u, U)
    return { ...at(v), lift: v >= U ? 0 : arc(v) }
  }
  // off the post: the upright stands on the goal line, so the ball stops there
  // and goes off it
  const side = tg.y > 35 ? 1 : -1
  if (end === 'postIn') {
    // off the inside of the upright and plainly over (owner, 6 Dec: "make it
    // more obvious"): it kicks in towards the middle, carries on rising a
    // little, crosses well inside the posts and high over the bar, and only
    // then drops into the in-goal, so it can never read as bouncing out
    const w = Math.min(1, (u - 1) * T / 1.0)
    const rise = 1.4 * Math.sin(Math.min(1, w * 1.6) * Math.PI / 2) * (1 - w)
    return { x: tg.x + dir * 7 * w, y: tg.y - (tg.y - 35) * Math.min(1, w * 1.4), lift: Math.max(0, tg.lift * (1 - w * w * w) + rise) }
  }
  // back off the upright into the field of play, away from the posts
  const v = Math.min(1, (u - 1) * T / 0.8)
  return { x: tg.x - dir * 8 * v, y: tg.y + side * 3 * v, lift: Math.max(0, tg.lift * (1 - v) * (1 - v) + 1.2 * v * (1 - v)) }
}
