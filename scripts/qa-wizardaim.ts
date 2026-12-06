/**
 * QA 2.0: the new-career summary promises the board objective the career
 * then sets (NewGame.tsx step 4, newgame.ts wizardAim, chairman.ts
 * boardTarget). For every club with a squad, in the men's and women's game,
 * this builds the career the wizard would build with the same seed and
 * compares the aim the summary shows with the aim stamped on day one.
 *
 * Run: npx vite-node scripts/qa-wizardaim.ts
 */
import { newGame, LEAGUE_DEFS, wizardAim } from '../src/game/newgame'
import { boardTarget } from '../src/game/chairman'
import { tIn } from '../src/game/i18n'
import { ok, done } from './lib/probe'

const SEED = 199790099
let n = 0, wrong = 0
const bad: string[] = []
for (const gender of ['m', 'w'] as const) {
  const defs = LEAGUE_DEFS(gender)
  for (const def of defs) for (const rc of def.clubs) {
    if (!rc.players.length) continue
    n++
    const shown = wizardAim(defs, rc.id, SEED)
    const g = newGame(rc.id, 'QA', SEED, undefined, 'coach', gender)
    const set = boardTarget(g, rc.id).text
    if (shown !== set) { wrong++; bad.push(`${gender} ${def.id.padEnd(8)} ${rc.id.padEnd(14)} summary "${tIn('en', shown)}"  career "${tIn('en', set)}"`) }
  }
}
for (const b of bad) console.log('  ' + b)
ok(wrong === 0, `the summary's board objective is the career's for every club (${n - wrong} of ${n} match)`)
done('QA WIZARD AIM', 'the new-career summary names the aim the board then sets')
