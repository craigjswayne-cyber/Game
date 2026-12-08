// The league table, in one place.
//
// It lived inside the Competitions screen, which meant that putting the table on
// Fixtures & Results (user: "fixtures and results should also have the table for
// the league in there as an additional page") had two possible answers: a second
// copy of forty lines of table markup that would drift from the first the moment
// either changed, or this. The playoff line, the relegation shading and the
// predicted-finish chip are rules about how this league is read, and they should
// read the same wherever the table appears.
import { useMemo } from 'react'
import { useStore } from '../store'
import { emptyRow, sortTable, tableRule } from '../game/schedule'
import { applyToTable } from '../game/season/tables'
import { teamShort } from '../game/matchEngine'
import { ClubLink, CrestT } from './components'
import { ord, t } from '../game/i18n'

import { CLOSED_SECOND, RELEGATES, type Competition, type GameState } from '../game/model'
import { rowNavTr } from './rowNav'
import { CountUp } from './CountUp'
import { Help, Tag } from './kit/index'
import './styles/s9-tables.css'

/** Second tiers whose top side goes straight up where there are no play-offs
 *  (rollover/competitions.ts swapDivisions: the lower half of each pair). With
 *  play-offs the winner goes up, and the gold play-off marks already say so. */
const PROMOTES = ['champ', 'natl1', 'prod2', 'w:champ', 'w:e2']

/** WHAT THE TABLE SHOWS BESIDE THE NUMBERS (2.0 menus, owner 7 Dec 2026): each
 *  side's last five league games as five small marks, and where it stood
 *  before the last round. Both are read off the fixture list; nothing is
 *  stored and nothing in the game changes. The earlier table is rebuilt with
 *  the engine's own rule (applyToTable) and only trusted when the same rebuild
 *  of every played game lands on today's points for every side: a league with
 *  a points deduction shows no arrows rather than wrong ones. */
function tableStory(game: GameState, comp: Competition) {
  const played = game.fixtures.filter(f => f.compId === comp.id && f.played && !f.stage).sort((a, b) => a.week - b.week || a.id - b.id)
  const form: Record<string, ('w' | 'd' | 'l')[]> = {}
  for (const f of played) {
    const h = f.homeScore > f.awayScore ? 'w' : f.homeScore < f.awayScore ? 'l' : 'd'
    ;(form[f.homeId] ??= []).push(h)
    ;(form[f.awayId] ??= []).push(h === 'w' ? 'l' : h === 'l' ? 'w' : 'd')
  }
  const prev: Record<string, number> = {}
  const last = played.length ? played[played.length - 1].week : -1
  const before = played.filter(f => f.week < last)
  if (before.length) {
    const build = (fx: typeof played) => {
      const c = { ...comp, table: comp.table.map(r => emptyRow(r.teamId)) }
      for (const f of fx) applyToTable(c, f)
      return c.table
    }
    const now = build(played)
    const same = comp.table.every(r => now.find(x => x.teamId === r.teamId)?.pts === r.pts)
    if (same) sortTable(build(before), tableRule(comp.id)).forEach((r, i) => { prev[r.teamId] = i })
  }
  return { form, prev }
}

export default function LeagueTable({ compId, compact }: { compId: string; compact?: boolean }) {
  const game = useStore(s => s.game)!
  const tick = useStore(s => s.tick)
  const go = useStore(s => s.go)
  const comp = game.comps[compId]
  // the save is changed in place, so the tick is what says it moved
  const story = useMemo(() => comp ? tableStory(game, comp) : { form: {}, prev: {} }, [game, comp, tick])
  if (!comp) return null

  const rows = sortTable(comp.table, tableRule(comp.id))
  const playoffLine = comp.playoffTeams
  const relegates = RELEGATES.includes(compId)
  const promotes = !playoffLine && PROMOTES.includes(compId)
  // a second tier with no way up says so under its own table (1.9.19)
  const closed = CLOSED_SECOND.includes(compId)
  const pred = comp.teamIds.includes(game.userClubId) ? game.preds?.[game.userClubId] : undefined
  const started = rows.some(r => r.p > 0)

  return (
    <div className="lt9" data-lt9>
      {/* FIXED LAYOUT, LIKE THE SQUAD TABLES (user: "cant see the points in
          the table"). A colgroup plus .fit makes the table exactly as wide as
          the screen and the name column ellipsises, so POINTS, the one number
          a league table exists to show, never leaves the right edge.
          THE ROW (2.0 menus): the zone is a mark on the row's left edge, the
          move since the last round an arrow by the place, the last five games
          five marks under the name, and your own side a band across the table. */}
      <div className="tblwrap fitwrap"><table className="dtable ltable fit">
        <colgroup><col width="40" /><col /><col width="22" /><col width="22" /><col width="22" /><col width="22" /><col width="38" /><col width="24" /><col width="38" /></colgroup>
        <thead>
          <tr><th>{t('tables.colRank')}</th><th>{t('tables.colTeam')}</th><th className="num">{t('tables.colP')}</th><th className="num">{t('common.w')}</th>
            <th className="num">{t('common.d')}</th><th className="num">{t('common.l')}</th><th className="num">{t('tables.colDiff')}</th>
            <th className="num">{t('tables.colBP')}</th><th className="num">{t('squad.colPts')}</th></tr>
        </thead>
        <tbody>
          {rows.map((r, i) => {
            const zone = !started ? '' : playoffLine && i < playoffLine ? 'po' : promotes && i === 0 ? 'up' : relegates && i === rows.length - 1 ? 'down' : ''
            const was = story.prev[r.teamId]
            const moved = started && was != null ? was - i : 0
            const five = (story.form[r.teamId] ?? []).slice(-5)
            const me = r.teamId === game.userClubId
            return (
              <tr key={r.teamId}
                className={`${me ? 'me' : ''}${zone ? ` z-${zone}` : ''}${started && playoffLine && i === playoffLine - 1 ? ' cut' : ''}`}
                {...rowNavTr(() => game.clubs[r.teamId] && go('club', r.teamId))}>
                <td className="num lt9-rank">
                  {i + 1}
                  {moved !== 0 && (
                    <span className={`lt9-mv ${moved > 0 ? 'up' : 'down'}`} role="img"
                      aria-label={t(moved > 0 ? 'tables.movedUp' : 'tables.movedDown', { n: Math.abs(moved) })}
                      title={t(moved > 0 ? 'tables.movedUp' : 'tables.movedDown', { n: Math.abs(moved) })}>{moved > 0 ? '▲' : '▼'}</span>
                  )}
                </td>
                <td className="name">
                  <span className="lt9-club">
                    <CrestT g={game} teamId={r.teamId} size={me ? 24 : 20} mr={0} />
                    <span className="lt9-who">
                      <ClubLink g={game} clubId={r.teamId}>{teamShort(game, r.teamId)}</ClubLink>
                      {started && (
                        <span className="lt9-form" role="img" aria-label={t('tables.lastFive', { list: five.map(x => t(`common.${x}`)).join(' ') || '-' })}>
                          {[0, 1, 2, 3, 4].map(k => <i key={k} className={five[k - (5 - five.length)] ?? ''} />)}
                        </span>
                      )}
                    </span>
                  </span>
                </td>
                <td className="num">{r.p}</td>
                <td className="num">{r.w}</td>
                <td className="num">{r.d}</td>
                <td className="num">{r.l}</td>
                <td className="num">{r.pf - r.pa > 0 ? '+' : ''}{r.pf - r.pa}</td>
                <td className="num">{r.bp}</td>
                {/* the points count on from what this visit last showed
                    (stage 8, CountUp.tsx): open the table after a win and
                    the four go on in front of you */}
                <td className="num lt9-pts"><CountUp value={r.pts} memo={`pts:${game.seed}:${game.season}:${compId}:${r.teamId}`} /></td>
              </tr>
            )
          })}
        </tbody>
      </table></div>
      {/* THE KEY, AS MARKS (2.0 menus): the sentences that sat here ("Top 4:
          play-off places · Bottom: relegation") are the edge marks now, named
          once, with the rule behind the "?" (help.tables.zones) */}
      {!compact && (playoffLine || promotes || relegates || closed || pred != null) && (
        <div className="lt9-key" data-lt9-key>
          {playoffLine ? <span className="lt9-k po" title={t('tables.playoffLine', { n: playoffLine })}>{t('tables.zonePlayoff')}</span> : null}
          {promotes && <span className="lt9-k up">{t('tables.zonePromotion')}</span>}
          {relegates && <span className="lt9-k down" title={t('tables.relegationLine')}>{t('tables.zoneDrop')}</span>}
          {/* the prediction, as a tag (owner, 27 Sep 2026: on its own) */}
          {pred != null && <Tag tone="gold" title={t('tables.punditsPredicted', { place: ord(pred) })}>{t('tables.tipped', { place: ord(pred) })}</Tag>}
          <span className="lt9-kq"><Help id="tables.zones" /></span>
          {closed && <div className="lt9-closed" data-closed-note>{t('tables.closedNote')}</div>}
        </div>
      )}
    </div>
  )
}
