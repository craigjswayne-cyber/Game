// The player sheet's constants and helpers: attributes, season stats,
// partnership chemistry, the career table, positions and shirts.
import type { Pos } from '../../data/types'
import { t } from '../i18n'
import type { CareerRow, Player, SeasonStats } from './types'

export const ATTR_KEYS = [
  'tac', 'str', 'scr', 'lin', 'ruc', 'han', 'pas', 'kic', 'goa',
  'pac', 'sta', 'agi', 'vis', 'dec', 'pos', 'agg', 'lea', 'wor',
] as const

export const emptyStats = (): SeasonStats => ({
  apps: 0, starts: 0, tries: 0, points: 0, cons: 0, pens: 0, conA: 0, penA: 0, tkl: 0, tklM: 0, drops: 0,
  yc: 0, rc: 0, ratingSum: 0, motm: 0, mins: 0, mSum: 0, mApps: 0,
})

/** A kicker's record at goal this season, from the kicks the game counted:
 *  made, taken and the rate, for conversions, penalties and both together.
 *  null for a kind with nothing counted yet, so a screen shows a dash rather
 *  than 0 from 0, and a season from before attempts were counted (1.9.12)
 *  reads from the day it was first loaded, never as more made than taken. */
export interface KickLine { made: number; att: number; pct: number }
export function kickRecord(s: Pick<SeasonStats, 'cons' | 'pens' | 'conA' | 'penA' | 'con0' | 'pen0'>): { con: KickLine | null; pen: KickLine | null; all: KickLine | null } {
  const line = (made: number, att: number): KickLine | null =>
    att > 0 ? { made: Math.min(made, att), att, pct: Math.round(Math.min(made, att) / att * 100) } : null
  const cm = Math.max(0, s.cons - (s.con0 ?? 0)), ca = s.conA ?? 0
  const pm = Math.max(0, s.pens - (s.pen0 ?? 0)), pa = s.penA ?? 0
  return { con: line(cm, ca), pen: line(pm, pa), all: line(cm + pm, ca + pa) }
}

/** Tackle success this season: made over made-and-missed, from the tackles
 *  counted on both sides (1.9.13). null with nothing counted yet. */
export function tackleRecord(s: Pick<SeasonStats, 'tkl' | 'tklM' | 'tkl0'>): KickLine | null {
  const made = Math.max(0, (s.tkl ?? 0) - (s.tkl0 ?? 0))
  const att = made + (s.tklM ?? 0)
  return s.tklM == null || att === 0 ? null : { made, att, pct: Math.round(made / att * 100) }
}

/** 1,300+ minutes (about sixteen full eighty-minute games) is the red zone:
 *  tired bodies break. Counted from the minutes each man was actually on the
 *  pitch (matchEngine finalizeMatch), not a flat figure per appearance. */
export const inRedZone = (p: { stats: { mins: number } }) => p.stats.mins >= 1300

/** Partnership chemistry: lineup slot pairs whose familiarity matters -
 *  LH-HK, HK-TH, the lock pairing, the halfbacks, the centres. */
export const CHEM_SLOTS: [number, number][] = [[0, 1], [1, 2], [3, 4], [8, 9], [11, 12]]
export const chemKey = (a: number, b: number) => (a < b ? `${a}_${b}` : `${b}_${a}`)
export const chemTier = (g: number) =>
  t(g >= 50 ? 'common.chemTelepathic' : g >= 25 ? 'common.chemEstablished'
    : g >= 10 ? 'common.chemSettled' : g >= 5 ? 'common.chemSettlingIn' : 'common.chemBrandNew')

/** How many seasons Player.career lists before the oldest is folded away. */
export const CAREER_ROWS = 20

/** How many of the table's seasons stay whole rows in Player.career; the
 *  older ones are packed in careerPack (13 Dec, owner-approved: a ten-season
 *  save was 12,050,005 characters against perfprobe's 12,000,000, and a
 *  row's key names were most of it). */
export const CAREER_FULL = 5

type CareerHolder = { career: CareerRow[]; careerOld?: CareerRow[]; careerPack?: [number, string, number, number, number][] }

/** The table on his page: every season CAREER_ROWS keeps, oldest first, the
 *  packed ones unpacked. What reads "has he played", his first club, or
 *  shows the seasons, reads this, not career alone. */
export function careerTable(p: CareerHolder): CareerRow[] {
  if (!p.careerPack?.length) return p.career
  return [...p.careerPack.map(([season, clubId, apps, tries, points]) => ({ season, clubId, apps, tries, points })), ...p.career]
}

/** Every season of his club career this world has seen: the folded seasons
 *  (careerOld) and the table (careerTable). What totals and club tallies
 *  read; the table alone is the last CAREER_ROWS seasons and undercounts a
 *  long one. */
export function careerRows(p: CareerHolder): CareerRow[] {
  const table = careerTable(p)
  return p.careerOld?.length ? [...p.careerOld, ...table] : table
}

/** Push this season's row and fold whatever the table no longer has room for
 *  into careerOld, one summed row per club (rollover.ts). */
export function archiveSeason(p: Pick<Player, 'career' | 'careerOld' | 'careerPack'>, row: CareerRow): void {
  p.career.push(row)
  foldCareer(p)
}

/** Fold the rows past CAREER_ROWS out of the table and into careerOld, then
 *  pack all but the newest CAREER_FULL (careerPack). Also the load-time
 *  migration (save.ts): an older save's rows are packed the same way. */
export function foldCareer(p: Pick<Player, 'career' | 'careerOld' | 'careerPack'>): void {
  const pack = p.careerPack ?? []
  while (pack.length + p.career.length > CAREER_ROWS) {
    const o = pack.length ? pack.shift()! : null
    const old: CareerRow = o ? { season: o[0], clubId: o[1], apps: o[2], tries: o[3], points: o[4] } : p.career.shift()!
    const into = (p.careerOld ??= []).find(r => r.clubId === old.clubId)
    if (into) {
      into.apps += old.apps; into.tries += old.tries; into.points += old.points
      into.season = Math.max(into.season, old.season)
    } else p.careerOld.push({ ...old })
  }
  while (p.career.length > CAREER_FULL) {
    const r = p.career.shift()!
    pack.push([r.season, r.clubId, r.apps, r.tries, r.points])
  }
  if (pack.length) p.careerPack = pack
  else delete p.careerPack
}

/** How many of the newest injuries stay whole in injLog (13 Dec,
 *  owner-approved, the save's size): the page names the last three. */
export const INJ_FULL = 3
/** The injury record's length, as it always was: the newest twenty. */
export const INJ_KEEP = 20

/** File an injury: the newest INJ_FULL whole in injLog, and every one from
 *  the season of the newest entry, the older ones of the twenty as season
 *  and weeks in injOld. Also the load-time migration (save.ts, with no
 *  entry). The line is always drawn at the newest entry's own season, never
 *  the calendar's: a load in a later season than his last injury packs
 *  nothing the game played straight through would not have, so a reloaded
 *  career replays the same (savedetprobe, 13 Dec). Run twice it changes
 *  nothing. No draw. */
export function logInjury(p: Pick<Player, 'injLog' | 'injOld'>, e?: { s: number; w: number; dk: string; weeks: number }): void {
  // new arrays, as the old [...log, e].slice(-20) made: nothing that held
  // the last record sees it change under it
  const log = [...(p.injLog ?? [])]
  if (e) log.push(e)
  const season = log.length ? log[log.length - 1].s : Infinity
  const old = [...(p.injOld ?? [])]
  while (log.length > INJ_FULL && log[0].s < season) { const x = log.shift()!; old.push(x.s, x.weeks) }
  // the twenty, as before: the oldest goes first, packed or whole
  while (old.length / 2 + log.length > INJ_KEEP) { if (old.length) old.splice(0, 2); else log.shift() }
  if (log.length) p.injLog = log
  else delete p.injLog
  if (old.length) p.injOld = old
  else delete p.injOld
}

/** His injury record, oldest first, as season and weeks out: the packed
 *  ones and the whole ones. What every count and total reads. */
export function injuryRecord(p: Pick<Player, 'injLog' | 'injOld'>): { s: number; weeks: number }[] {
  const out: { s: number; weeks: number }[] = []
  const old = p.injOld ?? []
  for (let i = 0; i + 1 < old.length; i += 2) out.push({ s: old[i], weeks: old[i + 1] })
  for (const e of p.injLog ?? []) out.push({ s: e.s, weeks: e.weeks })
  return out
}

/** Appearances this player made for a club he has since left - 0 if he is
 *  still there. Fuels the old-boy storyline when the fixture list brings
 *  him back to a former home. */
export function oldBoyApps(p: Player, clubId: string): number {
  if (p.clubId === clubId) return 0
  let apps = p.exClub === clubId ? (p.exApps ?? 0) : 0
  for (const r of careerRows(p)) if (r.clubId === clubId) apps += r.apps
  return apps
}

export const POS_ORDER: Pos[] = ['LP', 'HK', 'TP', 'LK', 'FL', 'N8', 'SH', 'FH', 'CE', 'WG', 'FB']

export const POS_NAMES: Record<Pos, string> = {
  LP: 'Loosehead Prop', HK: 'Hooker', TP: 'Tighthead Prop', LK: 'Lock',
  FL: 'Flanker', N8: 'Number 8', SH: 'Scrum-Half', FH: 'Fly-Half',
  CE: 'Centre', WG: 'Wing', FB: 'Full-Back',
}

/** XV slot -> required position (index 0..14 = shirts 1..15) */
export const XV_SLOTS: { shirt: number; pos: Pos; label: string }[] = [
  { shirt: 1, pos: 'LP', label: 'LP' },
  { shirt: 2, pos: 'HK', label: 'HK' },
  { shirt: 3, pos: 'TP', label: 'TP' },
  { shirt: 4, pos: 'LK', label: 'LK' },
  { shirt: 5, pos: 'LK', label: 'LK' },
  { shirt: 6, pos: 'FL', label: 'BF' },
  { shirt: 7, pos: 'FL', label: 'OF' },
  { shirt: 8, pos: 'N8', label: 'N8' },
  { shirt: 9, pos: 'SH', label: 'SH' },
  { shirt: 10, pos: 'FH', label: 'FH' },
  { shirt: 11, pos: 'WG', label: 'LW' },
  { shirt: 12, pos: 'CE', label: 'IC' },
  { shirt: 13, pos: 'CE', label: 'OC' },
  { shirt: 14, pos: 'WG', label: 'RW' },
  { shirt: 15, pos: 'FB', label: 'FB' },
]

/** Bench slots 16-23: cover requirements */
export const BENCH_SLOTS: { shirt: number; pos: Pos[] }[] = [
  { shirt: 16, pos: ['HK'] },
  { shirt: 17, pos: ['LP', 'TP'] },
  { shirt: 18, pos: ['TP', 'LP'] },
  { shirt: 19, pos: ['LK', 'FL'] },
  { shirt: 20, pos: ['FL', 'N8', 'LK'] },
  { shirt: 21, pos: ['SH'] },
  { shirt: 22, pos: ['FH', 'CE'] },
  { shirt: 23, pos: ['CE', 'WG', 'FB', 'FH'] },
]
