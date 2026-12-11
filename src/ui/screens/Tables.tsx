import { useState } from 'react'
import { useStore } from '../../store'
import { teamShort } from '../../game/matchEngine'
import { fxDate } from '../../game/model'
import { ClubLink, CrestT } from '../components'
import LeagueTable from '../LeagueTable'
import { LeaderBoard, type BoardRow } from './SeasonStats'
import { stageName } from './Home'
import { t, compLabel } from '../../game/i18n'
import { rowNav } from '../rowNav'
import { Band, Code, Section, Sheet } from '../kit/index'
import { MkHead } from '../marketParts'
import '../styles/s9-common.css'
import '../styles/s9-tables.css'
import { compPool } from '../../game/leaders'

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
          the match's band, the table, the round coming up and the knockouts.
          No figures or crest strip above the table (Craig, 9 Dec: "keep it
          simple as a list") */}
      <Sheet className="t9-sheet ln" data-t9-table>
        {comp.champion && (
          <Band tone="gold" crest={<CrestT g={game} teamId={comp.champion} size={40} mr={0} />}
            word={t('week.colChampions')} line={`${teamShort(game, comp.champion)} · ${compLabel(comp.name)}`} />
        )}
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
  const rows = (list: typeof tries, n: (e: (typeof tries)[0]) => number, dp = 0): BoardRow[] => list.map(({ p, s }) => ({
    key: p.id, name: p.name, n: n({ p, s }), text: n({ p, s }).toFixed(dp), me: p.clubId === game.userClubId,
    mark: size => <Code size={size}>{p.pos}</Code>,
    sub: <ClubLink g={game} clubId={p.clubId!} />,
    onPick: () => go('player', p.id),
  }))
  // "this competition, this season" (1.9.21) sits behind the "?" with the
  // other board rules (help.tables.boards)
  return (
    <Sheet className="ss9 t9-leaders ln" data-t9-leaders>
      <LeaderBoard title={t('tables.topTryScorers')} rows={rows(tries, e => e.s.tries)} help="tables.boards" />
      <LeaderBoard title={t('tables.topPointsScorers')} rows={rows(points, e => e.s.points)} />
      <LeaderBoard title={t('tables.formPlayers')} rows={rows(rated, e => e.s.ratingSum / e.s.apps, 2)} base={5} />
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
