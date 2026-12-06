import { useState } from 'react'
import { useStore } from '../../store'
import { teamShort } from '../../game/matchEngine'
import { fxDate } from '../../game/model'
import { ClubLink, CrestT, SectionTitle } from '../components'
import LeagueTable from '../LeagueTable'
import { stageName } from './Home'
import { t, compLabel } from '../../game/i18n'
import { rowNav, rowNavTr } from '../rowNav'
import '../styles/s9-common.css'
import '../styles/s9-tables.css'

export default function Tables({ initial }: { initial?: string }) {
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
      <div className="tab-bar seg9">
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
      {/* ONE PANE OF GLASS FOR THE TABLE (2.0 stage 9, the Competitions
          mockup): the competition's name, how far it has gone, the table and
          its legend, then the round coming up. */}
      <div className="t9-panel" data-t9-table>
      <SectionTitle sub={comp.champion ? t('fixtures.champions', { club: teamShort(game, comp.champion) })
        : roundsPlayed(comp) > 0 ? t('tables.roundsPlayed', { n: roundsPlayed(comp) }) : undefined}>{compLabel(comp.name)}</SectionTitle>
      {/* the table itself lives in ../LeagueTable so that the copy on Fixtures &
          Results is the same table rather than a second one */}
      <LeagueTable compId={compId} />
      <NextRound compId={compId} />
      </div>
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
  const teamSet = new Set(comp.teamIds)
  const pool = Object.values(game.players).filter(p => p.clubId && teamSet.has(p.clubId) && p.stats.apps > 0)
  if (!pool.length) return null
  const tries = [...pool].sort((a, b) => b.stats.tries - a.stats.tries).slice(0, 5)
  const points = [...pool].sort((a, b) => b.stats.points - a.stats.points).slice(0, 5)
  const rated = pool.filter(p => p.stats.apps >= 4)
    .sort((a, b) => b.stats.ratingSum / b.stats.apps - a.stats.ratingSum / a.stats.apps).slice(0, 5)
  const block = (title: string, rows: typeof tries, val: (p: (typeof tries)[0]) => string) => (
    <>
      <SectionTitle sub={t('tables.allCompsThisSeason')}>{title}</SectionTitle>
      <div className="tblwrap"><table className="dtable"><tbody>
        {rows.map((p, i) => (
          <tr key={p.id} {...rowNavTr(() => go('player', p.id))}>
            <td className="num muted">{i + 1}</td>
            <td className="name">{p.name}</td>
            <td className="muted">{p.clubId ? <ClubLink g={game} clubId={p.clubId} /> : ''}</td>
            <td className="num" style={{ fontWeight: 700 }}>{val(p)}</td>
          </tr>
        ))}
      </tbody></table></div>
    </>
  )
  return (
    <>
      {block(t('tables.topTryScorers'), tries, p => String(p.stats.tries))}
      {block(t('tables.topPointsScorers'), points, p => String(p.stats.points))}
      {rated.length > 0 && block(t('tables.formPlayers'), rated, p => (p.stats.ratingSum / p.stats.apps).toFixed(2))}
    </>
  )
}

/** Rounds gone: the most games any side in the table has played. */
function roundsPlayed(comp: { table?: { p: number }[] }): number {
  return Math.max(0, ...(comp.table ?? []).map(r => r.p))
}

/** The league's next round, home side right-aligned against the away side,
 *  your own match in the full ink (2.0 Competitions mockup, "This weekend").
 *  Knockout ties keep their own list below. */
function NextRound({ compId }: { compId: string }) {
  const game = useStore(s => s.game)!
  const go = useStore(s => s.go)
  const next = game.fixtures.filter(f => f.compId === compId && !f.played && !f.stage)
  if (!next.length) return null
  const wk = Math.min(...next.map(f => f.week))
  const round = next.filter(f => f.week === wk).sort((a, b) => a.id - b.id)
  const me = game.userClubId
  return (
    <div className="t9-round" data-t9-round>
      <div className="t9-rhead">
        <span>{wk === game.week ? t('tables.thisRound') : t('tables.nextRound')}</span>
        <span className="muted">{fxDate(game.season, round[0])}</span>
      </div>
      {round.map(f => {
        const mine = f.homeId === me || f.awayId === me
        return (
          <div key={f.id} className={`t9-fx${mine ? ' me' : ''}`} {...rowNav(() => go('fixtures'))}>
            <span className="t9-h">{teamShort(game, f.homeId)}</span>
            <CrestT g={game} teamId={f.homeId} size={18} mr={0} />
            <span className="t9-v">{t('common.v')}</span>
            <CrestT g={game} teamId={f.awayId} size={18} mr={0} />
            <span className="t9-a">{teamShort(game, f.awayId)}</span>
          </div>
        )
      })}
    </div>
  )
}
