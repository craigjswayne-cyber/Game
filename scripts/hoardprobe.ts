/**
 * ---- ONE CLUB CANNOT HAVE THEM ALL (1.9.21, hoard.ts) ----
 *
 * Feedback, 8 Dec 2026: the Wonderkid Watch had seven of the world's top
 * thirteen under-21s at the manager's club, in his first season.
 *
 * An aggressive prospect-buying manager, for three seasons: a bottomless
 * budget, and every week the window is open he goes for the best ceiling he
 * can find, free agent first, then the best under-21 at any other club at
 * well over the asking price, on any wage asked, as often as he is allowed.
 * His own academy is left as it comes. The claims:
 *   1. At the end of each season no club in the world holds more than
 *      HOARD_MAX of the world's top TOP_U21 under-21s (true ceilings).
 *   2. He was refused at least once on the hoard rule (the rule is what held
 *      it, not a quiet market).
 *   3. AI boards sign free prospects: with a manager who never looks, at
 *      least half of the first morning's unattached gems are at AI clubs by
 *      week 30 (before 1.9.21: none, ever).
 *
 * Run: npx vite-node scripts/hoardprobe.ts     (PROBE_QUICK: one world)
 */
import { newGame } from '../src/game/newgame'
import { processWeekAndAdvance } from '../src/game/season'
import { agreeFee, offerFreeAgent, freeAgentDemand, personalTermsDemand, signOnTerms } from '../src/game/ai'
import { HOARD_MAX, TOP_U21, topU21 } from '../src/game/hoard'
import { windowOpen } from '../src/game/window'
import { SEASON_WEEKS, type GameState } from '../src/game/model'
import { t } from '../src/game/i18n'
import { ok, done } from './lib/probe'

const QUICK = !!process.env.PROBE_QUICK
const WORLDS: [string, number][] = QUICK ? [['bayonne', 5]] : [['bayonne', 5], ['northampton', 12]]
const SEASONS = 3

for (const [club, seed] of WORLDS) {
  const g: GameState = newGame(club, 'Hoarder', seed)
  const me = g.clubs[club]
  const gemsAtStart = new Set(Object.values(g.players).filter(p => p.clubId == null && p.acad && p.pa >= 82).map(p => p.id))
  let refusals = 0, bought = 0
  // the refusal's words after the name, in the language the probe reads
  const refusal = t('reply.hoardProspect', { name: '', n: HOARD_MAX }).trim()
  let worst = 0
  for (let s = 0; s < SEASONS; s++) {
    let guard = 0
    const season0 = g.season
    while (g.season === season0 && guard++ < SEASON_WEEKS + 8) {
      // a board that never sacks him and a bank that never runs dry: the
      // question is what the world allows, not what he can afford
      me.boardConfidence = 100
      me.balance = Math.max(me.balance, 20_000_000)
      if (windowOpen(g.week) && !g.unemployed) {
        me.budget = 50_000_000
        me.wageBudget = Math.max(me.wageBudget, 40_000_000)
        const byPa = (a: { pa: number }, b: { pa: number }) => b.pa - a.pa
        const pool = Object.values(g.players).filter(p => p.age <= 21 && p.pa >= 80 && p.clubId !== club && !p.retiring)
        const kids = [...pool.filter(p => p.clubId == null).sort(byPa).slice(0, 3), ...pool.filter(p => p.clubId != null).sort(byPa).slice(0, 6)]
        for (const p of kids) {
          const r = p.clubId == null
            ? offerFreeAgent(g, p.id, freeAgentDemand(p, 3) * 2, 3)
            : (() => {
                const fee = Math.max(1_000_000, Math.round(p.value * 3))
                const a = agreeFee(g, p.id, fee)
                if (!a.ok) return a
                return signOnTerms(g, p.id, fee, personalTermsDemand(g, p) * 2, 0, true)
              })()
          if (r.msg.includes(refusal)) refusals++
          if (r.ok) bought++
        }
      }
      processWeekAndAdvance(g)
    }
    const top = topU21(g)
    const by: Record<string, number> = {}
    for (const id of top) { const c = g.players[id]?.clubId ?? 'free'; by[c] = (by[c] ?? 0) + 1 }
    const most = Object.entries(by).filter(([c]) => c !== 'free').sort((a, b) => b[1] - a[1])
    worst = Math.max(worst, most[0]?.[1] ?? 0)
    console.log(`  ${club} seed ${seed}, end of season ${s + 1}: his club holds ${by[club] ?? 0} of the top ${TOP_U21}; most at one club ${most[0]?.[1] ?? 0} (${most[0]?.[0]}); free ${by.free ?? 0}; bought so far ${bought}, refused ${refusals}`)
    ok((most[0]?.[1] ?? 0) <= HOARD_MAX, `${club}/${seed} season ${s + 1}: no club holds more than ${HOARD_MAX} of the world's top ${TOP_U21} under-21s`)
  }
  const gemsMine = [...gemsAtStart].filter(id => g.players[id]?.clubId === club).length
  console.log(`  the ${gemsAtStart.size} gems of the first morning: ${gemsMine} with him (he sees every ceiling, which no scout does)`)
  ok(refusals > 0, `${club}/${seed}: the hoard rule said no to him (${refusals} times)`)
  ok(!g.unemployed, `${club}/${seed}: still in the job, so every window was used`)
}

// 3. a manager who never goes for them: the gems do not wait in the pool
{
  const g: GameState = newGame('bayonne', 'Passive', 21)
  const gems = Object.values(g.players).filter(p => p.clubId == null && p.acad && p.pa >= 82).map(p => p.id)
  let guard = 0
  while (g.week < 30 && guard++ < 40) processWeekAndAdvance(g)
  const signed = gems.filter(id => { const c = g.players[id]?.clubId; return c && c !== g.userClubId }).length
  console.log(`  a manager who never looks: ${signed} of the ${gems.length} gems at AI clubs by week 30`)
  ok(signed >= gems.length / 2, `AI boards sign the free prospects (${signed} of ${gems.length} by week 30)`)
}
done('HOARD PROBE', 'no club, the manager\'s included, holds more than three of the world\'s top twenty under-21s')
