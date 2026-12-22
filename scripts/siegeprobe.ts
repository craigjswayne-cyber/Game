// ---- THE GOAL-LINE SIEGE (2.0.0, release2 goalSiege, match/siege.ts) ----
//
// Craig, 16 Dec 2026: "Goal line defence... teams are camped on their line -
// can they hold off wave after wave of attacks... outcome should be try, held
// up, knock on, put into touch if close to sideline." Truly unpredictable: the
// sides decide it, and either outcome is always possible.
//
// Plays the same step3 league fixtures (six worlds, AI clubs, every line
// written) with the switch off and on, on the same dice, and reports:
//   the sieges: per match, their phases (mean and spread), how they end
//   (try, held up, knock-on, touch, turnover, jackal penalty, penalty to the
//   attack), the try rate by the gap between the attacking pack and the
//   defence, wet against dry, and the last ten minutes of close games;
//   the results both ways: points, tries, margins, 30+ margins, the
//   favourites' win rate, draws, cards and held-ups per match.
//
// Bands (Craig's brief): evenly matched about 45 to 60% tries; strong attack
// on weak defence no more than about 80%; weak on strong no less than about
// 20%; sieges of roughly 2 to 12 phases with a tail; and the results close to
// the switch-off numbers (points about 48 to 51, favourites about 64 to 70%,
// draws about 2%).
//
// Run: VITE_RELEASE2=step3 npx vite-node scripts/siegeprobe.ts   (SIEGE_N=1200)
import { RELEASE2_PRESETS, setRelease2 } from '../src/game/release2'
import { newGame } from '../src/game/newgame'
import { simMatch } from '../src/game/matchEngine'
import { rosterOf } from '../src/game/match/selection'
import { mulberry32 } from '../src/game/rng'
import { SIEGE_TAP, type SiegeRec } from '../src/game/match/siege'
import type { Fixture, GameState, MatchEvent } from '../src/game/model'
import { buildClip, momentAt } from '../src/ui/HighlightClip'
import { defMomentAt, siegeMomentAt, isSiegePhase } from '../src/game/defmoments'
import { isHighlight, tensionAt } from '../src/game/highlights'
import { ok, done } from './lib/probe'

const N = Number(process.env.SIEGE_N) || 1200
/** another set of dice on the same fixtures (SIEGE_SALT=1, 2, ...), for a second look at the same question */
const SALT = Number(process.env.SIEGE_SALT) || 0
const WORLDS: [string, number][] = [['toulouse', 777], ['northampton', 9], ['leinster', 4242], ['crusaders', 31337], ['saracens', 11], ['munster', 23]]

function strength(g: GameState, teamId: string): number {
  const ca = rosterOf(g, teamId).map(id => g.players[id])
    .filter(p => p && !p.acad && !p.injury && !p.retiring)
    .map(p => p.ca).sort((a, b) => b - a).slice(0, 23)
  return ca.reduce((s, x) => s + x, 0) / Math.max(1, ca.length)
}
function aiLeague(g: GameState, n: number, seed: number): Fixture[] {
  const all = g.fixtures.filter(f => g.clubs[f.homeId] && g.clubs[f.awayId] && !f.stage
    && g.comps[f.compId]?.type === 'league' && f.homeId !== g.userClubId && f.awayId !== g.userClubId)
  const r = mulberry32(seed ^ 0x5eed)
  for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [all[i], all[j]] = [all[j], all[i]] }
  return all.slice(0, n)
}

interface Played { events: MatchEvent[]; homeId: string; gap: number; hs: number; as: number; ht: number; at: number; yc: number; rc: number; held: number; pens: number; sieges: SiegeRec[] }
function play(on: boolean): Played[] {
  setRelease2({ ...RELEASE2_PRESETS.step3, goalSiege: on })
  const out: Played[] = []
  for (const [club, seed] of WORLDS) {
    const g = newGame(club, 'Siege', seed)
    aiLeague(g, Math.ceil(N / WORLDS.length), seed).forEach((fx, i) => {
      const gap = strength(g, fx.homeId) - strength(g, fx.awayId)
      const sieges: SiegeRec[] = []
      SIEGE_TAP.end = rec => sieges.push(rec)
      const r = simMatch(g, fx, mulberry32(seed * 9311 + i + SALT * 7777777), true)
      SIEGE_TAP.end = undefined
      const ev: MatchEvent[] = r.events
      out.push({
        events: on ? ev : [], homeId: fx.homeId,
        gap, hs: fx.homeScore ?? 0, as: fx.awayScore ?? 0, ht: fx.homeTries ?? 0, at: fx.awayTries ?? 0,
        yc: ev.filter(e => e.type === 'YC').length, rc: ev.filter(e => e.type === 'RC').length,
        held: ev.filter(e => /^comm\.(heldUp\d|maulHeldUp|siegeHeld\d)$/.test(e.k ?? '')).length,
        pens: ev.filter(e => e.type === 'PEN' || /^comm\.(penWide|penWideNamed|penPost\d)$/.test(e.k ?? '')).length,
        sieges,
      })
    })
  }
  return out
}
function results(rows: Played[]) {
  const n = rows.length
  const fav = rows.filter(r => Math.abs(r.gap) > 1.5)
  const sum = (f: (r: Played) => number) => rows.reduce((s, r) => s + f(r), 0)
  return {
    points: sum(r => r.hs + r.as) / n,
    tries: sum(r => r.ht + r.at) / n,
    margin: sum(r => Math.abs(r.hs - r.as)) / n,
    big: rows.filter(r => Math.abs(r.hs - r.as) >= 30).length / n,
    favWin: fav.filter(r => Math.sign(r.hs - r.as) === Math.sign(r.gap)).length / Math.max(1, fav.length),
    favN: fav.length,
    draws: rows.filter(r => r.hs === r.as).length / n,
    yc: sum(r => r.yc) / n, rc: sum(r => r.rc) / n, held: sum(r => r.held) / n, kicks: sum(r => r.pens) / n,
  }
}
const pc = (x: number) => `${(x * 100).toFixed(1)}%`
const f = (b: ReturnType<typeof results>) =>
  `points ${b.points.toFixed(2)}, tries ${b.tries.toFixed(2)}, margin ${b.margin.toFixed(2)}, 30+ margins ${pc(b.big)}, favourites ${pc(b.favWin)} of ${b.favN}, draws ${pc(b.draws)}, yellows ${b.yc.toFixed(2)}, reds ${b.rc.toFixed(3)}, held up ${b.held.toFixed(2)}, penalty kicks ${b.kicks.toFixed(2)}`

const t0 = Date.now()
const off = play(false)
const on = play(true)
const bOff = results(off), bOn = results(on)
console.log(`  ${on.length} step3 league fixtures, six worlds, same dice, ${((Date.now() - t0) / 1000).toFixed(0)} s`)
console.log(`  switch off: ${f(bOff)}`)
console.log(`  switch on:  ${f(bOn)}`)
console.log(`  identical final score: ${on.filter((r, i) => r.hs === off[i].hs && r.as === off[i].as).length} of ${on.length}`)

// ---- the sieges
const all = on.flatMap(r => r.sieges)
const n = on.length
const by = (xs: SiegeRec[]) => {
  const c: Record<string, number> = { try: 0, heldup: 0, knock: 0, touch: 0, turn: 0, jackal: 0, pen: 0 }
  for (const s of xs) c[s.out]++
  return c
}
const tryRate = (xs: SiegeRec[]) => xs.length ? xs.filter(s => s.out === 'try').length / xs.length : NaN
const split = by(all)
const ph = all.map(s => s.phases).sort((a, b) => a - b)
const q = (p: number) => ph[Math.min(ph.length - 1, Math.floor(p * ph.length))]
console.log(`\n  sieges: ${all.length}, ${(all.length / n).toFixed(2)} a match (open play ${all.filter(s => s.from === 'open').length}, use it ${all.filter(s => s.from === 'useit').length}, tap ${all.filter(s => s.from === 'tap').length})`)
console.log(`  phases: mean ${(ph.reduce((a, b) => a + b, 0) / ph.length).toFixed(2)}, median ${q(0.5)}, 10th ${q(0.1)}, 90th ${q(0.9)}, 99th ${q(0.99)}, longest ${ph[ph.length - 1]}`)
const hist: Record<string, number> = {}
for (const p of ph) { const k = p >= 16 ? '16+' : p >= 13 ? '13-15' : String(p); hist[k] = (hist[k] ?? 0) + 1 }
console.log(`  phases spread: ${['2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13-15', '16+'].map(k => `${k}: ${pc((hist[k] ?? 0) / ph.length)}`).join(', ')}`)
console.log(`  how they end: ${Object.entries(split).map(([k, v]) => `${k} ${pc(v / all.length)}`).join(', ')}`)
// the pack gap, as the siege reads it (the attack's pack power and carrying
// against the defence's tackling, breakdown and pack: siege.ts, the raw log ratio)
const bands: [string, (x: number) => boolean][] = [
  ['weak attack, strong defence (x < -0.12)', x => x < -0.12],
  ['weaker (-0.12 to -0.04)', x => x >= -0.12 && x < -0.04],
  ['evenly matched (-0.04 to 0.04)', x => x >= -0.04 && x <= 0.04],
  ['stronger (0.04 to 0.12)', x => x > 0.04 && x <= 0.12],
  ['strong attack, weak defence (x > 0.12)', x => x > 0.12],
]
const xs0 = all.map(s => s.x).sort((a, b) => a - b), xq = (p: number) => xs0[Math.min(xs0.length - 1, Math.floor(p * xs0.length))]
console.log(`  the pack gap (log ratio): 5th ${xq(0.05).toFixed(3)}, 25th ${xq(0.25).toFixed(3)}, median ${xq(0.5).toFixed(3)}, 75th ${xq(0.75).toFixed(3)}, 95th ${xq(0.95).toFixed(3)}`)
console.log('  try rate by the pack gap:')
const bandRate: number[] = []
for (const [name, fn] of bands) {
  const xs = all.filter(s => fn(s.x))
  bandRate.push(tryRate(xs))
  console.log(`    ${name.padEnd(42)} ${pc(tryRate(xs)).padStart(6)} of ${xs.length}  (worked-out chance ${pc(xs.reduce((a, s) => a + s.pS, 0) / Math.max(1, xs.length))})`)
}
const ext = (lo: boolean) => all.filter(s => lo ? s.e <= -1.0 : s.e >= 1.0)
console.log(`    the biggest mismatches (edge at 1.0 or more of ${1.25}): strong ${pc(tryRate(ext(false)))} of ${ext(false).length}, weak ${pc(tryRate(ext(true)))} of ${ext(true).length}`)
const wet = all.filter(s => s.wet), dry = all.filter(s => !s.wet)
console.log(`  wet ${pc(tryRate(wet))} of ${wet.length} (knock-ons ${pc(by(wet).knock / Math.max(1, wet.length))}), dry ${pc(tryRate(dry))} of ${dry.length} (knock-ons ${pc(by(dry).knock / Math.max(1, dry.length))})`)
const late = all.filter(s => s.late)
console.log(`  last ten minutes of a close game: ${pc(tryRate(late))} of ${late.length}, phases ${(late.reduce((a, s) => a + s.phases, 0) / Math.max(1, late.length)).toFixed(2)}, penalties to the attack ${pc(by(late).pen / Math.max(1, late.length))}`)
console.log(`  resets (tap and go again inside a use-it or a tap): ${all.reduce((a, s) => a + s.resets, 0)}`)

// ---- the highlights (both pitches build their clips with buildClip; the
// ticker stops on isHighlight)
let rout = 0, routKey = 0, hKey = 0, hExt = 0, tickKey = 0, tickExt = 0, doubled = 0, attackBefore = 0, badClip = 0, ends = 0, tryClips = 0, phaseBeats = 0
const LBL = { try: 'TRY!', review: 'TMO', notry: 'NO TRY', good: 'GOOD', wide: 'WIDE', turnover: 'TURNOVER', saved: 'SAVED', heldup: 'HELD UP', touch: 'INTO TOUCH', jackal: 'PENALTY WON', siegePen: 'PENALTY', knockon: 'KNOCK-ON',
  siegeLine: (m: { n: number }) => `${m.n} phases` }
for (const m of on) {
  const ev = m.events
  for (let i = 0; i < ev.length; i++) {
    const sm = siegeMomentAt(ev, i, m.homeId)
    if (isSiegePhase(ev[i]) && momentAt(ev, i, m.homeId, 'extended')) attackBefore++
    if (!sm) continue
    if (sm.out !== 'try') ends++
    const k = momentAt(ev, i, m.homeId, 'key'), x = momentAt(ev, i, m.homeId, 'extended')
    if (sm.out !== 'try') { if (k) hKey++; if (x) hExt++ }
    // (the ticker never stops for the defence in a rout: highlights.ts)
    if (sm.out !== 'try' && tensionAt(ev, i) === 'rout') { rout++; if (k) routKey++ }
    if (sm.out !== 'try' && isHighlight(ev, i, m.homeId, 'key')) tickKey++
    if (sm.out !== 'try' && isHighlight(ev, i, m.homeId, 'extended')) tickExt++
    // no second moment for the same passage from the defence's other reads
    for (let j = Math.max(0, i - 12); j <= Math.min(ev.length - 1, i + 2); j++) if (j !== i && defMomentAt(ev, j, m.homeId) && isSiegePhase(ev[j - 1])) doubled++
    if (x) {
      const spec = buildClip(ev, i, x, m.homeId, () => undefined, { home: ['#111', '#fff'], away: ['#eee', '#000'] }, LBL, () => undefined)
      if (spec.beats.length < 2 || !spec.label || !spec.sub?.includes(`${sm.n} phases`)) badClip++
      if (sm.out === 'try') tryClips++
      phaseBeats += spec.beats.filter(b => b.line >= 0).length
    }
  }
}
console.log(`\n  highlights (siege endings that were not a try): ${(ends / n).toFixed(2)} a match; on the pitch at Key ${(hKey / n).toFixed(2)}, at Extended ${(hExt / n).toFixed(2)}; the ticker stops at Key ${(tickKey / n).toFixed(2)}, Extended ${(tickExt / n).toFixed(2)}`)
console.log(`  siege tries played as the run of phases: ${tryClips}; phases drawn per siege clip ${(phaseBeats / Math.max(1, hExt + tryClips)).toFixed(2)}`)
ok(hExt === ends && tickExt === ends - rout, 'Extended shows every siege ending on the pitch, and in the ticker unless the match is a rout')
ok(hKey > 0 && hKey < hExt && tickKey === hKey - routKey, 'Key shows the held-up ones and the stops after four or more phases, and only those')
ok(doubled === 0, `no second defence moment for the same siege (${doubled})`)
ok(attackBefore === 0, `a siege's phases are never moments of their own (${attackBefore})`)
ok(badClip === 0, `every siege clip has its run of phases, its banner and its count (${badClip} without)`)

// ---- the verdict
ok(all.length / n >= 0.5 && all.length / n <= 6, `sieges come up in a match (${(all.length / n).toFixed(2)} a match)`)
ok(bandRate[2] >= 0.43 && bandRate[2] <= 0.62, `evenly matched: about 45 to 60% end in a try (${pc(bandRate[2])})`)
ok(bandRate[4] <= 0.82, `strong attack on weak defence: no more than about 80% (${pc(bandRate[4])})`)
ok(bandRate[0] >= 0.18, `weak attack on strong defence: no less than about 20% (${pc(bandRate[0])})`)
ok(bandRate.every((x, i) => i === 0 || isNaN(x) || isNaN(bandRate[i - 1]) || x >= bandRate[i - 1] - 0.03), 'the stronger the attacking pack, the more sieges it wins')
ok(q(0.1) >= 2 && q(0.5) <= 7 && q(0.9) <= 13 && ph[ph.length - 1] >= 13, `roughly 2 to 12 phases, with a tail (10th ${q(0.1)}, median ${q(0.5)}, 90th ${q(0.9)}, longest ${ph[ph.length - 1]})`)
ok(Object.values(split).every(v => v > 0), 'every ending happens')
ok(tryRate(wet) < tryRate(dry) && by(wet).knock / Math.max(1, wet.length) > by(dry).knock / Math.max(1, dry.length), 'a wet ball knocks on more and scores less')
ok(Math.abs(bOn.points - bOff.points) <= 1.2 && bOn.points >= 47.5 && bOn.points <= 51.5, `points stay where they were (${bOn.points.toFixed(2)} against ${bOff.points.toFixed(2)})`)
ok(Math.abs(bOn.tries - bOff.tries) <= 0.2, `tries stay where they were (${bOn.tries.toFixed(2)} against ${bOff.tries.toFixed(2)})`)
ok(bOn.favWin >= 0.63 && bOn.favWin <= 0.71, `favourites win about 64 to 70% (${pc(bOn.favWin)}, off ${pc(bOff.favWin)})`)
ok(bOn.draws <= 0.035, `draws about 2% (${pc(bOn.draws)}, off ${pc(bOff.draws)})`)
ok(Math.abs(bOn.yc - bOff.yc) <= 0.25, `cards stay where they were (yellows ${bOn.yc.toFixed(2)} against ${bOff.yc.toFixed(2)})`)
done('GOAL-LINE SIEGE', 'sieges come up, either side can win one, and the results stay where they were')
