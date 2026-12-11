/**
 * ---- AN HIA STAND-IN MAY COME ON AGAIN (1.9.21) ----
 *
 * Player feedback, 11 Dec 2026: "If you do get HIA, the player who comes on,
 * if [the] player passes, the one who came on can't come back on."
 *
 * Law 3 (temporary replacement, HIA): the stand-in has not been replaced. When
 * the assessed man passes and returns, the stand-in goes back to the bench and
 * may still come on as a replacement. The engine refused him because anyone
 * with a rating "has played" (control.ts makeSubstitution). side.ts usedUp now
 * leaves out a stood-down stand-in (side.hiaStood), until he comes on again.
 *
 * Checks, for the manager's side, over matches with a passed HIA:
 *   - the stand-in, back on the bench, is offered and can be sent on;
 *   - sent on and then replaced again, he cannot come back a third time;
 *   - a man tactically replaced still cannot come back (the old rule holds).
 *
 *   npx vite-node scripts/hiastandin.ts
 */
import { newGame } from '../src/game/newgame'
import { beginMatch, makeSubstitution, autoSelect, availablePlayers, rosterOf } from '../src/game/matchEngine'
import { stepTick } from '../src/game/match/control'
import { usedUp } from '../src/game/match/side'
import { mulberry32 } from '../src/game/rng'
import { t } from '../src/game/i18n'
import type { Fixture } from '../src/game/model'
import { done, ok } from './lib/probe'

const g = newGame('leicester', 'HIA2', 5151)
const me = g.userClubId
const oppId = Object.keys(g.clubs).find(id => id !== me && g.clubs[id].leagueId === g.clubs[me].leagueId)!
for (const id of g.clubs[me].players) { const p = g.players[id]; if (p) p.real = false }
const NA = t('touch.notAvailable')
let passed = 0, cameBack = 0, refusedThird = 0, oldRule = 0
for (let i = 0; i < 1500 && passed < 8; i++) {
  for (const cid of [me, oppId]) {
    const c = g.clubs[cid]
    for (const id of c.players) { const p = g.players[id]; if (p) { p.injury = null; p.bans = 0; p.cond = 100 } }
    c.tactic.lineup = autoSelect(g, availablePlayers(g, rosterOf(g, cid)))
  }
  const fx = { id: g.nextId++, compId: 'prem', round: 0, week: g.week, homeId: me, awayId: oppId, played: false, homeScore: 0, awayScore: 0, homeTries: 0, awayTries: 0 } as Fixture
  const ctx = beginMatch(g, fx, mulberry32(9100 + i), true)
  const mine = ctx.home
  let standIn: number | null = null, pid: number | null = null
  while (ctx.tick < 20 && ctx.seg < 3) {
    if (mine.hia && !mine.hia.failed) { standIn = mine.hia.subId; pid = mine.hia.pid }
    stepTick(g, ctx)
    if (standIn != null && pid != null && !mine.hia && mine.onPitch.has(pid) && !mine.onPitch.has(standIn) && mine.hiaStood?.has(standIn)) break
    if (standIn != null && !mine.hia && !mine.hiaStood?.has(standIn)) { standIn = null; pid = null }
  }
  if (standIn == null || pid == null || !mine.hiaStood?.has(standIn) || ctx.seg >= 3) continue
  passed++
  ok(!usedUp(mine, standIn), `match ${i}: the stand-in is free to come on again after the pass`)
  // send him on for somebody else on the pitch (not a front-row shirt, to keep it simple)
  const outId = mine.lineup.slice(3, 15).find(id => id != null && id !== pid && mine.onPitch.has(id))
  if (outId == null) continue
  const msg = makeSubstitution(g, ctx, outId, standIn)
  if (msg !== NA && mine.onPitch.has(standIn)) cameBack++
  ok(mine.onPitch.has(standIn), `match ${i}: he came back on (${msg})`)
  ok(usedUp(mine, outId), `match ${i}: the man he replaced is done`)
  // replaced again, he is done
  const benchMan = mine.lineup.slice(15).find(id => id != null && !mine.onPitch.has(id) && !usedUp(mine, id) && !g.players[id]?.injury)
  if (benchMan != null) {
    stepTick(g, ctx)
    if (mine.onPitch.has(standIn) && ctx.seg < 3) {
      makeSubstitution(g, ctx, standIn, benchMan)
      const back = makeSubstitution(g, ctx, benchMan, standIn)
      if (back === NA && !mine.onPitch.has(standIn)) refusedThird++
      ok(!mine.onPitch.has(standIn), `match ${i}: replaced again, he cannot come back a third time`)
    }
  }
  // the old rule: the man taken off cannot return
  const back2 = makeSubstitution(g, ctx, mine.lineup.slice(0, 15).find(id => id != null && mine.onPitch.has(id) && id !== standIn)!, outId)
  if (back2 === NA) oldRule++
  ok(back2 === NA, `match ${i}: a tactically replaced man still cannot come back`)
}
console.log(`passed HIAs ${passed}, came back ${cameBack}, refused a third time ${refusedThird}, old rule held ${oldRule}`)
ok(passed >= 4, `found passed HIAs to test (${passed})`)
ok(cameBack >= 4, `stand-ins came back on (${cameBack})`)
done('HIA STAND-IN')
