// THE 1.9.21 SAVES FOR THE CARRY-OVER CHECK (2.0 merge of 1.9.21, 11 Dec 2026).
// Run on a 1.9.21 checkout (main f3318e3; d96b10c since 12 Dec; 260da41,
// the final 1.9.21, since the evening of 12 Dec), not on 2.0: it writes
// /tmp/save121.json, three careers made and played 14 weeks on 1.9.21, so
// they carry its competition figures (Player.cstats), the league's reads of
// the manager (vsUser, tape) and Rugby World's Top 50 (Player.star). Then on
// 2.0: npx vite-node scripts/carryover20.ts (it reads save120 and save121).
//
//   git worktree add /tmp/main121 260da41 && cp scripts/carryover21make.ts /tmp/main121/scripts/
//   cd /tmp/main121 && npx vite-node scripts/carryover21make.ts
import { writeFileSync } from 'node:fs'
import { newGame } from '../src/game/newgame'
import { processWeekAndAdvance } from '../src/game/season'
const out: Record<string, unknown> = {}
for (const [club, seed] of [['montauban', 4121], ['leicester', 5121], ['bayonne', 6121]] as [string, number][]) {
  const g = newGame(club, 'Carry', seed)
  for (let w = 0; w < 14; w++) processWeekAndAdvance(g)
  const cs = Object.values(g.players).filter(p => (p as { cstats?: unknown }).cstats).length
  console.log(club, 'season', g.season, 'week', g.week, 'men with competition figures', cs)
  out[club] = g
}
writeFileSync('/tmp/save121.json', JSON.stringify(out))
console.log('wrote /tmp/save121.json')
