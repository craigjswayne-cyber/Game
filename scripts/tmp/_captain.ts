import { newGame } from '../../src/game/newgame'
import { setRelease2 } from '../../src/game/release2'
import { autoSelect } from '../../src/game/matchEngine'
import { beginMatch } from '../../src/game/match/begin'
import { stepTick } from '../../src/game/match/control'
import { resolveDecision } from '../../src/game/match/scoring'
import { goalKicker } from '../../src/game/match/field'
import { STIR } from '../../src/game/match/day'
import { setUpForUser } from '../../src/game/oppcoach'
import { mulberry32 } from '../../src/game/rng'
import type { GameState, Player } from '../../src/game/model'
STIR.off = true
const CLUB = 'bayonne'
const g: GameState = newGame(CLUB, 'K', 11)
const me = g.clubs[CLUB]
const opps = Object.values(g.clubs).filter(c => c.leagueId === me.leagueId && c.id !== CLUB)
for (const c of [me, ...opps]) {
  const pool = c.players.map(x => g.players[x]).filter((p): p is Player => !!p && !p.acad && !p.injury && !p.onLoan)
  c.tactic.lineup = autoSelect(g, pool, c.tactic.split)
}
me.tactic.userPicked = true
const xv = me.tactic.lineup.slice(0, 15).filter((x): x is number => x != null).map(id => g.players[id])
const byGoa = [...xv].sort((a, b) => b.a.lea - a.a.lea)
const best = byGoa[0], worst = byGoa[byGoa.length - 1]
console.log(`best ${best.name} lea ${best.a.lea}, worst ${worst.name} lea ${worst.a.lea}`)
function run(kept: boolean, kicker: number) {
  const old = setRelease2({})
  let at = 0, made = 0, xm = 0, n = 0, named = 0, taken = 0, cards = 0
  try {
    for (const o of opps) for (const home of [true, false]) for (let r = 0; r < Number(process.env.REPS ?? 3); r++) {
      const w = structuredClone(g)
      w.clubs[CLUB].captain = kicker; w.clubs[CLUB].vice = null; if (process.env.LEA && kicker === best.id) w.players[kicker].a.lea = Number(process.env.LEA)
      const fx = { id: 900000 + n, week: 1, homeId: home ? CLUB : o.id, awayId: home ? o.id : CLUB, homeScore: 0, awayScore: 0, played: false, comp: 'league' } as any
      w.fixtures.push(fx)
      setUpForUser(w, fx)
      const ctx = beginMatch(w, fx, mulberry32(1000 + n), false)
      ctx.assistantSubs = true
      const mine = () => (ctx.home.teamId === CLUB ? ctx.home : ctx.away)
      for (;;) {
        ctx.awaiting = null
        if (ctx.decision) resolveDecision(w, ctx, 'posts')
        const r2 = stepTick(w, ctx)
        if (ctx.decision) resolveDecision(w, ctx, 'posts')
        if (r2 === 'FT') break
      }
      const m = mine()
      at += m.kicksAt ?? 0; made += m.kicksMade ?? 0
      const o2 = ctx.home.teamId === CLUB ? ctx.away : ctx.home; xm += 7 * ((m.xTry ?? 0) - (o2.xTry ?? 0)); cards += (m as any).yellows ?? 0
      n++
    }
  } finally { setRelease2(old) }
  return { n, xm: xm / n }
}
for (const kept of [false]) for (const [lab, k] of [['best', best.id], ['worst', worst.id]] as const) {
  const r = run(kept, k)
  console.log(`${lab}: ${r.n} matches, expected margin ${r.xm.toFixed(2)}`)
}
