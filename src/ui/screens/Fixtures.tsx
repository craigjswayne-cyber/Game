import { useState } from 'react'
import { useStore } from '../../store'
import { teamShort } from '../../game/matchEngine'
import { MIDWEEK_OFF, fixtureDate, fxDate, tieWinner, weekDate, type Fixture, type MatchEvent } from '../../game/model'
import { ClubLink, CrestT, SectionTitle } from '../components'
import '../styles/s9-common.css'
import '../styles/s9-tables.css'
import '../styles/s9-fixtures.css'
import { Figure, FigureRow, Sheet, Timeline } from '../kit/index'
import LeagueTable from '../LeagueTable'
import { stageShort } from './Home'
import { t, compLabel } from '../../game/i18n'
import { arrangeMidweekFriendly, friendlyDate, friendlySuggestions, friendlyWeeks } from '../../game/season'
import { rowNav } from '../rowNav'
import { Veil } from '../Veil'
import SeasonStats from './SeasonStats'
import { AdPlaceMark } from '../FloorAd'

export default function Fixtures({ initial }: { initial?: string } = {}) {
  const game = useStore(s => s.game)!
  const touch = useStore(s => s.touch)
  const [replayId, setReplayId] = useState<number | null>(null)
  /** the week the friendly panel is offering games in, and the reply to the last invite */
  const [frWeek, setFrWeek] = useState<number | null>(null)
  const [frMsg, setFrMsg] = useState<string | null>(null)
  const [comp, setComp] = useState('ALL')
  // "fixtures and results should also have the table for the league in there as
  // an additional page". Two pages behind one tab bar, and the table follows the
  // competition chip: filter the list to Europe and the table you flip to is the
  // European one, because a table for a competition you are not looking at is
  // just the Competitions screen with extra steps.
  const [page, setPage] = useState<'fixtures' | 'table' | 'stats'>(initial === 'stats' || initial === 'table' ? initial : 'fixtures')
  const me = game.userClubId
  const mine = game.fixtures.filter(f => f.homeId === me || f.awayId === me)
  const comps = [...new Set(mine.map(f => f.compId))]
  const fx = mine
    .filter(f => comp === 'ALL' || f.compId === comp)
    .sort((a, b) => a.week - b.week)
  const replay = replayId != null ? game.fixtures.find(f => f.id === replayId) : null

  const res = (f: Fixture) => {
    if (!f.played) return <span className="muted">{t(f.homeId === me ? 'common.h' : 'common.a')}</span>
    const us = f.homeId === me ? f.homeScore : f.awayScore
    const them = f.homeId === me ? f.awayScore : f.homeScore
    // a knockout settled on tries or kicks is a win or a defeat, not a draw (1.8.16)
    const r = us > them ? 'w' : us < them ? 'l' : f.decider ? (tieWinner(f) === me ? 'w' : 'l') : 'd'
    return <span className={`result-${r}`}>{t(`common.${r}`)} {f.homeScore}-{f.awayScore}{f.decider ? ` ${t(f.decider.by === 'tries' ? 'matchday.onTries' : 'matchday.onKicks')}` : ''}</span>
  }

  // magazine-style THIS WEEKEND card: this round in the user's league
  const leagueId = game.clubs[me]?.leagueId
  const weekend = game.fixtures
    .filter(f => f.compId === leagueId && f.week === game.week && !f.played)
    .slice(0, 7)

  // The table page follows the chip where it can. "All comps" has no table of
  // its own, and neither does a friendly, so both fall back to the league the
  // club actually plays in rather than showing nothing.
  const tableId = comp !== 'ALL' && game.comps[comp]?.table?.length ? comp : leagueId
  const tableComp = tableId ? game.comps[tableId] : undefined
  // the stats read a competition's clubs: the chosen one, or the league for All and friendlies
  const statsId = comp !== 'ALL' && game.comps[comp] ? comp : (leagueId ?? '')

  // one filter, shown on both pages, because the alternative is a table page
  // that tells you to go to the other page to change which table you are on
  const chips = (
    <div className="fx9-chips" role="radiogroup" aria-label={t('fixtures.colComp')}>
      <button className={`fx9-chip${comp === 'ALL' ? ' on' : ''}`} role="radio" aria-checked={comp === 'ALL'}
        onClick={() => setComp('ALL')}>{t(page !== 'fixtures' ? 'fixtures.myLeague' : 'fixtures.allComps')}</button>
      {comps.map(cid => (
        <button key={cid} className={`fx9-chip${comp === cid ? ' on' : ''}`} role="radio" aria-checked={comp === cid}
          onClick={() => setComp(cid)}>{compLabel(game.comps[cid]?.short) ?? (cid === 'fr' ? t('common.friendly') : cid)}</button>
      ))}
      {/* Played and To Come are gone at the user's request. The list is in date
          order with the next match highlighted, so where you are in the season
          is already on the screen: the chips split one readable column into two
          halves of itself and cost a row to do it. */}
    </div>
  )

  return (
    <>
      <div className="tab-bar seg9">
        <button className={page === 'fixtures' ? 'active' : ''} onClick={() => setPage('fixtures')}>{t('fixtures.tabFixtures')}</button>
        <button className={page === 'table' ? 'active' : ''} onClick={() => setPage('table')}>{t('fixtures.tabTable')}</button>
        {/* THE SEASON'S STATS (1.9.13, owner: "in its own section maybe in a
            tab to the right of fixtures, league table"): game/leaders.ts */}
        <button className={page === 'stats' ? 'active' : ''} onClick={() => setPage('stats')}>{t('fixtures.tabStats')}</button>
      </div>
      {page === 'stats' ? (
        <>
          <SectionTitle>{compLabel(game.comps[statsId]?.name) ?? t('tables.seasonStats')}</SectionTitle>
          {chips}
          <SeasonStats compId={statsId} />
          {/* FREE PLAYERS ONLY, AT THE FOOT (owner, 1.9.13: the bottom of the
              Stats tab, the league table and the fixtures list). Read-only
              pages, below the last row, never between a tap and its answer. */}
          <AdPlaceMark place="stats-foot" />
          <div className="spacer" />
        </>
      ) : page === 'table' ? (
        <>
          <SectionTitle sub={tableComp?.champion
            ? t('fixtures.champions', { club: teamShort(game, tableComp.champion) })
            : tableComp?.table.some(r => r.p > 0)
              ? t('tables.roundsPlayed', { n: Math.max(...tableComp.table.map(r => r.p)) })
              : t('fixtures.noGamesYet')}>
            {compLabel(tableComp?.name) ?? t('fixtures.leagueTable')}
          </SectionTitle>
          {chips}
          {tableComp && tableId
            ? <div className="t9-panel fx9-table"><LeagueTable compId={tableId} /></div>
            : <div className="card"><div className="muted" style={{ padding: 12 }}>
                {t('fixtures.knockoutNoTable')}
              </div></div>}
          <AdPlaceMark place="table-foot" />
          <div className="spacer" />
        </>
      ) : (
        <>
      {/* THE SEASON AT A GLANCE (2.0 menus): every one of your fixtures as a
          mark on one line, results in their colour, today as the ring; the
          next match as two crests over its date and competition */}
      {(() => {
        if (!mine.length) return null
        const all = [...mine].sort((a, b) => a.week - b.week || a.id - b.id)
        const w0 = all[0].week, w1 = Math.max(all[all.length - 1].week, w0 + 1)
        const at = (w: number) => (w - w0) / (w1 - w0)
        const won = (f: Fixture) => { const us = f.homeId === me ? f.homeScore : f.awayScore, them = f.homeId === me ? f.awayScore : f.homeScore; return us > them || (us === them && !!f.decider && tieWinner(f) === me) }
        const lost = (f: Fixture) => { const us = f.homeId === me ? f.homeScore : f.awayScore, them = f.homeId === me ? f.awayScore : f.homeScore; return us < them || (us === them && !!f.decider && tieWinner(f) !== me) }
        const next = all.find(f => !f.played)
        const played = all.filter(f => f.played)
        const w = played.filter(won).length, l = played.filter(lost).length, d = played.length - w - l
        return (
          <Sheet className="fx9-lead">
            <FigureRow>
              <Figure value={w} label={t('fixtures.n9Won')} still />
              <Figure value={d} label={t('fixtures.n9Drawn')} still />
              <Figure value={l} label={t('fixtures.n9Lost')} tone={l > w ? 'danger' : undefined} still />
              <Figure value={`${played.length}/${all.length}`} label={t('fixtures.n9Played')} />
            </FigureRow>
            <Timeline label={t('fixtures.seasonFixtures')} now={Math.max(0, Math.min(1, at(game.week)))}
              points={all.map(f => ({
                at: at(f.week),
                label: `${fixtureDate(game.season, f.week, f.id, f.midweek ? MIDWEEK_OFF : undefined)} ${teamShort(game, f.homeId === me ? f.awayId : f.homeId)}`,
                tone: f.played ? (won(f) ? 'action' as const : lost(f) ? 'danger' as const : undefined) : undefined,
                big: !!f.stage,
              }))} />
            {next && (
              <div className="fx9-next">
                <CrestT g={game} teamId={next.homeId} size={30} mr={0} />
                <div className="fx9-next-t">
                  <b>{t('matchday.vsLine', { home: teamShort(game, next.homeId), away: teamShort(game, next.awayId) })}</b>
                  <span className="meta">{fixtureDate(game.season, next.week, next.id, next.midweek ? MIDWEEK_OFF : undefined)} · {compLabel(game.comps[next.compId]?.short) ?? (next.compId === 'fr' ? t('common.friendly') : next.compId)}</span>
                </div>
                <CrestT g={game} teamId={next.awayId} size={30} mr={0} />
              </div>
            )}
          </Sheet>
        )
      })()}
      {weekend.length > 0 && (
        <div className="card" style={{ padding: '10px 0' }}>
          <h3 className="fx9-wk">{t('fixtures.thisWeekend')}</h3>
          <div className="meta" style={{ textAlign: 'center', marginBottom: 4 }}>{weekDate(game.season, game.week)} · {compLabel(game.comps[leagueId!]?.short)}</div>
          {weekend.map(f => (
            /* YOUR game is marked by tinting the row and bolding YOUR name, and the V
               stays in the middle like every other row (user: "highlight the team
               name in a colour and keep the v in the middle"). The YOUR MATCH pill
               replaced the V, so your row was the one row with no v in it. */
            <div key={f.id} className={`wknd-row${f.homeId === me || f.awayId === me ? ' yours' : ''}`}>
              <span className={`side${f.homeId === me ? ' mine' : ''}`}><CrestT g={game} teamId={f.homeId} size={24} mr={0} /> <ClubLink g={game} clubId={f.homeId}>{teamShort(game, f.homeId)}</ClubLink></span>
              <span className="vs">{t('fixtures.vs')}</span>
              <span className={`side right${f.awayId === me ? ' mine' : ''}`}><ClubLink g={game} clubId={f.awayId}>{teamShort(game, f.awayId)}</ClubLink> <CrestT g={game} teamId={f.awayId} size={24} mr={0} /></span>
            </div>
          ))}
        </div>
      )}
      <SectionTitle sub={t('fixtures.playedOf', { played: mine.filter(f => f.played).length, total: mine.length })}>{t('fixtures.seasonFixtures')}</SectionTitle>
      {chips}
      <div className="tblwrap fx9-list"><table className="dtable">
        <thead><tr><th>{t('fixtures.colDate')}</th><th>{t('fixtures.colOpponent')}</th><th>{t('fixtures.colComp')}</th><th>{t('fixtures.colResult')}</th></tr></thead>
        <tbody>
          {fx.map(f => {
            const opp = f.homeId === me ? f.awayId : f.homeId
            const isNext = !f.played && f.week === game.week
            return (
              <tr key={f.id} className={isNext ? 'next-fx' : undefined}
                {...(f.played && f.events?.length ? rowNav(() => setReplayId(f.id)) : {})}
                style={f.played && f.events?.length ? { cursor: 'pointer' } : undefined}>
                <td className="muted" style={{ whiteSpace: 'nowrap' }}>{fixtureDate(game.season, f.week, f.id, f.midweek ? MIDWEEK_OFF : undefined).replace(/day /, " ")}</td>
                <td className="name">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <span className="muted" style={{ width: 12, display: 'inline-block', textAlign: 'center' }}>{t(f.homeId === me ? 'fixtures.atHomeMark' : 'fixtures.awayMark')}</span>
                    <CrestT g={game} teamId={opp} size={16} />
                    {teamShort(game, opp)}
                    {/* The altitude/travel badge lived here (F27) and is gone
                        (user: "on the fixture graphic the sea level isnt
                        needed"). The trip's difficulty still shows where the
                        decision is made: the match-day venue panel. */}
                    {f.played && f.events?.length ? <span className="muted" style={{ fontSize: '0.6875rem' }}>▸</span> : null}
                  </span>
                </td>
                {/* one line, cut with an ellipsis (1.9.16, the owner's rule for every list): it
                    wrapped, and in French "Coupe continentale" made its rows 44px against 32 */}
                <td className="muted" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 96 }}>{compLabel(game.comps[f.compId]?.short) ?? (f.compId === 'fr' ? t('common.friendly') : f.compId)}{f.stage ? ` ${stageShort(f.stage)}` : ''}</td>
                <td style={{ whiteSpace: 'nowrap' }}>{res(f)}</td>
              </tr>
            )
          })}
        </tbody>
      </table></div>

      {/* ---- ARRANGE A FRIENDLY ----
          Owner, 7 Sep: "you should be able to arrange friendlies in the
          fixtures and results, BELOW THE FIXTURES - it should have 3
          suggestions". So it is here rather than on the Home screen where the
          idle-week run-out lives: this is a thing you do while looking at the
          calendar, because the whole decision is which gap to put it in. */}
      {!game.unemployed && (() => {
        const weeks = friendlyWeeks(game)
        const wk = frWeek != null && weeks.includes(frWeek) ? frWeek : weeks[0] ?? null
        return (
          <>
            <SectionTitle sub={t('fixtures.friendliesSub')}>{t('fixtures.friendlies')}</SectionTitle>
            {wk == null ? (
              <div className="card"><div className="muted" style={{ padding: 12 }}>{t('fixtures.friendlyNone')}</div></div>
            ) : (
              <>
                <div className="filter-line friendly-dates">
                  {/* THE DATE, NOT THE WEEK NUMBER (owner: "arrange a friendly
                      is a great feature but it needs to be date based rather
                      than week based"). A week index is how the engine counts;
                      the manager has had a real calendar on the masthead since
                      the day system went in, and this was the one place still
                      asking him to pick a number. friendlyDate names the same
                      Wednesday the booking, the news item and the fixture all
                      use, so the four cannot drift apart. */}
                  {weeks.map(w => (
                    <button key={w} className={`chip${w === wk ? ' active' : ''}`}
                      onClick={() => { setFrWeek(w); setFrMsg(null) }}>
                      {friendlyDate(game, w)}
                    </button>
                  ))}
                </div>
                <div className="tblwrap"><table className="dtable"><tbody>
                  {friendlySuggestions(game, wk).map(id => (
                    <tr key={id}>
                      <td className="name">
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                          <CrestT g={game} teamId={id} size={16} />
                          {teamShort(game, id)}
                        </span>
                      </td>
                      <td className="muted" style={{ whiteSpace: 'nowrap', fontSize: '0.6875rem' }}>
                        {compLabel(game.comps[game.clubs[id]?.leagueId ?? '']?.short) ?? ''}
                      </td>
                      <td>
                        {/* a real tap target: geosweep holds every button to 44px
                            and this one shipped at 28, which on a phone is a
                            button you miss rather than a button you press */}
                        <button className="btn ghost" style={{ fontSize: '0.75rem', padding: '12px 14px', minHeight: 44 }}
                          onClick={() => { setFrMsg(arrangeMidweekFriendly(game, id, wk)); touch() }}>
                          {t('fixtures.friendlyPlay')}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody></table></div>
                {frMsg && <div className="card"><div className="meta" style={{ padding: 10 }}>{frMsg}</div></div>}
              </>
            )}
          </>
        )
      })()}
          <AdPlaceMark place="fixtures-foot" />
        </>
      )}
      {replay && (
        <Veil onClose={() => setReplayId(null)}>
          <div className="grab" />
          <SectionTitle sub={`${fxDate(game.season, replay)}${replay.att ? t('fixtures.replaySub', { att: replay.att, venue: replay.venue?.name ?? game.clubs[replay.homeId]?.stadium ?? t('fixtures.neutralVenueLower') }) : ''}`}>
            {teamShort(game, replay.homeId)} {replay.homeScore} – {replay.awayScore} {teamShort(game, replay.awayId)}
          </SectionTitle>
          <div style={{ padding: '0 4px' }}>
            {(replay.events ?? []).filter(e => e.type !== 'SUB' || /replaces/.test(e.text)).map((e: MatchEvent, i: number) => (
              <div key={i} className={`tick-event ${e.type === 'TRY' || e.type === 'FT' || e.type === 'DG' ? 'big' : e.type === 'YC' ? 'card-y' : e.type === 'RC' ? 'card-r' : e.type === 'INJ' ? 'inj' : ''}`}>
                <span className="min">{e.min}'</span>
                <span className="txt">{e.text}</span>
              </div>
            ))}
          </div>
        </Veil>
      )}
      <div className="spacer" />
    </>
  )
}
