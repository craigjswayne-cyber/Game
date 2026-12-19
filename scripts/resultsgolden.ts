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
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { goldenHashes } from './lib/golden'
import { ok, done } from './lib/probe'

const FILE = new URL('./resultsgolden.json', import.meta.url)
const out = goldenHashes()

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
