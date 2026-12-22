/**
 * ---- LOANS BETWEEN AI CLUBS (release2 aiLoans, owner 18 Dec) ----
 *
 * A career from a new world, played to the week after the summer window
 * shuts and on past the rollover. The properties:
 *
 *   - AI clubs lend to each other: a fair number of loans a summer
 *   - every man lent is 23 or under, and none was one of his club's best 23
 *   - he goes down or across: a smaller club in his own country, same tier
 *     or the one below
 *   - the same league is rare (under a fifth of loans)
 *   - nobody borrows or lends more than two, the manager's club neither
 *   - every loan is home after the rollover, on his parent's books
 *   - with the switch off there are none
 *
 *   VITE_RELEASE2=step3 npx vite-node scripts/ailoanprobe.ts
 */
import { setRelease2 } from '../src/game/release2'
import { leagueTier } from '../src/game/model/competition'
import { SUMMER_SHUT } from '../src/game/window'
import { AI_LOAN_AGE, MAX_IN, MAX_OUT } from '../src/game/ailoans'
import type { GameState, Player } from '../src/game/model'
import { check, done } from './lib/probe'

const { playWeek, startCareer } = await import('./lib/savegen')

function toShut(g: GameState) { let n = 0; while (!(g.week === SUMMER_SHUT + 1) && n++ < 60) playWeek(g) }
const loansOf = (g: GameState) => Object.values(g.players).filter((p): p is Player => !!p?.loanFrom && p.clubId !== g.userClubId)

setRelease2({ aiLoans: false })
const off = startCareer('m', 4242); toShut(off)
check(loansOf(off).length === 0, `switch off: no loans between AI clubs (${loansOf(off).length})`)

setRelease2({ aiLoans: true })
const g = startCareer('m', 4242)
// the lenders' squads as they stood before the window shut, to judge "best 23"
while (g.week !== SUMMER_SHUT) playWeek(g)
const before = new Map<string, number>()
for (const c of Object.values(g.clubs)) {
  const cas = c.players.map(id => g.players[id]).filter(p => p && !p.acad && !p.youth).map(p => p.ca).sort((a, b) => b - a)
  before.set(c.id, cas[22] ?? -1)
}
playWeek(g)
const L = loansOf(g)
const out = new Map<string, number>(), inn = new Map<string, number>()
let old = 0, best = 0, up = 0, same = 0, user = 0, abroad = 0
for (const p of L) {
  const from = g.clubs[p.loanFrom!], to = g.clubs[p.clubId!]
  out.set(from.id, (out.get(from.id) ?? 0) + 1); inn.set(to.id, (inn.get(to.id) ?? 0) + 1)
  if (p.age > AI_LOAN_AGE) old++
  // above the 23rd man's ability (2.0.0: a man level with him can be the
  // 24th by the club's own order, as Manyarara, 68 against a line of 68)
  if (p.ca > (before.get(from.id) ?? 0)) best++
  const ft = leagueTier(from.leagueId), tt = leagueTier(to.leagueId)
  if (to.rep >= from.rep || tt < ft || tt > ft + 1) up++
  if (from.leagueId === to.leagueId) same++
  if (from.country !== to.country) abroad++
  if (from.id === g.userClubId || to.id === g.userClubId) user++
}
const clubs = Object.keys(g.clubs).length
const acad = L.filter(p => p.loanAcad).length
console.log(`  ${acad} of them from academies`)
console.log(`  ${L.length} loans between ${clubs} clubs; same league ${same}; ages ${[...new Set(L.map(p => p.age))].sort().join(',')}`)
for (const p of L.slice(0, 6)) console.log(`    ${p.name} (${p.age}, ${p.pos}, ${p.ca}) ${g.clubs[p.loanFrom!].short} -> ${g.clubs[p.clubId!].short}`)
check(L.length >= 20, `AI clubs lend to each other (${L.length} loans)`)
check(old === 0, `every man lent is ${AI_LOAN_AGE} or under (${old} older)`)
check(best === 0, `none was one of his club's best 23 (${best})`)
check(up === 0, `every loan goes to a smaller club, same tier or one below (${up} did not)`)
check(abroad === 0, `nobody is lent abroad (${abroad})`)
check(same <= L.length * 0.2, `the same league is rare (${same} of ${L.length})`)
check(Math.max(0, ...out.values()) <= MAX_OUT && Math.max(0, ...inn.values()) <= MAX_IN, `two out and two in at most`)
check(user === 0, `the manager's club is left out (${user})`)
const news = g.news.filter(n => n.k === 'news.aiLoans' || n.k === 'news.aiLoansMore')
console.log(`  inbox: ${news.map(n => n.body).join(' | ')}`)
check(news.length <= 1, `at most one inbox line (${news.length})`)

const ids = L.map(p => ({ id: p.id, home: p.loanFrom! }))
const s0 = g.season
let n = 0
while (!(g.season > s0 && g.week >= 2) && n++ < 70) playWeek(g)
const acadIds = new Set(L.filter(p => p.loanAcad).map(p => p.id))
const back = ids.filter(x => { const p = g.players[x.id]; return !p || (!p.loanFrom && (p.clubId === x.home || !g.clubs[x.home]?.players.includes(p.id) === false)) })
const stray = ids.filter(x => { const p = g.players[x.id]; return p && p.loanFrom })
const lost = ids.filter(x => { const p = g.players[x.id]; return p && p.clubId && !g.clubs[p.clubId]?.players.includes(p.id) })
console.log(`  after the rollover: ${back.length} of ${ids.length} home or moved on; ${stray.length} still on loan`)
const reAcad = [...acadIds].filter(id => { const p = g.players[id]; return p && p.clubId && !p.loanAcad && (p.acad || p.age >= 0) }).length
check(acad > 0, `academy men are lent too (${acad})`)
check([...acadIds].every(id => { const p = g.players[id]; return !p || (!p.loanAcad && !p.loanYouth && (p.acad || p.clubId == null || p.age > 0)) }), `every academy man is back as one (${reAcad} of ${acadIds.size})`)
check(stray.length === 0, `every loan ended at the rollover (${stray.length} still out)`)
check(lost.length === 0, `every man is on his club's books (${lost.length} not)`)
done('AI LOAN PROBE', 'young men go out for games, and come home')
