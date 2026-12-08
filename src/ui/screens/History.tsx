import { AdPlaceMark } from '../FloorAd'
import { useStore } from '../../store'
import { teamShort } from '../../game/matchEngine'
import { seasonLabel } from '../../game/model'
import { CrestT } from '../components'
import { t, compLabel } from '../../game/i18n'
import { rowNav } from '../rowNav'
import { Figure, FigureRow, Section, Sheet } from '../kit/index'
import '../styles/s9-common.css'
import '../styles/s9-tables.css'

// ephemeral competitions (rebuilt only in their years) vanish from the live
// registry between editions, so the roll needs its own memory of their names
const GONE_BUT_NOT_FORGOTTEN: Record<string, string> = {
  wc: 'week.compWc',
  lions: 'week.compLions',
  tour: 'week.compTour',
  aut: 'week.compAut',
  pnc: 'week.compPnc',
  nc: 'week.compNc',
}

export default function History() {
  const game = useStore(s => s.game)!
  const go = useStore(s => s.go)
  const me = game.userClubId
  const compName = (id: string) => compLabel(game.comps[id]?.name) ?? (GONE_BUT_NOT_FORGOTTEN[id] ? t(GONE_BUT_NOT_FORGOTTEN[id]) : id)
  const seasons = [...new Set(game.history.map(h => h.season))].sort((a, b) => b - a)
  // THE LEAD (2.0 menus): your own league's champions as a line of crests, a
  // season each, the newest at the right; your titles ringed. A manager with
  // no club reads the first league in the roll.
  const leagueId = game.clubs[me]?.leagueId ?? game.history[0]?.compId
  const line = game.history.filter(h => h.compId === leagueId).sort((a, b) => a.season - b.season)
  const mine = game.history.filter(h => h.champion === me || h.champion === game.natTeam)
  const club = (id: string) => game.clubs[id] ? rowNav(() => go('club', id)) : {}
  return (
    <>
      {seasons.length === 0 ? (
        <Sheet className="hy9" data-hy9>
          <Section title={t('week.rollOfHonour')}>
            <div className="muted">{t('week.noTrophiesYet')}</div>
          </Section>
        </Sheet>
      ) : (
        <>
          <Sheet className="hy9 hy9-lead" data-hy9-lead>
            <Section title={t('week.rollOfHonour')} right={t('week.rollSub')}>
              <FigureRow>
                <Figure size="lg" value={mine.length} label={t('week.yourTitles')} tone={mine.length ? 'gold' : undefined} still />
                <Figure value={seasons.length} label={t('week.seasonsDone')} still />
                <Figure value={game.history.length} label={t('week.trophiesDecided')} still />
              </FigureRow>
            </Section>
            {line.length > 0 && (
              <Section title={compName(leagueId)}>
                <div className="hy9-rail" role="list" aria-label={compName(leagueId)}>
                  {line.map(h => (
                    <div key={h.season} role="listitem" className={`hy9-stop${h.champion === me ? ' me' : ''}`} {...club(h.champion)}
                      aria-label={`${seasonLabel(h.season)} ${teamShort(game, h.champion)}`}>
                      <span className="hy9-crest"><CrestT g={game} teamId={h.champion} size={36} mr={0} /></span>
                      <b>{teamShort(game, h.champion)}</b>
                      <span>{seasonLabel(h.season)}</span>
                    </div>
                  ))}
                </div>
              </Section>
            )}
          </Sheet>
          {/* THE ROLL, A SEASON AT A TIME: the champion's crest and name, the
              competition as the quiet word beside it. Every row of the old
              three-column table is here. */}
          <Sheet className="hy9" data-hy9>
            {seasons.map(s => (
              <Section key={s} title={seasonLabel(s)}>
                {game.history.filter(h => h.season === s).reverse().map((h, i) => (
                  <div key={i} className={`hy9-row${h.champion === me ? ' me' : ''}`} {...club(h.champion)}>
                    <CrestT g={game} teamId={h.champion} size={26} mr={0} />
                    <b>{teamShort(game, h.champion)}</b>
                    <span>{compName(h.compId)}</span>
                  </div>
                ))}
              </Section>
            ))}
          </Sheet>
        </>
      )}
      <AdPlaceMark place="history-foot" />
      <div className="spacer" />
    </>
  )
}
