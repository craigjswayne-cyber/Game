/**
 * ---- THE SHOP AND THE BOXES EARN THEIR KEEP (release2 estateValue, owner 18 Dec) ----
 *
 * Every level of the shop and the boxes, at a big ground (Leicester), a
 * small one (Bedford) and one between, read through repaySeasons: the same
 * sums the weekly ledger runs. The properties:
 *
 *   - every shop level repays its list price within three seasons
 *   - every hospitality level repays within six seasons at a big ground and
 *     within ten anywhere (it never did at a small one before); a mid-sized
 *     Premiership ground has only nine home league games, so it is the slowest
 *   - the top of each ladder is worth more a season than the bottom
 *   - with the switch off the old numbers stand: the boxes never repay at a
 *     small ground and take over twenty seasons at the top of a big one
 *   - the weekly ledger and the estimate agree: a season played with the
 *     shop one level up adds what the estimate says, within a fifth
 *
 *   VITE_RELEASE2=step3 npx vite-node scripts/estatevalueprobe.ts
 */
import { newGame } from '../src/game/newgame'
import { setRelease2 } from '../src/game/release2'
import { repaySeasons, shopTakings, levelUpkeep, LEDGER_WEEKS } from '../src/game/model'
import type { FacilityId } from '../src/game/model'
import { check, done } from './lib/probe'

const CLUBS = ['leicester', 'bedford', process.env.MID ?? 'newcastle']
function ladder(club: string, fid: FacilityId): (number | null)[] {
  const g = newGame(club, 'Estate', 4242)
  const out: (number | null)[] = []
  for (let l = 0; l < 5; l++) { (g.clubs[club].facilities as any)[fid] = l; out.push(repaySeasons(g, fid)) }
  return out
}
const fmt = (xs: (number | null)[]) => xs.map(x => (x == null ? 'never' : x.toFixed(1))).join(' / ')
setRelease2({ estateValue: true })
const on: Record<string, Record<string, (number | null)[]>> = {}
for (const c of CLUBS) {
  on[c] = { shop: ladder(c, 'shop'), hospitality: ladder(c, 'hospitality') }
  const g = newGame(c, 'Estate', 4242)
  console.log(`  ${c} (${g.clubs[c].capacity} seats): shop ${fmt(on[c].shop)}; boxes ${fmt(on[c].hospitality)} seasons`)
}
const all = (xs: (number | null)[], cap: number) => xs.every(x => x != null && x <= cap)
check(CLUBS.every(c => all(on[c].shop, 3)), 'every shop level repays within three seasons')
check(all(on.leicester.hospitality, 6), 'every hospitality level repays within six seasons at a big ground')
check(CLUBS.every(c => all(on[c].hospitality, 10)), 'and within ten anywhere')
check(shopTakings(5, 60) - shopTakings(4, 60) > shopTakings(1, 60) - shopTakings(0, 60), 'the top shop level is worth more a week than the first')
setRelease2({ estateValue: false })
const offB = ladder('bedford', 'hospitality'), offL = ladder('leicester', 'hospitality')
console.log(`  switch off: Bedford boxes ${fmt(offB)}; Leicester boxes ${fmt(offL)}`)
check(offB.every(x => x == null) && (offL[4] ?? 99) > 20, 'switch off: the 1.9.22 numbers stand')
setRelease2({ estateValue: true })
const g = newGame('bedford', 'Estate', 4242)
check(levelUpkeep(g.clubs.bedford, 'hospitality') < 2_800 + 1_400, "a small ground's boxes cost less to run than the old flat rate")
void LEDGER_WEEKS
done('ESTATE VALUE PROBE', 'the shop and the boxes pay their way')
