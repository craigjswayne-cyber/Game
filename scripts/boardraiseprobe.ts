/**
 * ---- SUCCESS RAISES THE BAR (release2 boardRaise, chairman.ts raisedRung) ----
 *
 * Overnight test (17 Dec): "Bath, while winning titles, was asked for 1st,
 * then 2nd, then 6th to 7th." Holds, with the switch on, for every club of
 * the Premiership and the Top 14:
 *   1. after a title the board asks for the top two or better, after two
 *      titles running for the title, after a top-four finish never less than
 *      one place below it
 *   2. a mid-table finish, a finish with another club and a finish in another
 *      league change nothing
 *   3. the aim only ever gets harder, never easier
 *   4. with the switch off the aim is the squad's alone, as 1.9.22
 * Run: VITE_RELEASE2=step3 npx vite-node scripts/boardraiseprobe.ts
 */
import { newGame } from '../src/game/newgame'
import { boardAimNow } from '../src/game/chairman'
import { setRelease2 } from '../src/game/release2'
import { ok, done } from './lib/probe'

let n = 0, bad1 = '', bad2 = '', bad3 = '', bad4 = ''
for (const lg of ['prem', 'top14']) {
  const g0 = newGame('bath', 'Raise', 8080)
  for (const id of g0.comps[lg]?.teamIds ?? []) {
    const g = newGame(id, 'Raise', 8080)
    const club = g.clubs[g.userClubId]
    setRelease2({ boardRaise: false })
    g.mgr.finishes = []
    const plain = boardAimNow(g).pos
    setRelease2({ boardRaise: true })
    const at = (fins: { pos: number; back: number; clubId?: string; leagueId?: string }[]) => {
      g.mgr.finishes = fins.map(f => ({ season: g.season - f.back, leagueId: f.leagueId ?? club.leagueId, pos: f.pos, clubId: f.clubId ?? club.id }))
      return boardAimNow(g).pos
    }
    n++
    const champ = at([{ pos: 1, back: 1 }]), twice = at([{ pos: 2 - 1, back: 2 }, { pos: 1, back: 1 }]), third = at([{ pos: 3, back: 1 }])
    if (champ > 2 || twice !== 1 || third > 4) bad1 ||= `${id}: champions ${champ}, twice ${twice}, third ${third}`
    const mid = at([{ pos: 8, back: 1 }]), other = at([{ pos: 1, back: 1, clubId: 'elsewhere' }]), lgx = at([{ pos: 1, back: 1, leagueId: 'other' }]), old = at([{ pos: 1, back: 2 }])
    if (mid !== plain || other !== plain || lgx !== plain || old !== plain) bad2 ||= `${id}: squad ${plain}, mid ${mid}, other club ${other}, other league ${lgx}, two seasons back ${old}`
    if ([champ, twice, third].some(p => p > plain)) bad3 ||= `${id}: squad ${plain}, raised ${champ}/${twice}/${third}`
    setRelease2({ boardRaise: false })
    if (at([{ pos: 1, back: 1 }, { pos: 1, back: 2 }]) !== plain) bad4 ||= id
    setRelease2({ boardRaise: true })
  }
}
ok(n >= 20, `${n} clubs`)
ok(!bad1, `success raises the bar${bad1 ? ' (' + bad1 + ')' : ''}`)
ok(!bad2, `mid-table, another club, another league or an older title change nothing${bad2 ? ' (' + bad2 + ')' : ''}`)
ok(!bad3, `the aim only gets harder${bad3 ? ' (' + bad3 + ')' : ''}`)
ok(!bad4, `with the switch off the squad's aim alone${bad4 ? ' (' + bad4 + ')' : ''}`)
done('BOARD RAISE PROBE', 'success raises the board\'s bar and nothing else does')
