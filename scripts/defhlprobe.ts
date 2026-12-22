// ---- THE DEFENCE'S HIGHLIGHTS (2.0.0, release2 defHighlights) ----
//
// Craig, 16 Dec 2026, from a fan's note: try-saving tackles, turnovers in the
// 22, interceptions, held-up tries and costly knock-ons as highlights. This
// probe plays about 200 watched step3 matches (the favprobe worlds, AI league
// fixtures, every line written) and reports, per match:
//   - the defence's moments the pitch shows at Extended and at Key
//   - the costly knock-ons (Extended, and at Key in a tight finish from 21 Dec)
// with the bars Craig set so highlights do not drag: about 1 to 3 a match at
// Extended, 0 to 1 at Key.
//
// And that it is presentation only: the same fixtures on the same dice with the
// switch on and off give the same score in every match and the same lines, so
// points, margins, the favourites' win rate and draws are the same to the bit.
//
// Run: VITE_RELEASE2=step3 npx vite-node scripts/defhlprobe.ts   (DEFHL_N=200)
import { RELEASE2_PRESETS, setRelease2 } from '../src/game/release2'
import { newGame } from '../src/game/newgame'
import { simMatch } from '../src/game/matchEngine'
import { rosterOf } from '../src/game/match/selection'
import { mulberry32 } from '../src/game/rng'
import { momentAt, lateAndClose } from '../src/ui/HighlightClip'
import { defMomentAt, type DefKind } from '../src/game/defmoments'
import { isHighlight } from '../src/game/highlights'
import type { Fixture, GameState, MatchEvent } from '../src/game/model'
import { ok, done } from './lib/probe'

const N = Number(process.env.DEFHL_N) || 200
const WORLDS: [string, number][] = [['toulouse', 777], ['northampton', 9], ['leinster', 4242], ['crusaders', 31337]]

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
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) } return (h >>> 0).toString(16) }

type Played = { gap: number; hs: number; as: number; lines: string; events: MatchEvent[]; homeId: string }
function play(defOn: boolean): Played[] {
  setRelease2({ ...RELEASE2_PRESETS.step3, defHighlights: defOn })
  const out: Played[] = []
  for (const [club, seed] of WORLDS) {
    const g = newGame(club, 'DefHL', seed)
    aiLeague(g, Math.ceil(N / WORLDS.length), seed).forEach((fx, i) => {
      const gap = strength(g, fx.homeId) - strength(g, fx.awayId)
      const r = simMatch(g, fx, mulberry32(seed * 9311 + i), true)
      out.push({ gap, hs: fx.homeScore ?? 0, as: fx.awayScore ?? 0, lines: hash(r.events.map(e => `${e.min}|${e.type}|${e.k}|${e.text}`).join('\n')), events: r.events, homeId: fx.homeId })
    })
  }
  return out
}
function bands(rows: Played[]) {
  const n = rows.length
  const fav = rows.filter(r => Math.abs(r.gap) > 1.5)
  return {
    points: rows.reduce((s, r) => s + r.hs + r.as, 0) / n,
    margin: rows.reduce((s, r) => s + Math.abs(r.hs - r.as), 0) / n,
    favWin: fav.filter(r => Math.sign(r.hs - r.as) === Math.sign(r.gap)).length / Math.max(1, fav.length),
    favN: fav.length,
    draws: rows.filter(r => r.hs === r.as).length / n,
  }
}

const off = play(false)
const on = play(true)

// ---- presentation only
const sameScores = on.every((r, i) => r.hs === off[i].hs && r.as === off[i].as)
const sameLines = on.every((r, i) => r.lines === off[i].lines)
const bOn = bands(on), bOff = bands(off)
const f = (b: ReturnType<typeof bands>) => `points ${b.points.toFixed(2)}, margin ${b.margin.toFixed(2)}, favourites win ${(b.favWin * 100).toFixed(1)}% of ${b.favN}, draws ${(b.draws * 100).toFixed(1)}%`
console.log(`  switch off: ${f(bOff)}`)
console.log(`  switch on:  ${f(bOn)}`)
ok(sameScores, `every one of ${on.length} matches ends on the same score with defHighlights on and off`)
ok(sameLines, 'and every match writes the same commentary lines')
ok(JSON.stringify(bOn) === JSON.stringify(bOff), 'points, margins, favourites and draws are identical')

// ---- what the pitch shows, per match (switch on)
const per = { ext: [] as number[], key: [] as number[], knock: [] as number[], tickerExt: [] as number[], tickerKey: [] as number[] }
const kinds: Record<DefKind, number> = { trysaver: 0, turnover: 0, intercept: 0, heldup: 0, knockon: 0 }
const kindsKey: Record<DefKind, number> = { trysaver: 0, turnover: 0, intercept: 0, heldup: 0, knockon: 0 }
let knockAtKey = 0, clipsExtBefore = 0, clipsExtAfter = 0
for (const m of on) {
  let ext = 0, key = 0, knock = 0, tExt = 0, tKey = 0
  for (let i = 0; i < m.events.length; i++) {
    const dm = defMomentAt(m.events, i, m.homeId)
    const e = momentAt(m.events, i, m.homeId, 'extended'), k = momentAt(m.events, i, m.homeId, 'key')
    if (e) clipsExtAfter++
    if (!dm) continue
    if (e) { ext++; kinds[dm.kind]++; if (dm.kind === 'knockon') knock++ }
    if (k) { key++; kindsKey[dm.kind]++; if (dm.kind === 'knockon' && !lateAndClose(m.events, i)) knockAtKey++ }
    if (isHighlight(m.events, i, m.homeId, 'extended')) tExt++
    if (isHighlight(m.events, i, m.homeId, 'key')) tKey++
  }
  per.ext.push(ext); per.key.push(key); per.knock.push(knock); per.tickerExt.push(tExt); per.tickerKey.push(tKey)
}
// every clip at Extended with the switch off, for the change in the total
setRelease2({ ...RELEASE2_PRESETS.step3, defHighlights: false })
for (const m of on) for (let i = 0; i < m.events.length; i++) if (momentAt(m.events, i, m.homeId, 'extended')) clipsExtBefore++
setRelease2({ ...RELEASE2_PRESETS.step3, defHighlights: true })

const avg = (a: number[]) => a.reduce((s, x) => s + x, 0) / Math.max(1, a.length)
const dist = (a: number[]) => { const c: Record<number, number> = {}; for (const x of a) c[Math.min(x, 6)] = (c[Math.min(x, 6)] ?? 0) + 1; return Object.entries(c).map(([k, v]) => `${k === '6' ? '6+' : k}: ${v}`).join(', ') }
const n = on.length
console.log(`\n  ${n} watched step3 matches, the defence's moments on the pitch per match:`)
console.log(`    Extended  ${avg(per.ext).toFixed(2)} a match  (matches with 0..6+: ${dist(per.ext)})`)
console.log(`              by kind: ${Object.entries(kinds).map(([k, v]) => `${k} ${(v / n).toFixed(2)}`).join(', ')}`)
console.log(`    Key       ${avg(per.key).toFixed(2)} a match  (matches with 0..6+: ${dist(per.key)})`)
console.log(`              by kind: ${Object.entries(kindsKey).map(([k, v]) => `${k} ${(v / n).toFixed(2)}`).join(', ')}`)
console.log(`    costly knock-ons (Extended; Key only in a tight finish) ${avg(per.knock).toFixed(2)} a match, ${per.knock.reduce((s, x) => s + x, 0)} in all`)
console.log(`    Big moments ticker stops on them: Extended ${avg(per.tickerExt).toFixed(2)}, Key ${avg(per.tickerKey).toFixed(2)} a match`)
console.log(`    every clip at Extended: ${(clipsExtBefore / n).toFixed(2)} a match with the switch off, ${(clipsExtAfter / n).toFixed(2)} on`)
ok(avg(per.ext) >= 1 && avg(per.ext) <= 3, `Extended shows about 1 to 3 of the defence's moments a match (${avg(per.ext).toFixed(2)})`)
ok(avg(per.key) <= 1, `Key shows at most about one a match (${avg(per.key).toFixed(2)})`)
ok(knockAtKey === 0, 'a knock-on comes on at Key only in a tight finish (Craig, 21 Dec: world/match/finale.ts)')
ok(per.knock.every(x => x <= 3), 'never more than three knock-ons in a match')
done('DEFENCE HIGHLIGHTS', 'the defence\'s moments come on at about the rate asked for, and change no result')
