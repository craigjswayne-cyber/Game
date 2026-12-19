/**
 * ---- WHAT HE IS WORTH TO THE BUYER (release2 fringePrices, transferRules.ts needFactor) ----
 *
 * Overnight test (17 Dec): "AI clubs pay £2m to £4m for 60-rated 22-year-olds.
 * Newcastle went from £1.3m to £24.9m without signing anyone." Holds, for
 * every club of the Premiership and the Top 14 as the buyer:
 *   1. a man below the buyer's 23rd best is bid at half his value, unless his
 *      potential would put him in the buyer's first fifteen (four fifths)
 *   2. a man who would make the buyer's 23 is bid as before
 *   3. with the switch off every bid is 1.9.22's
 * Measured for the notes (Newcastle listing everyone outside its best 23 and
 * accepting every bid, six seasons): sales £67.4m a season off, £55.1m on;
 * a 60-rated 22-year-old drew £2.2m to £2.7m and now £1.0m to £1.3m.
 *
 * Run: VITE_RELEASE2=step3 npx vite-node scripts/fringeprobe.ts
 */
import { newGame } from '../src/game/newgame'
import { FRINGE_BID, PROSPECT_BID, needFactor } from '../src/game/transferRules'
import { setRelease2 } from '../src/game/release2'
import type { Player } from '../src/game/model'
import { ok, done } from './lib/probe'

setRelease2({ fringePrices: true })
const g = newGame('newcastle', 'Fringe', 7070)
let n = 0, bad = ''
for (const lg of ['prem', 'top14']) for (const id of g.comps[lg]?.teamIds ?? []) {
  if (id === g.userClubId) continue
  const cas = g.clubs[id].players.map(x => g.players[x]).filter(p => p && !p.acad && !p.loanFrom).map(p => p.ca).sort((a, b) => b - a)
  if (cas.length < 23) continue
  n++
  const man = (ca: number, pa: number) => ({ ca, pa } as Player)
  const filler = needFactor(g, id, man(cas[22] - 3, cas[14] - 1))
  const prospect = needFactor(g, id, man(cas[22] - 3, cas[14] + 2))
  const squad = needFactor(g, id, man(cas[22], cas[22]))
  if (filler !== FRINGE_BID || prospect !== PROSPECT_BID || squad !== 1) bad ||= `${id}: filler ${filler}, prospect ${prospect}, squad ${squad}`
}
ok(n >= 20, `${n} buyers`)
ok(!bad, `fillers half, prospects four fifths, squad men full price${bad ? ' (' + bad + ')' : ''}`)
ok(FRINGE_BID < PROSPECT_BID && PROSPECT_BID < 1, 'the order of the prices')
setRelease2({ fringePrices: false })
const any = g.comps.prem.teamIds.find(id => id !== g.userClubId)!
ok(needFactor(g, any, { ca: 1, pa: 1 } as Player) === 1, 'with the switch off every bid is the old bid')
done('FRINGE PRICE PROBE', 'a buyer pays what a man is worth to it')
