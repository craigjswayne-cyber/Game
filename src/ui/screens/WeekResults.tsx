import { useState } from 'react'
import { TestVerdict } from '../TestVerdict'
import { useStore } from '../../store'
import { leaguePos, parseResultsParam, sortTable } from '../../game/schedule'
import { teamShort } from '../../game/matchEngine'
import { CrestT } from '../components'
import { CountUp } from '../CountUp'
import { ord, posName, t, compLabel } from '../../game/i18n'
import { AdPlaceMark } from '../FloorAd'
import { Band, Section, Sheet, Tabs } from '../kit/index'
import '../styles/s9-week.css'

/** The full-time round-up: everyone else's scores and the table as it
 *  stands, shown straight after your own final whistle.
 *
 *  2.0 MENUS (7 Dec 2026). It was two plain tables. The manager's own result
 *  now leads as the band the match shows (crest, the word, the score); the
 *  round is crest rows with the scores in the display face and each match's
 *  player of the match as his disc; the table opens on the club's place and
 *  points as figures, and the points count on from the last look. The same
 *  fixtures, the same table, the same doors.
 *
 *  THE APPROVED LOOK (8 Dec, class `ln`): one sheet, no boxes, six sizes;
 *  the result word in its colour, group labels small and quiet, the lead
 *  figures in the condensed face at the one big size. */
export default function WeekResults({ param }: { param: string }) {
  const game = useStore(s => s.game)!
  const { back, go } = useStore.getState()
  // One reader, one writer: see parseResultsParam for the colon that hid inside
  // every women's competition id and emptied this screen for the whole world.
  const { compId, week } = parseResultsParam(param)
  const comp = game.comps[compId]
  const isMine = (f: { homeId: string; awayId: string }) => f.homeId === game.userClubId || f.awayId === game.userClubId
  const results = game.fixtures
    .filter(f => f.compId === compId && f.week === week && f.played)
    .sort((a, b) => (isMine(a) ? -1 : 0) - (isMine(b) ? -1 : 0))
  const rows = comp && comp.type === 'league' ? sortTable(comp.table) : []
  const myPos = leaguePos(comp?.table, game.userClubId)
  const myRow = rows.find(r => r.teamId === game.userClubId)
  const [tab, setTab] = useState<'results' | 'table'>('results')
  const mine = results.find(isMine)
  const title = compLabel(comp?.name) ?? (compId === 'fr' ? t('week.wrFriendlies') : undefined)

  return (
    <>
      <Tabs value={tab} onChange={setTab} tabs={[
        { id: 'results' as const, label: t('week.wrResults') },
        ...(rows.length > 0 ? [{ id: 'table' as const, label: myPos > 0 ? t('week.wrTablePos', { pos: ord(myPos) }) : t('week.wrTable') }] : []),
      ]} />
      {tab === 'results' && (<>
        {/* the coach's own Test, first (1.9.14): what it did beyond the score */}
        {game.natLastTest && game.natLastTest.season === game.season && results.some(f => f.id === game.natLastTest!.fxId) && (
          <TestVerdict fxId={game.natLastTest.fxId} />
        )}
        <Sheet className="wr-sheet ln">
          {/* the manager's own result, as the match would show it */}
          {mine && (() => {
            const home = mine.homeId === game.userClubId
            const us = home ? mine.homeScore : mine.awayScore, them = home ? mine.awayScore : mine.homeScore
            const oppId = home ? mine.awayId : mine.homeId
            return <Band crest={<CrestT g={game} teamId={oppId} size={40} mr={0} />} tone={us < them ? 'danger' : us === them ? 'gold' : undefined}
              word={`${t(us > them ? 'dayroom.won' : us < them ? 'dayroom.lost' : 'dayroom.drew')} ${us}-${them}`}
              line={t(home ? 'dayroom.homeTo' : 'dayroom.awayAt', { club: teamShort(game, oppId) })} />
          })()}
          <Section className="ln-group" title={t('week.wrThisWeek')} right={title}>
            {results.map(f => {
              // THE PLAYER OF THE MATCH, YOUR MATCH ONLY (Craig, 10 Dec 22:42:
              // "player of the match should only be shown in your match"). It
              // was on every match since 1.9.13; now under your score alone, a
              // tap to the player's page
              const star = isMine(f) && f.motm != null ? game.players[f.motm] : null
              return (
                <div key={f.id} className={`wr-fx${isMine(f) ? ' me' : ''}`}>
                  {/* Fixed halves either side of a fixed dash, so every dash sits
                      on the same axis down the page (user: "scores arent
                      centralised"). */}
                  <div className="wr-score">
                    <span className="wr-side">{teamShort(game, f.homeId)}</span>
                    <CrestT g={game} teamId={f.homeId} size={24} mr={0} />
                    <b className="k-n rs-h">{f.homeScore}</b><i className="rs-d">-</i><b className="k-n rs-a">{f.awayScore}</b>
                    <CrestT g={game} teamId={f.awayId} size={24} mr={0} />
                    <span className="wr-side right">{teamShort(game, f.awayId)}</span>
                  </div>
                  {star && (
                    <button type="button" className="wr-motm rs-motm" title={t('news.resMotm', { player: star.name })} onClick={() => go('player', star.id)}>
                      <svg className="wr-star" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 3l2.6 5.5 6 .8-4.4 4.2 1.1 6-5.3-2.9-5.3 2.9 1.1-6L3.4 9.3l6-.8z" /></svg>
                      <span>{star.name}</span>
                      <span className="wr-motm-p">{posName(star.pos)}</span>
                      <span className="sr-only">{t('news.resMotm', { player: star.name })}</span>
                    </button>
                  )}
                </div>
              )
            })}
            {results.length === 0 && <div className="wr-none">{t('week.wrNoOthers')}</div>}
          </Section>
        </Sheet>
      </>)}
      {tab === 'table' && rows.length > 0 && (
        <Sheet className="wr-sheet ln">
          {/* the lead: where the club stands, as figures */}
          {myRow && (
            <Section className="ln-group" title={t('week.wrHowTable')} right={title}>
              <div className="wr-lead">
                <span className="wr-f"><b className="k-n">{ord(myPos)}</b><small>{teamShort(game, game.userClubId)}</small></span>
                <span className="wr-f gold"><b className="k-n"><CountUp value={myRow.pts} memo={`wr-pts-${compId}-${myRow.teamId}`} /></b><small>{t('squad.colPts')}</small></span>
                <span className="wr-f"><b className="k-n">{myRow.w}/{myRow.p}</b><small>{t('common.w')}</small></span>
                <span className="wr-f"><b className="k-n">{myRow.pf - myRow.pa > 0 ? `+${myRow.pf - myRow.pa}` : myRow.pf - myRow.pa}</b><small>{t('tables.colDiff')}</small></span>
              </div>
            </Section>
          )}
          {/* FIXED LAYOUT, because auto layout sized Team off the longest name and
              pushed Pts past the right edge of the phone. Fixed widths always
              sum to 100%. */}
          <Section className="ln-group" title={myRow ? undefined : t('week.wrHowTable')}>
            <table className="dtable wr-table" style={{ tableLayout: 'fixed', width: '100%' }}>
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
                    <td className="name"><CrestT g={game} teamId={r.teamId} size={18} />{teamShort(game, r.teamId)}</td>
                    <td className="num">{r.p}</td>
                    <td className="num">{r.w}</td>
                    <td className="num">{r.pf - r.pa}</td>
                    <td className="num">{r.bp}</td>
                    {/* the points count on from the last look at this table */}
                    <td className="num k-n wr-pts"><CountUp value={r.pts} memo={`wr-pts-${compId}-${r.teamId}`} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Section>
        </Sheet>
      )}
      {comp && comp.type !== 'league' && (
        <button className="btn ghost block wr-comp" onClick={() => go('tables', compId)}>{t('week.wrViewComp')}</button>
      )}
      <button className="btn gold block wr-back" onClick={back}>{t('week.wrBack')}</button>
      {/* below the button that leaves, so it can never sit between a tap and
          what the tap was for - and nothing at all in this build */}
      <AdPlaceMark place="results-foot" />
      <div className="spacer" />
    </>
  )
}
