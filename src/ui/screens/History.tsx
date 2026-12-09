import { AdPlaceMark } from '../FloorAd'
import { useStore } from '../../store'
import { teamShort } from '../../game/matchEngine'
import { seasonLabel } from '../../game/model'
import { CrestT } from '../components'
import { t, compLabel } from '../../game/i18n'
import { rowNav } from '../rowNav'
import { Section, Sheet } from '../kit/index'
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
        <Sheet className="hy9 ln" data-hy9>
          <Section className="ln-group" title={t('week.rollOfHonour')}>
            <div className="hy9-none">{t('week.noTrophiesYet')}</div>
          </Section>
        </Sheet>
      ) : (
        <>
          {/* ONE SHEET, NO BOXES (the approved look, class ln): three
              figures, your league's champions as a line of crests, then the
              roll a season at a time */}
          <Sheet className="hy9 hy9-lead ln" data-hy9-lead data-hy9>
            {/* no heading: the masthead already says Roll of honour */}
            <Section className="hy9-top" title={undefined}>
              <div className="hy9-figs" title={t('week.rollSub')}>
                <span className={`t9-f${mine.length ? ' gold' : ''}`}><b className="k-n">{mine.length}</b><small>{t('week.yourTitles')}</small></span>
                <span className="t9-f"><b className="k-n">{seasons.length}</b><small>{t('week.seasonsDone')}</small></span>
                <span className="t9-f"><b className="k-n">{game.history.length}</b><small>{t('week.trophiesDecided')}</small></span>
              </div>
            </Section>
            {line.length > 0 && (
              <Section className="ln-group" title={compName(leagueId)}>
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
            {/* THE ROLL, A SEASON AT A TIME: the champion's crest and name, the
                competition as the quiet word beside it. Every row of the old
                three-column table is here. */}
            {seasons.map(s => (
              <Section key={s} className="ln-group" title={seasonLabel(s)}>
                {game.history.filter(h => h.season === s).reverse().map((h, i) => (
                  <div key={i} className={`hy9-row${h.champion === me ? ' me' : ''}`} {...club(h.champion)}>
                    <CrestT g={game} teamId={h.champion} size={24} mr={0} />
                    <b>{teamShort(game, h.champion)}</b>
                    <span className="hy9-c">{compName(h.compId)}</span>
                    <span className="hy9-chev" aria-hidden>{game.clubs[h.champion] ? '›' : ''}</span>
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
