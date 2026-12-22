// THE PREMIER PLAY-OFF, CLOSER (release2 premPlayoff; QA M2b, 16 Dec).
//
// N natural seasons (no result set by the probe): each world is played to the
// week of the play-off (the Premier Division's bottom club at home to the
// Championship winner), then that week is played twice from the same state,
// with premPlayoff off and on. Same seeds, same clubs, same dice: the only
// difference is the switch. Prints the Championship side's win rate and the
// margins both ways. Craig's target: the Championship side wins about 25-35%.
// Also checks the calendar's rules (validateCalendar) every week.
// Run: npx vite-node scripts/premplayoffprobe.ts [N] [from]
import { newGame } from '../src/game/newgame'
import { processWeekAndAdvance } from '../src/game/season'
import { tieWinner, type Fixture, type GameState } from '../src/game/model'
import { setRelease2, RELEASE2_PRESETS } from '../src/game/release2'
import { validateCalendar, type CalWorld } from '../src/game/calendar'
import { genderOf } from '../src/game/gender'
import { nationByCode } from '../src/game/nations'
import { playoffDay } from '../src/game/match/begin'
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'

// PD='{"tired":0.2}' tries other values of the day (tuning only); CACHE=dir keeps
// each world at the play-off week so a retune replays only that week
if (process.env.PD) Object.assign(playoffDay, JSON.parse(process.env.PD))
const CACHE = process.env.CACHE
if (CACHE) mkdirSync(CACHE, { recursive: true })

const mem = new Map<string, string>()
;(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => { mem.set(k, String(v)) },
  removeItem: (k: string) => { mem.delete(k) }, clear: () => mem.clear(), key: () => null, length: 0,
} as unknown as Storage

const N = Number(process.argv[2] ?? 40), from = Number(process.argv[3] ?? 0)
const clubs = ['leicester', 'bath', 'toulouse', 'leinster', 'saracens', 'gloucester', 'vannes', 'ealing']
const calendarFaults = (g: GameState) => validateCalendar({
  gender: genderOf(g), fixtures: g.fixtures, comps: g.comps as unknown as CalWorld['comps'],
  isClub: id => !!g.clubs[id], isNation: id => id === 'LIO' || !!nationByCode(id),
})
let fails = 0
const ok = (c: boolean, what: string) => { if (!c) { console.log(`FAIL  ${what}`); fails++ } }
const top23 = (g: GameState, cid: string) => {
  const cas = g.clubs[cid].players.map(id => g.players[id]).filter(p => p && !p.injury).map(p => p.ca).sort((a, b) => b - a).slice(0, 23)
  return cas.reduce((s, x) => s + x, 0) / Math.max(1, cas.length)
}
type Row = { up: boolean; margin: number; line: string }
const res: Record<'off' | 'on', Row[]> = { off: [], on: [] }
const gaps: number[] = []
for (let i = from; i < from + N; i++) {
  setRelease2({ ...RELEASE2_PRESETS.step3, premPlayoff: false })
  const cf = CACHE ? `${CACHE}/s${i}.json` : ''
  const cached = cf && existsSync(cf)
  const g: GameState = cached ? JSON.parse(readFileSync(cf, 'utf8')) : newGame(clubs[i % clubs.length], 'Playoff', 30000 + i)
  let bar: Fixture | undefined, guard = 0
  if (cached) bar = g.fixtures.find(f => f.compId === 'prem' && f.stage === 'BAR')
  while (!cached && g.season === 0 && guard++ < 60) {
    g.clubs[g.userClubId].boardConfidence = Math.max(g.clubs[g.userClubId].boardConfidence, 60)
    bar = g.fixtures.find(f => f.compId === 'prem' && f.stage === 'BAR')
    if (bar && bar.week === g.week) break
    processWeekAndAdvance(g)
    for (const v of calendarFaults(g)) ok(false, `season ${i} week ${g.week}: ${v}`)
  }
  if (!bar || bar.played) { ok(false, `season ${i}: no play-off drawn`); continue }
  ok(bar.week === 42, `season ${i}: the play-off is in week ${bar.week}, not 42`)
  // who is who by league, not by venue (release2 playoffHome puts the tie at
  // the Championship winner's ground)
  const topId = g.clubs[bar.homeId]?.leagueId === 'prem' ? bar.homeId : bar.awayId
  const chalId = topId === bar.homeId ? bar.awayId : bar.homeId
  gaps.push(top23(g, topId) - top23(g, chalId))
  const snap = JSON.stringify(g)
  if (cf && !cached) writeFileSync(cf, snap)
  for (const mode of ['off', 'on'] as const) {
    const w: GameState = JSON.parse(snap)
    setRelease2({ ...RELEASE2_PRESETS.step3, premPlayoff: mode === 'on' })
    processWeekAndAdvance(w)
    const fx = w.fixtures.find(f => f.id === bar!.id)!
    if (!fx.played) { ok(false, `season ${i} ${mode}: not played`); continue }
    const win = tieWinner(fx), up = win === chalId
    const line = `${mode} ${i} ${fx.homeId} ${fx.homeScore}-${fx.awayScore} ${fx.awayId} ${up ? 'UP' : 'kept'}${fx.decider ? ` (${fx.decider.by})` : ''}`
    res[mode].push({ up, margin: Math.abs(fx.homeScore - fx.awayScore), line })
    console.log(line)
  }
}
const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / Math.max(1, xs.length)
console.log(`\nmean CA gap (bottom of the Premier minus the Championship winner, top 23): ${mean(gaps).toFixed(1)}`)
for (const mode of ['off', 'on'] as const) {
  const r = res[mode], ups = r.filter(x => x.up).length
  const m = r.map(x => x.margin).sort((a, b) => a - b)
  const band = (lo: number, hi: number) => m.filter(x => x >= lo && x <= hi).length
  console.log(`premPlayoff ${mode}: ${r.length} seasons, the Championship side won ${ups} (${Math.round(100 * ups / Math.max(1, r.length))}%); margin median ${m[m.length >> 1]}, mean ${mean(m).toFixed(1)}; 0-7: ${band(0, 7)}, 8-14: ${band(8, 14)}, 15-29: ${band(15, 29)}, 30+: ${band(30, 999)}`)
}
console.log(fails ? `PREM PLAY-OFF PROBE FAILED (${fails})` : 'PREM PLAY-OFF PROBE PASSED: every play-off drawn in week 42 and the calendar kept its rules')
