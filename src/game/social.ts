// ---- THE SOCIAL FEED (2.0.3) ----
//
// Writers and supporters, every one of them invented, posting about what has
// happened in this save in the last few weeks. Nothing is stored and nothing is
// made up: each post is built at read time from a played fixture, its event
// log, a rating, a debut, a cap or a squad announcement. No draw, no id.
//
// No real journalist, outlet or handle appears, and nobody is abused: a bad
// afternoon is called a bad afternoon and that is as far as it goes.
import type { Fixture, GameState, Player } from './model'
import { SEASON_WEEKS, absWeek } from './model'
import { teamShort } from './matchEngine'
import { nationVars } from './nations'
import { R2 } from './release2'
import { hashString } from './rng'

/** all invented */
export const WRITERS: readonly [string, string][] = [
  ['Delphine Marrowby', 'The Touchline Ledger'],
  ['Declan Orrery', 'Halfway Line Weekly'],
  ['Saskia Brindlecombe', 'The Gainline Post'],
  ['Tobias Wetherlow', 'Mud and Posts'],
]
export const SUPPORTERS: readonly string[] = [
  'Scrumcap Sal', 'North Stand Nobby', 'Terrace Tansy', 'Flask and Blanket', 'Old Bootlace', 'Row F Regular',
]

const KEEP_WEEKS = 2
const MAX_POSTS = 30
const GREAT = 8.3
const ROUGH = 4.5

export interface Post {
  id: string
  who: string
  /** a writer's outlet; absent for a supporter */
  outlet?: string
  k: string
  v: Record<string, string | number>
  /** absolute week, for order */
  at: number
  playerId?: number
}

/** how many ways of saying it each voice has, where more than one */
const WAYS: Record<string, number> = { win: 2, bigWin: 2, loss: 2, heavyLoss: 2, motm: 2 }

export function socialFeed(state: GameState): Post[] {
  if (!R2.socialFeed) return []
  const now = absWeek(state.season, state.week)
  const out: Post[] = []
  const post = (kind: string, at: number, key: string, v: Post['v'], playerId?: number) => {
    const h = hashString(`${state.seed}:${kind}:${key}`) >>> 0
    const way = (n: number) => (WAYS[kind] ? String(n % WAYS[kind]) : '')
    const [who, outlet] = WRITERS[h % WRITERS.length]
    out.push({ id: `${key}:${kind}:j`, who, outlet, k: `social.${kind}J${way(h >>> 3)}`, v, at, playerId })
    out.push({ id: `${key}:${kind}:f`, who: SUPPORTERS[(h >>> 5) % SUPPORTERS.length], k: `social.${kind}F${way(h >>> 9)}`, v, at, playerId })
  }
  const name = (p: Player) => ({ player: p.name })
  const recent = (at: number | undefined) => at != null && at <= now && now - at <= KEEP_WEEKS
  const club = state.unemployed ? null : state.userClubId
  const sides = [club, state.natTeam].filter((s): s is string => !!s)

  const played: Fixture[] = state.fixtures
    .filter(f => f.played && f.compId !== 'fr' && state.week - f.week >= 0 && state.week - f.week <= KEEP_WEEKS &&
      (sides.includes(f.homeId) || sides.includes(f.awayId)))
    .sort((a, b) => b.week - a.week || b.id - a.id)
  for (const fx of played) {
    const at = absWeek(state.season, fx.week)
    const home = sides.includes(fx.homeId)
    const me = home ? fx.homeId : fx.awayId
    const us = home ? fx.homeScore : fx.awayScore
    const them = home ? fx.awayScore : fx.homeScore
    const margin = us - them
    const kind = margin >= 20 ? 'bigWin' : margin > 0 ? 'win' : margin === 0 ? 'draw' : margin > -20 ? 'loss' : 'heavyLoss'
    post(kind, at, `fx${fx.id}`, { team: teamShort(state, me), opp: teamShort(state, home ? fx.awayId : fx.homeId), us, them })
    const motm = fx.motm != null ? state.players[fx.motm] : null
    const ours = (ev: { teamId?: string | null }) => ev.teamId === me
    const tries = new Map<number, number>()
    for (const e of fx.events ?? []) {
      if (e.type === 'TRY' && ours(e) && e.playerId != null) tries.set(e.playerId, (tries.get(e.playerId) ?? 0) + 1)
      if (e.type === 'RC' && ours(e) && e.playerId != null && state.players[e.playerId]) {
        post('red', at, `fx${fx.id}p${e.playerId}`, name(state.players[e.playerId]), e.playerId)
      }
    }
    for (const [id, n] of tries) {
      if (n >= 3 && state.players[id]) post('hattrick', at, `fx${fx.id}p${id}`, { ...name(state.players[id]), tries: n }, id)
    }
    // the man of the match, when he is one of ours
    if (motm && (me === state.natTeam ? motm.nat === me : motm.clubId === me)) {
      post('motm', at, `fx${fx.id}p${motm.id}`, name(motm), motm.id)
    }
  }

  if (club) {
    const squad = (state.clubs[club]?.players ?? []).map(id => state.players[id]).filter((p): p is Player => !!p)
    // marks: only the last match a man played is kept, so only the club's last
    const last = played.find(f => f.homeId === club || f.awayId === club)
    if (last) {
      const at = absWeek(state.season, last.week)
      const marked = squad.filter(p => p.lastWk === last.week && p.lastR != null).sort((a, b) => b.lastR! - a.lastR!)
      const best = marked.find(p => p.lastR! >= GREAT && p.id !== last.motm)
      const worst = marked[marked.length - 1]
      if (best) post('star', at, `fx${last.id}p${best.id}`, { ...name(best), rating: best.lastR!.toFixed(1) }, best.id)
      if (worst && worst.lastR! <= ROUGH) post('rough', at, `fx${last.id}p${worst.id}`, { ...name(worst), rating: worst.lastR!.toFixed(1) }, worst.id)
    }
    for (const p of squad) {
      if (recent(p.debutAt)) post('debut', p.debutAt!, `d${p.debutAt}p${p.id}`, name(p), p.id)
    }
    // the national squads: the best two of each, the same week's news
    const best = [...squad].sort((a, b) => b.ca - a.ca)
    for (const [kind, sign] of [['callUp', 1], ['leftOut', -1]] as const) {
      for (const p of best.filter(q => recent(q.cfNatAt) && (q.cfNat ?? 0) * sign > 0).slice(0, 2)) {
        post(kind, p.cfNatAt!, `n${p.cfNatAt}p${p.id}`, { ...name(p), ...nationVars(p.nat) }, p.id)
      }
    }
    for (const n of state.news) {
      if (n.k !== 'news.firstCap' && n.k !== 'news.capMilestone') continue
      const at = n.season * SEASON_WEEKS + n.week
      if (!recent(at) || n.playerId == null || !state.players[n.playerId]) continue
      post(n.k === 'news.firstCap' ? 'firstCap' : 'caps', at, `c${at}p${n.playerId}`,
        { ...name(state.players[n.playerId]), n: Number(n.v?.n ?? 0), ...nationVars(state.players[n.playerId].nat) }, n.playerId)
    }
  }
  return out.sort((a, b) => b.at - a.at).slice(0, MAX_POSTS)
}
