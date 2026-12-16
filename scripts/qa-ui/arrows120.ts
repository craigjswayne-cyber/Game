// EDGE P1 check: 1.9.20 careers show table movement arrows on every league,
// on load and after three more weeks (QA edge-arrows.ts, adapted).
// Usage: npx vite-node scripts/qa-ui/arrows120.ts [save files...]
import { readFileSync } from 'node:fs'
import { migrate } from '../../src/game/save'
import { processWeekAndAdvance } from '../../src/game/season'
import { tableMoves } from '../../src/ui/tables/movement'
import type { GameState } from '../../src/game/model'
const files = process.argv.slice(2).length ? process.argv.slice(2) : ['/tmp/save120.json', '/tmp/save121.json']
let dashes = 0
for (const file of files) {
  const saves = JSON.parse(readFileSync(file, 'utf8')) as Record<string, GameState>
  for (const [k, raw] of Object.entries(saves)) {
    const g = migrate(raw)
    const read = () => Object.values(g.comps).filter(c => c.type === 'league' && c.table?.length && c.table.some(r => r.p > 1)).map(c => {
      const m = tableMoves(g, c)
      if (m == null) dashes++
      return `${c.id}:${m == null ? 'DASH' : [...m.values()].filter(v => v !== 0).length + 'moved'}`
    })
    const a = read()
    for (let i = 0; i < 3; i++) processWeekAndAdvance(g)
    const b = read()
    console.log(`${file}:${k} s${raw.season}w${raw.week} on load: ${a.join(' ')}\n   after 3 weeks: ${b.join(' ')}`)
  }
}
console.log(dashes ? `ARROWS: ${dashes} table(s) with no arrows` : 'ARROWS PASSED: every league with two rounds played shows arrows')
process.exit(dashes ? 1 : 0)
