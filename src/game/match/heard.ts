import type { Fixture, GameState } from '../model'
import type { PreTone, TalkRead } from '../teamtalk'
import { beginMatch } from './begin'
import { openDressingRoom } from './control'
import { matchRng } from '../season/dice'

/**
 * HOW THE ROOM WILL TAKE IT, BEFORE THE TUNNEL (release2 talkReact, Craig
 * 17 Dec: "There should be a reaction to each team talk").
 *
 * The match screen shows the reaction the moment the talk is chosen, and it
 * must be the reaction the match plays with. Kick-off reads the room after
 * beginMatch has set the day up (the partnerships' chemistry among it), so a
 * reading taken off the preview's own numbers disagreed with the engine for
 * about half of all men (teamtalkreactprobe). This opens the dressing room on
 * a copy of the career exactly as kick-off will, and returns what was heard.
 * The copy is thrown away: nothing in the career moves. Kick-off already
 * makes the same copy for its pre-match save, so the cost is one more.
 */
export function heardBeforeKickOff(state: GameState, fx: Fixture, tone: PreTone, userTeamId: string = state.userClubId): TalkRead[] {
  const w = structuredClone(state)
  const f = w.fixtures.find(x => x.id === fx.id) ?? structuredClone(fx)
  const ctx = beginMatch(w, f, matchRng(w), true, userTeamId)
  openDressingRoom(w, ctx, tone)
  return ctx.preReads ?? []
}
