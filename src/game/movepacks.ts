// ---- MOVE PACKS (2.0, owner 6 Dec 2026) ----
//
// "Offer packs of different moves so you can upgrade." A pack is a named set
// of new moves for the playbook, and the owner ruled how a manager gets one:
// it is EARNED in play, never sold. No price, no timer, no shop: a pack opens
// when the career has done the thing its rule names (a coach of a given badge
// on the staff, a season finished playing a given style, a trophy, a Test
// job), and once opened it stays open for the rest of the career, whatever
// happens to the coach or the job afterwards.
//
// WHAT LIVES WHERE
//   The moves themselves are ordinary moves, written beside the rest of the
//   library in moves.ts (PACK_MOVES), so the match engine, the commentary and
//   the clips read them exactly as they read any other call. Their runs for
//   the preview and the highlight clip are in ui/clipPlays.ts (TRACKS).
//   This file holds the packs: which moves each one carries and the rule that
//   earns it, and the career's record of what it has earned.
//
// THE FLAG. Packs are behind MOVE_PACKS (off by default) until the owner has
// supplied his moves. Off, nothing here runs: no pack is shown, none can be
// earned, a pack move in a saved playbook is not called, and the game plays
// to the digit as it did (resultsgolden). On, every pack starts locked, so a
// career plays exactly as before until one is earned (bandcheck).
//
// AI CLUBS NEVER RUN PACK MOVES. An AI coach calls his philosophy's moves
// (moves.ts PH_MOVES) and nothing else; a pack is the manager's own reward.
// So turning the flag on changes no result anywhere in the world but the
// manager's own matches, and only once he has earned a pack and called one of
// its moves. See docs/2.0-move-packs.md.
//
// Nothing here draws on the game's dice: earning a pack is read off the
// career, and the moment it opens is a quiet card on the Playbook.

import type { GameState, StaffLevels } from './model'
import { ATK_STYLES, DEF_STYLES, atkName, defName, stylesOf, type AtkStyle, type DefStyle } from './styles'
import { t } from './i18n'

// ------------------------------------------------------------------ the flag

/** the switch a tester or the owner flips to see packs before release: a
 *  localStorage key in the browser, an environment variable for the scripts */
export const MOVE_PACKS_KEY = 'rm-flag-move-packs'
export const MOVE_PACKS_ENV = 'PHASE_MOVE_PACKS'

let flag: boolean | undefined
/** MOVE_PACKS: off by default. Read once and kept, because the engine asks on
 *  every tick of every match. */
export function movePacksOn(): boolean {
  if (flag !== undefined) return flag
  let on = false
  try {
    const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env
    if (env?.[MOVE_PACKS_ENV] === '1') on = true
  } catch { /* no environment */ }
  try {
    if (!on && globalThis.localStorage?.getItem(MOVE_PACKS_KEY) === '1') on = true
  } catch { /* storage refused */ }
  flag = on
  return on
}
/** for the probes: force the flag on or off, or null to read it again */
export function setMovePacksFlag(v: boolean | null): void { flag = v ?? undefined }

// ------------------------------------------------------------------ the rules

/** A rule a pack is earned by. Rules nest with `all` and `any`. */
export type PackRule =
  /** a coach in this post on the manager's staff with at least this badge
   *  (1 bronze, 2 silver, 3 gold) */
  | { kind: 'coach'; role: keyof StaffLevels; level: 1 | 2 | 3 }
  /** this many seasons finished (default one) with the side playing this
   *  attack style, or this defence style, or both, when the season ended */
  | { kind: 'style'; atk?: AtkStyle; def?: DefStyle; seasons?: number }
  /** this many trophies won as a manager (default one), of a kind if named */
  | { kind: 'trophy'; count?: number; type?: 'league' | 'cup' | 'intl' }
  /** in charge of a national side, now or at any time in the career */
  | { kind: 'test' }
  | { kind: 'all'; of: PackRule[] }
  | { kind: 'any'; of: PackRule[] }

export interface MovePack {
  id: string
  /** i18n keys: the pack's name and one line on what kind of rugby it is */
  name: string
  desc: string
  /** move ids, each written in moves.ts PACK_MOVES */
  moves: string[]
  rule: PackRule
}

/**
 * THE PACKS. One example for now, to prove the road end to end; the owner's
 * own go here (docs/2.0-move-packs.md says how).
 *
 * The attack coach's notebook: three backline moves a gold-badge attack
 * coach brings with him. Between them they beat and are beaten by the same
 * defences (a narrow line, a rush, a drift), so the pack adds choices
 * rather than an answer to everything.
 */
export const MOVE_PACKS: MovePack[] = [
  {
    id: 'attackNotebook',
    name: 'packs.attackNotebook',
    desc: 'packs.attackNotebookDesc',
    moves: ['mv_skip', 'mv_dummyswitch', 'mv_shortside'],
    rule: { kind: 'coach', role: 'attack', level: 3 },
  },
]
export const PACK_BY_ID: Record<string, MovePack> = Object.fromEntries(MOVE_PACKS.map(p => [p.id, p]))

// ------------------------------------------------------------------ the record

/** What the career keeps (state.movePacks): every pack it has been shown,
 *  with the rule as it stood when it first saw it, and when each was earned.
 *  An earned pack is never taken back, so if a pack's rule is changed in a
 *  later version a career that earned it under the old rule keeps it; one
 *  that has not reads the new rule. */
export interface PackRecord {
  rule: PackRule
  /** when it was earned: season index and week */
  got?: { season: number; week: number }
  /** the manager has seen the quiet card that says so */
  seen?: true
}
export interface MovePacksState {
  v: 1
  packs: Record<string, PackRecord>
  /** the manager's side at the end of each season he finished in a club job:
   *  its attack and defence style, for the style rules */
  seasons: { season: number; atk: AtkStyle; def: DefStyle }[]
}

const fresh = (): MovePacksState => ({ v: 1, packs: {}, seasons: [] })

/** the career's record, made on first use */
export function packsOf(state: GameState): MovePacksState {
  if (!state.movePacks) state.movePacks = fresh()
  return state.movePacks
}

// ------------------------------------------------------------------ reading a rule

function staffLevel(state: GameState, role: keyof StaffLevels): number {
  const v = state.staff?.[role]
  return Number.isFinite(v) ? v : 0
}
function styleSeasons(state: GameState, atk?: AtkStyle, def?: DefStyle): number {
  return (state.movePacks?.seasons ?? []).filter(s => (!atk || s.atk === atk) && (!def || s.def === def)).length
}
function trophies(state: GameState, type?: 'league' | 'cup' | 'intl'): number {
  return (state.mgr?.trophies ?? []).filter(tr => !type || state.comps?.[tr.compId]?.type === type).length
}
function heldTestJob(state: GameState): boolean {
  return state.natConfidence != null || (state.natHistory?.length ?? 0) > 0
}

/** whether the career has done what the rule asks */
export function ruleMet(state: GameState, r: PackRule): boolean {
  switch (r.kind) {
    case 'coach': return !state.unemployed && staffLevel(state, r.role) >= r.level
    case 'style': return styleSeasons(state, r.atk, r.def) >= (r.seasons ?? 1)
    case 'trophy': return trophies(state, r.type) >= (r.count ?? 1)
    case 'test': return heldTestJob(state)
    case 'all': return r.of.every(x => ruleMet(state, x))
    case 'any': return r.of.some(x => ruleMet(state, x))
  }
}

/** The rule in plain words: what earns the pack. */
export function ruleText(r: PackRule): string {
  switch (r.kind) {
    case 'coach': return t('packs.ruleCoach', { role: t(`staff.${ROLE_KEY[r.role]}`), badge: t(`staff.badge${r.level}`).toLowerCase() })
    case 'style': {
      const n = r.seasons ?? 1, one = n === 1 ? '1' : 'N'
      if (r.atk && r.def) return t(`packs.ruleStyleBoth${one}`, { n, atk: t(atkName(r.atk)), def: t(defName(r.def)) })
      if (r.def) return t(`packs.ruleStyleDef${one}`, { n, style: t(defName(r.def)) })
      return t(`packs.ruleStyleAtk${one}`, { n, style: r.atk ? t(atkName(r.atk)) : '' })
    }
    case 'trophy': {
      const n = r.count ?? 1
      const what = r.type === 'league' ? 'League' : r.type === 'cup' ? 'Cup' : r.type === 'intl' ? 'Intl' : 'Any'
      return t(n === 1 ? `packs.ruleTrophy${what}1` : `packs.ruleTrophy${what}N`, { n })
    }
    case 'test': return t('packs.ruleTest')
    case 'all': return r.of.map(ruleText).join(t('packs.and'))
    case 'any': return r.of.map(ruleText).join(t('packs.or'))
  }
}

/** Where the career stands against the rule, in plain words, or null when
 *  there is nothing useful to say beyond the rule itself. */
export function ruleProgress(state: GameState, r: PackRule): string | null {
  switch (r.kind) {
    case 'coach': {
      const have = staffLevel(state, r.role)
      const role = t(`staff.${ROLE_KEY[r.role]}`)
      return have > 0 ? t('packs.nowCoach', { role, badge: t(`staff.badge${Math.min(3, have)}`).toLowerCase() }) : t('packs.nowNoCoach')
    }
    case 'style': {
      const n = r.seasons ?? 1
      return n > 1 ? t('packs.nowCount', { have: Math.min(n, styleSeasons(state, r.atk, r.def)), n }) : null
    }
    case 'trophy': {
      const n = r.count ?? 1
      return n > 1 ? t('packs.nowCount', { have: Math.min(n, trophies(state, r.type)), n }) : null
    }
    default: return null
  }
}

const ROLE_KEY: Record<keyof StaffLevels, string> = {
  assistant: 'roleAssistant', physio: 'rolePhysio', scout: 'roleScout', attack: 'roleAttack',
  defence: 'roleDefence', scrumCoach: 'roleScrumCoach', kicking: 'roleKicking', academyCoach: 'roleAcademyCoach',
}

// ------------------------------------------------------------------ earning

/** a pack this career has earned */
export function packEarned(state: GameState, id: string): boolean {
  return !!state.movePacks?.packs[id]?.got
}

/** every move id in a pack this career has earned (flag on only) */
export function earnedMoves(state: GameState): string[] {
  if (!movePacksOn() || !state.movePacks) return []
  return MOVE_PACKS.filter(p => packEarned(state, p.id)).flatMap(p => p.moves)
}

/** whether the manager may call this pack move: the flag is on and a pack
 *  he has earned carries it. AI clubs never get here (moves.ts callsOf). */
export function packMoveUsable(state: GameState, id: string): boolean {
  if (!movePacksOn() || !state.movePacks) return false
  for (const p of MOVE_PACKS) if (p.moves.includes(id) && packEarned(state, p.id)) return true
  return false
}

/**
 * The career's packs brought up to date: each one is recorded the first time
 * the career sees it (with its rule as it stood), and any whose rule is now
 * met is earned. Returns the packs earned by this call. Run at the end of
 * every week and when the Playbook opens, so hiring a coach shows
 * at once. A no-op with the flag off.
 */
export function packsWeek(state: GameState): string[] {
  if (!movePacksOn()) return []
  const rec = packsOf(state)
  const now: string[] = []
  for (const p of MOVE_PACKS) {
    const r = rec.packs[p.id] ??= { rule: JSON.parse(JSON.stringify(p.rule)) as PackRule }
    if (r.got) continue
    // a locked pack follows the rule as it is written now
    r.rule = JSON.parse(JSON.stringify(p.rule)) as PackRule
    if (ruleMet(state, p.rule)) {
      r.got = { season: state.season, week: state.week }
      now.push(p.id)
    }
  }
  return now
}

/** The season's style, written down in the summer before the rollover (for
 *  the style rules). Only a manager in a club job has a side's style. */
export function notePackSeason(state: GameState): void {
  if (!movePacksOn() || state.unemployed) return
  const club = state.clubs?.[state.userClubId]
  const sty = club ? stylesOf(state, club) : null
  if (!sty) return
  const rec = packsOf(state)
  if (rec.seasons.some(s => s.season === state.season)) return
  rec.seasons.push({ season: state.season, atk: sty.atk, def: sty.def })
}

/** earned packs the manager has not yet been told about */
export function unseenPacks(state: GameState): MovePack[] {
  if (!movePacksOn() || !state.movePacks) return []
  return MOVE_PACKS.filter(p => state.movePacks!.packs[p.id]?.got && !state.movePacks!.packs[p.id].seen)
}
export function markPacksSeen(state: GameState): void {
  if (!state.movePacks) return
  for (const r of Object.values(state.movePacks.packs)) if (r.got) r.seen = true
}

// ------------------------------------------------------------------ old saves

function validRule(r: unknown, depth = 0): r is PackRule {
  if (!r || typeof r !== 'object' || depth > 6) return false
  const o = r as Record<string, unknown>
  switch (o.kind) {
    case 'coach': return typeof o.role === 'string' && o.role in ROLE_KEY && [1, 2, 3].includes(o.level as number)
    case 'style': return (o.atk === undefined || ATK_STYLES.includes(o.atk as AtkStyle))
      && (o.def === undefined || DEF_STYLES.includes(o.def as DefStyle))
      && (o.seasons === undefined || (Number.isInteger(o.seasons) && (o.seasons as number) > 0))
    case 'trophy': return (o.count === undefined || (Number.isInteger(o.count) && (o.count as number) > 0))
      && (o.type === undefined || ['league', 'cup', 'intl'].includes(o.type as string))
    case 'test': return true
    case 'all': case 'any': return Array.isArray(o.of) && o.of.every(x => validRule(x, depth + 1))
    default: return false
  }
}

/**
 * MIGRATION. A save from before packs has no record, and gets none until the
 * flag is on and a week is played (packsWeek). A damaged record is mended
 * rather than half-read: a pack with an unreadable rule takes the rule as it
 * is written now, an earned date that is not a date is dropped (the pack is
 * then earned again on its rule), and a style season that is not one goes.
 * A pack the game no longer has stays in the record, harmless, so a career
 * that earned it keeps it if it comes back. Idempotent.
 */
export function migrateMovePacks(s: GameState): void {
  const raw = s.movePacks as unknown
  if (raw === undefined) return
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) { delete s.movePacks; return }
  const m = raw as Partial<MovePacksState> & Record<string, unknown>
  if (!m.packs || typeof m.packs !== 'object' || Array.isArray(m.packs)) m.packs = {}
  for (const [id, r] of Object.entries(m.packs as Record<string, unknown>)) {
    if (!r || typeof r !== 'object') { delete (m.packs as Record<string, unknown>)[id]; continue }
    const rec = r as Partial<PackRecord>
    if (!validRule(rec.rule)) {
      if (PACK_BY_ID[id]) rec.rule = JSON.parse(JSON.stringify(PACK_BY_ID[id].rule)) as PackRule
      else { delete (m.packs as Record<string, unknown>)[id]; continue }
    }
    if (rec.got !== undefined && !(rec.got && Number.isInteger(rec.got.season) && Number.isInteger(rec.got.week))) delete rec.got
    if (rec.seen !== undefined && rec.seen !== true) delete rec.seen
  }
  if (!Array.isArray(m.seasons)) m.seasons = []
  m.seasons = m.seasons.filter(x => x && Number.isInteger(x.season) && ATK_STYLES.includes(x.atk) && DEF_STYLES.includes(x.def))
  m.v = 1
}
