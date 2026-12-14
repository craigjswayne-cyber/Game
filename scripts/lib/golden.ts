// The seeded matches and careers the results checks hash (resultsgolden.ts,
// release2probe.ts): everything that decides how the game plays (scores, every
// commentary line, tables, money, squads), played from fixed seeds.
import { createHash } from 'node:crypto'
import { newGame } from '../../src/game/newgame'
import { processWeekAndAdvance } from '../../src/game/season'
import { beginMatch, playHalf } from '../../src/game/matchEngine'
import { mulberry32 } from '../../src/game/rng'

const hash = (v: unknown) => createHash('sha256').update(JSON.stringify(v)).digest('hex').slice(0, 16)

export function goldenHashes(): Record<string, string> {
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
  return out
}
