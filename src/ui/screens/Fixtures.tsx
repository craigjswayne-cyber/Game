import { useState } from 'react'
import { useStore } from '../../store'
import { teamShort } from '../../game/matchEngine'
import { MIDWEEK_OFF, fixtureDate, fxDate, tieWinner, weekDate, type Fixture, type MatchEvent } from '../../game/model'
import { CrestT, SectionTitle } from '../components'
import '../styles/s9-common.css'
import '../styles/s9-tables.css'
import '../styles/s9-fixtures.css'
import { Section, Sheet, Timeline } from '../kit/index'
import { MkHead } from '../marketParts'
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
      {/* THE HEAD (the approved look, 8 Dec): three plain words over the green line */}
      <MkHead className="t9-head" tabs={
        <div className="tab-bar seg9" role="tablist" aria-label={t('groups.fixturesResults')}>
          <button role="tab" aria-selected={page === 'fixtures'} className={page === 'fixtures' ? 'active' : ''} onClick={() => setPage('fixtures')}>{t('fixtures.tabFixtures')}</button>
          <button role="tab" aria-selected={page === 'table'} className={page === 'table' ? 'active' : ''} onClick={() => setPage('table')}>{t('fixtures.tabTable')}</button>
          {/* THE SEASON'S STATS (1.9.13, owner: "in its own section maybe in a
              tab to the right of fixtures, league table"): game/leaders.ts */}
          <button role="tab" aria-selected={page === 'stats'} className={page === 'stats' ? 'active' : ''} onClick={() => setPage('stats')}>{t('fixtures.tabStats')}</button>
        </div>} />
      {page === 'stats' ? (
        <>
          <div className="fx9-bar ln">
            <span className="fx9-what">{compLabel(game.comps[statsId]?.name) ?? t('tables.seasonStats')}</span>
            {chips}
          </div>
          <SeasonStats compId={statsId} />
          {/* FREE PLAYERS ONLY, AT THE FOOT (owner, 1.9.13: the bottom of the
              Stats tab, the league table and the fixtures list). Read-only
              pages, below the last row, never between a tap and its answer. */}
          <AdPlaceMark place="stats-foot" />
          <div className="spacer" />
        </>
      ) : page === 'table' ? (
        <>
          <div className="fx9-bar ln">{chips}</div>
          <Sheet className="t9-sheet fx9-table ln">
            <Section className="ln-group t9-tsec" title={compLabel(tableComp?.name) ?? t('fixtures.leagueTable')}
              right={tableComp?.champion
                ? t('fixtures.champions', { club: teamShort(game, tableComp.champion) })
                : tableComp?.table.some(r => r.p > 0)
                  ? t('tables.roundsPlayed', { n: Math.max(...tableComp.table.map(r => r.p)) })
                  : t('fixtures.noGamesYet')}>
              {tableComp && tableId
                ? <LeagueTable compId={tableId} />
                : <div className="fx9-none">{t('fixtures.knockoutNoTable')}</div>}
            </Section>
          </Sheet>
          <AdPlaceMark place="table-foot" />
          <div className="spacer" />
        </>
      ) : (
        <>
      {/* ONE SHEET, NO BOXES (class ln): the record and the season on a
          line, the next match, this weekend's round, the season's list and
          the friendlies, each a group under a small label */}
      <Sheet className="t9-sheet fx9-sheet ln">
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
        const played = all.filter(f => f.played)
        const w = played.filter(won).length, l = played.filter(lost).length, d = played.length - w - l
        return (
          <div className="fx9-lead">
            <div className="t9-figs">
              <span className="t9-f"><b className="k-n">{w}</b><small>{t('fixtures.n9Won')}</small></span>
              <span className="t9-f"><b className="k-n">{d}</b><small>{t('fixtures.n9Drawn')}</small></span>
              <span className={`t9-f${l > w ? ' danger' : ''}`}><b className="k-n">{l}</b><small>{t('fixtures.n9Lost')}</small></span>
              <span className="t9-f"><b className="k-n">{played.length}/{all.length}</b><small>{t('fixtures.n9Played')}</small></span>
            </div>
            <Timeline label={t('fixtures.seasonFixtures')} now={Math.max(0, Math.min(1, at(game.week)))}
              points={all.map(f => ({
                at: at(f.week),
                label: `${fixtureDate(game.season, f.week, f.id, f.midweek ? MIDWEEK_OFF : undefined)} ${teamShort(game, f.homeId === me ? f.awayId : f.homeId)}`,
                tone: f.played ? (won(f) ? 'action' as const : lost(f) ? 'danger' as const : undefined) : undefined,
                big: !!f.stage,
              }))} />
          </div>
        )
      })()}
      {(() => {
        const next = [...mine].sort((a, b) => a.week - b.week || a.id - b.id).find(f => !f.played)
        if (!next) return null
        return (
          <Section className="ln-group" title={t('home.nextMatch')}
            right={`${fixtureDate(game.season, next.week, next.id, next.midweek ? MIDWEEK_OFF : undefined)} · ${compLabel(game.comps[next.compId]?.short) ?? (next.compId === 'fr' ? t('common.friendly') : next.compId)}`}>
            <div className="t9-fx me fx9-next">
              <span className="t9-h">{teamShort(game, next.homeId)}</span>
              <CrestT g={game} teamId={next.homeId} size={32} mr={0} />
              <span className="t9-v">{t('common.v')}</span>
              <CrestT g={game} teamId={next.awayId} size={32} mr={0} />
              <span className="t9-a">{teamShort(game, next.awayId)}</span>
            </div>
          </Section>
        )
      })()}
      {weekend.length > 0 && (
        <Section className="ln-group" title={t('fixtures.thisWeekend')} right={`${weekDate(game.season, game.week)} · ${compLabel(game.comps[leagueId!]?.short)}`}>
          {weekend.map(f => (
            /* YOUR game is marked by bolding YOUR row, and the v stays in the
               middle like every other row (user: "highlight the team name in a
               colour and keep the v in the middle") */
            <div key={f.id} className={`t9-fx ko${f.homeId === me || f.awayId === me ? ' me' : ''}`}>
              <span className="t9-h">{teamShort(game, f.homeId)}</span>
              <CrestT g={game} teamId={f.homeId} size={24} mr={0} />
              <span className="t9-v">{t('fixtures.vs')}</span>
              <CrestT g={game} teamId={f.awayId} size={24} mr={0} />
              <span className="t9-a">{teamShort(game, f.awayId)}</span>
            </div>
          ))}
        </Section>
      )}
      <Section className="ln-group fx9-season" title={t('fixtures.seasonFixtures')} right={t('fixtures.playedOf', { played: mine.filter(f => f.played).length, total: mine.length })}>
      {chips}
      <div className="tblwrap fx9-list"><table className="dtable" style={{ tableLayout: 'fixed', width: '100%' }}>
        <colgroup><col style={{ width: '22%' }} /><col /><col style={{ width: '22%' }} /><col style={{ width: '20%' }} /></colgroup>
        <thead><tr><th>{t('fixtures.colDate')}</th><th>{t('fixtures.colOpponent')}</th><th>{t('fixtures.colComp')}</th><th>{t('fixtures.colResult')}</th></tr></thead>
        <tbody>
          {fx.map(f => {
            const opp = f.homeId === me ? f.awayId : f.homeId
            const isNext = !f.played && f.week === game.week
            return (
              <tr key={f.id} className={isNext ? 'next-fx' : undefined}
                {...(f.played && f.events?.length ? rowNav(() => setReplayId(f.id)) : {})}
                style={f.played && f.events?.length ? { cursor: 'pointer' } : undefined}>
                <td className="muted fx9-date">{fixtureDate(game.season, f.week, f.id, f.midweek ? MIDWEEK_OFF : undefined).replace(/day /, " ")}</td>
                <td className="name">
                  <span className="fx9-opp">
                    <span className="fx9-ha">{t(f.homeId === me ? 'fixtures.atHomeMark' : 'fixtures.awayMark')}</span>
                    <CrestT g={game} teamId={opp} size={18} mr={0} />
                    <span className="fx9-on">{teamShort(game, opp)}</span>
                    {/* The altitude/travel badge lived here (F27) and is gone
                        (user: "on the fixture graphic the sea level isnt
                        needed"). The trip's difficulty still shows where the
                        decision is made: the match-day venue panel. */}
                    {f.played && f.events?.length ? <span className="fx9-more" aria-hidden>›</span> : null}
                  </span>
                </td>
                {/* one line, cut with an ellipsis (1.9.16, the owner's rule for every list): it
                    wrapped, and in French "Coupe continentale" made its rows 44px against 32 */}
                <td className="muted fx9-comp">{compLabel(game.comps[f.compId]?.short) ?? (f.compId === 'fr' ? t('common.friendly') : f.compId)}{f.stage ? ` ${stageShort(f.stage)}` : ''}</td>
                <td className="fx9-res">{res(f)}</td>
              </tr>
            )
          })}
        </tbody>
      </table></div>
      </Section>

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
          <Section className="ln-group fx9-friendly" title={t('fixtures.friendlies')} sub={t('fixtures.friendliesSub')}>
            {wk == null ? (
              <div className="fx9-none">{t('fixtures.friendlyNone')}</div>
            ) : (
              <>
                <div className="fx9-chips friendly-dates" role="radiogroup" aria-label={t('fixtures.friendlies')}>
                  {/* THE DATE, NOT THE WEEK NUMBER (owner: "arrange a friendly
                      is a great feature but it needs to be date based rather
                      than week based"). friendlyDate names the same Wednesday
                      the booking, the news item and the fixture all use. */}
                  {weeks.map(w => (
                    <button key={w} role="radio" aria-checked={w === wk} className={`fx9-chip${w === wk ? ' on' : ''}`}
                      onClick={() => { setFrWeek(w); setFrMsg(null) }}>
                      {friendlyDate(game, w)}
                    </button>
                  ))}
                </div>
                {friendlySuggestions(game, wk).map(id => (
                  <div key={id} className="fx9-fr">
                    <CrestT g={game} teamId={id} size={24} mr={0} />
                    <span className="fx9-fr-t"><b>{teamShort(game, id)}</b><small>{compLabel(game.comps[game.clubs[id]?.leagueId ?? '']?.short) ?? ''}</small></span>
                    {/* a real tap target: geosweep holds every button to 44px */}
                    <button className="btn p9b-out fx9-invite"
                      onClick={() => { setFrMsg(arrangeMidweekFriendly(game, id, wk)); touch() }}>
                      {t('fixtures.friendlyPlay')}
                    </button>
                  </div>
                ))}
                {frMsg && <div className="fx9-msg">{frMsg}</div>}
              </>
            )}
          </Section>
        )
      })()}
      </Sheet>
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
