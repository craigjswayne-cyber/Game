import { useEffect, useState, type ReactNode } from 'react'
import { genderOf } from '../../game/gender'
import { isDeadlineWeek } from '../../game/window'
import { useStore } from '../../store'
import { dismiss, dismissed, isOldPlayApp } from '../../game/shell'
import { snIdFor, snWeeksFor } from '../../game/schedule'
import { nationName } from '../../game/nations'
import { leaguePos } from '../../game/schedule'
import { arrangeFriendly, assistantFixtureThisWeek, natFixtureThisWeek, userFixtureThisWeek } from '../../game/season'
import { teamShort } from '../../game/matchEngine'
import { derbyName, rivalsOf } from '../../game/rivalries'
import { OBJECTIVE_DEFS } from '../../game/objectives'
import { dreamPct, dreamState } from '../../game/dream'
import { matchStakes, seasonTentpoles } from '../../game/stakes'
import { huntLine } from '../../game/living'
import { SectionTitle } from '../components'
import { InboxList } from './Inbox'
import { fixtureDayOff, formGuide, grudgeBetween, grudgeReason, fxDate, MIDWEEK_OFF, type Fixture, type GameState } from '../../game/model'
import { today } from '../../game/days'
import { ord, t, compLabel } from '../../game/i18n'
import { AdPlaceMark } from '../FloorAd'
import { tillOpen } from '../../game/monetise'
import { NAT_SQUAD_FLOOR, deskNat, natWindow, weeksToSquad } from '../../game/country'
import { canAnnounce } from '../../game/natwin'
import { Glyph } from '../glyphs'
import { COMMUNITY_URL } from '../../game/community'
import { buildDesk, deskText, type DeskRow } from '../../game/desk'
import { Chev, DeskDecisions, useDeskGo } from '../Desk'
import { acc } from '../accent'
import { FirstSteps } from '../FirstSteps'
import { surname } from '../../game/surname'
import '../styles/s9-home.css'


/**
 * ---- ONE ROW ON HOME (Craig, 12 Dec, the left option of his mockup) ----
 *
 * A label, the one value that answers it in quiet ink on the right, and a
 * chevron: a settings list. The value is what the old tile or panel showed
 * as its figure, cut to one short thing so the row never wraps at 360px
 * (anything longer is cut with an ellipsis rather than pushed to a second
 * line). An alert puts the value in the danger ink and nothing else.
 */
function HRow({ label, value, alert, gold, onClick, className, data }: {
  label: ReactNode; value?: ReactNode; alert?: boolean; gold?: boolean; onClick: () => void
  className?: string; data?: Record<string, string>
}) {
  return (
    <button className={`hm-row${className ? ` ${className}` : ''}${alert ? ' alert' : ''}${gold ? ' gold' : ''}`} onClick={onClick} {...data}>
      <span className="hm-l">{label}</span>
      {value != null && value !== '' && <span className="hm-v">{value}</span>}
      <Chev />
    </button>
  )
}

/** Days from today to a fixture's kick-off: the week apart, the fixture's
 *  own day (fixtureDayOff, or Wednesday for a midweek round) against the
 *  manager's day of the week (days.ts: Saturday is day 5). */
function daysTo(game: GameState, fx: Fixture): number {
  const off = fx.midweek ? MIDWEEK_OFF : fixtureDayOff(fx.id)
  return Math.max(0, (fx.week - game.week) * 7 + off - (today(game) - 5))
}

const whenLine = (n: number) => n === 0 ? t('home.whenToday') : n === 1 ? t('home.whenTomorrow') : t('home.whenIn', { n })

const upper1 = (s: string) => s ? s.charAt(0).toUpperCase() + s.slice(1) : s

export default function Home() {
  const game = useStore(s => s.game)!
  useStore(s => s.tick)
  const touch = useStore(s => s.touch)
  const go = useStore(s => s.go)
  const to = useDeskGo()
  // Home never marks a story read on the way past: reading is the inbox's
  // job (the old `openId` initialiser ate the appointment letter). The
  // welcome dialog lives in App, and the install cue is gone for good (it did
  // not work on the phones this is played on); Game Status exports a save.

  const club = game.clubs[game.userClubId]
  const fx = userFixtureThisWeek(game) ?? game.fixtures
    .filter(f => !f.played && f.week >= game.week && (f.homeId === club.id || f.awayId === club.id))
    .sort((a, b) => a.week - b.week)[0]
  // WHOSE SATURDAY IS THIS. On a week holding both a club fixture and a Test
  // the manager takes his country and the assistant takes the club, so the
  // club match must not invite a team sheet for a match he is not at.
  const assistantFx = assistantFixtureThisWeek(game)
  const assistants = !!assistantFx && !!fx && assistantFx.id === fx.id
  // THE TEST IS THE NEXT MATCH ON A TEST WEEK (1.9.14, "match week for club
  // got muddled with international"), with the club match one line under it
  // saying who has it.
  const testFx = natFixtureThisWeek(game)

  const desk = buildDesk(game)
  const row = (id: DeskRow['id']) => desk.rows.find(r => r.id === id)
  // shown on the first Home this device opens, and marked seen as it is shown
  const [firstHint] = useState(() => !dismissed('rm-first-hint'))
  useEffect(() => { if (firstHint) dismiss('rm-first-hint') }, [firstHint])
  // ASKED, NOT ASSUMED (1.9.12), and asked once per career (1.9.13): the
  // manager is a fact about the career, the device's last answer the default.
  const askPronoun = !game.pronounSet
  const setMgrGender = useStore(s => s.setMgrGender)

  // THE COUNTRY ROW (1.9.14, "the international element ... is hidden
  // away"), shared with the out-of-work Home: a national coach between clubs
  // still has Tests to run. Its value is the most pressing thing about the
  // job, in this order: the tour's coaching team still to name (1.9.16), the
  // camp open (or the squad ready to announce), the days until the squad is
  // named (owner: "could we have days til squad"), the next Test's date.
  const countryRow = game.natTeam && (() => {
    const side = deskNat(game) ?? game.natTeam
    const onTour = side === 'LIO'
    const mine = game.fixtures
      .filter(f => !f.played && (f.homeId === side || f.awayId === side))
      .sort((a, b) => a.week - b.week || a.id - b.id)
    const next = onTour ? (mine.find(f => f.week === mine[0]?.week && !f.tourMatch) ?? mine[0]) : mine[0]
    const w = natWindow(game)
    const wks = w ? null : weeksToSquad(game)
    const nudge = game.isles?.season === game.season && game.isles.answer === 'yes' && !game.isles.staffOut
    const value = nudge ? t('isles.staffTitle')
      : w ? (canAnnounce(game, NAT_SQUAD_FLOOR) ? t('natwin.announce') : t('home.campShort'))
      : wks != null && !onTour ? (wks <= 0 ? t('home.squadWeekShort') : t('home.squadInShort', { n: wks * 7 }))
      : next ? (next.week === game.week ? t('home.thisWeek') : fxDate(game.season, next))
      : ''
    return (
      <HRow data={{ 'data-tile': 'country' }} label={`${t('home.headCoach')} · ${nationName(onTour ? 'LIO' : game.natTeam)}`}
        value={value} gold={nudge || !!w || (wks != null && wks <= 1)} onClick={() => go('country')} />
    )
  })()

  if (game.unemployed) {
    return (
      <>
        <button className="card" style={{ ...acc('var(--gold)') }}
          onClick={() => go('jobs')}>
          <h3>{t('home.jobCentre')}</h3>
          {/* a national coach is not between jobs: he has one (owner, 1.9.16) */}
          <div className="meta">{t(game.natTeam ? 'home.clubJobsOpen' : 'home.betweenJobs', { n: game.vacancies.length })}</div>
        </button>
        {countryRow && <div className="hm ln hm-solo"><div className="hm-list">{countryRow}</div></div>}
        {/* With no club there is no summary to separate the inbox from, so it
            stays inline here. */}
        <SectionTitle sub={t('home.inboxSub')}>{t('home.inbox')}</SectionTitle>
        <InboxList compact />
        <div className="spacer" />
      </>
    )
  }

  // ---- the next match: who, where and when on one line ----
  const nextMatch = (() => {
    if (testFx) {
      const ours = testFx.homeId === game.natTeam || testFx.homeId === 'LIO'
      const opp = ours ? testFx.awayId : testFx.homeId
      const ha = testFx.venue ? t('home.neutralShort') : t(ours ? 'common.h' : 'common.a').toLowerCase()
      const testName = compLabel(game.comps[testFx.compId]?.name) ?? ''
      const testComp = `${testName}${testFx.stage ? `${testName ? ' · ' : ''}${stageName(testFx.stage)}` : ''}`
      return (
        <button className="hm-next desk-match" data-home-match data-desk-test onClick={() => go('country')}>
          <span className="hm-nx">
            <span className="hm-h">{t('home.yourTest')}</span>
            <span className="hm-fx">{t('home.nextVs', { club: game.clubs[opp]?.short ?? nationName(opp), ha, when: whenLine(daysTo(game, testFx)) })}</span>
          </span>
          <span className="hm-prep">{t('home.matchPrep')}</span>
          <Chev />
          {(testComp || testFx.venue) && (
            <span className="hm-sub hm-meta" data-home-meta>
              {testComp && <span className="hm-comp">{testComp}</span>}
              {testFx.venue && <span className="hm-venue">{testComp ? '\u00a0·\u00a0' : ''}{testFx.venue.name}</span>}
            </span>
          )}
          {assistantFx && (
            <span className="hm-sub" data-desk-assistant>
              {t('home.assistantHas', { home: teamShort(game, assistantFx.homeId), away: teamShort(game, assistantFx.awayId) })}
            </span>
          )}
        </button>
      )
    }
    if (!fx) return <BlankWeek hook={weekHook(game, fx)} />
    const home = fx.homeId === club.id
    const ha = fx.venue ? t('home.neutralShort') : t(home ? 'common.h' : 'common.a').toLowerCase()
    // THE MATCH IN WORDS (Craig, 12 Dec 11:33, "Yes to both"): what the desk
    // card said about it before the list, as quiet lines under the one line.
    // The competition and the ground share a line that never wraps: the
    // ground rides only if it fits beside the competition (.hm-meta).
    const comp = game.comps[fx.compId]
    const compName = compLabel(comp?.name) ?? (fx.compId === 'fr' ? t('common.clubFriendly') : '')
    const compLine = `${compName}${fx.stage ? `${compName ? ' · ' : ''}${stageName(fx.stage)}` : ''}`
    const venue = fx.venue?.name ?? game.clubs[fx.homeId]?.stadium ?? t('common.neutralVenue')
    const hook = weekHook(game, fx, true)
    // what this match means, the loudest true thing, this week only
    const stakes = fx.week === game.week ? matchStakes(game, fx) : null
    return (
      <button className="hm-next desk-match" data-home-match onClick={() => go(assistants ? 'country' : 'tactics', assistants ? undefined : 'prep')}>
        <span className="hm-nx">
          <span className="hm-h">{t(assistants ? 'home.assistantMatch' : 'home.nextMatch')}</span>
          <span className="hm-fx">{t('home.nextVs', { club: teamShort(game, home ? fx.awayId : fx.homeId), ha, when: whenLine(daysTo(game, fx)) })}</span>
        </span>
        {!assistants && <span className="hm-prep">{t('home.matchPrep')}</span>}
        <Chev />
        <span className="hm-sub hm-meta" data-home-meta>
          {compLine && <span className="hm-comp">{compLine}</span>}
          {venue && <span className="hm-venue">{compLine ? '\u00a0·\u00a0' : ''}{venue}</span>}
        </span>
        {hook.hook && <span className="hm-sub hm-hook" data-home-hook>{hook.hook}</span>}
        {stakes && <span className="hm-sub hm-stakes" data-home-stakes>{stakes}</span>}
        {/* the run the club is on, in words; the danger ink only for a run
            without a win, as the old chip had it */}
        {hook.streak && <span className={`hm-sub hm-streak${hook.winless ? ' bad' : ''}`} data-home-streak>{hook.streak}</span>}
        {/* the analyst's one hedged line on them, this week only (oppreport.ts) */}
        {desk.match?.analyst && <span className="hm-sub desk-analyst">{deskText(desk.match.analyst)}</span>}
        {assistants && <span className="hm-sub">{t('home.assistantTakesIt')}</span>}
      </button>
    )
  })()

  // ---- the values on the right of each row ----
  const money = row('money')
  const room = row('room')
  const season = row('season')
  const seasonPos = season?.lines[0]?.k === 'desk.seasonPos' ? Number(season.lines[0].v?.pos_o) : 0
  const recent = formGuide(game, club.id)
  const objs = (game.objectives ?? []).map(id => OBJECTIVE_DEFS.find(o => o.id === id)).filter(o => !!o)
  // one line per label at its nearest week, as the old panel listed them
  const ahead = seasonTentpoles(game).filter(tp => tp.week >= game.week)[0]
  const mine = (f: { homeId: string; awayId: string }) => f.homeId === club.id || f.awayId === club.id
  const lastFx = game.fixtures.filter(f => f.played && mine(f)).sort((a, b) => b.week - a.week)[0]
  const nextFx = game.fixtures.filter(f => !f.played && mine(f)).sort((a, b) => a.week - b.week)[0]
  const out = club.players.map(id => game.players[id]).filter(p => p?.injury).length
  const rival = rivalsOf(club.id).find(id => game.clubs[id])
  const rivalLast = rival ? game.fixtures.filter(f => f.played && f.compId !== 'fr' && (f.homeId === rival || f.awayId === rival))
    .sort((a, b) => b.week - a.week)[0] : undefined
  const score = (f: Fixture, side: string) => {
    const us = f.homeId === side ? f.homeScore : f.awayScore
    const them = f.homeId === side ? f.awayScore : f.homeScore
    return { us, them, r: us > them ? 'W' : us < them ? 'L' : 'D' }
  }
  const dream = dreamState(game)
  const hunt = huntLine(game) && game.hunt ? game.hunt : null
  const snId = snIdFor(genderOf(game))
  const snWks = snWeeksFor(genderOf(game))
  // the Championship on Home is a national coach's business (1.9.14)
  const snOn = !!game.natTeam && !!game.comps[snId] && game.week >= snWks[0] - 1 && game.week <= snWks[snWks.length - 1]
  const snPos = snOn ? leaguePos(game.comps[snId].table, game.natTeam!) : 0
  const thread = desk.thread

  return (
    <>
      {/* NO STADIUM ON TOP (Craig, 10 Dec 22:42). Home starts under the
          masthead's Continue, and since 12 Dec it is Craig's left option: the
          decisions, the next match, then one plain list with hairlines and
          chevrons. No boxes, no tiles, no icons beyond Discord's. */}
      <div className="hm ln no-scene">
      {askPronoun && (
        <div className="card pronoun-card" role="group" aria-label={t('settings.pronoun')}>
          <b>{t('settings.pronoun')}</b>
          <div className="meta" style={{ marginTop: 2 }}>{t('home.pronounLine')}</div>
          <div className="btn-row" style={{ marginTop: 8 }}>
            {(['m', 'w'] as const).map(g => (
              <button key={g} className="btn ghost pronoun-btn" style={{ flex: 1 }}
                onClick={() => setMgrGender(g)}>
                {t(g === 'w' ? 'settings.pronounShe' : 'settings.pronounHe')}
              </button>
            ))}
          </div>
        </div>
      )}
      {/* the core loop in one line, the first Home a device sees, then never */}
      {game.season === 0 && game.mgr.m === 0 && firstHint && (
        <div className="first-hint">
          <b>{t('home.hintBold')}</b> {t('home.hintRest')}
        </div>
      )}
      {/* THE DESK (game/desk.ts): what holds the week, one row each, then the
          match. data-desk and data-home-hero mark it for the probes. The open
          thread (a question the career is carrying this week) is the last row
          of the decisions: it is the one other thing here that asks him
          something, though Continue never waits on it. */}
      <section className="hm-top" data-desk data-home-hero>
        {(desk.decisions.length > 0 || thread) && (
          <div className="hm-dec">
            <h2 className="hm-h2">{t('home.decisions')}</h2>
            <DeskDecisions list={desk.decisions} />
            {thread && (
              <button className="hm-row" data-row="thread" onClick={() => to(thread.go)}>
                <span className="hm-l">{thread.lines.map(deskText).join(' · ')}</span>
                <Chev />
              </button>
            )}
          </div>
        )}
        {nextMatch}
      </section>
      {/* the first season's checklist, until it is done or skipped */}
      <FirstSteps />
      {/* THE OLD PLAY APP IS BEING REPLACED (v1.2.9): asked once, inside the
          old wrapper only, to back up before the update. */}
      {isOldPlayApp() && !dismissed('rm-twa-warned') && (
        <div className="card" style={{ ...acc('var(--danger)') }}>
          <div className="fact-label">{t('home.handoverTitle')}</div>
          <div className="meta" style={{ marginTop: 3 }}>{t('home.handoverBody')}</div>
          <div className="btn-row" style={{ margin: '10px 0 0' }}>
            <button className="btn ghost" onClick={() => { dismiss('rm-twa-warned'); touch() }}>{t('home.handoverLater')}</button>
            <button className="btn gold" style={{ flex: 1.6 }} onClick={() => go('saves')}>{t('home.handoverGo')}</button>
          </div>
        </div>
      )}
      <nav className="hm-list" aria-label={t('home.listLabel')}>
        {/* the Test job first: it is the pinnacle (owner) and was the first
            tile of the old grid */}
        {countryRow}
        {snOn && (
          <HRow data={{ 'data-tile': 'nations' }} label={compLabel(game.comps[snId]?.name) ?? t('home.theChampionship')}
            value={snPos > 0 && game.comps[snId].table.some(r => r.p > 0) ? ord(snPos) : ''} onClick={() => go('nations')} />
        )}
        {game.review && game.review.season === game.season - 1 && game.week <= 6 && (
          <HRow data={{ 'data-tile': 'annual' }} label={t('home.annualOut')} onClick={() => go('seasonreview')} />
        )}
        {/* THE STORE where it always sat, at the top of the club's rows, now
            a plain row like the rest (AI design audit 19). tillOpen() like
            every purchase surface, so the web build renders nothing here,
            which is the promise storeprobe holds. The line under the word
            (v1.2.5, a friend could not find the store) rides as its value. */}
        {tillOpen() && (
          <HRow className="store-card" onClick={() => go('supporter')}
            label={<span className="store-word">{t('home.storeLabel')}</span>}
            value={<span className="store-sub">{t('home.storeSub')}</span>} />
        )}
        {money && (
          <HRow data={{ 'data-row': 'money' }} label={t(money.label)} value={deskText(money.lines[0])} alert={money.alert} onClick={() => to(money.go)} />
        )}
        {room && (
          <HRow data={{ 'data-row': 'room' }} label={t(room.label)} alert={room.alert} onClick={() => to(room.go)}
            value={upper1(t(String(room.lines[0].v?.word_k ?? '')))} />
        )}
        {season && (
          <HRow data={{ 'data-row': 'season' }} label={t(season.label)} value={seasonPos > 0 ? ord(seasonPos) : ''} alert={season.alert} onClick={() => to(season.go)} />
        )}
        <HRow data={{ 'data-w': 'form' }} label={t('home.wForm')} onClick={() => go('fixtures')}
          value={recent.length ? (
            <span className="hm-form">
              {/* the class stays W/L/D - it colours the letter - while the
                  letter follows the language (V/N/D in French) */}
              {recent.map((r, i) => <span key={i} className={`form-pip ${r}`}>{t(r === 'W' ? 'common.w' : r === 'L' ? 'common.l' : 'common.d')}</span>)}
            </span>
          ) : t('home.noGames')} />
        <HRow data={{ 'data-w': 'board' }} label={t('home.wBoard')} value={`${Math.round(club.boardConfidence)}%`} onClick={() => go('report')} />
        {(() => {
          const m = game.fanMood ?? 60
          const word = t(m >= 80 ? 'home.fanBouncing' : m >= 62 ? 'home.fanBehind' : m >= 45 ? 'home.fanWatching' : m >= 30 ? 'home.fanRestless' : 'home.fanMutinous')
          return <HRow data={{ 'data-w': 'fans' }} label={t('home.wFans')} value={upper1(word)} alert={m < 30} onClick={() => go('club', club.id)} />
        })()}
        {/* A TICK MEANS DONE (ObjectiveDef.banked): "on track" counts what is
            met today, as the old card's heading did */}
        {objs.length > 0 && (
          <HRow data={{ 'data-tile': 'objectives' }} label={t('home.objectivesRow')} onClick={() => go('finances')}
            value={t('home.objOnTrack', { met: objs.filter(o => o!.met(game)).length, total: objs.length })} />
        )}
        {ahead && (
          <HRow data={{ 'data-tile': 'ahead' }} label={t('home.aheadRow')} onClick={() => go('fixtures')}
            value={`${ahead.label}${ahead.week === game.week ? t('home.tentpoleThisWeek') : t('home.tentpoleIn', { n: ahead.week - game.week })}`} />
        )}
        {/* the last score, or before the first match the first fixture */}
        <HRow data={{ 'data-tile': 'fixtures' }} label={t('home.fixturesRow')} onClick={() => go('fixtures')}
          value={lastFx ? (() => {
            const s = score(lastFx, club.id)
            return <>{teamShort(game, lastFx.homeId === club.id ? lastFx.awayId : lastFx.homeId)} <b className={`hm-res ${s.r}`}>{s.us}-{s.them}</b></>
          })() : nextFx ? `${teamShort(game, nextFx.homeId === club.id ? nextFx.awayId : nextFx.homeId)} (${t(nextFx.homeId === club.id ? 'common.h' : 'common.a').toLowerCase()})` : ''} />
        <HRow data={{ 'data-tile': 'medical' }} label={t('home.medicalRow')} onClick={() => go('medical')}
          value={out ? t('home.medOut', { n: out }) : t('home.allFit')} />
        {/* rival watch: their result read from our side, so their loss is
            the green one */}
        {rival && (
          <HRow data={{ 'data-tile': 'rival' }} label={t('home.rivalWatch')} onClick={() => go('club', rival)}
            value={<>{teamShort(game, rival)}{rivalLast && (() => {
              const s = score(rivalLast, rival)
              return <> <b className={`hm-res ${s.r === 'W' ? 'L' : s.r === 'L' ? 'W' : 'D'}`}>{t(s.r === 'W' ? 'common.w' : s.r === 'L' ? 'common.l' : 'common.d')} {s.us}-{s.them}</b></>
            })()}</>} />
        )}
        {/* THE DREAM (dream.ts): the reason for the save, every week, absent
            on a career started before dreams existed */}
        {dream && (
          <HRow data={{ 'data-tile': 'dream' }} label={t(dream.progress.done ? 'home.dreamDone' : 'home.dream')}
            value={`${dreamPct(dream.progress)}%`} onClick={() => go('legacy')} />
        )}
        {/* THE CIRCLING (living.ts): a rival building towards a bid for your
            best player, said from the first paragraph of paper talk */}
        {hunt && (
          <HRow data={{ 'data-tile': 'circling' }} label={t('home.circling')} alert onClick={() => go('transfers')}
            value={`${game.clubs[hunt.clubId]?.short ?? ''} · ${surname(game.players[hunt.playerId]?.name ?? '')}`} />
        )}
        {/* THE COMMUNITY, AT THE FOOT OF HOME (owner, 1.8.1): a plain link
            opened outside the game (game/community.ts), the last row */}
        <a className="hm-row home-community" href={COMMUNITY_URL} target="_blank" rel="noopener noreferrer">
          <span className="hm-l"><Glyph name="gossip" /> {t('menu.community')}</span>
          <Chev />
        </a>
      </nav>
      {/* Renders nothing unless a packaged shell has attached an ad provider
          (game/monetise.ts): the foot of Home, where nobody is mid-decision */}
      <AdPlaceMark place="home-foot" />
      </div>
      <div className="spacer" />
    </>
  )
}

/**
 * ---- A WEEK WITH NO MATCH, IN THE HERO (1.9.0) ----
 *
 * The match is the hero's second half; on a week without one, what stood in
 * for it were two gold-edged cards further down: why the week matters with the
 * run the club is on, and the friendlies that could be arranged. The friendly
 * is the one thing to DO on such a week, so both ride in the hero now, in the
 * match's place, with the same words and the same chips.
 */
function BlankWeek({ hook }: { hook: ReturnType<typeof weekHook> }) {
  const game = useStore(s => s.game)!
  const touch = useStore(s => s.touch)
  const club = game.clubs[game.userClubId]
  const idle = game.unemployed ? [] : Object.values(game.clubs)
    .filter(c => c.id !== club.id &&
      !game.fixtures.some(f => f.week === game.week && !f.played && (f.homeId === c.id || f.awayId === c.id)))
    .sort((a, b) => Math.abs(a.rep - club.rep) - Math.abs(b.rep - club.rep))
    .slice(0, 3)
  if (!hook.hook && !hook.streak && !idle.length) return null
  return (
    <div className="desk-match desk-blank">
      {(hook.hook || hook.streak) && (
        <div className="desk-mhead">
          {hook.hook && <b style={{ fontSize: '0.8125rem', color: hook.winless ? 'var(--text-negative)' : undefined }}>{hook.hook}</b>}
          {hook.streak && <span className="chip" style={{ marginLeft: 'auto', fontWeight: 700, color: hook.winless ? 'var(--text-negative)' : undefined }}>{hook.streak}</span>}
        </div>
      )}
      {idle.length > 0 && (
        <>
          <div className="fact-label" style={{ marginTop: hook.hook || hook.streak ? 6 : 0 }}>{t('home.blankWeekend')}</div>
          <div className="meta" style={{ marginBottom: 6 }}>
            {t('home.blankSub')}
          </div>
          <div className="chips" style={{ padding: 0 }}>
            {idle.map(c => (
              <button key={c.id} className="chip" onClick={() => { arrangeFriendly(game, c.id); touch() }}>
                {t('home.friendlyChip', { club: c.short, rep: c.rep })}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

/** Shared with Tables, Fixtures and MatchDay, which is why it lives in the
 *  common namespace rather than under home. */
export function stageName(s: string): string {
  const key = { R16: 'common.stageR16', QF: 'common.stageQF', SF: 'common.stageSF', BRZ: 'common.stageBRZ', F: 'common.stageF', BAR: 'common.stageBAR' }[s]
  return key ? t(key) : s
}

/**
 * THE SAME ROUND, FOR A ROW RATHER THAN A HEADLINE.
 *
 * A fixtures row is competition, then round, then the score, and the score is
 * the thing being looked for. "Continental Cup Quarter-Final" spent the whole
 * width before the score was reached, so on a phone the result was off the
 * right-hand edge and the row had to be scrolled to be read at all - reported
 * with a screenshot of exactly that.
 *
 * The long names stay where they belong, on the match card and the draw, where
 * a semi-final should be called a semi-final. This is only for the list.
 */
export function stageShort(s: string): string {
  const key = { R16: 'common.stageR16Short', QF: 'common.stageQFShort', SF: 'common.stageSFShort', BRZ: 'common.stageBRZShort', F: 'common.stageFShort', BAR: 'common.stageBARShort' }[s]
  return key ? t(key) : s
}

/** Why THIS week matters, and the run the club is on: the line that used to
 *  be a card of its own above the fixture and now rides inside it. */
function weekHook(game: GameState, fx: Fixture | undefined, quiet = false): { hook: string | null; streak: string | null; winless: boolean } {
  const club = game.clubs[game.userClubId]
  const grudge = fx ? grudgeBetween(game, fx.homeId, fx.awayId) : null
  const derby = fx ? derbyName(fx.homeId, fx.awayId) : null
  // `quiet`: the same hook in sentence case, for the quiet lines under the
  // next match (the blank week keeps its bold capitals)
  const hook = derby ? (quiet ? t('home.derbyLine', { derby }) : t('home.derbyWeek', { derby: derby.toUpperCase() }))
    : grudge ? t(quiet ? 'home.grudgeLine' : 'home.grudge', { reason: grudgeReason(grudge) })
    : fx?.stage ? t(quiet ? 'home.knockoutLine' : 'home.knockout', { stage: stageName(fx.stage) })
    : isDeadlineWeek(game.week) ? t(quiet ? 'home.deadlineLine' : 'home.deadlineWeek')
    : null
  if (!club) return { hook, streak: null, winless: false }
  // streak framing: the cheapest dopamine in sport
  const res = game.fixtures.filter(f => f.played && (f.homeId === club.id || f.awayId === club.id) && f.compId !== 'fr')
    .sort((a, b) => b.week - a.week)
  let unbeaten = 0, winless = 0
  for (const f of res) {
    const us = f.homeId === club.id ? f.homeScore : f.awayScore
    const them = f.homeId === club.id ? f.awayScore : f.homeScore
    if (us >= them && winless === 0) unbeaten++
    else if (us <= them && unbeaten === 0) winless++
    else break
  }
  const streak = unbeaten >= 3 ? t('home.unbeaten', { n: unbeaten }) : winless >= 3 ? t('home.winless', { n: winless }) : null
  return { hook, streak, winless: winless >= 3 }
}
