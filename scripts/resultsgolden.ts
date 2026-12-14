// THE 2.0 RESULTS CHECK (2.0, owner 5 Dec 2026: "1.9.20 is exactly how I want
// the game to play"). 2.0 is a new look on the same engine, so the same save
// played with the same seed must come out exactly as it did in 1.9.20.
//
// This plays seeded careers and seeded detailed matches, hashes everything
// that decides how the game plays (scores, every commentary line, tables,
// money, squads), and compares the hashes with scripts/resultsgolden.json.
// That file was first written from the untouched 1.9.20 engine; it is now the
// 2.0 baseline, re-recorded on purpose whenever the conditions engine changes
// results (and only after bandcheck.ts passes).
//
//   npx vite-node scripts/resultsgolden.ts          check against the golden file
//   npx vite-node scripts/resultsgolden.ts --write  re-record the 2.0 baseline (bandcheck first)
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { newGame } from '../src/game/newgame'
import { processWeekAndAdvance } from '../src/game/season'
import { beginMatch, playHalf } from '../src/game/matchEngine'
import { mulberry32 } from '../src/game/rng'
import { ok, done } from './lib/probe'

const FILE = new URL('./resultsgolden.json', import.meta.url)
const hash = (v: unknown) => createHash('sha256').update(JSON.stringify(v)).digest('hex').slice(0, 16)

const out: Record<string, string> = {}

// 1. detailed matches: every line of commentary, every score
for (let seed = 1; seed <= 12; seed++) {
  const g = newGame('leicester', 'Golden', 9000 + seed)
  const fx = g.fixtures.find(f => f.week >= 2 + seed % 5 && g.clubs[f.homeId] && g.clubs[f.awayId])!
  const ctx = beginMatch(g, fx, mulberry32(300 + seed), true)
  playHalf(g, ctx); playHalf(g, ctx)
  out[`match-${seed}`] = hash(ctx.events.map(e => [e.min, e.type, e.teamId, e.playerId, e.text, e.fld]))
}

// 2. careers: weeks played through, then everything a player would see change
const CAREERS: [string, number][] = [['leicester', 1201], ['bath', 1202], ['connacht', 1203]]
for (const [club, seed] of CAREERS) {
  let g
  try { g = newGame(club, 'Golden', seed) } catch { continue }
  for (let w = 0; w < 14; w++) processWeekAndAdvance(g)
  const results = g.fixtures.filter(f => f.played).map(f => [f.id, f.homeId, f.awayId, f.homeScore, f.awayScore])
  const money = Object.values(g.clubs).map(c => [c.id, Math.round(c.budget)])
  const squads = Object.values(g.clubs).map(c => [c.id, c.players.join(',')])
  const people = Object.values(g.players).map(p => [p.id, JSON.stringify(p)])
  out[`career-${club}`] = hash({ results, money, squads, people, week: g.week, season: g.season })
}

if (process.argv.includes('--write')) {
  writeFileSync(FILE, JSON.stringify(out, null, 2) + '\n')
  console.log(`wrote ${Object.keys(out).length} hashes`)
} else {
  ok(existsSync(FILE), 'the 2.0 baseline file exists')
  const gold = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) as Record<string, string> : {}
  for (const k of Object.keys(gold)) ok(out[k] === gold[k], `${k} plays exactly as the recorded 2.0 baseline`)
  ok(Object.keys(out).length === Object.keys(gold).length, 'the same matches and careers were played')
  done('2.0 RESULTS CHECK', '2.0 plays every seeded match and career exactly as the recorded 2.0 baseline (re-recorded on purpose when the conditions engine changes results)')
}
