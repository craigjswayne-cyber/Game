// ---- THE FREE-AGENT POOL, AS DEEP AS A REAL ONE (release2 freeAgentPool) ----
//
// Craig, 16 Dec 2026 (QA M6): "There should be more free ai agents of lower
// quality just to make it harder to find the good players. Their value should
// be free until they sign."
//
// The pool was the best 120 men without a club, pruned every summer, so the
// list a manager opened was mostly good players: 25 to 35 of them rated 75 and
// up, a few 85 to 92, and nothing to sift. A real list of out-of-contract
// players is long and mostly ordinary. So the pool is kept at POOL_TARGET by
// men of three kinds, made the way the game makes every fictional player
// (deriveAttrs, regenName, the same personality and value):
//   - journeymen, 24 to 31, who have played a few seasons below the top
//   - released academy men, 21 to 23, a little potential and no contract
//   - veterans, 31 to 34, still useful for a season
// across every position and the nations the world's clubs come from, in the
// men's and the women's game alike.
//
// THEY COME AND GO. Topped up every week, so the list changes through the
// season; a man unsigned for UNSIGNED_WEEKS who is not one of the good ones
// (under KEEP_CA) retires from it, and nobody 35 or over stays. The summer
// prune (rollover/squads.ts pruneFreeAgents) keeps the pool at its target, the
// best kept first.
//
// THE FEE IS £0 UNTIL HE SIGNS. A free agent's value shows as £0 wherever the
// market lists it (scout.ts seenValue, fixFreeAgent); p.value is the normal
// one, worked out here, and is what he is worth once he has a club.
//
// THE AI DOES NOT FILL UP ON THEM. The boards' squad top-up takes the best man
// who fits (rollover/squads.ts), and the AI free-agent boards look only at the
// good ones (rivalbids.ts aiFreeAgents), so a journeyman signs only where a
// club was short of bodies and he was the best that fitted.
//
// No draw on the shared stream: every number here is a hash of the seed, the
// season and the week.
import type { GameState, Player } from './model'
import { absWeek, emptyStats } from './model'
import { assignPersonality, deriveAttrs, deriveTrait, nextPid, playerValue, playerWage } from './attributes'
import { genderOf } from './gender'
import { regenName, worldNames } from './nations'
import { clamp, hashString, mulberry32 } from './rng'
import { YOUTH_POS } from './rollover/intake'
import { forget } from './rollover/registry'
import { R2 } from './release2'

/** the pool's size, men's and women's worlds */
export const POOL_TARGET = { m: 420, w: 240 }
/** weeks a free agent below KEEP_CA stays unsigned before he retires */
export const UNSIGNED_WEEKS = 30
/** a free agent this good never retires from the pool for want of a club */
export const KEEP_CA = 72
/** the most made in one week (the first week of a career fills the pool) */
const WEEKLY_MAX = 12
/** the nations beyond the clubs' own that send men into the pool */
const EXTRA_NATS = ['FIJ', 'TGA', 'SAM', 'GEO', 'ROU', 'POR', 'ESP', 'URU', 'CHL', 'CAN', 'USA', 'NAM', 'ZIM']

export function freeAgentsOf(state: GameState): Player[] {
  return Object.values(state.players).filter(p => !p.clubId && !p.retiring)
}

/** The week's pool: stamp the new, retire the long unsigned, top it up.
 *  `cap`, on the first morning only (newgame.ts): nobody made above the start
 *  ceiling, the average senior in the manager's own league (1.9.21, owner:
 *  "some free agents at the start, but average ones"; freeagentcap.ts). The
 *  draws are the same, only the rating is held under it. */
export function freeAgentPoolWeek(state: GameState, cap = Infinity): void {
  if (!R2.freeAgentPool) return
  const now = absWeek(state.season, state.week)
  // a man somebody is talking about stays: a scout's report, the shortlist,
  // an offer, a pledge, a pre-contract or the agency (invariants.ts, CI 18 Dec)
  const held = new Set<number>([
    ...(state.scoutFinds ?? []).map(f => f.playerId),
    ...(state.shortlist ?? []),
    ...(state.offers ?? []).map(o => o.playerId),
    ...(state.pledges ?? []).map(x => x.playerId),
    ...(state.preContracts ?? []).map(x => x.playerId),
    ...(state.agency?.seniors ?? []), ...(state.agency?.kids ?? []),
  ])
  let n = 0
  for (const p of Object.values(state.players)) {
    if (p.clubId) { if (p.faSince != null) delete p.faSince; continue }
    if (p.retiring) continue
    p.faSince ??= now
    const long = now - p.faSince >= UNSIGNED_WEEKS && p.ca < KEEP_CA
    // the unattached teenagers with big ceilings are hoard.ts's, not ours
    const gem = p.age <= 21 && p.pa >= 82
    if (!gem && !held.has(p.id) && (long || p.age >= 35)) { forget(state, p); continue }
    n++
  }
  const g = genderOf(state)
  const target = POOL_TARGET[g]
  const first = !state.players || n < target * 0.5
  const make = Math.min(target - n, first ? target : WEEKLY_MAX)
  if (make <= 0) return
  const rng = mulberry32(hashString(`fapool|${state.seed}|${state.season}|${state.week}`))
  const names = worldNames(state)
  const nats = [...new Set(Object.values(state.clubs).map(c => c.country).filter(Boolean))]
  for (let i = 0; i < make; i++) {
    const kind = rng()
    const nat = rng() < 0.2 ? EXTRA_NATS[Math.floor(rng() * EXTRA_NATS.length)] : nats[Math.floor(rng() * nats.length)] ?? 'ENG'
    const pos = YOUTH_POS[Math.floor(rng() * YOUTH_POS.length)]
    // journeymen most, then released academy men, then veterans
    const [age, q0, pa] = kind < 0.55
      ? [24 + Math.floor(rng() * 8), 48 + Math.floor(rng() * 19), 0]
      : kind < 0.8
        ? [21 + Math.floor(rng() * 3), 42 + Math.floor(rng() * 17), 8 + Math.floor(rng() * 13)]
        : [31 + Math.floor(rng() * 4), 54 + Math.floor(rng() * 16), 0]
    const q = Math.min(q0, cap)
    const raw = { name: regenName(rng, nat, names, g), pos, age, nat, q, gk: (pos === 'FH' || pos === 'FB') && rng() < 0.3 }
    const a = deriveAttrs(raw, state.seed + state.season * 977 + state.week * 31 + i)
    const p: Player = {
      id: nextPid(), name: raw.name, pos, alt: [], age, nat, clubId: null,
      a, ca: q, pa: clamp(q + pa, q, 95), q0: q, intl: false, gk: !!raw.gk,
      form: 6, morale: 6, cond: 90, sharp: 50, injury: null, bans: 0, natSquad: false,
      wage: playerWage(q, age), contractEnds: state.season, value: 0, stats: emptyStats(), career: [],
      transferListed: false, pers: assignPersonality(rng, a), sc: 0, faSince: now,
    }
    p.value = playerValue(p.ca, p.age, p.pa, p.pos)
    // his signature now, as buildPlayer and the summer sweep give one: a man
    // made mid-season without it took one at the next reload instead, so a
    // saved and loaded career ran a different world (savedetprobe, 18 Dec)
    p.trait = deriveTrait(p)
    state.players[p.id] = p
  }
}
