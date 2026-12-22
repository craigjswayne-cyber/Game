/**
 * ---- THE PHILOSOPHY AND THE PLAN (Craig, 12 Dec, M2; philclash.ts) ----
 *
 *   1. WHAT CLASHES. A plan on the other side of the middle from the
 *      philosophy clashes; one that only tones it down does not; the
 *      balanced style and an old save (no style) never do.
 *   2. HOW MUCH, AND HOW IT FADES. Full pull, first week: 6% off attack and
 *      kicking, 3% off the breakdown; a quarter less each week; gone in the
 *      fifth. A different clash starts the clock again; going back to a
 *      known one does not.
 *   3. ON THE PITCH. The same fixture, the same dice: the side's units at
 *      kick-off carry exactly that cost, and nothing else moves.
 *   4. FAIR TO AI CLUBS. Over a season, an AI club only clashes when its
 *      coach sets a one-week plan against the manager that turns his own
 *      idea upside down, and it pays the same price for it. Reported.
 *   5. WHAT IT COSTS IN RESULTS. The manager's own fixtures, paired: the
 *      same tactic with a clashing philosophy against no philosophy, on the
 *      same dice, fresh (the worst case). Reported.
 *   6. SAVES. An old save has no style and plays as before; a damaged one
 *      loses the style, never the career.
 *
 *   7. FAIRER (release2 philClashFair; QA M3 and E2, 16 Dec). Half the
 *      cost; the squad learns the plan by matches played with it, not by
 *      weeks; unused it fades; a new season or a mostly new XV starts it
 *      again; the Tactics line gives the cost and the matches left. Sections
 *      1 to 5 read the rule as it was (switch off); 5 is run again with it on.
 *
 * Run: npx vite-node scripts/philclashprobe.ts   (PROBE_QUICK=1 skips 4-5)
 */
import { newGame } from '../src/game/newgame'
import { processWeekAndAdvance } from '../src/game/season'
import { userFixtureThisWeek } from '../src/game/season/whose'
import { simMatch } from '../src/game/matchEngine'
import { beginMatch } from '../src/game/match/begin'
import { mulberry32 } from '../src/game/rng'
import { migrate } from '../src/game/save'
import { absWeek, type GameState } from '../src/game/model'
import { setRelease2 } from '../src/game/release2'
import { CLASH_MATCHES, CLASH_MAX_FAIR, clashMatchesLeft, noteClashPlayed } from '../src/game/philclash'
import { CLASH_MAX, clashCost, clashOf, clashWords, clubClash, noteClash, philosophyDials } from '../src/game/philclash'
import { COACHING_STYLES } from '../src/game/tactics'
import { ok, done } from './lib/probe'

const QUICK = !!process.env.PROBE_QUICK
setRelease2({ fixPhilClash: true, philClashFair: false })
const near = (a: number, b: number, eps = 1e-9) => Math.abs(a - b) <= eps
const offload = COACHING_STYLES.find(s => s.id === 'offload')!.tactic as Record<string, number>
const forwards = COACHING_STYLES.find(s => s.id === 'forwards')!.tactic as Record<string, number>
const expansive = COACHING_STYLES.find(s => s.id === 'expansive')!.tactic as Record<string, number>

console.log('\n--- 1. what clashes\n')
{
  const base = { style: 72, tempo: 62, kicking: 30, aggression: 56 }
  ok(clashOf(offload, base) == null, 'the philosophy\'s own dials never clash')
  ok(clashOf(offload, { ...base, kicking: 45 }) == null, 'toning it down (offload, kicking 45) is not a clash')
  const k70 = clashOf(offload, { ...base, kicking: 70 })
  ok(k70?.axis === 'kicking' && k70.dir === 'up' && near(k70.degree, 0.5), `offload with kicking 70 clashes on kicking, half pull (${k70?.degree})`)
  const k90 = clashOf(offload, { ...base, kicking: 90 })
  ok(k90 != null && near(k90.degree, 1), `offload with kicking 90 is a full pull (${k90?.degree})`)
  const two = clashOf(forwards, { style: 80, tempo: 50, kicking: 30, aggression: 30 })
  ok(two?.axis === 'style' && two.axes.length === 3 && two.degree <= 1, `several dials: the worst one counts, they do not stack (${two?.axes.join(',')} ${two?.degree.toFixed(2)})`)
  ok(clashOf({}, base) == null && clashOf(null, base) == null, 'the balanced style (no view) and no style never clash')
}

console.log('\n--- 2. how much, and how it fades\n')
{
  const g = newGame('leicester', 'Clash', 77)
  const club = g.clubs[g.userClubId]
  ok(philosophyDials(g, club) == null && clashCost(g, club) === 0, 'a career with no style chosen (every old save) has no clash')
  g.mgrStyle = 'offload'
  Object.assign(club.tactic, offload, { kicking: 90 })
  const c = clubClash(g, club)!
  ok(near(clashCost(g, club), CLASH_MAX), `fresh and full: ${(clashCost(g, club) * 100).toFixed(1)}% off attack and kicking`)
  noteClash(g, club)
  const now = absWeek(g.season, g.week)
  const costs = [0, 1, 2, 3, 4, 5].map(k => { club.clash = { sig: c.sig, since: now - k }; return clashCost(g, club) })
  ok(costs.every((x, k) => near(x, CLASH_MAX * Math.max(0, 1 - k / 4))), `fades a quarter a week, gone in the fifth (${costs.map(x => (x * 100).toFixed(1)).join(' / ')}%)`)
  club.clash = { sig: c.sig, since: now - 6 }
  Object.assign(club.tactic, offload)
  noteClash(g, club)
  ok(club.clash.sig === c.sig, 'back in line: the squad remembers the plan it learned')
  Object.assign(club.tactic, offload, { kicking: 90 })
  ok(clashCost(g, club) === 0, 'so going back to it costs nothing')
  Object.assign(club.tactic, offload, { kicking: 30, style: 20 })
  ok(near(clashCost(g, club), CLASH_MAX * clubClash(g, club)!.degree), 'a different clash starts the clock again')
  const w = clashWords(g, 'tactics')
  ok(!!w && w.length === 2 && !/[{}]/.test(w.join(' ')), `the assistant says so in two sentences: "${w?.join(' ')}"`)
  const mw = clashWords(g, 'match')
  ok(!!mw && !/[{}]/.test(mw.join(' ')), `and on the touchline: "${mw?.join(' ')}"`)
  club.clash = { sig: clubClash(g, club)!.sig, since: now - 4 }
  ok(clashWords(g, 'tactics') == null, 'and says nothing once the squad are used to it')
}

console.log('\n--- 3. on the pitch\n')
{
  const units = (style?: string) => {
    const g = newGame('leicester', 'Clash', 78)
    const club = g.clubs[g.userClubId]
    Object.assign(club.tactic, offload, { kicking: 90 })
    if (style) g.mgrStyle = style
    const fx = g.fixtures.find(f => f.homeId === club.id || f.awayId === club.id)!
    const ctx = beginMatch(g, fx, mulberry32(5), true)
    const me = ctx.home.teamId === club.id ? ctx.home : ctx.away
    const them = ctx.home.teamId === club.id ? ctx.away : ctx.home
    return { me: { ...me.units }, them: { ...them.units } }
  }
  const a = units(), b = units('offload')
  ok(near(b.me.attack / a.me.attack, 1 - CLASH_MAX, 1e-6) && near(b.me.kicking / a.me.kicking, 1 - CLASH_MAX, 1e-6) && near(b.me.breakdown / a.me.breakdown, 1 - CLASH_MAX / 2, 1e-6),
    `kick-off units: attack x${(b.me.attack / a.me.attack).toFixed(3)}, kicking x${(b.me.kicking / a.me.kicking).toFixed(3)}, breakdown x${(b.me.breakdown / a.me.breakdown).toFixed(3)}`)
  ok(near(b.me.defence, a.me.defence) && near(b.me.scrum, a.me.scrum) && near(b.me.lineout, a.me.lineout), 'defence and the set piece untouched')
  ok(JSON.stringify(a.them) === JSON.stringify(b.them), 'and the other side not at all')
}

if (!QUICK) {
  console.log('\n--- 4. fair to AI clubs: a season of Leicester\'s opponents\n')
  {
    const g = newGame('leicester', 'Clash', 79)
    let weeks = 0, oppClash = 0, oppCost = 0, others = 0
    const s0 = g.season
    while (g.season === s0) {
      const fx = userFixtureThisWeek(g)
      const oppId = fx ? (fx.homeId === g.userClubId ? fx.awayId : fx.homeId) : null
      for (const c of Object.values(g.clubs)) {
        if (c.id === g.userClubId) continue
        const cl = clubClash(g, c)
        if (!cl) continue
        if (c.id === oppId) { oppClash++; oppCost += clashCost(g, c) } else others++
      }
      if (oppId && g.clubs[oppId]) weeks++
      processWeekAndAdvance(g)
    }
    ok(others === 0, `no AI club clashes on its own: its dials are its coach's (${others} clashes away from the manager's fixtures)`)
    console.log(`  info  ${oppClash} of ${weeks} opponents set a plan against the manager that turned their own idea over, paying ${oppClash ? (100 * oppCost / oppClash).toFixed(1) : '0'}% on average that day`)
  }

  const costInResults = (fair: boolean) => {
    setRelease2({ philClashFair: fair })
    console.log(`\n--- 5${fair ? 'b' : ''}. what it costs in results: the manager's fixtures, paired, fresh${fair ? ' (philClashFair on)' : ''}\n`)
    const WORLDS: [string, number][] = [['leicester', 11], ['bath', 22], ['toulouse', 33], ['leinster', 44]]
    let n = 0, marginA = 0, marginB = 0, winA = 0, winB = 0, ptsA = 0, ptsB = 0
    for (const [clubId, seed] of WORLDS) {
      const play = (style?: string) => {
        const g = newGame(clubId, 'Clash', seed)
        const club = g.clubs[g.userClubId]
        Object.assign(club.tactic, expansive)
        if (style) g.mgrStyle = style
        const fxs = g.fixtures.filter(f => (f.homeId === club.id || f.awayId === club.id) && g.clubs[f.homeId] && g.clubs[f.awayId] && f.compId !== 'fr').slice(0, 18)
        // every match on rested legs: back to the first morning's condition,
        // sharpness and fitness after each one, so the pair differs by the
        // clash alone and not by eighteen matches without a week's rest
        const rested = new Map(Object.values(g.players).map(p => [p.id, JSON.stringify({ cond: p.cond, sharp: p.sharp, injury: p.injury, bans: p.bans, form: p.form, morale: p.morale })]))
        return fxs.map((fx, i) => {
          for (const [id, v] of rested) Object.assign(g.players[id], JSON.parse(v))
          club.clash = undefined // fresh every match: the worst case
          const r = simMatch(g, fx, mulberry32(seed * 7777 + i), false)
          const ev = r.events, last = ev[ev.length - 1]
          const hs = last?.homeScore ?? fx.homeScore, as = last?.awayScore ?? fx.awayScore
          const mine = fx.homeId === club.id ? hs - as : as - hs
          return { m: mine, pts: fx.homeId === club.id ? hs : as }
        })
      }
      const A = play(), B = play('forwards')
      A.forEach((a, i) => { const b = B[i]; n++; marginA += a.m; marginB += b.m; winA += a.m > 0 ? 1 : 0; winB += b.m > 0 ? 1 : 0; ptsA += a.pts; ptsB += b.pts })
    }
    const f = (x: number) => (x / n).toFixed(2)
    const deg = clashOf(forwards, { ...{ style: 50, tempo: 50, kicking: 50, aggression: 50 }, ...expansive } as never)!.degree
    console.log(`  info  ${n} fixtures, the expansive plan under a forward-dominance philosophy (pull ${deg.toFixed(2)}, ${((fair ? CLASH_MAX_FAIR : CLASH_MAX) * deg * 100).toFixed(1)}% fresh) against the same plan with no philosophy, every match fresh:`)
    console.log(`  info  margin ${f(marginA)} -> ${f(marginB)} a match; points scored ${f(ptsA)} -> ${f(ptsB)}; won ${(100 * winA / n).toFixed(1)}% -> ${(100 * winB / n).toFixed(1)}%`)
    ok(marginB <= marginA, 'a confused side is no better for it')
    ok((marginA - marginB) / n < (fair ? 3.5 : 6), `and the cost is modest: ${((marginA - marginB) / n).toFixed(2)} points of margin a match at its worst`)
    setRelease2({ philClashFair: false })
  }
  costInResults(false)
  costInResults(true)
}

console.log('\n--- 6. saves\n')
{
  const g = newGame('leicester', 'Clash', 80)
  const old = JSON.parse(JSON.stringify(g)) as GameState
  delete old.mgrStyle
  const m1 = migrate(old)
  ok(m1.mgrStyle === undefined && clashCost(m1, m1.clubs[m1.userClubId]) === 0, 'an old save has no style and no clash')
  const bad = JSON.parse(JSON.stringify(g)) as GameState & { mgrStyle: unknown }
  bad.mgrStyle = 'nonsense'
  ;(bad.clubs[bad.userClubId] as unknown as { clash: unknown }).clash = { sig: 3 }
  const m2 = migrate(bad as GameState)
  ok(m2.mgrStyle === undefined && m2.clubs[m2.userClubId].clash === undefined, 'a damaged style or clock is dropped, the career loads')
  g.mgrStyle = 'offload'
  const m3 = migrate(JSON.parse(JSON.stringify(g)))
  ok(m3.mgrStyle === 'offload', 'a chosen style survives a save and load')
}

console.log('\n--- 7. fairer (philClashFair on)\n')
{
  setRelease2({ fixPhilClash: true, philClashFair: true })
  const g = newGame('leicester', 'Clash', 81)
  const club = g.clubs[g.userClubId]
  g.mgrStyle = 'offload'
  Object.assign(club.tactic, offload, { kicking: 90 })
  const xv = (club.tactic.lineup ?? []).slice(0, 15)
  ok(xv.filter(x => x != null).length === 15, 'the sheet has fifteen')
  ok(near(clashCost(g, club), CLASH_MAX_FAIR) && near(CLASH_MAX_FAIR, CLASH_MAX / 2), `fresh and full: ${(clashCost(g, club) * 100).toFixed(1)}%, half of the old ${(CLASH_MAX * 100).toFixed(0)}%`)
  const c = clubClash(g, club)!
  noteClash(g, club)
  g.week += 3
  ok(near(clashCost(g, club), CLASH_MAX_FAIR), 'weeks alone teach nothing: three weeks on, never played, still fresh')
  const costs: number[] = [clashCost(g, club)]
  for (let k = 1; k <= CLASH_MATCHES; k++) { noteClashPlayed(g, club, 9000 + k, xv); noteClashPlayed(g, club, 9000 + k, xv); g.week++; costs.push(clashCost(g, club)) }
  ok(costs.every((x, k) => near(x, CLASH_MAX_FAIR * Math.max(0, 1 - k / CLASH_MATCHES))), `a quarter less for each match played with it, counted once a match, gone after ${CLASH_MATCHES} (${costs.map(x => (x * 100).toFixed(2)).join(' / ')}%)`)
  ok(clashWords(g, 'tactics') == null && clashMatchesLeft(g, club, c) === 0, 'learnt: the assistant says nothing')
  const learnt = g.week
  g.week = learnt + 3
  ok(clashCost(g, club) === 0, 'three weeks unused: still known')
  g.week = learnt + 5
  ok(near(clashCost(g, club), CLASH_MAX_FAIR * 0.5), `unused for longer, it fades: ${(clashCost(g, club) * 100).toFixed(2)}% six weeks after the last match with it`)
  g.week = learnt + 10
  ok(near(clashCost(g, club), CLASH_MAX_FAIR), 'and after ten weeks unused it is fresh again (the E2 exploit: played once in pre-season, free for good)')
  g.week = learnt
  ok(clashCost(g, club) === 0, '(back to the week it was learnt: known)')
  const other = Object.values(g.players).filter(p => p.clubId === club.id && !xv.includes(p.id)).map(p => p.id)
  const newXv = [...xv.slice(0, 7), ...other.slice(0, 8)]
  ok(near(clashCost(g, club, newXv), CLASH_MAX_FAIR), 'an XV where eight of fifteen have never played it starts again')
  ok(clashCost(g, club, [...xv.slice(0, 8), ...other.slice(0, 7)]) === 0, 'eight who know it are enough')
  g.season += 1
  ok(near(clashCost(g, club), CLASH_MAX_FAIR), 'a new season: fresh again')
  g.season -= 1
  noteClashPlayed(g, club, 9100, xv)
  const w = clashWords(g, 'tactics')
  ok(w == null, 'known: nothing said')
  club.clash = undefined
  const w2 = clashWords(g, 'tactics')
  ok(!!w2 && /3%/.test(w2[1]) && /4 more matches/.test(w2[1]) && !/[{}]/.test(w2.join(' ')), `the Tactics line names the cost and the matches left: "${w2?.join(' ')}"`)
  noteClashPlayed(g, club, 9101, xv); noteClashPlayed(g, club, 9102, xv); noteClashPlayed(g, club, 9103, xv)
  const w3 = clashWords(g, 'tactics')
  ok(!!w3 && /one more match /.test(w3[1]), `and the last one in the singular: "${w3?.[1]}"`)
  setRelease2({ philClashFair: false })
  ok(near(clashCost(g, club), CLASH_MAX * clashFade0(g)), 'switch off: the old rule reads the same record without fault')
}
function clashFade0(g: GameState): number { const club = g.clubs[g.userClubId]; const c = clubClash(g, club)!; return Math.max(0, 1 - Math.max(0, absWeek(g.season, g.week) - club.clash!.since) / 4) * c.degree }

done('PHILOSOPHY CLASH PROBE', 'a plan against the philosophy costs a modest, fading price, said in plain words, the same for every club')
