import { useStore } from '../../store'
import { fmtMoney, seasonLabel } from '../../game/model'
import { Crest, SectionTitle } from '../components'
import { ord, t, compLabel } from '../../game/i18n'
import { Glyph } from '../glyphs'
import { seasonTurn } from '../../game/turning'
import { acc } from '../accent'
import { CountUp } from '../CountUp'
import type { ReactNode } from 'react'

/** How far each cup run went. The review is written into the save at the
 *  rollover in English (rollover.ts), so it is put into words here: a French
 *  season review said "semi-final exit" beside "Coupe continentale". */
const CUP_RESULT: Record<string, string> = {
  'Pool stages': 'legacy.srCupPool', 'playoff barrage': 'legacy.srCupBAR', 'last-16 exit': 'legacy.srCupR16',
  'quarter-final exit': 'legacy.srCupQF', 'semi-final exit': 'legacy.srCupSF', 'Runners-up': 'legacy.srCupF',
  CHAMPIONS: 'legacy.srChampions',
}
const cupResult = (s: string): string => CUP_RESULT[s] ? t(CUP_RESULT[s]) : s

/** The annual: last season on one page - the league, the cups, the
 *  stars, the money and the board's mood. */
export default function SeasonReview() {
  const game = useStore(s => s.game)!
  const { back } = useStore.getState()
  const r = game.review
  if (!r) {
    return (
      <div className="title-screen">
        <div>{t('legacy.srNoSeason')}</div>
        <button className="btn gold" style={{ marginTop: 16, minHeight: 44 }} onClick={back}>{t('legacy.srBack')}</button>
      </div>
    )
  }
  const club = game.clubs[game.userClubId]
  const headline = r.trophies.length
    ? t('legacy.srHeadTrophies', { list: r.trophies.map(n => compLabel(n)).join(' · ') })
    : r.league.pos === 1 ? t('legacy.srHeadLeaders')
    : r.league.predicted && r.league.pos < r.league.predicted ? t('legacy.srHeadAbove')
    : r.league.predicted && r.league.pos > r.league.predicted ? t('legacy.srHeadBelow')
    : t('legacy.srHeadLedger')
  const row = (label: string, value: ReactNode, strong = false) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', borderBottom: '1px solid var(--border)', fontSize: '0.8125rem' }}>
      <span style={{ color: 'var(--text-secondary)' }}>{label}</span>
      <b style={strong ? { color: 'var(--info)' } : undefined}>{value}</b>
    </div>
  )
  return (
    <>
      {/* ONE MASTHEAD (1.8.4 Phase 7). This screen carried its own header and
          its own scrolling main inside the app's, so the review opened under
          two back arrows and two title bars. The app's masthead wears the
          title now (App.tsx) and this is just the page. */}
        {/* THE SEASON CARD (C4).
            The review is nine sections long and reads beautifully on the sofa,
            which is not the same thing as being showable. This is the year in one
            screenshot: club, finish, record, the man who scored the most, and the
            trophy if there is one. It exists because the thing a manager actually
            wants to send somebody is a picture, and a nine-section page is not one.
            Deliberately no share button: the browser's own screenshot is a better
            share sheet than anything a PWA can offer, and a button that opens a
            half-working native dialog is worse than no button. */}
        <div className="season-card">
          <div className="sc-top">
            <Crest club={club} size={30} mr={8} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <b>{r.clubName}</b>
              <div className="sc-sub">{seasonLabel(r.season)}</div>
            </div>
            <div className="sc-pos">
              {r.league.pos > 0 ? ord(r.league.pos) : '-'}
              <span>{t(r.league.pos === 1 ? 'legacy.srChampions' : 'legacy.srInLeague')}</span>
            </div>
          </div>
          <div className="sc-row">
            {/* the year's record counts up as the card opens (stage 8) */}
            <span><b><CountUp value={r.overall.w} from={0} align="center" /></b>{t('common.w')}</span>
            <span><b><CountUp value={r.overall.d} from={0} align="center" /></b>{t('common.d')}</span>
            <span><b><CountUp value={r.overall.l} from={0} align="center" /></b>{t('common.l')}</span>
            <span className="sc-pct"><b><CountUp value={r.overall.m ? Math.round((r.overall.w / r.overall.m) * 100) : 0} from={0} align="center" format={v => `${v}%`} /></b>{t('legacy.srWon')}</span>
          </div>
          {(r.topTries || r.topPoints) && (
            <div className="sc-star">
              {r.topTries ? t('legacy.srTries', { name: r.topTries.name, n: r.topTries.val }) : ''}
              {r.topTries && r.topPoints ? ' · ' : ''}
              {r.topPoints ? t('legacy.srPoints', { name: r.topPoints.name, n: r.topPoints.val }) : ''}
            </div>
          )}
          {r.trophies.length > 0 && (
            <div className="sc-cup"><Glyph name="trophy" /> {r.trophies.map(n => compLabel(n)).join(' · ')}</div>
          )}
        </div>

        {/* the verdict on its own: a card holding only a heading left an empty
            strip under it (UI sweep, 1.9.15) */}
        <h3 className="center" style={{ fontSize: '1.125rem', margin: '10px 16px' }}>{headline}</h3>

        {/* THE TURNING POINT (1.8.4, turning.ts): at most one a season, and
            only when something changed the club. A plain title or cup is the
            headline already; the final that turned is not */}
        {(() => {
          const cid = game.mgr.finishes.find(f => f.season === r.season)?.clubId ?? game.userClubId
          const tp = seasonTurn(game, cid, r.season)
          if (!tp || tp.why === 'title' || tp.why === 'cup') return null
          return (
            <div className="card season-turn">
              <div className="fact-label">{t('tp.season')}</div>
              <div className="meta" style={{ marginTop: 3 }}>{t(tp.k, tp.v)}</div>
            </div>
          )
        })()}

        {r.dream && (
          <>
            <SectionTitle sub={t('legacy.srDreamSub')}>{t('legacy.lgTheDream')}</SectionTitle>
            <div className="card" style={{ ...acc(r.dream.done ? 'var(--primary)' : 'var(--gold)') }}>
              <div style={{ fontWeight: 700, fontSize: '0.9375rem' }}>{r.dream.titleK ? t(r.dream.titleK, r.dream.titleV) : r.dream.title}</div>
              <div style={{ height: 7, background: 'var(--border-strong)', borderRadius: 4, overflow: 'hidden', margin: '8px 0 5px' }}>
                <div style={{ width: `${Math.min(100, Math.round((r.dream.at / Math.max(1, r.dream.goal)) * 100))}%`, height: '100%', background: r.dream.done ? 'var(--primary)' : 'var(--gold-fill)' }} />
              </div>
              <div className="meta">
                {/* The keys when the review has them, the English it was written
                    in when it does not: a review kept from an older build is
                    still a review, and a key that is not there renders its own
                    name, which is the ugliest failure on the screen. */}
                {(() => {
                  const note = r.dream.noteK ? t(r.dream.noteK, r.dream.noteV) : r.dream.note
                  return r.dream.done ? t('legacy.srDreamDone')
                    : r.dream.moved != null && r.dream.moved > 0 ? t('legacy.srDreamCloser', { note })
                    : r.dream.moved != null ? t('legacy.srDreamNoCloser', { note })
                    : note
                })()}
              </div>
            </div>
          </>
        )}

        <SectionTitle sub={compLabel(r.league.name)}>{t('legacy.srTheLeague')}</SectionTitle>
        <div className="card">
          {row(t('legacy.srFinished'), r.league.pos > 0 ? ord(r.league.pos) : '-', true)}
          {r.league.predicted ? row(t('legacy.srPunditsSaid'), ord(r.league.predicted)) : null}
          {row(t('legacy.srLeagueRecord'), t('legacy.srRecordVal', { w: r.league.w, d: r.league.d, l: r.league.l }))}
          {r.overall.bestWin ? row(t('legacy.srBestWin'), r.overall.bestWin) : null}
        </div>

        {r.cups.length > 0 && (
          <>
            <SectionTitle sub={t('legacy.srCupsSub')}>{t('legacy.srTheCups')}</SectionTitle>
            <div className="card">
              {r.cups.map(c => row(compLabel(c.comp), cupResult(c.result), c.result.includes('CHAMPIONS')))}
            </div>
          </>
        )}

        <SectionTitle sub={t('legacy.srStarsSub')}>{t('legacy.srTheStars')}</SectionTitle>
        <div className="card">
          {r.bestAvg ? row(t('legacy.srPotY'), t('legacy.srPotYVal', { name: r.bestAvg.name, avg: r.bestAvg.val.toFixed(2) }), true) : null}
          {r.topPoints ? row(t('legacy.srTopPoints'), t('legacy.srNameVal', { name: r.topPoints.name, n: r.topPoints.val })) : null}
          {r.topTries ? row(t('legacy.srTopTries'), t('legacy.srNameVal', { name: r.topTries.name, n: r.topTries.val })) : null}
          {r.tryOfSeason ? row(t('legacy.srTryOfSeason'), t('legacy.srTryVal', { name: r.tryOfSeason.name, min: r.tryOfSeason.min, opp: r.tryOfSeason.opp })) : null}
        </div>

        <SectionTitle sub={t('legacy.srBusinessSub')}>{t('legacy.srTheBusiness')}</SectionTitle>
        <div className="card">
          {row(t('legacy.srSeasonFinances'), <>{r.balanceDelta >= 0 ? '+' : '−'}<CountUp value={Math.abs(r.balanceDelta)} from={0} format={fmtMoney} /></>, r.balanceDelta >= 0)}
          {row(t('legacy.srBoardAtFullTime'), `${Math.round(r.confidence)}%`)}
        </div>

        {(game.annals ?? []).length > 1 && (
          <>
            <SectionTitle sub={t('legacy.srAnnalsSub')}>{t('legacy.srTheAnnals')}</SectionTitle>
            <div className="tblwrap"><table className="dtable">
              <thead><tr><th>{t('profile.colSeason')}</th><th>{t('player.colClub')}</th><th className="num">{t('legacy.srColPos')}</th><th className="num">{t('legacy.srColRecord')}</th><th>{t('legacy.srColHonours')}</th></tr></thead>
              <tbody>
                {[...(game.annals ?? [])].reverse().map(a => (
                  <tr key={a.season}>
                    <td>{seasonLabel(a.season)}</td>
                    <td>{a.clubName}</td>
                    <td className="num" style={a.league.pos === 1 ? { color: 'var(--info)', fontWeight: 700 } : undefined}>
                      {a.league.pos > 0 ? ord(a.league.pos) : '-'}
                    </td>
                    <td className="num">{a.overall.w}-{a.overall.d}-{a.overall.l}</td>
                    <td>{a.trophies.length > 0 && <><span style={{ color: 'var(--gold)' }}><Glyph name="trophy" /></span> {a.trophies.length > 1 ? `×${a.trophies.length}` : compLabel(a.trophies[0])}</>}</td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          </>
        )}

        {(game.potyRoll ?? []).length > 0 && (
          <>
            <SectionTitle sub={t('legacy.srRollSub')}>{t('legacy.srRollTitle')}</SectionTitle>
            <div className="tblwrap"><table className="dtable">
              <thead><tr><th>{t('profile.colSeason')}</th><th>{t('legacy.srColWinner')}</th><th>{t('player.colClub')}</th></tr></thead>
              <tbody>
                {[...(game.potyRoll ?? [])].reverse().map(w => {
                  const mine = game.players[w.playerId]?.clubId === game.userClubId
                  return (
                    <tr key={w.season}>
                      <td>{seasonLabel(w.season)}</td>
                      <td style={mine ? { color: 'var(--info)', fontWeight: 700 } : undefined}>{w.name}</td>
                      <td>{w.clubName}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table></div>
          </>
        )}

        <button className="btn gold block" style={{ marginTop: 12, fontSize: '0.9375rem', minHeight: 44 }} onClick={back}>
          {t('legacy.srFileAway')}
        </button>
        <div className="spacer" />
    </>
  )
}
