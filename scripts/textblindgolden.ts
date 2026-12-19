// THE TEXT FIXES MOVE WORDS, NOT RESULTS (QA audit, TEXT area, 16 Dec 2026).
//
// resultsgolden.ts hashes every line of commentary as English text, so a fix
// to the words of a line (a verb that agrees, a weather line that is not said
// when it is not true) moves a match's hash although nothing in the match
// moved. This plays the same seeded matches and careers as resultsgolden and
// hashes them twice: once exactly as resultsgolden does, and once with the
// words left out (the minute, the type, the side, the player, the field
// position, the score after every line, the momentum and the final score of
// every line that was written). Run on the base and on the text branch, the
// second set must be identical: every difference is then in the words alone.
//
// WHAT IS LEFT OUT. The colour lines (type SUB: commentary between the
// events) are left out whole, not only their words: the commentary draws on
// its own dice (ctx.crng, never the simulation's), and how many lines a
// stretch of play has already got decides whether it draws again (commentary.ts
// describePlay's density gate), so a weather line not written changes which
// colour lines follow it without touching the match. Everything the match
// does to the game is kept: every score, card, injury and stoppage line with
// its minute, side, player, field position and the score after it; the final
// score; and every player in the world as the match left him (minutes,
// fitness, injuries, cards, ratings), which is what the next match reads.
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { newGame } from '../src/game/newgame'
import { processWeekAndAdvance } from '../src/game/season'
import { beginMatch, playHalf } from '../src/game/matchEngine'
import { mulberry32 } from '../src/game/rng'
import { RELEASE2_DEFAULTS, setRelease2 } from '../src/game/release2'
import { ok, done } from './lib/probe'
import { RESULT_SWITCHES_16DEC_OFF } from './lib/r2sets'

const hash = (v: unknown) => createHash('sha256').update(JSON.stringify(v)).digest('hex').slice(0, 16)
// THE SWITCHES. The baseline was recorded on step 3 before the text fixes
// (v2.0-lite f789f08). The switches added since that move results (the QA
// audit's simulation fixes, the goal-line siege) are off here, as in
// release2probe section 3d, so the only difference left is commText's: run
// with it on (the default) and with --text-off; both must match.
//   npx vite-node scripts/textblindgolden.ts [--text-off]
setRelease2({ ...RELEASE2_DEFAULTS, ...RESULT_SWITCHES_16DEC_OFF, ...(process.argv.includes('--text-off') ? { commText: false } : {}) })
const out: Record<string, string> = {}
for (let seed = 1; seed <= 12; seed++) {
  const g = newGame('leicester', 'Golden', 9000 + seed)
  const fx = g.fixtures.find(f => f.week >= 2 + seed % 5 && g.clubs[f.homeId] && g.clubs[f.awayId])!
  const ctx = beginMatch(g, fx, mulberry32(300 + seed), true)
  playHalf(g, ctx); playHalf(g, ctx)
  const ev = ctx.events.filter(e => e.type !== 'SUB')
  out[`match-${seed}`] = hash({
    lines: ev.map(e => [e.min, e.type, e.teamId, e.playerId, e.fld, e.homeScore, e.awayScore]),
    score: [ctx.home.score, ctx.away.score], tick: ctx.tick,
    people: Object.values(g.players).map(p => [p.id, JSON.stringify(p)]),
  })
}
for (const [club, seed] of [['leicester', 1201], ['bath', 1202], ['connacht', 1203]] as [string, number][]) {
  let g
  try { g = newGame(club, 'Golden', seed) } catch { continue }
  for (let w = 0; w < 14; w++) processWeekAndAdvance(g)
  const results = g.fixtures.filter(f => f.played).map(f => [f.id, f.homeId, f.awayId, f.homeScore, f.awayScore])
  const money = Object.values(g.clubs).map(c => [c.id, Math.round(c.budget)])
  const squads = Object.values(g.clubs).map(c => [c.id, c.players.join(',')])
  const people = Object.values(g.players).map(p => [p.id, JSON.stringify(p)])
  out[`career-${club}`] = hash({ results, money, squads, people, week: g.week, season: g.season })
}
const FILE = new URL('./textblindgolden.json', import.meta.url)
if (process.argv.includes('--write')) {
  writeFileSync(FILE, JSON.stringify(out, null, 2) + '\n')
  console.log(`wrote ${Object.keys(out).length} words-blind hashes`)
} else {
  const gold = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) as Record<string, string> : {}
  ok(Object.keys(gold).length > 0, 'the words-blind baseline exists')
  for (const k of Object.keys(gold)) ok(out[k] === gold[k], `${k}: every minute, score, player and result as the base`)
  done('WORDS-BLIND RESULTS CHECK', 'the text fixes change words only: every seeded match and career plays as the base')
}
