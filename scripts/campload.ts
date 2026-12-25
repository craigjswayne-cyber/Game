/**
 * ---- THE CAMP'S TRAINING LOAD (2.0.2, natcamp.ts) ----
 *
 * England's Test with each choice, the same fixtures and the same dice, home
 * and away alternated, against three opponents. It should matter and never
 * decide a match on its own:
 *   hard sharpens and tires, light freshens, a light week after a hard one is
 *   worth a little, three hard weeks cost
 *   no choice moves England's win rate more than 10 points or the average
 *   margin more than 4 from a normal week
 *
 * Run: npx vite-node scripts/campload.ts      (PROBE_QUICK: fewer matches)
 */
import { newGame } from '../src/game/newgame'
import { beginMatch, stepTick } from '../src/game/matchEngine'
import { activeWindows } from '../src/game/season'
import { mulberry32 } from '../src/game/rng'
import type { Fixture, GameState } from '../src/game/model'
import { ok, done } from './lib/probe'

const N = Number(process.env.N ?? (process.env.PROBE_QUICK ? 150 : 500))
const g: GameState = newGame('bath', 'Probe', 5)
g.natTeam = 'ENG'
const win = activeWindows(g).find(w => w.nations.includes('ENG'))!
const OPP = ['FRA', 'IRE', 'SCO']
for (const nat of ['ENG', ...OPP]) {
  g.natSquads[nat] = Object.values(g.players).filter(p => p.nat === nat && p.clubId && !p.acad)
    .sort((a, b) => b.ca - a.ca).slice(0, 30).map(p => p.id)
}
const men = ['ENG', ...OPP].flatMap(n => g.natSquads[n])
for (const id of men) { const p = g.players[id]; p.cond = 95; p.sharp = 70; p.form = 6; p.morale = 7; p.injury = null; p.bans = 0; p.knock = undefined }
const fresh = new Map(men.map(id => [id, structuredClone(g.players[id])]))
const reset = () => { for (const [id, p] of fresh) g.players[id] = structuredClone(p) }

type L = 'light' | 'hard' | 'normal'
/** the camp's weeks up to the Test, the Test's own week last */
const ARMS: [string, L[]][] = [
  ['normal', ['normal', 'normal', 'normal']],
  ['light', ['normal', 'normal', 'light']],
  ['hard', ['normal', 'normal', 'hard']],
  ['hard then light', ['normal', 'hard', 'light']],
  ['overtrained', ['hard', 'hard', 'hard']],
]
interface Tot { n: number; w: number; d: number; pf: number; pa: number; late: number; inj: number }
const tot: Tot[] = ARMS.map(() => ({ n: 0, w: 0, d: 0, pf: 0, pa: 0, late: 0, inj: 0 }))

for (let i = 0; i < N * OPP.length; i++) {
  const opp = OPP[i % OPP.length]
  const home = Math.floor(i / OPP.length) % 2 === 0
  ARMS.forEach(([, loads], a) => {
    reset()
    g.week = win.start + loads.length - 1
    g.natLoad = { nat: 'ENG', season: g.season, start: win.start, end: win.end, weeks: {} }
    loads.forEach((l, k) => { if (l !== 'normal') g.natLoad!.weeks[win.start + k] = { load: l } })
    const fx = { id: 900000 + i, week: g.week, round: 0, compId: 'sn', homeId: home ? 'ENG' : opp, awayId: home ? opp : 'ENG',
      played: false, homeScore: 0, awayScore: 0, homeTries: 0, awayTries: 0 } as unknown as Fixture
    const ctx = beginMatch(g, fx, mulberry32(7000 + i), false, 'ENG')
    ctx.assistantSubs = true
    const us = home ? ctx.home : ctx.away, them = home ? ctx.away : ctx.home
    let at60 = 0
    while (ctx.tick < 20) {
      ctx.awaiting = null
      stepTick(g, ctx)
      if (ctx.tick === 15) at60 = us.score - them.score
    }
    const t = tot[a]
    t.n++
    if (us.score > them.score) t.w++
    if (us.score === them.score) t.d++
    t.pf += us.score; t.pa += them.score
    t.late += us.score - them.score - at60
    t.inj += g.natSquads['ENG'].filter(id => g.players[id].injury).length
  })
}

const out = tot.map((t, a) => ({
  name: ARMS[a][0], win: 100 * t.w / t.n, pf: t.pf / t.n, pa: t.pa / t.n, margin: (t.pf - t.pa) / t.n,
  late: t.late / t.n, inj: t.inj / t.n,
}))
console.log(`--- ${tot[0].n} Tests a row, England against ${OPP.join(', ')}`)
console.log('  load              win%   for  against  margin  last 20  injuries')
for (const r of out) {
  console.log(`  ${r.name.padEnd(16)} ${r.win.toFixed(1).padStart(5)} ${r.pf.toFixed(1).padStart(5)} ${r.pa.toFixed(1).padStart(8)} ${r.margin.toFixed(2).padStart(7)} ${r.late.toFixed(2).padStart(8)} ${r.inj.toFixed(3).padStart(9)}`)
}
const [normal, light, hard, taper, over] = out
for (const r of [light, hard, taper, over]) {
  ok(Math.abs(r.win - normal.win) <= 10 && Math.abs(r.margin - normal.margin) <= 4, `${r.name} never decides a Test on its own (win ${(r.win - normal.win).toFixed(1)}, margin ${(r.margin - normal.margin).toFixed(2)})`)
}
ok(light.late > hard.late, `fresh legs finish better than tired ones (last 20: light ${light.late.toFixed(2)}, hard ${hard.late.toFixed(2)})`)
ok(taper.margin > normal.margin, `a light week after a hard one is worth something (margin ${taper.margin.toFixed(2)} against ${normal.margin.toFixed(2)})`)
ok(over.margin < normal.margin - 1 && over.win < normal.win, `overtraining costs (margin ${over.margin.toFixed(2)} against ${normal.margin.toFixed(2)})`)
ok(over.inj > normal.inj * 1.15, `and hurts more men (${over.inj.toFixed(3)} a Test against ${normal.inj.toFixed(3)})`)
done('CAMP LOAD PROBE', 'the loads matter and none of them decides a Test on its own')
