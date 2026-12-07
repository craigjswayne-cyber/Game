import { useMemo, useState } from 'react'
import { useStore } from '../../store'
import { teamShort } from '../../game/matchEngine'
import { ClubLink, Nat } from '../components'
import { Section, Sheet } from '../kit/index'
import { Disc } from '../Disc'
import { t, compLabel } from '../../game/i18n'
import { leadRow, onesToWatch } from '../../game/scout'
import { lastLeagueWeek, leagueRoundOf, roundXV } from '../../game/dreamxv'
import { stageName } from './Home'
import { rowNav } from '../rowNav'
import { surname } from '../../game/surname'
import '../styles/s9-common.css'
import '../styles/s9-dreamteam.css'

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
        <span className="dt-name">{p ? surname(p.name) : '-'}</span>
        <span className="dt-score">{p?.lastR?.toFixed(1) ?? ''}</span>
      </div>
    )
  }

  // THE MAN OF THE ROUND (2.0 menus): the best rating in the XV, as his disc
  // beside the one big figure on the page
  const best = xv.reduce<(typeof xv)[number] | null>((m, x) => x.p?.lastR != null && (m?.p?.lastR ?? 0) < x.p.lastR ? x : m, null)
  const bestClub = best?.p?.clubId ? game.clubs[best.p.clubId] : null

  return (
    <>
      <div className="tab-bar seg9">
        {leagues.map(l => (
          <button key={l.id} className={l.id === leagueId ? 'active' : ''} onClick={() => setLeagueId(l.id)}>{compLabel(l.short)}</button>
        ))}
      </div>
      <div className="dt-board dt9">
        <div className="dt9-top">
          <div className="dt-head dt9-head">
            <span className="dt-league">{compLabel(comp?.name)}</span>
            <span className="dt-title">{t('world.dtTitle')}</span>
            <span className="dt-sub">{!round ? t('world.dtNoRugby') : 'stage' in round ? stageName(round.stage) : t('world.dtGameweek', { n: round.n })}</span>
          </div>
          {lastWeek > 0 && best?.p && bestClub && (
            <div className="dt9-best" data-dt9-best {...rowNav(() => go('player', best.p!.id))}>
              <Disc club={bestClub} num={best.slot.shirt} size={40} />
              <span><b className="k-n">{best.p.lastR!.toFixed(1)}</b><span>{surname(best.p.name)}</span></span>
            </div>
          )}
        </div>
        {lastWeek > 0 && (
          <div className="dt-pitch">
            {ROWS.map((row, r) => (
              <div key={r} className="dt-row">{row.map(tile)}</div>
            ))}
          </div>
        )}
        <button className="more9 dt9-stats" onClick={() => go('fixtures', 'stats')}>{t('tables.seasonStats')}</button>
      </div>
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
  // what the sub line and the note under the list said ("U21s your scouts
  // have read, and leads", "Leads are rumours...") is behind the "?" now
  // (help.world.watch); a man is his disc, his age a figure, his country a flag
  return (
    <Sheet className="dt9-watch" data-dt9-watch>
      <Section title={t('world.dtOnesToWatch')} help="world.watch" right={kids.length ? String(kids.length) : undefined}>
        {kids.map(p => {
          const club = p.clubId ? game.clubs[p.clubId] : null
          return (
            <div key={p.id} className="dt9-kid" {...rowNav(() => go('player', p.id))}>
              <Disc club={club ?? undefined} num={p.pos} size={30} label={p.pos} />
              <span className="dt9-kid-who">
                <b>{p.name}</b>
                <span>{p.clubId ? <ClubLink g={game} clubId={p.clubId}>{teamShort(game, p.clubId)}</ClubLink> : t('world.dtFreeAgent')}</span>
              </span>
              <span className="dt9-kid-age"><b className="k-n">{p.age}</b><span>{t('squad.colAge')}</span></span>
              <Nat code={p.nat} />
            </div>
          )
        })}
        {leads.map(p => (
          <div key={`lead${p.id}`} className="dt9-kid lead" data-lead="1">
            <span className="dt9-q" aria-hidden="true">?</span>
            <span className="dt9-kid-who"><span>{t('news.watchLead', leadRow(game, p))}</span></span>
          </div>
        ))}
      </Section>
    </Sheet>
  )
}
