// ---- A NATIONAL SIDE'S COACHING TEAM (1.9.20) ----
//
// A player coaching South Africa (Discord, 2 Dec 2026): "I don't think you
// can hire coaches". He could not: Training & Staff is the club's, and the
// only Test side with assistants was the Isles tour, whose coach names three
// from the head coaches of the game's clubs. Owner: "Coaches is good - they
// should impact the squad".
//
// A national coach now has three assistants the union pays for: forwards,
// attack and defence. This is NOT the tour's feature and does not borrow it:
// a tour takes club coaches for one summer, a union employs its own men.
//
// THE NUMBERS, and why they are these. Every national side already carries
// the coaching every professional side carries (match/coaching.ts), the same
// figure for all of them. That figure is the union's usual standard, a Silver
// badge, and it is what every coach inherits: taking the job changes nothing
// about how the side plays. A badge either side of it moves that assistant's
// part of the game by a quarter of the baseline:
//
//   Bronze  x0.75      Silver  x1.00      Gold  x1.25
//
// On the 3.2% a national side carries, Gold is worth about 0.8% on the
// scrum and lineout (forwards), the attack or the defence, in every Test.
//
// Three names are offered for each post, re-dealt each season. A Gold man
// only comes to a union with standing (reputation 82 or more) or to a coach
// the union trusts (confidence 70 or more). One change a post a season, so a
// choice has to be lived with. Deterministic from the save's seed: nothing is
// drawn from the match stream, and no AI nation is touched.
import type { GameState } from './model'
import { NATIONS, regenName, nationNameIn } from './nations'
import { hashString, mulberry32 } from './rng'
import { genderOf, staffGender, type Gender } from './gender'
import { t, tIn } from './i18n'

export type NatPost = 'fwd' | 'atk' | 'def'
export const NAT_POSTS: NatPost[] = ['fwd', 'atk', 'def']
export interface NatCoach { name: string; g: Gender; nat: string; age: number; tier: 1 | 2 | 3 }
export interface NatStaff { nat: string; posts: Partial<Record<NatPost, NatCoach>>; changed?: Partial<Record<NatPost, number>> }

const FACTOR: Record<number, number> = { 1: 0.75, 2: 1, 3: 1.25 }
const COACH_NATS = ['ENG', 'WAL', 'IRE', 'SCO', 'FRA', 'NZL', 'AUS', 'RSA', 'ARG', 'ITA', 'FIJ']
const repOf = (nat: string) => NATIONS.find(n => n.code === nat)?.rep ?? 60

function deal(state: GameState, nat: string, post: NatPost, salt: number, tier?: 1 | 2 | 3): NatCoach {
  const rng = mulberry32((state.seed ^ hashString(`natstaff:${nat}:${post}`) ^ Math.imul(salt + 1, 7919)) >>> 0)
  const roll = rng() * 100 + (repOf(nat) - 80) * 1.2
  const dealt: 1 | 2 | 3 = roll > 72 ? 3 : roll > 30 ? 2 : 1
  // two in three are the nation's own, the rest from the coaching countries
  const from = rng() < 0.66 && COACH_NATS.includes(nat) ? nat : COACH_NATS[Math.floor(rng() * COACH_NATS.length)]
  const g = staffGender(rng, genderOf(state))
  return { name: regenName(rng, from, undefined, g), g, nat: from, age: 36 + Math.floor(rng() * 24), tier: tier ?? dealt }
}

/** The coaching team of the nation the manager coaches, created the first
 *  time it is read: three Silver men, the union's usual standard. Null when
 *  he coaches no nation. Reading it for a new nation replaces the old one. */
export function natStaffOf(state: GameState): NatStaff | null {
  const nat = state.natTeam
  if (!nat) return null
  if (!state.natStaff || state.natStaff.nat !== nat) {
    const posts: NatStaff['posts'] = {}
    for (const post of NAT_POSTS) posts[post] = deal(state, nat, post, -1, 2)
    state.natStaff = { nat, posts }
  }
  return state.natStaff
}

/** Read without creating: what the engine sees at kick-off. 1 for every side
 *  but the manager's own nation, and 1 for him until he changes somebody. */
export function natCoachFactor(state: GameState, teamId: string, post: NatPost): number {
  const s = state.natStaff
  if (!s || !state.natTeam || s.nat !== teamId || state.natTeam !== teamId) return 1
  return FACTOR[s.posts[post]?.tier ?? 2] ?? 1
}

/** The three names on the union's list for this post this season. */
export function natStaffCandidates(state: GameState, post: NatPost): NatCoach[] {
  const nat = state.natTeam
  if (!nat) return []
  return [0, 1, 2].map(i => deal(state, nat, post, state.season * 3 + i))
}

/** Why this man cannot be appointed today, or null if he can. */
export function natStaffBlock(state: GameState, post: NatPost, c: NatCoach): string | null {
  const s = natStaffOf(state)
  if (!s) return t('camp.staffBlockNoJob')
  if (s.changed?.[post] === state.season) return t('camp.staffBlockSeason')
  if (c.tier === 3 && repOf(s.nat) < 82 && (state.natConfidence ?? 60) < 70) return t('camp.staffBlockWont')
  return null
}

/** Appoint the idx-th name on the list. Returns the line the screen shows. */
export function appointNatCoach(state: GameState, post: NatPost, idx: number): string {
  const s = natStaffOf(state)
  const c = natStaffCandidates(state, post)[idx]
  if (!s || !c) return ''
  const block = natStaffBlock(state, post, c)
  if (block) return block
  s.posts[post] = c
  ;(s.changed ??= {})[post] = state.season
  const v = { nat: nationNameIn('en', s.nat), nat_n: s.nat, name: c.name, role_k: `camp.post_${post}`, badge_k: `staff.badge${c.tier}` }
  state.news.push({
    id: state.nextId++, week: state.week, season: state.season, type: 'general', read: true,
    subject: tIn('en', 'news.natCoachSubj', v), body: tIn('en', 'news.natCoach', v),
    k: 'news.natCoach', v,
  })
  return t('camp.staffAppointed', { name: c.name })
}
