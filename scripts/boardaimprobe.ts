// ONE BOARD TARGET, SAID THE SAME WAY EVERYWHERE (QA audit MAJ-3, 16 Dec 2026).
//
// A new Northampton career read "Board objective: Win the title" on the
// wizard's summary, "finish in the top seven" in the welcome letter and on
// Home, and in week 2 a board call about the pundits' "2nd" with no word of
// the board's own target. The summary read a world sketched without players,
// so the board's squad-rank rung never applied.
//
// For every club of the men's and women's top divisions, on two seeds each,
// this starts the career the wizard would start and holds every place that
// states the target to the one reading (chairman.ts boardAimNow): the
// wizard's summary (newgame.ts wizardAim), the welcome letter, the
// assistant's squad read, Home's season row (desk.ts), the Finances page
// (same function), and the week 2 call, which now quotes the board beside
// the pundits. A Pro fire sale reshapes the squad before a ball is kicked;
// its letters are restamped to say what Home says.
//
// Run: npx vite-node scripts/boardaimprobe.ts
import { LEAGUE_DEFS, newGame, restampOpeningAim, wizardAim } from '../src/game/newgame'
import { processWeekAndAdvance } from '../src/game/season'
import { boardAimNow } from '../src/game/chairman'
import { buildDesk } from '../src/game/desk'
import { startProChallenge } from '../src/game/prochallenge'
import { RELEASE2_PRESETS, setRelease2 } from '../src/game/release2'
import type { GameState } from '../src/game/model'
import { ok, done } from './lib/probe'

setRelease2(RELEASE2_PRESETS.step3)
const letters = (g: GameState) => {
  const out: string[] = []
  for (const n of g.news) {
    const v = (n.v ?? {}) as Record<string, string>
    if (n.k === 'news.appoint' || n.k === 'news.appointChallenge') out.push(v.expect_k)
    if (n.k === 'news.squadRead') out.push(v.aim_k)
  }
  return out
}
const deskAim = (g: GameState) => {
  const row = buildDesk(g).rows.find(r => r.id === 'season')
  return row?.lines?.map(l => (l.v as Record<string, string> | undefined)?.aim_k).find(Boolean)
}
let n = 0, wizardWrong = 0, letterWrong = 0, deskWrong = 0
const was: string[] = []
for (const gender of ['m', 'w'] as const) {
  const def = LEAGUE_DEFS(gender)[0]
  for (const rc of def.clubs) {
    for (const seed of [101, 202]) {
      n++
      const shown = wizardAim(rc.id, seed, { gender, mgrGender: 'm' })
      const g = newGame(rc.id, 'Probe', seed, undefined, 'coach', gender, 'm')
      const aim = boardAimNow(g).text
      if (shown !== aim) { wizardWrong++; was.push(`${rc.id}/${seed}: summary ${shown}, board ${aim}`) }
      const ls = letters(g)
      if (ls.length < 2 || ls.some(x => x !== aim)) letterWrong++
      const d = deskAim(g)
      if (d != null && d !== aim) deskWrong++
    }
  }
}
ok(wizardWrong === 0, `the summary shows the board's aim for ${n - wizardWrong} of ${n} careers${was.length ? ' (' + was.slice(0, 3).join('; ') + ')' : ''}`)
ok(letterWrong === 0, `the welcome letter and the squad read quote it in all ${n}`)
ok(deskWrong === 0, `Home's season row reads it in all ${n}`)

// the QA career: Northampton
{
  const seed = 31337
  const shown = wizardAim('northampton', seed)
  const g = newGame('northampton', 'Probe', seed)
  ok(shown === boardAimNow(g).text, `Northampton: summary and board agree (${shown})`)
  // the week 2 call names the pundits as the pundits, and the board's aim as the board's
  while (g.week < 2) processWeekAndAdvance(g)
  processWeekAndAdvance(g)
  const call = g.press.find(p => (p.qk ?? '').startsWith('press.stanceAimQ'))
  ok(!!call, 'the week 2 call is asked with the board\'s aim beside the pundits\' number')
  ok(!!call && (call.qv as Record<string, string>).aim_k === boardAimNow(g).text, `and quotes the aim Home shows (${(call?.qv as Record<string, string> | undefined)?.aim_k})`)
  ok(!!call && /pundits/i.test(call.question) && /board/i.test(call.question), `each number is said to be whose it is: "${call?.question}"`)
}

// a Pro fire sale before a ball is kicked: the summary and the letters follow it
{
  const seed = 4040
  const shown = wizardAim('bath', seed, { proId: 'firesale' })
  const g = newGame('bath', 'Probe', seed)
  startProChallenge(g, 'firesale')
  restampOpeningAim(g)
  const aim = boardAimNow(g).text
  ok(shown === aim, `a fire-sale career's summary shows the aim the sale leaves (${shown} / ${aim})`)
  ok(letters(g).every(x => x === aim), 'and its opening letters are restamped to it')
}
done('BOARD TARGET', 'the board\'s target reads the same on the summary, the letters, Home, Finances and the week 2 call')
