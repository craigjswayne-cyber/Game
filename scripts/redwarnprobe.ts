// THE RED WARNING SEES ACROSS THE SEASON'S END (release2 redWarning; QA O2, 16 Dec).
//
// The board's red warning (treasury.ts releaseOutlook, the M12 float rule)
// looked eight weeks ahead but stopped at the ledger's last week, so a move in
// week 44 could not see the summer dip. For a few clubs and weeks this prints
// the outlook with the switch off and on, then plays the world on (no money
// moved) through the rollover into next season's first weeks and reports the
// lowest balance actually reached, so the warning can be set against it.
// Run: npx vite-node scripts/redwarnprobe.ts
import { newGame } from '../src/game/newgame'
import { processWeekAndAdvance } from '../src/game/season'
import { setRelease2, RELEASE2_PRESETS } from '../src/game/release2'
import { flowAhead, releasable, releaseOutlook } from '../src/game/treasury'
import type { GameState } from '../src/game/model'
import { ok, done } from './lib/probe'

const M = (n: number) => `£${(n / 1e6).toFixed(2)}m`
setRelease2({ ...RELEASE2_PRESETS.step3 })
for (const [club, seed] of [['leicester', 102], ['newcastle', 202], ['bath', 101]] as [string, number][]) {
  const g: GameState = newGame(club, 'Red', seed)
  let guard = 0
  while (g.week < 40 && guard++ < 60) { g.clubs[g.userClubId].boardConfidence = 70; processWeekAndAdvance(g) }
  const rows: string[] = []
  for (const wk of [40, 42, 44, 45]) {
    while (g.week < wk && guard++ < 80) { g.clubs[g.userClubId].boardConfidence = 70; processWeekAndAdvance(g) }
    const most = releasable(g)
    setRelease2({ redWarning: false }); const off = { flow: flowAhead(g), out: releaseOutlook(g, Math.max(0, most)) }
    setRelease2({ redWarning: true }); const on = { flow: flowAhead(g), out: releaseOutlook(g, Math.max(0, most)) }
    rows.push(`week ${g.week}: balance ${M(g.clubs[g.userClubId].balance)}, moving ${M(most)}: off flow ${M(off.flow)} red ${M(off.out.red)} | on flow ${M(on.flow)} red ${M(on.out.red)}`)
    if (g.week >= 42) ok(on.out.red >= off.out.red, `${club} week ${g.week}: the warning with the switch on sees at least the red it saw before`)
  }
  // play on with no money moved, through the summer and eight weeks into next season
  const c0 = g.season
  let minBal = g.clubs[g.userClubId].balance, minAt = `s${g.season} w${g.week}`
  while ((g.season === c0 || g.week <= 6) && guard++ < 120) {
    g.clubs[g.userClubId].boardConfidence = 70
    processWeekAndAdvance(g)
    const b = g.clubs[g.userClubId].balance
    if (b < minBal) { minBal = b; minAt = `s${g.season} w${g.week}` }
  }
  console.log(`\n-- ${club} (seed ${seed})\n  ${rows.join('\n  ')}\n  no money moved: lowest balance from week 45 to next season's week 6 ${M(minBal)} (${minAt})`)
}
done('RED WARNING PROBE', 'the eight-week outlook runs on past the season\'s end with the switch on')
