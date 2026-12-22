// ---- THE 2.0.0 SWITCHES (Craig, 14 Dec 2026: "step by step so nothing ruins the game") ----
//
// src/game/release2.ts has one switch for each part of 2.0 that 2.0.0 carries.
// With every switch off the game must be 1.9.22 to the bit; with every switch
// on it must be 2.0.0 as recorded; and a career played with them on must load
// and play on with them off, and the other way round.
//
//   1. all off: the seeded matches and careers hash exactly as main 26820ae
//      (scripts/resultsgolden-1922.json, recorded on main) and the six
//      fingerprint matches score as main's EXPECTED
//   2. all on: exactly as scripts/resultsgolden.json and fingerprint.ts EXPECTED
//   3. only the switches that touch results off (matchRules, fixStartCond,
//      fixPhilClash), and the commentary's words (commText): main again, so the
//      screens' switches cannot move a result
//   3c. step3 is full and hashes as recorded; step3raw (weatherTune off) hashes
//      as 2.0's rules did on 15 Dec, before the step 3 tuning
//   3d. step3 with the goal-line siege off (goalSiege), and the QA audit's
//      commentary words (commText), press facts (pressFacts) and simulation
//      fixes off, hashes as
//      v2.0-lite's step 3 did before the siege and the audit
//      (scripts/resultsgolden-step3-nosiege.json, recorded at f789f08)
//   4. a career played 20 weeks with everything on (postponements, a chosen
//      philosophy, a clash clock) saved, loaded with everything off and played
//      20 more; and the other way round
//
// Run: npx vite-node scripts/release2probe.ts
import { readFileSync } from 'node:fs'
import { ALL_OFF, RELEASE2_DEFAULTS, RELEASE2_PRESETS, setRelease2 } from '../src/game/release2'
import { goldenHashes } from './lib/golden'
import { EXPECTED, fingerprint } from './fingerprint'
import { newGame } from '../src/game/newgame'
import { processWeekAndAdvance } from '../src/game/season'
import { migrate } from '../src/game/save'
import { COACHING_STYLES } from '../src/game/tactics'
import type { GameState } from '../src/game/model'
import { ok, done } from './lib/probe'
import { AUDIT_SIM_OFF, RESULT_SWITCHES_16DEC_OFF } from './lib/r2sets'

/** main 26820ae's six (scripts/fingerprint.ts history, "The six before were") */
const EXPECTED_1922 = ['harlequins 29-26 northampton', 'bristol 33-28 leicester', 'gloucester 46-16 exeter',
  'bath 46-7 newcastle', 'sale 17-33 saracens', 'bristol 51-15 harlequins']
/** the six as 2.0's rules scored them before the step 3 tuning (15 Dec; fingerprint.ts history) */
const EXPECTED_STEP3RAW = ['harlequins 41-34 northampton', 'bristol 25-34 leicester', 'gloucester 46-20 exeter',
  'bath 46-7 newcastle', 'sale 16-38 saracens', 'bristol 38-27 harlequins']
/** the six as step 3 scored them without the goal-line siege (v2.0-lite f789f08, 16 Dec) */
const EXPECTED_NOSIEGE = ['harlequins 41-34 northampton', 'bristol 25-34 leicester', 'gloucester 46-20 exeter',
  'bath 46-7 newcastle', 'sale 16-38 saracens', 'bristol 38-27 harlequins']
const read = (f: string) => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8')) as Record<string, string>
const same = (a: Record<string, string>, b: Record<string, string>) => {
  const keys = Object.keys(b)
  const bad = keys.filter(k => a[k] !== b[k])
  return { ok: bad.length === 0 && Object.keys(a).length === keys.length, bad }
}

console.log('--- 1. every switch off: 1.9.22')
setRelease2(ALL_OFF)
{
  const r = same(goldenHashes(), read('./resultsgolden-1922.json'))
  ok(r.ok, `the seeded matches and careers hash as main 26820ae${r.bad.length ? ' (moved: ' + r.bad.join(', ') + ')' : ''}`)
  const fp = fingerprint()
  ok(fp.every((x, i) => x === EXPECTED_1922[i]), `the six fingerprint matches score as main (${fp.join('; ')})`)
}

console.log('\n--- 2. every switch on: 2.0.0')
setRelease2(RELEASE2_DEFAULTS)
{
  const r = same(goldenHashes(), read('./resultsgolden.json'))
  ok(r.ok, `the seeded matches and careers hash as the recorded 2.0.0 baseline${r.bad.length ? ' (moved: ' + r.bad.join(', ') + ')' : ''}`)
  const fp = fingerprint()
  ok(fp.every((x, i) => x === EXPECTED[i]), 'the six fingerprint matches score as the 2.0.0 EXPECTED')
}

console.log('\n--- 3. only the switches that touch results off')
// commText is words, not results, but the seeded matches hash their English,
// so it goes off with the result switches here (QA audit text fixes, 16 Dec):
// textblindgolden.ts holds that it moves no result
// the QA audit's simulation fixes (16 Dec) move results too, each behind its own switch
setRelease2({ ...RELEASE2_DEFAULTS, matchRules: false, fixStartCond: false, fixPhilClash: false, commText: false, ...RESULT_SWITCHES_16DEC_OFF })
{
  const r = same(goldenHashes(), read('./resultsgolden-1922.json'))
  ok(r.ok, `with the screens' switches on, results are still main's${r.bad.length ? ' (moved: ' + r.bad.join(', ') + ')' : ''}`)
}

console.log('\n--- 3b. the step presets (Craig\'s launch week, 15 Dec)')
{
  // step 2 turns on the 3D match, 1.9.21's commentary over it, the 3D grounds and the
  // facility detail, and none of them may move a result: step 2 is step 1 to the bit,
  // and without step 1's two result fixes (M8 starting condition, M2 philosophy clash)
  // both are main's
  setRelease2(RELEASE2_PRESETS.step1)
  const s1 = goldenHashes(), fp1 = fingerprint()
  setRelease2(RELEASE2_PRESETS.step2)
  const s2 = goldenHashes(), fp2 = fingerprint()
  const r = same(s2, s1)
  ok(r.ok && fp2.join() === fp1.join(), `step2 hashes and scores exactly as step1${r.bad.length ? ' (moved: ' + r.bad.join(', ') + ')' : ''}`)
  setRelease2({ ...RELEASE2_PRESETS.step2, fixStartCond: false, fixPhilClash: false })
  const m = same(goldenHashes(), read('./resultsgolden-1922.json'))
  ok(m.ok, `step2 without M8 and M2 hashes as main 26820ae${m.bad.length ? ' (moved: ' + m.bad.join(', ') + ')' : ''}`)
}

console.log('\n--- 3c. step 3: the match rules, tuned and as recorded')
{
  // step 3 is step 2 plus the match rules with their tuning (weatherTune), and
  // it is 2.0.0 as built (full): the recorded baseline. With the tuning off
  // (step3raw) the rules are 2.0's exactly as recorded on 15 Dec, before step 3
  // (scripts/resultsgolden-step3raw.json and the six it scored)
  const same3 = JSON.stringify(RELEASE2_PRESETS.step3) === JSON.stringify(RELEASE2_PRESETS.full)
  ok(same3, 'step3 is every switch on (full)')
  setRelease2(RELEASE2_PRESETS.step3)
  const r = same(goldenHashes(), read('./resultsgolden.json'))
  ok(r.ok && fingerprint().every((x, i) => x === EXPECTED[i]), `step3 hashes and scores as the recorded baseline${r.bad.length ? ' (moved: ' + r.bad.join(', ') + ')' : ''}`)
  setRelease2(RELEASE2_PRESETS.step3raw)
  const raw = same(goldenHashes(), read('./resultsgolden-step3raw.json'))
  const fpr = fingerprint()
  ok(raw.ok && fpr.every((x, i) => x === EXPECTED_STEP3RAW[i]), `step3raw (the tuning off) hashes and scores as 2.0's rules recorded on 15 Dec${raw.bad.length ? ' (moved: ' + raw.bad.join(', ') + ')' : ''} (${fpr.join('; ')})`)
}

console.log('\n--- 3d. step 3 without the goal-line siege and the audit: v2.0-lite as recorded')
{
  // the siege (goalSiege), the audit's commentary words (commText), its press
  // facts (pressFacts) and its simulation fixes (AUDIT_SIM_OFF) are the switches added to step 3 on 16 Dec
  // after v2.0-lite f789f08 recorded it: with all of them off every seeded match
  // and career hashes as f789f08 recorded them
  // (scripts/resultsgolden-step3-nosiege.json) and the six score as they did;
  // and with matchRules off the siege is nothing (3 above)
  setRelease2({ ...RELEASE2_PRESETS.step3, commText: false, ...RESULT_SWITCHES_16DEC_OFF })
  const r = same(goldenHashes(), read('./resultsgolden-step3-nosiege.json'))
  const fpn = fingerprint()
  ok(r.ok && fpn.every((x, i) => x === EXPECTED_NOSIEGE[i]), `step3 with goalSiege, commText, pressFacts and the audit's simulation fixes off hashes and scores as v2.0-lite f789f08${r.bad.length ? ' (moved: ' + r.bad.join(', ') + ')' : ''} (${fpn.join('; ')})`)
}

console.log('\n--- 4. a career crosses the switches both ways')
function play(g: GameState, weeks: number): { weeks: number; err?: string } {
  let n = 0
  try { for (; n < weeks; n++) { g.clubs[g.userClubId].boardConfidence = Math.max(g.clubs[g.userClubId].boardConfidence, 55); processWeekAndAdvance(g) } }
  catch (e) { return { weeks: n, err: (e as Error).message } }
  return { weeks: n }
}
for (const [from, to, label] of [[RELEASE2_DEFAULTS, ALL_OFF, 'on, then off'], [ALL_OFF, RELEASE2_DEFAULTS, 'off, then on']] as const) {
  setRelease2(from)
  const g = newGame('northampton', 'Switch', 6120)
  g.mgrStyle = COACHING_STYLES[1].id
  const a = play(g, 20)
  const moved = g.fixtures.filter(f => f.postponedFrom != null).length
  const saved = JSON.parse(JSON.stringify(g)) as GameState
  setRelease2(to)
  const back = migrate(saved)
  const b = play(back, 20)
  const unplayed = back.fixtures.filter(f => f.postponedFrom != null && !f.played && f.week < back.week && f.season <= back.season).length
  ok(!a.err && !b.err && a.weeks === 20 && b.weeks === 20,
    `${label}: 20 weeks, saved, loaded and 20 more${a.err || b.err ? ' THREW ' + (a.err ?? b.err) : ''} (${moved} game${moved === 1 ? '' : 's'} called off before the switch)`)
  ok(unplayed === 0, `${label}: every rearranged game was played (${unplayed} left over)`)
}
setRelease2(RELEASE2_DEFAULTS)
done('RELEASE 2 PROBE', 'every switch off is 1.9.22 to the bit, every switch on is 2.0.0, and a career crosses them both ways')
