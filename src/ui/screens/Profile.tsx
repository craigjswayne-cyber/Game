import { AdSlot } from '../AdSlot'
import { useState } from 'react'
import { useStore } from '../../store'
import { careerTable, decisionText, mgrReputation, seasonLabel, squadTrust, trustFactor, trustWord, type GameState } from '../../game/model'
import { standing, standingWord } from '../../game/authority'
import { CHALLENGES } from '../../game/newgame'
import { nationName } from '../../game/nations'
import { Flag } from '../flags'
import { SectionTitle } from '../components'
import { supportCount } from '../../game/monetise'
import { t, compLabel } from '../../game/i18n'
import { Glyph } from '../glyphs'
import { mgrTraits, traitLine, trendLines } from '../../game/repute'
import { ambitionState, ambitionsOf } from '../../game/ambitions'
import { dreamNote, dreamTitle } from '../../game/dream'
import { acc } from '../accent'

/** Coaching badge tiers, earned through reputation. */
export function badgeOf(rep: number): { name: string; icon: string; color: string; next: string | null; at: number | null } {
  if (rep >= 85) return { name: t('profile.badgePlatinum'), icon: 'badge', color: 'var(--info)', next: null, at: null }
  if (rep >= 70) return { name: t('profile.badgeGold'), icon: 'badge', color: 'var(--gold)', next: t('profile.nextPlatinum'), at: 85 }
  if (rep >= 55) return { name: t('profile.badgeSilver'), icon: 'badge', color: 'var(--text-secondary)', next: t('profile.nextGold'), at: 70 }
  return { name: t('profile.badgeBronze'), icon: 'badge', color: 'color-mix(in srgb, var(--prop-tee-edge) 65%, var(--text-primary))', next: t('profile.nextSilver'), at: 55 }
}

interface Speciality {
  id: string
  name: string
  icon: string
  desc: string
  earned: (g: GameState) => boolean
  hint: string
}

/**
 * TEN GAMES BEFORE ANY OF THEM (owner, v1.1.17: "you shouldnt earn coaching
 * specialities before 10 games - with them being harder to get").
 *
 * Several of these read the WORLD rather than the manager's record - `manman`
 * takes the squad's average morale, `youth` counts academy men with an
 * appearance to their name - and the world is already there when he arrives.
 * Checked before writing this: no club in the game starts above the old
 * thresholds, so none of them fired on day one. What was missing is a floor
 * that says so on purpose rather than by luck, and holds when the world drifts
 * or a club is added.
 *
 * So one gate over all of them - the manager's own match count - and the
 * cheapest thresholds raised, because "harder to get" is the second half of
 * the ask and a gate alone would only delay the same rewards to game eleven.
 */
export const SPEC_MIN_GAMES = 10

export const SPECIALITIES: Speciality[] = [
  {
    id: 'youth', name: 'profile.specYouth', icon: 'paddock',
    desc: 'profile.specYouthDesc',
    earned: g => Object.values(g.players).filter(p =>
      p.clubId === g.userClubId && p.youth && (p.stats.apps > 0 || careerTable(p).some(c => c.apps > 0))).length >= 5,
    hint: 'profile.specYouthHint',
  },
  {
    id: 'dealer', name: 'profile.specDealer', icon: 'handshake',
    desc: 'profile.specDealerDesc',
    earned: g => g.mgr.signings >= 12,
    hint: 'profile.specDealerHint',
  },
  {
    id: 'tactician', name: 'profile.specTactician', icon: 'tactics',
    desc: 'profile.specTacticianDesc',
    earned: g => g.mgr.m >= 30 && g.mgr.w / Math.max(1, g.mgr.m) >= 0.62,
    hint: 'profile.specTacticianHint',
  },
  {
    id: 'winner', name: 'profile.specWinner', icon: 'trophy',
    desc: 'profile.specWinnerDesc',
    earned: g => g.mgr.trophies.length >= 2,
    hint: 'profile.specWinnerHint',
  },
  {
    id: 'euro', name: 'profile.specEuro', icon: 'crown',
    desc: 'profile.specEuroDesc',
    earned: g => g.mgr.trophies.some(t => t.compId === 'cc'),
    hint: 'profile.specEuroHint',
  },
  {
    id: 'manman', name: 'profile.specManman', icon: 'team',
    desc: 'profile.specManmanDesc',
    earned: g => {
      const squad = g.clubs[g.userClubId]?.players.map(id => g.players[id]).filter(Boolean) ?? []
      return squad.length > 0 && squad.reduce((s, p) => s + p!.morale, 0) / squad.length >= 7.8
    },
    hint: 'profile.specManmanHint',
  },
  {
    id: 'survivor', name: 'profile.specSurvivor', icon: 'shield',
    desc: 'profile.specSurvivorDesc',
    earned: g => g.mgr.finishes.length >= 3,
    hint: 'profile.specSurvivorHint',
  },
  {
    id: 'miracle', name: 'profile.specMiracle', icon: 'trait',
    desc: 'profile.specMiracleDesc',
    earned: g => g.mgr.trophies.some(t => {
      const club = g.clubs[g.userClubId]
      return club && club.rep < 80 && t.compId === club.leagueId
    }),
    hint: 'profile.specMiracleHint',
  },
]

export default function Profile() {
  const game = useStore(s => s.game)!
  const go = useStore(s => s.go)
  const { resign, answerNatOffer, answerNatKeep, resignNat } = useStore.getState()
  const [confirmResign, setConfirmResign] = useState(false)
  const [confirmNatResign, setConfirmNatResign] = useState(false)
  const [natAccepting, setNatAccepting] = useState(false)
  const rep = mgrReputation(game)
  const trust = squadTrust(game)
  const badge = badgeOf(rep)
  const club = game.clubs[game.userClubId]
  const m = game.mgr
  const winPct = m.m ? Math.round((m.w / m.m) * 100) : 0

  return (
    <>
      <div className="card" style={{ textAlign: 'center' }}>
        <div style={{ fontSize: '2.75rem', lineHeight: 1, color: badge.color }}><Glyph name={badge.icon} /></div>
        <h3 style={{ fontSize: '1.125rem', marginTop: 6 }}>{game.managerName}</h3>
        <div className="meta">{game.unemployed ? (game.natTeam ? t('profile.natHeadCoach', { nat: nationName(game.natTeam) }) : t('profile.unemployed')) : t('profile.directorOfRugby', { club: club.name })}</div>
        <div style={{ marginTop: 8, fontFamily: 'var(--cond)', fontWeight: 700, letterSpacing: 1, color: badge.color, textTransform: 'uppercase' }}>
          {badge.name}
        </div>
        <div style={{ margin: '8px 30px 2px' }}>
          {/* from 20, not 30: an unproven manager now starts on 22 and the old
              floor drew him a negative bar */}
          <div style={{ height: 8, background: 'var(--border-strong)', borderRadius: 4, overflow: 'hidden' }}>
            <div style={{ width: `${Math.max(0, Math.min(100, Math.round(((rep - 20) / 75) * 100)))}%`, height: '100%', background: badge.color }} />
          </div>
          <div className="meta" style={{ marginTop: 4 }}>
            {t('profile.reputationLine', { rep, next: badge.next ? t('profile.moreToBadge', { n: badge.at! - rep, badge: badge.next }) : t('profile.theSummit') })}
          </div>
          {/* Trust has to be visible or it is just a hidden coefficient - the
              same mistake the analyst's read made before it paid out. */}
          <div style={{ height: 8, background: 'var(--border-strong)', borderRadius: 4, overflow: 'hidden', marginTop: 8 }}>
            <div style={{ width: `${Math.round(trust)}%`, height: '100%', background: trust >= 68 ? 'var(--text-positive)' : trust >= 40 ? 'var(--gold)' : 'var(--danger)' }} />
          </div>
          <div className="meta" style={{ marginTop: 4 }}>
            {t('profile.dressingRoomLine', { n: Math.round(trust), word: trustWord(trust) })}
          </div>
          <div className="meta" style={{ marginTop: 2, fontSize: '0.6875rem' }}>
            {t('profile.teamTalkWorth', { pct: Math.round(trustFactor(game) * standing(game).talk * 100) })}
          </div>
          {(() => {
            // THE AUTHORITY LINE (pillar 1): the room compares your name to its
            // own, and the screen says so out loud rather than taxing quietly
            const a = standing(game)
            if (game.unemployed) return null
            return (
              <div className="meta" style={{ marginTop: 6, fontSize: '0.6875rem', color: a.bite > 0.35 ? 'var(--text-negative)' : undefined }}>
                {t('profile.squadStanding', { profile: a.profile, rep: a.rep, word: standingWord(a) })}
                {a.bite > 0.05 && t('profile.drillLonger', { pct: Math.round((1 - a.familiarity) * 100) })}
              </div>
            )
          })()}
        </div>
      </div>

      {/* WHAT THEY SAY ABOUT YOU (repute.ts): read from what the career has
          actually done, never chosen, and never a number */}
      {(() => {
        const traits = mgrTraits(game)
        // and which way the name is moving (mgrTrends): at most two lines
        const trends = trendLines(game)
        if (!traits.length && !trends.length) return null
        return (
          <div className="card mgr-traits">
            <div className="fact-label">{t('arc.knownFor')}</div>
            {traits.length > 0 && <div className="meta">{traits.map(tr => { const l = traitLine(tr); return t(l.k, l.v) }).join(' ')}</div>}
            {trends.map(x => <div key={x.k} className="meta mgr-trend" style={{ marginTop: 4, fontStyle: 'italic' }}>{t(x.k, { trait_k: x.trait_k })}</div>)}
          </div>
        )
      })()}
      {/* THE AMBITIONS (ambitions.ts): named at the start, one to three, each
          with how far along it is and the milestones already passed */}
      {(() => {
        const list = ambitionsOf(game).map(a => ({ a, s: ambitionState(game, a) })).filter(x => x.s)
        if (!list.length) return null
        return (
          <>
            <SectionTitle sub={t('arc.ambSub')}>{t('arc.ambTitle')}</SectionTitle>
            <div className="card mgr-ambitions">
              {list.map(({ a, s }, i) => (
                <div key={a.id} style={{ marginTop: i ? 9 : 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: '0.8125rem' }}>
                    <b>{dreamTitle(s!.def, s!.ctx)}</b>
                    <span className="muted">{s!.pct}%</span>
                  </div>
                  <span className="rt-bar"><i style={{ width: `${s!.pct}%` }} /></span>
                  <div className="meta" style={{ fontSize: '0.6875rem' }}>
                    {dreamNote(s!.p)}
                    {(a.log ?? []).map(x => ` · ${t('arc.ambMark', { pct: x.p, season: seasonLabel(x.s) })}`).join('')}
                  </div>
                </div>
              ))}
            </div>
          </>
        )
      })()}
      {game.natOffer && (
        <div className="card" style={{ ...acc('var(--gold)') }}>
          <h3 style={{ fontSize: '1rem' }}>{t('profile.natOffer', { nat: nationName(game.natOffer.nat) })}</h3>
          <div className="meta">{t('profile.natOfferBody')}</div>
          <div className="meta" style={{ fontStyle: 'italic' }}>{t('arc.profile.national')}</div>
          {/* v1.1.5 (owner): taking the national side asks about the club job
              - keep both, or clear the desk and go all-in on country. An
              unemployed manager has no desk to keep, so the question is
              skipped rather than asked emptily. */}
          {!natAccepting ? (
            <div className="btn-row" style={{ marginTop: 10 }}>
              <button className="btn ghost" onClick={() => answerNatOffer(false)}>{t('profile.decline')}</button>
              <button className="btn gold" style={{ flex: 1.4 }} onClick={() => {
                if (game.unemployed) answerNatOffer(true)
                else setNatAccepting(true)
              }}>{t('profile.acceptJob')}</button>
            </div>
          ) : (
            <>
              <div className="meta" style={{ marginTop: 8, fontWeight: 700 }}>{t('profile.natKeepClubQ', { club: club.short })}</div>
              <div className="btn-row" style={{ marginTop: 8 }}>
                <button className="btn danger" onClick={() => { setNatAccepting(false); answerNatOffer(true, false) }}>
                  {t('profile.natResignClub')}
                </button>
                <button className="btn gold" style={{ flex: 1.3 }} onClick={() => { setNatAccepting(false); answerNatOffer(true, true) }}>
                  {t('profile.natKeepBoth')}
                </button>
              </div>
            </>
          )}
        </div>
      )}
      {/* THE BOUGHT APPOINTMENT'S ONE QUESTION (v1.1.12). The International
          Stage installs the job outright now - it is not an offer and cannot
          expire - so all that stands here is the club decision, and it stands
          until it is answered rather than for three weeks. */}
      {/* AND ONLY WHILE THE JOB IS ACTUALLY HELD. The card asks whether you
          carry on at the club now that you coach a country; without natTeam
          there is no country, and the owner's screenshot showed exactly that -
          "still showing this even though im not England coach". save.ts clears
          a stale ask on load; this is the second lock, so a future path that
          drops the tenure without clearing the ask cannot put the question
          back on the screen. */}
      {game.natKeepAsk && game.natTeam && !game.unemployed && club && (
        <div className="card" style={{ ...acc('var(--text-positive)') }}>
          <h3 style={{ fontSize: '1rem' }}>{t('profile.natKeepAskTitle', { nat: nationName(game.natKeepAsk) })}</h3>
          <div className="meta">{t('profile.natKeepAskBody', { nat: nationName(game.natKeepAsk), club: club.short })}</div>
          <div className="btn-row" style={{ marginTop: 10 }}>
            <button className="btn danger" onClick={() => answerNatKeep(false)}>{t('profile.natResignClub')}</button>
            <button className="btn gold" style={{ flex: 1.3 }} onClick={() => answerNatKeep(true)}>{t('profile.natKeepBoth')}</button>
          </div>
        </div>
      )}
      {game.natTeam && (
        <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="row-ico"><Glyph name="nations" /></span>
          <div style={{ flex: 1 }}>
            <h3 style={{ fontSize: '0.875rem' }}><Flag code={game.natTeam} /> {t('profile.natHeadCoach', { nat: nationName(game.natTeam) })}</h3>
            <div className="meta">
              {t('profile.testWeeksYours')}
              {game.natConfidence != null && (
                <>{t('profile.unionConfidence')}<b>{Math.round(game.natConfidence)}%</b></>
              )}
            </div>
          </div>
          {confirmNatResign
            ? <button className="btn danger" style={{ fontSize: '0.75rem' }} onClick={() => { resignNat(); setConfirmNatResign(false) }}>{t('profile.confirm')}</button>
            : <button className="btn ghost" style={{ fontSize: '0.75rem', color: 'var(--text-negative)' }} onClick={() => setConfirmNatResign(true)}>{t('profile.stepDown')}</button>}
        </div>
      )}
      {/* the international record outlives the job (user: "your international
          record still stays on your profile") - every tenure, closed or
          current, stays on the CV for good */}
      {((game.natHistory ?? []).length > 0 || (game.natTeam && game.natRecord)) && (
        <div className="card" style={{ ...acc('var(--text-positive)') }}>
          <h3 style={{ fontSize: '1rem' }}>{t('profile.intlRecord')}</h3>
          {(game.natHistory ?? []).map((ten, i) => (
            <div key={i} className="meta" style={{ padding: '3px 0' }}>
              <Flag code={ten.nat} /> <b>{nationName(ten.nat)}</b> · {t(ten.m === 1 ? 'profile.testLineOne' : 'profile.testLine', { m: ten.m, w: ten.w, d: ten.d, l: ten.l })}
              {/* the era, where the tenure kept one (1.9.14) */}
              {ten.best ? <> · {t('natera.histBest', { n: ten.best })}</> : null}
              {ten.debuts ? <> · {t('natera.histCaps', { n: ten.debuts })}</> : null}
            </div>
          ))}
          {game.natTeam && game.natRecord && (
            <div className="meta" style={{ padding: '3px 0' }}>
              <Flag code={game.natTeam} /> <b>{nationName(game.natTeam)}</b> · {t(game.natRecord.m === 1 ? 'profile.testLineOne' : 'profile.testLine', { m: game.natRecord.m, w: game.natRecord.w, d: game.natRecord.d, l: game.natRecord.l })} <span className="muted">{t('profile.current')}</span>
            </div>
          )}
        </div>
      )}
      {(game.challengesDone ?? []).length > 0 && (
        <div className="card" style={{ ...acc('var(--gold)') }}>
          <h3 style={{ fontSize: '1rem' }}>{t('profile.challengesConquered')}</h3>
          {(game.challengesDone ?? []).map(id => (
            <div key={id} className="meta" style={{ padding: '3px 0', fontWeight: 700 }}>
              {t(CHALLENGES.find(c => c.id === id)?.title ?? id)}
            </div>
          ))}
        </div>
      )}
      {game.challenge && (
        <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="row-ico"><Glyph name="target" /></span>
          <div>
            <h3 style={{ fontSize: '0.875rem' }}>{t(CHALLENGES.find(c => c.id === game.challenge)?.title ?? game.challenge)}</h3>
            <div className="meta">{t('profile.challengeLive')}</div>
          </div>
        </div>
      )}
      <SectionTitle>{t('profile.careerRecord')}</SectionTitle>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', padding: '0 14px' }}>
        <span className="chip">{t('profile.matches')} <b>{m.m}</b></span>
        <span className="chip">{t('profile.won')} <b>{m.w}</b></span>
        <span className="chip">{t('profile.drawn')} <b>{m.d}</b></span>
        <span className="chip">{t('profile.lost')} <b>{m.l}</b></span>
        <span className="chip">{t('profile.winRate')} <b>{winPct}%</b></span>
        {/* Signings is gone at the user's request: it counted a number nothing
            else in the game reads, on the row that is meant to be your record. */}
        {(m.moms ?? 0) > 0 && <span className="chip">{t('profile.managerOfMonth')} <b>×{m.moms}</b></span>}
      </div>
      {!game.unemployed && (
        <div style={{ padding: '8px 14px 0' }}>
          <div className="fact-label">{t('profile.boardConfidence')}</div>
          <div style={{ height: 9, background: 'var(--border-strong)', borderRadius: 5, overflow: 'hidden', marginTop: 4 }}>
            <div style={{
              width: `${club.boardConfidence}%`, height: '100%',
              background: club.boardConfidence > 55 ? 'var(--primary)' : club.boardConfidence > 25 ? 'var(--gold-fill)' : 'var(--danger)',
            }} />
          </div>
        </div>
      )}

      {/* THE SUPPORTERS CLUB (v1.2.3). Support the game buys nothing - that is
          the entire point of it - so until now the only acknowledgement was a
          line in the store that scrolled away. The owner asked for somewhere
          it stays: "on the manager profile a little section that has a crown
          emoji with PHASE supporters club - X donations. Thank you!"

          supportCount() reads rm-tips, which is a browser counter rather than
          save state: the receipt is consumed the instant it lands, so there is
          nothing else to count. It follows that clearing the browser forgets
          it, and that is the honest trade - the alternative is an entitlement,
          and an entitlement on a tip jar is a thing that can be withheld.

          Absent at zero. A card thanking you for nothing is worse than no card,
          and it would read as an advert on the one screen that is about you. */}
      {supportCount() > 0 && (
        <div className="card supporters-club">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="row-ico"><Glyph name="crown" /></span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <h3 style={{ fontSize: '0.875rem' }}>{t('profile.supportersClub')}</h3>
              <div className="meta">{t('profile.supportersCount', { n: supportCount() })}</div>
            </div>
          </div>
          <div className="meta" style={{ marginTop: 6, color: 'var(--gold)' }}>{t('profile.supportersThanks')}</div>
        </div>
      )}

      <SectionTitle sub={t('profile.specialitiesSub')}>{t('profile.specialities')}</SectionTitle>
      <div className="spec-grid">
        {SPECIALITIES.map(s => {
          // the gate is here rather than inside each `earned`, so there is one
          // rule to read and no way to add a tenth speciality that forgets it
          const has = game.mgr.m >= SPEC_MIN_GAMES && s.earned(game)
          return (
            <div key={s.id} className={`spec-tile${has ? ' on' : ''}`}>
              <span className="ico"><Glyph name={s.icon} /></span>
              <b>{t(s.name)}</b>
              <span className="d">{t(has ? s.desc : s.hint)}</span>
            </div>
          )
        })}
      </div>

      {(game.decisions?.length ?? 0) > 0 && <>
        <SectionTitle sub={t('profile.decisionsSub')}>{t('profile.decisions')}</SectionTitle>
        <div className="card" style={{ padding: '6px 10px' }}>
          {game.decisions!.slice(0, 12).map((d, i) => (
            <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'center', padding: '3px 0', borderTop: i ? '1px solid var(--border)' : undefined }}>
              <span className="muted" style={{ fontFamily: 'var(--cond)', fontSize: '0.6875rem', width: 70, flexShrink: 0, whiteSpace: 'nowrap' }}>
                {seasonLabel(d.season)} w{d.week}
              </span>
              {/* A FIXED COLUMN FOR THE MARKER (owner: "on the decisions bit
                  of the management - the arrows are out of alignment"). The
                  span had no width, and the three glyphs do not share one:
                  the bullet is roughly half the advance of a triangle, so a
                  run of good, bad and neutral calls started its text at three
                  different x positions. Width plus centring makes the marker a
                  column rather than a character, and the size is pinned so the
                  triangles stop riding above the 11.5px line beside them. */}
              <span style={{ flexShrink: 0, width: 13, textAlign: 'center', fontSize: '0.6875rem', lineHeight: '13px', color: d.good === true ? 'var(--text-positive)' : d.good === false ? 'var(--text-negative)' : 'var(--border-strong)', fontWeight: 700 }}>
                {d.good === true ? '▲' : d.good === false ? '▼' : '•'}
              </span>
              <span className="meta" style={{ fontSize: '0.75rem' }}>{decisionText(d)}</span>
            </div>
          ))}
        </div>
      </>}

      <SectionTitle>{t('profile.trophyCabinet')}</SectionTitle>
      {m.trophies.length === 0
        ? <div className="meta" style={{ padding: '0 16px 8px' }}>{t('profile.bareShelves')}</div>
        : (
          <div className="tblwrap"><table className="dtable"><tbody>
            {m.trophies.map((t, i) => (
              <tr key={i}>
                <td style={{ color: 'var(--gold)' }}><Glyph name="trophy" /></td>
                <td className="name">{potName(game, t.compId)}</td>
                <td className="num">{seasonLabel(t.season)}</td>
              </tr>
            ))}
          </tbody></table></div>
        )}

      <SectionTitle>{t('profile.seasonBySeason')}</SectionTitle>
      {m.finishes.length === 0
        ? <div className="meta" style={{ padding: '0 16px 8px' }}>{t('profile.firstSeason')}</div>
        : (
          <div className="tblwrap"><table className="dtable">
            <thead><tr><th>{t('profile.colSeason')}</th><th>{t('profile.colLeague')}</th><th className="num">{t('profile.colFinish')}</th></tr></thead>
            <tbody>
              {[...m.finishes].reverse().map((f, i) => (
                <tr key={i}>
                  <td>{seasonLabel(f.season)}</td>
                  <td className="name">{compLabel(game.comps[f.leagueId]?.name) ?? f.leagueId}</td>
                  <td className="num" style={{ fontWeight: 700 }}>{f.pos}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}

      <div className="btn-row" style={{ marginTop: 12 }}>
        <button className="btn ghost" onClick={() => go('saves')}>{t('profile.saveLoad')}</button>
        <button className="btn ghost" onClick={() => go('legacy')}>{t('profile.fullLegacy')}</button>
        {!game.unemployed && (
          confirmResign
            ? <button className="btn danger" onClick={() => resign()}>{t('profile.confirmWalkAway')}</button>
            : <button className="btn ghost" style={{ color: 'var(--text-negative)' }} onClick={() => setConfirmResign(true)}>{t('profile.resign')}</button>
        )}
      </div>
      <AdSlot place="profile-foot" />
      <div className="spacer" />
    </>
  )
}

/** A trophy by its competition's name, even when that competition is not in
 *  this season's list (1.9.16): a tour or a World Championship won two years
 *  ago read "lions" or "wc" in the cabinet. The Annual's rule (Annual.tsx). */
function potName(game: GameState, id: string): string {
  const c = game.comps[id]
  if (c) return compLabel(c.name) ?? id
  if (id === 'lions' || id === 'w:lions') return nationName('LIO')
  const k = 'compName.' + id.replace(':', '_')
  const s = t(k)
  return s === k ? id.toUpperCase() : s
}
