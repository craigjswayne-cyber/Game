import { Fragment, useState } from 'react'
import { TestVerdict } from '../TestVerdict'
import { useStore } from '../../store'
import { leaguePos, parseResultsParam, sortTable } from '../../game/schedule'
import { teamShort } from '../../game/matchEngine'
import { CrestT, SectionTitle } from '../components'
import { ord, t, compLabel } from '../../game/i18n'
import { AdSlot } from '../AdSlot'
import { rowNavTr } from '../rowNav'

/** The full-time round-up: everyone else's scores and the table as it
 *  stands, shown straight after your own final whistle. */
export default function WeekResults({ param }: { param: string }) {
  const game = useStore(s => s.game)!
  const { back, go } = useStore.getState()
  // One reader, one writer: see parseResultsParam for the colon that hid inside
  // every women's competition id and emptied this screen for the whole world.
  const { compId, week } = parseResultsParam(param)
  const comp = game.comps[compId]
  const results = game.fixtures
    .filter(f => f.compId === compId && f.week === week && f.played)
    .sort((a, b) => (a.homeId === game.userClubId || a.awayId === game.userClubId ? -1 : 0) - (b.homeId === game.userClubId || b.awayId === game.userClubId ? -1 : 0))
  const rows = comp && comp.type === 'league' ? sortTable(comp.table) : []
  const myPos = leaguePos(comp?.table, game.userClubId)
  const [tab, setTab] = useState<'results' | 'table'>('results')

  return (
    <>
      <div className="tab-bar">
        <button className={tab === 'results' ? 'active' : ''} onClick={() => setTab('results')}>{t('week.wrResults')}</button>
        {rows.length > 0 && (
          <button className={tab === 'table' ? 'active' : ''} onClick={() => setTab('table')}>
            {myPos > 0 ? t('week.wrTablePos', { pos: ord(myPos) }) : t('week.wrTable')}
          </button>
        )}
      </div>
      {tab === 'results' && (<>
      {/* the coach's own Test, first (1.9.14): what it did beyond the score */}
      {game.natLastTest && game.natLastTest.season === game.season && results.some(f => f.id === game.natLastTest!.fxId) && (
        <TestVerdict fxId={game.natLastTest.fxId} />
      )}
      <SectionTitle sub={compLabel(comp?.name) ?? (compId === 'fr' ? t('week.wrFriendlies') : undefined)}>{t('week.wrThisWeek')}</SectionTitle>
      <div className="tblwrap"><table className="dtable"><tbody>
        {results.map(f => {
          const mine = f.homeId === game.userClubId || f.awayId === game.userClubId
          // PLAYER OF THE MATCH FOR HIS OWN MATCH ONLY (2.0.0, Craig, 21 Dec 2026:
          // "It should only show player of the match for the match you manage
          // NOT every match"; 1.9.13 had one under every score): under the
          // score, a tap to the player's page
          const star = mine && f.motm != null ? game.players[f.motm] : null
          return (
            <Fragment key={f.id}>
            <tr className={mine ? 'me' : ''}>
              <td className="name" style={{ textAlign: 'right' }}>
                {teamShort(game, f.homeId)} <CrestT g={game} teamId={f.homeId} size={15} />
              </td>
              {/* Three cells, not one string. As a single right-aligned cell the
                  score's width changed with the digits ("7 – 40" against
                  "42 – 15"), so the dash wandered from row to row and the
                  column read as ragged (user: "scores arent centralised").
                  Fixed-width halves either side of a fixed dash put every dash
                  on the same axis down the page. */}
              <td className="rs-h">{f.homeScore}</td>
              <td className="rs-d">–</td>
              <td className="rs-a">{f.awayScore}</td>
              <td className="name">
                <CrestT g={game} teamId={f.awayId} size={15} /> {teamShort(game, f.awayId)}
              </td>
            </tr>
            {star && (
              <tr className="rs-motm" {...rowNavTr(() => go('player', star.id))}>
                <td colSpan={5} className="meta muted">★ {t('news.resMotm', { player: star.name })}</td>
              </tr>
            )}
            </Fragment>
          )
        })}
        {results.length === 0 && <tr><td className="muted" style={{ padding: 14 }}>{t('week.wrNoOthers')}</td></tr>}
      </tbody></table></div>

      </>)}
      {tab === 'table' && rows.length > 0 && (
        <>
          <SectionTitle sub={myPos > 0 ? t('week.wrYouAre', { pos: ord(myPos) }) : undefined}>{t('week.wrHowTable')}</SectionTitle>
          {/* FIXED LAYOUT, because auto layout sized Team off the longest name and
              pushed Pts past the right edge of the phone (user screenshot: the
              points column half off screen, the whole table reading as shoved
              right). Fixed widths always sum to 100%. */}
          <div className="tblwrap"><table className="dtable" style={{ tableLayout: 'fixed', width: '100%' }}>
            <colgroup>
              <col style={{ width: '9%' }} /><col />
              <col style={{ width: '10%' }} /><col style={{ width: '10%' }} />
              <col style={{ width: '14%' }} /><col style={{ width: '10%' }} /><col style={{ width: '12%' }} />
            </colgroup>
            <thead>
              <tr><th className="num">{t('tables.colRank')}</th><th>{t('tables.colTeam')}</th><th className="num">{t('tables.colP')}</th><th className="num">{t('common.w')}</th>
                <th className="num">{t('tables.colDiff')}</th><th className="num">{t('tables.colBP')}</th><th className="num">{t('squad.colPts')}</th></tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.teamId} className={r.teamId === game.userClubId ? 'me' : ''}>
                  <td className="num muted">{i + 1}</td>
                  <td className="name"><CrestT g={game} teamId={r.teamId} size={16} />{teamShort(game, r.teamId)}</td>
                  <td className="num">{r.p}</td>
                  <td className="num">{r.w}</td>
                  <td className="num">{r.pf - r.pa}</td>
                  <td className="num">{r.bp}</td>
                  <td className="num" style={{ fontWeight: 700 }}>{r.pts}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        </>
      )}
      {comp && comp.type !== 'league' && (
        <button className="btn ghost block" onClick={() => go('tables', compId)}>{t('week.wrViewComp')}</button>
      )}
      <button className="btn gold block" style={{ margin: '12px 14px' }} onClick={back}>{t('week.wrBack')}</button>
      {/* below the button that leaves, so it can never sit between a tap and
          what the tap was for - and nothing at all in this build */}
      <AdSlot place="results-foot" />
      <div className="spacer" />
    </>
  )
}
