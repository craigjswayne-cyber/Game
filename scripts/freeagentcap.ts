/**
 * ---- AVERAGE FREE AGENTS, AND NO STARS, AT THE START (1.9.21) ----
 *
 * Feedback, 8 Dec 2026: an England fly-half was a free agent at the start of a
 * Top 14 career, and "free agents are super strong, I've got a crazy team".
 * Owner, 1.9.16: some free agents at the start, but average ones.
 *
 * In new worlds, men's and women's, at clubs in three tiers, every senior free
 * agent on the first morning is:
 *   1. rated no higher than the start ceiling (newgame.ts startFaCap: the
 *      average senior in the manager's own league);
 *   2. not a current international: not named in a 2026 squad, uncapped, not
 *      marked international.
 * And the pool still has somebody to sign (the 1.9.16 promise): at least
 * twenty senior free agents in every world. The academy prospects nobody has
 * scouted (the hidden gems) are prospects, not seniors, and are counted apart.
 *
 * And over three seasons (Stage 3's lead: an AI club's star whose contract ran
 * out walked on a coin flip at the rollover, rollover/contracts.ts): at every
 * week a window is open, the pool's current internationals (in a 2026 squad,
 * or five caps and rated 72 or more: the emergency call-ups of the small
 * unions collect caps at 40 to 52 and are not who this is about) and men
 * rated 80 or more are counted. AI clubs now keep their
 * best 23 and internationals nine times in ten, and sign a free international
 * from 75 (rivalbids.ts aiFreeAgents). Measured on 1.9.20 (this seed): 17.2
 * such men in the pool a window week on average, 69 at the worst week; on
 * 1.9.21, 3.6 and 27 (a world re-dealt by any change reads 3 to 6). Held
 * here: under 7 on average over three worlds (13 Dec, owner-approved; see
 * below), and never 35.
 * The few left are men no board can carry the wage of.
 *
 * Run: npx vite-node scripts/freeagentcap.ts
 */
import { newGame, startFaCap } from '../src/game/newgame'
import { processWeekAndAdvance } from '../src/game/season'
import { windowOpen } from '../src/game/window'
import { SEASON_WEEKS, type Gender, type GameState } from '../src/game/model'
import { ok, done } from './lib/probe'

const WORLDS: [string, Gender, number][] = [
  ['bayonne', 'm', 1], ['bayonne', 'm', 8], ['northampton', 'm', 3], ['bedford', 'm', 5],
  ['stormers', 'm', 9], ['w:bristol', 'w', 1], ['w:bristol', 'w', 4], ['w:glosharty', 'w', 7],
]
for (const [club, gender, seed] of WORLDS) {
  const g = newGame(club, 'Probe', seed, undefined, 'coach', gender)
  const cap = startFaCap(g)
  const free = Object.values(g.players).filter(p => p.clubId == null)
  const seniors = free.filter(p => !p.acad)
  const over = seniors.filter(p => p.ca > cap)
  const intl = seniors.filter(p => p.sq26 || (p.caps ?? 0) > 0 || p.intl)
  const best = seniors.reduce((m, p) => Math.max(m, p.ca), 0)
  console.log(`  ${club} (${gender}, seed ${seed}): ceiling ${cap}, ${seniors.length} senior free agents, best ${best}, ${free.length - seniors.length} hidden prospects`)
  ok(over.length === 0, `${club}/${seed}: nobody above the ceiling ${cap}${over.length ? ` (${over.map(p => `${p.name} ${p.ca}`).join(', ')})` : ''}`)
  ok(intl.length === 0, `${club}/${seed}: no international in the pool${intl.length ? ` (${intl.map(p => p.name).join(', ')})` : ''}`)
  ok(seniors.length >= 20, `${club}/${seed}: still somebody to sign (${seniors.length})`)
}
// THREE WORLDS, NOT ONE (13 Dec, approved by the owner at 07:14, "Yes to all
// five"; the same remedy as econparity's on 12 Dec). One world's average is
// one fixture list's dice: after the dressing-room alerts fix (de4ad67 to
// 4fe63bd) seed 3 read 7.13 stars a window week against 5.93 before, with no
// change to free agency, and over 16 worlds the mean was 5.66 after and 5.60
// before, 2 and 3 worlds above 7. The claim is about the market, not one
// world's seasons, so the average is pooled over three worlds (Northampton,
// seeds 3 to 5); the limit stays 7, and the worst week of any world stays
// under 35
{
  const intl = (p: { sq26?: boolean; caps?: number; ca: number }) => !!p.sq26 || ((p.caps ?? 0) >= 5 && p.ca >= 72)
  let weeks = 0, sum = 0, most = 0
  const per: string[] = []
  for (const seed of [3, 4, 5]) {
    const g: GameState = newGame('northampton', 'Probe', seed)
    let w = 0, s = 0, m = 0, guard = 0
    const names = new Set<string>()
    while (g.season < 3 && guard++ < SEASON_WEEKS * 3 + 10) {
      processWeekAndAdvance(g)
      if (!windowOpen(g.week)) continue
      const stars = Object.values(g.players).filter(p => p.clubId == null && !p.acad && !p.retiring && p.age <= 33 && (intl(p) || p.ca >= 80))
      w++; s += stars.length; m = Math.max(m, stars.length)
      for (const p of stars) names.add(`${p.name} ${p.ca}`)
    }
    console.log(`  three seasons at Northampton, seed ${seed}: ${w} window weeks, internationals or 80+ in the pool ${(s / Math.max(1, w)).toFixed(2)} a week on average, ${m} at most (${[...names].slice(0, 6).join(', ')})`)
    weeks += w; sum += s; most = Math.max(most, m); per.push((s / Math.max(1, w)).toFixed(2))
  }
  ok(most < 35, `never a crowd of stars in the pool at a window week (${most} at most over three worlds; 69 on 1.9.20)`)
  ok(sum / Math.max(1, weeks) < 7, `and few on average (${(sum / Math.max(1, weeks)).toFixed(2)} a window week over three worlds, by world ${per.join(', ')}; 17.2 on 1.9.20)`)
}
done('FREE AGENT CAP', 'the first morning\'s free agents are average for the level, and none is an international')
