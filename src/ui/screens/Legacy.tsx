import { useState } from 'react'
import { useStore } from '../../store'
import { dreamById, dreamNote, dreamPct, dreamState, dreamTitle, dreamsFor } from '../../game/dream'
import { fmtMoney, seasonLabel } from '../../game/model'
import { Crest } from '../components'
import '../styles/s9-tables.css'
import '../styles/s9-legacy.css'
import { Bar, Ring, Section, Sheet } from '../kit/index'
import { careerVerdict, clockLine, mayRetire, retire } from '../../game/career'
import { nemesis, protegeLine } from '../../game/records'
import { CHALLENGES } from '../../game/newgame'
import { horizon, horizonPct } from '../../game/legacy'
import { annalsFor } from '../../game/history'
import { ord, t, compLabel } from '../../game/i18n'
import { nationName } from '../../game/nations'
import { Flag } from '../flags'
import { Glyph } from '../glyphs'
import { clubRepute } from '../../game/repute'
import { coachRows } from '../../game/rivalcoach'
import { buildEra } from '../../game/erastory'
import type { Era } from '../../game/arcbook'
import { EraCard } from '../EraCard'

export default function Legacy() {
  const game = useStore(s => s.game)!
  const refocusDream = useStore(s => s.refocusDream)
  const touch = useStore(s => s.touch)
  const go = useStore(s => s.go)
  const [confirmRetire, setConfirmRetire] = useState(false)
  const [retireMsg, setRetireMsg] = useState<string | null>(null)
  const club = game.clubs[game.userClubId]
  const m = game.mgr
  // a title is the league's trophy, not first place: a play-off can still be lost
  const won = (f: { leagueId: string; season: number }) => m.trophies.some(x => x.compId === f.leagueId && x.season === f.season)
  const winPct = m.m ? Math.round((m.w / m.m) * 100) : 0
  const challenge = game.challenge ? CHALLENGES.find(c => c.id === game.challenge) : null

  return (
    <>
      {/* THE HEAD (2.0, as the Player page): the crest, the name, one quiet
          line, the club's name for itself; the save's stamps as they were */}
      <div className="ln lg9-head">
        <div className="lg9-top">
          {/* NO CLUB, NO CREST (1.9.17): a national coach with no club job was
              headed "Director of Rugby, Bath RFC", the club the career was
              dealt from and one he has never coached */}
          {game.unemployed
            ? (game.natTeam ? <Flag code={game.natTeam} size={32} /> : null)
            : <Crest club={club} size={40} mr={0} />}
          <div className="lg9-who">
            <h2 className="lg9-name">{game.managerName}</h2>
            <span className="lg9-line">{game.unemployed
              ? (game.natTeam ? t('profile.natHeadCoach', { nat: nationName(game.natTeam) }) : t('profile.unemployed'))
              : t('legacy.lgDirectorOf', { club: club.name })}</span>
          </div>
        </div>
        {/* THE CLUB'S NAME FOR ITSELF (repute.ts): an identity held for years */}
        {(() => {
          const l = game.unemployed ? null : clubRepute(game)
          return l ? <div className="lg9-sub club-repute">{t('arc.knownAs', { label_k: `arc.repute.${l}` })}</div> : null
        })()}
        {challenge && <div className="lg9-sub gold">{t('legacy.lgChallenge', { title: t(challenge.title) })}</div>}
        {/* the save's stamps (v1.1.0): visible, not shaming - a licensed start
            and a Charter save both still count, and the badge says how the
            record was built (docs/monetisation-spec.md). The 🔧 edited stamp
            went with the In-Game Editor (removed v1.1.3, never sold). */}
        {(game.licensed || game.uncapped) && (
          <div className="meta" style={{ marginTop: 3 }}>
            {game.licensed && <span title={t('till.stampLicensed')}><Glyph name="academy" /> </span>}
            {game.uncapped && <span title={t('till.stampCharter')}><Glyph name="pen" /> </span>}
            <span className="muted" style={{ fontSize: '0.75rem' }}>
              {[game.licensed && t('till.stampLicensed'), game.uncapped && t('till.stampCharter')].filter(Boolean).join(' · ')}
            </span>
          </div>
        )}
      </div>
      <Sheet className="lg9 ln" data-lg9>
      {/* THE MANAGER'S OFFICE (2.0): what the career has earned, in the room */}
      {!game.unemployed && (
        <button type="button" className="lg9-door" onClick={() => go('office')}><b>{t('office.open')}</b><span aria-hidden>›</span></button>
      )}

      {(() => {
        const d = dreamState(game)
        if (!d) return null
        // v1.1.5: a REALISED dream invites a refocus - any dream this club
        // could declare, not yet achieved, not the one just done. An
        // unrealised dream shows no picker and is reset by nothing.
        const club = !game.unemployed ? game.clubs[game.userClubId] : null
        const ctx = club ? { clubId: club.id, clubName: club.short ?? club.name, leagueId: club.leagueId, rep: club.rep } : null
        const options = d.progress.done && ctx
          ? dreamsFor(ctx).filter(dd => dd.id !== game.dream!.id && !(game.dreamsDone ?? []).some(x => x.id === dd.id))
          : []
        const done = (game.dreamsDone ?? []).filter(x => x.id !== game.dream!.id)
        return (
          <Section className="ln-group lg9-dream" title={t('legacy.lgTheDream')} right={t(d.progress.done ? 'legacy.lgRealised' : 'legacy.lgWhatFor')}>
            <b className={`lg9-dream-t${d.progress.done ? ' done' : ''}`}>{dreamTitle(d.def, d.ctx)}</b>
            <Bar value={dreamPct(d.progress)} tone={d.progress.done ? 'action' : 'gold'} title={dreamNote(d.progress)} />
            <div className="lg9-note">{dreamNote(d.progress)}</div>
            {options.length > 0 && (
              <>
                <div className="lg9-label">{t('legacy.lgRefocus')}</div>
                <div className="chips lg9-chips">
                  {options.map(dd => (
                    <button key={dd.id} className="chip" onClick={() => { refocusDream(dd.id) }}>
                      {dreamTitle(dd, ctx!)}
                    </button>
                  ))}
                </div>
              </>
            )}
            {done.length > 0 && (
              <>
                <div className="lg9-label">{t('legacy.lgDreamsDone')}</div>
                {done.map(x => {
                  const def = dreamById(x.id)
                  const c = game.clubs[x.clubId]
                  if (!def) return null
                  const dctx = { clubId: x.clubId, clubName: c?.short ?? c?.name ?? x.clubId, leagueId: c?.leagueId ?? 'prem', rep: c?.rep ?? 70 }
                  return <div className="lg9-note" key={x.id}>✓ {dreamTitle(def, dctx)}</div>
                })}
              </>
            )}
          </Section>
        )
      })()}

      {/* THE ENDING, or the clock ticking towards it (career.ts, wave 3). A
          career with no last season has no third act: nothing is ever the last
          chance, and the dream can always wait until next year. */}
      {(() => {
        const v = careerVerdict(game)
        if (game.retired) {
          return (
            <Section className="ln-group lg9-end" title={t('legacy.lgRetiredLine', { how: t(game.retired.forced ? 'legacy.lgForced' : 'legacy.lgOwnTerms'), age: game.retired.age })}>
              <b className="lg9-h">{v.title}</b>
              <div className="lg9-grade"><b className="k-n">{v.grade}</b><span>{t('legacy.lgCareerGrade')}</span></div>
              {v.lines.map((l, i) => <div key={i} className="lg9-note">{l}</div>)}
            </Section>
          )
        }
        // nothing to say yet: no section at all, not an empty one (1.9.17)
        if (!clockLine(game) && !mayRetire(game)) return null
        return (
          <Section className="lg9-end">
            {clockLine(game) && <div className="lg9-note">{clockLine(game)}</div>}
            {mayRetire(game) && (
              <>
                <div className="lg9-note">
                  {t('legacy.lgIfStopped')}<b className="gold">{v.grade}</b>{t('legacy.lgIfStoppedRest', { title: v.title.toLowerCase() })}
                </div>
                {confirmRetire ? (
                  <div className="lg9-pair">
                    <button className="btn danger lg9-btn" onClick={() => { setRetireMsg(retire(game)); setConfirmRetire(false); touch() }}>
                      {t('legacy.lgYesThatIsThat')}
                    </button>
                    <button className="btn ghost lg9-btn quiet" onClick={() => setConfirmRetire(false)}>{t('legacy.lgOneMore')}</button>
                  </div>
                ) : (
                  <button className="btn ghost lg9-btn quiet block" onClick={() => setConfirmRetire(true)}>
                    {t('legacy.lgHangUp')}
                  </button>
                )}
                {retireMsg && <div className="lg9-note sheet-log">{retireMsg}</div>}
              </>
            )}
          </Section>
        )
      })()}

      {/* THE GAFFER'S LEDGER IS GONE (owner, 1.5.8: "gaffers ledger doesnt add
          anything to the game so please remove"). It listed firsts - a first win
          at a ground, a first derby - and on a phone every line was truncated
          mid-sentence, so it read as twelve half-thoughts under a heading. The
          ledger ITSELF stays in the engine: season.ts still writes it and each
          first still arrives as its own piece of news when it happens, which is
          where a first belongs. What has gone is the list of them. */}

      {/* THE RECORD IN FIGURES: the win share as a ring beside the four
          counts, the money under them */}
      <Section className="ln-group lg9-rec" title={t('legacy.lgCareerRecord')}>
        <div className="lg9-lead">
          <Ring pct={winPct / 100} centre={`${winPct}%`} label={t('profile.winRate')} tone="action" size={64} />
          <div className="lg9-figs">
            <span className="t9-f"><b className="k-n">{m.m}</b><small>{t('profile.matches')}</small></span>
            <span className="t9-f"><b className="k-n">{m.w}</b><small>{t('profile.won')}</small></span>
            <span className="t9-f"><b className="k-n">{m.d}</b><small>{t('profile.drawn')}</small></span>
            <span className={`t9-f${m.l > m.w ? ' danger' : ''}`}><b className="k-n">{m.l}</b><small>{t('profile.lost')}</small></span>
          </div>
        </div>
        {/* a coach who has never had a club has no signings to count (1.9.17) */}
        {(!(game.unemployed && game.natTeam) || m.signings > 0) && (
          <div className="lg9-figs lg9-money">
            <span className="t9-f"><b className="k-n">{m.signings}</b><small>{t('legacy.lgSignings')}</small></span>
            <span className="t9-f gold"><b className="k-n">{fmtMoney(m.spent)}</b><small>{t('legacy.lgSpent')}</small></span>
          </div>
        )}
      </Section>

      {/* WHAT YOU ARE CHASING (C4).
          The audit's read was that this screen is an obituary: every number on it
          is something that has already happened, so there is nothing on it to play
          towards. The marks were already in the engine and already celebrated -
          your 250th win arrives with a salute - but nothing anywhere had ever
          mentioned that a 250th win was a thing, so the salute was a surprise
          rather than an arrival. Same numbers, shown before they land. */}
      {/* WHAT THE CAREER LEAVES BEHIND (records.ts, wave 5): marks to beat, the
          men you made who play elsewhere now, and the club that has your
          number. Two of the three are pure lenses over state that already
          existed, which is why an old save gets its whole history for free. */}
      {(() => {
        const e = game.era
        const nem = nemesis(game)
        const prot = protegeLine(game)
        if (!e?.biggestWin && !nem && !prot) return null
        return (
          <Section className="ln-group lg9-book" title={t('legacy.lgTheBook')}>
              {e?.biggestWin && (
                <div className="dash-line">
                  <span className="dl-t">{t('legacy.lgBiggestWin')}</span>
                  <b>{e.biggestWin.us}-{e.biggestWin.them}</b>
                  <span className="muted">{t('legacy.lgVs', { club: game.clubs[e.biggestWin.oppId]?.short ?? e.biggestWin.oppId })}</span>
                </div>
              )}
              {e?.worstLoss && (
                <div className="dash-line">
                  <span className="dl-t">{t('legacy.lgHeaviestDefeat')}</span>
                  <b>{e.worstLoss.us}-{e.worstLoss.them}</b>
                  <span className="muted">{t('legacy.lgVs', { club: game.clubs[e.worstLoss.oppId]?.short ?? e.worstLoss.oppId })}</span>
                </div>
              )}
              {e?.longestUnbeaten && e.longestUnbeaten.n > 1 && (
                <div className="dash-line">
                  <span className="dl-t">{t('legacy.lgLongestUnbeaten')}</span>
                  <b>{e.longestUnbeaten.n}</b>
                  <span className="muted">{t('legacy.lgMatchesWord')}</span>
                </div>
              )}
              {e?.recordSigning && (
                <div className="dash-line">
                  <span className="dl-t">{t('legacy.lgRecordSigning')}</span>
                  <b>{fmtMoney(e.recordSigning.fee)}</b>
                  <span className="muted">{game.players[e.recordSigning.playerId]?.name ?? ''}</span>
                </div>
              )}
              {nem && (
                <div className="lg9-note lg9-nem">
                  <b className="danger">{t('legacy.lgNemesis')}</b>{nem.line}
                </div>
              )}
              {prot && <div className="lg9-note"><Glyph name="academy" /> {prot}</div>}
          </Section>
        )
      })()}

      {/* ACROSS THE DUGOUT (rivalcoach.ts): the coaches you have met most, as
          people, and the one who has become your rival */}
      {(() => {
        const rows = coachRows(game)
        if (!rows.length) return null
        return (
          <Section className="ln-group coach-rows lg9-coaches" title={t('arc.coachesTitle')}>
              {rows.map(({ c, rival, club: at, idea }) => (
                <div key={c.id} className="dash-line lg9-coach">
                  <span className="dl-t">
                    <b className={rival ? 'danger' : undefined}>{c.n}</b>
                    {rival && <span className="lg9-q"> · {t('arc.rivalTag')}</span>}
                    <small>{[at || t('arc.outOfWork'), idea].filter(Boolean).join(' · ')}</small>
                  </span>
                  <b className="k-n">{t('arc.wdl', { w: c.w, d: c.d, l: c.l })}</b>
                </div>
              ))}
          </Section>
        )
      })()}

      {/* THE STORY OF EACH ERA (erastory.ts): told when a job ends and every
          fifth season, newest first, with this one so far at the top; each
          read as what it built and where it turned (EraCard, turning.ts) */}
      {(() => {
        const now = game.arc?.cur && game.arc.cur.c === game.userClubId && !game.unemployed ? buildEra(game, '5') : null
        const past = [...(game.arc?.eras ?? [])].reverse().filter(e => !(now && e.c === now.c && e.f === now.f))
        const list: { e: Era; live: boolean }[] = [...(now && now.m > 0 ? [{ e: now, live: true }] : []), ...past.map(e => ({ e, live: false }))]
        if (!list.length) return null
        return (
          <Section className="ln-group lg9-eras" title={t('arc.erasTitle')}>
            {list.slice(0, 6).map(({ e, live }, i) => <EraCard key={`${e.c}${e.f}${e.t}${i}`} e={e} live={live} />)}
          </Section>
        )
      })()}

      <Section className="ln-group lg9-hz" title={t('legacy.lgHorizon')}>
        {horizon(game).map(h => (
          <div key={h.label} className="lg9-goal">
            <div className="lg9-goal-t"><b>{h.label}</b><span>{h.note}</span></div>
            <Bar value={horizonPct(h)} tone="gold" title={h.note} />
          </div>
        ))}
      </Section>

      <Section className="ln-group lg9-cab" title={t('legacy.lgTrophyCabinet')} right={m.trophies.length ? String(m.trophies.length) : undefined}>
        {m.trophies.length === 0 ? (
          <div className="lg9-note">{t('legacy.lgEmptyShelves')}</div>
        ) : m.trophies.map((t, i) => (
          <div key={i} className="lg9-cup">
            <Glyph name="trophy" />
            <b>{compLabel(game.comps[t.compId]?.name) ?? t.compId}</b>
            <span>{seasonLabel(t.season)}</span>
          </div>
        ))}
      </Section>

      {m.finishes.length > 0 && (
        <Section className="ln-group" title={t('legacy.lgSeasonBySeason')}>
          <div className="tblwrap lg9-tbl"><table className="dtable" style={{ tableLayout: 'fixed', width: '100%' }}>
            <colgroup><col style={{ width: '20%' }} /><col /><col style={{ width: '19%' }} /></colgroup>
            <thead><tr><th>{t('profile.colSeason')}</th><th>{t('profile.colLeague')}</th><th className="num">{t('profile.colFinish')}</th></tr></thead>
            <tbody>
              {[...m.finishes].reverse().map((f, i) => {
                // the cups won that year belong on the year's row (user:
                // "season by season... doesnt include champions cup success?").
                // They ride in the league column so Finish stays a league fact.
                const cups = m.trophies.filter(t => t.season === f.season && t.compId !== f.leagueId)
                return (
                  <tr key={i}>
                    <td className="muted">{seasonLabel(f.season)}</td>
                    {/* .name caps the cell width - the full league name used to
                        shove the Finish column half off a 412px screen (user:
                        "1st is out of screen") */}
                    <td className="name">
                      {compLabel(game.comps[f.leagueId]?.name) ?? f.leagueId}
                      {cups.map((t, j) => (
                        <div key={j} className="lg9-cupline">
                          <Glyph name="trophy" /> {compLabel(game.comps[t.compId]?.name) ?? t.compId}
                        </div>
                      ))}
                      {/* the annals: the season's story in a line or three (history.ts) */}
                      {annalsFor(game, f.season, f.clubId).map((line, j) => (
                        <div key={`a${j}`} className="lg9-annal">{line}</div>
                      ))}
                    </td>
                    <td className={`num lg9-fin${won(f) ? ' gold' : ''}`}>
                      {won(f) ? t('legacy.lgChampionPos') : ord(f.pos)}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table></div>
        </Section>
      )}

      {(game.hof ?? []).length > 0 && (
        <Section className="ln-group" title={t('legacy.lgHallOfFame')}>
          <div className="tblwrap lg9-tbl lg9-hof"><table className="dtable" style={{ tableLayout: 'fixed', width: '100%' }}>
            <colgroup><col /><col style={{ width: '11%' }} /><col style={{ width: '13%' }} /><col style={{ width: '13%' }} /><col style={{ width: '13%' }} /><col style={{ width: '19%' }} /></colgroup>
            <thead><tr><th>{t('squad.colName')}</th><th>{t('squad.colPos')}</th><th className="num">{t('club.colApps')}</th><th className="num">{t('club.colTries')}</th><th className="num">{t('squad.colPts')}</th><th>{t('legacy.lgColRetired')}</th></tr></thead>
            <tbody>
              {(game.hof ?? []).map((h, i) => (
                <tr key={i}>
                  <td className="name"><b>{h.name}</b><small>{h.club}</small></td>
                  <td className="muted">{h.pos}</td>
                  <td className="num lg9-apps">{h.apps}</td>
                  <td className="num">{h.tries}</td>
                  <td className="num">{h.points}</td>
                  <td className="muted">{seasonLabel(h.season)}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        </Section>
      )}
      </Sheet>
      <div className="spacer" />
    </>
  )
}
