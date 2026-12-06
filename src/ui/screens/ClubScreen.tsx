import { hasSupporter } from '../../game/monetise'
import { useState } from 'react'
import { useVisitState } from '../visitState'
import { useStore } from '../../store'
import { CHEM_SLOTS, careerRows, chemKey, chemTier, fmtMoney, grudgeReason, POS_ORDER, seasonLabel } from '../../game/model'
import '../styles/s9-common.css'
import '../styles/s9-club.css'
import { Crest, FormPill, Nat, PosBadge, SectionTitle, Stars } from '../components'
import { Disc } from '../Disc'
import { nationName } from '../../game/nations'
import { squadValue, starPlayerIds } from '../../game/analysis'
import { activeFeuds, reconcileChance, reconcileFeud } from '../../game/gossip'
import { mulberry32 } from '../../game/rng'
import { knowledge, seenValue, shownCa } from '../../game/scout'
import { dialLine, philosophyOf } from '../../game/philosophy'
import { identityOf } from '../../game/identity'
import { t, localeTag, compLabel, getLang } from '../../game/i18n'
import { boardRequests } from '../../game/boardroom'
import { chairWish } from '../../game/chairman'
import { askTheBoard, requestWages } from '../../game/season'
import { archetypeOf } from '../../game/oppcoach'
import { reportAccuracy } from '../../game/oppreport'
import { formTrend } from '../../game/formtraits'
import { Glyph, FanFace } from '../glyphs'
import { buildEra } from '../../game/erastory'
import { EraCard } from '../EraCard'
import { rowNav, rowNavTr } from '../rowNav'
import { surname } from '../../game/surname'

export default function ClubScreen({ clubId }: { clubId: string }) {
  const game = useStore(s => s.game)!
  const go = useStore(s => s.go)
  // three pages rather than one long scroll (user: fit it into clean screens)
  // SOMEBODY ELSE'S CLUB OPENS ON THEIR SQUAD (owner, v1.1.17: "any time a
  // clubs name is featured anywhere in the game... you should be able to click
  // it and be taken through to their squad"). Your own club opens on The Club,
  // because that page is about you - the dressing room, the feuds, the ground.
  // Tapping a rival's name is a scouting question, and the answer is his men.
  const [boardMsg, setBoardMsg] = useState<{ id: string; text: string } | null>(null)
  const [ctab, setCtab] = useVisitState<'club' | 'squad' | 'story'>('ctab',
    clubId === game.userClubId ? 'club' : 'squad')
  const [sqTab, setSqTab] = useVisitState<'first' | 'acad'>('sqTab', 'first')
  const touch = useStore(s => s.touch)
  const [riftMsg, setRiftMsg] = useState<string | null>(null)
  const club = game.clubs[clubId]
  if (!club) return null
  const league = game.comps[club.leagueId]
  const players = club.players.map(id => game.players[id]).filter(Boolean)
    .sort((a, b) => POS_ORDER.indexOf(a.pos) - POS_ORDER.indexOf(b.pos) || (shownCa(game, b) ?? -1) - (shownCa(game, a) ?? -1))
  const honours = game.history.filter(h => h.champion === clubId)

  return (
    <>
      <div className="tab-bar seg9">
        <button className={ctab === 'club' ? 'active' : ''} onClick={() => setCtab('club')}>{t('club.tabClub')}</button>
        <button className={ctab === 'squad' ? 'active' : ''} onClick={() => setCtab('squad')}>{t('club.tabSquad')}</button>
        <button className={ctab === 'story' ? 'active' : ''} onClick={() => setCtab('story')}>{t('club.tabHistory')}</button>
      </div>
      {ctab === 'club' && <div className="card cl9-head">
        {/* THE CLUB AT A GLANCE (2.0 stage 9): the crest with the kit disc
            under its corner, the name, three figures; every other line about
            the club one tap away */}
        <div className="cl9-id">
          <span className="crest9"><Crest club={club} size={52} mr={0} /><Disc club={club} size={22} /></span>
          <div className="cl9-name">
            <h3>{club.name}</h3>
            <div className="meta">{compLabel(league?.name) ?? ''}</div>
          </div>
        </div>
        <div className="stats9 cl9-stats">
          <div><span className="lab9">{t('club.reputation')}</span><b className="big9">{club.rep}</b></div>
          <div><span className="lab9">{t('club.squad')}</span><b className="big9">{players.length}</b></div>
          <div><span className="lab9">{t('club.squadValue')}</span><b className="big9 gold">{fmtMoney(squadValue(game, club.id))}</b></div>
        </div>
        <details className="d9 cl9-more">
        <summary className="more9">{t('club.more9')}</summary>
        <div className="meta">{t('club.cityLine', { city: club.city, country: nationName(club.country), league: compLabel(league?.name) ?? '' })}</div>
        <div className="meta">{t('club.stadiumLine', { stadium: club.stadium, capacity: club.capacity.toLocaleString(localeTag()) })}</div>
        <div className="meta">{t('club.headCoach', { name: club.id === game.userClubId ? game.managerName : club.coach ?? t('club.vacant') })}</div>
        {/* what the club is becoming, read from how it is run (identity.ts) */}
        {club.id === game.userClubId && !game.unemployed && (() => {
          const ls = identityOf(game).labels
          return (
            <div className="meta">
              {t('identity.line')} <b>{ls.length ? ls.map(l => t(`identity.label.${l}`)).join(' · ') : t('identity.none')}</b>
            </div>
          )
        })()}
        {/* F23: how this dugout wants the game played. Yours is not listed here
            because yours is the four sliders on the tactics screen. */}
        {(() => {
          const ph = philosophyOf(club)
          if (!ph || club.id === game.userClubId) return null
          return (
            <div className="meta">
              <Glyph name="tactics" /> {t(ph.name)}{reportAccuracy(game, club.id) >= 0.55 && <span className="muted"> ({dialLine(club.tactic)})</span>}
            </div>
          )
        })()}
        {/* the dugout's character (pillar 2): countering is a system you can
            plan against, not a hidden tax - so the scouting says who reads
            whom before you pick a game plan */}
        {/* HOW HE COACHES, AND HIS EXACT DIALS, ARE SCOUTING (1.8.4). This
            page printed both for any club at any time, while the opposition
            report keeps the coach back below an accuracy of 0.55 and fuzzes
            the dials: the club page was a free copy of the scouting the
            analyst is paid for. The style's name is public; the rest is the
            report's, at the report's own threshold. */}
        {club.id !== game.userClubId && reportAccuracy(game, club.id) >= 0.55 && (() => {
          const arch = archetypeOf(club.id, club.rep)
          const word = t(arch === 'analyst' ? 'club.archAnalystDesc'
            : arch === 'reactive' ? 'club.archTinkererDesc' : 'club.archBelieverDesc')
          return (
            <div className="meta">
              <Glyph name="trait" /> <b>{t(arch === 'analyst' ? 'club.archAnalyst' : arch === 'reactive' ? 'club.archTinkerer' : 'club.archBeliever')}</b>: {word}
            </div>
          )
        })()}
        {(() => {
          const honours = game.history.filter(h => h.champion === club.id)
          if (!honours.length) return null
          const byComp: Record<string, number[]> = {}
          for (const h of honours) (byComp[h.compId] ??= []).push(h.season)
          return (
            <div style={{ marginTop: 8 }}>
              <div className="fact-label">{t('club.honoursBoard')}</div>
              {Object.entries(byComp).map(([compId, years]) => (
                <div key={compId} className="meta">
                  {compLabel(game.comps[compId]?.name) ?? compId} × {years.length} <span className="muted">({years.map(seasonLabel).join(', ')})</span>
                </div>
              ))}
            </div>
          )
        })()}
        <div className="badge-row cl9-chips">
          {club.id === game.userClubId && (() => {
            const m = game.fanMood ?? 60
            const word = t(m >= 80 ? 'club.fanBouncing' : m >= 62 ? 'club.fanBehind' : m >= 45 ? 'club.fanWatching' : m >= 30 ? 'club.fanRestless' : 'club.fanMutinous')
            return <span className="chip" style={{ color: m >= 62 ? 'var(--text-positive)' : m <= 30 ? 'var(--text-negative)' : undefined }}>{t('club.fans')} <FanFace mood={m} label={word} /> <b>{word}</b></span>
          })()}
          {club.id !== game.userClubId && (() => {
            const rec = game.vsBook?.[club.id]
            if (!rec || rec.w + rec.d + rec.l === 0) return null
            return <>
              <span className="chip">{t('club.yourRecord')} <b style={{ color: rec.w > rec.l ? 'var(--text-positive)' : rec.w < rec.l ? 'var(--text-negative)' : undefined }}>{t('club.record', { w: rec.w, d: rec.d, l: rec.l })}</b></span>
              {Math.abs(rec.run ?? 0) >= 3 && (
                <span className="chip" style={{ color: (rec.run ?? 0) > 0 ? 'var(--text-positive)' : 'var(--text-negative)' }}>
                  {(rec.run ?? 0) > 0 ? t('club.wonLast', { n: rec.run ?? 0 }) : t('club.lostLast', { n: -(rec.run ?? 0) })}
                </span>
              )}
            </>
          })()}
          {players[0] && (() => {
            const stars = starPlayerIds(game, club.id)
            const star = players.find(p => stars.has(p.id))
            return star ? <span className="chip">{t('club.star')} <b>{star.name}</b></span> : null
          })()}
        </div>
        </details>
      </div>}
      {/* THE MANAGER'S OFFICE (2.0): the room the career fills, one door from the club page */}
      {ctab === 'club' && club.id === game.userClubId && !game.unemployed && (
        <div style={{ padding: '2px 12px 4px' }}><button className="btn ghost block" onClick={() => go('office')}>{t('office.open')}</button></div>
      )}
      {/* ---- the History tab is never blank ----
          Everything on this page was conditional on something a new career does
          not have yet: no trophies, nobody near 100 appearances, no record gate,
          no derby ledger. Three `return null`s in a row and the tab rendered
          literally nothing (user: "history page on Newcastle is blank
          currently"). This card always has something true to say, and it names
          what will fill the rest of the page in. */}
      {ctab === 'story' && (() => {
        // the career's record, unless the era card below gives this job's own
        // (two records for one club on one page would disagree)
        const rec = club.id === game.userClubId && !(game.arc?.cur?.c === club.id && game.arc.cur.m > 0) ? game.mgr : null
        const seasons = game.history.filter(h => h.champion === club.id).length
        const capped = players.filter(p => (p.caps ?? 0) > 0).length
        return (
          <>
            <SectionTitle sub={t(club.id === game.userClubId ? 'club.yourEra' : 'club.recordBook')}>{t('club.storySoFar')}</SectionTitle>
            <div className="card">
              <div className="meta" style={{ padding: '2px 0' }}>
                {t('club.storyStadium', { stadium: club.stadium, city: club.city, capacity: club.capacity.toLocaleString(localeTag()) })}
              </div>
              <div className="meta" style={{ padding: '2px 0' }}>
                {t('club.storyLeague', { league: compLabel(league?.name) ?? t('club.noLeague'), rep: club.rep })}
              </div>
              {capped > 0 && (
                <div className="meta" style={{ padding: '2px 0' }}>
                  {t(capped === 1 ? 'club.cappedOne' : 'club.cappedMany', { n: capped })}
                </div>
              )}
              {rec && (
                <div className="meta" style={{ padding: '2px 0' }}>
                  {t(rec.m === 1 ? 'club.mgrRecordOne' : 'club.mgrRecord', { name: game.managerName, m: rec.m, w: rec.w, d: rec.d, l: rec.l })}
                  {rec.trophies.length ? t(rec.trophies.length === 1 ? 'club.mgrTrophyOne' : 'club.mgrTrophies', { n: rec.trophies.length }) : ''}
                </div>
              )}
              <div className="meta" style={{ padding: '2px 0' }}>
                {seasons ? t(seasons === 1 ? 'club.titleWon' : 'club.titlesWon', { n: seasons }) : t('club.noSilverware')}
              </div>
              <div className="meta" style={{ marginTop: 6, color: 'var(--text-muted)' }}>
                {t('club.legendsNote')}
              </div>
            </div>
          </>
        )
      })()}
      {/* WHAT YOU HAVE BUILT HERE (1.8.4): the era in progress, as the Legacy
          screen tells it (EraCard, turning.ts) */}
      {ctab === 'story' && club.id === game.userClubId && !game.unemployed && game.arc?.cur?.c === club.id && (() => {
        const e = buildEra(game, '5')
        return e && e.m > 0 ? <EraCard e={e} live /> : null
      })()}
      {ctab === 'story' && (() => {
        // record book: retired legends + serving players with 100+ apps here
        const serving = players
          .map(p => {
            const past = careerRows(p).filter(c => c.clubId === club.id)
              .reduce((t, c) => ({ apps: t.apps + c.apps, tries: t.tries + c.tries, pts: t.pts + c.points }), { apps: 0, tries: 0, pts: 0 })
            return { name: `${p.name} *`, apps: past.apps + p.stats.apps, tries: past.tries + p.stats.tries, pts: past.pts + p.stats.points }
          })
          .filter(x => x.apps >= 100)
        const book = [...(club.legends ?? []), ...serving].sort((a, b) => b.apps - a.apps).slice(0, 10)
        if (!book.length) return null
        return (
          <>
            <SectionTitle sub={t('club.clubLegendsSub')}>{t('club.clubLegends')}</SectionTitle>
            <div className="tblwrap"><table className="dtable">
              <thead><tr><th>{t('squad.colName')}</th><th className="num">{t('club.colApps')}</th><th className="num">{t('club.colTries')}</th><th className="num">{t('squad.colPts')}</th></tr></thead>
              <tbody>
                {book.map((l, i) => (
                  <tr key={i}>
                    <td className="name">{l.name}</td>
                    <td className="num" style={{ fontWeight: 700 }}>{l.apps}</td>
                    <td className="num">{l.tries}</td>
                    <td className="num">{l.pts}</td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          </>
        )
      })()}
      {ctab === 'story' && honours.length > 0 && (
        <>
          <SectionTitle>{t('club.honoursEra')}</SectionTitle>
          <div className="chips">
            {honours.map((h, i) => (
              <span key={i} className="chip"><Glyph name="trophy" /> {compLabel(game.comps[h.compId]?.name) ?? h.compId} {seasonLabel(h.season)}</span>
            ))}
          </div>
        </>
      )}
      {/* ---- THE BOARDROOM (owner, v1.8.3) ----
          "In the club section there needs to be a board request section."
          Four doors that were scattered across three screens, or did not
          exist: time, money, a building, and the backroom budget. Every one
          shows its odds BEFORE you knock, because a refusal you could not
          have seen coming reads as a dice roll, and every one of them costs
          something if you knock on a door the board just shut. */}
      {ctab === 'club' && club.id === game.userClubId && (() => {
        const asks = boardRequests(game)
        return (
          <>
            {/* THE BOARD, ALL IN ONE PLACE (owner, 27 Sep 2026: "the board
                should be in club information on the hub menu"). Its confidence
                in you used to sit on Finances, a screen away from the doors
                you knock on. */}
            <div className="p9 bd9-conf">
              <div className="p9-sec">
                <div className="bd9-row">
                  <div className="bd9-fig">
                    <span className="lab9">{t('finances.boardConfidence')}</span>
                    <b className={`big9${club.boardConfidence > 60 ? ' good' : club.boardConfidence > 30 ? ' gold' : ' bad'}`}>{Math.round(club.boardConfidence)}%</b>
                  </div>
                  <div className="bd9-word">
                    {t(club.boardConfidence > 75 ? 'finances.boardDelighted'
                      : club.boardConfidence > 50 ? 'finances.boardSatisfied'
                      : club.boardConfidence > 30 ? 'finances.boardExpectsBetter'
                      : 'finances.boardImpatient')}
                  </div>
                </div>
                <div className="bd9-bar"><i className={club.boardConfidence > 60 ? 'good' : club.boardConfidence > 30 ? 'gold' : 'bad'} style={{ width: `${club.boardConfidence}%` }} /></div>
              </div>
              {/* THE CHAIRMAN'S WISH (chairman.ts): the one thing the man in the
                  chair wants this season, judged in May */}
              {(() => {
                const wish = chairWish(game)
                return wish ? <div className="p9-sec meta bd9-wish">{t('arc.chairWish', { wish_k: `arc.wish.${wish}` })}</div> : null
              })()}
            </div>
            <SectionTitle sub={t('board.roomSub')}>{t('board.room')}</SectionTitle>
            <div className="p9 bd9-asks">
              {asks.map(a => (
                <div key={a.id} className="bd9-ask">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <div style={{ minWidth: 0 }}>
                      <h3 style={{ fontSize: '0.875rem', margin: 0 }}>{t(`board.ask_${a.id}`)}</h3>
                      <div className="meta" style={{ fontSize: '0.6875rem' }}>{t(`board.askDesc_${a.id}`)}</div>
                      {/* THE CASE IS NOT SHOWN UNTIL YOU HAVE ASKED (owner,
                          v1.7.0: "the yellow text 'asking on very little'
                          shouldn't show before you've clicked the button").
                          It was there so a refusal could never be a surprise,
                          and the cost of that was four lines of gold telling
                          you what would happen before anything had. Knocking
                          on the door is the interesting part; the reading of
                          the room can wait until you have.

                          The BLOCKED line is different and stays put. It is
                          the only thing explaining why an ask has no button
                          at all, and a card that offers nothing and says
                          nothing is a card that looks broken. */}
                      {!a.possible && (
                        <div className="meta" style={{ fontSize: '0.6875rem', fontWeight: 700 }}>{a.blocked}</div>
                      )}
                      {a.possible && boardMsg?.id === a.id && (
                        <div className="meta" style={{ fontSize: '0.6875rem', fontWeight: 700, color: 'var(--gold)' }}>{a.caseFor}</div>
                      )}
                    </div>
                    {/* 44px MINIMUM, and it had to be said out loud here. The
                        Infrastructure page's Ask button carries two lines -
                        the level and the cost - so it clears the floor on its
                        content alone; this one is a single word and came out
                        83x28. geosweep caught it at all four phone
                        geometries. A tap target is a number, not a look. */}
                    {a.possible && (
                      <button className="btn gold" style={{ padding: '5px 10px', fontSize: '0.75rem', minHeight: 44, flexShrink: 0 }}
                        onClick={() => { setBoardMsg({ id: a.id, text: askTheBoard(game, a.id) }); touch() }}>
                        {t('board.knock')}
                      </button>
                    )}
                  </div>
                  {boardMsg?.id === a.id && (
                    <div className="meta" style={{ fontSize: '0.75rem', fontWeight: 500, marginTop: 4, paddingTop: 4, borderTop: '1px solid var(--border)' }}>
                      {boardMsg.text}
                    </div>
                  )}
                </div>
              ))}
              {/* THE FIFTH DOOR (1.9.19, two player reports: "you can only
                  request transfer funds"). Wages are the club's own money, so
                  this one is decided on the books and not on the case
                  (season/board.ts requestWages): it sits in the room, but
                  outside the four asks and their cooldowns. */}
              {(() => {
                const askedW = game.wageAskedSeason === game.season
                return (
                  <div className="bd9-ask" data-ask-wages>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <div style={{ minWidth: 0 }}>
                        <h3 style={{ fontSize: '0.875rem', margin: 0 }}>{t('board.ask_wages')}</h3>
                        <div className="meta" style={{ fontSize: '0.6875rem' }}>{t('board.askDesc_wages')}</div>
                        {askedW && boardMsg?.id !== 'wages' && (
                          <div className="meta" style={{ fontSize: '0.6875rem', fontWeight: 700 }}>{t('board.blockWagesSeason')}</div>
                        )}
                      </div>
                      {!askedW && (
                        <button className="btn gold" style={{ padding: '5px 10px', fontSize: '0.75rem', minHeight: 44, flexShrink: 0 }}
                          onClick={() => { setBoardMsg({ id: 'wages', text: requestWages(game) }); touch() }}>
                          {t('board.knock')}
                        </button>
                      )}
                    </div>
                    {boardMsg?.id === 'wages' && (
                      <div className="meta" style={{ fontSize: '0.75rem', fontWeight: 500, marginTop: 4, paddingTop: 4, borderTop: '1px solid var(--border)' }}>
                        {boardMsg.text}
                      </div>
                    )}
                  </div>
                )
              })()}
            </div>
          </>
        )
      })()}

      {ctab === 'club' && club.id === game.userClubId && (() => {
        // the dressing room: who needs attention, and why - a read-only
        // window over every unhappiness the game's systems can produce
        const committed = new Set((game.preContracts ?? []).map(pc => pc.playerId))
        const pledged = new Set((game.pledges ?? []).map(pl => pl.playerId))
        const seniors = players.filter(p => !p.acad)
        const avg = seniors.length ? seniors.reduce((s, p) => s + p.morale, 0) / seniors.length : 7
        const verdict = t(avg >= 7.5 ? 'club.roomBouncing'
          : avg >= 6 ? 'club.roomSettled'
          : avg >= 4.5 ? 'club.roomUneasy'
          : 'club.roomMutinous')
        const rows = seniors.map(p => {
          const why: string[] = []
          if (committed.has(p.id)) why.push(t('club.whySignedElsewhere'))
          if ((p.wantsDeal ?? 0) > 0) why.push(t('club.whyWantsDeal'))
          if (pledged.has(p.id) && !committed.has(p.id)) why.push(t('club.whyPromise'))
          if (p.transferListed) why.push(t('club.whyListed'))
          if (p.contractEnds <= game.season) why.push(t('club.whyExpiring'))
          if (game.week >= 10 && p.stats.apps <= 2 && !p.injury) why.push(t('club.whyMinutes'))
          if (!why.length && p.morale <= 4) why.push(t('club.whyFlat'))
          // `expiring` is matched on the KEY rather than on the rendered words:
          // the filter below decides who is shown, so it cannot depend on the
          // language the screen happens to be in
          return { p, why, expiringOnly: why.length === 1 && p.contractEnds <= game.season }
        }).filter(r => r.why.length && (r.p.morale <= 6.5 || !r.expiringOnly))
          .sort((a, b) => a.p.morale - b.p.morale)
          .slice(0, 8)
        return (
          <>
            <SectionTitle sub={t('club.dressingRoomSub')}>{t('club.dressingRoom')}</SectionTitle>
            <div className="card">
              <div className="meta" style={{ paddingBottom: rows.length ? 6 : 0 }}>{verdict}</div>
              {rows.map(({ p, why }) => (
                <div key={p.id} {...rowNav(() => go('player', p.id))}
                  style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '5px 0', borderTop: '1px solid var(--border)', cursor: 'pointer' }}>
                  <span style={{ fontWeight: 700, minWidth: 0, flex: 1 }}>
                    {p.name} <span className="muted" style={{ fontWeight: 400 }}>({p.pos})</span>
                  </span>
                  <span className="muted" style={{ fontSize: '0.75rem', textAlign: 'right' }}>{why.join(' · ')}</span>
                  <b style={{ color: p.morale <= 4 ? 'var(--text-negative)' : p.morale <= 6 ? 'var(--text-secondary)' : 'var(--text-positive)' }}>
                    {p.morale.toFixed(0)}
                  </b>
                </div>
              ))}
              {!rows.length && <div className="muted" style={{ fontSize: '0.8125rem' }}>{t('club.nobodyAgitating')}</div>}
            </div>
          </>
        )
      })()}
      {ctab === 'story' && club.id === game.userClubId && (() => {
        // the era's numbers: the record gate, the derby ledgers, the statue
        const gate = game.gateRecord
        const derbies = Object.entries(game.derbyBook ?? {}).filter(([, r]) => r.w + r.d + r.l > 0)
        const legend = (game.legendOf ?? []).includes(club.id)
        const tots = game.tryOfSeason && game.tryOfSeason.season === game.season ? game.tryOfSeason : null
        if (!gate && !derbies.length && !legend && !tots) return null
        return (
          <>
            <SectionTitle sub={t('club.eraRecordsSub')}>{t('club.eraRecords')}</SectionTitle>
            <div className="card">
              {legend && (
                <div className="meta" style={{ padding: '3px 0', color: 'var(--info)', fontWeight: 700 }}>
                  {t('club.clubLegendVote')}
                </div>
              )}
              {gate && (
                <div className="meta" style={{ padding: '3px 0' }}>
                  {t('club.recordGate')} <b>{gate.att.toLocaleString(localeTag())}</b>{t('club.vsClub', { club: game.clubs[gate.oppId]?.short ?? gate.oppId })}
                  {' '}<span className="muted">({seasonLabel(gate.season)})</span>
                </div>
              )}
              {tots && (
                <div className="meta" style={{ padding: '3px 0' }}>
                  {t('club.tryOfSeason')} <b>{tots.name}</b>, {tots.min}&apos;{t('club.vsClub', { club: tots.opp })}
                </div>
              )}
              {derbies.map(([cid, r]) => (
                <div key={cid} className="meta" style={{ padding: '3px 0' }}>
                  {t('club.derbyLine', { club: game.clubs[cid]?.short ?? cid })} <b style={{ color: r.w > r.l ? 'var(--text-positive)' : r.w < r.l ? 'var(--text-negative)' : undefined }}>{t('club.record', { w: r.w, d: r.d, l: r.l })}</b>
                  {r.w > r.l ? <span className="muted">{t('club.braggingHeld')}</span> : r.w < r.l ? <span className="muted">{t('club.whipHand')}</span> : null}
                </div>
              ))}
            </div>
          </>
        )
      })()}
      {ctab === 'club' && (() => {
        // live feuds involving this club + its strongest partnerships
        const feuds = (game.grudges ?? []).filter(g =>
          (g.a === club.id || g.b === club.id) && g.until >= game.season)
        const duos = CHEM_SLOTS.map(([i, j]) => {
          const a = club.tactic.lineup[i] != null ? game.players[club.tactic.lineup[i]!] : null
          const b = club.tactic.lineup[j] != null ? game.players[club.tactic.lineup[j]!] : null
          if (!a || !b) return null
          const g = game.chem?.[chemKey(a.id, b.id)] ?? 0
          return g >= 25 ? { a, b, g } : null
        }).filter(Boolean) as { a: { name: string }; b: { name: string }; g: number }[]
        // the rifts card stands on its own: a club with no grudges and no settled
        // partnerships can still have two men who have stopped speaking
        const rifts = clubId === game.userClubId ? activeFeuds(game) : []
        if (!feuds.length && !duos.length && !rifts.length) return null
        return (
          <>
            {/* Dressing-room rifts, and something you can do about them (10H).
                A fallout used to exist only as a Wire story: two of your men
                stopped speaking, morale bled every week, and there was nowhere in
                the game to intervene. Now you can get them in a room - and it can
                blow up in your face, because whether they do it is about whether
                they will do it for YOU. */}
            {rifts.length > 0 && (() => {
              return (
                <>
                  <SectionTitle sub={t('club.riftsSub')}>{t('club.rifts')}</SectionTitle>
                  <div className="card">
                    {rifts.map((f, i) => {
                      const a = game.players[f.a]
                      const b = game.players[f.b]
                      if (!a || !b) return null
                      const pct = Math.round(reconcileChance(game, f) * 100)
                      const asked = f.tried != null && game.week - f.tried < 1
                      return (
                        <div key={`${f.a}_${f.b}`} className="rift-row">
                          <div className="meta">
                            <b>{t('club.riftPair', { a: a.name, b: b.name })}</b>{getLang() === 'ja' ? '' : ' '}
                            {t('club.riftLine', { week: f.week })}
                          </div>
                          <div className="btn-row" style={{ marginTop: 5 }}>
                            <button className="btn gold tiny" disabled={asked}
                              title={t(asked ? 'club.askedAlready' : 'club.shutTheDoor')}
                              onClick={() => {
                                const rng = mulberry32(game.seed ^ (f.a * 31 + f.b * 17 + game.week * 7))
                                setRiftMsg(reconcileFeud(game, i, rng).msg)
                                touch()
                              }}>
                              {t('club.getThemInARoom')}
                            </button>
                            <span className="meta" style={{ alignSelf: 'center' }}>
                              {asked ? t('club.askedThisWeek') : t('club.shakeOnIt', { pct })}
                            </span>
                          </div>
                        </div>
                      )
                    })}
                    {riftMsg && <div className="meta sheet-log" style={{ marginTop: 6 }}>{riftMsg}</div>}
                    <div className="meta" style={{ marginTop: 6 }}>
                      {t('club.riftNote')}
                    </div>
                  </div>
                </>
              )
            })()}
            {(feuds.length > 0 || duos.length > 0) && (
              <SectionTitle sub={t('club.feudsSub')}>{t('club.feuds')}</SectionTitle>
            )}
            <div className="card" style={feuds.length || duos.length ? undefined : { display: 'none' }}>
              {feuds.map((g, i) => {
                const opp = g.a === club.id ? g.b : g.a
                return (
                  <div key={`f${i}`} className="meta" style={{ padding: '3px 0' }}>
                    <Glyph name="derby" /> <b>{game.clubs[opp]?.short ?? opp}</b> - {grudgeReason(g)} <span className="muted">{t('club.feudRuns', { years: seasonLabel(g.until) })}</span>
                  </div>
                )
              })}
              {duos.map((d, i) => (
                <div key={`d${i}`} className="meta" style={{ padding: '3px 0' }}>
                  <Glyph name="handshake" /> <b>{surname(d.a.name)} & {surname(d.b.name)}</b> - {t('club.duoLine', { n: d.g, tier: chemTier(d.g) })}
                </div>
              ))}
            </div>
          </>
        )
      })()}
      {ctab === 'squad' && (() => {
      // FIRST TEAM AND ACADEMY, SEPARATED (user: "when you click on another teams
      // squad - there should be a filter for academy and first team"). The one
      // list mixed 17-year-old academy kids in with the senior squad, which made
      // another club's real strength hard to read and buried the very prospects
      // worth scouting.
      const firsts = players.filter(p => !p.acad)
      const acads = players.filter(p => p.acad)
      const shown = sqTab === 'acad' ? acads : firsts
      return <>
      <SectionTitle sub={t('club.squadSub')}>{t('club.tabSquad')}</SectionTitle>
      <div className="tab-bar seg9">
        <button className={sqTab === 'first' ? 'active' : ''} onClick={() => setSqTab('first')}>{t('club.firstTeam', { n: firsts.length })}</button>
        <button className={sqTab === 'acad' ? 'active' : ''} onClick={() => setSqTab('acad')}>{t('club.academy', { n: acads.length })}</button>
      </div>
      {shown.length === 0 && <div className="muted" style={{ padding: '4px 16px 10px' }}>{t('club.nobodyOnBooks')}</div>}
      <div className="tblwrap"><table className="dtable">
        <thead><tr><th>{t('squad.colPos')}</th><th>{t('squad.colName')}</th><th>{t('squad.colAge')}</th><th>{t('squad.colNat')}</th><th>{t('transfers.colAbility')}</th><th className="narrow-hide">{t('transfers.colForm')}</th><th className="num">{t('squad.colValue')}</th></tr></thead>
        <tbody>
          {shown.map(p => (
            <tr key={p.id} {...rowNavTr(() => go('player', p.id))}>
              <td><PosBadge pos={p.pos} /></td>
              <td className="name">{p.name}{starPlayerIds(game, club.id).has(p.id) ? <> <Glyph name="star" /></> : ''}</td>
              <td className="num">{p.age}</td>
              <td><Nat code={p.nat} /></td>
              {/* another club's squad is read through the scouts (1.8.2): the
                  academy tab here was a free list of true ratings and prices */}
              <td><Stars ca={shownCa(game, p)} />{/* no estimate mark beside a rating for a Pro manager (owner, 1.9.16) */}{shownCa(game, p) != null && knowledge(game, p) < 95 && !hasSupporter() && <span className="muted">?</span>}</td>
              <td className="narrow-hide"><FormPill v={p.form} trend={formTrend(p)} /></td>
              <td className="num">{fmtMoney(seenValue(game, p))}</td>
            </tr>
          ))}
        </tbody>
      </table></div>
      </>
      })()}
      <div className="spacer" />
    </>
  )
}
