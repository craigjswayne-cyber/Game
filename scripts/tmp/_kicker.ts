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
const byGoa = [...xv].sort((a, b) => b.a.goa - a.a.goa)
const best = byGoa[0], worst = byGoa[byGoa.length - 1]
console.log(`best ${best.name} goa ${best.a.goa}, worst ${worst.name} goa ${worst.a.goa}`)
function run(kept: boolean, kicker: number) {
  const old = setRelease2({ kickerKept: kept })
  let at = 0, made = 0, pts = 0, n = 0, named = 0, taken = 0
  try {
    for (const o of opps) for (const home of [true, false]) for (let r = 0; r < 3; r++) {
      const w = structuredClone(g)
      w.clubs[CLUB].tactic.kickers = [kicker]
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
      const p = w.players[kicker]; taken += (p.stats.penA ?? 0) + (p.stats.conA ?? 0)
      n++
    }
  } finally { setRelease2(old) }
  return { n, pct: made / at, perMatch: at / n, namedShare: taken / at }
}
for (const kept of [false, true]) for (const [lab, k] of [['best', best.id], ['worst', worst.id]] as const) {
  const r = run(kept, k)
  console.log(`kept ${kept} ${lab}: ${r.n} matches, kicks ${r.perMatch.toFixed(1)}/match, success ${(100 * r.pct).toFixed(1)}%, named man took ${(100 * r.namedShare).toFixed(0)}%`)
}
