import { newGame } from '../../src/game/newgame'
import { beginMatch, playHalf } from '../../src/game/matchEngine'
import { mulberry32 } from '../../src/game/rng'
import { attacksRight, buildClip, clipLength, clipTimeline, frameAt } from '../../src/ui/HighlightClip'
const g = newGame('leicester', 'K', 3)
const fx = g.fixtures.find(f => f.homeId === g.userClubId || f.awayId === g.userClubId)!
const ctx = beginMatch(g, fx, mulberry32(7), false); playHalf(g, ctx); playHalf(g, ctx)
let n = 0
for (const e of ctx.events) {
  const s = buildClip(g, ctx, e as any) as any
  if (!s || s.kind !== 'kick' || n++ > 6) continue
  const L = clipLength(s), tl = clipTimeline(s) as any
  const end = frameAt(s, L).ball
  const lifts = [0.25, 0.5, 0.75].map(q => frameAt(s, L * q).lift.toFixed(1))
  console.log(e.type, 'good', s.kickGood, 'right', attacksRight(s), 'end', end.x.toFixed(1), end.y.toFixed(1), 'len', L.toFixed(2), 'land', tl.land?.toFixed?.(2), 'lift', lifts.join(' '))
}
