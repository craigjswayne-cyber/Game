// ---- THE ANALYST'S ADVICE: A HINT, RIGHT AS OFTEN AS THE STAFF ARE GOOD ----
//
// Craig, 10 Dec 22:42, on the Friday of a match week: "don't give the tactical
// advice away easily. It shouldn't always be right either - more accurate per
// level for the calibre of coaching."
//
// The eve of the match and Home now show one hedged line (analyst.ts
// analystHint) instead of the full read. This probe holds three things over
// many seeded fixtures:
//
//   1. ACCURACY RISES WITH THE STAFF. The same reads, filed at three levels of
//      coaching calibre (the briefing suite and the assistant coach, the
//      game's existing analystSkill), are right more often at each step up.
//      Bands, from the mechanism the match already uses (unchanged here):
//        low  (no suite, no assistant; skill 0.30)        20% to 42%
//        mid  (suite 2, silver assistant; skill 0.52)     42% to 64%
//        top  (suite 5, gold assistant; skill 0.75)       64% to 88%
//      and never 95% or more: it is never a sure thing.
//
//   2. THE HEDGE MEANS SOMETHING. Pooled over every level, a line that says
//      "fairly sure" is right more often than one that says "a hunch", and a
//      bare club's analyst says "a hunch" most of the time.
//
//   3. THE SAME MATCH, THE SAME LINE. Two copies of a save asking about the
//      same fixture get the same words, on the Friday and on Home, and a wrong
//      read is worded exactly like a right one (the same three hedges, the
//      same units).
//
// Run: npx tsx scripts/adviceprobe.ts
import { newGame } from '../src/game/newgame'
import { analystHint, analystRead, analystSkill, hintKey, readOdds } from '../src/game/analyst'
import { lineupFor, teamUnits } from '../src/game/match/selection'
import type { GameState } from '../src/game/model'

let fails = 0
const ok = (c: boolean, m: string) => { if (!c) { fails++; console.error('FAIL: ' + m) } else console.log('ok   ' + m) }

const LEVELS = [
  { id: 'low', briefing: 0, assistant: 0, lo: 0.20, hi: 0.42 },
  { id: 'mid', briefing: 2, assistant: 2, lo: 0.42, hi: 0.64 },
  { id: 'top', briefing: 5, assistant: 3, lo: 0.64, hi: 0.88 },
] as const
const SEEDS = [11, 202, 3003, 4141, 5005, 616, 7070, 808, 9119, 1234, 4321, 2468]
const WEEKS = 15

const setLevel = (g: GameState, lv: typeof LEVELS[number]) => {
  const c = g.clubs[g.userClubId]
  c.facilities = { ...(c.facilities ?? {}), briefing: lv.briefing }
  g.staff.assistant = lv.assistant
}

const acc: Record<string, { n: number; right: number; skill: number; bands: Record<string, number> }> = {}
const byBand: Record<string, { n: number; right: number }> = { low: { n: 0, right: 0 }, mid: { n: 0, right: 0 }, high: { n: 0, right: 0 } }
const keysRight = new Set<string>(), keysWrong = new Set<string>()
const weakest = new Set<string>()
const unitsRight = new Set<string>(), unitsWrongN: Record<string, number> = {}
let stableChecked = 0, unstable = 0

for (const seed of SEEDS) {
  const base = newGame('leicester', 'Advice Probe', seed)
  const opps = Object.values(base.clubs)
    .filter(c => c.leagueId === base.clubs[base.userClubId].leagueId && c.id !== base.userClubId)
    .map(c => c.id)
  // every club in this world's true weakest unit, whoever is asking
  for (const id of Object.keys(base.clubs)) {
    const o = readOdds(base, id, teamUnits(base, lineupFor(base, id)), 101)
    weakest.add(o.sorted[0][0])
  }
  for (const lv of LEVELS) {
    const g = base
    setLevel(g, lv)
    const a = (acc[lv.id] ??= { n: 0, right: 0, skill: analystSkill(g), bands: { low: 0, mid: 0, high: 0 } })
    for (let w = 1; w <= WEEKS; w++) {
      g.week = w
      for (const opp of opps) {
        g.analyst = undefined
        const r = analystRead(g, opp)
        if (!r) continue
        const band = hintKey(r.confidence).replace('analyst.hint', '').toLowerCase()
        a.n++; if (r.right) a.right++
        a.bands[band]++
        byBand[band].n++; if (r.right) byBand[band].right++
        ;(r.right ? keysRight : keysWrong).add(hintKey(r.confidence))
        if (r.right) unitsRight.add(r.unit); else unitsWrongN[r.unit] = (unitsWrongN[r.unit] ?? 0) + 1
        // the same match asked twice, from two copies of the save
        if (w % 5 === 0 && opp === opps[0]) {
          const c1 = structuredClone(g); c1.analyst = undefined
          const c2 = structuredClone(g); c2.analyst = undefined
          const l1 = analystHint(analystRead(c1, opp)!), l2 = analystHint(analystRead(c2, opp)!)
          stableChecked++
          if (l1 !== l2 || l1 !== analystHint(r)) unstable++
        }
      }
    }
  }
}

console.log('\nAccuracy of the analyst\'s read by coaching calibre:')
for (const lv of LEVELS) {
  const a = acc[lv.id]
  const p = a.right / a.n
  console.log(`  ${lv.id.padEnd(4)} (suite ${lv.briefing}, assistant ${lv.assistant}, skill ${(a.skill * 100).toFixed(0)}%): ${(p * 100).toFixed(1)}% right over ${a.n} reads; hedges said: hunch ${a.bands.low}, think ${a.bands.mid}, fairly sure ${a.bands.high}`)
  ok(p >= lv.lo && p <= lv.hi, `${lv.id} calibre is right ${(p * 100).toFixed(1)}%, inside ${lv.lo * 100}% to ${lv.hi * 100}%`)
  ok(p < 0.95, `${lv.id} calibre is never a sure thing`)
}
const pr = (id: string) => acc[id].right / acc[id].n
ok(pr('low') < pr('mid') && pr('mid') < pr('top'), 'accuracy rises with every step up in coaching calibre')
ok(pr('top') - pr('low') >= 0.3, `the best staff are at least 30 points better than none (${((pr('top') - pr('low')) * 100).toFixed(1)})`)

console.log('\nHit rate by the hedge on the line (all levels pooled):')
for (const b of ['low', 'mid', 'high']) console.log(`  ${b.padEnd(4)} ${byBand[b].n} lines, ${byBand[b].n ? ((byBand[b].right / byBand[b].n) * 100).toFixed(1) : '-'}% right`)
const hr = (b: string) => byBand[b].right / Math.max(1, byBand[b].n)
ok(hr('high') > hr('low'), '"fairly sure" is right more often than "a hunch"')
ok(acc.low.bands.low > acc.low.n / 2, 'a bare club\'s analyst mostly calls it a hunch')

console.log('')
ok(stableChecked > 0 && unstable === 0, `the same match gives the same line every time (${stableChecked} matches asked twice from two copies)`)
ok([...keysWrong].every(k => keysRight.has(k)) && keysWrong.size === 3, 'a wrong read uses the same three hedges as a right one')
// A WRONG READ NAMES WHAT A RIGHT ONE WOULD. A side's real weakness is
// nearly always its defence or lineout, so a wrong read that named the scrum
// or the kicking game (as the old hash did, half the time) was plainly wrong.
// Now it names their next weakest, so the units it names are units that really
// are some side's weakest; one that is nobody's may still turn up, rarely.
const wrongN = Object.values(unitsWrongN).reduce((a, b) => a + b, 0)
const giveaway = Object.entries(unitsWrongN).filter(([u]) => !weakest.has(u)).reduce((a, [, n]) => a + n, 0)
console.log(`  any side's real weakest in these worlds: ${[...weakest].join(', ')}`)
console.log(`  units named: right reads ${[...unitsRight].join(', ')}; wrong reads ${Object.entries(unitsWrongN).map(([u, n]) => `${u} ${n}`).join(', ')}`)
ok(giveaway / wrongN < 0.05, `under 5% of wrong reads name a unit that is never anyone's weakest (${((giveaway / wrongN) * 100).toFixed(1)}%)`)

console.log(fails ? `\nADVICE PROBE FAILED (${fails})` : '\nADVICE PROBE PASSED')
process.exit(fails ? 1 : 0)
