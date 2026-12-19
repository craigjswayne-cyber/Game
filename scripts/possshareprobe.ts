/**
 * ---- THE BALL AS A SHARE A PERSON WOULD SEE (match/stats.ts possShare) ----
 *
 * Overnight test (17 Dec): "12 of 40 women's games had a side under 25% of
 * the ball, against 1 of 40 in the men's top flight." The tally behind the
 * figure is each minute's strength ratio, which grows without limit with the
 * gap between the sides. Holds:
 *   1. an even game is untouched (within a point up to 60%)
 *   2. the two shares add up to one and the curve never turns back
 *   3. nobody reads under a fifth, whatever the tally
 *   4. a dominant side flattens toward three quarters
 * Words only: textblindgolden holds that nothing in any result moved.
 * Measured for the notes (180 league games each, three seeds): PWR games with
 * a side under 25% 24 (13%) before, 3 (2%) after; the men's Premiership 2 and
 * 0.
 *
 * Run: VITE_RELEASE2=step3 npx vite-node scripts/possshareprobe.ts
 */
import { possShare } from '../src/game/match/stats'
import { setRelease2 } from '../src/game/release2'
import { ok, done } from './lib/probe'

setRelease2({ possCurve: true })

const at = (raw: number) => possShare({ home: { poss: raw }, away: { poss: 1 - raw } } as never, { poss: raw })
let mono = true, sum = true, prev = -1
for (let r = 0; r <= 1.0001; r += 0.01) {
  const v = at(Math.min(1, r))
  if (v < prev - 1e-12) mono = false
  prev = v
  if (Math.abs(v + at(1 - Math.min(1, r)) - 1) > 1e-9) sum = false
}
ok(Math.abs(at(0.5) - 0.5) < 1e-12 && Math.abs(at(0.6) - 0.6) < 0.01 && Math.abs(at(0.55) - 0.55) < 0.005, `an even game is untouched (60% reads ${(100 * at(0.6)).toFixed(1)}%)`)
ok(mono && sum, 'the shares add to one and the curve never turns back')
ok(at(0) >= 0.2 && at(1) <= 0.8, `nobody under a fifth (a tally of 0 reads ${(100 * at(0)).toFixed(1)}%)`)
ok(at(0.85) > 0.7 && at(0.85) < 0.78, `a dominant side flattens toward three quarters (85% reads ${(100 * at(0.85)).toFixed(1)}%)`)
setRelease2({ possCurve: false })
ok(Math.abs(at(0.9) - 0.9) < 1e-12, 'with the switch off the raw share, as 1.9.22')
done('POSSESSION SHARE PROBE', 'the possession figure stays in rugby\'s bounds')
