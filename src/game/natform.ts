// ---- THE FORM BOOK: A NATIONAL COACH'S MONTHLY LETTER (1.9.19) ----
//
// A player coaching South Africa (Discord, 2 Dec 2026), asked what would make
// the international game better: "maybe every week been told how your players
// are getting on". Owner: "a monthly inbox".
//
// Between Test windows a national coach heard nothing about his players at
// all: they went back to their clubs and the next thing he saw of them was a
// squad to name. Once every four weeks, outside his windows, the union's
// analysts now write to him. Four short lists, each left out when it is empty:
//
//   IN FORM       the three men of his last squad playing best for their clubs
//   OUT OF FORM   the three playing worst, if they have played
//   INJURED       men of that squad who are hurt, and for how long
//   PUSHING       up to two men outside it whose form says look again
//
// "His last squad" is the one he named for the window just gone
// (natPrevSquad); before his first window it is the squad the federation
// would name today. Nothing is drawn and nothing changes: it is a reading of
// form and fitness the engine already keeps, so the same career gets the same
// letter and an AI nation is never touched.
import type { GameState, Player } from './model'
import { tIn } from './i18n'
import { nationNameIn, federationPick, natQualifies, homeBased, squadSizeOf } from './nations'
import { genderOf } from './gender'

const EVERY = 4
const fmtForm = (p: Player) => (Math.round(p.form * 10) / 10).toFixed(1)

interface Book { up: Player[]; down: Player[]; hurt: Player[]; push: Player[] }

/** The four lists for the nation the manager coaches, or null if he has none. */
export function natFormBook(state: GameState): Book | null {
  const nat = state.natTeam
  if (!nat) return null
  const last = (state.natPrevSquad ?? []).map(id => state.players[id])
    .filter((p): p is Player => !!p && !!p.clubId && natQualifies(p, nat))
  const core = last.length >= 15 ? last : federationPick(state, nat, squadSizeOf(undefined, genderOf(state)))
  if (!core.length) return null
  const ids = new Set(core.map(p => p.id))
  const playing = core.filter(p => !p.injury && (p.stats?.apps ?? 0) >= 2)
  const up = [...playing].sort((a, b) => b.form - a.form || b.ca - a.ca || a.id - b.id).filter(p => p.form >= 6.5).slice(0, 3)
  const down = [...playing].sort((a, b) => a.form - b.form || b.ca - a.ca || a.id - b.id).filter(p => p.form <= 5.8 && !up.includes(p)).slice(0, 3)
  const hurt = core.filter(p => !!p.injury).sort((a, b) => b.ca - a.ca || a.id - b.id).slice(0, 6)
  // the door: a man good enough to be in the conversation (within four of the
  // squad's weakest man) who is playing better than most of it
  const floor = Math.min(...core.map(p => p.ca)) - 4
  const push = Object.values(state.players)
    .filter(p => !ids.has(p.id) && !!p.clubId && natQualifies(p, nat) && homeBased(state, p, nat) && !p.injury && !p.acad
      && p.ca >= floor && p.form >= 7.2 && (p.stats?.apps ?? 0) >= 3)
    .sort((a, b) => b.form - a.form || b.ca - a.ca || a.id - b.id).slice(0, 2)
  return { up, down, hurt, push }
}

/** Is this the week the letter goes out? Every fourth week, never in a week
 *  the coach has his players (the caller passes that), once per week. */
export function natFormReport(state: GameState, inWindow: boolean): void {
  const nat = state.natTeam
  if (!nat || inWindow || state.week % EVERY !== 3) return
  const stamp = state.season * 100 + state.week
  if (state.natFormAt === stamp) return
  const book = natFormBook(state)
  if (!book) return
  const club = (p: Player) => state.clubs[p.clubId ?? '']?.short ?? ''
  const rows: Record<string, string | number>[] = []
  const formRow = (p: Player) => ({ k: 'news.natFormRow', player: p.name, pos: p.pos, club: club(p), form: fmtForm(p) })
  if (book.up.length) { rows.push({ k: 'news.natFormUp' }); for (const p of book.up) rows.push(formRow(p)) }
  if (book.down.length) { rows.push({ k: 'news.natFormDown' }); for (const p of book.down) rows.push(formRow(p)) }
  if (book.hurt.length) {
    rows.push({ k: 'news.natFormHurt' })
    for (const p of book.hurt) rows.push({ k: 'news.natFormHurtRow', player: p.name, pos: p.pos, club: club(p), n: Math.max(1, (p.injury?.until ?? state.week) - state.week) })
  }
  if (book.push.length) { rows.push({ k: 'news.natFormPush' }); for (const p of book.push) rows.push(formRow(p)) }
  if (!rows.length) return
  state.natFormAt = stamp
  const v = { nat: nationNameIn('en', nat), nat_n: nat, rows_ll: JSON.stringify(rows) }
  state.news.push({
    id: state.nextId++, week: state.week, season: state.season, type: 'general', read: false,
    subject: tIn('en', 'news.natFormSubj', v), body: tIn('en', 'news.natForm', v),
    k: 'news.natForm', v,
  })
}
