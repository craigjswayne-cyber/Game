import { useState } from 'react'
import { useStore } from '../../store'
import { teamShort } from '../../game/matchEngine'
import { RELEGATES, fxDate, type Competition, type GameState } from '../../game/model'
import { sortTable, tableRule } from '../../game/schedule'
import { ClubLink, CrestT } from '../components'
import { Disc } from '../Disc'
import LeagueTable from '../LeagueTable'
import { LeaderBoard, type BoardRow } from './SeasonStats'
import { stageName } from './Home'
import { ord, t, compLabel } from '../../game/i18n'
import { rowNav } from '../rowNav'
import { Band, CrestRow, Figure, FigureRow, Section, Sheet } from '../kit/index'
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
      {/* a title won is a moment: the match's band, once (2.0 menus) */}
      {comp.champion && (
        <Band tone="gold" crest={<CrestT g={game} teamId={comp.champion} size={34} mr={0} />}
          word={t('week.colChampions')} line={`${teamShort(game, comp.champion)} · ${compLabel(comp.name)}`} />
      )}
      {/* THE LEAD (2.0 menus): where you stand as one big figure, and the
          whole league as a race along one line. In a competition you are not
          in, the side in front is the one shown. */}
      <Standing key={compId} game={game} comp={comp} />
      {/* ONE SHEET FOR THE TABLE: the table and its key, the round coming up,
          the knockout rounds as they are drawn */}
      <Sheet className="t9-sheet" data-t9-table>
        <Section title={compLabel(comp.name)} className="t9-tsec"
          right={roundsPlayed(comp) > 0 ? t('tables.roundsPlayed', { n: roundsPlayed(comp) }) : undefined}>
          {/* the table itself lives in ../LeagueTable so that the copy on Fixtures &
              Results is the same table rather than a second one */}
          <LeagueTable compId={compId} />
        </Section>
        <NextRound compId={compId} />
        {ko.length > 0 && (
          <Section title={t('tables.knockoutStages')} data-t9-ko>
            {stages.map(first => (
              <div key={first.stage} className="t9-stage">
                <div className="t9-shead"><span>{stageName(first.stage!)}</span><span className="muted">{fxDate(game.season, first)}</span></div>
                {ko.filter(f => f.stage === first.stage).map(f => {
                  const mine = f.homeId === game.userClubId || f.awayId === game.userClubId
                  const hw = f.played && f.homeScore > f.awayScore, aw = f.played && f.awayScore > f.homeScore
                  return (
                    <div key={f.id} className={`t9-fx ko${mine ? ' me' : ''}`} title={fxDate(game.season, f)}>
                      <span className={`t9-h${f.played && !hw ? ' out' : ''}`}><ClubLink g={game} clubId={f.homeId}>{teamShort(game, f.homeId)}</ClubLink></span>
                      <CrestT g={game} teamId={f.homeId} size={20} mr={0} />
                      {f.played ? <span className="t9-sc k-n">{f.homeScore}-{f.awayScore}</span> : <span className="t9-v">{t('common.v')}</span>}
                      <CrestT g={game} teamId={f.awayId} size={20} mr={0} />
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
  return (
    <Sheet className="t9-lead" data-t9-lead>
      <div className="t9-who">
        {(inComp || started) && <CrestT g={game} teamId={row.teamId} size={44} mr={0} />}
        <span><b>{inComp || started ? teamShort(game, row.teamId) : compLabel(comp.name)}</b>{(inComp || started) && <span>{compLabel(comp.name)}</span>}</span>
      </div>
      {started ? (
        <FigureRow>
          <Figure size="lg" value={ord(at + 1)} label={t('tables.figPlace')} tone={line && at < line ? 'gold' : undefined} />
          <Figure value={row.pts} label={t('tables.figPoints')} memo={`lead:${game.seed}:${game.season}:${comp.id}:${row.teamId}`} />
          <Figure value={gap.n} label={gap.l} still />
          <Figure value={`${row.p}/${total || row.p}`} label={t('fixtures.n9Played')} />
        </FigureRow>
      ) : (
        <>
          <FigureRow>
            <Figure size="lg" value={rows.length} label={t('tables.figSides')} still />
            {line ? <Figure value={line} label={t('tables.zonePlayoff')} tone="gold" still /> : null}
            <Figure value={`0/${total}`} label={t('fixtures.n9Played')} />
          </FigureRow>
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
    </Sheet>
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
    mark: size => <Disc club={game.clubs[p.clubId!]} num={p.pos} size={size} label={p.pos} />,
    sub: <ClubLink g={game} clubId={p.clubId!} />,
    onPick: () => go('player', p.id),
  }))
  // "all comps, this season" sat under each heading: it is behind the "?" now
  return (
    <Sheet className="ss9 t9-leaders" data-t9-leaders>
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
    <Section title={wk === game.week ? t('tables.thisRound') : t('tables.nextRound')} right={fxDate(game.season, round[0])} className="t9-round" data-t9-round>
      {round.map(f => {
        const mine = f.homeId === me || f.awayId === me
        return (
          <div key={f.id} className={`t9-fx${mine ? ' me' : ''}`} {...rowNav(() => go('fixtures'))}>
            <span className="t9-h">{teamShort(game, f.homeId)}</span>
            <CrestT g={game} teamId={f.homeId} size={20} mr={0} />
            <span className="t9-v">{t('common.v')}</span>
            <CrestT g={game} teamId={f.awayId} size={20} mr={0} />
            <span className="t9-a">{teamShort(game, f.awayId)}</span>
          </div>
        )
      })}
    </Section>
  )
}
