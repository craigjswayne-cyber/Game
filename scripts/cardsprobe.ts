/**
 * ---- CARDS: HOW OFTEN, WHAT FOR, AND WHAT THEY COST (1.9.21) ----
 *
 * Feedback of 8 Dec 2026, a French player at Bayonne, three points of it:
 *   "There are no red cards." 1.9.20 gave 0.058 a match over 400 matches,
 *     none from the TMO; the Top 14 of 2026-27 gave 8 reds (and 6
 *     twenty-minute reds) in its first 77 matches (lnr.fr), about 0.10.
 *     The TMO's share of red verdicts moved from 5% to 24% (incidents.ts).
 *   "Cards have no reason ... sometimes there's no link to what's
 *     happening." The discipline roll's card had a bare line, one time in six
 *     with no reason at all, and its red never had one (discipline.ts
 *     cardCause).
 *   "You're always 15 even with a card." The engine did play a man short;
 *     the pitch drew fifteen and nothing said when he came back. Measured
 *     here: a side scores more a minute while the other side is short.
 *
 * Every card in a watched match must come with the line that says what
 * happened, and the reds must land near the real game's rate.
 *
 *   npx vite-node scripts/cardsprobe.ts      (PROBE_QUICK=1: 200 matches; else 1,000)
 */
import { newGame } from '../src/game/newgame'
import { simMatch } from '../src/game/matchEngine'
import { mulberry32 } from '../src/game/rng'
import type { MatchEvent } from '../src/game/model'
import { check, done, ok } from './lib/probe'

const N = process.env.PROBE_QUICK ? 200 : 1000
const WORLDS: [string, number][] = [['bayonne', 11], ['toulouse', 22], ['leicester', 33], ['leinster', 44], ['northampton', 55]]

/** the card lines, and the line that must come before each (within three) */
const CAUSE: Record<string, RegExp | null> = {
  'comm.ycHigh': /^comm\.ycWhy_high$/, 'comm.ycShoulder': /^comm\.ycWhy_shoulder$/, 'comm.ycTrip': /^comm\.ycWhy_trip$/,
  'comm.ycKnockOn': /^comm\.ycWhy_knockOn$/, 'comm.ycOffsideRepeat': /^comm\.ycWhy_offside$/,
  'comm.ycRuck': /^comm\.ycWhy_ruck$/, 'comm.ycLate': /^comm\.ycWhy_late$/,
  'comm.rcHead': /^comm\.rcWhy_head$/, 'comm.rcTip': /^comm\.rcWhy_tip$/, 'comm.rcStamp': /^comm\.rcWhy_stamp$/, 'comm.rcPunch': /^comm\.rcWhy_punch$/,
  'comm.ycProfFoul': /^comm\.cyn_/, 'comm.ycPenTry': /^comm\.cyn_/,
  'comm.ycTmo': /^comm\.tmoFoul_/, 'comm.ycBallOnGround': /^comm\.tmoFoul_ballOnGround$/, 'comm.rcTmo': /^comm\.tmoFoul_/,
  'comm.ycScuffle': /^comm\.scufflePen$/,
  'comm.ycBustUp': /^comm\.bustUp\d$/, 'comm.ycBustUpToo': /^comm\.(bustUp\d|ycBustUp|rcBustUp)$/, 'comm.rcBustUp': /^comm\.bustUp\d$/,
  'comm.secondYellow': /^comm\.(ycWhy_|tmoFoul_|scufflePen|bustUp\d|cyn_)/,
  // the repeated-penalty bin names its own reason: the count, after the warnings
  'comm.ycRepeated': null,
}

let n = 0, yc = 0, rc = 0, bustReds = 0, uncaused = 0, unknown = 0, early = 0, back = 0
const keys: Record<string, number> = {}
let shortPts = 0, shortMin = 0, evenPts = 0, evenMin = 0
/** each sin bin of ten minutes served inside the 80: points for the fifteen minus points for the fourteen */
const binDiff: number[] = []
const bad: string[] = []
for (const [club, seed] of WORLDS) {
  const g = newGame(club, 'Cards', seed)
  const fxs = g.fixtures.filter(f => g.clubs[f.homeId] && g.clubs[f.awayId] && !f.stage && f.compId !== 'fr').slice(0, Math.ceil(N / WORLDS.length))
  fxs.forEach((fx, i) => {
    const ev: MatchEvent[] = simMatch(g, fx, mulberry32(seed * 7777 + i), true).events
    n++
    ev.forEach((e, j) => {
      if (e.type !== 'YC' && e.type !== 'RC') return
      if (e.type === 'YC') yc++; else rc++
      const k = e.k ?? ''
      keys[k] = (keys[k] ?? 0) + 1
      if (k === 'comm.rcBustUp') bustReds++
      if (!(k in CAUSE)) { unknown++; if (bad.length < 5) bad.push(`unknown card line ${k}`); return }
      const need = CAUSE[k]
      // the three lines before it, not counting the front-row cover a card
      // to a prop or hooker brings on (a bust-up's second yellow can follow
      // the first man's cover line, which said nothing about the fight)
      const before = ev.slice(0, j).filter(x => x.k !== 'comm.frontRowBinCover').slice(-3)
      if (need && !before.some(x => need.test(x.k ?? ''))) {
        uncaused++
        if (bad.length < 5) bad.push(`${k} at ${e.min}' after ${before.map(x => x.k).join(', ')}`)
      }
      // a yellow shown before the hour, its man back on the ticker
      if (e.type === 'YC' && k !== 'comm.secondYellow' && e.min <= 60) {
        early++
        if (ev.slice(j + 1).some(x => (x.k === 'comm.binBack' || x.k === 'comm.frontRowBinBack') && x.playerId === e.playerId)) back++
      }
    })
    // THE SIN BIN'S PRICE (1.9.21, 12 Dec): the points difference over the ten
    // minutes, the fifteen's points less the fourteen's. A plain yellow only
    // (a second yellow is a red), shown by the 70th minute so the ten are played
    const scoreAt = (m: number): [number, number] => {
      let h = 0, a = 0
      for (const e of ev) { if (e.min > m) break; h = e.homeScore; a = e.awayScore }
      return [h, a]
    }
    for (const e of ev) {
      if (e.type !== 'YC' || e.k === 'comm.secondYellow' || e.min > 70) continue
      const [h0, a0] = scoreAt(e.min), [h1, a1] = scoreAt(e.min + 10)
      const carded = e.teamId === fx.homeId
      binDiff.push(carded ? (a1 - a0) - (h1 - h0) : (h1 - h0) - (a1 - a0))
    }
    // points a minute for each side, with the other side short or not
    for (const home of [true, false]) {
      const them = home ? fx.awayId : fx.homeId
      const cards = ev.filter(e => e.teamId === them && (e.type === 'YC' || e.type === 'RC'))
      const shortAt = (m: number) => cards.some(c => (c.type === 'RC' || c.k === 'comm.secondYellow' ? c.min < m : c.min < m && m <= c.min + 10))
      let s = 0, j = 0, prev = 0
      for (let m = 1; m <= 80; m++) {
        while (j < ev.length && ev[j].min <= m) { s = home ? ev[j].homeScore : ev[j].awayScore; j++ }
        const d = s - prev; prev = s
        if (shortAt(m)) { shortPts += d; shortMin++ } else { evenPts += d; evenMin++ }
      }
    }
  })
}

const short = shortPts / Math.max(1, shortMin), even = evenPts / Math.max(1, evenMin)
console.log(`${n} matches: ${(yc / n).toFixed(2)} yellows and ${(rc / n).toFixed(3)} reds a match (${bustReds} from a derby bust-up)`)
console.log('card lines:', Object.entries(keys).sort((a, b) => b[1] - a[1]).map(([k, c]) => `${k.replace('comm.', '')} ${c}`).join(', '))
console.log(`points a minute against a side a man short ${short.toFixed(3)}, at even numbers ${even.toFixed(3)} (x${(short / even).toFixed(2)})`)
const binMean = binDiff.reduce((t, x) => t + x, 0) / Math.max(1, binDiff.length)
console.log(`a sin bin, ten minutes: the fifteen outscore the fourteen by ${binMean.toFixed(2)} points on average (${binDiff.length} bins; real game about 3.5 in the Premiership, 2.5 in Tests, 4.6 in Super Rugby)`)
console.log(`yellows before the hour with the man back on the ticker: ${back} of ${early}`)

ok(n >= N * 0.95, `played the sample (${n})`)
ok(rc / n >= 0.07 && rc / n <= 0.14, `red cards near the real game's rate (${(rc / n).toFixed(3)} a match, about 0.10 in the Top 14)`)
ok(yc / n >= 1.0 && yc / n <= 2.4, `yellow cards where they were (${(yc / n).toFixed(2)} a match)`)
check(unknown === 0, `every card line is a known one (${unknown} not)`, () => bad.join('\n'))
check(uncaused === 0, `no card without the line that says what happened (${uncaused} without)`, () => bad.join('\n'))
ok(!keys['comm.yellowCard'] && !keys['comm.redCard'], 'no bare card line in a watched match')
ok(short / even >= 1.15, `a side scores more a minute while the other is a man short (x${(short / even).toFixed(2)})`)
// 1.9.21 (12 Dec): the bin's ten minutes cost the fourteen about what they
// cost in the real game, 3 to 4 points on average (Rugby World: Premiership
// about 3.5, Super Rugby 4.6, Tests about 2.5); the band allows the sample's noise
ok(binMean >= (process.env.PROBE_QUICK ? 2.3 : 2.7) && binMean <= (process.env.PROBE_QUICK ? 4.7 : 4.3), `a sin bin costs the fourteen about 3 to 4 points (${binMean.toFixed(2)})`)
ok(back >= early * 0.8, `the man coming back from the bin is said (${back} of ${early})`)
done('CARDS PROBE', 'cards at a real rate, every one with its reason, and a man short is a man short')
