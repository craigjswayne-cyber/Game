import { useStore } from '../../store'
import { windowOpen } from '../../game/ai'
import { isDeadlineWeek, nextWeek } from '../../game/window'
import { fixtureDayOff, fmtMoney, fxDate, newsSubject, unbeatenRun } from '../../game/model'
import { Byline } from '../Byline'
import { teamShort } from '../../game/matchEngine'
import {
  dayDate, dayName, daySub, dayTheme, medicalNews, pressWaiting, storiesForDay, today,
} from '../../game/days'
import { userFixtureThisWeek } from '../../game/season'
import { leaguePos } from '../../game/schedule'
import { lastLeagueWeek, roundXV } from '../../game/dreamxv'
import { matchStakes } from '../../game/stakes'
import { analystClaim, analystRead, prepLabel, unitLabel } from '../../game/analyst'
import { CrestT, SectionTitle } from '../components'
import { ord, posName, t, compLabel } from '../../game/i18n'
import { Glyph, newsGlyph } from '../glyphs'
import { AdSlot } from '../AdSlot'
import { acc } from '../accent'


/**
 * ---- ONE DAY OF THE WEEK ----
 *
 * The page Continue lands on between matches. Each day carries the part of the
 * week that belongs to it - Monday the weekend's fallout and the treatment room,
 * Tuesday the cameras, midweek the market, Thursday the squad, Friday the
 * opposition - and ends with the button that walks on to the next one.
 *
 * Everything here is a view over state that already existed. The point is not
 * new information, it is that the week arrives at the pace a week arrives:
 * before this, a Continue tap dropped a fortnight's worth of it on one screen.
 */
export default function DayRoom() {
  const game = useStore(s => s.game)!
  const openWire = useStore(s => s.openWire)
  const continueTap = useStore(s => s.continueTap)
  const turning = useStore(s => s.turning)
  const day = today(game)
  const stories = storiesForDay(game, day)
  // a country and no club is a job, not a gap between two (owner, 25 Dec)
  const natOnly = !!game.unemployed && !!game.natTeam

  return (
    <>
      <div className="day-head">
        <div className="dh-day">{dayName(day)}</div>
        <div className="dh-theme">{natOnly ? t('dayroom.natOnlyTheme') : dayTheme(day)}</div>
        <div className="dh-date">{t('dayroom.headDate', { date: dayDate(game.season, game.week, day), week: game.week })}</div>
        <div className="dh-sub">{natOnly ? t('dayroom.natOnlySub') : daySub(day)}</div>
      </div>

      {/* A draw waiting to be watched comes before anything else in the week:
          it is the one thing on the page that changes what the season looks
          like, and it goes stale the moment the manager sees the fixture
          somewhere else (F19). */}
      <DrawWaiting />

      {/* The between-jobs week keeps the day room but not the desk: the
          physio's list, the press queue and Saturday-reviewed all belong to a
          club, and an unemployed manager was still being shown his old club's
          treatment room (round 25, from a screenshot). The papers below stay -
          they are about the world. */}
      {game.unemployed ? (
        <div className="card">
          <div className="fact-label">{t(natOnly ? 'dayroom.natOnly' : 'dayroom.betweenJobs')}</div>
          <div className="meta">{t(natOnly ? 'dayroom.natOnlyBody' : 'dayroom.betweenJobsBody')}</div>
        </div>
      ) : (
        <>
          {day === 0 && <MondayBlocks />}
          {day === 1 && <TuesdayBlocks />}
          {day === 2 && <WednesdayBlocks />}
          {day === 3 && <ThursdayBlocks />}
          {day === 4 && <FridayBlocks />}
          {day === 5 && <SaturdayBlock />}
        </>
      )}

      {stories.length > 0 && (
        <>
          <SectionTitle sub={t('dayroom.storiesSub', { n: stories.length })}>
            {t(day === 0 ? 'dayroom.papersMon' : day === 4 ? 'dayroom.papersFri' : 'dayroom.papersWire')}
          </SectionTitle>
          <div className="card" style={{ padding: '4px 0' }}>
            {stories.map(n => (
              <button key={n.id} className="day-story" onClick={() => openWire(stories.map(s => s.id), n.id)}>
                <span className="ds-ico">{newsGlyph(n.type)}</span>
                <span className="ds-subj"><Byline n={n} />{newsSubject(n)}</span>
                <span className="ds-go">›</span>
              </button>
            ))}
          </div>
        </>
      )}

      {/* the walk-on button. The masthead has one too, and they call the same
          action: this one exists because the bottom of the page is where a
          reader's thumb already is when they have finished reading it. */}
      <button className="btn gold block day-next" onClick={continueTap} disabled={turning} aria-busy={turning}>{turning ? t('common.turningWeek') : t('dayroom.continue')}</button>
      {/* the floor under the week carries a banner (owner, 1.8.7, with a
          screenshot of the empty space under Continue). Below the button that
          walks on, so it never sits between a tap and what the tap was for. */}
      <AdSlot place="week-foot" />
      <div className="spacer" />
    </>
  )
}

/** The cup draw, held back until the manager has watched it (F19). */
function DrawWaiting() {
  const game = useStore(s => s.game)!
  const go = useStore(s => s.go)
  const draw = game.draw
  if (!draw || !draw.ties.length) return null
  const comp = game.comps[draw.compId]
  // the stage code IS the key suffix - dayroom.stageR16, stageQF and so on -
  // and an unknown code falls back to the code rather than to a missing key
  const known = ['R16', 'QF', 'SF', 'F', 'BAR'].includes(draw.stage)
  const stageName = known ? t(`dayroom.stage${draw.stage}`) : draw.stage
  const watched = draw.revealed >= draw.ties.length
  return (
    <button className="card day-draw" onClick={() => go('draw')}>
      <div className="day-draw-top">
        {t('dayroom.drawTitle', { comp: compLabel(comp?.short) ?? t('dayroom.drawCup'), stage: stageName })}
      </div>
      <div className="meta">
        {watched ? t('dayroom.drawWatched') : t('dayroom.drawTies', { n: draw.ties.length })}
      </div>
    </button>
  )
}

function MondayBlocks() {
  const game = useStore(s => s.game)!
  const go = useStore(s => s.go)
  const club = game.clubs[game.userClubId]
  // the week just gone: processWeekAndAdvance has already moved the counter on,
  // so last week's round is week - 1
  const lastWeek = game.week - 1
  const mine = game.fixtures.find(f =>
    f.week === lastWeek && f.played && (f.homeId === game.userClubId || f.awayId === game.userClubId))
  const med = medicalNews(game)
  const leagueId = club?.leagueId
  return (
    <>
      {mine && (() => {
        const home = mine.homeId === game.userClubId
        const us = home ? mine.homeScore : mine.awayScore
        const them = home ? mine.awayScore : mine.homeScore
        const oppId = home ? mine.awayId : mine.homeId
        const verdict = t(us > them ? 'dayroom.won' : us < them ? 'dayroom.lost' : 'dayroom.drew')
        const col = us > them ? 'var(--text-positive)' : us < them ? 'var(--danger)' : undefined
        return (
          <div className="card" style={{ ...acc(us > them ? 'var(--text-positive)' : us < them ? 'var(--danger)' : 'var(--gold)') }}>
            <div className="fact-label">{t('dayroom.satReviewed')}</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
              <CrestT g={game} teamId={oppId} size={22} />
              <b style={{ fontSize: '1rem', color: col }}>{verdict} {us}-{them}</b>
              <span className="muted">
                {t(home ? 'dayroom.homeTo' : 'dayroom.awayAt', { club: teamShort(game, oppId) })}
              </span>
            </div>
            {leagueId && (
              <button className="btn ghost block" style={{ marginTop: 8 }}
                onClick={() => go('results', `${mine.compId}:${lastWeek}`)}>
                {t('dayroom.roundUp')}
              </button>
            )}
          </div>
        )
      })()}
      {!mine && leagueId && (
        <div className="card">
          <div className="fact-label">{t('dayroom.blankWeekend')}</div>
          <div className="meta">{t('dayroom.blankWeekendBody')}</div>
        </div>
      )}
      {/* THE WEEK'S BEST XV, glanced at on the way past (owner, v1.1.3: the
          week must "show other things... more team updates"). Team of the Week
          existed and lived only behind the World menu, which is to say it
          might as well not have existed. Monday's review is where a paper
          prints it. Three names, your own men flagged, the full XV a tap
          away - a read of lastWk/lastR, exactly what the DreamTeam screen
          reads, so nothing new is computed and the rng never hears about it. */}
      {leagueId && (() => {
        const wk = lastLeagueWeek(game, leagueId)
        if (!wk) return null
        // the XV the Dream Team screen shows, not the top fifteen ratings:
        // those counted a crowded position's spare men and missed the ones
        // the screen picked (owner: "it said 6 ... but it was more than that")
        const xv = roundXV(game, leagueId, wk).flatMap(x => x.p ? [x.p] : [])
        if (xv.length < 3) return null
        const top = [...xv].sort((a, b) => (b.lastR ?? 0) - (a.lastR ?? 0)).slice(0, 3)
        const mineIn = xv.filter(p => p.clubId === game.userClubId).length
        return (
          <div className="card">
            <div className="fact-label">{t('dayroom.totw')}</div>
            {top.map(p => (
              <div key={p.id} className="meta" style={{ padding: '2px 0' }}>
                <b>{p.name}</b> <span className="muted">({teamShort(game, p.clubId!)})</span> · {(p.lastR ?? 0).toFixed(1)}
              </div>
            ))}
            {mineIn > 0 && (
              <div className="meta" style={{ marginTop: 3, color: 'var(--gold)', fontWeight: 700 }}>
                {t('dayroom.totwYours', { n: mineIn })}
              </div>
            )}
            <button className="btn ghost block" style={{ marginTop: 8 }} onClick={() => go('dreamteam')}>
              {t('dayroom.totwBtn')}
            </button>
          </div>
        )
      })()}
      {(med.out.length > 0 || med.back.length > 0) && (
        <>
          <SectionTitle sub={t('dayroom.treatmentSub')}>{t('dayroom.treatmentRoom')}</SectionTitle>
          <div className="card">
            {med.out.map(line => (
              <div key={line} className="meta" style={{ padding: '2px 0' }}><Glyph name="medical" /> {line}</div>
            ))}
            {med.back.map(line => (
              <div key={line} className="meta" style={{ padding: '2px 0', color: 'var(--text-positive)' }}><Glyph name="check" /> {line}</div>
            ))}
            <button className="btn ghost block" style={{ marginTop: 8 }} onClick={() => go('medical')}>
              {t('dayroom.medicalCentre')}
            </button>
          </div>
        </>
      )}
    </>
  )
}

/** SATURDAY WAS AN EMPTY PAGE (owner, 2.0.0: "came back from a match to an
 *  empty screen"). Leaving the match screen with Back lands here with the match
 *  still in hand, and Saturday had no blocks at all: a header, a button, then
 *  nothing. The day now says where the match is and takes you to it. */
function SaturdayBlock() {
  const go = useStore(s => s.go)
  const live = useStore(s => !!s.liveMatch)
  const k = live ? 'satLive' : 'satReady'
  return (
    <div className="card" style={{ ...acc('var(--gold)') }}>
      <div className="fact-label">{t(`dayroom.${k}`)}</div>
      <div className="meta">{t(`dayroom.${k}Body`)}</div>
      <button className="btn gold block" style={{ marginTop: 8 }} onClick={() => go('matchday')}>
        {t(`dayroom.${k}Btn`)}
      </button>
    </div>
  )
}

function TuesdayBlocks() {
  const game = useStore(s => s.game)!
  const go = useStore(s => s.go)
  const club = game.clubs[game.userClubId]
  const waiting = pressWaiting(game)
  return (
    <>
      {waiting > 0 && (
        <div className="card" style={{ ...acc('var(--gold)') }}>
          <div className="fact-label">{t('dayroom.pressWaiting')}</div>
          <div className="meta">{t('dayroom.pressWaitingBody', { n: waiting })}</div>
          <button className="btn gold block" style={{ marginTop: 8 }} onClick={() => go('press')}>
            {t('dayroom.faceCameras')}
          </button>
        </div>
      )}
      {club && (
        <div className="card">
          <div className="fact-label">{t('dayroom.boardroom')}</div>
          <div className="meta">
            {t('dayroom.confidenceIn')}<b>{Math.round(club.boardConfidence)}%</b>
            {t(club.boardConfidence > 70 ? 'dayroom.moodEnjoying'
              : club.boardConfidence > 45 ? 'dayroom.moodSatisfied'
              : club.boardConfidence > 25 ? 'dayroom.moodSoon'
              : 'dayroom.moodOut')}
          </div>
          <div className="meta" style={{ marginTop: 2 }}>
            {t('dayroom.balanceLabel')}<b>{fmtMoney(club.balance)}</b>
            {t('dayroom.budgetLabel')}<b>{fmtMoney(club.budget)}</b>
          </div>
          <button className="btn ghost block" style={{ marginTop: 8 }} onClick={() => go('finances')}>
            {t('dayroom.financesObjectives')}
          </button>
        </div>
      )}
    </>
  )
}

function WednesdayBlocks() {
  const game = useStore(s => s.game)!
  const go = useStore(s => s.go)
  const club = game.clubs[game.userClubId]
  const offers = game.offers.filter(o => o.status === 'pending' && o.forUser).length
  const open = windowOpen(game.week)
  const expiring = club
    ? club.players.map(id => game.players[id]).filter(p => p && (p.contractEnds <= game.season || (p.wantsDeal ?? 0) > 0)).length
    : 0
  return (
    <>
      <div className="card">
        <div className="fact-label">{t('dayroom.market')}</div>
        <div className="meta">
          {t(open ? 'dayroom.windowOpen' : 'dayroom.windowShut')}
          {t('dayroom.marketBudgetPre')}<b>{fmtMoney(club?.budget ?? 0)}</b>{t('dayroom.marketBudgetEnd')}
        </div>
        {offers > 0 && (
          <div className="meta" style={{ marginTop: 3, color: 'var(--info)', fontWeight: 700 }}>
            {t('dayroom.bids', { n: offers })}
          </div>
        )}
        <button className="btn ghost block" style={{ marginTop: 8 }} onClick={() => go('transfers')}>
          {t('dayroom.transferCentre')}
        </button>
      </div>
      {/* deadline week gets said out loud, not implied by a date */}
      {(isDeadlineWeek(game.week) || isDeadlineWeek(nextWeek(game.week))) && (
        <div className="card" style={{ ...acc('var(--gold)') }}>
          <div className="fact-label">{t('dayroom.deadline')}</div>
          <div className="meta">{t(isDeadlineWeek(game.week) ? 'dayroom.deadlineBody' : 'dayroom.deadlineSoonBody')}</div>
        </div>
      )}
      {/* the agency's fresh rankings, the week they land (v1.1.3): the scout
          review the owner asked the week to show, surfaced where the week
          happens instead of behind the World menu */}
      {(() => {
        const at = game.agency?.at
        if (!at || at.season !== game.season || game.week - at.week < 0 || game.week - at.week > 1) return null
        const topSenior = game.agency?.seniors?.[0] != null ? game.players[game.agency.seniors[0]] : null
        const topKid = game.agency?.kids?.[0] != null ? game.players[game.agency.kids[0]] : null
        if (!topSenior && !topKid) return null
        return (
          <div className="card">
            <div className="fact-label">{t('dayroom.agencyFresh')}</div>
            {topSenior && (
              <div className="meta" style={{ padding: '2px 0' }}>
                {t('dayroom.agencyTopSenior')}<b>{topSenior.name}</b>
                {topSenior.clubId ? <span className="muted"> ({teamShort(game, topSenior.clubId)})</span> : null}
              </div>
            )}
            {topKid && (
              <div className="meta" style={{ padding: '2px 0' }}>
                {t('dayroom.agencyTopKid')}<b>{topKid.name}</b>
                {topKid.clubId ? <span className="muted"> ({teamShort(game, topKid.clubId)})</span> : null}
              </div>
            )}
            <button className="btn ghost block" style={{ marginTop: 8 }} onClick={() => go('scouting', 'seniors')}>
              {t('dayroom.agencyBtn')}
            </button>
          </div>
        )
      })()}
      {expiring > 0 && (
        <div className="card">
          <div className="fact-label">{t('dayroom.paperwork')}</div>
          <div className="meta">{t('dayroom.paperworkBody', { n: expiring })}</div>
          <button className="btn ghost block" style={{ marginTop: 8 }} onClick={() => go('squad')}>
            {t('dayroom.contracts')}
          </button>
        </div>
      )}
    </>
  )
}

function ThursdayBlocks() {
  const game = useStore(s => s.game)!
  const go = useStore(s => s.go)
  const club = game.clubs[game.userClubId]
  if (!club) return null
  const squad = club.players.map(id => game.players[id]).filter(p => p && !p.acad)
  const out = squad.filter(p => p.injury || p.bans > 0 || p.natSquad || p.onLoan).length
  const flat = squad.filter(p => p.morale <= 4.5).length
  const tired = squad.filter(p => p.cond < 75).length
  return (
    <>
      <div className="card">
        <div className="fact-label">{t('dayroom.trainingGround')}</div>
        <div className="meta">
          {out
            ? t('dayroom.availableOut', { fit: squad.length - out, all: squad.length, n: out })
            : t('dayroom.available', { fit: squad.length - out, all: squad.length })}
          {tired ? t('dayroom.tired', { n: tired }) : t('dayroom.fresh')}
        </div>
        <div className="meta" style={{ marginTop: 2 }}>
          {t('dayroom.emphasis')}<b>{game.matchPrep ? prepLabel(game.matchPrep) : t('dayroom.nothingSet')}</b>
        </div>
        <button className="btn ghost block" style={{ marginTop: 8 }} onClick={() => go('training')}>
          {t('dayroom.trainingStaff')}
        </button>
      </div>
      {/* THE PROBLEM IN THE XV, named (v1.1.3). This is the card the new
          Thursday stop exists for: when a picked man cannot play, the day
          says who, so the stop is a decision and not a notice. Mirrors the
          predicate in days.ts dayHasSomething - if one changes, change both. */}
      {(() => {
        const xv = club.tactic.lineup.slice(0, 15)
        const out = xv
          .map(id => (id != null ? game.players[id] : null))
          .filter(p => p && (p.injury || p.bans > 0 || p.natSquad || p.onLoan)) as NonNullable<typeof squad[0]>[]
        const tiredXv = xv
          .map(id => (id != null ? game.players[id] : null))
          .filter(p => p && p.cond < 72).length
        if (!out.length && tiredXv < 4) return null
        return (
          <div className="card" style={{ ...acc('var(--danger)') }}>
            <div className="fact-label">{t('dayroom.selection')}</div>
            {out.slice(0, 3).map(p => (
              <div key={p.id} className="meta" style={{ padding: '2px 0' }}>
                <span style={{ color: 'var(--danger)' }}><Glyph name="warning" /></span> <b>{p.name}</b> ({posName(p.pos)}) · {t(p.injury ? 'dayroom.selInjured' : p.bans > 0 ? 'dayroom.selBanned' : p.natSquad ? 'dayroom.selAway' : 'dayroom.selOnLoan')}
              </div>
            ))}
            {out.length > 3 && <div className="meta muted">{t('dayroom.selMore', { n: out.length - 3 })}</div>}
            {tiredXv >= 4 && <div className="meta" style={{ padding: '2px 0' }}>{t('dayroom.selTired', { n: tiredXv })}</div>}
            <button className="btn ghost block" style={{ marginTop: 8 }} onClick={() => go('squad')}>
              {t('dayroom.pickBtn')}
            </button>
          </div>
        )
      })()}
      {flat > 0 && (
        <div className="card">
          <div className="fact-label">{t('dayroom.dressingRoom')}</div>
          <div className="meta">{t('dayroom.dressingBody', { n: flat })}</div>
          <button className="btn ghost block" style={{ marginTop: 8 }} onClick={() => go('club', club.id)}>
            {t('dayroom.dressingRoomBtn')}
          </button>
        </div>
      )}
    </>
  )
}

function FridayBlocks() {
  const game = useStore(s => s.game)!
  const go = useStore(s => s.go)
  const club = game.clubs[game.userClubId]
  const fx = userFixtureThisWeek(game)
  const leagueId = club?.leagueId
  const others = leagueId
    ? game.fixtures.filter(f => f.compId === leagueId && f.week === game.week && !f.played
        && f.homeId !== game.userClubId && f.awayId !== game.userClubId).slice(0, 6)
    : []
  return (
    <>
      {fx && (() => {
        const home = fx.homeId === game.userClubId
        const oppId = home ? fx.awayId : fx.homeId
        const opp = game.clubs[oppId]
        const read = analystRead(game, oppId)
        return (
          <div className="card" style={{ ...acc('var(--gold)') }}>
            {/* "Tomorrow" only when it is: a Sunday kick-off is named by its date (1.8.15) */}
            <div className="fact-label">{fixtureDayOff(fx.id) === 1 && !fx.midweek ? fxDate(game.season, fx) : t('dayroom.tomorrow')}</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
              <CrestT g={game} teamId={oppId} size={26} />
              <b style={{ fontSize: '1rem' }}>
                {t(home ? 'dayroom.vHome' : 'dayroom.vAway', { club: opp?.name ?? teamShort(game, oppId) })}
              </b>
            </div>
            <div className="meta" style={{ marginTop: 3 }}>
              {compLabel(game.comps[fx.compId]?.name) ?? t('dayroom.friendly')} · {fx.venue
                ? t('dayroom.venueLine', { name: fx.venue.name, city: fx.venue.city })
                : home ? `${club?.stadium}` : `${opp?.stadium ?? t('dayroom.away')}`}
            </div>
            {/* WHO ARE THEY, RIGHT NOW (user: "it would be good to see A teams
                position in the league if its not a cup game and their last 5
                form guide so do they have momentum"). League games only - a cup
                tie's table place is noise. Momentum already reaches the pitch:
                every player carries a form rating that moves with results and
                feeds his match output, so a side on a run really is harder to
                beat - and an upset stays possible because form is one dial
                among many. */}
            {(() => {
              const lg = opp ? game.comps[opp.leagueId] : null
              if (!fx || !opp || fx.compId !== opp.leagueId || !lg) return null
              const pos = leaguePos(lg.table, oppId)
              const last5 = game.fixtures
                .filter(f => f.played && (f.homeId === oppId || f.awayId === oppId) && f.compId !== 'fr')
                .sort((a, b) => a.week - b.week).slice(-5)
                .map(f => {
                  const us = f.homeId === oppId ? f.homeScore : f.awayScore
                  const them = f.homeId === oppId ? f.awayScore : f.homeScore
                  return us > them ? 'W' : us < them ? 'L' : 'D'
                })
              if (!pos && !last5.length) return null
              return (
                <div className="meta" style={{ marginTop: 3 }}>
                  {pos ? t('dayroom.posInLeague', { pos: ord(pos), league: lg.short }) : ''}
                  {pos && last5.length ? ' · ' : ''}
                  {/* the class stays W/L/D - it is what colours the letter -
                      while the letter shown follows the language */}
                  {last5.length ? <>{t('dayroom.formLabel')} {last5.map((r, i) => (
                    <b key={i} style={{ color: r === 'W' ? 'var(--text-positive)' : r === 'L' ? 'var(--danger)' : 'var(--gold)', marginLeft: i ? 3 : 4 }}>
                      {t(r === 'W' ? 'common.w' : r === 'L' ? 'common.l' : 'common.d')}
                    </b>
                  ))}</> : ''}
                </div>
              )
            })()}
            {/* the eve of a final gets its own line: the one night of the
                season when the fixture card is not just a fixture card */}
            {fx.stage === 'F' && fx.compId !== 'fr' && (
              <div className="meta" style={{ marginTop: 3 }}>
                <span style={{ color: 'var(--gold)' }}><Glyph name="trophy" /></span> <b>{t('dayroom.theFinalB')}</b>
                {fx.venue ? t('dayroom.finalVenue', { n: fx.venue.capacity, venue: fx.venue.name }) : ''}
                {t('dayroom.finalRest')}
              </div>
            )}
            {/* the weight of the run, named on the eve (16C): once you are 8+
                unbeaten every opponent plays their cup final against you */}
            {(() => {
              const run = unbeatenRun(game, game.userClubId)
              if (run < 8 || fx.compId === 'fr') return null
              return (
                <div className="meta" style={{ marginTop: 3 }}>
                  <span style={{ color: 'var(--gold)' }}><Glyph name="shield" /></span> <b>{t('dayroom.unbeatenB', { n: run })}</b>{t('dayroom.unbeatenRest')}
                </div>
              )
            })()}
            {/* what the match is FOR (v1.1.3): the billing line the Home card
                and the tunnel already carry, said on the eve as well - the
                night the fixture is actually being thought about */}
            {(() => {
              const stakes = matchStakes(game, fx)
              return stakes ? (
                <div className="meta" style={{ marginTop: 6 }}>
                  <b style={{ color: 'var(--gold)' }}>{t('dayroom.billing')}</b> {stakes}
                </div>
              ) : null
            })()}
            {read && (
              <div className="meta" style={{ marginTop: 6 }}>
                <b style={{ color: 'var(--gold)' }}>{unitLabel(read.unit)}.</b> {analystClaim(read)}
              </div>
            )}
            <button className="btn ghost block" style={{ marginTop: 8 }} onClick={() => go('tactics')}>
              {t('dayroom.teamSheet')}
            </button>
          </div>
        )
      })()}
      {others.length > 0 && (
        <>
          <SectionTitle sub={t('dayroom.elsewhereSub')}>{t('dayroom.elsewhere')}</SectionTitle>
          <div className="card" style={{ padding: '4px 0' }}>
            {others.map(f => (
              <div key={f.id} className="day-fx">
                <span className="dfx-side">{teamShort(game, f.homeId)}</span>
                <CrestT g={game} teamId={f.homeId} size={15} />
                <span className="dfx-v">{t('common.v')}</span>
                <CrestT g={game} teamId={f.awayId} size={15} />
                <span className="dfx-side right">{teamShort(game, f.awayId)}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </>
  )
}
