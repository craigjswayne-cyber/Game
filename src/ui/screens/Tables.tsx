import { useState } from 'react'
import { useStore } from '../../store'
import { teamShort } from '../../game/matchEngine'
import { fxDate } from '../../game/model'
import { ClubLink, CrestT, SectionTitle } from '../components'
import LeagueTable from '../LeagueTable'
import { stageName } from './Home'
import { t, compLabel } from '../../game/i18n'
import { rowNavTr } from '../rowNav'
import { compPool } from '../../game/leaders'
import { R2 } from '../../game/release2'
import TablesV2 from './TablesV2'

/** 2.0.0's page like FM's (release2 tablesV2, Craig 16 Dec); off, 1.9.22's below */
export default function Tables({ initial }: { initial?: string }) {
  return R2.tablesV2 ? <TablesV2 initial={initial} /> : <Tables1922 initial={initial} />
}

function Tables1922({ initial }: { initial?: string }) {
  const game = useStore(s => s.game)!
  const go = useStore(s => s.go)
  const comps = ['prem', 'champ', 'natl1', 'top14', 'prod2', 'urc', 'cymru', 'srp', 'jl1', 'mrc', 'cc', 'chc'].filter(id => game.comps[id])
  const userLeague = game.clubs[game.userClubId].leagueId
  const [compId, setCompId] = useState(initial ?? userLeague)
  const comp = game.comps[compId]
  if (!comp) return null

  const ko = game.fixtures.filter(f => f.compId === compId && f.stage).sort((a, b) => a.week - b.week)

  return (
    <>
      <div className="tab-bar">
        {comps.map(id => (
          <button key={id} className={id === compId ? 'active' : ''} onClick={() => setCompId(id)}>
            {compLabel(game.comps[id].short)}
          </button>
        ))}
        <button onClick={() => go('nations')}>{t('tables.internationals')}</button>
        <button onClick={() => go('history')}>{t('tables.honours')}</button>
        {/* Manager and Jobs are gone from this row (owner, round 4): Legacy
            is on the manager's own menu and Jobs has its own World item */}
      </div>
      <SectionTitle sub={comp.champion ? t('fixtures.champions', { club: teamShort(game, comp.champion) }) : undefined}>{comp.name}</SectionTitle>
      {/* the table itself lives in ../LeagueTable so that the copy on Fixtures &
          Results is the same table rather than a second one */}
      <LeagueTable compId={compId} />
      <Leaders compId={compId} />
      {ko.length > 0 && (
        <>
          <SectionTitle>{t('tables.knockoutStages')}</SectionTitle>
          <div className="tblwrap"><table className="dtable"><tbody>
            {ko.map(f => (
              <tr key={f.id}>
                <td className="muted">{stageName(f.stage!)}</td>
                <td className="name"><CrestT g={game} teamId={f.homeId} size={15} /><ClubLink g={game} clubId={f.homeId}>{teamShort(game, f.homeId)}</ClubLink> {t('common.v')} <CrestT g={game} teamId={f.awayId} size={15} /><ClubLink g={game} clubId={f.awayId}>{teamShort(game, f.awayId)}</ClubLink></td>
                <td className="num">{f.played ? `${f.homeScore}-${f.awayScore}` : fxDate(game.season, f)}</td>
              </tr>
            ))}
          </tbody></table></div>
        </>
      )}
      <div className="spacer" />
    </>
  )
}

function Leaders({ compId }: { compId: string }) {
  const game = useStore(s => s.game)!
  const go = useStore(s => s.go)
  const comp = game.comps[compId]
  if (!comp || comp.type === 'intl') return null
  // THIS COMPETITION'S FIGURES (1.9.21, feedback of 8 Dec 2026): a cup's
  // leaders were the season's, league tries and all (game/match/compstats.ts)
  const pool = compPool(game, compId)
  if (!pool.length) return null
  const tries = [...pool].sort((a, b) => b.s.tries - a.s.tries).slice(0, 5)
  const points = [...pool].sort((a, b) => b.s.points - a.s.points).slice(0, 5)
  const rated = pool.filter(e => e.s.apps >= 4)
    .sort((a, b) => b.s.ratingSum / b.s.apps - a.s.ratingSum / a.s.apps).slice(0, 5)
  const block = (title: string, rows: typeof tries, val: (e: (typeof tries)[0]) => string) => (
    <>
      <SectionTitle sub={t('tables.thisCompThisSeason')}>{title}</SectionTitle>
      <div className="tblwrap"><table className="dtable"><tbody>
        {rows.map((e, i) => (
          <tr key={e.p.id} {...rowNavTr(() => go('player', e.p.id))}>
            <td className="num muted">{i + 1}</td>
            <td className="name">{e.p.name}</td>
            <td className="muted">{e.p.clubId ? <ClubLink g={game} clubId={e.p.clubId} /> : ''}</td>
            <td className="num" style={{ fontWeight: 700 }}>{val(e)}</td>
          </tr>
        ))}
      </tbody></table></div>
    </>
  )
  return (
    <>
      {block(t('tables.topTryScorers'), tries, e => String(e.s.tries))}
      {block(t('tables.topPointsScorers'), points, e => String(e.s.points))}
      {rated.length > 0 && block(t('tables.formPlayers'), rated, e => (e.s.ratingSum / e.s.apps).toFixed(2))}
    </>
  )
}
