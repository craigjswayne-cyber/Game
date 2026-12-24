// ---- THE SQUAD IS SLIDING (2.0.1, I-4) ----
//
// A manager who never strengthens slides a long way while his money piles up,
// and nothing said so. Once a season the assistant compares the club with the
// same week a year ago: nobody signed or borrowed since, and the best 23 are
// weaker or the club has gone down a division. One inbox note, no nagging.
//
// No randomness, and the note takes no id from the counter (heldnews.ts), so
// no fixture's dice move.
import { absWeek, leagueTier, type GameState } from './model'
import { fileHeldNews } from './heldnews'
import { tIn } from './i18n'

/** The week of the look: late enough for the summer's business to be in. */
export const SQUAD_WATCH_WEEK = 8
/** How far the best 23's average rating has to fall in a year. */
export const SQUAD_SLIDE = 2

export function squadStrength(state: GameState): number {
  const club = state.clubs[state.userClubId]
  const best = (club?.players ?? []).map(id => state.players[id])
    .filter(p => p && !p.acad).map(p => p.ca).sort((a, b) => b - a).slice(0, 23)
  return best.length ? Math.round(best.reduce((x, y) => x + y, 0) / best.length * 10) / 10 : 0
}

export function squadWatch(state: GameState): void {
  if (state.unemployed || state.week !== SQUAD_WATCH_WEEK) return
  const club = state.clubs[state.userClubId]
  if (!club?.leagueId) return
  const was = state.squadMark
  const now = {
    clubId: club.id, season: state.season, avg: squadStrength(state),
    signings: state.mgr.signings, tier: leagueTier(club.leagueId),
  }
  state.squadMark = now
  // only a full year in this job can be compared
  if (!was || was.clubId !== now.clubId || was.season !== now.season - 1) return
  if (now.signings > was.signings) return
  const since = absWeek(was.season, SQUAD_WATCH_WEEK)
  if (club.players.some(id => { const p = state.players[id]; return !!p?.loanFrom && (p.joinedAt ?? 0) >= since })) return
  if (now.avg > was.avg - SQUAD_SLIDE && now.tier <= was.tier) return
  const name = state.staffPeople?.assistant?.name
  const v = { asst: name ?? tIn('en', 'news.yourAssistant'), asst_k: name ? 'news.asstNamed' : 'news.yourAssistant' }
  fileHeldNews(state, [{
    week: state.week, season: state.season, type: 'general', read: false,
    subject: tIn('en', 'news.squadSlideSubj', v), body: tIn('en', 'news.squadSlide', v),
    k: 'news.squadSlide', v,
  }])
}
