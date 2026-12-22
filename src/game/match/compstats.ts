// A man's season, competition by competition (1.9.21).
//
// Feedback, 8 Dec 2026, a French player at Bayonne: "If LBB has scored 30
// tries in the Top 14, you go into the Champions Cup stats and he has 30 there
// too." The season's figures are one set per man (Player.stats), written by
// the engine as things happen, and every competition's boards read that one
// set: a cup's leaders were the league's.
//
// Rather than teach the forty places that write a figure which competition
// they are in, a match is read as a difference. Each man's figures are taken
// as the first tick kicks off (snapStats) and again at the final whistle
// (bankCompStats), and what moved is filed under the match's competition. The
// competitions then sum to the season by construction. Nothing is drawn.
import type { CompStats, GameState, Player } from '../model'
import type { LiveCtx } from './live'

/** The figures filed per competition, in the order Player.cstats keeps them.
 *  Append only: a save holds lists in this order. */
export const CS_KEYS = ['apps', 'starts', 'tries', 'points', 'cons', 'pens', 'drops', 'yc', 'rc', 'ratingSum', 'motm', 'mins',
  'conA', 'penA', 'tkl', 'tklM', 'con0', 'pen0', 'tkl0'] as const
type Key = typeof CS_KEYS[number]
/** the three "before attempts were counted" marks: carried, never differenced */
const MARKS = new Set<Key>(['con0', 'pen0', 'tkl0'])

const read = (p: Player): number[] => CS_KEYS.map(k => (MARKS.has(k) ? 0 : (p.stats[k] as number | undefined) ?? 0))
/** trailing zeros off, and the rating sum to three places: a save holds one
 *  of these for every man who played, in every competition he played in */
function pack(xs: number[]): number[] {
  const out = xs.map((v, i) => (CS_KEYS[i] === 'ratingSum' ? Math.round(v * 1000) / 1000 : v))
  while (out.length && out[out.length - 1] === 0) out.pop()
  return out
}

/** both match-day 23s, as the first tick kicks off */
export function snapStats(state: GameState, ctx: LiveCtx): void {
  if (ctx.stat0) return
  const at = new Map<number, number[]>()
  for (const side of [ctx.home, ctx.away]) {
    for (const id of side.lineup) {
      const p = id != null ? state.players[id] : undefined
      if (p && !at.has(p.id)) at.set(p.id, read(p))
    }
  }
  ctx.stat0 = at
}

/** The league a man's season so far is filed under when he first meets this
 *  build: his club's, or nowhere for a man without one. */
function homeLeague(state: GameState, p: Player): string | null {
  const c = p.clubId ? state.clubs[p.clubId] : undefined
  return c?.leagueId ?? null
}

/** what this match moved, filed under its competition */
export function bankCompStats(state: GameState, ctx: LiveCtx): void {
  const at = ctx.stat0
  if (!at) return
  const comp = ctx.fx.compId
  for (const [id, before] of at) {
    const p = state.players[id]
    if (!p) continue
    const now = read(p)
    if (now.every((v, i) => v === before[i])) continue
    if (!p.cstats) {
      // A SEASON UNDER WAY WHEN 1.9.21 ARRIVED: what he had before this match
      // was never split, so it is filed under his league, where most of it
      // was played. The cups count from here.
      p.cstats = {}
      const lg = homeLeague(state, p)
      if (lg && before.some(v => v !== 0)) {
        const b = before.slice()
        b[CS_KEYS.indexOf('con0')] = p.stats.con0 ?? 0
        b[CS_KEYS.indexOf('pen0')] = p.stats.pen0 ?? 0
        b[CS_KEYS.indexOf('tkl0')] = p.stats.tkl0 ?? 0
        p.cstats[lg] = pack(b)
      }
    }
    const row = p.cstats[comp] ?? []
    p.cstats[comp] = pack(CS_KEYS.map((_, i) => num(row[i]) + now[i] - before[i]))
  }
}

const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0)

/** His figures in one competition this season. A man not yet seen on this
 *  build reads his whole season as his league's, and nothing elsewhere. */
export function compStatsOf(state: GameState, p: Player, compId: string): CompStats {
  if (!p.cstats || typeof p.cstats !== 'object') {
    if (homeLeague(state, p) === compId) return p.stats
    return unpack([])
  }
  const row = p.cstats[compId]
  return unpack(Array.isArray(row) ? row : [])
}

/** Has he played in it at all: compStatsOf(...).apps > 0, without building
 *  the whole record for every man in the world who has not (2.0.0, snappy
 *  pass: the leaders' pool asked this of eight thousand men per visit). */
export function playedInComp(state: GameState, p: Player, compId: string): boolean {
  if (!p.cstats || typeof p.cstats !== 'object') return homeLeague(state, p) === compId ? p.stats.apps > 0 : false
  const row = p.cstats[compId]
  return Array.isArray(row) && num(row[APPS_AT]) > 0
}
const APPS_AT = (CS_KEYS as readonly string[]).indexOf('apps')

function unpack(row: unknown[]): CompStats {
  const o: Record<string, number> = {}
  CS_KEYS.forEach((k, i) => { o[k] = num(row[i]) })
  return o as unknown as CompStats
}
