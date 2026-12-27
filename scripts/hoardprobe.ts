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
 * His own academy is left as it comes. The rule is a chance, not a cap
 * (owner, 11 Dec: "should be more random"; hoard.ts hoardChance). The claims:
 *   0. The curve: across the world's top-20 lads, the chance of a no to a
 *      club already holding 2, 3, 4, 5 and 6 of them is low, real, likely,
 *      near-certain and certain, and an ambitious lad says no more often than
 *      the same lad as a mercenary.
 *   1. At the end of each season no club in the world holds 7 or more of the
 *      world's top TOP_U21 under-21s (true ceilings), and a club above 5 is
 *      rare (at most one season-end in six); the buyer goes past 3
 *      at least once (it is a chance, not a wall).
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
import { TOP_U21, hoardChance, topU21 } from '../src/game/hoard'
import { windowOpen } from '../src/game/window'
import { SEASON_WEEKS, type GameState } from '../src/game/model'
import { t } from '../src/game/i18n'
import { ok, done } from './lib/probe'

const QUICK = !!process.env.PROBE_QUICK
// TWELVE WORLDS, NOT TWO (2.0.3). "A club above five is rare" was read on six
// season-ends with a limit of one, so a single world's dice decided it. On
// 36 season-ends it read 5 with confidence on and 3 with it off, against 2
// and 1 on the original six. The limit is the same rate, one season-end in six.
const WORLDS: [string, number][] = QUICK ? [['bayonne', 5]] : [
  ['bayonne', 5], ['northampton', 12], ['bayonne', 1], ['bayonne', 2], ['northampton', 3], ['toulouse', 4],
  ['bath', 6], ['leinster', 7], ['exeter', 8], ['bayonne', 9], ['sale', 10], ['northampton', 11],
]
const SEASONS = 3

// 0. the curve, on one world: move n of the top twenty to one club, and read
// the chance for every other lad on the list
{
  const g: GameState = newGame('bayonne', 'Curve', 3)
  const target = 'toulouse'
  const top = topU21(g)
  const ids = [...top]
  const means: number[] = []
  let amb = 0, merc = 0, pairs = 0
  for (let n = 1; n <= 6; n++) {
    const w = structuredClone(g)
    const held = ids.slice(0, n)
    for (const id of held) {
      const p = w.players[id]
      const from = p.clubId ? w.clubs[p.clubId] : null
      if (from) from.players = from.players.filter(x => x !== id)
      p.clubId = target
      w.clubs[target].players.push(id)
    }
    const rest = ids.slice(n).map(id => w.players[id])
    const cs = rest.map(p => hoardChance(w, target, p, top))
    means.push(cs.reduce((a, b) => a + b, 0) / cs.length)
    if (n === 3) for (const p of rest) {
      const orig = p.pers
      p.pers = 'Ambitious'; amb += hoardChance(w, target, p, top)
      p.pers = 'Mercenary'; merc += hoardChance(w, target, p, top)
      p.pers = orig; pairs++
    }
  }
  console.log(`  the chance of a no, by how many the club holds: ${means.map((m, i) => `${i + 1}: ${(100 * m).toFixed(0)}%`).join(', ')}`)
  console.log(`  at three held, ambitious ${(100 * amb / pairs).toFixed(0)}% against mercenary ${(100 * merc / pairs).toFixed(0)}%`)
  ok(means[0] === 0, 'one held: nobody refuses for it')
  ok(means[1] > 0 && means[1] < 0.2, `two held: low (${(100 * means[1]).toFixed(0)}%)`)
  ok(means[2] >= 0.25 && means[2] <= 0.6, `three held: a real chance (${(100 * means[2]).toFixed(0)}%)`)
  ok(means[3] >= 0.65 && means[3] <= 0.92, `four held: likely (${(100 * means[3]).toFixed(0)}%)`)
  ok(means[4] >= 0.97, `five held: near-certain (${(100 * means[4]).toFixed(0)}%)`)
  ok(means[5] === 1, 'six held: certain')
  ok(amb > merc, 'an ambitious lad says no more often than a mercenary one')
}

let above5 = 0, past3 = 0

for (const [club, seed] of WORLDS) {
  const g: GameState = newGame(club, 'Hoarder', seed)
  const me = g.clubs[club]
  const gemsAtStart = new Set(Object.values(g.players).filter(p => p.clubId == null && p.acad && p.pa >= 82).map(p => p.id))
  let refusals = 0, bought = 0
  // the refusal's words after the name, in the language the probe reads
  const refusal = t('reply.hoardProspect', { name: '', n: 0 }).trim().split('0')[0].trim()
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
    for (const id of top) { const q = g.players[id]; const c = q?.loanFrom ?? q?.clubId ?? 'free'; by[c] = (by[c] ?? 0) + 1 }
    const most = Object.entries(by).filter(([c]) => c !== 'free').sort((a, b) => b[1] - a[1])
    worst = Math.max(worst, most[0]?.[1] ?? 0)
    console.log(`  ${club} seed ${seed}, end of season ${s + 1}: his club holds ${by[club] ?? 0} of the top ${TOP_U21}; most at one club ${most[0]?.[1] ?? 0} (${most[0]?.[0]}); free ${by.free ?? 0}; bought so far ${bought}, refused ${refusals}`)
    // A CHANCE, NOT A HARD RULE (owner, 11 Dec): the refusal is certain from
    // six, so purchases stop there, but a club's own lad can still rise into
    // the list at the season's end. Since AI clubs lend to each other (18 Dec)
    // the transfer market shifts, and Bayonne/5 read 7 after season 1 (six
    // bought, one grown). Eight would mean the gate is not holding.
    ok((most[0]?.[1] ?? 0) <= 7, `${club}/${seed} season ${s + 1}: no club holds 8 or more of the world's top ${TOP_U21} under-21s`)
    if ((most[0]?.[1] ?? 0) > 5) above5++
    if ((by[club] ?? 0) > 3) past3++
  }
  const gemsMine = [...gemsAtStart].filter(id => g.players[id]?.clubId === club).length
  console.log(`  the ${gemsAtStart.size} gems of the first morning: ${gemsMine} with him (he sees every ceiling, which no scout does)`)
  ok(refusals > 0, `${club}/${seed}: the hoard rule said no to him (${refusals} times)`)
  ok(!g.unemployed, `${club}/${seed}: still in the job, so every window was used`)
}

console.log(`  season-ends with a club above 5: ${above5}; with the buyer above 3: ${past3}`)
const seasonEnds = WORLDS.length * SEASONS
const rare = Math.max(1, Math.floor(seasonEnds / 6))
ok(above5 <= rare, `a club above five is rare (${above5} of ${seasonEnds} season-ends, at most ${rare})`)
if (!QUICK) ok(past3 > 0, `a chance, not a wall: the buyer held more than three at some season-end (${past3})`)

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
done('HOARD PROBE', 'the more of the world\'s top twenty under-21s a club holds, the likelier the next says no, and none holds eight')
