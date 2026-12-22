/**
 * QA SIM soak (2.0.0 pre-release audit, agent SIM, 16 Dec 2026). Test harness only.
 *
 * One career on autopilot for N seasons (Continue every week, the manager's own
 * match simmed with detail as soakhealth does), the whole world measured week
 * by week. Writes JSON to OUT.
 *
 *   CLUB=bath SEED=101 SEASONS=3 PRESET=step3|off GENDER=m|w NAT=SCO STYLE=offload KEEP=0|1 OUT=/tmp/x.json
 *   npx vite-node scripts/qa/simsoak.ts
 *
 * PRESET=off sets every release2 switch off (1.9.22 = main 26820ae per release2probe).
 * KEEP=1 holds the user's board confidence at >= 60 (careerloop style) so the
 * career survives; KEEP=0 lets the board do what it does (default).
 */
import { writeFileSync } from 'node:fs'
import { newGame } from '../../src/game/newgame'
import { processWeekAndAdvance, userFixtureThisWeek, weekRng } from '../../src/game/season'
import { simMatch } from '../../src/game/matchEngine'
import { setRelease2, ALL_OFF, RELEASE2_PRESETS } from '../../src/game/release2'
import { SET_TAP } from '../../src/game/match/kicking'
import { COACHING_STYLES } from '../../src/game/tactics'
import { clubClash, clashCost } from '../../src/game/philclash'
import { beginInternational } from '../../src/game/intlstart'
import { capBill } from '../../src/game/cap'
import type { GameState, Fixture, Player } from '../../src/game/model'

const mem = new Map<string, string>()
;(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => { mem.set(k, String(v)) },
  removeItem: (k: string) => { mem.delete(k) }, clear: () => mem.clear(), key: () => null, length: 0,
} as unknown as Storage

const CLUB = process.env.CLUB ?? 'bath'
const SEED = Number(process.env.SEED ?? 101)
const SEASONS = Number(process.env.SEASONS ?? 3)
const PRESET = process.env.PRESET ?? 'step3'
const GENDER = (process.env.GENDER ?? 'm') as 'm' | 'w'
const NAT = process.env.NAT
const STYLE = process.env.STYLE ?? 'offload'
const KEEP = process.env.KEEP === '1'
const OUT = process.env.OUT ?? `/tmp/qa-sim/out-${CLUB}-${SEED}-${PRESET}.json`

setRelease2(PRESET === 'off' ? ALL_OFF : RELEASE2_PRESETS[PRESET as 'step3'])
// AUDIT FIXES (16 Dec): AUDIT=none turns every SIM audit switch off (step3 as
// it was), AUDIT=name1,name2 turns on only those
const AUDIT_SW = ['premPlayoff', 'boardReview', 'philClashFair', 'pacificMoney', 'aiMarket', 'eliteFreeAgents', 'freeAgentPool', 'moraleDrift', 'midweekRearrange', 'longKicks', 'redWarning'] as const
if (process.env.AUDIT) { const on = process.env.AUDIT.split(','); setRelease2(Object.fromEntries(AUDIT_SW.map(k => [k, on.includes(k)]))) }
// any other switch on top (16 Dec, integration): PHASE_R2='{"goalSiege":false}'
if (process.env.PHASE_R2) setRelease2(JSON.parse(process.env.PHASE_R2))

const t0 = Date.now()
const g: GameState = newGame(CLUB, 'QA Sim', SEED, undefined, 'coach', GENDER)
if (NAT) { const okN = beginInternational(g, NAT); console.log('international start', NAT, okN) }
const style = COACHING_STYLES.find(s => s.id === STYLE)
if (style && !NAT) { Object.assign(g.clubs[g.userClubId].tactic, style.tactic); g.mgrStyle = style.id }

// ------------------------------------------------------------ hooks
let curWeather: Record<string, string> = {}
const kicks: { dist: number; made: number; wx: string; t?: string }[] = []
let kickBuf: { dist: number; made: number; wx: string; t?: string }[] = []
SET_TAP.posts = (side, up, pts) => { kickBuf.push({ dist: Math.round(100 - up), made: pts > 0 ? 1 : 0, wx: '?', t: side.teamId }) }

// ------------------------------------------------------------ helpers
const isClub = (id: string) => !!g.clubs[id]
const top23 = (cid: string) => {
  const c = g.clubs[cid]
  const cas = c.players.map(id => g.players[id]).filter(p => p && !p.injury && !(p as Player & { acad?: boolean }).acad).map(p => p.ca).sort((a, b) => b - a).slice(0, 23)
  return cas.length ? cas.reduce((s, x) => s + x, 0) / cas.length : 0
}
const q = (xs: number[], f: number) => { if (!xs.length) return NaN; const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(f * s.length))] }
const mean = (xs: number[]) => xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : NaN

// start-of-career condition spread (M8)
const startCond = {
  user: g.clubs[g.userClubId]?.players.map(id => g.players[id]).filter(Boolean).map(p => [p.cond, p.sharp]),
  world: Object.values(g.players).filter(p => p.clubId).map(p => [p.cond, p.sharp]),
}

interface SeasonRec {
  season: number
  fixtures: { c: string; st?: string; w: number; h: string; a: string; hs: number; as: number; ht: number; at: number; wx?: string; pp?: number; ppw?: string; mid?: boolean; hStr: number; aStr: number; dec?: string; aet?: boolean }[]
  injuries: { dk: string; weeks: number; club: string; pos: string; age: number; wx?: string; user: boolean }[]
  moves: { kind: string; from: string | null; to: string | null; ca: number; age: number; value: number; wage: number }[]
  squadMin: Record<string, number>; squadMax: Record<string, number>
  userWeekly: { w: number; board: number; bal: number; budget: number; morale: number; cond: number; inj: number; clash: number; clashSig?: string; oppClash?: number; unemployed: boolean; trust?: number; wantsOut: number; leaveWarn: number }[]
  coachChanges: { club: string; league: string; from?: string; to?: string; w: number }[]
  faCountWeekly: number[]
  loansActive: number[]
  userMatches: unknown[]
  endClubs?: Record<string, { lg: string; rep: number; bal: number; budget: number; wb: number; wages: number; cap?: number; n: number; board: number }>
  startClubs?: Record<string, { lg: string; rep: number; bal: number }>
  cards?: { yc: number; rc: number; apps: number }
  contracts?: { expiringAtEnd: number; renewedThisSeason: number; userExpiring: number }
  champions?: { compId: string; champion: string }[]
  postMatchCond: { wx: string; cond: number }[]
}
const seasons: SeasonRec[] = []
const newRec = (): SeasonRec => ({ season: g.season, fixtures: [], injuries: [], moves: [], squadMin: {}, squadMax: {}, userWeekly: [], coachChanges: [], faCountWeekly: [], loansActive: [], userMatches: [], postMatchCond: [] })
let rec = newRec()
let expiring: { id: number; club: string; ca: number; age: number; user: boolean }[] = []
const snapExpiring = () => { expiring = Object.values(g.players).filter(p => p.clubId && p.contractEnds === g.season && !(p as Player & { acad?: boolean }).acad).map(p => ({ id: p.id, club: p.clubId!, ca: p.ca, age: p.age, user: p.clubId === g.userClubId })) }
snapExpiring()
const snapClubs = () => Object.fromEntries(Object.values(g.clubs).map(c => [c.id, { lg: c.leagueId, rep: c.rep, bal: c.balance }]))
rec.startClubs = snapClubs()

let lastEndSnap: SeasonRec['endClubs']
let lastCards = { yc: 0, rc: 0, apps: 0 }
let lastContracts = { expiringAtEnd: 0, renewedThisSeason: 0, userExpiring: 0 }

function endSnapshot() {
  lastEndSnap = Object.fromEntries(Object.values(g.clubs).map(c => {
    const ps = c.players.map(id => g.players[id]).filter(Boolean)
    let cap: number | undefined
    try { cap = capBill(g, c) } catch { cap = undefined }
    return [c.id, { lg: c.leagueId, rep: c.rep, bal: c.balance, budget: c.budget, wb: c.wageBudget, wages: ps.reduce((s, p) => s + p.wage, 0), cap, n: ps.length, board: c.boardConfidence }]
  }))
  const ps = Object.values(g.players)
  lastCards = { yc: ps.reduce((s, p) => s + (p.stats.yc ?? 0), 0), rc: ps.reduce((s, p) => s + (p.stats.rc ?? 0), 0), apps: ps.reduce((s, p) => s + (p.stats.apps ?? 0), 0) }
  lastContracts = {
    expiringAtEnd: ps.filter(p => p.clubId && p.contractEnds === g.season).length,
    renewedThisSeason: ps.filter(p => p.renewedSeason === g.season).length,
    userExpiring: ps.filter(p => p.clubId === g.userClubId && p.contractEnds === g.season).length,
  }
}

const WEEKS = 48
let guard = 0
const startSeason = g.season
while (g.season < startSeason + SEASONS && guard++ < WEEKS * SEASONS + 20) {
  if (KEEP && !g.unemployed) { const c = g.clubs[g.userClubId]; c.boardConfidence = Math.max(c.boardConfidence, 60) }
  // pre-week snapshot
  const preClub = new Map<number, string | null>()
  const preInj = new Map<number, string | null>()
  for (const p of Object.values(g.players)) { preClub.set(p.id, p.clubId); preInj.set(p.id, p.injury ? `${p.injury.until}|${p.injury.desc}` : null) }
  const preCoach = new Map(Object.values(g.clubs).map(c => [c.id, c.coach]))
  const str = new Map(Object.values(g.clubs).map(c => [c.id, top23(c.id)]))
  const weekNow = g.week, seasonNow = g.season

  // the manager's own match, with detail
  const ufx = userFixtureThisWeek(g)
  if (ufx && !ufx.played) {
    simMatch(g, ufx, weekRng(g), true)
    const ev = ufx.events ?? []
    rec.userMatches.push({
      c: ufx.compId, st: ufx.stage, h: ufx.homeId, a: ufx.awayId, hs: ufx.homeScore, as: ufx.awayScore, wx: ufx.weather,
      ev: ev.filter(e => ['TRY', 'CON', 'PEN', 'DG', 'YC', 'RC', 'INJ'].includes(e.type)).map(e => [e.min, e.type, e.teamId === ufx.homeId ? 0 : 1, e.k ?? '']),
      misses: ev.filter(e => /penWide|penPost[12]|conMiss|conWide|missed/i.test(e.k ?? '')).length,
      sin: ev.filter(e => /sinBin|binned|back on|returns from the bin/i.test(e.k ?? '')).length,
    })
  }
  processWeekAndAdvance(g)

  // ------- after the week
  const rolled = g.season !== seasonNow
  curWeather = {}
  for (const f of g.fixtures) if (f.played && (f.week === weekNow || (rolled && f.week >= weekNow)) && f.weather && f.compId !== 'fr') { curWeather[f.homeId] = f.weather; curWeather[f.awayId] = f.weather }
  for (const k of kickBuf) { k.wx = curWeather[k.t!] ?? '?'; delete k.t; kicks.push(k) }
  kickBuf = []
  // fixtures played in the settled week (incl. rearranged midweek)
  for (const f of g.fixtures) {
    if (!f.played || (f as Fixture & { _qa?: 1 })._qa) continue
    if (f.week !== weekNow && !(rolled && f.week >= weekNow)) continue
    ;(f as Fixture & { _qa?: 1 })._qa = 1
    rec.fixtures.push({
      c: f.compId, st: f.stage, w: f.week, h: f.homeId, a: f.awayId, hs: f.homeScore, as: f.awayScore, ht: f.homeTries, at: f.awayTries,
      wx: f.weather, pp: f.postponedFrom, ppw: f.postponedWhy, mid: f.midweek, hStr: str.get(f.homeId) ?? 0, aStr: str.get(f.awayId) ?? 0,
      dec: f.decider?.by, aet: !!f.aet,
    })
  }
  // transfers and movements
  for (const p of Object.values(g.players)) {
    const before = preClub.has(p.id) ? preClub.get(p.id)! : undefined
    if (before === undefined) { rec.moves.push({ kind: 'new', from: null, to: p.clubId, ca: p.ca, age: p.age, value: p.value, wage: p.wage }); continue }
    if (before !== p.clubId) {
      const kind = before == null ? 'faSign' : p.clubId == null ? 'release' : (p.onLoan ? 'loan' : 'transfer')
      rec.moves.push({ kind, from: before, to: p.clubId, ca: p.ca, age: p.age, value: p.value, wage: p.wage })
    }
    const inj = p.injury ? `${p.injury.until}|${p.injury.desc}` : null
    if (inj && inj !== preInj.get(p.id) && p.clubId) {
      rec.injuries.push({ dk: p.injury!.dk ?? p.injury!.desc, weeks: p.injury!.weeks ?? 0, club: p.clubId, pos: p.pos, age: p.age, wx: curWeather[p.clubId], user: p.clubId === g.userClubId })
    }
  }
  for (const id of preClub.keys()) if (!g.players[id]) rec.moves.push({ kind: 'gone', from: preClub.get(id) ?? null, to: null, ca: 0, age: 0, value: 0, wage: 0 })
  for (const c of Object.values(g.clubs)) {
    const n = c.players.filter(id => g.players[id] && !(g.players[id] as Player & { acad?: boolean }).acad).length
    rec.squadMin[c.id] = Math.min(rec.squadMin[c.id] ?? 999, n)
    rec.squadMax[c.id] = Math.max(rec.squadMax[c.id] ?? 0, n)
    const was = preCoach.get(c.id)
    if (was !== c.coach && c.id !== g.userClubId) rec.coachChanges.push({ club: c.id, league: c.leagueId, from: was, to: c.coach, w: weekNow })
    // post-match condition of the XV that played
    const wx = curWeather[c.id]
    if (wx && !rolled) {
      const xv = (c.tactic.lineup ?? []).slice(0, 15).map(id => id != null ? g.players[id] : null).filter((p): p is Player => !!p)
      if (xv.length) rec.postMatchCond.push({ wx, cond: mean(xv.map(p => p.cond)) })
    }
  }
  rec.faCountWeekly.push(Object.values(g.players).filter(p => p.clubId == null).length)
  rec.loansActive.push(Object.values(g.players).filter(p => p.onLoan).length)
  if (!NAT || !g.unemployed) {
    const uc = g.clubs[g.userClubId]
    const ups = uc ? uc.players.map(id => g.players[id]).filter(Boolean) : []
    const opp = ufx ? g.clubs[ufx.homeId === g.userClubId ? ufx.awayId : ufx.homeId] : undefined
    const cl = uc ? clubClash(g, uc) : null
    rec.userWeekly.push({
      w: weekNow, board: uc?.boardConfidence ?? -1, bal: uc?.balance ?? 0, budget: uc?.budget ?? 0,
      morale: mean(ups.map(p => p.morale)), cond: mean(ups.map(p => p.cond)), inj: ups.filter(p => p.injury).length,
      clash: uc ? clashCost(g, uc) : 0, clashSig: cl?.sig, oppClash: opp ? clashCost(g, opp) : undefined,
      unemployed: g.unemployed, trust: g.mgrTrust, wantsOut: ups.filter(p => p.wantsOut != null).length, leaveWarn: ups.filter(p => p.leaveWarn).length,
      natOut: ups.filter(p => p.natSquad).length, worldNat: Object.values(g.players).filter(p => p.natSquad && p.clubId).length,
    } as SeasonRec['userWeekly'][number])
  }
  if (!rolled) endSnapshot()
  if (rolled) {
    rec.endClubs = lastEndSnap
    rec.cards = lastCards
    rec.contracts = lastContracts
    const out = { n: expiring.length, stayed: 0, moved: 0, free: 0, gone: 0, userN: 0, userStayed: 0, userLeft: 0, stayedCa: [] as number[], freeCa: [] as number[], freeAge: [] as number[] }
    for (const e of expiring) {
      const p = g.players[e.id]
      if (e.user) out.userN++
      if (!p) { out.gone++; continue }
      if (p.clubId === e.club) { out.stayed++; out.stayedCa.push(e.ca); if (e.user) out.userStayed++ } else if (p.clubId) { out.moved++; if (e.user) out.userLeft++ } else { out.free++; out.freeCa.push(e.ca); out.freeAge.push(e.age); if (e.user) out.userLeft++ }
    }
    ;(rec as SeasonRec & { expiry?: unknown }).expiry = out
    ;(rec as SeasonRec & { players?: number }).players = Object.keys(g.players).length
    ;(rec as SeasonRec & { acadPlayers?: number }).acadPlayers = Object.values(g.players).filter(p => (p as Player & { acad?: boolean }).acad).length
    ;(rec as SeasonRec & { fa?: unknown }).fa = (() => { const f = Object.values(g.players).filter(p => !p.clubId); return { n: f.length, ca70: f.filter(p => p.ca >= 70).length, ca75: f.filter(p => p.ca >= 75).length, top: f.map(p => p.ca).sort((a, b) => b - a).slice(0, 5), valueSum: f.reduce((s, p) => s + p.value, 0) } })()
    rec.champions = g.history.filter(h => h.season === seasonNow).map(h => ({ compId: h.compId, champion: h.champion }))
    seasons.push(rec)
    console.log(`season ${seasonNow} done at ${((Date.now() - t0) / 1000).toFixed(0)}s: ${rec.fixtures.length} fixtures, ${rec.injuries.length} injuries, ${rec.moves.length} moves, user ${g.userClubId}${g.unemployed ? ' (unemployed)' : ''}`)
    rec = newRec()
    rec.startClubs = snapClubs()
    snapExpiring()
  }
}

// promotions / relegations between consecutive snapshots
const movesLg: { season: number; club: string; from: string; to: string }[] = []
for (let i = 0; i < seasons.length; i++) {
  const a = seasons[i].startClubs!, b = (seasons[i + 1]?.startClubs) ?? snapClubs()
  for (const id of Object.keys(a)) if (b[id] && a[id].lg !== b[id].lg) movesLg.push({ season: seasons[i].season, club: id, from: a[id].lg, to: b[id].lg })
}

writeFileSync(OUT, JSON.stringify({
  meta: { CLUB, SEED, SEASONS, PRESET, GENDER, NAT, STYLE, KEEP, secs: (Date.now() - t0) / 1000, finalUser: g.userClubId, unemployed: g.unemployed, natTeam: g.natTeam, sackedBy: g.sackedBy ?? [] },
  startCond, kicks, movesLg, seasons,
  comps: Object.fromEntries(Object.values(g.comps).map(c => [c.id, { name: c.name, type: c.type, n: c.teamIds.length }])),
  newsKeys: Object.entries(g.news.reduce((m, n) => { const k = n.k ?? '?'; m[k] = (m[k] ?? 0) + 1; return m }, {} as Record<string, number>)),
  history: g.history,
}))
console.log('wrote', OUT, `${((Date.now() - t0) / 1000).toFixed(0)}s`)
