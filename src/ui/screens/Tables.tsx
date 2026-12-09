import { useState, type ReactNode } from 'react'
import { CountUp } from '../CountUp'
import { useStore } from '../../store'
import { teamShort } from '../../game/matchEngine'
import { RELEGATES, fxDate, type Competition, type GameState } from '../../game/model'
import { sortTable, tableRule } from '../../game/schedule'
import { ClubLink, CrestT } from '../components'
import LeagueTable from '../LeagueTable'
import { LeaderBoard, type BoardRow } from './SeasonStats'
import { stageName } from './Home'
import { ord, t, compLabel } from '../../game/i18n'
import { rowNav } from '../rowNav'
import { Band, Code, CrestRow, Section, Sheet } from '../kit/index'
import { MkHead } from '../marketParts'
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

  const ko = game.fixtures.filter(f => f.compId === compId && f.stage).sort((a, b) => a.week - b.week || a.id - b.id)
  const stages = ko.filter((f, i) => ko.findIndex(x => x.stage === f.stage) === i)

  return (
    <>
      {/* THE HEAD (the approved look, 8 Dec): the competitions as plain words,
          the open one bright over the green line; Internationals and Honours
          are doors at the end of the row */}
      <MkHead className="t9-head" tabs={
        <div className="tab-bar seg9" role="tablist" aria-label={t('groups.competitions')}>
          {comps.map(id => (
            <button key={id} role="tab" aria-selected={id === compId} className={id === compId ? 'active' : ''} onClick={() => setCompId(id)}>
              {compLabel(game.comps[id].short)}
            </button>
          ))}
          <button className="t9-door" onClick={() => go('nations')}>{t('tables.internationals')}</button>
          <button className="t9-door" onClick={() => go('history')}>{t('tables.honours')}</button>
          {/* Manager and Jobs are gone from this row (owner, round 4): Legacy
              is on the manager's own menu and Jobs has its own World item */}
        </div>} />
      {/* ONE SHEET, NO BOXES (the approved look, class `ln`): a title won as
          the match's band, where you stand as figures and the race on one
          line, the table, the round coming up and the knockouts */}
      <Sheet className="t9-sheet ln" data-t9-table>
        {comp.champion && (
          <Band tone="gold" crest={<CrestT g={game} teamId={comp.champion} size={40} mr={0} />}
            word={t('week.colChampions')} line={`${teamShort(game, comp.champion)} · ${compLabel(comp.name)}`} />
        )}
        <Standing key={compId} game={game} comp={comp} />
        <Section className="ln-group t9-tsec" title={compLabel(comp.name)}
          right={roundsPlayed(comp) > 0 ? t('tables.roundsPlayed', { n: roundsPlayed(comp) }) : undefined}>
          {/* the table itself lives in ../LeagueTable so that the copy on Fixtures &
              Results is the same table rather than a second one */}
          <LeagueTable compId={compId} />
        </Section>
        <NextRound compId={compId} />
        {ko.length > 0 && (
          <Section className="ln-group" title={t('tables.knockoutStages')} data-t9-ko>
            {stages.map(first => (
              <div key={first.stage} className="t9-stage">
                <div className="t9-shead"><span>{stageName(first.stage!)}</span><span>{fxDate(game.season, first)}</span></div>
                {ko.filter(f => f.stage === first.stage).map(f => {
                  const mine = f.homeId === game.userClubId || f.awayId === game.userClubId
                  const hw = f.played && f.homeScore > f.awayScore, aw = f.played && f.awayScore > f.homeScore
                  return (
                    <div key={f.id} className={`t9-fx ko${mine ? ' me' : ''}`} title={fxDate(game.season, f)}>
                      <span className={`t9-h${f.played && !hw ? ' out' : ''}`}><ClubLink g={game} clubId={f.homeId}>{teamShort(game, f.homeId)}</ClubLink></span>
                      <CrestT g={game} teamId={f.homeId} size={24} mr={0} />
                      {f.played ? <span className="t9-sc k-n">{f.homeScore}<i>-</i>{f.awayScore}</span> : <span className="t9-v">{t('common.v')}</span>}
                      <CrestT g={game} teamId={f.awayId} size={24} mr={0} />
                      <span className={`t9-a${f.played && !aw ? ' out' : ''}`}><ClubLink g={game} clubId={f.awayId}>{teamShort(game, f.awayId)}</ClubLink></span>
                    </div>
                  )
                })}
              </div>
            ))}
          </Section>
        )}
      </Sheet>
      <Leaders compId={compId} />
      <div className="spacer" />
    </>
  )
}

/**
 * THE STANDING (2.0 menus). The crest, the place as the one big figure, the
 * points counting on from the last visit, the gap that matters (to the side
 * behind when you lead, to the play-off places when you are outside them, the
 * cushion when you are in them), and the race: every side as a mark in its
 * own colour along one line of points, the play-off cut and the drop as ticks.
 */
function Standing({ game, comp }: { game: GameState; comp: Competition }) {
  const rows = sortTable(comp.table, tableRule(comp.id))
  if (!rows.length) return null
  const started = rows.some(r => r.p > 0)
  const mineAt = rows.findIndex(r => r.teamId === game.userClubId)
  const at = mineAt >= 0 ? mineAt : 0
  const row = rows[at]
  const line = comp.playoffTeams
  const gap = at === 0 && rows[1]
    ? { n: row.pts - rows[1].pts, l: t('tables.figLead') }
    : line && at >= line ? { n: rows[line - 1].pts - row.pts, l: t('tables.figToPlayoffs', { n: line }) }
    : line && rows[line] ? { n: row.pts - rows[line].pts, l: t('tables.figCushion') }
    : { n: rows[0].pts - row.pts, l: t('tables.figOffTop') }
  const total = game.fixtures.filter(f => f.compId === comp.id && !f.stage && (f.homeId === row.teamId || f.awayId === row.teamId)).length
  const lo = rows[rows.length - 1].pts, hi = Math.max(rows[0].pts, lo + 1)
  const x = (pts: number) => 4 + ((pts - lo) / (hi - lo)) * 92
  // THE RACE: every crest along one line of points. Sides too close to sit
  // side by side go up a level, so no crest ever covers another; your own is
  // larger and always on the line.
  const NEAR = 5.6
  const levels: number[][] = []
  const place = (teamId: string, pts: number) => {
    if (teamId === row.teamId) return 0
    for (let lv = 0; ; lv++) {
      const taken = levels[lv] ??= []
      const clash = taken.some(v => Math.abs(v - x(pts)) < NEAR) || (lv === 0 && Math.abs(x(row.pts) - x(pts)) < NEAR * 1.4)
      if (!clash) { taken.push(x(pts)); return lv }
    }
  }
  const marks = rows.map(r => ({ r, lv: place(r.teamId, r.pts) }))
  const tall = Math.max(...marks.map(m => m.lv))
  const cut = (i: number) => x((rows[i - 1].pts + rows[i].pts) / 2)
  const inComp = mineAt >= 0
  const club = inComp || started
  const fig = (v: ReactNode, l: string, tone?: 'gold' | 'danger') => (
    <span className={`t9-f${tone ? ' ' + tone : ''}`}><b className="k-n">{v}</b><small>{l}</small></span>
  )
  return (
    <div className="t9-lead" data-t9-lead>
      {/* whose standing this is: the crest and the name in one quiet line */}
      {club && (
        <div className="t9-who">
          <CrestT g={game} teamId={row.teamId} size={24} mr={0} />
          <b>{teamShort(game, row.teamId)}</b>
        </div>
      )}
      {started ? (
        <div className="t9-figs">
          {fig(ord(at + 1), t('tables.figPlace'), line && at < line ? 'gold' : undefined)}
          {fig(<CountUp value={row.pts} memo={`lead:${game.seed}:${game.season}:${comp.id}:${row.teamId}`} />, t('tables.figPoints'))}
          {fig(gap.n, gap.l)}
          {fig(`${row.p}/${total || row.p}`, t('fixtures.n9Played'))}
        </div>
      ) : (
        <>
          <div className="t9-figs">
            {fig(rows.length, t('tables.figSides'))}
            {line ? fig(line, t('tables.zonePlayoff'), 'gold') : null}
            {fig(`0/${total}`, t('fixtures.n9Played'))}
          </div>
          <CrestRow className="t9-field" size={24} items={rows.filter(r => game.clubs[r.teamId]).map(r => ({ id: r.teamId, short: game.clubs[r.teamId].short, colors: game.clubs[r.teamId].colors, name: game.clubs[r.teamId].name }))} />
        </>
      )}
      {started && (
        <div className="t9-race" role="img" style={{ height: 50 + tall * 19 }}
          aria-label={t('tables.raceLabel', { first: teamShort(game, rows[0].teamId), pts: rows[0].pts, last: teamShort(game, rows[rows.length - 1].teamId), low: lo })}>
          <div className="t9-track" />
          {line && rows[line] ? <i className="t9-cut po" style={{ left: `${cut(line)}%` }} /> : null}
          {RELEGATES.includes(comp.id) && rows.length > 2 ? <i className="t9-cut down" style={{ left: `${cut(rows.length - 1)}%` }} /> : null}
          {marks.map(({ r, lv }) => {
            const me = r.teamId === row.teamId
            return (
              <span key={r.teamId} className={`t9-dot${me ? ' me' : ''}`} style={{ left: `${x(r.pts)}%`, bottom: me ? 20 : 30 + lv * 19, zIndex: me ? 2 : 1 }}>
                <CrestT g={game} teamId={r.teamId} size={me ? 28 : 17} mr={0} />
              </span>
            )
          })}
          <span className="t9-end lo k-n">{lo}</span>
          <span className="t9-end hi k-n">{rows[0].pts}</span>
        </div>
      )}
    </div>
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
  const rows = (list: typeof tries, n: (p: (typeof tries)[0]) => number, dp = 0): BoardRow[] => list.map(p => ({
    key: p.id, name: p.name, n: n(p), text: n(p).toFixed(dp), me: p.clubId === game.userClubId,
    mark: size => <Code size={size}>{p.pos}</Code>,
    sub: <ClubLink g={game} clubId={p.clubId!} />,
    onPick: () => go('player', p.id),
  }))
  // "all comps, this season" sat under each heading: it is behind the "?" now
  return (
    <Sheet className="ss9 t9-leaders ln" data-t9-leaders>
      <LeaderBoard title={t('tables.topTryScorers')} rows={rows(tries, p => p.stats.tries)} help="tables.boards" />
      <LeaderBoard title={t('tables.topPointsScorers')} rows={rows(points, p => p.stats.points)} />
      <LeaderBoard title={t('tables.formPlayers')} rows={rows(rated, p => p.stats.ratingSum / p.stats.apps, 2)} base={5} />
    </Sheet>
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
    <Section title={wk === game.week ? t('tables.thisRound') : t('tables.nextRound')} right={fxDate(game.season, round[0])} className="ln-group t9-round" data-t9-round>
      {round.map(f => {
        const mine = f.homeId === me || f.awayId === me
        return (
          <div key={f.id} className={`t9-fx${mine ? ' me' : ''}`} {...rowNav(() => go('fixtures'))}>
            <span className="t9-h">{teamShort(game, f.homeId)}</span>
            <CrestT g={game} teamId={f.homeId} size={24} mr={0} />
            <span className="t9-v">{t('common.v')}</span>
            <CrestT g={game} teamId={f.awayId} size={24} mr={0} />
            <span className="t9-a">{teamShort(game, f.awayId)}</span>
          </div>
        )
      })}
    </Section>
  )
}
