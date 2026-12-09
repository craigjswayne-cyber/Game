import { AdPlaceMark } from '../FloorAd'
import { Fragment, useState } from 'react'
import type { Player } from '../../game/model'
import { useStore } from '../../store'
import { POS_ORDER, fxDate, type Pos } from '../../game/model'
import { nationName } from '../../game/nations'
import { Flag } from '../flags'
import { natRankOrder } from '../../game/natrank'
import { natFixtureThisWeek } from '../../game/season'
import { NAT_SQUAD_SIZE } from '../../game/nations'
import { NAT_SQUAD_FLOOR, deskNat, natBarOf, natCallUp, natDrop, natEligible, natShort, natUnavailable, natWindow, suggestNatSquad, weeksToSquad } from '../../game/country'
import { ClubLink, CrestT, InjuryMark } from '../components'
import { Band, Bar, Code, Notes, Ring, Section, Sheet, Tag, Timeline } from '../kit/index'
import '../styles/s9-common.css'
import '../styles/s9-tables.css'
import '../styles/s9-nations.css'
import FullFitness from '../FullFitness'
import { posName, t, compLabel } from '../../game/i18n'
import { TourOffice } from '../TourOffice'
import { isleTour } from '../../game/isles'
import { stageName } from './Home'
import { rowNav } from '../rowNav'
import { NatCampaign } from '../NatCampaign'
import { CampFocus } from '../CampFocus'
import { NatStaffCard } from '../NatStaff'
import { NatBand, NatEraCard } from '../NatOccasion'
import { surname } from '../../game/surname'

const FWD = ['LP', 'HK', 'TP', 'LK', 'FL', 'N8']

/** The country desk: club and country side by side (user: "we may need to
 *  get creative and maybe a new menu appears or something with both club and
 *  country?"). One screen holds the Test job: the ranking, the union's
 *  confidence, your Test record, the window squad you can actually shape,
 *  the calendar - and the door out of either job, in plain sight. */
export default function Country() {
  const game = useStore(s => s.game)!
  const go = useStore(s => s.go)
  const { resign, resignNat } = useStore.getState()
  const bump = useStore(s => s.tick)
  void bump
  const [confirmClub, setConfirmClub] = useState(false)
  const [confirmNat, setConfirmNat] = useState(false)
  const natId = game.natTeam
  if (!natId) {
    // stepped down (or sacked) with the screen open - nothing to run here
    return (
      <Sheet className="c9 ln">
        <Section className="ln-group" title={t('legacy.coNoJob')}>
          <p className="c9-p">{t('legacy.coNoJobBody')}</p>
        </Section>
      </Sheet>
    )
  }

  const order = natRankOrder(game)
  const rank = order.indexOf(natId) + 1
  const conf = game.natConfidence != null ? Math.round(game.natConfidence) : null
  const rec = game.natRecord
  const club = game.unemployed ? null : game.clubs[game.userClubId]
  const testFx = natFixtureThisWeek(game)
  const onTour = deskNat(game) === 'LIO'
  const sideId = onTour ? 'LIO' : natId
  const upcoming = game.fixtures
    .filter(f => !f.played && (f.homeId === sideId || f.awayId === sideId))
    .sort((a, b) => a.week - b.week || a.id - b.id).slice(0, onTour ? 10 : 4)
  const results = game.fixtures
    .filter(f => f.played && (f.homeId === sideId || f.awayId === sideId) &&
      (onTour || (!game.clubs[f.homeId] && !game.clubs[f.awayId])))
    .sort((a, b) => b.week - a.week || b.id - a.id).slice(0, onTour ? 10 : 5)
  const sideName = (id: string) => game.clubs[id]?.name ?? (id === 'LIO' ? t('isles.short') : nationName(id))
  const sideMark = (id: string) => game.clubs[id] ? <CrestT g={game} teamId={id} size={20} mr={0} /> : <Flag code={id} size={18} />

  return (
    <>
      {/* the tour office, from the day he says yes (1.9.16) */}
      <TourOffice />
      {onTour ? <IslesHead /> : <>
      <NatBand nat={natId} sub={t('natera.headCoach', { g: game.mgrGender ?? 'm' })} />
      {/* THE LEAD (2.0 menus): the world ranking as the one big figure, the
          union's confidence as a ring, the Test record as three counts. The
          sentence that held all three is gone; the sacking line is behind the
          ring's "?" (help.country.confidence). */}
      <Sheet className="c9 c9-lead ln" data-c9-lead>
        <div className="c9-top">
          <div className="t9-figs c9-figs">
            <span className="t9-f"><b className="k-n">{rank > 0 ? rank : '-'}</b><small>{t(rank > 0 ? 'world.natFigRank' : 'legacy.coUnranked')}</small></span>
            <span className="t9-f"><b className="k-n">{(game.natRank?.[natId] ?? 0).toFixed(2)}</b><small>{t('tables.figPoints')}</small></span>
          </div>
          {conf != null && (
            <Ring pct={conf / 100} centre={conf} label={t('legacy.coFigUnion')} help="country.confidence" size={64}
              tone={conf >= 60 ? 'action' : conf >= 40 ? 'gold' : 'danger'} />
          )}
        </div>
        {rec && (
          <div className="c9-rec" role="img" aria-label={t('legacy.coTestsUnder', { w: rec.w, d: rec.d, l: rec.l }).replace(/^[\s·]+/, '')}>
            <div className="t9-figs c9-figs">
              <span className="t9-f"><b className="k-n">{rec.w}</b><small>{t('fixtures.n9Won')}</small></span>
              <span className="t9-f"><b className="k-n">{rec.d}</b><small>{t('fixtures.n9Drawn')}</small></span>
              <span className={`t9-f${rec.l > rec.w ? ' danger' : ''}`}><b className="k-n">{rec.l}</b><small>{t('fixtures.n9Lost')}</small></span>
            </div>
            <span className="c9-recbar" aria-hidden="true">
              <i className="w" style={{ flex: rec.w }} /><i className="d" style={{ flex: rec.d }} /><i className="l" style={{ flex: rec.l }} />
            </span>
          </div>
        )}
        {/* a Test this week is a moment: the match's band, the two sides */}
        {testFx && (
          <Band crest={<Flag code={natId} size={30} />} word={t('legacy.coTestWeekWord')}
            line={`${game.clubs[testFx.homeId]?.name ?? nationName(testFx.homeId)} ${t('common.v')} ${game.clubs[testFx.awayId]?.name ?? nationName(testFx.awayId)}`} />
        )}
      </Sheet>
      </>}

      {/* The Thursday of a Test week is the other moment a manager wants a fit
          squad and cannot get to the shop. Same card, same rules - silent
          where there is no till and where nobody is hurt. */}
      <FullFitness compact />

      {/* ON TOUR THIS DESK IS THE TOUR'S (1.9.16). It went on showing his
          country's union confidence, its window reviews and its squad
          announcement, with the tour party somewhere underneath. */}
      {!onTour && <NatCampaign />}
      {/* a coach with no club has no Training screen, so the camp's focus is
          set here (QA, 1.9.14) */}
      {(game.unemployed || onTour) && <CampFocus />}
      {/* his country's three assistants (1.9.19); the tour has its own office */}
      {!onTour && <NatStaffCard />}
      <NatSquad />
      <NatEraCard />

      {/* THE TESTS (2.0 menus): the side's Tests on one line, results in
          their colour, then each as two flags and a score in the display
          face. The note that pointed at the International rugby screen is
          the door at the right of the heading. */}
      <Sheet className="c9 ln" data-c9-tests>
        <Section className="ln-group" title={t('legacy.coTests')} more={{ label: t('tables.internationals'), onClick: () => go('nations') }}
          sub={testFx && club ? t('legacy.coAssistantMinds') : undefined}>
          {(() => {
            const all = game.fixtures.filter(f => (f.homeId === sideId || f.awayId === sideId) && (f.played ? results.includes(f) || !game.clubs[f.homeId] && !game.clubs[f.awayId] || onTour : true))
              .sort((a, b) => a.week - b.week || a.id - b.id)
            if (all.length < 2) return null
            const w0 = all[0].week, w1 = Math.max(all[all.length - 1].week, w0 + 1)
            const at = (w: number) => (w - w0) / (w1 - w0)
            const mine = (f: (typeof all)[number]) => f.homeId === sideId ? f.homeScore - f.awayScore : f.awayScore - f.homeScore
            return (
              <Timeline label={t('legacy.coTests')} now={game.week >= w0 && game.week <= w1 ? at(game.week) : undefined}
                from={fxDate(game.season, all[0])} to={fxDate(game.season, all[all.length - 1])}
                points={all.map(f => ({ at: at(f.week), big: !!f.stage,
                  label: `${fxDate(game.season, f)} ${sideName(f.homeId === sideId ? f.awayId : f.homeId)}${f.played ? ` ${f.homeScore}-${f.awayScore}` : ''}`,
                  tone: f.played ? (mine(f) > 0 ? 'action' as const : mine(f) < 0 ? 'danger' as const : undefined) : undefined }))} />
            )
          })()}
          {[...upcoming, ...results].map(f => {
            const us = f.homeId === sideId ? f.homeScore : f.awayScore
            const them = f.homeId === sideId ? f.awayScore : f.homeScore
            return (
              <div key={f.id} className="c9-test">
                <span className="c9-date">{fxDate(game.season, f)}{onTour && f.stage ? ` · ${stageName(f.stage)}` : ''}</span>
                <div className="t9-fx ko c9-fx">
                  <span className="t9-h">{sideName(f.homeId)}</span>
                  {sideMark(f.homeId)}
                  {f.played
                    ? <span className={`t9-sc k-n${us < them ? ' lost' : us > them ? ' won' : ''}`}>{f.homeScore}<i>-</i>{f.awayScore}</span>
                    : <span className="t9-v">{t('common.v')}</span>}
                  {sideMark(f.awayId)}
                  <span className="t9-a">{sideName(f.awayId)}</span>
                </div>
              </div>
            )
          })}
          {!upcoming.length && !results.length && <div className="c9-none">{t('legacy.coNoTests')}</div>}
        </Section>
        {/* both hats, and the way out of either - in the open, not buried
            (user: "OR you can step down from your club role"), and at the foot
            of the page since 1.9.14: the work first, the exit after it */}
        <Section className="ln-group" title={t('legacy.coAppointments')} sub={t('legacy.coAppointmentsSub')}>
          {club && (
            <div className="c9-post">
              <CrestT g={game} teamId={club.id} size={30} mr={0} />
              <div>
                <b>{club.name}</b>
                <span>{t('legacy.coDirectorBoard', { n: Math.round(club.boardConfidence) })}</span>
              </div>
              {confirmClub
                ? <button className="btn danger c9-sure" onClick={() => { resign(); setConfirmClub(false) }}>{t('legacy.coConfirm')}</button>
                : <button className="btn ghost c9-out" onClick={() => { setConfirmClub(true); setConfirmNat(false) }}>{t('legacy.coStepDown')}</button>}
            </div>
          )}
          <div className="c9-post">
            <Flag code={natId} size={22} />
            <div>
              <b>{nationName(natId)}</b>
              <span>{t('legacy.coNatCoach')}{conf != null ? t('legacy.coNatUnion', { n: conf }) : ''}</span>
            </div>
            {confirmNat
              ? <button className="btn danger c9-sure" onClick={() => { resignNat(); setConfirmNat(false); go('home') }}>{t('legacy.coConfirm')}</button>
              : <button className="btn ghost c9-out" onClick={() => { setConfirmNat(true); setConfirmClub(false) }}>{t('legacy.coStepDown')}</button>}
          </div>
          {!club && <div className="c9-none">{t('legacy.coNoClubPost')}</div>}
        </Section>
      </Sheet>

      <AdPlaceMark place="country-foot" />
      <div className="spacer" />
    </>
  )
}

/**
 * THE TOUR'S OWN DESK (1.9.16). The series so far, and the tour captain: the
 * one appointment a touring coach makes that people remember. It writes the
 * same captain the Test preview reads (natcamp.ts natPlan), so naming him
 * here is naming him for the Tests.
 */
function IslesHead() {
  const game = useStore(s => s.game)!
  const tour = isleTour(game)
  const mine = game.fixtures.filter(f => f.played && tour && f.compId === tour.id)
  const won = (f: (typeof mine)[number]) => (f.homeId === 'LIO' ? f.homeScore > f.awayScore : f.awayScore > f.homeScore)
  const lost = (f: (typeof mine)[number]) => (f.homeId === 'LIO' ? f.homeScore < f.awayScore : f.awayScore < f.homeScore)
  const tests = mine.filter(f => !f.tourMatch), games = mine.filter(f => f.tourMatch)
  return (
    <>
      <NatBand nat="LIO" sub={compLabel(tour?.name)} />
      <Sheet className="c9 c9-lead ln" data-isles-desk>
        <div className="c9-isles k-n">{t('isles.record', { tw: tests.filter(won).length, tl: tests.filter(lost).length, w: games.filter(won).length, l: games.filter(lost).length })}</div>
        <Notes><p>{t('isles.took')}</p></Notes>
      </Sheet>
    </>
  )
}

/**
 * THE WINDOW SQUAD, ON ITS OWN (1.9.14). The same list on Club & Country and
 * behind the Squad screen's Country switch (player feedback, from a manager
 * with both jobs: "couldn't edit the squad" - he looked for it where the club
 * squad is). Call up and drop while the camp is open; between windows, the
 * countdown and the men the coaches rate.
 */
export function NatSquad() {
  const game = useStore(s => s.game)!
  const go = useStore(s => s.go)
  const { persist } = useStore.getState()
  useStore(s => s.tick)
  const [msg, setMsg] = useState<{ key: number | string; text: string } | null>(null)
  const [, redraw] = useState(0)
  // FILTER, DON'T SCROLL (owner: "simplify/work on the call up/drop stage"):
  // you never scroll a national pool, you filter it to the
  // shirt you are short of. England's qualified population is two thousand
  // names, so an unfiltered "next men in" list was not a shortlist, it was a
  // census.
  const [posFilter, setPosFilter] = useState<Pos | 'ALL'>('ALL')
  // find a man by name: the shortlist is twenty of two thousand (1.9.16)
  const [query, setQuery] = useState('')

  // on an Isles tour the desk is the tour party's (country.ts deskNat)
  const natId = deskNat(game)
  if (!natId) return null
  const club = game.unemployed ? null : game.clubs[game.userClubId]
  const w = natWindow(game)
  const squad = (game.natSquads[natId] ?? []).map(id => game.players[id]).filter(Boolean)
  // ---- THE COACHES' PICKS, AT THE TOP ----
  //
  // Owner, v1.1.17: "Showing who is available with recommended/in form at top."
  //
  // natEligible ranks on ability alone, which is the honest ranking of who is
  // BEST and not of who you would pick this month. A selection meeting looks at
  // the man in form as hard as it looks at the man on paper, so the desk sorts
  // on both: ability, plus what he has actually been doing. Form runs 1-10 and
  // sits around 5, so the lift is worth a handful of ability points either way -
  // enough to move a man up the page, never enough to put a journeyman above a
  // Lion.
  const recommend = (p: { ca: number; form: number }) => p.ca + (p.form - 5) * 2.2
  // the men he cannot call are on the page too, greyed, with the reason
  // (owner, 1.9.16): hurt, playing abroad, or without a club
  const pool = [...natEligible(game), ...natUnavailable(game)].sort((a, b) => recommend(b) - recommend(a))
  const plain = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  // IN FORM is a fact about the man, not about the sort: it is called out on
  // the row so the reason he has climbed is visible rather than implied.
  const inForm = (p: { form: number }) => p.form >= 7
  const act = (p: { id: number; name: string }, fn: (g: typeof game, id: number) => string | null) => {
    const refusal = fn(game, p.id)
    setMsg({ key: p.id, text: refusal ?? '' })
    if (!refusal) void persist()
    // the campaign card and the Continue button read the squad too: touch
    // the store, or Announce waits for some other screen to redraw (1.9.15)
    useStore.getState().touch()
    redraw(n => n + 1)
  }

  // A MAN ON A LINE (2.0 menus, no disc since fix9): his position code, his
  // name over his club, and the one thing that can be done with him.
  const row = (p: Player, inSquad: boolean) => {
    const bar = inSquad ? null : natBarOf(game, p)
    return (
      <div className={`c9-man${bar ? ' barred' : ''}${p.clubId === game.userClubId ? ' own' : ''}`} {...rowNav(() => go('player', p.id))} data-nat-bar={bar ?? undefined}>
        <Code size={30}>{p.pos}</Code>
        <span className="c9-who">
          <b><span>{p.name}</span><InjuryMark p={p} week={game.week} /></b>
          <span>
            {p.clubId ? <ClubLink g={game} clubId={p.clubId} /> : ''}
            {(p.caps ?? 0) === 0 && <span>{t('legacy.coUncapped')}</span>}
          </span>
        </span>
        {/* the reason he is near the top, said out loud rather than implied by
            the sort order (owner: "recommended/in form at top") */}
        {!inSquad && !bar && inForm(p) && <Tag tone="info">{t('legacy.coInForm')}</Tag>}
        {w && bar && <Tag tone="danger">{t(bar === 'injured' ? 'legacy.coBarInjured' : bar === 'abroad' ? 'legacy.coBarAbroad' : 'legacy.coBarNoClub')}</Tag>}
        {w && !bar && (
          <button className={`btn ghost c9-act${inSquad ? ' out' : ''}`}
            onClick={e => { e.stopPropagation(); act(p, inSquad ? natDrop : natCallUp) }}>
            {t(inSquad ? 'legacy.coDrop' : 'legacy.coCallUp')}
          </button>
        )}
      </div>
    )
  }

  const table = (list: Player[], inSquad: boolean) => (
    <div className="c9-men">
      {list.map(p => (
        <Fragment key={p.id}>
          {row(p, inSquad)}
          {msg?.key === p.id && msg.text && <div className="c9-no">{msg.text}</div>}
        </Fragment>
      ))}
    </div>
  )

  return (
    <Sheet className="c9 c9-squad ln" data-c9-squad>
      {w ? (
        <>
          {/* the tour party, named as such: on an Isles tour this desk is
              the four unions' squad, not the coach's own country's */}
          <Section className="ln-group" title={t('legacy.coTestSquad', { n: squad.length, max: w.size })} help="country.squad"
            sub={natId === 'LIO' ? nationName('LIO') : undefined}>
            <Bar value={squad.length} max={w.size} tick={NAT_SQUAD_FLOOR} tone={squad.length < NAT_SQUAD_FLOOR ? 'gold' : 'action'} title={t('legacy.coSquadSub', { max: w.size, floor: NAT_SQUAD_FLOOR })} />
            {/* ---- THE SUMMONS ----
                Owner, v1.1.17: "the game stopping and asking the international
                coach to select his squad... It needs to be more obvious."
                The sheet starts blank and Continue is held until it is legal, so
                the desk has to say what is owed and offer a way through that is
                still a decision. The suggestion fills the sheet with the coaches'
                own order - the same recommendation the pool is sorted by - and he
                is free to tear it up: naming it in one tap is a choice he makes,
                which is not the same as it being made for him. */}
            {squad.length < NAT_SQUAD_FLOOR && (
              <div className="c9-summons">
                <b>{t('legacy.coNameIt', { n: squad.length, max: w.size, floor: NAT_SQUAD_FLOOR })}</b>
                <button className="btn gold block c9-go"
                  onClick={() => {
                    suggestNatSquad(game, pool, w.size)
                    void persist()
                    useStore.getState().touch()
                    redraw(n => n + 1)
                  }}>
                  {t('legacy.coTakeSuggestion')}
                </button>
              </div>
            )}
            {/* every shirt covered before the squad is announced (owner, 1.9.15) */}
            {squad.length > 0 && natShort(game).length > 0 && (
              <div className="c9-short" data-nat-short title={t('legacy.coShort', { list: natShort(game).map(pos => posName(pos as Pos)).join(', ') })}>
                <Tag tone="gold">{t('legacy.coShortTag')}</Tag>
                <span>{natShort(game).map(pos => posName(pos as Pos)).join(', ')}</span>
              </div>
            )}
            {/* THE SHAPE OF THE SQUAD, BEFORE THE NAMES.
                A coach picking a party of 32 is not reading a list, he is
                counting shirts - two hookers is a crisis and four is a waste.
                Each cell is a tap that filters the lists below to that shirt,
                so seeing a hole and filling it is one gesture. */}
            <div className="c9-shape" role="group" aria-label={t('legacy.coShape')}>
              <button className={`chip${posFilter === 'ALL' ? ' on' : ''}`} onClick={() => setPosFilter('ALL')}>
                {t('legacy.coFilterAll')}
              </button>
              {POS_ORDER.map(pos => {
                const n = squad.filter(p => p.pos === pos).length
                // two men in a shirt is one injury from a crisis: the coach
                // should see it without counting
                const thin = n < 2
                return (
                  <button key={pos} className={`chip${posFilter === pos ? ' on' : ''}${thin ? ' thin' : ''}`} onClick={() => setPosFilter(posFilter === pos ? 'ALL' : pos)}
                    title={thin ? t('legacy.coThin', { pos: posName(pos) }) : undefined}>
                    {pos} <b className="k-n">{n}</b>
                  </button>
                )
              })}
            </div>
            {/* what the lines under the heading said (the window note, the
                summons' how-to, two jobs and no favours): one tap away */}
            <Notes>
              <p>{t('legacy.coWindowOpen')}</p>
              {squad.length < NAT_SQUAD_FLOOR && <p>{t('legacy.coNameItSub', { floor: NAT_SQUAD_FLOOR, max: w.size })}</p>}
              {natId === 'LIO' && <p>{t('isles.deskSub')}</p>}
              {/* two jobs, no favours (9.10): the rule the call-up buttons now
                  obey, said before a refusal has to say it */}
              {club && <p>{t('legacy.coConflict', { club: club.short })}</p>}
            </Notes>
          </Section>
          <Section className="ln-group" title={t('legacy.coForwards')} right={String(squad.filter(p => FWD.includes(p.pos)).length)}>
            {table(squad.filter(p => FWD.includes(p.pos) && (posFilter === 'ALL' || p.pos === posFilter)), true)}
          </Section>
          <Section className="ln-group" title={t('legacy.coBacks')} right={String(squad.filter(p => !FWD.includes(p.pos)).length)}>
            {table(squad.filter(p => !FWD.includes(p.pos) && (posFilter === 'ALL' || p.pos === posFilter)), true)}
          </Section>
          {(() => {
            // A SHORTLIST, NOT A CENSUS. The qualified population is every
            // player of the nation in the game - two thousand of them for
            // England - and the old screen rendered all of it. Twenty of the
            // best, in the shirt you asked for, is what a selection meeting
            // actually looks at.
            const q = plain(query.trim())
            const shown = pool.filter(p => (posFilter === 'ALL' || p.pos === posFilter) && (!q || plain(p.name).includes(q)))
            const top = shown.slice(0, 20)
            return (
              <Section className="ln-group" title={t('legacy.coNextMen')} help="country.next"
                right={top.length ? <span title={posFilter === 'ALL'
                  ? t('legacy.coShowingAll', { n: top.length, total: shown.length })
                  : t('legacy.coShowing', { n: top.length, pos: posName(posFilter), total: shown.length })}><b>{top.length}</b> / {shown.length}</span> : undefined}>
                <input type="search" className="inline-input c9-search" data-nat-search value={query} onChange={e => setQuery(e.target.value)}
                  placeholder={t('legacy.coSearch')} aria-label={t('legacy.coSearch')} />
                {top.length ? table(top, false) : <div className="c9-none">{t(q ? 'legacy.coNoMatch' : 'legacy.coNobodyLeft')}</div>}
              </Section>
            )
          })()}
        </>
      ) : (
        <Section className="ln-group" title={t('legacy.coBetweenWindows')} help="country.between">
          {/* the countdown, in the owner's own unit ("could we have days til
              squad work") - the calendar knew and never said */}
          {(() => {
            const wks = weeksToSquad(game)
            return wks == null
              ? <div className="c9-none">{t('legacy.coNoWindowLeft')}</div>
              : <div className="t9-figs c9-figs">
                  <span className="t9-f"><b className="k-n">{Math.max(0, wks) * 7}</b><small>{t('legacy.coDaysToCamp')}</small></span>
                  <span className="t9-f"><b className="k-n">{(pool.length ? pool : squad).slice(0, NAT_SQUAD_SIZE).length}</b><small>{t('world.natFigLikely')}</small></span>
                </div>
          })()}
          {/* THE LIKELY SQUAD BY UNIT, AS DISCS (2.0 menus): nothing can be
              done with these men until camp opens, so they are a picture, not
              a list; a man who could not be called today is greyed. The list
              with clubs and injuries is in Notes. */}
          {([['legacy.coForwards', true], ['legacy.coBacks', false]] as const).map(([title, fwd]) => {
            const men = (pool.length ? pool : squad).slice(0, NAT_SQUAD_SIZE).filter(p => FWD.includes(p.pos) === fwd)
            return men.length === 0 ? null : (
              <div key={title} className="c9-unit">
                <div className="t9-shead"><span>{t(title)}</span><span>{men.length}</span></div>
                <div className="c9-grid">
                  {men.map(p => (
                    <div key={p.id} className={`c9-tile${natBarOf(game, p) ? ' barred' : ''}`} {...rowNav(() => go('player', p.id), p.name)}>
                      <Code>{p.pos}</Code>
                      <span>{surname(p.name)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )
          })}
          <Notes title={t('world.natSquadList')}>
            {table((pool.length ? pool : squad).slice(0, NAT_SQUAD_SIZE), false)}
          </Notes>
        </Section>
      )}
    </Sheet>
  )
}
