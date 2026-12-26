/**
 * ---- NO SACKING WITHOUT A FINAL WARNING (release2 finalWarn203) ----
 *
 * The FINAL WARNING went out only on a week divisible by three with board
 * confidence between 4 and 10, so confidence could fall straight past the
 * band and a manager was sacked without one. With the switch:
 *
 *  - the warning goes the first week confidence is WARN_CONF or lower, on any
 *    week, and also the first week a club in the drop places sits under the
 *    summer review's line (boardreview.ts DOWN_CONF);
 *  - no sacking on results, in season or at the review, until
 *    WARN_NOTICE_WEEKS after it, in the same season at the same club;
 *  - it stands until confidence is back to WARN_CLEAR_CONF, after which the
 *    next collapse is warned afresh.
 *
 * The sacking rules themselves are unchanged. No dice.
 */
import { RELEGATES, type GameState } from './model'
import { sortTable } from './schedule'

export const WARN_CONF = 10
export const WARN_NOTICE_WEEKS = 3
/** boardreview.ts DOWN_CONF, written out: the two files import each other,
 *  and a constant read across that loop at load time is undefined */
export const WARN_CLEAR_CONF = 25
/** league matches played before a table place is worth a warning */
const TABLE_PLAYED = 4

/** In the bottom two of a league that relegates. */
function inDropPlaces(state: GameState): boolean {
  const comp = state.comps[state.clubs[state.userClubId]?.leagueId ?? '']
  if (!comp || !RELEGATES.includes(comp.id)) return false
  const table = sortTable(comp.table)
  const pos = table.findIndex(r => r.teamId === state.userClubId)
  return pos >= 0 && table[pos].p >= TABLE_PLAYED && pos >= table.length - 2
}

/** The warning still standing against this manager, if any. */
function standing(state: GameState) {
  const w = state.finalWarn
  return w && w.club === state.userClubId && w.season === state.season ? w : null
}

/** Has he had his notice? The gate on every sacking on results. */
export function warnedInTime(state: GameState): boolean {
  const w = standing(state)
  return !!w && state.week - w.week >= WARN_NOTICE_WEEKS
}

function send(state: GameState, k: string) {
  state.news.push({
    id: state.nextId++, week: state.week, season: state.season, type: 'board', read: false,
    subject: 'FINAL WARNING from the board',
    body: k === 'news.finalWarningNotice'
      ? 'The chairman has made it plain: this is your final warning. You have at least three weeks before the board decides on your job. If results have not turned by then, or the club goes down, the club will look for a new director of rugby.'
      : 'The chairman has made it plain: results must turn around immediately, or the club will seek a new Director of Rugby.',
    k, v: {},
  })
}

/** The weekly check, before the sack is considered. */
export function finalWarningWeek(state: GameState): void {
  const conf = state.clubs[state.userClubId].boardConfidence
  if (conf >= WARN_CLEAR_CONF) { delete state.finalWarn; return }
  if (standing(state)) {
    // the reminder every third week, as before
    if (conf <= WARN_CONF && conf > 3 && state.week % 3 === 0) send(state, 'news.finalWarning')
  } else if (conf <= WARN_CONF || inDropPlaces(state)) {
    state.finalWarn = { club: state.userClubId, season: state.season, week: state.week }
    send(state, 'news.finalWarningNotice')
  }
}
