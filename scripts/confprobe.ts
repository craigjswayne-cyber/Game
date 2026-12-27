// ---- CONFIDENCE, BEFORE AND AFTER (2.0.3, release2 confidence) ----
// The same worlds and weeks with the switch off and on: scoring, home wins,
// draws, big margins, and how confidence itself is spread.
// Run: npx vite-node scripts/confprobe.ts [weeks]
import { newGame } from '../src/game/newgame'
import { processWeekAndAdvance } from '../src/game/season'
import { setRelease2, RELEASE2_DEFAULTS } from '../src/game/release2'
import { confReport } from '../src/game/confidence'

const weeks = Number(process.argv[2] ?? 48)
const WORLDS: [string, number][] = [['toulouse', 777], ['northampton', 9], ['leinster', 4242], ['bath', 11]]

for (const on of [false, true]) {
  setRelease2({ ...RELEASE2_DEFAULTS, confidence: on })
  let n = 0, pts = 0, tries = 0, home = 0, draws = 0, blow = 0, margin = 0
  const bands: Record<string, number> = {}
  let natUp = 0, natDown = 0
  for (const [club, seed] of WORLDS) {
    const g = newGame(club, 'Probe', seed)
    const seen = new Set<number>()
    for (let w = 0; w < weeks; w++) {
      processWeekAndAdvance(g)
      for (const f of g.fixtures) {
        if (!f.played || f.compId === 'fr' || seen.has(f.id) || !g.clubs[f.homeId]) continue
        seen.add(f.id)
        const d = f.homeScore - f.awayScore
        n++; pts += f.homeScore + f.awayScore; tries += f.homeTries + f.awayTries
        if (d > 0) home++
        if (!d) draws++
        if (Math.abs(d) >= 30) blow++
        margin += Math.abs(d)
      }
      if (w === 20) {
        for (const p of Object.values(g.players)) {
          if (!p.clubId) continue
          const r = confReport(g, p)
          bands[r.band] = (bands[r.band] ?? 0) + 1
          if ((p.cfNat ?? 0) > 0) natUp++
          if ((p.cfNat ?? 0) < 0) natDown++
        }
      }
    }
  }
  const pc = (x: number) => (100 * x / n).toFixed(1) + '%'
  console.log(`confidence ${on ? 'ON ' : 'OFF'} matches ${n} points ${(pts / n).toFixed(2)} tries ${(tries / n).toFixed(2)} home ${pc(home)} draws ${pc(draws)} 30+ ${pc(blow)} margin ${(margin / n).toFixed(2)}`)
  if (on) console.log('  week 21 bands', JSON.stringify(bands), 'nat lifted', natUp, 'nat knocked', natDown)
}
