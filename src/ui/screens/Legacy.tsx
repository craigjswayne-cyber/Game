import { useState } from 'react'
import { useStore } from '../../store'
import { dreamById, dreamNote, dreamPct, dreamState, dreamTitle, dreamsFor } from '../../game/dream'
import { fmtMoney, seasonLabel } from '../../game/model'
import { Crest, SectionTitle } from '../components'
import '../styles/s9-legacy.css'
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
import { acc } from '../accent'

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
      <div className="card" style={{ textAlign: 'center' }}>
        {/* NO CLUB, NO CREST (1.9.17): a national coach with no club job was
            headed "Director of Rugby, Bath RFC", the club the career was
            dealt from and one he has never coached */}
        <div style={{ display: 'flex', justifyContent: 'center' }}>{game.unemployed
          ? (game.natTeam ? <span style={{ fontSize: '2rem' }}><Flag code={game.natTeam} /></span> : null)
          : <Crest club={club} size={44} mr={0} />}</div>
        <h3 style={{ fontSize: '1.375rem', marginTop: 6 }}>{game.managerName}</h3>
        <div className="meta">{game.unemployed
          ? (game.natTeam ? t('profile.natHeadCoach', { nat: nationName(game.natTeam) }) : t('profile.unemployed'))
          : t('legacy.lgDirectorOf', { club: club.name })}</div>
        {/* THE CLUB'S NAME FOR ITSELF (repute.ts): an identity held for years */}
        {(() => {
          const l = game.unemployed ? null : clubRepute(game)
          return l ? <div className="meta club-repute" style={{ marginTop: 3, fontStyle: 'italic' }}>{t('arc.knownAs', { label_k: `arc.repute.${l}` })}</div> : null
        })()}
        {challenge && <div className="meta" style={{ color: 'var(--gold)', fontWeight: 700, marginTop: 3 }}>{t('legacy.lgChallenge', { title: t(challenge.title) })}</div>}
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
      {/* THE MANAGER'S OFFICE (2.0): what the career has earned, in the room */}
      {!game.unemployed && (
        <div style={{ padding: '2px 12px 4px' }}><button className="btn ghost block" onClick={() => go('office')}>{t('office.open')}</button></div>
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
          <>
            <SectionTitle sub={t(d.progress.done ? 'legacy.lgRealised' : 'legacy.lgWhatFor')}>{t('legacy.lgTheDream')}</SectionTitle>
            <div className="card" style={{ ...acc(d.progress.done ? 'var(--primary)' : 'var(--gold)') }}>
              <div style={{ fontWeight: 700, fontSize: '1rem' }}>{dreamTitle(d.def, d.ctx)}</div>
              <div style={{ height: 7, background: 'var(--border-strong)', borderRadius: 4, overflow: 'hidden', margin: '8px 0 5px' }}>
                <div style={{ width: `${dreamPct(d.progress)}%`, height: '100%', background: d.progress.done ? 'var(--primary)' : 'var(--gold-fill)' }} />
              </div>
              <div className="meta">{dreamNote(d.progress)}</div>
              {options.length > 0 && (
                <>
                  <div className="fact-label" style={{ marginTop: 10 }}>{t('legacy.lgRefocus')}</div>
                  <div className="chips" style={{ marginTop: 4 }}>
                    {options.map(dd => (
                      <button key={dd.id} className="chip" onClick={() => { refocusDream(dd.id) }}>
                        {dreamTitle(dd, ctx!)}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
            {done.length > 0 && (
              <div className="card">
                <div className="fact-label">{t('legacy.lgDreamsDone')}</div>
                {done.map(x => {
                  const def = dreamById(x.id)
                  const c = game.clubs[x.clubId]
                  if (!def) return null
                  const dctx = { clubId: x.clubId, clubName: c?.short ?? c?.name ?? x.clubId, leagueId: c?.leagueId ?? 'prem', rep: c?.rep ?? 70 }
                  return <div className="meta" key={x.id}>✓ {dreamTitle(def, dctx)}</div>
                })}
              </div>
            )}
          </>
        )
      })()}

      {/* THE ENDING, or the clock ticking towards it (career.ts, wave 3). A
          career with no last season has no third act: nothing is ever the last
          chance, and the dream can always wait until next year. */}
      {(() => {
        const v = careerVerdict(game)
        if (game.retired) {
          return (
            <div className="card" style={{ ...acc('var(--gold)') }}>
              <div className="meta" style={{ letterSpacing: 1 }}>
                {t('legacy.lgRetiredLine', { how: t(game.retired.forced ? 'legacy.lgForced' : 'legacy.lgOwnTerms'), age: game.retired.age })}
              </div>
              <h3 style={{ fontSize: '1.125rem', marginTop: 4 }}>{v.title}</h3>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, margin: '8px 0' }}>
                <b style={{ fontSize: '2.125rem', color: 'var(--gold)', lineHeight: 1 }}>{v.grade}</b>
                <span className="muted">{t('legacy.lgCareerGrade')}</span>
              </div>
              {v.lines.map((l, i) => <div key={i} className="meta" style={{ marginTop: 4 }}>{l}</div>)}
            </div>
          )
        }
        // nothing to say yet: no card at all, not an empty one (1.9.17)
        if (!clockLine(game) && !mayRetire(game)) return null
        return (
          <div className="card">
            {clockLine(game) && <div className="meta">{clockLine(game)}</div>}
            {mayRetire(game) && (
              <>
                <div className="meta" style={{ marginTop: 8 }}>
                  {t('legacy.lgIfStopped')}<b style={{ color: 'var(--gold)' }}>{v.grade}</b>{t('legacy.lgIfStoppedRest', { title: v.title.toLowerCase() })}
                </div>
                {confirmRetire ? (
                  <div className="btn-row" style={{ marginTop: 10 }}>
                    <button className="btn danger" onClick={() => { setRetireMsg(retire(game)); setConfirmRetire(false); touch() }}>
                      {t('legacy.lgYesThatIsThat')}
                    </button>
                    <button className="btn ghost" onClick={() => setConfirmRetire(false)}>{t('legacy.lgOneMore')}</button>
                  </div>
                ) : (
                  <button className="btn ghost block" style={{ marginTop: 10 }} onClick={() => setConfirmRetire(true)}>
                    {t('legacy.lgHangUp')}
                  </button>
                )}
                {retireMsg && <div className="meta sheet-log" style={{ marginTop: 8 }}>{retireMsg}</div>}
              </>
            )}
          </div>
        )
      })()}

      {/* THE GAFFER'S LEDGER IS GONE (owner, 1.5.8: "gaffers ledger doesnt add
          anything to the game so please remove"). It listed firsts - a first win
          at a ground, a first derby - and on a phone every line was truncated
          mid-sentence, so it read as twelve half-thoughts under a heading. The
          ledger ITSELF stays in the engine: season.ts still writes it and each
          first still arrives as its own piece of news when it happens, which is
          where a first belongs. What has gone is the list of them. */}

      <SectionTitle>{t('legacy.lgCareerRecord')}</SectionTitle>
      {/* THE RECORD IN FIGURES (2.0 stage 9): five big numbers, the money
          under them as two smaller ones */}
      <div className="p9 lg9-rec">
        <div className="stats9">
          <div><span className="lab9">{t('profile.matches')}</span><b className="big9">{m.m}</b></div>
          <div><span className="lab9">{t('profile.won')}</span><b className="big9 good">{m.w}</b></div>
          <div><span className="lab9">{t('profile.drawn')}</span><b className="big9">{m.d}</b></div>
          <div><span className="lab9">{t('profile.lost')}</span><b className="big9 bad">{m.l}</b></div>
          <div><span className="lab9">{t('profile.winRate')}</span><b className="big9">{winPct}%</b></div>
        </div>
        {/* a coach who has never had a club has no signings to count (1.9.17) */}
        {(!(game.unemployed && game.natTeam) || m.signings > 0) && (
          <div className="stats9 lg9-money">
            <div><span className="lab9">{t('legacy.lgSignings')}</span><b className="big9 sm">{m.signings}</b></div>
            <div><span className="lab9">{t('legacy.lgSpent')}</span><b className="big9 sm gold">{fmtMoney(m.spent)}</b></div>
          </div>
        )}
      </div>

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
          <>
            <SectionTitle sub={t('legacy.lgTheBookSub')}>{t('legacy.lgTheBook')}</SectionTitle>
            <div className="card">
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
                <div className="meta" style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid var(--border)' }}>
                  <b style={{ color: 'var(--danger)' }}>{t('legacy.lgNemesis')}</b>{nem.line}
                </div>
              )}
              {prot && <div className="meta" style={{ marginTop: 6 }}><Glyph name="academy" /> {prot}</div>}
            </div>
          </>
        )
      })()}

      {/* ACROSS THE DUGOUT (rivalcoach.ts): the coaches you have met most, as
          people, and the one who has become your rival */}
      {(() => {
        const rows = coachRows(game)
        if (!rows.length) return null
        return (
          <>
            <SectionTitle sub={t('arc.coachesSub')}>{t('arc.coachesTitle')}</SectionTitle>
            <div className="card coach-rows" style={{ padding: '6px 10px' }}>
              {rows.map(({ c, rival, club: at, idea }, i) => (
                <div key={c.id} className="dash-line" style={{ borderTop: i ? '1px solid var(--border)' : undefined, padding: '4px 0' }}>
                  <span className="dl-t" style={{ minWidth: 0 }}>
                    <b style={rival ? { color: 'var(--danger)' } : undefined}>{c.n}</b>
                    {rival && <span className="muted"> · {t('arc.rivalTag')}</span>}
                    <div className="muted" style={{ fontSize: '0.6875rem' }}>{[at || t('arc.outOfWork'), idea].filter(Boolean).join(' · ')}</div>
                  </span>
                  <b>{t('arc.wdl', { w: c.w, d: c.d, l: c.l })}</b>
                </div>
              ))}
            </div>
          </>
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
          <>
            <SectionTitle sub={t('arc.erasSub')}>{t('arc.erasTitle')}</SectionTitle>
            {list.slice(0, 6).map(({ e, live }, i) => <EraCard key={`${e.c}${e.f}${e.t}${i}`} e={e} live={live} />)}
          </>
        )
      })()}

      <SectionTitle sub={horizon(game).length === 4 ? t('legacy.lgHorizonSub') : undefined}>{t('legacy.lgHorizon')}</SectionTitle>
      <div className="card">
        {horizon(game).map((h, i, all) => (
          <div key={h.label} style={{ marginBottom: i === all.length - 1 ? 0 : 9 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8125rem' }}>
              <b>{h.label}</b>
              <span className="muted">{h.note}</span>
            </div>
            {/* the same bar the tactics screen uses, so it is night-aware already */}
            <span className="rt-bar"><i style={{ width: `${horizonPct(h)}%` }} /></span>
          </div>
        ))}
      </div>

      <SectionTitle sub={m.trophies.length ? undefined : t('legacy.lgCabinetAwaits')}>{t('legacy.lgTrophyCabinet')}</SectionTitle>
      {m.trophies.length === 0 ? (
        <div className="muted" style={{ padding: '4px 16px 12px' }}>
          {t('legacy.lgEmptyShelves')}
        </div>
      ) : (
        <div className="chips">
          {m.trophies.map((t, i) => (
            <span key={i} className="chip" style={{ borderColor: 'var(--gold)' }}>
              <Glyph name="trophy" /> <b>{compLabel(game.comps[t.compId]?.name) ?? t.compId}</b> {seasonLabel(t.season)}
            </span>
          ))}
        </div>
      )}

      {m.finishes.length > 0 && (
        <>
          <SectionTitle>{t('legacy.lgSeasonBySeason')}</SectionTitle>
          <div className="tblwrap"><table className="dtable">
            <thead><tr><th>{t('profile.colSeason')}</th><th>{t('profile.colLeague')}</th><th className="num">{t('profile.colFinish')}</th></tr></thead>
            <tbody>
              {[...m.finishes].reverse().map((f, i) => {
                // the cups won that year belong on the year's row (user:
                // "season by season... doesnt include champions cup success?").
                // They ride in the league column so Finish stays a league fact.
                const cups = m.trophies.filter(t => t.season === f.season && t.compId !== f.leagueId)
                return (
                  <tr key={i}>
                    <td>{seasonLabel(f.season)}</td>
                    {/* .name caps the cell width - the full league name used to
                        shove the Finish column half off a 412px screen (user:
                        "1st is out of screen") */}
                    <td className="name">
                      {compLabel(game.comps[f.leagueId]?.name) ?? f.leagueId}
                      {cups.map((t, j) => (
                        <div key={j} style={{ color: 'var(--gold)', fontSize: '0.6875rem', fontWeight: 700 }}>
                          <Glyph name="trophy" /> {compLabel(game.comps[t.compId]?.name) ?? t.compId}
                        </div>
                      ))}
                      {/* the annals: the season's story in a line or three (history.ts) */}
                      {annalsFor(game, f.season, f.clubId).map((line, j) => (
                        <div key={`a${j}`} className="muted" style={{ fontSize: '0.6875rem', fontWeight: 400, whiteSpace: 'normal' }}>{line}</div>
                      ))}
                    </td>
                    <td className="num" style={{ fontWeight: 700, color: won(f) ? 'var(--gold)' : undefined }}>
                      {won(f) ? t('legacy.lgChampionPos') : ord(f.pos)}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table></div>
        </>
      )}

      {(game.hof ?? []).length > 0 && (
        <>
          <SectionTitle sub={t('legacy.lgHofSub')}>{t('legacy.lgHallOfFame')}</SectionTitle>
          <div className="tblwrap"><table className="dtable">
            <thead><tr><th>{t('squad.colName')}</th><th>{t('squad.colPos')}</th><th className="num">{t('club.colApps')}</th><th className="num">{t('club.colTries')}</th><th className="num">{t('squad.colPts')}</th><th>{t('legacy.lgColRetired')}</th></tr></thead>
            <tbody>
              {(game.hof ?? []).map((h, i) => (
                <tr key={i}>
                  <td className="name">{h.name} <span className="muted">({h.club})</span></td>
                  <td>{h.pos}</td>
                  <td className="num" style={{ fontWeight: 700 }}>{h.apps}</td>
                  <td className="num">{h.tries}</td>
                  <td className="num">{h.points}</td>
                  <td>{seasonLabel(h.season)}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        </>
      )}
      <div className="spacer" />
    </>
  )
}
