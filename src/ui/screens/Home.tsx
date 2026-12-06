import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { genderOf } from '../../game/gender'
import { isDeadlineWeek } from '../../game/window'
import { useStore } from '../../store'
import { dismiss, dismissed, isOldPlayApp } from '../../game/shell'
import { snIdFor, snWeeksFor } from '../../game/schedule'
import { nationName } from '../../game/nations'
import { Flag } from '../flags'
import { leaguePos, sortTable } from '../../game/schedule'
import { arrangeFriendly, assistantFixtureThisWeek, natFixtureThisWeek, userFixtureThisWeek } from '../../game/season'
import { teamShort } from '../../game/matchEngine'
import { derbyName, rivalsOf } from '../../game/rivalries'
import { OBJECTIVE_DEFS } from '../../game/objectives'
import { dreamNote, dreamPct, dreamState, dreamTitle } from '../../game/dream'
import { matchStakes, seasonTentpoles } from '../../game/stakes'
import { huntLine } from '../../game/living'
import { CrestT, SectionTitle } from '../components'
import { InboxList } from './Inbox'
import { formGuide, grudgeBetween, grudgeReason, fxDate, type Fixture, type GameState } from '../../game/model'
import { natRankOrder } from '../../game/natrank'
import { ord, t, compLabel } from '../../game/i18n'
import { AdPlaceMark } from '../FloorAd'
import { tillOpen } from '../../game/monetise'
import { NAT_SQUAD_FLOOR, deskNat, natWindow, weeksToSquad } from '../../game/country'
import { canAnnounce } from '../../game/natwin'
import { FanFace, Glyph } from '../glyphs'
import { COMMUNITY_URL } from '../../game/community'
import { buildDesk, deskText } from '../../game/desk'
import { DeskCard, DeskTile, deskRows } from '../Desk'
import { rowNav } from '../rowNav'
import { acc } from '../accent'
import { FirstSteps } from '../FirstSteps'
import { surname } from '../../game/surname'
import { dayAbbr, fixtureDayOff, MIDWEEK_OFF, monthName, seasonStart } from '../../game/model/calendar'
import { dayHasSomething, today, type DayIndex } from '../../game/days'
import { fmtMoney } from '../../game/model'
import { dayOf } from '../../game/postpone'
import HomeScene, { homeSceneOn } from '../HomeScene'
import '../styles/s9-home.css'


/**
 * NO TILE ALONE ON HALF A ROW (1.9.0, tabletprobe). The tiles' grid has two
 * columns on a phone and as many as fit on a tablet, so how many land in the
 * last row depends on the glass. CSS cannot say "the last item takes what is
 * left of its row" on an auto-fill grid, so after layout the last tile is
 * stretched from the column it landed in to the end of the row, and put back
 * when the grid changes shape.
 */
function useFillLastRow(tick: unknown) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const g = ref.current
    if (!g) return
    const fit = () => {
      const kids = [...g.children] as HTMLElement[]
      const last = kids[kids.length - 1]
      if (!last) return
      last.style.gridColumn = ''
      const cols = getComputedStyle(g).gridTemplateColumns.split(' ').filter(Boolean)
      if (cols.length < 2) return
      const lb = last.getBoundingClientRect()
      const sameRow = kids.filter(k => k !== last && Math.abs(k.getBoundingClientRect().top - lb.top) < 2)
      // where it landed: one past the furthest right of its row-mates, or 1
      const gb = g.getBoundingClientRect()
      const colW = (gb.width - parseFloat(getComputedStyle(g).paddingLeft) - parseFloat(getComputedStyle(g).paddingRight)) / cols.length
      const start = sameRow.length
        ? Math.round((Math.max(...sameRow.map(k => k.getBoundingClientRect().right)) - gb.left - parseFloat(getComputedStyle(g).paddingLeft)) / colW) + 1
        : 1
      if (start <= cols.length && lb.right < gb.right - parseFloat(getComputedStyle(g).paddingRight) - colW / 2) last.style.gridColumn = `${start} / -1`
    }
    fit()
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(fit) : null
    ro?.observe(g)
    return () => ro?.disconnect()
  }, [tick])
  return ref
}

export default function Home() {
  const game = useStore(s => s.game)!
  const tilesRef = useFillLastRow(useStore(s => s.tick))
  // The unread count and its headline moved into the desk's decisions
  // (game/desk.ts), which counts with the reader's own predicate (inInbox) and
  // serves the queue through openInbox, oldest first, as the old cue did.
  const touch = useStore(s => s.touch)
  const go = useStore(s => s.go)
  // ---- Home no longer eats a story on the way past ----
  //
  // There used to be an `openId` state here whose initialiser marked the oldest
  // unread story as READ, left over from when Home was the inbox. Nothing rendered
  // it any more, so every arrival at Home silently consumed one unread message and
  // showed it nowhere: on a fresh career that was the letter appointing you, and
  // the manager's first sight of his own inbox began at story two (user: "it has
  // already shared a scout report so you wouldnt see it"). Reading is the inbox's
  // job and the inbox does it on a tap.
  // the welcome dialog moved out to App: it is an overlay over the whole game,
  // not a piece of the Home screen, and it needed to be re-openable (blocker A2)

  // There was a "keep this career safe" cue here with a one-tap Install button.
  // The install did not work on the phones this game is played on, so the whole
  // card is gone (user: "the install to your device doesnt work, remove this from
  // the game"). Save durability still has its route: Game Status exports the
  // career to a file, and the handbook's save entry says why that matters on
  // Safari.

  const club = game.clubs[game.userClubId]
  const fx = userFixtureThisWeek(game) ?? game.fixtures
    .filter(f => !f.played && f.week >= game.week && (f.homeId === club.id || f.awayId === club.id))
    .sort((a, b) => a.week - b.week)[0]
  const comp = fx ? game.comps[fx.compId] : null
  const isThisWeek = fx && fx.week === game.week
  // WHOSE SATURDAY IS THIS. On a week holding both a club fixture and a Test
  // the manager takes his country (season.userMatchThisWeek) and the assistant
  // takes the club - so this card must stop inviting a team sheet for a match
  // the manager is not at (user: "it showed my club game, I ran it and it
  // played another international game").
  const assistantFx = assistantFixtureThisWeek(game)
  const assistants = !!assistantFx && !!fx && assistantFx.id === fx.id
  // ---- THE TEST IS THE HERO ON A TEST WEEK (1.9.14) ----
  // Player feedback, from a manager with a club and a country: "match week for
  // club got muddled with international". The card above was relabelled
  // "Assistant's match" in an earlier round, but it was still the club fixture
  // in the hero's place, with the Test the manager actually coaches a tile
  // further down. Now the Test takes the hero and the club match is one line
  // under it, saying who has it.
  const testFx = natFixtureThisWeek(game)

  // hub widgets: form pips, the board and the fans. The pips sort by week
  // inside formGuide - see its comment for the W W W W W screenshot this
  // array-order slice put on the Home screen. League position and money are
  // the desk's season and finance rows now.
  const recent = formGuide(game, club.id)

  const desk = buildDesk(game)
  // shown on the first Home this device opens, and marked seen as it is
  // shown, so the next visit is the dashboard alone
  const [firstHint] = useState(() => !dismissed('rm-first-hint'))
  useEffect(() => { if (firstHint) dismiss('rm-first-hint') }, [firstHint])
  const hook = weekHook(game, fx)
  // ASKED, NOT ASSUMED (1.9.12). Player report from a women's career: "the
  // app assumes I am male as a manager". The choice has lived in Settings
  // since v1.5.3 and still does, but a career started on "he" without being
  // asked, and nothing said the setting was there. So Home asks once, until
  // either button is pressed here or in Settings. A save that has never had
  // it chosen, on a device that has never answered, is asked - which takes
  // in a career already under way from before this card existed.
  //
  // EVERY CAREER, NOT EVERY DEVICE (1.9.13, owner: "make sure the he/she
  // shows for the mens manager too as they can be male/female if a women
  // manages a mens team"). The card also stood down once the DEVICE had ever
  // answered, so a woman who chose She in one career, or a tester who tried
  // the women's game first, was never asked in the next one: the new men's
  // career just took the last answer. The manager is a fact about the career,
  // so each career asks once, the device's last answer already on as the
  // default. It changes only how the game talks about and to the manager:
  // a men's world is still men (i18n.ts, the `_w` axis, subjectprobe.ts).
  const askPronoun = !game.pronounSet
  // THE GROUNDS ON TOP (2.0 stage 7): drawn where the phone can; anything else,
  // or a failure to start, and Home is the glass Home below it, as it was
  const [scene, setScene] = useState(homeSceneOn)
  const setMgrGender = useStore(s => s.setMgrGender)

  // the country desk tile, shared with the out-of-work Home: a national coach
  // between clubs still has Tests to run (1.9.14)
  const countryTile = game.natTeam && (() => {
        // ON TOUR THE TILE IS THE TOUR'S (1.9.16): it read "Head coach ·
        // England · Australia v England · this week belongs to your country"
        // in the week of the first tour match, which the assistant has
        const side = deskNat(game) ?? game.natTeam
        const onTour = side === 'LIO'
        const mine = game.fixtures
          .filter(f => !f.played && (f.homeId === side || f.awayId === side))
          .sort((a, b) => a.week - b.week || a.id - b.id)
        const next = onTour ? (mine.find(f => f.week === mine[0]?.week && !f.tourMatch) ?? mine[0]) : mine[0]
        const nm = (id: string) => game.clubs[id]?.name ?? (id === 'LIO' ? t('isles.short') : nationName(id))
        const rank = natRankOrder(game).indexOf(game.natTeam) + 1
        const testWeek = next && next.week === game.week
        return (
          <button className="home-tile wide" data-tile="country" onClick={() => go('country')}>
            <span className="ht-l">
              {onTour
                ? <>{t('home.headCoach')} · {nationName('LIO')}</>
                : <>{t('home.headCoach')} · {nationName(game.natTeam)}{rank > 0 ? t('home.worldNo', { rank }) : ''}{game.natConfidence != null ? t('home.unionPct', { pct: Math.round(game.natConfidence) }) : ''}</>}
            </span>
            {/* the tour office is open and he has not named his coaches (1.9.16) */}
            {game.isles?.season === game.season && game.isles.answer === 'yes' && !game.isles.staffOut && (
              <span className="ht-s" data-tour-nudge style={{ fontWeight: 700, color: 'var(--gold)' }}>{t('isles.office')}: {t('isles.staffTitle')}</span>
            )}
            {next ? (
              <>
                <span className="ht-v">
                  {!game.clubs[next.homeId] && <Flag code={next.homeId} size={17} />} {nm(next.homeId)} {t('common.v')} {!game.clubs[next.awayId] && <Flag code={next.awayId} size={17} />} {nm(next.awayId)}
                </span>
                <span className="ht-s">
                  {onTour
                    ? `${next.stage ? stageName(next.stage) + ' · ' : ''}${fxDate(game.season, next)}`
                    : testWeek ? t(game.unemployed ? 'home.testWeekNatOnly' : 'home.testWeek') : t('home.nextTest', { date: fxDate(game.season, next) })}
                </span>
                {/* DAYS UNTIL THE SQUAD (owner: "could we have days til squad
                    work"). The window calendar always knew this and never said
                    it, so a Test job spent most of a season looking like
                    nothing was happening between fixtures. Three states, in
                    order of urgency: camp open with places to fill, the week
                    the party is named, and the countdown to the next one. */}
                {(() => {
                  const w = natWindow(game)
                  if (onTour && !w) return null
                  if (w) {
                    return (
                      <span className="ht-s" style={{ fontWeight: 700, color: 'var(--gold)' }}>
                        {canAnnounce(game, NAT_SQUAD_FLOOR)
                          ? t('natwin.announce')
                          : t('home.campOpen', { n: (game.natSquads[side!] ?? []).length, size: w.size })}
                      </span>
                    )
                  }
                  const wks = weeksToSquad(game)
                  if (wks == null) return null
                  return (
                    <span className="ht-s" style={{ fontWeight: 700, color: wks <= 1 ? 'var(--gold)' : undefined }}>
                      {wks <= 0
                        ? t('home.squadThisWeek', { nat: nationName(game.natTeam!) })
                        : t('home.squadIn', { n: wks * 7 })}
                    </span>
                  )
                })()}
              </>
            ) : (
              <span className="ht-s">{t('home.noTest')}</span>
            )}
          </button>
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
        {countryTile && <div className="card-grid home-tiles">{countryTile}</div>}
        {/* With no club there is no summary to separate the inbox from, so it
            stays inline here. */}
        <SectionTitle sub={t('home.inboxSub')}>{t('home.inbox')}</SectionTitle>
        <InboxList compact />
        <div className="spacer" />
      </>
    )
  }

  return (
    <>
      {scene && (
        <HomeScene game={game} fx={testFx ? undefined : isThisWeek && !assistants ? fx : undefined} onFail={() => setScene(false)}>
          <SceneTop game={game} />
          <div className="hs-foot">
            <SceneMatch game={game} fx={fx} testFx={testFx} assistantFx={assistantFx} assistants={assistants}
              isThisWeek={!!isThisWeek} hook={hook} desk={desk} />
            <SceneActions />
          </div>
        </HomeScene>
      )}
      {/* THE FIRST THREE WEEKS TELL YOU WHAT THE GAME IS.
          Found in the studio audit: nothing teaches the core loop. The tutorial
          is one dismissible panel, and a new manager lands on a dashboard of
          board confidence, fan mood, objectives, money and mail with no way to
          know which of it is a job and which is a readout. One line, for three
          weeks of a first season, then it is gone for good. */}
      {/* ONCE (1.9.2, owner: "show once then move hints to a question
          mark"): the first Home a device sees, then never again (FirstHint) */}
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
      {game.season === 0 && game.mgr.m === 0 && firstHint && (
        <div className="first-hint">
          <b>{t('home.hintBold')}</b> {t('home.hintRest')}
        </div>
      )}
      {/* THE DESK (1.8.2, game/desk.ts): what holds the week first, then the
          match, then one line each on the rest of the club, then Continue.

          ---- ONE HERO, THEN A GRID (1.9.0) ----
          Home was a stack of a dozen cards of one size, half of them edged in
          the same gold, so nothing on it said "this first". The desk is the
          hero now: the decisions and the match (or, on a blank weekend, the
          friendly to arrange), the one place a manager acts this week. Every
          other card is a compact tile in the status grid below it, each still
          a button to the door it always opened, and the gold edge is kept for
          the hero while something waits on him (Desk.tsx). */}
      {/* THE TOP OF HOME (2.0 stage 9, the Home mockup): the next match as
          its own glass panel, what is waiting on the manager under it, and the
          week's days under that. One hero, as before: the three panels share
          the [data-home-hero] the probes find. Everything the old desk match
          block said is still said, in the same order of importance. */}
      {/* ON THE GROUNDS (stage 7) the next match is the scene's own glass card, so the
          hero under it is what waits on the manager and the week's days */}
      {scene ? (
        <div className="h9-top" data-home-hero>
          <DeskCard desk={desk} hero inner match={!testFx && !fx ? <BlankWeek hook={hook} /> : null} />
          <DayRail game={game} fx={testFx ?? (isThisWeek ? fx : undefined)} />
        </div>
      ) : <div className="h9-top" data-home-hero>
      {testFx ? (
        <div className="card h9-match desk-match" data-desk-test {...rowNav(() => go('country'))}>
          <div className="h9-mhead">
            <span className="h9-label">
              {t('home.yourTest')}{compLabel(game.comps[testFx.compId]?.name) ? ` · ${compLabel(game.comps[testFx.compId]?.name)}` : ''}{testFx.stage ? ` · ${stageName(testFx.stage)}` : ''}
            </span>
            <DaysTo game={game} fx={testFx} />
          </div>
          <h3 className="fx-line h9-teams">
            <span className="h9-side"><Flag code={testFx.homeId} size={24} /><span className="h9-name">{game.clubs[testFx.homeId]?.name ?? nationName(testFx.homeId)}</span></span>
            <span className="h9-v">{t('common.v')}</span>
            <span className="h9-side away"><span className="h9-name">{game.clubs[testFx.awayId]?.name ?? nationName(testFx.awayId)}</span><Flag code={testFx.awayId} size={24} /></span>
          </h3>
          <div className="h9-where">
            {fxDate(game.season, testFx)}{testFx.venue ? t('home.atNeutral') : testFx.homeId === game.natTeam || testFx.homeId === 'LIO' ? t('home.atHome') : t('home.atAway')}
          </div>
          <div className="desk-hook"><b>{t('home.testHook')}</b></div>
          {assistantFx && (
            <div className="muted" data-desk-assistant style={{ marginTop: 6 }}>
              {t('home.assistantHas', { home: teamShort(game, assistantFx.homeId), away: teamShort(game, assistantFx.awayId) })}
            </div>
          )}
        </div>
      ) : fx ? (
        <div className="card h9-match desk-match" data-home-match {...rowNav(() => go(assistants ? 'country' : 'squad'))}>
          <div className="h9-mhead">
            <span className="h9-label">
              {t(assistants ? 'home.assistantMatch' : 'home.nextMatch')} · {compLabel(comp?.name) ?? (fx.compId === 'fr' ? t('common.clubFriendly') : '')}{fx.stage ? ` · ${stageName(fx.stage)}` : ''}
            </span>
            <DaysTo game={game} fx={fx} />
          </div>
          {/* the crests ride outside the names, as on a programme cover; a
              long pair wraps under itself rather than losing letters */}
          <h3 className="fx-line h9-teams">
            <span className="h9-side"><CrestT g={game} teamId={fx.homeId} size={30} mr={0} /><span className="h9-name">{teamShort(game, fx.homeId)}</span></span>
            <span className="h9-v">{t('common.v')}</span>
            <span className="h9-side away"><span className="h9-name">{teamShort(game, fx.awayId)}</span><CrestT g={game} teamId={fx.awayId} size={30} mr={0} /></span>
          </h3>
          <div className="h9-where">
            {fx.venue?.name ?? game.clubs[fx.homeId]?.stadium ?? t('common.neutralVenue')} · {fxDate(game.season, fx)}
            {fx.venue ? t('home.atNeutral') : fx.homeId === club.id ? t('home.atHome') : t('home.atAway')}
          </div>
          {/* why this week matters, and the run the club is on */}
          {(hook.hook || hook.streak) && (
            <div className="desk-hook">
              {hook.hook && <b>{hook.hook}</b>}
              {hook.streak && <span className="chip h9-streak" style={{ color: hook.winless ? 'var(--text-negative)' : undefined }}>{hook.streak}</span>}
            </div>
          )}
          {/* WHAT THIS MATCH MEANS: the loudest true thing, this week only */}
          {isThisWeek && (() => {
            const bill = matchStakes(game, fx)
            return bill ? <div className="desk-stakes">{bill}</div> : null
          })()}
          {/* the analyst's one line on them, this week only (oppreport.ts) */}
          {desk.match?.analyst && (
            <div className="desk-analyst h9-analyst">{deskText(desk.match.analyst)}</div>
          )}
          {(assistants || !isThisWeek) && (
            <div className="muted" style={{ marginTop: 6 }}>
              {assistants ? t('home.assistantTakesIt') : t('home.noMatchWeek')}
            </div>
          )}
          <StandingRow game={game} />
        </div>
      ) : null}
      <DeskCard desk={desk} hero inner match={!testFx && !fx ? <BlankWeek hook={hook} /> : null} />
      <DayRail game={game} fx={testFx ?? (isThisWeek ? fx : undefined)} />
      </div>}
      {/* the first season's checklist, under the week's business and above
          the readouts, until it is done or skipped (firststeps.ts) */}
      <FirstSteps />
      <div className="card-grid home-tiles" ref={tilesRef}>
      {/* The Championship panel, in whichever game this career is in: the id and
          the window both differ between the two, and naming the men's flat meant
          a women's manager played a Northern Championship her home screen never
          mentioned. */}
      {(() => { const snId = snIdFor(genderOf(game)); const snWks = snWeeksFor(genderOf(game)); return (
      // the Championship on Home is a national coach's business (1.9.14, owner:
      // the international stage "should only appear when coaching"); everyone
      // else follows it on World > Nations
      !!game.natTeam && game.comps[snId] && game.week >= snWks[0] - 1 && game.week <= snWks[snWks.length - 1] && (() => {
        const rows = sortTable(game.comps[snId].table, 'pd').slice(0, 3)
        const thisWk = game.fixtures.filter(f => f.compId === snId && f.week === game.week)
        return (
          <button className="home-tile wide" data-tile="nations" onClick={() => go('nations')}>
            <span className="ht-l fact-label">{t('home.snLabel', { comp: (compLabel(game.comps[snId]?.name) ?? t('home.theChampionship')).toUpperCase() })}</span>
            {thisWk.map(f => (
              <span key={f.id} className="ht-v">
                <Flag code={f.homeId} /> {game.clubs[f.homeId]?.name ?? nationName(f.homeId)} {f.played ? <b>{f.homeScore}–{f.awayScore}</b> : t('common.v')} {game.clubs[f.awayId]?.name ?? nationName(f.awayId)} <Flag code={f.awayId} />
              </span>
            ))}
            {rows.length > 0 && rows[0].p > 0 && (
              <span className="ht-s">
                {t('home.snTable', { rows: rows.map((r, i) => `${i + 1}. ${nationName(r.teamId)} (${r.pts})`).join(' · ') })}
              </span>
            )}
            <span className="ht-s">{t('home.snTap')}</span>
          </button>
        )
      })()) })()}
      {/* THE CARD SAYS "TAP TO SET YOUR TEAM", SO IT OPENS THE TEAM SHEET.
          It opened Tactics - the roles pitch, which is HOW the side plays, not
          WHO plays - so the one instruction on the home screen sent you to the
          wrong screen (owner, v1.1.17: "when you click tap to set your team on
          the home page it takes you to the roles page, it should take you to
          the selection page"). 'squad' is the team sheet the submenu's Team
          entry opens. */}
      {/* THE COUNTRY DESK (user: "the game doesnt feel like it currently
          nails the international element. its meant to be the pinnacle but is
          hidden away"). A Test job lives on Home beside the club: the next
          Test, the world ranking, the union's confidence - and on a Test week
          the card says plainly that this Saturday is your country's, with the
          assistant minding any club fixture. */}
      {countryTile}
      {/* THE STORE, above the Dream because that is where the owner asked for
          it (27 Aug) and because the Dream is the only other card on this
          screen that is about the save rather than about this week. Everything
          else here is a job: the fixture, the deadlines, the objectives, the
          press. A shelf is not a job, so it does not get a badge, it never
          counts anything, and it sits at the top precisely so it can be
          ignored on the way past rather than met three taps down inside
          Finances when somebody finally goes looking.

          The row is tillOpen() like every purchase surface in the game, so the
          web build renders nothing at all here - the card cannot appear on a
          page with no bridge, which is the promise storeprobe holds. */}
      {/* The word, and one line under it. It was the word alone (owner,
          v1.1.4: 'just "STORE", nothing else') until a friend of his could not
          find it (v1.2.5: "this needs to be more obvious - and an 'Upgrade
          your team' next to store"). The line says what the shelf is FOR, in
          the player's language; the store itself still does the explaining. */}
      {/* THE OLD PLAY APP IS BEING REPLACED (v1.2.9). Its saves live in
          Chrome and the new app cannot see them, so anyone the site can tell
          is inside the old wrapper is asked, once, to back up before they
          update. Never shown on the website, in the PWA or in the new app. */}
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
      {tillOpen() && (
        <button className="card store-card" onClick={() => go('supporter')}>
          <div className="store-word">{t('home.storeLabel')}</div>
          <div className="store-sub">{t('home.storeSub')} ›</div>
        </button>
      )}
      {/* THE DESK'S ROWS, ONE TILE EACH (1.9.0): the season, the money, the
          tactics, the dressing room, the youngsters and the thread still to
          be answered, each the same door it was as a row inside the desk. */}
      {deskRows(desk).map(r => <DeskTile key={r.id} r={r} />)}
      {/* The three hub widgets keep their class and data-w (langprobe and
          paletteqa read them) and become tiles of the same grid: label, the
          one figure, the one line. */}
      <button className="hub-widget home-tile" data-w="form" onClick={() => go('fixtures')}>
        <label className="ht-l">{t('home.wForm')}</label>
        <b className="ht-v" style={{ display: 'flex', gap: 3 }}>
          {recent.length === 0 ? <span style={{ fontSize: '0.75rem', fontWeight: 400 }}>{t('home.noGames')}</span> : recent.map((r, i) => (
            // the class stays W/L/D - it is what colours the pip - while the
            // letter shown follows the language (V/N/D in French)
            <span key={i} className={`form-pip ${r}`}>{t(r === 'W' ? 'common.w' : r === 'L' ? 'common.l' : 'common.d')}</span>
          ))}
        </b>
        <span className="ht-s">{recent.length ? t('home.lastMatches', { n: recent.length }) : t('home.seasonAheadShort')}</span>
      </button>
      <button className="hub-widget home-tile" data-w="board" onClick={() => go('report')}>
        <label className="ht-l">{t('home.wBoard')}</label>
        {/* rule 4: a key number renders in text-primary - colour belongs on
            the delta beside it, never on the figure itself */}
        <b className="ht-v">{Math.round(club.boardConfidence)}%</b>
        <span className="ht-s">{t('home.confidence')}</span>
      </button>
      <button className="hub-widget home-tile" data-w="fans" onClick={() => go('club', club.id)}>
        <label className="ht-l">{t('home.wFans')}</label>
        {(() => {
          const m = game.fanMood ?? 60
          const word = t(m >= 80 ? 'home.fanBouncing' : m >= 62 ? 'home.fanBehind' : m >= 45 ? 'home.fanWatching' : m >= 30 ? 'home.fanRestless' : 'home.fanMutinous')
          // a drawn face, five of them from angry to delighted (owner, round
          // 6), never an emoji (27 Sep 2026); the word under it says it too
          return <>
            <b className="ht-v"><FanFace mood={m} label={word} className="hub-face" /></b>
            <span className="ht-s">{word}</span>
          </>
        })()}
      </button>
      {/* THE DREAM sits above the season objectives on purpose. The board's
          brief expires in May; this does not, and the whole point of putting it
          here is that a manager sees the reason for the save every single week.
          Absent on a career started before dreams existed - the Legacy screen's
          horizons carry those saves as they always did. A tile now (1.9.0):
          the gold edge it wore every week of every season was decoration. */}
      {(() => {
        const d = dreamState(game)
        if (!d) return null
        const pct = dreamPct(d.progress)
        return (
          <button className="home-tile" data-tile="dream" onClick={() => go('legacy')}>
            <span className="ht-l fact-label">{t(d.progress.done ? 'home.dreamDone' : 'home.dream')}</span>
            <span className="ht-v ht-wrap">{dreamTitle(d.def, d.ctx)}</span>
            <span className="ht-bar"><i className="grow-x" style={{ width: `${pct}%`, background: d.progress.done ? 'var(--primary)' : 'var(--gold-fill)' }} /></span>
            <span className="ht-s">{dreamNote(d.progress)}</span>
          </button>
        )
      })()}
      {/* THE CIRCLING (living.ts, wave 4). A rival building towards a bid for
          your best player across a whole season, said out loud from the first
          paragraph of paper talk - so losing him is the end of a story you
          watched happen rather than an alert that arrived one Tuesday. */}
      {(() => {
        const line = huntLine(game)
        if (!line) return null
        return (
          <button className="home-tile wide alert" data-tile="circling" onClick={() => go('transfers')}>
            <span className="ht-l fact-label">{t('home.circling')}</span>
            <span className="ht-s ht-strong">{line}</span>
          </button>
        )
      })()}
      {game.review && game.review.season === game.season - 1 && game.week <= 6 && (
        <button className="home-tile" data-tile="annual" onClick={() => go('seasonreview')}>
          <span className="ht-v ht-wrap">{t('home.annualOut')}</span>
          <span className="ht-s">{t('home.annualSub')}</span>
        </button>
      )}
      {/* THE SEASON OBJECTIVES stay on Home (owner, 1.8.2), one card, and the
          desk does not count them a second time. */}
      {(() => {
        const objs = (game.objectives ?? []).map(id => OBJECTIVE_DEFS.find(o => o.id === id)).filter(Boolean)
        if (!objs.length) return null
        return (
          <button className="home-tile wide" data-tile="objectives" onClick={() => go('finances')}>
            {/* A TICK MEANS DONE, AND DONE HAS TO MEAN DONE. An objective that
                is banked once achieved (six starts given, a derby won) is ticked
                the moment it happens; one that is merely true today reads as on
                course until the season is over - see ObjectiveDef.banked. */}
            <span className="ht-l fact-label">{t('home.objectives', { met: objs.filter(o => o!.met(game)).length, total: objs.length })}</span>
            <span className="ht-s ht-list">
              {objs.map(o => {
                const met = o!.met(game)
                const done = met && o!.banked
                return (
                  <span key={o!.id} style={{ color: done ? 'var(--text-positive)' : met ? 'var(--info)' : 'var(--text-secondary)' }}>
                    {done ? '✓' : met ? '◍' : '○'} {t(o!.textKey(game))}
                  </span>
                )
              })}
            </span>
          </button>
        )
      })()}
      {/* THE SEASON AHEAD. Anticipation needs dates: derbies, deadlines,
          intake day, the finals you have reached. Everything here already
          fires on schedule - the player has simply never been able to see it
          coming. Three at a time, so it is a glance and not a calendar app. */}
      {(() => {
        // `tp`, not `t`: the i18n t() is in scope here now, and shadowing it
        // inside the map is how a screen ends up rendering "[object Object]"
        // one line per label, at its nearest week: three league meetings with the
        // same derby rival read "Derby: Leicester" three times over otherwise
        const soon = seasonTentpoles(game).filter(tp => tp.week >= game.week)
          .filter((tp, i, all) => all.findIndex(o => o.label === tp.label) === i).slice(0, 3)
        if (!soon.length) return null
        return (
          <button className="home-tile wide" data-tile="ahead" onClick={() => go('fixtures')}>
            <span className="ht-l fact-label">{t('home.seasonAhead')}</span>
            <span className="ht-s ht-list">
              {soon.map(tp => (
                <span key={`${tp.week}-${tp.label}`}>
                  <Glyph name={tp.icon} /> {tp.label}
                  <b style={{ color: 'var(--text-secondary)', fontWeight: 500 }}>
                    {tp.week === game.week ? t('home.tentpoleThisWeek') : t('home.tentpoleIn', { n: tp.week - game.week })}
                  </b>
                </span>
              ))}
            </span>
          </button>
        )
      })()}
      {(() => {
        // FM-style one-page dashboard: everything glanceable, everything
        // tappable. The three panels keep .dash-panel, .dash-head and
        // .dash-line (langprobe and e2edeep read them) and sit in the same
        // grid as the tiles (1.9.0) rather than in a row of their own.
        const mine = (f: { homeId: string; awayId: string }) => f.homeId === club.id || f.awayId === club.id
        // Chronological, top to bottom. This read wk2, wk1, wk3, wk4, wk6 - the
        // results descending and the fixtures ascending, because the sort that
        // picks the LAST two results was also the sort that rendered them. One
        // reverse after the slice and the panel reads like a fixture list.
        const played = game.fixtures.filter(f => f.played && mine(f))
          .sort((a, b) => b.week - a.week).slice(0, 2).reverse()
        const coming = game.fixtures.filter(f => !f.played && mine(f)).sort((a, b) => a.week - b.week).slice(0, 3)
        const out = club.players.map(id => game.players[id]).filter(p => p?.injury)
        const resStr = (f: typeof played[0]) => {
          const us = f.homeId === club.id ? f.homeScore : f.awayScore
          const them = f.homeId === club.id ? f.awayScore : f.homeScore
          return { txt: `${us}-${them}`, c: us > them ? 'var(--text-positive)' : us < them ? 'var(--text-negative)' : undefined }
        }
        return (
          <>
            <button className="dash-panel home-tile tall" onClick={() => go('fixtures')}>
              <div className="dash-head">{t('home.dashFixtures')}</div>
              {played.map(f => {
                const r = resStr(f)
                return (
                  <div key={f.id} className="dash-line">
                    <span className="muted dl-wk">{t('common.wk', { n: f.week })}</span>
                    <span className="dl-t">{teamShort(game, f.homeId === club.id ? f.awayId : f.homeId)}</span>
                    <span>{t(f.homeId === club.id ? 'common.h' : 'common.a')}</span>
                    <b style={{ color: r.c }}>{r.txt}</b>
                  </div>
                )
              })}
              {/* The comp tag is the compId, not comp.short: "Continental Cup"
                  muted at the end of a half-width row cost 72px and the club
                  name beside it arrived as "Highlande..." (device matrix,
                  round 23). PREM/CC/TOP14 says which shirt the week is about
                  in the space a glance panel actually has. */}
              {coming.map(f => (
                <div key={f.id} className="dash-line">
                  <span className="muted dl-wk">{t('common.wk', { n: f.week })}</span>
                  <span className="dl-t">{teamShort(game, f.homeId === club.id ? f.awayId : f.homeId)}</span>
                  <span>{t(f.homeId === club.id ? 'common.h' : 'common.a')}</span>
                  <span className="muted">{game.comps[f.compId] ? f.compId.replace(/^w:/, '').toUpperCase() : 'FR'}</span>
                </div>
              ))}
            </button>
            <button className="dash-panel home-tile" onClick={() => go('medical')}>
              <div className="dash-head">{t('home.dashMedical')}</div>
              {out.length === 0 && <div className="dash-line"><span className="muted">{t('home.cleanBill')}</span></div>}
              {out.slice(0, 4).map(p => (
                <div key={p!.id} className="dash-line">
                  <span className="dl-t" style={{ color: 'var(--text-negative)' }}>{surname(p!.name)}</span>
                  <span className="muted">{t('common.weeksOut', { n: Math.max(1, p!.injury!.until - game.week) })}</span>
                </div>
              ))}
              {out.length > 4 && <div className="dash-line"><span className="muted">{t('home.andMore', { n: out.length - 4 })}</span></div>}
            </button>
            {(() => {
              // rival watch: their misery is your dopamine, all season long.
              // Its own panel - it used to squat inside the Medical Centre,
              // which read as the physio listing another club's players
              const rival = rivalsOf(club.id).find(id => game.clubs[id])
              if (!rival) return null
              const rf = game.fixtures.filter(f => f.played && f.compId !== 'fr' && (f.homeId === rival || f.awayId === rival))
                .sort((a, b) => b.week - a.week)[0]
              const rComp = game.comps[game.clubs[rival].leagueId]
              const rPos = leaguePos(rComp?.table, rival)
              const rr = rf ? (() => {
                const us = rf.homeId === rival ? rf.homeScore : rf.awayScore
                const them = rf.homeId === rival ? rf.awayScore : rf.homeScore
                // W/L/D, not won/LOST/drew: the words plus the eyes emoji cost
                // this half-width row 40px and the rival's name paid for it
                return { txt: `${t(us > them ? 'common.w' : us < them ? 'common.l' : 'common.d')} ${us}-${them}`, c: us < them ? 'var(--text-positive)' : us > them ? 'var(--text-negative)' : undefined }
              })() : null
              return (
                <button className="dash-panel home-tile" onClick={() => go('club', rival)}>
                  <div className="dash-head">{t('home.rivalWatch')}</div>
                  {/* the name on a line of its own: a half-width tile at 320px
                      left it 59px beside the score and the place (UI sweep,
                      1.9.15), and "Northampton" arrived cut */}
                  <div className="dash-line"><span className="dl-t">{teamShort(game, rival)}</span></div>
                  {(rr || rPos > 0) && (
                    <div className="dash-line">
                      {rr && <b style={{ color: rr.c, marginLeft: 0 }}>{rr.txt}</b>}
                      {rPos > 0 && <span className="muted" style={{ marginLeft: 'auto' }}>{ord(rPos)}</span>}
                    </div>
                  )}
                </button>
              )
            })()}
          </>
        )
      })()}
      </div>
      {/* The messages live on their own screen now (user: "inbox and summary
          should be separated"). What stays here is the one line that says whether
          there is anything to read.

          The tap SERVES, it does not just navigate. It used to go('inbox') bare,
          which left the reader on whatever inboxId last pointed at - usually a
          story already read - so a cue promising nine unread opened onto none of
          them (user: "it often says 9 messages in inbox, click on it and nothing
          shows up"). openInbox is what the rail's mail icon does: oldest unread,
          served and marked. */}
      {/* Renders nothing at all unless a packaged shell has attached an ad
          provider, which the web build never does (game/monetise.ts). Here
          rather than higher up because the foot of the dashboard is the one
          place on this screen nobody is mid-decision. */}
      {/* THE COMMUNITY, AT THE FOOT OF HOME (owner, 1.8.1). It sat on the
          title screen, where it is the last thing a player about to start a
          career wants and where nobody playing one ever goes back. Here it is
          found by anyone who scrolls the dashboard, and it is below the week's
          business so it never pushes a job down the page. A plain link opened
          outside the game (game/community.ts); the manager's menu carries it
          too. */}
      <a className="btn ghost block home-community" href={COMMUNITY_URL} target="_blank" rel="noopener noreferrer">
        <Glyph name="gossip" /> {t('menu.community')}
      </a>
      <AdPlaceMark place="home-foot" />
      <div className="spacer" />
    </>
  )
}


// ---------------------------------------------------------------------------
// ON THE GROUNDS (2.0 stage 7): the glass over the scene. The header, the next
// match with the one thing that matters about it, and four big doors. Each says
// what the glass Home said, in less: the full readouts are below the scene.

/** kick-off on the clock, 24 hours (15:00, 19:45) */
const clock = (h: number) => `${Math.floor(h)}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`

/** the club, its money and its place */
function SceneTop({ game }: { game: GameState }) {
  const club = game.clubs[game.userClubId]
  const table = game.comps[club.leagueId]?.table
  const pos = leaguePos(table, club.id)
  const league = compLabel(game.comps[club.leagueId]?.name)
  return (
    <div className="hs-glass hs-head" data-scene-head>
      <span className="hs-club"><CrestT g={game} teamId={club.id} size={26} mr={0} /><b>{club.short}</b></span>
      <span className="hs-facts">
        <span className={`hs-cash${club.balance < 0 ? ' neg' : ''}`}>{fmtMoney(club.balance)}</span>
        {(pos > 0 || league) && <span className="hs-pos">{pos > 0 && <b>{ord(pos)}</b>}{pos > 0 && league ? ' · ' : ''}{league}</span>}
      </span>
    </div>
  )
}

/** the next match on glass: who, where, when, and the one thing that matters */
function SceneMatch({ game, fx, testFx, assistantFx, assistants, isThisWeek, hook, desk }: {
  game: GameState; fx?: Fixture; testFx?: Fixture; assistantFx?: Fixture; assistants: boolean; isThisWeek: boolean
  hook: ReturnType<typeof weekHook>; desk: ReturnType<typeof buildDesk>
}) {
  const go = useStore(s => s.go)
  const club = game.clubs[game.userClubId]
  const ko = (f: Fixture) => { try { return t('home.ko', { time: clock(dayOf(game, f).ko) }) } catch { return '' } }
  if (testFx) {
    return (
      <div className="hs-glass hs-match" data-desk-test {...rowNav(() => go('country'))}>
        <div className="hs-mhead">
          <span className="hs-label">{t('home.yourTest')}{compLabel(game.comps[testFx.compId]?.name) ? ` · ${compLabel(game.comps[testFx.compId]?.name)}` : ''}{testFx.stage ? ` · ${stageName(testFx.stage)}` : ''}</span>
          <DaysTo game={game} fx={testFx} />
        </div>
        {/* a Test names both sides: the manager's side here is his country, not his club */}
        <div className="hs-opp hs-test">
          <Flag code={testFx.homeId} size={22} />
          <span className="hs-name">{game.clubs[testFx.homeId]?.name ?? nationName(testFx.homeId)}</span>
          <span className="hs-v">{t('common.v')}</span>
          <span className="hs-name">{game.clubs[testFx.awayId]?.name ?? nationName(testFx.awayId)}</span>
          <Flag code={testFx.awayId} size={22} />
        </div>
        <div className="hs-when">{fxDate(game.season, testFx)}{ko(testFx) ? ` · ${ko(testFx)}` : ''}</div>
        <div className="hs-what hook">{t('home.testHook')}</div>
        {assistantFx && (
          <div className="hs-note" data-desk-assistant>
            {t('home.assistantHas', { home: teamShort(game, assistantFx.homeId), away: teamShort(game, assistantFx.awayId) })}
          </div>
        )}
      </div>
    )
  }
  if (!fx) return null
  const home = fx.homeId === club.id
  const oppId = home ? fx.awayId : fx.homeId
  const comp = game.comps[fx.compId]
  // THE ONE LINE: what this match means, else why the week matters, else how the
  // dressing room is (morale, the desk's own words); off this week, that it is not
  const roomRow = desk.rows.find(r => r.id === 'room')
  const room = roomRow?.lines[0]
  const stakes = isThisWeek && !assistants ? matchStakes(game, fx) : null
  const what = assistants ? t('home.assistantTakesIt')
    : !isThisWeek ? t('home.noMatchWeek')
    : stakes ?? hook.hook ?? (room ? `${t(roomRow!.label)} · ${deskText(room)}` : null)
  const strong = !assistants && isThisWeek && (!!stakes || !!hook.hook)
  return (
    <div className="hs-glass hs-match" data-home-match {...rowNav(() => go(assistants ? 'country' : 'squad'))}>
      <div className="hs-mhead">
        <span className="hs-label">
          {t(assistants ? 'home.assistantMatch' : 'home.nextMatch')} · {compLabel(comp?.name) ?? (fx.compId === 'fr' ? t('common.clubFriendly') : '')}{fx.stage ? ` · ${stageName(fx.stage)}` : ''}
        </span>
        <DaysTo game={game} fx={fx} />
      </div>
      <div className="hs-opp">
        <span className="hs-v">{t('common.v')}</span>
        <CrestT g={game} teamId={oppId} size={26} mr={0} />
        <span className="hs-name">{teamShort(game, oppId)}</span>
        <span className="hs-ha">{fx.venue ? t('home.atNeutral').replace(/^\s*·\s*/, '') : t(home ? 'common.h' : 'common.a')}</span>
      </div>
      <div className="hs-when">
        {fx.venue?.name ?? game.clubs[fx.homeId]?.stadium ?? t('common.neutralVenue')} · {fxDate(game.season, fx)}{ko(fx) ? ` · ${ko(fx)}` : ''}
      </div>
      {what && <div className={`hs-what${strong ? ' hook' : ''}`}>{what}</div>}
      {/* the analyst's one line on them, this week only (oppreport.ts) */}
      {desk.match?.analyst && !assistants && <div className="hs-note">{deskText(desk.match.analyst)}</div>}
    </div>
  )
}

/** THE BIG DOORS (the clubhouse idea, owner 6 Dec): the four places a manager goes
 *  most from Home, the same doors the Hub menu has, a thumb's reach from the match */
function SceneActions() {
  const go = useStore(s => s.go)
  const doors: { screen: Parameters<typeof go>[0]; glyph: string; label: string }[] = [
    { screen: 'squad', glyph: 'team', label: t('groups.team') },
    { screen: 'infra', glyph: 'infra', label: t('world.infFacilities') },
    { screen: 'finances', glyph: 'finances', label: t('groups.finances') },
    { screen: 'training', glyph: 'training', label: t('groups.trainingStaff') },
  ]
  return (
    <nav className="hs-acts" aria-label={t('home.sceneDoors')}>
      {doors.map(d => (
        <button key={d.screen} className="hs-glass hs-act" data-scene-door={d.screen} onClick={() => go(d.screen)}>
          <Glyph name={d.glyph as Parameters<typeof Glyph>[0]['name']} /> {d.label}
        </button>
      ))}
    </nav>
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
function weekHook(game: GameState, fx: Fixture | undefined): { hook: string | null; streak: string | null; winless: boolean } {
  const club = game.clubs[game.userClubId]
  const grudge = fx ? grudgeBetween(game, fx.homeId, fx.awayId) : null
  const derby = fx ? derbyName(fx.homeId, fx.awayId) : null
  const hook = derby ? t('home.derbyWeek', { derby: derby.toUpperCase() })
    : grudge ? t('home.grudge', { reason: grudgeReason(grudge) })
    : fx?.stage ? t('home.knockout', { stage: stageName(fx.stage) })
    : isDeadlineWeek(game.week) ? t('home.deadlineWeek')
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


/** The day a fixture kicks off, counted from the Monday of week 1 (Saturday is
 *  day 5 of a week, as days.ts and calendar.ts both have it). */
const fxDayNo = (fx: Fixture) => (fx.week - 1) * 7 + 5 + (fx.midweek ? MIDWEEK_OFF : fixtureDayOff(fx.id))

/** How long until kick-off, in gold at the top right of the match panel. */
function DaysTo({ game, fx }: { game: GameState; fx: Fixture }) {
  const n = fxDayNo(fx) - ((game.week - 1) * 7 + today(game))
  if (n < 0) return null
  return <span className="h9-days" data-days={n}>{n === 0 ? t('matchday.mdTitle') : n === 1 ? t('dayroom.tomorrow') : t('home.daysTo', { n })}</span>
}

/** Where the club stands: the league place, the last five, the board. The
 *  form tile and the board tile below still open their screens; this is the
 *  glance (2.0 Home mockup). */
function StandingRow({ game }: { game: GameState }) {
  const club = game.clubs[game.userClubId]
  const table = game.comps[club.leagueId]?.table
  const pos = leaguePos(table, club.id)
  const row = table?.find(r => r.teamId === club.id)
  const recent = formGuide(game, club.id)
  return (
    <div className="h9-stand" data-home-standing>
      {pos > 0 && row && (
        <span className="h9-pos"><b>{ord(pos)}</b> {t('home.standing', { n: table!.length, pts: row.pts })}</span>
      )}
      {recent.length > 0 && (
        <span className="h9-form" aria-label={t('home.wForm')}>
          {recent.map((r, i) => <span key={i} className={`h9-chip ${r}`}>{t(r === 'W' ? 'common.w' : r === 'L' ? 'common.l' : 'common.d')}</span>)}
        </span>
      )}
      <span className="h9-board">{t('home.wBoard')} <b>{Math.round(club.boardConfidence)}%</b></span>
    </div>
  )
}

/** The week, Monday to Sunday: today lit, the match day ringed in gold with
 *  the opponent's crest, a dot on a day with something to read. A readout,
 *  not a control: Continue walks the days. */
function DayRail({ game, fx }: { game: GameState; fx?: Fixture }) {
  const day = today(game)
  const start = seasonStart(game.season)
  const base = (game.week - 1) * 7
  const matchNo = fx ? fxDayNo(fx) - base : -1
  const club = game.clubs[game.userClubId]
  const opp = fx ? (fx.homeId === club.id ? fx.awayId : fx.awayId === club.id ? fx.homeId : null) : null
  const days = [0, 1, 2, 3, 4, 5, 6].map(i => new Date(start + (base + i - 5) * 86400000))
  return (
    <ol className="card h9-rail" data-day-rail aria-label={t('home.thisWeek')}>
      {days.map((d, i) => {
        const isMatch = i === matchNo
        const cls = `h9-day${i === day ? ' today' : ''}${i < day ? ' past' : ''}${isMatch ? ' match' : ''}`
        return (
          <li key={i} className={cls} aria-current={i === day ? 'date' : undefined}
            aria-label={`${dayAbbr(d.getUTCDay())} ${d.getUTCDate()} ${monthName(d.getUTCMonth())}${isMatch ? ` · ${t('matchday.mdTitle')}` : ''}`}>
            <span className="h9-dname" aria-hidden="true">{dayAbbr(d.getUTCDay())}</span>
            <span className="h9-dnum" aria-hidden="true">{d.getUTCDate()}</span>
            <span className="h9-dmark" aria-hidden="true">
              {isMatch && opp ? <CrestT g={game} teamId={opp} size={13} mr={0} />
                : i > day && i <= 5 && dayHasSomething(game, i as DayIndex) ? <i className="h9-dot" /> : null}
            </span>
          </li>
        )
      })}
    </ol>
  )
}
