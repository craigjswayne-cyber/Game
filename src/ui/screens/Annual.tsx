import { useStore } from '../../store'
import { seasonLabel } from '../../game/model'
import { SectionTitle } from '../components'
import { t, compLabel } from '../../game/i18n'
import { nationName } from '../../game/nations'
import { Glyph } from '../glyphs'
import { acc } from '../accent'

const NATION_CODE = /^[A-Z]{3}$/

/**
 * The Annual: the forced page between seasons (user: "when a season is
 * complete - there should be a forced page that says 'ready for a new
 * season?' Records of the last season should be backed up").
 *
 * The rollover has already done the backing up by the time this renders - the
 * honours are in the Roll of Honour, the campaign is in the Annals, the record
 * books have their new lines - so the page's job is to SAY so, show the year's
 * champions, and hold the door until the manager walks through it. The stamp
 * (game.annual) is set by the rollover and cleared only by the button below,
 * so Continue cannot wander into August by accident.
 */
export default function Annual({ season: past }: { season?: number } = {}) {
  const game = useStore(s => s.game)!
  const back = useStore(s => s.back)
  const touch = useStore(s => s.touch)
  // A PAST SEASON, READ ONLY (2.0: a book taken from the office's shelf): its page as it
  // was, and the one door out is Back, which leaves the between-seasons stamp alone
  const season = past ?? game.annual?.season ?? game.season - 1
  const honours = game.history.filter(h => h.season === season)
  // A COMPETITION BY ITS NAME, EVEN AFTER ROLLOVER (QA, 1.9.15). The season's
  // competitions are rebuilt before the Annual is read, so a Test series or a
  // tour no longer in state.comps printed its code ("PNC", "LIONS") and a
  // nation champion its three letters ("JPN").
  const compTitle = (id: string): string => {
    const c = game.comps[id]
    if (c) return compLabel(c.name)
    if (id === 'lions' || id === 'w:lions') return nationName('LIO')
    const k = 'compName.' + id.replace(':', '_')
    const s = t(k)
    return s === k ? id.toUpperCase() : s
  }
  const myPots = game.mgr.trophies.filter(t => t.season === season)
  const label = seasonLabel(season)

  return (
    <>
      <SectionTitle sub={t('week.annualSub')}>
        {t('week.annualTitle', { label })}
      </SectionTitle>
      {(game.licensed || game.uncapped) && (
        <div className="muted" style={{ padding: '0 16px 4px', fontSize: '0.8125rem' }}>
          {game.licensed && <><Glyph name="academy" /> </>}{game.uncapped && <><Glyph name="pen" /> </>}
          {[game.licensed && t('till.stampLicensed'), game.uncapped && t('till.stampCharter')].filter(Boolean).join(' · ')}
        </div>
      )}
      <div className="card" style={{ ...acc('var(--gold)') }}>
        <div className="meta" style={{ fontSize: '0.8125rem' }}>
          {myPots.length > 0
            ? t('week.annualSilver', { n: myPots.length === 1 ? t('week.annualOneTrophy') : t('week.annualNTrophies', { n: myPots.length }) })
            : t('week.annualNoSilver')}
          {' '}{t('week.annualRest')}
        </div>
      </div>

      {honours.length > 0 && (
        <>
          <SectionTitle sub={t('week.annualRollSub')}>{t('week.annualRoll', { label })}</SectionTitle>
          <div className="card" style={{ padding: '6px 12px' }}>
            {honours.map((h, i) => (
              <div key={i} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '4px 0', borderTop: i ? '1px solid var(--border)' : undefined }}>
                <span className="meta">{compTitle(h.compId)}</span>
                <b style={{ fontSize: '0.8125rem', color: (game.clubs[h.champion]?.id ?? h.champion) === game.userClubId ? 'var(--info)' : undefined }}>
                  {game.clubs[h.champion]?.name ?? (NATION_CODE.test(h.champion) ? nationName(h.champion) : h.champion)}
                </b>
              </div>
            ))}
          </div>
        </>
      )}

      <div style={{ padding: '14px 14px 0' }}>
        {past != null ? (
          <button className="btn ghost block" onClick={back}>{t('common.backLabel')}</button>
        ) : <button className="btn gold block" onClick={() => {
          // the one door out: clear the stamp and pop back onto the new
          // season's Monday, which landOnNextWeek left underneath this page
          game.annual = undefined
          touch()
          back()
        }}>
          {/* a review opened weeks into the season (a 1.9.20 save that carried
              the stamp, QA 6 Dec 2026) goes back to it, not "start" it */}
          {t(game.week > 1 ? 'week.annualBack' : 'week.annualStart', { label: seasonLabel(game.season) })}
        </button>}
      </div>
      <div className="spacer" />
    </>
  )
}
