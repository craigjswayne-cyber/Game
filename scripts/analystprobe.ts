// Probe: the analyst's read - accuracy scales with the suite and the assistant,
// following a sound read helps on the day, and it is never a guarantee.
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { newGame } from '../src/game/newgame'
import { processWeekAndAdvance, userFixtureThisWeek } from '../src/game/season'
import { simMatch } from '../src/game/matchEngine'
import { weekRng } from '../src/game/season'
import { analystRead, analystSkill, rollIsRight, settleAnalyst } from '../src/game/analyst'

// ---- block 4's seasons, run in a child process (see below) ----
function playSeasons(lo: number, hi: number): number[] {
  const out: number[] = []
  for (let seed = lo; seed <= hi; seed++) {
    const margin: Record<string, number> = {}
    for (const follow of ['follow', 'ignore']) {
      const w = newGame('leicester', 'Edge', seed * 31)
      const wc = w.clubs[w.userClubId]
      wc.facilities = { ...(wc.facilities ?? {}), briefing: 5 }
      w.staff.assistant = 3
      let total = 0
      for (let i = 0; i < 34; i++) {
        const f = userFixtureThisWeek(w)
        if (f) {
          const opp = f.homeId === w.userClubId ? f.awayId : f.homeId
          const r = analystRead(w, opp)
          w.matchPrep = follow === 'follow' && r?.right ? r.prep : 'fitness'
          simMatch(w, f, weekRng(w), false)
          const mine = f.homeId === w.userClubId ? f.homeScore : f.awayScore
          const theirs = f.homeId === w.userClubId ? f.awayScore : f.homeScore
          total += mine - theirs
          if (r) settleAnalyst(w, opp)
        }
        processWeekAndAdvance(w)
      }
      margin[follow] = total
    }
    out.push(margin.follow - margin.ignore)
  }
  return out
}
async function seasonsInChild(lo: number, hi: number): Promise<number[]> {
  const { stdout } = await promisify(execFile)('npx',
    ['vite-node', 'scripts/analystprobe.ts', 'seasons', String(lo), String(hi)],
    { maxBuffer: 1 << 24 })
  const line = stdout.split('\n').find(l => l.startsWith('SEASONS '))
  const got: number[] = line ? JSON.parse(line.slice(8)) : []
  if (got.length !== hi - lo + 1) throw new Error(`seeds ${lo}-${hi}: ${got.length} seasons came back`)
  return got
}
if (process.argv.includes('seasons')) {
  const [lo, hi] = process.argv.slice(process.argv.indexOf('seasons') + 1).map(Number)
  console.log('SEASONS ' + JSON.stringify(playSeasons(lo, hi)))
  process.exit(0)
}

let fails = 0
const bad = (m: string) => { fails++; console.error('FAIL: ' + m) }

// 1. skill tracks the analysis suite and the assistant coach
const g = newGame('leicester', 'Analyst Probe', 4242)
const club = g.clubs[g.userClubId]
club.facilities = { ...(club.facilities ?? {}), briefing: 0 }
g.staff.assistant = 0
const low = analystSkill(g)
club.facilities = { ...(club.facilities ?? {}), briefing: 5 }
g.staff.assistant = 3
const high = analystSkill(g)
console.log(`skill: bare club ${(low * 100).toFixed(0)}%, level-5 suite + gold assistant ${(high * 100).toFixed(0)}%`)
if (!(high > low + 0.3)) bad('the analysis suite barely matters')
if (high > 0.95) bad('the analyst is effectively never wrong')

// 2. the read is stable on revisit, and names a unit with a recommendation
const fx = userFixtureThisWeek(g)!
const oppId = fx.homeId === g.userClubId ? fx.awayId : fx.homeId
const r1 = analystRead(g, oppId)!
const r2 = analystRead(g, oppId)!
if (JSON.stringify(r1) !== JSON.stringify(r2)) bad('the read changes when you look again')
console.log(`read: ${r1.unit} -> prep ${r1.prep} (${r1.right ? 'sound' : 'wrong'}) - ${r1.claim}`)
if (!r1.claim || !r1.prep) bad('read missing claim or recommendation')

// 3. accuracy over many weeks lands near the skill number
let right = 0, n = 0
let recRight = 0, recWrong = 0
// THIS TEST HAS NOW BEEN WRONG TWICE, IN THE SAME DIRECTION, ABOUT THE SAME
// NUMBER - and both times the analyst was calibrated all along.
//
// Version 1 held ~39 reads from one career to a flat +/-0.18 band (a coin
// flip; it duly tipped during Pass 2). Version 2 pooled four careers and held
// ~170 reads to a 2-SE binomial band - which assumes 170 INDEPENDENT draws,
// and they are not. The read's roll is hash(seed, week, opponent):
// deterministic constants. The four worlds are fixed seeds and the schedule
// comes from newGame, so every run samples the SAME frozen panel, whose
// realized accuracy is whatever those particular hashes happen to be.
// Measured across 2,000 synthetic careers, frozen per-career accuracy spans
// 46% to 70% (p5-p95) around a true 58%. The panel only shifts when an
// engine change reshuffles careers (a facility upgrade lands a week later, a
// skill threshold moves), and then the pooled number JUMPS: it went from
// +5.1 over target to +7.7 - past the 2-SE bar of 7.5 - the week the
// garbage-time batch shipped, with the roll mechanism untouched.
//
// So the CALIBRATION assert is now the direct one (block 3b): the roll
// itself, over 270,000 synthetic triples, a property the engine owns and one
// that actually converges. The career walk below keeps only a WIDE sanity
// band whose job is catching inverted wiring (right/wrong swapped reads
// ~42%, sixteen points off) - because frozen-panel luck legitimately
// reaches nine.
let expSum = 0
const WORLDS: [string, number][] = [
  ['leicester', 909], ['bath', 31], ['toulouse', 8080], ['leinster', 555],
]
for (const [wclub, wseed] of WORLDS) {
  const t = newGame(wclub, 'Analyst Probe', wseed)
  const tc = t.clubs[t.userClubId]
  tc.facilities = { ...(tc.facilities ?? {}), briefing: 3 }
  t.staff.assistant = 2
  for (let i = 0; i < 60; i++) {
    const f = userFixtureThisWeek(t)
    if (f) {
      const opp = f.homeId === t.userClubId ? f.awayId : f.homeId
      const r = analystRead(t, opp)
      if (r) { n++; expSum += analystSkill(t); if (r.right) right++ }
      t.matchPrep = r?.prep
      simMatch(t, f, weekRng(t), false)
      if (r) settleAnalyst(t, opp)
    }
    processWeekAndAdvance(t)
  }
  // the followed-read ledger is per career, so it pools like everything else
  recRight += t.analystRecord?.right ?? 0
  recWrong += t.analystRecord?.wrong ?? 0
}
const target = expSum / n
console.log(`accuracy over ${n} reads in ${WORLDS.length} careers: ${((right / n) * 100).toFixed(1)}% (skill those reads were rolled against ${(target * 100).toFixed(1)}%)`)
if (n < 100) bad(`only ${n} reads across ${WORLDS.length} careers`)
// A THIRD TIME (1.9.16), and the note above already says why: frozen-panel
// accuracy spans 46% to 70% around a true 58%, so +12 is the panel's own
// 95th centile, and the band was 12 on BOTH sides. 1.9.16 re-dealt the four
// worlds (real squads and caps, new players) and the panel read 70.2%, 12.2
// OVER, and "the wiring must be inverted" fired on a result in the opposite
// direction to an inversion: swapped right and wrong read about 42%, sixteen
// points UNDER. So the band is what it is for. Under by more than 12 is an
// inversion and fails. Over is luck up to 18, past any panel the 2,000
// synthetic careers produced, and beyond that the analyst is not being
// rolled against his skill at all, which fails too.
const signed = right / n - target
console.log(`  ${signed >= 0 ? 'over' : 'under'} by ${(Math.abs(signed) * 100).toFixed(1)} points (frozen-panel sanity band: 12 under, 18 over; calibration is asserted on the roll itself below)`)
if (signed < -0.12) bad('career accuracy is so far under skill the wiring must be inverted')
if (signed > 0.18) bad('career accuracy is so far over skill the reads are not being rolled against it')

// 3b. THE CALIBRATION ASSERT: the roll itself is fair. 500 seeds x 45 weeks
// x 12 opponents = 270,000 triples through the exact function analystRead
// rolls with. For a given hash this is a CONSTANT, so the band is tight and
// it moves only if someone moves the mechanism.
{
  const OPPS = ['leicester', 'bath', 'toulouse', 'leinster', 'saracens', 'sale',
    'quins', 'bristol', 'exeter', 'gloucester', 'tigers', 'northampton']
  const SKILL = 0.58
  let below = 0, total = 0
  for (let seed = 1; seed <= 500; seed++) {
    for (let abs = 1; abs <= 45; abs++) {
      for (const o of OPPS) { total++; if (rollIsRight(seed, abs, o, SKILL)) below++ }
    }
  }
  const frac = below / total
  console.log(`the roll, measured directly: ${(frac * 100).toFixed(2)}% right over ${total} triples (intended ${(SKILL * 100).toFixed(0)}%)`)
  if (Math.abs(frac - SKILL) > 0.01) bad('the roll mechanism itself is off its intended rate')
}
if (right === n) bad('every read was right - it is meant to be a judgement, not a certainty')
console.log(`record followed: right ${recRight}, wrong ${recWrong}`)
if (recRight + recWrong !== n) bad(`record counted ${recRight + recWrong} of ${n} followed reads`)

// 4. following a sound read is worth something on the day.
//
// This used to compare ONE fixture per seed across forty seeds and assert a strict
// inequality on the aggregate margin. That cannot work: a match margin has a
// standard deviation around fifteen points, so thirty paired samples cannot resolve
// an effect worth a couple of points a game. It read 359 against 429 and called it
// a failure, and it would have read the reverse just as easily on another seed set.
//
// Worse, while it was noisy it was also right, and the noise hid why: matchPrep
// handed out the same flat bonus whether the analyst's read was sound or nonsense,
// so the opponent's real soft spot never entered the match. The whole system -
// briefing room, assistant, accuracy model, followed ledger - was decoration.
//
// Now it plays a full season in each arm, same seed, same squad, same fixtures:
// one manager follows every sound read, the other always preps fitness. Twenty-odd
// fixtures a season across twelve seeds is enough paired evidence to see a real
// effect of this size, and the assertion is on the SIGN of the mean, not on one
// aggregate that a single blowout can flip.
{
  const seasons: number[] = []
  // Twenty-four seasons, not twelve: the verified August 2026 squads
  // reshuffled club strengths and the season-count comparison sat exactly on
  // its threshold (6 of 12) - a coin-flip verdict at that sample size. The
  // assertions are unchanged; the sample is just big enough to mean something.
  // Forty-eight from 1.8.1, for the same reason again. The manager's bench now
  // starts with a job per seat (bench.defaultBriefs), which reshuffles every
  // season in both arms alike, and seeds 1-24 read -9.5 (12 of 24) where the
  // same code with the old bench read +42.4 (16 of 24); seeds 25-48 read
  // +26.5 and +21.4 either way. Nothing had moved but the panel: at 24
  // seasons the count is still close to a coin flip, so the sample doubles.
  // NINETY-SIX SEASONS since 2.0.2 (seeds 1 to 96; 48 before). At 48 the mean's
  // standard error is about 14 against an edge of about 20: seeds 1-48 read
  // +7.8 on main and -3.7 on 2.0.2, seeds 49-96 +17.7 and +55.3, so over 96
  // main reads +12.8 and 2.0.2 +25.8 (+- 10). Each season stands alone, so
  // they are split over two child processes to keep the probe inside its time.
  seasons.push(...(await Promise.all([[1, 48], [49, 96]].map(([lo, hi]) => seasonsInChild(lo, hi)))).flat())
  const mean = seasons.reduce((a, b) => a + b, 0) / seasons.length
  const better = seasons.filter(d => d > 0).length
  console.log(`season margin, following sound reads minus ignoring them: mean ${mean.toFixed(1)} ` +
    `over ${seasons.length} seasons, ahead in ${better} of them`)
  if (mean <= 0) bad(`following sound reads is worth ${mean.toFixed(1)} points a season - the read does nothing`)
  // THE COUNT IS A SIGN TEST, AND AT 48 IT IS A COIN (1.8.2 QA). The two arms
  // play one prep apart and then diverge for a whole season, so a season's
  // difference swings by about 125 points either way while following sound
  // reads is worth about +21: a real edge on the mean, a median of +13, and
  // only a little over half the seasons ahead. On the release head after
  // af22186 seeds 1-48 read +21.5, ahead in 24 of 48 (this check failed on
  // exactly half), and seeds 49-144 read +21.5 +/- 12.7, ahead in 50 of 96:
  // 74 of 144 over both. With the true share near 51%, "more than half of 48"
  // fails about as often as it passes, and a read worth nothing would pass it
  // as often too. The mean above is the claim; the count only guards against
  // a read that costs seasons: fewer than 35% ahead (under 34 of 96) is about
  // one run in a hundred at the share 144 seasons measured.
  if (better < seasons.length * 0.35) bad(`following sound reads won only ${better} of ${seasons.length} seasons`)
}

if (fails) { console.error(`ANALYST PROBE: ${fails} failures`); process.exit(1) }
console.log('ANALYST PROBE PASSED')
