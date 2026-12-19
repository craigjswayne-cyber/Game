// EDGE QA (2.0.0 RC, step3): money, free agents, philosophy clash, squad bounds,
// morale extremes, job change. Engine only. Prints REPORT lines and FAIL lines.
// Run: VITE_RELEASE2=step3 npx vite-node scripts/qa/edge-econ.ts
import { newGame } from '../../src/game/newgame'
import { processWeekAndAdvance } from '../../src/game/season'
import { userFixtureThisWeek } from '../../src/game/season/whose'
import { R2 } from '../../src/game/release2'
import { releasable, releaseOutlook, releaseToBudget, flowAhead, releaseBlock } from '../../src/game/treasury'
import { cashReserve } from '../../src/game/treasury'
import { releasePlayer, RELEASE_FLOOR } from '../../src/game/release'
import { offerFreeAgent, freeAgentDemand, signFreeAgent } from '../../src/game/ai'
import { seenValue } from '../../src/game/scout'
import { clashCost, clubClash, noteClash } from '../../src/game/philclash'
import { COACHING_STYLES } from '../../src/game/tactics'
import { SQUAD_LIMIT, seniorsOf } from '../../src/game/transferRules'
import { sackManager, applyForJob, answerJobOffer } from '../../src/game/jobs'
import { absWeek, SEASON_WEEKS, type GameState } from '../../src/game/model'
import { LEDGER_WEEKS } from '../../src/game/model/calendar'

const want = (n: string) => !process.env.SECS || process.env.SECS.includes(n)
let fails = 0
const FAIL = (m: string) => { fails++; console.log('FAIL  ' + m) }
const REP = (m: string) => console.log('REPORT ' + m)
const M = (n: number) => `£${(n / 1e6).toFixed(2)}m`
console.log('R2', JSON.stringify(R2))

function nanScan(g: GameState): string[] {
  const out: string[] = []
  const scan = (v: unknown, path: string, d: number) => {
    if (d > 9 || out.length > 5) return
    if (typeof v === 'number' && !Number.isFinite(v)) out.push(`${path}=${v}`)
    else if (Array.isArray(v)) v.forEach((x, i) => scan(x, `${path}[${i}]`, d + 1))
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) scan(x, `${path}.${k}`, d + 1)
  }
  scan(g, 'g', 0)
  return out
}
function weeks(g: GameState, n: number) { for (let i = 0; i < n; i++) processWeekAndAdvance(g) }
function toWeek(g: GameState, w: number) { let guard = 0; while (g.week < w && guard++ < 80) processWeekAndAdvance(g) }

if (want('1')) {
// ---------- 1. THE FLOAT (M12) ----------
console.log('\n--- 1. float / red rule')
{
  const g = newGame('leicester', 'Edge', 101)
  const c = g.clubs[g.userClubId]
  const conf0 = c.boardConfidence
  const most = releasable(g)
  const out = releaseOutlook(g, most)
  REP(`wk${g.week} balance ${M(c.balance)} budget ${M(c.budget)} reserve(float) ${M(cashReserve(g))} releasable ${M(most)} flowAhead8 ${M(flowAhead(g))} outlook now ${M(out.now)} ahead ${M(out.ahead)} red ${M(out.red)}`)
  const r = releaseToBudget(g, most)
  REP(`move all: ok=${r.ok} conf ${conf0} -> ${c.boardConfidence.toFixed(1)} budget ${M(c.budget)}`)
  // play on: does the board/insolvency bite?
  let minBal = c.balance, minConf = c.boardConfidence
  for (let i = 0; i < 12; i++) { processWeekAndAdvance(g); minBal = Math.min(minBal, c.balance); minConf = Math.min(minConf, c.boardConfidence) }
  REP(`after 12 weeks without spending: balance ${M(c.balance)} (min ${M(minBal)}), conf ${c.boardConfidence.toFixed(1)} (min ${minConf.toFixed(1)}), unemployed ${!!g.unemployed}`)
}
{
  // late-season horizon: the eight weeks are clipped at the ledger's end
  const g = newGame('leicester', 'Edge', 102)
  const c = g.clubs[g.userClubId]
  toWeek(g, LEDGER_WEEKS - 1)
  c.boardConfidence = 70
  const most = releasable(g)
  const out = releaseOutlook(g, most)
  const flow = flowAhead(g)
  const conf0 = c.boardConfidence
  const r = releaseToBudget(g, most)
  REP(`late season wk${g.week}: releasable ${M(most)} flowAhead(clipped) ${M(flow)} red ${M(out.red)}; move ok=${r.ok} conf ${conf0} -> ${c.boardConfidence.toFixed(1)}`)
  // spend the whole budget on a fee-free pathway is not possible; simulate the fee leaving: a real transfer
  // instead look at what the season end does with the allowance
  const s0 = g.season
  let minBal = c.balance
  let guard = 0
  while (g.season === s0 && guard++ < 20) { processWeekAndAdvance(g); minBal = Math.min(minBal, c.balance) }
  const c2 = g.clubs[g.userClubId]
  REP(`through rollover: budget now ${M(c2.budget)} (re-set from scratch), balance ${M(c2.balance)}, min ${M(minBal)}`)
}
{
  // already in the red: can money still be moved? (expect blocked)
  const g = newGame('leicester', 'Edge', 103)
  const c = g.clubs[g.userClubId]
  c.balance = -3_000_000
  const b = releaseBlock(g)
  const r = releaseToBudget(g, 1_000_000)
  if (r.ok) FAIL(`a club £3m overdrawn could still move money into the budget: ${r.msg}`)
  else REP(`overdrawn: blocked (${b})`)
  // play 10 weeks overdrawn, check no NaN, board reacts
  const conf0 = c.boardConfidence
  weeks(g, 10)
  REP(`10 weeks at -£3m start: balance ${M(g.clubs['leicester'].balance)}, conf ${conf0} -> ${g.clubs['leicester'].boardConfidence.toFixed(1)}, unemployed ${!!g.unemployed}, NaN ${nanScan(g).join(';') || 'none'}`)
}
{
  // budget zero and negative: does anything go NaN or allow signings?
  const g = newGame('leicester', 'Edge', 104)
  const c = g.clubs[g.userClubId]
  c.budget = -1_000_000
  weeks(g, 3)
  REP(`negative budget after 3 weeks: budget ${M(g.clubs['leicester'].budget)} NaN ${nanScan(g).join(';') || 'none'}`)
}

}
if (want('2')) {
// ---------- 2. FREE AGENTS AT £0 (M13) ----------
console.log('\n--- 2. free agents')
for (const wk of [1, 20]) {
  const g = newGame('leicester', 'Edge', 200 + wk)
  toWeek(g, wk)
  const fa = Object.values(g.players).filter(p => p.clubId == null && !p.retiring).sort((a, b) => b.ca - a.ca)
  const top = fa.slice(0, 5)
  REP(`week ${wk}: ${fa.length} free agents; best CA ${top.map(p => `${p.name.split(' ').pop()} ca${p.ca} age${p.age} value ${M(p.value)} shown ${M(seenValue(g, p))} asks ${Math.round(freeAgentDemand(p, 2))}/wk`).join(' | ')}`)
  // the user's top-23 average CA to compare
  const mine = g.clubs[g.userClubId].players.map(id => g.players[id]).sort((a, b) => b.ca - a.ca).slice(0, 23)
  REP(`  Leicester top-23 mean CA ${(mine.reduce((s, p) => s + p.ca, 0) / 23).toFixed(1)}`)
  // sign the best at asking: does it go through, at what wage vs his value?
  const p = top[0]
  if (p) {
    const ask = freeAgentDemand(p, 2)
    const r = offerFreeAgent(g, p.id, ask, 2)
    REP(`  sign best (${p.name}) at ask ${ask}/wk: ok=${r.ok} ${r.msg.slice(0, 90)}`)
    // lowball at 80%: counter?
    const q = top[1]
    if (q) { const r2 = offerFreeAgent(g, q.id, Math.round(freeAgentDemand(q, 2) * 0.8 / 50) * 50, 2); REP(`  80% offer to ${q.name}: ok=${r2.ok} counter=${r2.counter ?? '-'} ${r2.msg.slice(0, 80)}`) }
  }
  // sort-by-value: every free agent ties at 0
  const shown = new Set(fa.map(p => seenValue(g, p)))
  REP(`  distinct shown values among free agents: ${shown.size} (${[...shown].slice(0, 3).join(',')})`)
}

}
if (want('3')) {
// ---------- 3. PHILOSOPHY CLASH (M2): dodges ----------
console.log('\n--- 3. philosophy clash')
{
  const off = COACHING_STYLES.find(s => s.id === 'offload')!
  const g = newGame('leicester', 'Edge', 301)
  g.mgrStyle = off.id
  const c = g.clubs[g.userClubId]
  Object.assign(c.tactic, off.tactic)
  const inLine = { ...c.tactic }
  const kick = { ...c.tactic, kicking: 90 }
  // (a) warm-up: one week with the clash, noted as a match would note it, then in line
  Object.assign(c.tactic, kick)
  noteClash(g, c)
  const fresh = clashCost(g, c)
  Object.assign(c.tactic, inLine)
  weeks(g, 5)
  Object.assign(c.tactic, kick)
  const after = clashCost(g, c)
  REP(`(a) clash noted in week 1 then plan in line 5 weeks: cost fresh ${(fresh * 100).toFixed(1)}% -> when used again ${(after * 100).toFixed(1)}%`)
  if (fresh > 0 && after === 0) FAIL('philosophy clash: the squad "gets used to" a plan it never played. One appearance of the clashing plan starts a calendar clock; four weeks later the plan is free for ever, even if it was never used again (philclash.ts clashWeeks counts calendar weeks since first use)')
  // (b) across seasons: the record never expires
  const s0 = g.season
  let guard = 0
  Object.assign(c.tactic, inLine)
  while (g.season === s0 && guard++ < 60) processWeekAndAdvance(g)
  Object.assign(g.clubs[g.userClubId].tactic, kick)
  REP(`(b) next season, same clash: cost ${(clashCost(g, g.clubs[g.userClubId]) * 100).toFixed(2)}% (record since ${g.clubs[g.userClubId].clash?.since}, now ${absWeek(g.season, g.week)})`)
  // (c) alternate two clashes: does flipping reset (penalise) or dodge?
  const g2 = newGame('leicester', 'Edge', 302)
  g2.mgrStyle = off.id
  const c2 = g2.clubs[g2.userClubId]
  Object.assign(c2.tactic, off.tactic)
  const tempoDown = { ...off.tactic, tempo: 15 } as typeof c2.tactic
  const costs: string[] = []
  for (let i = 0; i < 6; i++) {
    Object.assign(c2.tactic, i % 2 ? kick : tempoDown)
    noteClash(g2, c2)
    costs.push((clashCost(g2, c2) * 100).toFixed(1))
    processWeekAndAdvance(g2)
  }
  REP(`(c) alternating kicking-up / tempo-down clashes each week: costs ${costs.join(', ')} %`)
}
{
  // (d) a new job: the manager's philosophy against the inherited plan
  const g = newGame('leicester', 'Edge', 303)
  g.mgrStyle = 'offload'
  weeks(g, 6)
  sackManager(g, 'news.sacked')
  let hired = false, guard = 0
  while (!hired && guard++ < 30) {
    for (const v of [...(g.vacancies ?? [])]) { if (!g.unemployed) break; applyForJob(g, v.clubId); if (g.jobOffer) answerJobOffer(g, true) }
    if (!g.unemployed) { hired = true; break }
    processWeekAndAdvance(g)
  }
  if (hired) {
    const nc = g.clubs[g.userClubId]
    const cl = clubClash(g, nc)
    REP(`(d) re-hired at ${nc.id} in season ${g.season} week ${g.week}: inherited plan clashes with his offload philosophy: ${cl ? `${cl.axis} ${cl.dir} degree ${cl.degree.toFixed(2)}, cost ${(clashCost(g, nc) * 100).toFixed(1)}%` : 'no'}; NaN ${nanScan(g).join(';') || 'none'}`)
  } else REP(`(d) not re-hired within 30 weeks (vacancies ${g.vacancies?.length})`)
}

}
if (want('4')) {
// ---------- 4. SQUAD BOUNDS ----------
console.log('\n--- 4. squad bounds')
{
  const g = newGame('leicester', 'Edge', 401)
  const c = g.clubs[g.userClubId]
  c.balance = 50_000_000
  const ids = [...c.players].filter(id => !g.players[id].acad).sort((a, b) => g.players[a].ca - g.players[b].ca)
  let released = 0, lastBlock = ''
  for (const id of ids) { const r = releasePlayer(g, id); if (r.ok) released++; else lastBlock = r.k }
  const seniors = c.players.filter(id => !g.players[id].acad).length
  REP(`release down: released ${released}, seniors left ${seniors} (floor ${RELEASE_FLOOR}), last refusal ${lastBlock}`)
  if (seniors < RELEASE_FLOOR) FAIL(`released below the floor: ${seniors}`)
  // now play 8 weeks with the minimum: injuries + cards; does anything break?
  let forfeits = 0, short = 0
  for (let i = 0; i < 10; i++) {
    const fx = userFixtureThisWeek(g)
    processWeekAndAdvance(g)
    if (fx) { const f = g.fixtures.find(x => x.id === fx.id); if (f && (f as any).forfeit) forfeits++ }
    const fit = g.clubs[g.userClubId].players.filter(id => !g.players[id].injury).length
    if (fit < 23) short++
  }
  REP(`10 weeks at the floor: weeks with <23 fit ${short}, forfeits ${forfeits}, NaN ${nanScan(g).join(';') || 'none'}`)
}
{
  const g = newGame('leicester', 'Edge', 402)
  const c = g.clubs[g.userClubId]
  c.balance = 80_000_000; c.budget = 80_000_000
  const fa = Object.values(g.players).filter(p => p.clubId == null && !p.retiring).sort((a, b) => b.ca - a.ca)
  let signed = 0, lastMsg = ''
  ;(g as any).wageBoost = 50_000_000
  for (const p of fa) { const r = offerFreeAgent(g, p.id, freeAgentDemand(p, 2), 2); if (r.ok) signed++; else lastMsg = r.msg; if (seniorsOf(g, c) > SQUAD_LIMIT + 2) break }
  REP(`sign up: signed ${signed}, seniors ${seniorsOf(g, c)} (limit ${SQUAD_LIMIT}), last refusal: ${lastMsg.slice(0, 100)}`)
  if (seniorsOf(g, c) > SQUAD_LIMIT) FAIL(`signed past the ${SQUAD_LIMIT} limit: ${seniorsOf(g, c)}`)
  weeks(g, 4)
  REP(`4 weeks bloated: NaN ${nanScan(g).join(';') || 'none'}`)
}

}
if (want('5')) {
// ---------- 5. MORALE EXTREMES ----------
console.log('\n--- 5. morale extremes')
for (const m of [1, 10, 0, 11, -5, 99]) {
  const g = newGame('leicester', 'Edge', 500)
  for (const id of g.clubs[g.userClubId].players) g.players[id].morale = m
  try { weeks(g, 4) } catch (e) { FAIL(`morale ${m}: threw ${(e as Error).message}`); continue }
  const ms = g.clubs[g.userClubId].players.map(id => g.players[id].morale)
  const lo = Math.min(...ms), hi = Math.max(...ms)
  REP(`morale set ${m}: after 4 weeks range ${lo.toFixed(2)}..${hi.toFixed(2)} NaN ${nanScan(g).join(';') || 'none'}`)
  if (lo < 1 || hi > 10) FAIL(`morale left the 1-10 range after starting at ${m}: ${lo}..${hi}`)
}

}
console.log(fails ? `EDGE ECON FAILED (${fails})` : 'EDGE ECON done (no FAIL)')
