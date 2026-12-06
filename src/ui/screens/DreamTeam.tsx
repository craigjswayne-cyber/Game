import { useMemo, useState } from 'react'
import { useStore } from '../../store'
import { teamShort } from '../../game/matchEngine'
import { ClubLink, SectionTitle } from '../components'
import { Disc } from '../Disc'
import { t, compLabel } from '../../game/i18n'
import { leadRow, onesToWatch } from '../../game/scout'
import { lastLeagueWeek, leagueRoundOf, roundXV } from '../../game/dreamxv'
import { stageName } from './Home'
import { rowNav, rowNavTr } from '../rowNav'
import { surname } from '../../game/surname'

/** Magazine-style Dream Team of the round + season leaderboards -
 *  straight off the rugby magazine's socials. */
export default function DreamTeam() {
  const game = useStore(s => s.game)!
  const go = useStore(s => s.go)
  const leagues = Object.values(game.comps).filter(c => c.type === 'league')
  const [leagueId, setLeagueId] = useState(game.clubs[game.userClubId]?.leagueId ?? leagues[0]?.id)
  const comp = game.comps[leagueId]

  // the most recent week this league actually played, and its XV (dreamxv.ts,
  // which the day room's card reads too, so the two cannot disagree)
  const lastWeek = useMemo(() => lastLeagueWeek(game, leagueId), [game, leagueId])
  const xv = useMemo(() => roundXV(game, leagueId, lastWeek), [game, leagueId, lastWeek])
  // the league's round, not the calendar week it fell in (dreamxv.leagueRoundOf)
  const round = lastWeek ? leagueRoundOf(game, leagueId, lastWeek) : null

  // THE SEASON'S BOARDS MOVED (1.9.13, owner: "top tacklers appear but goal
  // kickers are in a different place ... should be in its own section"): the
  // try, points, tackle, kicking and rating boards are the Fixtures screen's
  // Stats tab now (game/leaders.ts), with more beside them. This page is the
  // round's XV and the ones to watch, and a door to the stats.

  // rows arranged like the magazine graphic: 1-2-3 / 4-5 / 6-8-7 / 9-10 / 11-12-13-14 / 15
  const ROWS = [[0, 1, 2], [3, 4], [5, 7, 6], [8, 9], [10, 11, 12, 13], [14]]

  const tile = (i: number) => {
    const { slot, p } = xv[i]
    const club = p?.clubId ? game.clubs[p.clubId] : null
    return (
      <div key={i} className="dt-tile" {...(p ? rowNav(() => go('player', p.id)) : {})}>
        {club ? <Disc club={club} num={slot.shirt} size={36} /> : <div style={{ width: 36, height: 36, opacity: .2 }}>-</div>}
        <span className="dt-name">{p ? surname(p.name).toUpperCase() : '-'}</span>
        <span className="dt-score">{p?.lastR?.toFixed(1) ?? ''}</span>
      </div>
    )
  }

  return (
    <>
      <div className="tab-bar">
        {leagues.map(l => (
          <button key={l.id} className={l.id === leagueId ? 'active' : ''} onClick={() => setLeagueId(l.id)}>{compLabel(l.short)}</button>
        ))}
      </div>
      <div className="dt-board">
        <div className="dt-head">
          <span className="dt-league">{compLabel(comp?.name)?.toLocaleUpperCase()}</span>
          <span className="dt-title">{t('world.dtTitle')}</span>
          <span className="dt-sub">{!round ? t('world.dtNoRugby') : 'stage' in round ? stageName(round.stage).toLocaleUpperCase() : t('world.dtGameweek', { n: round.n })}</span>
        </div>
        {lastWeek > 0 && (
          <div className="dt-pitch">
            {ROWS.map((row, r) => (
              <div key={r} className="dt-row">{row.map(tile)}</div>
            ))}
          </div>
        )}
      </div>
      <button className="btn ghost block" style={{ margin: '12px 14px 0', width: 'calc(100% - 28px)' }}
        onClick={() => go('fixtures', 'stats')}>{t('tables.seasonStats')}</button>
      <OnesToWatch leagueId={leagueId} />
      <div className="spacer" />
    </>
  )
}

/** The scouts' wonderkid list: the U21s they have actually read, on their
 *  reading, and a few leads they have only heard about (scout.onesToWatch,
 *  1.8.2: it used to rank the true ceilings, free agents included). */
function OnesToWatch({ leagueId }: { leagueId: string }) {
  const game = useStore(s => s.game)!
  const go = useStore(s => s.go)
  const { named: kids, leads } = onesToWatch(game, leagueId)
  if (!kids.length && !leads.length) return null
  return (
    <>
      <SectionTitle sub={t('world.dtOnesSub')}>{t('world.dtOnesToWatch')}</SectionTitle>
      <div className="tblwrap"><table className="dtable"><tbody>
        {kids.map(p => (
          <tr key={p.id} {...rowNavTr(() => go('player', p.id))}>
            {/* the age rides with the position, as on the mentoring list: a
                bare number in the first column, under three ranked boards,
                read as a fourth ranking (UI QA, 1.8.0) */}
            <td className="name">{p.name}
              <span className="muted"> ({p.pos} · {p.age} · {p.clubId ? <ClubLink g={game} clubId={p.clubId}>{teamShort(game, p.clubId)}</ClubLink> : t('world.dtFreeAgent')})</span>
            </td>
            <td className="num muted">{p.nat}</td>
          </tr>
        ))}
        {leads.map(p => (
          <tr key={`lead${p.id}`} data-lead="1">
            <td className="name muted">{t('news.watchLead', leadRow(game, p))}</td>
            <td />
          </tr>
        ))}
      </tbody></table></div>
      {leads.length > 0 && <div className="meta" style={{ fontSize: '0.75rem', padding: '4px 16px' }}>{t('world.dtLeadHow')}</div>}
    </>
  )
}
