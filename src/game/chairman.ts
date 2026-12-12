/**
 * ---- WHAT KIND OF JOB, AND WHAT KIND OF MAN UPSTAIRS ----
 *
 * Two things the Job Centre never said: what a club IS, and who runs it.
 * Every vacancy read as a crest, a league and a budget, and every board, once
 * you were inside, reacted to the same results by the same arithmetic. Two
 * clubs of equal stature were the same job.
 *
 * THE JOB PROFILE is read from the club's own data, never assigned:
 *
 *   giant      a rich club at the top of its league: it expects titles
 *   fallen     a big ground or a trophy history, and a side that no longer
 *              lives up to either: big expectations, a squad not up to them
 *   academy    a small club whose academy is better than everything around it
 *   newcomer   money well beyond its standing and no silverware: a board in
 *              a hurry
 *   troubled   in the red or in administration
 *   minnow     one of the smallest clubs in its league: survival is the job
 *   steady     everything else
 *
 * It moves the board's target one rung up or down the ladder (the league,
 * the final, the play-offs, the top four or six, staying up: see boardTarget),
 * and each profile has one standing demand judged every summer.
 *
 * THE CHAIRMAN is hidden and never shown as a stat. Each club's chair is one
 * of four kinds of man, fixed per club and save (a takeover seats a new one):
 *
 *   stability   calmer about results, fond of steady progress and sound books,
 *               readier to give a manager time and slower to open the purse
 *   ambition    louder about every result, quicker with transfer money,
 *               slower with time, and wants silverware
 *   youth       wants academy debuts and homegrown regulars, and backs the
 *               backroom
 *   commercial  wants full grounds and a profit, and backs building
 *
 * He is felt, not read: in how far a win or a defeat moves the boardroom, in
 * which of the Boardroom's four asks he is readier to grant, in a line of the
 * monthly memo, and in the one wish he makes each season and judges in May.
 *
 * WHAT IT NEVER TOUCHES: the honeymoon, the three weeks on the floor, the
 * second press, any AI club. Only the manager's own board confidence moves,
 * and by a few points at most.
 */
import type { Club, GameState } from './model'
import { RELEGATES, leagueTier } from './model'
import { leaguePos, sortTable } from './schedule'
import { isWomensId } from './gender'
import { ARC_OFF, arcHash, arcOf, type Conduct } from './arcbook'
import type { BoardAsk } from './boardroom'
import type { Vars } from './i18n'

export type JobProfile = 'giant' | 'fallen' | 'academy' | 'newcomer' | 'troubled' | 'minnow' | 'steady'
export type ChairType = 'stability' | 'ambition' | 'youth' | 'commercial'
export const CHAIR_TYPES: ChairType[] = ['stability', 'ambition', 'youth', 'commercial']

const median = (xs: number[]): number => {
  if (!xs.length) return 0
  const s = [...xs].sort((a, b) => a - b)
  const m = s.length >> 1
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

/** The world's clubs in the same game as this one. */
function worldOf(state: GameState, clubId: string): Club[] {
  const w = isWomensId(clubId)
  return Object.values(state.clubs).filter(c => isWomensId(c.id) === w && c.players.length > 0)
}

/** Titles this club has on the world's record (league and cup). */
function honours(state: GameState, clubId: string): number {
  return state.history.filter(h => h.champion === clubId).length
}

/** What kind of job this club is. Pure: read from the club as it stands. */
export function jobProfile(state: GameState, clubId: string): JobProfile {
  const club = state.clubs[clubId]
  if (!club) return 'steady'
  if (club.balance < 0 || (club.admin && club.admin.season >= state.season)) return 'troubled'
  const league = worldOf(state, clubId).filter(c => c.leagueId === club.leagueId)
  const lgBudget = median(league.map(c => c.budget))
  const lgRep = median(league.map(c => c.rep))
  const lgCap = median(league.map(c => c.capacity0 ?? c.capacity))
  // what a club of this standing usually has to spend, across the whole world
  const peers = worldOf(state, clubId).filter(c => c.id !== clubId && Math.abs(c.rep - club.rep) <= 4)
  const usual = median(peers.map(c => c.budget)) || club.budget
  const titles = honours(state, clubId)
  if (club.budget >= usual * 1.8 && titles === 0 && club.rep < 80) return 'newcomer'
  if (club.rep >= 84 && club.budget >= lgBudget) return 'giant'
  const cap = club.capacity0 ?? club.capacity
  const pedigree = (cap >= lgCap * 2 && cap >= 12000) || titles >= 2
  if (pedigree && (club.rep <= lgRep - 2 || leagueTier(club.leagueId) >= 2)) return 'fallen'
  const f = club.facilities ?? {}
  const vals = Object.values(f).filter((x): x is number => typeof x === 'number')
  const mean = vals.length ? vals.reduce((s, x) => s + x, 0) / vals.length : 0
  if ((f.academy ?? 0) - mean >= 0.8 && club.rep <= 76) return 'academy'
  const reps = league.map(c => c.rep).sort((a, b) => a - b)
  if (reps.length >= 4 && club.rep <= reps[Math.floor(reps.length / 4)]) return 'minnow'
  return 'steady'
}

/** The profile of the job the manager holds: the one he took, not whatever
 *  it has drifted into since (a club in the red is still the fallen giant he
 *  went to rebuild). Any other club reads live. */
function profileOf(state: GameState, clubId: string): JobProfile {
  const cur = state.arc?.cur
  if (cur && cur.c === clubId && clubId === state.userClubId && cur.prof) return cur.prof as JobProfile
  return jobProfile(state, clubId)
}

/** The man in the chair. Hidden. Fixed per club and save; a takeover seats a new one. */
export function chairmanOf(state: GameState, clubId: string): ChairType {
  const salt = state.arc?.chairSalt?.[clubId] ?? 0
  return CHAIR_TYPES[arcHash(`${state.seed}|${clubId}|chair|${salt}`) % CHAIR_TYPES.length]
}

// ---------------------------------------------------------------- demands ---

/**
 * ---- ONE LADDER OF TARGETS (2.0, owner 6 Dec 2026) ----
 *
 * "It should vary - winners, finalists, top 4, top 6, stay clear of
 * relegation." Before this the board's aim came from three places that
 * disagreed: a stature ladder with a play-off rung at sixth in leagues whose
 * play-offs take four, the treasury reading that ladder raw, and an ambitious
 * chairman who always wanted the top four. Now there is one ladder, built
 * from each league's own format, and one reader of it, boardTarget, which the
 * board, the treasury, the Finances screen, the desk, the letters and the
 * chairman all call.
 *
 * THE RUNGS, best first, as each league really runs:
 *
 *   win        win the league: the champion, which in a league with play-offs
 *              is the side that wins the final
 *   final      reach the final: only where the league has one
 *   playoffs   reach the play-offs: the league's own number of places (four,
 *              six or eight); a two-team play-off IS the final
 *   top4       finish in the top four: where four is not the play-off line
 *   top6       finish in the top six: where six is not the play-off line, and
 *              only above the play-off line (not in an eight-team play-off)
 *   tophalf    finish in the top half: where half the league sits two or
 *              more places below the rungs above
 *   topN       finish in the top eight, ten, twelve...: one rung half-way
 *              between those and survival, where that gap is five places or
 *              more (QA, 6 Dec 2026: without the two, half of most leagues
 *              were asked only to stay up)
 *   survive    stay clear of relegation, in a league that relegates; in a
 *              league that does not, stay off the bottom of the table
 *
 * So the Premier Division (play-offs four, ten clubs) reads win, final,
 * play-offs, top six, survive; the Elite 14 (six) win, final, top four,
 * play-offs, top ten, survive; the URC (eight, sixteen clubs) win, final, top
 * four, play-offs, top twelve, stay off the bottom; Pro D2 (six, sixteen) win,
 * final, top four, play-offs, top half, top twelve, survive; National One (no
 * play-offs, no final) win, top four, top six, top ten, survive.
 *
 * HOW A CLUB'S TARGET IS CHOSEN, once a season (see chooseAim): where the club
 * stands in its own league on reputation and on budget, blended with where it
 * finished last season, picks the rung that standing should reach. The kind
 * of job (jobProfile) moves it one rung, and a board that has looked at its
 * squad asks one rung less of a squad that ranks well below the target.
 */
export type AimRung = 'win' | 'final' | 'playoffs' | 'top4' | 'top6' | 'tophalf' | 'top8' | 'top10' | 'top12' | 'top14' | 'top16' | 'survive'
export interface BoardAim { rung: AimRung; text: string; pos: number }

/** The league's shape, from its own data: size and play-off places. */
function leagueShape(state: GameState, leagueId: string): { n: number; p: number; relegates: boolean } {
  const comp = state.comps[leagueId] as { table?: unknown[]; teamIds?: string[]; playoffTeams?: number } | undefined
  const n = Math.max(2, comp?.table?.length || comp?.teamIds?.length
    || Object.values(state.clubs).filter(c => c.leagueId === leagueId && c.players.length > 0).length || 14)
  return { n, p: comp?.playoffTeams ?? 0, relegates: RELEGATES.includes(leagueId) }
}

/** The rungs a league has, best first, each with the place that meets it. */
export function aimLadder(state: GameState, leagueId: string): BoardAim[] {
  const { n, p, relegates } = leagueShape(state, leagueId)
  const foot = n - 1
  const out: BoardAim[] = [{ rung: 'win', text: 'arc.aimWin', pos: 1 }]
  if (p >= 2) out.push({ rung: 'final', text: 'arc.aimFinal', pos: 2 })
  const mid: BoardAim[] = []
  if (p > 2) mid.push({ rung: 'playoffs', text: `arc.aimPlayoffs${p}`, pos: p })
  if (p !== 4) mid.push({ rung: 'top4', text: 'arc.aimTop4', pos: 4 })
  if (p !== 6 && p < 6) mid.push({ rung: 'top6', text: 'arc.aimTop6', pos: 6 })
  mid.sort((a, b) => a.pos - b.pos)
  for (const r of mid) if (r.pos < foot && r.pos > out[out.length - 1].pos) out.push(r)
  // THE MIDDLE OF THE TABLE (QA, 6 Dec 2026). With nothing between the last
  // of those and survival, a league of fourteen or sixteen asked half its
  // clubs, some of them sixth or seventh on paper, only to stay up. A top
  // half rung where the half sits two or more places below the last rung,
  // and one "top eight / ten / twelve..." rung half-way to the foot where
  // that gap is still five places or more.
  let last = out[out.length - 1].pos
  const half = Math.floor(n / 2)
  if (half >= last + 2 && half <= foot - 2) { out.push({ rung: 'tophalf', text: 'arc.aimTopHalf', pos: half }); last = half }
  if (foot - last >= 5) {
    const centre = (last + foot) / 2
    const pick = TOP_N.filter(x => x >= last + 2 && x <= foot - 2).sort((a, b) => Math.abs(a - centre) - Math.abs(b - centre))[0]
    if (pick) out.push({ rung: `top${pick}` as AimRung, text: `arc.aimTop${pick}`, pos: pick })
  }
  out.push({ rung: 'survive', text: relegates ? 'arc.aimSurvive' : 'arc.aimNotBottom', pos: Math.max(1, foot) })
  return out
}
const TOP_N = [8, 10, 12, 14, 16] as const

/** The ladder's rung nearest a finishing place (a tie goes to the easier). */
export function nearestRung(ladder: BoardAim[], pos: number): BoardAim {
  let best = ladder[0]
  for (const r of ladder) if (Math.abs(r.pos - pos) <= Math.abs(best.pos - pos)) best = r
  return best
}

/** A place in a league of `n`, on last season's finish: the same league read
 *  straight (scaled if it changed size), a club that came up from below
 *  expected near the foot, one that came down expected near the top. */
function lastPlace(state: GameState, clubId: string, leagueId: string, n: number): number | null {
  const lf = state.lastFinish?.[clubId]
  if (!lf || lf.p <= 0) return null
  if (lf.l === leagueId) return 1 + (lf.p - 1) * (n - 1) / Math.max(1, lf.n - 1)
  const was = leagueTier(lf.l), now = leagueTier(leagueId)
  if (was > now) return n - 1
  if (was < now) return 2
  return null
}

/** Where the club stands in its league on paper: its place by reputation and
 *  by budget, averaged, blended with where it finished last season. */
export function standingPlace(state: GameState, clubId: string): number {
  const club = state.clubs[clubId]
  if (!club) return 14
  const league = Object.values(state.clubs).filter(c => c.leagueId === club.leagueId && c.players.length > 0)
  const { n } = leagueShape(state, club.leagueId)
  const rank = (f: (c: Club) => number) => 1 + league.filter(c => c.id !== clubId && f(c) > f(club)).length
  const paper = (rank(c => c.rep) + rank(c => c.budget)) / 2
  const last = lastPlace(state, clubId, club.leagueId, n)
  return last == null ? paper : paper * 0.6 + last * 0.4
}

/** The rung a club's standing alone asks for: the best rung whose place the
 *  standing reaches. */
export function standingAim(state: GameState, clubId: string): BoardAim {
  const club = state.clubs[clubId]
  const ladder = aimLadder(state, club?.leagueId ?? '')
  const at = standingPlace(state, clubId)
  return ladder.find(r => r.pos >= at - 0.25) ?? ladder[ladder.length - 1]
}

const SHIFT: Record<JobProfile, number> = { giant: -1, fallen: -1, newcomer: -1, academy: 1, troubled: 1, minnow: 0, steady: 0 }

/**
 * The target this board would set this club today: the first rung at or
 * below its squad's rank in the league (1.9.21), eased a rung for a job in
 * trouble or an academy; the standing's rung, moved for the kind of job,
 * where there is no league rank. Read live; the season's own target is stamped from it
 * (setSeasonAim) so it holds all year.
 */
export function chooseAim(state: GameState, clubId: string): BoardAim {
  const club = state.clubs[clubId]
  const base = standingAim(state, clubId)
  if (ARC_OFF.on || !club) return base
  const steps = aimLadder(state, club.leagueId)
  // THE AIM IS SET BY THE SQUAD'S RANK (1.9.21, owner 12 Dec: "mid-table
  // careers swing too hard"). Stature set the aim and the squad only ever
  // lowered it one step (Bayonne, stature 79 and the tenth-best squad of
  // fourteen, was asked for the top half before that step). The board now
  // looks at where its squad ranks in the league and asks for the first rung
  // of the league's own ladder (aimLadder, 2.0) at or below that place: the
  // best squad the title, the second the final (or the top two), then the
  // top four, the play-offs, the top half or top N, and the rest to stay up.
  // The kind of job can only make the aim easier from there (a club in
  // trouble, an academy); a giant or a newcomer asks no more than its squad
  // can give. The standing (reputation, budget, last finish) sets the aim
  // only where there is no league rank to read.
  const rank = squadRank(state, clubId)
  if (rank != null) {
    let r = steps.findIndex(s => s.pos >= rank)
    if (r < 0) r = steps.length - 1
    return steps[Math.max(0, Math.min(steps.length - 1, r + Math.max(0, SHIFT[profileOf(state, clubId)])))]
  }
  const i = steps.findIndex(s => s.rung === base.rung)
  return steps[Math.max(0, Math.min(steps.length - 1, i + SHIFT[profileOf(state, clubId)]))]
}

/**
 * THE BOARD'S TARGET: the one reader. For the manager's own club it is the
 * season's stamped rung (setSeasonAim), so it does not move with a signing
 * or a run of form; for any other club, or a season not yet stamped, it is
 * what the board would set today. `pos` is the place that meets it, which is
 * what the table is read against during the season.
 */
export function boardTarget(state: GameState, clubId: string): BoardAim {
  const club = state.clubs[clubId]
  const a = state.boardAim
  if (club && a && a.c === clubId && a.s === state.season && a.l === club.leagueId) {
    const ladder = aimLadder(state, club.leagueId)
    const hit = ladder.find(r => r.rung === a.r)
    if (hit) return hit
  }
  return chooseAim(state, clubId)
}

/** Stamps the season's target for the manager's club: at a new career, at
 *  each new season and when a job is taken. */
export function setSeasonAim(state: GameState): void {
  const club = state.clubs[state.userClubId]
  if (state.unemployed || !club) return
  state.boardAim = { c: club.id, s: state.season, l: club.leagueId, r: chooseAim(state, club.id).rung }
}

/** Did the club meet this target? Read at the year end, before the fixtures
 *  are wiped: the league's champion wins it, a finalist reaches the final,
 *  and every other rung is a place in the table. */
export function aimMet(state: GameState, clubId: string, aim: BoardAim, pos: number): boolean {
  const club = state.clubs[clubId]
  const comp = state.comps[club?.leagueId ?? '']
  if (!club || !comp) return false
  const champ = comp.champion === clubId || (!comp.playoffTeams && pos === 1)
  if (aim.rung === 'win') return champ
  if (aim.rung === 'final') return champ || state.fixtures.some(f => f.compId === comp.id && f.stage === 'F' && (f.homeId === clubId || f.awayId === clubId))
  return pos > 0 && pos <= aim.pos
}

/** The best rung this season reached, as an index on the ladder (the
 *  ladder's length when not even the last was met). */
function rungReached(state: GameState, clubId: string, pos: number): number {
  const club = state.clubs[clubId]
  const ladder = aimLadder(state, club?.leagueId ?? '')
  const i = ladder.findIndex(r => aimMet(state, clubId, r, pos))
  return i < 0 ? ladder.length : i
}

/** Where every league club finished, for next season's targets. Called by the
 *  rollover while the final tables stand. */
export function recordFinishes(state: GameState): void {
  const out: Record<string, { l: string; p: number; n: number }> = {}
  for (const comp of Object.values(state.comps)) {
    if (!comp || comp.type !== 'league' || !Array.isArray(comp.table) || comp.table.length < 2) continue
    const order = sortTable(comp.table).map(r => r.teamId)
    // the clubs whose league this is (an academy league's sides are not)
    order.forEach((id, i) => { if (state.clubs[id]?.leagueId === comp.id) out[id] = { l: comp.id, p: comp.champion === id ? 1 : i + 1, n: order.length } })
  }
  state.lastFinish = out
}

/**
 * THE AIM A SAVE FROM BEFORE WAS PLAYING TO (load, once). The old board read
 * a seven-step ladder from stature: the title, the top two, the top four,
 * sixth, seventh, clear of the bottom two, off the bottom. The season in
 * progress keeps the target its manager was given, moved to the nearest rung
 * of the new ladder, rather than a new one sprung on him mid-year.
 */
export function legacyAimPos(state: GameState, clubId: string): number {
  const club = state.clubs[clubId]
  const n = leagueShape(state, club?.leagueId ?? '').n
  const steps = [1, 2, 4, 6, 7, Math.max(1, n - 2), Math.max(1, n - 1)].map(p => Math.min(p, n))
  const rep = club?.rep ?? 60
  const i = rep >= 87 ? 0 : rep >= 80 ? 3 : rep >= 72 ? 4 : 5
  if (ARC_OFF.on || !club) return steps[i]
  let j = Math.max(0, Math.min(steps.length - 1, i + SHIFT[profileOf(state, clubId)]))
  const rank = squadRank(state, clubId)
  if (rank != null && ((steps[j] <= n / 2 && rank - steps[j] >= 2) || (steps[j] === 1 && rank > 1))) j = Math.min(steps.length - 1, j + 1)
  return steps[j]
}

/** The old aim keys a save may carry in its letters, and the place each meant
 *  (the survival rungs counted from the foot of the league). */
const LEGACY_AIM_KEYS: Record<string, number> = {
  'objectives.boardTitle': 1, 'arc.aimTop2': 2, 'objectives.boardPlayoffs': 6,
  'objectives.boardTopHalf': 7, 'arc.aimTop7': 7, 'objectives.boardSurvive': -2,
}

/** save.ts migrate: a save from before the ladder. The season in progress
 *  gets the nearest rung to the aim it was playing to, and every letter that
 *  names an old aim names the nearest rung instead (the old keys are gone).
 *  Runs once: a save with a stamped target has nothing to move. */
export function migrateBoardAim(state: GameState): void {
  if (state.boardAim) return
  const club = state.unemployed ? null : state.clubs[state.userClubId]
  const lgId = club?.leagueId ?? 'prem'
  const ladder = aimLadder(state, lgId)
  const n = leagueShape(state, lgId).n
  if (club) state.boardAim = { c: club.id, s: state.season, l: club.leagueId, r: nearestRung(ladder, legacyAimPos(state, club.id)).rung }
  const swap: Record<string, string> = {}
  for (const [k, p] of Object.entries(LEGACY_AIM_KEYS)) swap[k] = nearestRung(ladder, p < 0 ? n + p : p).text
  const fix = (v: unknown): unknown => {
    if (typeof v === 'string') {
      if (swap[v]) return swap[v]
      if (v.includes('"objectives.board') || v.includes('"arc.aimTop')) {
        let s = v
        for (const [k, to] of Object.entries(swap)) s = s.split(`"${k}"`).join(`"${to}"`)
        return s
      }
      return v
    }
    if (Array.isArray(v)) { for (let i = 0; i < v.length; i++) v[i] = fix(v[i]); return v }
    if (v && typeof v === 'object') { for (const k of Object.keys(v)) (v as Record<string, unknown>)[k] = fix((v as Record<string, unknown>)[k]); return v }
    return v
  }
  // the letters, the review and the annals are where an aim is ever written down
  for (const k of ['news', 'review', 'annals', 'inbox'] as const) {
    const box = (state as unknown as Record<string, unknown>)[k]
    if (box) fix(box)
  }
}

/**
 * THE STATURE THE BOARD JUDGES BY (1.9.21, owner 12 Dec: board targets by
 * the club's strength rank). A board's patience and the weight it gives a
 * result were read off the club's name alone (rep), so a big name with the
 * tenth-best squad in its league was judged like a contender every week. The
 * board now judges by the smaller of the name and what the squad's rank in
 * its league would make it: the best squad reads 93, the worst 48, in a
 * straight line. A club whose squad matches its name is judged as before.
 */
export function boardStature(state: GameState, clubId: string): number {
  const club = state.clubs[clubId]
  const rep = club?.rep ?? 60
  const n = state.comps[club?.leagueId ?? '']?.teamIds?.length ?? 0
  const rank = squadRank(state, clubId)
  if (rank == null || n < 2) return rep
  return Math.min(rep, 93 - ((rank - 1) / (n - 1)) * 45)
}

/** A club's squad on paper: the mean current ability of its best 23 senior men. */
export function squadDepth(state: GameState, id: string): number {
  const ca = (state.clubs[id]?.players ?? []).map(pid => state.players[pid]).filter(p => p && !p.acad).map(p => p.ca).sort((a, b) => b - a).slice(0, 23)
  return ca.length ? ca.reduce((a, b) => a + b, 0) / ca.length : 0
}

/** Where a club's squad stands in its league on paper (squadDepth), ranked.
 *  Null outside a league. */
function squadRank(state: GameState, clubId: string): number | null {
  const club = state.clubs[clubId]
  const ids = state.comps[club?.leagueId ?? '']?.teamIds
  if (!club || !ids?.includes(clubId)) return null
  const depth = (id: string) => squadDepth(state, id)
  const mine = depth(clubId)
  return 1 + ids.filter(id => id !== clubId && depth(id) > mine).length
}

/** How far a result moves this boardroom, beside everything else it weighs. */
export function chairSwing(state: GameState): number {
  if (ARC_OFF.on || state.unemployed) return 1
  const ch = chairmanOf(state, state.userClubId)
  const f = ch === 'stability' ? 0.9 : ch === 'ambition' ? 1.1 : 1
  return profileOf(state, state.userClubId) === 'newcomer' ? f * 1.12 : f
}

/** The chairman's leaning on each of the Boardroom's asks. */
export function chairAskTilt(state: GameState, ask: BoardAsk): number {
  if (ARC_OFF.on || state.unemployed) return 0
  const ch = chairmanOf(state, state.userClubId)
  const T: Record<ChairType, Partial<Record<BoardAsk, number>>> = {
    stability: { time: 0.08, funds: -0.05 },
    ambition: { funds: 0.08, time: -0.08 },
    youth: { staff: 0.08 },
    commercial: { facilities: 0.08, funds: -0.05 },
  }
  return T[ch][ask] ?? 0
}

// ------------------------------------------------------------ the wish ---

const WISHES: Record<ChairType, [string, string]> = {
  stability: ['steady', 'black'],
  ambition: ['silver', 'beyond'],
  youth: ['debuts', 'homegrown'],
  commercial: ['crowd', 'profit'],
}

/** The one thing the chairman wants this season, as a key. */
export function chairWish(state: GameState): string | null {
  if (ARC_OFF.on || state.unemployed || !state.clubs[state.userClubId]) return null
  const ch = chairmanOf(state, state.userClubId)
  const pair = WISHES[ch]
  return pair[arcHash(`${state.seed}|${state.userClubId}|wish|${state.season}`) % 2]
}

/** Was the wish met? Read at the year end, before anything is wiped. */
function wishMet(state: GameState, wish: string, row: { pos: number; deb: number } | null): boolean {
  const club = state.clubs[state.userClubId]
  if (!club) return false
  const comp = state.comps[club.leagueId]
  const pos = row?.pos || leaguePos(comp?.table, club.id)
  const books = state.books && state.books.clubId === club.id ? state.books : null
  const drift = books ? club.balance - books.opening - (state.injectedThisSeason ?? 0) : 0
  switch (wish) {
    case 'steady': {
      const prev = [...state.mgr.finishes].reverse().find(f => f.clubId === club.id && f.season === state.season - 1)
      const aim = boardTarget(state, club.id).pos
      // progress is a climb; standing still counts only where the board
      // wanted him to be. "pos <= prev" read last of twelve, twice, as
      // "steady progress up the table, and got it" (1.8.5 career QA)
      return pos > 0 && (prev && prev.leagueId === club.leagueId ? pos < prev.pos || (pos === prev.pos && pos <= aim) : pos <= aim)
    }
    case 'black': return club.balance - (state.injectedThisSeason ?? 0) >= 0 && drift >= 0
    case 'silver': return state.mgr.trophies.some(x => x.season === state.season) ||
      state.fixtures.some(f => f.stage === 'F' && f.played && (f.homeId === club.id || f.awayId === club.id))
    // ONE RUNG ABOVE THE BOARD'S OWN TARGET (2.0, owner 6 Dec 2026). The
    // ambitious chairman wanted the top four whatever the board had asked,
    // so at a club told to stay up he wanted a play-off place and at a giant
    // told to win the league he wanted less than his own board. He now reads
    // the same ladder and wants one rung better (the league itself, when the
    // board already asks for it).
    case 'beyond': {
      const ladder = aimLadder(state, club.leagueId)
      const i = ladder.findIndex(r => r.rung === boardTarget(state, club.id).rung)
      return pos > 0 && rungReached(state, club.id, pos) <= Math.max(0, i - 1)
    }
    case 'debuts': return (row?.deb ?? 0) >= 3
    case 'homegrown': return club.players.map(id => state.players[id])
      .filter(p => p && !p.acad && p.homegrown && p.stats.apps >= 8).length >= 3
    case 'crowd': return (state.fanMood ?? 60) >= 65
    case 'profit': return drift >= 0
    default: return false
  }
}

/** Each profile's standing demand, judged in May: +/- confidence and a line. */
function profileDemand(state: GameState, prof: JobProfile, row: { pos: number; deb: number } | null): { k: string; d: number } | null {
  const club = state.clubs[state.userClubId]
  if (!club) return null
  const comp = state.comps[club.leagueId]
  const pos = row?.pos || leaguePos(comp?.table, club.id)
  const prev = [...state.mgr.finishes].reverse().find(f => f.clubId === club.id && f.season === state.season - 1)
  switch (prof) {
    case 'giant': {
      const recent = state.mgr.trophies.filter(x => x.clubId === club.id && x.season >= state.season - 1).length
      const tenure = state.season - (state.tenureStart ?? state.season) + 1
      if (state.mgr.trophies.some(x => x.clubId === club.id && x.season === state.season)) return { k: 'arc.demGiantWon', d: 2 }
      return tenure >= 2 && recent === 0 ? { k: 'arc.demGiantEmpty', d: -3 } : null
    }
    case 'fallen':
      if (!prev || prev.leagueId !== club.leagueId || pos <= 0) return null
      return pos < prev.pos ? { k: 'arc.demFallenRise', d: 2 } : pos > prev.pos ? { k: 'arc.demFallenSlide', d: -2 } : null
    case 'academy':
      return (row?.deb ?? 0) >= 2 ? { k: 'arc.demAcademyKept', d: 2 } : (row?.deb ?? 0) === 0 ? { k: 'arc.demAcademyIdle', d: -2 } : null
    case 'newcomer': {
      const met = aimMet(state, club.id, boardTarget(state, club.id), pos)
      return pos > 0 && met ? { k: 'arc.demNewcomerMet', d: 2 } : pos > 0 ? { k: 'arc.demNewcomerMissed', d: -3 } : null
    }
    case 'troubled': {
      const books = state.books && state.books.clubId === club.id ? state.books : null
      if (!books) return null
      return club.balance - (state.injectedThisSeason ?? 0) >= books.opening ? { k: 'arc.demTroubledMended', d: 3 } : { k: 'arc.demTroubledWorse', d: -2 }
    }
    default: return null
  }
}

/**
 * The summer verdict (arc.ts, from the rollover while the season's facts are
 * still standing): the chairman's wish and the job's standing demand, each a
 * few points of confidence either way, told in one letter. Returns the rows
 * for the letter, or null when there is nothing to say.
 */
export function boardSummer(state: GameState, row: { pos: number; deb: number } | null): Vars[] | null {
  if (ARC_OFF.on || state.unemployed) return null
  const club = state.clubs[state.userClubId]
  if (!club) return null
  const rows: Vars[] = []
  let delta = 0
  const wish = chairWish(state)
  if (wish) {
    const met = wishMet(state, wish, row)
    delta += met ? 3 : -3
    rows.push({ k: met ? 'arc.wishMet' : 'arc.wishMissed', wish_k: `arc.wish.${wish}` })
  }
  const dem = profileDemand(state, profileOf(state, club.id), row)
  if (dem) { delta += dem.d; rows.push({ k: dem.k }) }
  club.boardConfidence = Math.max(5, Math.min(100, club.boardConfidence + delta))
  return rows.length ? rows : null
}

/**
 * ---- HOW, NOT ONLY WHAT ----
 *
 * The board judged the finish, the books and the chairman's one wish, and
 * never the way the season was run: a broken promise cost a player's morale
 * and an agent's trust but not a word upstairs. Now the May letter reads the
 * season's conduct row (repute.ts conductRow) as well, each man in the chair
 * through his own eyes:
 *
 *   any chairman   promises broken (-1 each, -2 at most), promises kept (+1),
 *                  debt grown on the manager's watch (-1), hard calls with an
 *                  unhappy room (-1)
 *   stability      a winning side hard to beat (+1); spending within means
 *                  (+2); debt grown (-2 rather than -1)
 *   commercial     spending within means (+2); debt grown (-2)
 *   ambition       a winning side that scores (+1); the money spent boldly,
 *                  and the club still in the black (+1)
 *   youth          academy debuts (+2); spending within means, the books
 *                  level without selling men to level them (+1, as any
 *                  chairman but an ambitious one; said of the wage bill too
 *                  when it ran under budget, or under the league's own share)
 *   any chairman   a busy touchline in a winning season (+1); in a losing
 *                  one, -1 from a stability chairman
 *
 * And said without points: the signings the salary cap or an embargo refused.
 *
 * What the chairman's wish already judged this season (the books, the debuts)
 * is not judged twice. The sum is held to METHOD_CAP either way, and the
 * letter names the one or two that weighed most. The points are returned, not
 * applied: the rollover adds them AFTER the summer pull toward the finish,
 * which would otherwise halve them (rollover.ts, the boardroom reset).
 */
export const METHOD_CAP = 4

export function boardMethod(state: GameState, row: Conduct | null): { d: number; rows: Vars[] } {
  const none = { d: 0, rows: [] }
  if (ARC_OFF.on || state.unemployed || !row) return none
  const club = state.clubs[state.userClubId]
  if (!club || row.c !== club.id) return none
  const ch = chairmanOf(state, club.id)
  const wish = chairWish(state)
  const books = state.books && state.books.clubId === club.id ? state.books : null
  const drift = books ? club.balance - books.opening - (state.injectedThisSeason ?? 0) : 0
  const careful = ch === 'stability' || ch === 'commercial'
  const spend = row.wages > 0 ? row.buy / row.wages : 0
  const parts: { k: string; d: number }[] = []
  if (row.broke > 0) parts.push({ k: 'arc.meth.broke', d: -Math.min(2, row.broke) })
  else if (row.kind >= 3) parts.push({ k: 'arc.meth.kept', d: 1 })
  if (books && drift < 0 && club.balance < 0) parts.push({ k: 'arc.meth.debt', d: careful ? -2 : -1 })
  else if (books && drift >= 0 && spend < 0.25 && wish !== 'black' && wish !== 'profit') {
    // THE CAREFUL MANAGER IS CREDITED BY MORE THAN THE CAREFUL CHAIRMAN (1.8.5
    // career QA: a manager who kept the bill under budget for eight seasons
    // under a youth chairman never read a word of it). A careful chair as
    // before; any other, a point, for a bill held under its budget as well
    // (an ambitious one excepted: he wanted the money used)
    // (and books kept level by selling his men are a seller's, not a careful
    // man's: those go unremarked by any but the careful chair)
    const under = (row.wr ?? 0) > 0 && (row.wr ?? 0) <= Math.max(92, row.wrl ?? 0)
    const sold = row.wages > 0 ? (row.sell ?? 0) / row.wages : 0
    if (careful) parts.push({ k: under ? 'arc.meth.prudentWages' : 'arc.meth.prudent', d: 2 })
    else if (ch !== 'ambition' && sold < 0.3) parts.push({ k: under ? 'arc.meth.prudentWages' : 'arc.meth.prudent', d: 1 })
  }
  if (row.hard >= 5 && row.mor < 6) parts.push({ k: 'arc.meth.hard', d: -1 })
  if (ch === 'youth' && row.deb >= 2 && wish !== 'debuts') parts.push({ k: 'arc.meth.academy', d: 2 })
  if (ch === 'ambition' && row.lg > 0 && row.w > row.l && row.pf / row.lg >= 1.15) parts.push({ k: 'arc.meth.attack', d: 1 })
  if (ch === 'ambition' && spend >= 0.45 && club.balance >= 0) parts.push({ k: 'arc.meth.spent', d: 1 })
  if (ch === 'stability' && row.lg > 0 && row.w > row.l && row.pa / row.lg <= 0.85) parts.push({ k: 'arc.meth.defence', d: 1 })
  // THE TOUCHLINE (1.8.5 career QA): a season of changed plans and half-time
  // answers, which the board reads by what it brought. Winning, a point from
  // anybody; losing, a point off a chairman who likes things steady.
  const busy = (row.pl ?? 0) >= 4 || (row.m > 0 && (row.chg ?? 0) / row.m >= 0.25)
  if (busy && row.w > row.l) parts.push({ k: 'arc.meth.tacWorked', d: 1 })
  else if (busy && ch === 'stability') parts.push({ k: 'arc.meth.tacRestless', d: -1 })
  // WHAT HELD HIM BACK (1.8.5 career QA: a manager the cap refused 26 times
  // in ten seasons and an embargo 13 was never told so in one place). Said,
  // not scored: the rule is the league's, and the board knows it.
  const said: Vars[] = []
  if ((row.embb ?? 0) >= 1) said.push({ k: 'arc.meth.embargo' })
  else if ((row.capb ?? 0) >= 2) said.push({ k: 'arc.meth.capHeld' })
  if (!parts.length) return { d: 0, rows: said }
  const d = Math.max(-METHOD_CAP, Math.min(METHOD_CAP, parts.reduce((s, x) => s + x.d, 0)))
  const told = [...parts].sort((a, b) => Math.abs(b.d) - Math.abs(a.d)).slice(0, 2)
  return { d, rows: [...told.map(x => ({ k: x.k })), ...said] }
}

/** A line for the monthly memo: what the chairman made of it, in his own terms. */
export function chairMemoRow(state: GameState): Vars | null {
  if (ARC_OFF.on || state.unemployed) return null
  const club = state.clubs[state.userClubId]
  if (!club) return null
  const ch = chairmanOf(state, club.id)
  const good = club.boardConfidence >= 55
  return { k: `arc.memo.${ch}${good ? 'Good' : 'Poor'}`, wish_k: `arc.wish.${chairWish(state) ?? 'steady'}` }
}


/** A takeover seats a different kind of man in the chair (arc.ts, weekly). */
export function newChairman(state: GameState, clubId: string): void {
  const a = arcOf(state)
  a.chairSalt[clubId] = (a.chairSalt[clubId] ?? 0) + 1
}
