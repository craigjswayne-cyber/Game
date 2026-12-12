/**
 * ---- FAVOURITES WIN AS OFTEN AS IN REAL RUGBY (1.9.21, owner 11 Dec 23:35) ----
 *
 * The measurement: AI league matches over four new worlds (neither side the
 * manager's), each side's strength the average current ability of its best
 * 23 fit seniors, read just before the match. On 1.9.21 before this change,
 * 1,000 matches: the side stronger by more than 1.5 won only 63.6%, a home
 * side clearly stronger (gap over 4) 72%, an away side clearly stronger only
 * 62%, and even matchups went 57% to the home side.
 *
 * Real rugby: betting favourites win about 75% (URC 74.8% in 2016-17, 75.7%
 * in 2017-18, olbg.com). The targets asserted here: favourites (gap over 1.5)
 * 72 to 75%, clear mismatches (gap over 4) 80 to 85% at home and 72 to 78%
 * away, even matchups (gap 1.5 or under) near 55 to 58% home. Each band is
 * widened by the sample's own noise (one standard error, two in the quick
 * run), so a smaller sample cannot fail on dice alone. Upsets must still happen: the favourite loses at
 * least one match in seven.
 *
 * Also reported, not asserted beyond sense: the margins (shares within 7,
 * 8-14, 15-28, 29 and over; real top-flight rugby has about a third within 7)
 * and blowouts (over 40), and one fixture replayed 60 times: the spread of
 * its margin, which must stay wide (sd over 12) or the dice are gone.
 *
 *   npx vite-node scripts/favprobe.ts      (PROBE_QUICK=1: 300 matches; else 1,000)
 */
import { newGame } from '../src/game/newgame'
import { simMatch } from '../src/game/matchEngine'
import { rosterOf } from '../src/game/match/selection'
import { mulberry32 } from '../src/game/rng'
import type { Fixture, GameState } from '../src/game/model'
import { check, done, ok } from './lib/probe'

const N = Number(process.env.FAV_N) || (process.env.PROBE_QUICK ? 300 : 1000)
const WORLDS: [string, number][] = [['toulouse', 777], ['northampton', 9], ['leinster', 4242], ['crusaders', 31337]]

/** the average current ability of a club's best 23 fit seniors */
function strength(g: GameState, teamId: string): number {
  const ca = rosterOf(g, teamId).map(id => g.players[id])
    .filter(p => p && !p.acad && !p.injury && !p.retiring)
    .map(p => p.ca).sort((a, b) => b - a).slice(0, 23)
  return ca.reduce((s, x) => s + x, 0) / Math.max(1, ca.length)
}

/** league fixtures between two AI clubs, spread over the season on a fixed shuffle */
function aiLeague(g: GameState, n: number, seed: number): Fixture[] {
  const all = g.fixtures.filter(f => g.clubs[f.homeId] && g.clubs[f.awayId] && !f.stage
    && g.comps[f.compId]?.type === 'league' && f.homeId !== g.userClubId && f.awayId !== g.userClubId)
  const r = mulberry32(seed ^ 0x5eed)
  for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [all[i], all[j]] = [all[j], all[i]] }
  return all.slice(0, n)
}

type Row = { gap: number; margin: number } // gap and margin both home minus away
const rows: Row[] = []
let replay: { label: string; margins: number[] } | null = null

for (const [club, seed] of WORLDS) {
  const g = newGame(club, 'Fav', seed)
  const fxs = aiLeague(g, Math.ceil(N / WORLDS.length), seed)
  // THE SAME FIXTURE, 60 TIMES: the first fixture of the first world, each
  // replay on a copy of the untouched world with its own dice
  if (!replay) {
    const base = structuredClone(g)
    const fx0 = fxs[0]
    const margins: number[] = []
    for (let i = 0; i < 60; i++) {
      const w = structuredClone(base)
      const fx = w.fixtures.find(f => f.id === fx0.id)!
      simMatch(w, fx, mulberry32(seed * 7919 + i), false)
      margins.push(fx.homeScore - fx.awayScore)
    }
    const gap = strength(base, fx0.homeId) - strength(base, fx0.awayId)
    replay = { label: `${fx0.homeId} v ${fx0.awayId} (gap ${gap >= 0 ? '+' : ''}${gap.toFixed(1)})`, margins }
  }
  fxs.forEach((fx, i) => {
    const gap = strength(g, fx.homeId) - strength(g, fx.awayId)
    simMatch(g, fx, mulberry32(seed * 9311 + i), false)
    rows.push({ gap, margin: fx.homeScore - fx.awayScore })
  })
}

const pct = (x: number) => `${(x * 100).toFixed(1)}%`
/** the favourite's win rate in a set of rows (the favourite is the side the gap names) */
function favRate(rs: Row[]): number {
  return rs.filter(r => Math.sign(r.margin) === Math.sign(r.gap)).length / Math.max(1, rs.length)
}
const se = (p: number, n: number) => Math.sqrt(p * (1 - p) / Math.max(1, n))

const fav = rows.filter(r => Math.abs(r.gap) > 1.5)
const homeClear = rows.filter(r => r.gap > 4)
const awayClear = rows.filter(r => r.gap < -4)
const even = rows.filter(r => Math.abs(r.gap) <= 1.5)
const homeEven = even.filter(r => r.margin > 0).length / Math.max(1, even.length)
const favW = favRate(fav), hcW = favRate(homeClear), acW = favRate(awayClear)
const draws = rows.filter(r => r.margin === 0).length / rows.length

const abs = rows.map(r => Math.abs(r.margin))
const share = (lo: number, hi: number) => abs.filter(m => m >= lo && m <= hi).length / abs.length
const m7 = share(0, 7), m14 = share(8, 14), m28 = share(15, 28), m29 = share(29, 999)
const blow = abs.filter(m => m > 40).length / abs.length

console.log(`  ${rows.length} AI league matches, four worlds`)
console.log(`  favourites (gap > 1.5)       ${pct(favW)}  of ${fav.length}`)
console.log(`  home clearly stronger (> 4)  ${pct(hcW)}  of ${homeClear.length}`)
console.log(`  away clearly stronger (> 4)  ${pct(acW)}  of ${awayClear.length}`)
console.log(`  even (gap <= 1.5), home wins ${pct(homeEven)}  of ${even.length}`)
console.log(`  upsets (favourite beaten)    ${pct(fav.filter(r => Math.sign(r.margin) === -Math.sign(r.gap)).length / Math.max(1, fav.length))}`)
console.log(`  margins: <=7 ${pct(m7)}, 8-14 ${pct(m14)}, 15-28 ${pct(m28)}, 29+ ${pct(m29)}; over 40 ${pct(blow)}; draws ${pct(draws)}`)
// by how far apart the two sides are: the favourite's win rate, its average
// margin and the share of routs, so a change can be read where it acts
for (const [lo, hi] of [[0, 1.5], [1.5, 4], [4, 8], [8, 99]] as const) {
  const b = rows.filter(r => Math.abs(r.gap) > lo && Math.abs(r.gap) <= hi)
  if (!b.length) continue
  const fm = b.reduce((s, r) => s + r.margin * (r.gap >= 0 ? 1 : -1), 0) / b.length
  console.log(`    gap ${String(lo).padStart(3)}-${String(hi).padEnd(3)} ${String(b.length).padStart(4)} matches: favourite ${pct(favRate(b))}, ` +
    `margin ${fm >= 0 ? '+' : ''}${fm.toFixed(1)}, over 40 ${pct(b.filter(r => Math.abs(r.margin) > 40).length / b.length)}`)
}
const rm = replay!.margins
const mean = rm.reduce((s, x) => s + x, 0) / rm.length
const sd = Math.sqrt(rm.reduce((s, x) => s + (x - mean) ** 2, 0) / rm.length)
const homeWinsReplay = rm.filter(m => m > 0).length
console.log(`  one fixture 60 times: ${replay!.label}: margin mean ${mean.toFixed(1)}, sd ${sd.toFixed(1)}, ` +
  `range ${Math.min(...rm)} to ${Math.max(...rm)}, home won ${homeWinsReplay} of 60\n`)

// the bands, widened by K standard errors of each subset's own sample
const K = process.env.PROBE_QUICK ? 2 : 1
const band = (p: number, n: number, lo: number, hi: number) => p >= lo - K * se(p, n) && p <= hi + K * se(p, n)
check(band(favW, fav.length, 0.72, 0.75), `favourites win about as often as real betting favourites (${pct(favW)}, band 72-75%)`)
check(band(hcW, homeClear.length, 0.80, 0.85), `a clearly stronger side wins at home 80-85% (${pct(hcW)})`)
check(band(acW, awayClear.length, 0.72, 0.78), `a clearly stronger side wins away 72-78% (${pct(acW)})`)
check(band(homeEven, even.length, 0.55, 0.58), `an even match still leans to the home side, 55-58% (${pct(homeEven)})`)
ok(favW <= 6 / 7, `upsets still happen: the favourite loses at least one in seven (${pct(1 - favW)} not won)`)
// at least 18% within 7 (sample noise allowed for): this pool is every AI league in four worlds,
// lower tiers and mismatches included, and read 23-25% before the change
// (real top-flight rugby about a third); it reads about 22% after
ok(m7 >= 0.18, `close games stay common: at least 18% within 7 (${pct(m7)})`)
ok(blow < 0.11, `blowouts stay the exception (${pct(blow)}, ceiling 11%)`)
ok(sd > 12 && homeWinsReplay > 0 && homeWinsReplay < 60, `the same fixture replayed still swings (sd ${sd.toFixed(1)}, ${homeWinsReplay} of 60 to the home side)`)

done('FAVOURITES PROBE', 'favourites win about as often as in real rugby, and upsets still happen')
