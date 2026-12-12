import { hasSupporter } from '../../game/monetise'
import { useState } from 'react'
import { useVisitState } from '../visitState'
import { useStore } from '../../store'
import { CHEM_SLOTS, careerRows, chemKey, chemTier, fmtMoney, grudgeReason, POS_ORDER, seasonLabel } from '../../game/model'
import '../styles/s9-common.css'
import '../styles/s9-club.css'
import { Bar, Notes, Reading, Section, Sheet, Tabs, TagRow, Timeline } from '../kit/index'
import '../styles/s9-transfers.css'
import { Crest, Nat, Stars } from '../components'
import { nationName } from '../../game/nations'
import { squadValue, starPlayerIds } from '../../game/analysis'
import { activeFeuds, reconcileChance, reconcileFeud } from '../../game/gossip'
import { mulberry32 } from '../../game/rng'
import { knowledge, seenValue, shownCa } from '../../game/scout'
import { dialLine, philosophyOf } from '../../game/philosophy'
import { identityOf } from '../../game/identity'
import { t, localeTag, compLabel } from '../../game/i18n'
import { boardRequests } from '../../game/boardroom'
import { chairWish } from '../../game/chairman'
import { askTheBoard, requestWages } from '../../game/season'
import { archetypeOf } from '../../game/oppcoach'
import { reportAccuracy } from '../../game/oppreport'
import { Glyph, FanFace } from '../glyphs'
import { buildEra } from '../../game/erastory'
import { EraCard } from '../EraCard'
import { rowNav } from '../rowNav'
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
  const [vtab, setCtab] = useVisitState<'club' | 'squad' | 'story'>('ctab',
    clubId === game.userClubId ? 'club' : 'squad')
  // NO SQUAD TAB ON YOUR OWN CLUB (Craig, 9 Dec: "I dont think we need the
  // squad in club"): your players are on Team. A rival's club keeps it, as
  // it is the only place his men are listed.
  const ownClub = clubId === game.userClubId
  const ctab = ownClub && vtab === 'squad' ? 'club' : vtab
  const [sqTab, setSqTab] = useVisitState<'first' | 'acad'>('sqTab', 'first')
  const touch = useStore(s => s.touch)
  const [riftMsg, setRiftMsg] = useState<string | null>(null)
  const club = game.clubs[clubId]
  if (!club) return null
  const league = game.comps[club.leagueId]
  const players = club.players.map(id => game.players[id]).filter(Boolean)
    .sort((a, b) => POS_ORDER.indexOf(a.pos) - POS_ORDER.indexOf(b.pos) || (shownCa(game, b) ?? -1) - (shownCa(game, a) ?? -1))
  const honours = game.history.filter(h => h.champion === clubId)
  // ABOUT THE CLUB: every line the old card kept behind its "more", now at
  // the foot of the club tab, closed, as the sheet's Notes
  const about = (
    <div className="cl9-about">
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
    </div>
  )

  return (
    <>
      {/* THE HEAD (2.0, the approved menu look, as the Player page and the
          Transfer centre): the crest, the name, the league and a line of
          facts, then the tabs as plain words. On every tab, for any club. */}
      <div className="ln mk-head cl9-top" data-club-head>
        <div className="cl9-id">
          <span className="crest9"><Crest club={club} size={44} mr={0} /></span>
          <div className="cl9-name">
            <h3>{club.name}</h3>
            <div className="cl9-sub">{compLabel(league?.name) ?? ''}</div>
            {/* one quiet line, not three figures (12 Dec, fix 1): the squad's
                size is the Team screen's, or this club's Squad tab */}
            <div className="cl9-sub" data-club-facts>{t('club.reputation')} {club.rep} · {t('club.squadValue')} {fmtMoney(squadValue(game, club.id))}</div>
          </div>
        </div>
        <Tabs value={ctab} onChange={setCtab} label={club.name} tabs={[
          { id: 'club', label: t('club.tabClub') },
          ...(ownClub ? [] : [{ id: 'squad' as const, label: t('club.tabSquad') }]),
          { id: 'story', label: t('club.tabHistory') },
        ]} />
      </div>
      {/* ---- THE HISTORY TAB, ONE SHEET (2.0 menus) ----
          It is never blank: a new career has no trophies, nobody near 100
          appearances, no record gate and no derby ledger, and the tab once
          rendered nothing at all (user: "history page on Newcastle is blank
          currently"). The line at the top is always true; the "?" names
          what will fill the rest in. */}
      {ctab === 'story' && (() => {
        // the career's record, unless the era card below gives this job's own
        // (two records for one club on one page would disagree)
        const rec = club.id === game.userClubId && !(game.arc?.cur?.c === club.id && game.arc.cur.m > 0) ? game.mgr : null
        const capped = players.filter(p => (p.caps ?? 0) > 0).length
        // record book: retired legends + serving players with 100+ apps here
        const serving = players
          .map(p => {
            const past = careerRows(p).filter(c => c.clubId === club.id)
              .reduce((t, c) => ({ apps: t.apps + c.apps, tries: t.tries + c.tries, pts: t.pts + c.points }), { apps: 0, tries: 0, pts: 0 })
            return { name: `${p.name} *`, apps: past.apps + p.stats.apps, tries: past.tries + p.stats.tries, pts: past.pts + p.stats.points }
          })
          .filter(x => x.apps >= 100)
        const book = [...(club.legends ?? []), ...serving].sort((a, b) => b.apps - a.apps).slice(0, 10)
        const top = book[0]?.apps ?? 1
        // the honours on a line from the first season on record to this one
        const first = Math.min(game.season, ...game.history.map(h => h.season))
        const span = Math.max(1, game.season - first)
        const byComp: Record<string, number[]> = {}
        for (const h of honours) (byComp[h.compId] ??= []).push(h.season)
        // the era's numbers: the record gate, the derby ledgers, the statue
        const mine = club.id === game.userClubId
        const gate = mine ? game.gateRecord : null
        const derbies = mine ? Object.entries(game.derbyBook ?? {}).filter(([, r]) => r.w + r.d + r.l > 0) : []
        const legend = mine && (game.legendOf ?? []).includes(club.id)
        const tots = mine && game.tryOfSeason && game.tryOfSeason.season === game.season ? game.tryOfSeason : null
        const era = mine && !game.unemployed && game.arc?.cur?.c === club.id ? buildEra(game, '5') : null
        return (
          <Sheet className="cl9-sheet ln" data-club-story>
            <Section className="ln-group" title={t('club.storySoFar')} help="club.legends" sub={`${club.stadium} · ${club.city} · ${compLabel(league?.name) ?? t('club.noLeague')}`}>
              {/* a line, not three figures (12 Dec, fix 1); the honours
                  have their own count on the board below, or the line under
                  this says there are none */}
              <div className="cl9-line" data-club-story-facts>
                {t('club.capacity')} {club.capacity.toLocaleString(localeTag())} · {t('club.capped')} {capped}
              </div>
              {rec && (
                <div className="cl9-line">
                  {t(rec.m === 1 ? 'club.mgrRecordOne' : 'club.mgrRecord', { name: game.managerName, m: rec.m, w: rec.w, d: rec.d, l: rec.l })}
                  {rec.trophies.length ? t(rec.trophies.length === 1 ? 'club.mgrTrophyOne' : 'club.mgrTrophies', { n: rec.trophies.length }) : ''}
                </div>
              )}
              {!honours.length && <div className="cl9-line">{t('club.noSilverware')}</div>}
            </Section>
            {honours.length > 0 && (
              <Section className="ln-group" title={t(mine ? 'club.honoursEra' : 'club.honoursBoard')} right={<b className="k-n">{honours.length}</b>}>
                <Timeline label={t('club.honoursBoard')} now={1} from={seasonLabel(first)} to={seasonLabel(game.season)}
                  points={honours.map(h => ({ at: (h.season - first) / span, label: `${compLabel(game.comps[h.compId]?.name) ?? h.compId} ${seasonLabel(h.season)}`, tone: 'gold' as const, big: true }))} />
                <TagRow className="cl9-tags" tags={Object.entries(byComp).map(([compId, years]) => ({
                  key: compId, tone: 'gold' as const, title: years.map(seasonLabel).join(', '),
                  text: `${compLabel(game.comps[compId]?.name) ?? compId} × ${years.length}`,
                }))} />
                <div className="cl9-line">{honours.map(h => seasonLabel(h.season)).join(', ')}</div>
              </Section>
            )}
            {/* WHAT YOU HAVE BUILT HERE (1.8.4): the era in progress, as the Legacy
                screen tells it (EraCard, turning.ts) */}
            {era && era.m > 0 && <Section><EraCard e={era} live /></Section>}
            {book.length > 0 && (
              <Section className="ln-group" title={t('club.clubLegends')} right={t('club.clubLegendsSub')}>
                {/* the most capped man leads; the rest are bars against him */}
                {book.map((l, i) => (
                  <div key={i} className="cl9-leg" title={`${l.name}: ${l.apps} ${t('club.colApps')}, ${l.tries} ${t('club.colTries')}, ${l.pts} ${t('squad.colPts')}`}>
                    <b className="k-n cl9-code">{i + 1}</b>
                    <span className="cl9-leg-n">{l.name}<small>{l.tries} {t('club.colTries')} · {l.pts} {t('squad.colPts')}</small></span>
                    <Bar value={l.apps} max={top} tone={i === 0 ? 'gold' : undefined} />
                    <b className="k-n">{l.apps}</b>
                  </div>
                ))}
              </Section>
            )}
            {(gate || derbies.length > 0 || legend || tots) && (
              <Section className="ln-group" title={t('club.eraRecords')}>
                {legend && <TagRow className="cl9-tags first" tags={[{ text: t('club.clubLegendVote'), tone: 'info' }]} />}
                {gate && (
                  <div className="cl9-row">
                    <Crest club={game.clubs[gate.oppId] ?? club} size={30} mr={0} />
                    <span className="cl9-row-b">{t('club.recordGate').replace(/[:：]\s*$/, '')}<small>{t('club.vsClub', { club: game.clubs[gate.oppId]?.short ?? gate.oppId }).trim()} · {seasonLabel(gate.season)}</small></span>
                    <b className="k-n cl9-fig">{gate.att.toLocaleString(localeTag())}</b>
                  </div>
                )}
                {tots && (
                  <div className="cl9-row">
                    <span className="cl9-row-b">{t('club.tryOfSeason').replace(/[:：]\s*$/, '')}<small>{tots.name}, {tots.min}&apos;{t('club.vsClub', { club: tots.opp })}</small></span>
                  </div>
                )}
                {derbies.map(([cid, r]) => (
                  <div key={cid} className="cl9-row">
                    <Crest club={game.clubs[cid] ?? club} size={30} mr={0} />
                    <span className="cl9-row-b">{game.clubs[cid]?.name ?? cid}
                      {r.w !== r.l && <small>{t(r.w > r.l ? 'club.braggingHeld' : 'club.whipHand').replace(/^[\s(（]+|[)）]+$/g, '')}</small>}</span>
                    <b className={`k-n cl9-fig${r.w > r.l ? ' good' : r.w < r.l ? ' bad' : ''}`}>{t('club.record', { w: r.w, d: r.d, l: r.l })}</b>
                  </div>
                ))}
              </Section>
            )}
          </Sheet>
        )
      })()}
      {/* ---- THE CLUB TAB, ONE SHEET (2.0 menus): the board and its doors,
          the dressing room, the rifts, the feuds and partnerships ---- */}
      {ctab === 'club' && (() => {
        const mine = club.id === game.userClubId
        const asks = mine ? boardRequests(game) : []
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
        const rows = !mine ? [] : seniors.map(p => {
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
        // live feuds involving this club + its strongest partnerships
        const feuds = (game.grudges ?? []).filter(g =>
          (g.a === club.id || g.b === club.id) && g.until >= game.season)
        const duos = CHEM_SLOTS.map(([i, j]) => {
          const a = club.tactic.lineup[i] != null ? game.players[club.tactic.lineup[i]!] : null
          const b = club.tactic.lineup[j] != null ? game.players[club.tactic.lineup[j]!] : null
          if (!a || !b) return null
          const g = game.chem?.[chemKey(a.id, b.id)] ?? 0
          return g >= 25 ? { a, b, g } : null
        }).filter(Boolean) as { a: { name: string; pos: string }; b: { name: string; pos: string }; g: number }[]
        // the rifts stand on their own: a club with no grudges and no settled
        // partnerships can still have two men who have stopped speaking
        const rifts = mine ? activeFeuds(game) : []
        const conf = club.boardConfidence
        const wish = mine ? chairWish(game) : null
        const askedW = game.wageAskedSeason === game.season
        const door = (id: string, possible: boolean, onAsk: () => void, blocked?: string | null, caseFor?: string, attrs?: Record<string, string>) => (
          <div key={id} className="cl9-ask" {...attrs}>
            <div className="cl9-ask-top">
              <span className="cl9-ask-t" title={t(`board.askDesc_${id}`)}>{t(`board.ask_${id}`)}</span>
              {/* 44px MINIMUM (geosweep): a tap target is a number, not a look */}
              {possible && <button className="btn gold cl9-knock" onClick={onAsk}>{t('board.knock')}</button>}
            </div>
            {/* THE BLOCKED LINE STAYS PUT: it is the only thing explaining why
                an ask has no button. THE CASE IS NOT SHOWN UNTIL YOU HAVE
                ASKED (owner, v1.7.0). */}
            {!possible && blocked && <div className="cl9-line strong">{blocked}</div>}
            {possible && boardMsg?.id === id && caseFor && <div className="cl9-line gold">{caseFor}</div>}
            {boardMsg?.id === id && <div className="cl9-said" role="status">{boardMsg.text}</div>}
          </div>
        )
        return (
          <Sheet className="cl9-sheet ln" data-club-sheet>
            {/* THE MANAGER'S OFFICE (2.0): the room the career fills, one door from the club page */}
            {mine && !game.unemployed && (
              <Section className="cl9-office">
                <button className="btn ghost cl9-act" onClick={() => go('office')}>{t('office.open')}</button>
              </Section>
            )}
            {/* THE BOARD, ALL IN ONE PLACE (owner, 27 Sep 2026: "the board
                should be in club information on the hub menu") */}
            {mine && (
              <Section className="bd9-conf ln-group" title={t('finances.boardConfidence')}>
                <div className="bd9-row">
                  {/* the figure and the board's word, no ring (12 Dec, fix 2) */}
                  <Reading value={Math.round(conf)} label={t('finances.boardConfidence')}
                    tone={conf > 60 ? 'action' : conf > 30 ? 'gold' : 'danger'} />
                  <div className="bd9-word">
                    {t(conf > 75 ? 'finances.boardDelighted' : conf > 50 ? 'finances.boardSatisfied' : conf > 30 ? 'finances.boardExpectsBetter' : 'finances.boardImpatient')}
                  </div>
                </div>
              </Section>
            )}
            {/* ---- THE BOARDROOM (owner, v1.8.3): time, money, a building, the
                backroom budget, and wages (1.9.19), which are decided on the
                books and sit outside the four asks and their cooldowns ---- */}
            {mine && (
              <Section title={t('board.room')} help="club.boardroom" className="bd9-asks ln-group">
                {asks.map(a => door(a.id, a.possible, () => { setBoardMsg({ id: a.id, text: askTheBoard(game, a.id) }); touch() }, a.blocked, a.caseFor))}
                {door('wages', !askedW, () => { setBoardMsg({ id: 'wages', text: requestWages(game) }); touch() },
                  boardMsg?.id !== 'wages' ? t('board.blockWagesSeason') : null, undefined, { 'data-ask-wages': '' })}
              </Section>
            )}
            {mine && (
              <Section className="ln-group" title={t('club.dressingRoom')}>
                <div className="bd9-row">
                  <Reading value={avg.toFixed(1)} label={t('player.morale')}
                    tone={avg >= 6 ? 'action' : avg >= 4.5 ? 'gold' : 'danger'} />
                  <div className="bd9-word">{rows.length ? verdict : `${verdict} ${t('club.nobodyAgitating')}`}</div>
                </div>
                {rows.map(({ p, why }) => (
                  <div key={p.id} className="cl9-row tap" {...rowNav(() => go('player', p.id))}>
                    <span className="cl9-row-b">{p.name}<small>{t(`pos.${p.pos}`)} · {why.join(' · ')}</small></span>
                    <b className={`k-n cl9-fig${p.morale <= 4 ? ' bad' : p.morale > 6 ? ' good' : ''}`}>{p.morale.toFixed(0)}</b>
                  </div>
                ))}
              </Section>
            )}
            {/* Dressing-room rifts, and something you can do about them (10H):
                get them in a room - and it can blow up in your face, because
                whether they do it is about whether they will do it for YOU. */}
            {rifts.length > 0 && (
              <Section className="ln-group" title={t('club.rifts')} help="club.rifts">
                {rifts.map((f, i) => {
                  const a = game.players[f.a]
                  const b = game.players[f.b]
                  if (!a || !b) return null
                  const pct = Math.round(reconcileChance(game, f) * 100)
                  const asked = f.tried != null && game.week - f.tried < 1
                  return (
                    <div key={`${f.a}_${f.b}`} className="rift-row cl9-rift">
                      <div className="cl9-row">
                        <span className="cl9-row-b">{t('club.riftPair', { a: a.name, b: b.name })}<small>{t('club.riftLine', { week: f.week })}</small></span>
                        <b className="k-n cl9-fig" title={t('club.shakeOnIt', { pct })}>{asked ? '' : `${pct}%`}</b>
                      </div>
                      <button className="btn ghost cl9-btn" disabled={asked}
                        title={t(asked ? 'club.askedAlready' : 'club.shutTheDoor')}
                        onClick={() => {
                          const rng = mulberry32(game.seed ^ (f.a * 31 + f.b * 17 + game.week * 7))
                          setRiftMsg(reconcileFeud(game, i, rng).msg)
                          touch()
                        }}>
                        {asked ? t('club.askedThisWeek') : t('club.getThemInARoom')}
                      </button>
                    </div>
                  )
                })}
                {riftMsg && <div className="cl9-said sheet-log" role="status">{riftMsg}</div>}
              </Section>
            )}
            {(feuds.length > 0 || duos.length > 0) && (
              <Section className="ln-group" title={t('club.feuds')}>
                {feuds.map((g, i) => {
                  const opp = g.a === club.id ? g.b : g.a
                  return (
                    <div key={`f${i}`} className="cl9-row">
                      <Crest club={game.clubs[opp] ?? club} size={30} mr={0} />
                      <span className="cl9-row-b">{game.clubs[opp]?.short ?? opp}<small>{grudgeReason(g)} {t('club.feudRuns', { years: seasonLabel(g.until) })}</small></span>
                    </div>
                  )
                })}
                {duos.map((d, i) => (
                  <div key={`d${i}`} className="cl9-row">
                    <span className="cl9-row-b">{surname(d.a.name)} & {surname(d.b.name)}<small>{d.a.pos} · {d.b.pos} · {t('club.duoLine', { n: d.g, tier: chemTier(d.g) })}</small></span>
                    <b className="k-n cl9-fig">{d.g}</b>
                  </div>
                ))}
              </Section>
            )}
            <Notes title={t('club.more9')}>{about}</Notes>
            {mine && (
              <Notes>
                {wish && <p>{t('arc.chairWish', { wish_k: `arc.wish.${wish}` })}</p>}
                {[...asks.map(a => a.id), 'wages'].map(id => <p key={id}><b>{t(`board.ask_${id}`)}.</b> {t(`board.askDesc_${id}`)}</p>)}
              </Notes>
            )}
          </Sheet>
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
      const stars = starPlayerIds(game, club.id)
      return (
      <Sheet className="cl9-sheet ln" data-club-squad>
        {/* first team or academy: two words, the open one over a green line */}
        <div className="cl9-sub-tabs" role="tablist" aria-label={t('club.tabSquad')}>
          <button role="tab" aria-selected={sqTab === 'first'} className={sqTab === 'first' ? 'on' : ''} onClick={() => setSqTab('first')}>{t('club.firstTeam', { n: firsts.length })}</button>
          <button role="tab" aria-selected={sqTab === 'acad'} className={sqTab === 'acad' ? 'on' : ''} onClick={() => setSqTab('acad')}>{t('club.academy', { n: acads.length })}</button>
        </div>
        {shown.length === 0 && <div className="cl9-line">{t('club.nobodyOnBooks')}</div>}
        {/* A MAN A ROW (the approved player list): his position in quiet
            letters, his name bold over his age, country and value, his
            ability the figure on the right; a tap opens him */}
        <div className="cl9-squad">
          {shown.map(p => (
            <div key={p.id} className="cl9-row tap cl9-man" {...rowNav(() => go('player', p.id))}>
              <span className="cl9-pos" title={t(`pos.${p.pos}`)}>{p.pos}</span>
              <span className="cl9-row-b">
                <span className="cl9-nm">{p.name}{stars.has(p.id) ? <> <Glyph name="star" /></> : ''}</span>
                <small>{p.age} · <Nat code={p.nat} /> · {fmtMoney(seenValue(game, p))}</small>
              </span>
              {/* another club's squad is read through the scouts (1.8.2): the
                  academy tab here was a free list of true ratings and prices */}
              <span className="cl9-ovr"><Stars ca={shownCa(game, p)} />{/* no estimate mark beside a rating for a Pro manager (owner, 1.9.16) */}{shownCa(game, p) != null && knowledge(game, p) < 95 && !hasSupporter() && <span className="cl9-q">?</span>}</span>
            </div>
          ))}
        </div>
      </Sheet>
      )
      })()}
      <div className="spacer" />
    </>
  )
}
