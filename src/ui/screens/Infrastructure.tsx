import { useState } from 'react'
import '../styles/infra.css'
import { useStore } from '../../store'
import {
  FACILITY_INFO, GROUND_TIERS, MAX_FACILITY, buildWeeks, demandCeiling, estateGrade, facilityCost, fmtMoney, groundBuildWeeks, groundLevel,
  type Club, type FacilityId, weeksBetween100 } from '../../game/model'
import { expansionPlan, requestExpansion, requestFacility } from '../../game/season'
import { MkHead } from '../marketParts'
import { Section, Sheet, Tabs } from '../kit/index'
import { ESTATE_SKU, GROUND_SKU, creditCount, hasEntitlement, tillOpen } from '../../game/monetise'
import { estateBuiltHere } from '../../game/grants'
import { setEstateStyle } from '../../game/estatestyle'
import { ord as ordUI, t, localeTag } from '../../game/i18n'
import CampusMap from '../CampusMap'
import GroundView from '../GroundView'
import type { CampusId } from '../../game/campusPlots'
import { Glyph } from '../glyphs'
import { motionOn } from '../../world/device'

/** What each level actually buys, in the manager's language. */
const EFFECT: Record<FacilityId, (lvl: number) => string> = {
  // SIGNED, and shown even at level nought, because this is the one facility
  // whose bottom rung is a PENALTY rather than an absence: a squad doing its
  // ruck work on a bog is worse at the breakdown than one that has no
  // opinion. Centred on level three, matching the engine.
  pitch: l => t('world.fxPitch', { pct: (l * 1.8 - 4.5).toFixed(1) }),
  gym: l => t('world.fxGym', { n: (l * 0.9).toFixed(1) }),
  recovery: l => t('world.fxRecovery', { pct: l * 3 }),
  paddock: l => t('world.fxPaddock', { pct: l * 20 }),
  kicking: l => t('world.fxKicking', { pct: (l * 0.5).toFixed(1) }),
  briefing: l => t('world.fxBriefing', { pct: l * 15 }),
  // each level adds three points to a boy's wonderkid chance (rollover/intake.ts WONDER_STEP, 1.9.21)
  academy: l => t('world.fxAcademy', { pct: (l * 3).toFixed(0) }),
  shop: l => t('world.fxShop', { amount: fmtMoney(Math.round(l * 9_000 * 1.2)) }),
  hospitality: l => t('world.fxHospitality', { pct: l * 4 }),
}

/** THE LEVEL AS FIVE PIPS for the panel: drawn, so they are the same size in every language */
function Pips({ n }: { n: number }) {
  return (
    <span className="inf-pips" role="img" aria-label={t('world.infLevelOf', { n })}>
      {Array.from({ length: MAX_FACILITY }, (_, i) => <i key={i} className={i < n ? 'on' : undefined} />)}
    </span>
  )
}

/** what each of the six grounds is, by the stage the pips show */
const GROUND_WORD = ['world.infGround0', 'world.infGround1', 'world.infGround2', 'world.infGround3', 'world.infGround4', 'world.infGround5']

/** THE FILTER ROW (owner, 6 Dec 2026): the estate by what it is for */
type Filter = 'all' | 'training' | 'fitness' | 'youth' | 'ground'
const FILTERS: { id: Filter; label: string; ids: CampusId[] }[] = [
  { id: 'all', label: 'world.infFilterAll', ids: [] },
  { id: 'training', label: 'world.infFilterTraining', ids: ['pitch', 'paddock', 'kicking', 'briefing'] },
  { id: 'fitness', label: 'world.infFilterFitness', ids: ['gym', 'recovery'] },
  { id: 'youth', label: 'world.infFilterYouth', ids: ['academy'] },
  { id: 'ground', label: 'world.infFilterGround', ids: ['stadium', 'hospitality', 'shop'] },
]
const filterOf = (f: Filter) => FILTERS.find(x => x.id === f)!

/**
 * The Club Infrastructure page (user request): the ground and every facility
 * on one screen, with the boardroom request for each sitting right next to it.
 */
export default function Infrastructure() {
  const game = useStore(s => s.game)!
  const touch = useStore(s => s.touch)
  const go = useStore(s => s.go)
  // KEYED TO THE CARD THAT ASKED, for the reason spelled out in Training.tsx:
  // a single banner at the top of the page is where a board's answer goes to
  // die on a phone. The estate header is always the first thing on screen so
  // the expansion reply is fine there; a facility five cards down is not, and
  // its "the reserves will not carry a build this size" was rendering out of
  // sight while the button under the thumb did nothing visible.
  const [msg, setMsg] = useState<{ key: string; text: string } | null>(null)
  const [itab, setItab] = useState<'ours' | 'league'>('ours')
  // TAPPING A PLOT ON THE MAP walks you to the card that owns it. The map is
  // the nice half of this page and the buttons are all in the list below it,
  // so a plot that did nothing when you pressed it read as broken. It scrolls
  // the card into view and rings it in gold until you touch something else.
  // 2.0, THE ESTATE FROM ABOVE (owner, 6 Dec 2026): a tap on a building picks it; the
  // panel under the picture shows it, the picture rings it. The ground is picked to begin
  // with, so its seats and its expansion are where they always were, first on the page.
  const [focus, setFocus] = useState<CampusId>('stadium')
  const [filter, setFilter] = useState<Filter>('all')
  const pick = (fid: CampusId, from: 'map' | 'list' = 'map') => {
    setFocus(fid)
    // a building the filter is hiding brings the whole estate back
    if (filter !== 'all' && !filterOf(filter).ids.includes(fid)) setFilter('all')
    // rAF: on the first paint of the tab the panel may not be laid out yet. A tap on the
    // picture leaves the page where it is unless the panel is off the bottom of the screen;
    // a tap on a row in the list goes back up to the picture, the panel under it
    requestAnimationFrame(() => {
      const behavior = motionOn() ? 'smooth' : 'auto'
      if (from === 'list') { document.querySelector('.gv, .campus-frame')?.scrollIntoView({ behavior, block: 'start' }); return }
      const el = document.getElementById('inf-panel')
      if (el && el.getBoundingClientRect().top > window.innerHeight - 140) el.scrollIntoView({ behavior, block: 'nearest' })
    })
  }
  // the picked building's row is marked in the list (.inf-row.on), as the picture rings it
  const shown = (fid: CampusId) => filter === 'all' || filterOf(filter).ids.includes(fid)
  const club = game.clubs[game.userClubId]
  const abs = game.season * 100 + game.week
  const grade = estateGrade(club)
  const plan = expansionPlan(game)
  // the ground is on the same builders' slot as the facilities now: the board
  // buys a stand, the stand takes twelve weeks, and nothing else is built
  // while it goes up
  const standBuild = game.stadiumBuild ?? null
  const standWeeks = standBuild ? Math.max(1, weeksBetween100(standBuild.done, abs)) : 0
  const busy = game.facilityBuild != null || standBuild != null
  // THE DOOR IS SHUT, AND THE SCREEN SAYS SO (1.9.21, a player on Discord:
  // "sat on 1.8 mil in the bank ... the board isn't letting me upgrade the
  // training field or any other amenities"). A refusal closes the boardroom to
  // every building request for eight weeks, and asking inside that window is
  // pressing the board: the first press halves its confidence. The buttons
  // looked exactly as they did before the refusal, so a manager who was told
  // no on one building and tried the next paid for it without being told
  // there was a price. Now the request buttons are off until the door reopens
  // and a line says when. A building the chairman has already granted is not
  // a request (requestFacility), so its button stays live.
  const doorShut = !game.unemployed && (game.facilityAskCooldown ?? 0) > abs
  const doorWeeks = doorShut ? Math.max(1, weeksBetween100(game.facilityAskCooldown ?? abs, abs)) : 0
  const ids = Object.keys(FACILITY_INFO) as FacilityId[]

  // where the estate ranks in your own league - the only comparison that stings
  const peers: Club[] = Object.values(game.clubs).filter(c => c.leagueId === club.leagueId)
  const ranked = [...peers].sort((a, b) => estateGrade(b).sum - estateGrade(a).sum)
  const rank = ranked.findIndex(c => c.id === club.id) + 1
  // ordUI, because ordinals are a language rather than a suffix (i18n.ts)
  const ord = ordUI(rank)

  // ---- THE PANEL UNDER THE PICTURE (owner, 6 Dec 2026) ----
  // The picked building: its name, its level as five pips, what this level gives and what
  // the next would, and the way to it (the cost, the builders' weeks and the board, exactly
  // the door the list below uses). The board's answer shows here when it was asked here.
  const gl = groundLevel(club.capacity)
  const topGround = gl >= GROUND_TIERS.length - 1
  const stadiumPanel = (
    <div className="inf-panel" id="inf-panel" aria-live="polite">
      <div className="inf-head">
        <h3>{club.stadium}</h3>
        <Pips n={gl} />
      </div>
      <div className="inf-sub">{t('world.infLevelOf', { n: gl })} · {t(GROUND_WORD[gl])}</div>
      <div className="inf-meta">
        {t('world.infSeats', { n: club.capacity.toLocaleString(localeTag()) })}
        {plan.played >= 1 && t('world.infAvgGate', { avg: plan.avg.toLocaleString(localeTag()), pct: Math.round(plan.fill * 100) })}
      </div>
      {/* the board will not build seats it cannot sell, so say out loud
          how many this club could shift on its name alone */}
      <div className="inf-meta">
        {t('world.infCatchment', {
          n: demandCeiling(club).toLocaleString(localeTag()),
          rest: club.capacity >= demandCeiling(club) * 0.95
            ? t('world.infHoldsAll')
            : t('world.infMoreThanHolds', { n: (demandCeiling(club) - club.capacity).toLocaleString(localeTag()) }),
        })}
      </div>
      {/* the estate's grade and its place in the league are the head's figures */}
      {!topGround && (
        <div className="inf-next">
          <span className="inf-k">{t('world.infNextLevel', { n: plan.nextLevel })}</span>
          <span>{t(GROUND_WORD[plan.nextLevel])}</span>
        </div>
      )}
      {standBuild && (
        <div className="inf-builders">
          {t(standWeeks === 1 ? 'world.infBuildersOne' : 'world.infBuilders', { n: standWeeks })}
          {' '}({standBuild.seats.toLocaleString(localeTag())})
        </div>
      )}
      {topGround ? <div className="inf-top">{t('world.infWorldClass')}</div> : (
        <div className="inf-buy">
          <div className="inf-cost">
            <b>{fmtMoney(plan.cost)}</b>
            <span>{t('world.infBuildWeeks', { n: groundBuildWeeks(plan.nextLevel) })}</span>
          </div>
          <button className="btn gold"
            disabled={club.capacity >= 82_000 || club.capacity >= demandCeiling(club) * 0.95 || plan.seats < 100 || busy || doorShut}
            onClick={() => { setMsg({ key: 'expand', text: requestExpansion(game) }); touch() }}>
            {t('world.infAskExpand')}<br />
            <span className="inf-btn-sub">{t('world.infSeatsCost', { seats: plan.seats.toLocaleString(localeTag()), cost: fmtMoney(plan.cost) })}</span>
          </button>
        </div>
      )}
      {msg?.key === 'expand' && <div className="inf-reply">{msg.text}</div>}
      {doorShut && (
        <div className="inf-door" data-door-shut>
          {t(doorWeeks === 1 ? 'world.infDoorShutOne' : 'world.infDoorShut', { n: doorWeeks })}
        </div>
      )}
    </div>
  )
  const facilityPanel = (fid: FacilityId) => {
    const info = FACILITY_INFO[fid]
    const lvl = club.facilities?.[fid] ?? 0
    const building = game.facilityBuild?.id === fid ? game.facilityBuild : null
    const weeksLeft = building ? Math.max(1, weeksBetween100(building.done, abs)) : 0
    const now = lvl === 0 && fid !== 'pitch' ? t('world.infNothing') : EFFECT[fid](lvl)
    return (
      <div className="inf-panel" id="inf-panel" aria-live="polite">
        <div className="inf-head">
          <h3>{t(info.name)}</h3>
          <Pips n={lvl} />
        </div>
        <div className="inf-sub">{t('world.infLevelOf', { n: lvl })}</div>
        {/* what it is for, once, here (the list below keeps to the levels) */}
        <div className="inf-meta">{t(info.desc)}</div>
        <div className="inf-next">
          <span className="inf-k">{t('world.infNow')}</span>
          <span>{now}</span>
        </div>
        {lvl < MAX_FACILITY && (
          <div className="inf-next">
            <span className="inf-k">{t('world.infNextLevel', { n: lvl + 1 })}</span>
            <span>{EFFECT[fid](lvl + 1)}</span>
          </div>
        )}
        {building && <div className="inf-builders">{t(weeksLeft === 1 ? 'world.infBuildersOne' : 'world.infBuilders', { n: weeksLeft })}</div>}
        {lvl >= MAX_FACILITY ? <div className="inf-top">{t('world.infWorldClass')}</div> : !building && (
          <div className="inf-buy">
            <div className="inf-cost">
              <b>{fmtMoney(facilityCost(info, lvl))}</b>
              <span>{t('world.infBuildWeeks', { n: buildWeeks(lvl + 1) })}</span>
            </div>
            <button className="btn gold" disabled={busy || (doorShut && !(game.boardGrant ?? []).includes(fid))}
              onClick={() => { setMsg({ key: `panel-${fid}`, text: requestFacility(game, fid) }); touch() }}>
              {t('world.infAskBoard')}<br />
              <span className="inf-btn-sub">{t('world.infLevelCost', { n: lvl + 1, cost: fmtMoney(facilityCost(info, lvl)) })}</span>
            </button>
          </div>
        )}
        {msg?.key === `panel-${fid}` && <div className="inf-reply">{msg.text}</div>}
        {doorShut && (
          <div className="inf-door" data-door-shut>
            {t(doorWeeks === 1 ? 'world.infDoorShutOne' : 'world.infDoorShut', { n: doorWeeks })}
          </div>
        )}
      </div>
    )
  }

  return (
    <>
      {/* THE HEAD (2.0, the approved menu look, as the Transfer centre): the
          ground's seats, the estate's grade and its place in the league as
          three figures, then the tabs as plain words */}
      <MkHead className="inf-top-head" data-infra-head figs={[
        { key: 'seats', v: club.capacity.toLocaleString(localeTag()), l: t('club.capacity') },
        { key: 'grade', v: t(grade.label), tone: 'gold', l: t('world.infEstate'), title: t('world.infRankLine', { sum: grade.sum, max: grade.max, ord, n: peers.length }) },
        { key: 'rank', v: <>{ord}<small>/{peers.length}</small></>, l: t('world.infLeagueRank') },
      ]}
        tabs={<Tabs value={itab} onChange={setItab} label={t('groups.infra')} tabs={[
          { id: 'ours', label: t('world.infOurEstate') },
          { id: 'league', label: t('world.infTheLeague') },
        ]} />} />
      {/* ---- THE WHOLE ESTATE, AT THE TOP ----
          Owner, 1.5.8: "max upgrade facilities should be at the top of the club
          infrastructure page. In a future update I want us to develop this part
          of the game." It was only ever on the Store shelf, which is the last
          place somebody standing on the facilities page would look for it.

          It LEADS to the shelf rather than carrying its own Buy. The estate row
          has three states - buy it, build it free at this club, buy the repeat
          for a new ground - and each one moves real money; a second copy here
          would be a second implementation of that, free to drift from the first
          the way the two heal doors nearly did. One till, one door, and this is
          a sign pointing at it. */}
      {/* OFF THE SHELF (owner, 6 Dec 2026): the sign now shows only to an old buyer
          with a build still to use, the free first ground or a banked credit.
          2.0: a plain row, its name bold, its line quiet, the door a gold word */}
      {tillOpen() && !estateBuiltHere(game) && ((hasEntitlement(ESTATE_SKU) && (game.estateClubs ?? []).length === 0) || creditCount(GROUND_SKU) > 0) && (
        <button className="inf-sign" onClick={() => go('supporter')}>
          <span className="inf-sign-t">
            <b>{t('store.estate')}</b>
            <span>{t('store.estateLine')}</span>
            <span className="inf-sign-go">{t('store.estateBuild')}</span>
          </span>
        </button>
      )}

      {/* the ground's panel as it was, at the head of the league table; on our estate the
          same figures and the same button are in the panel under the picture */}
      {itab === 'league' && <Sheet className="inf-sheet ln" data-infra-league>
        <Section className="ln-group" id="fac-stadium">
          {/* THE GROUND IS A LADDER TOO (owner, v1.6.8): six grounds from a
              village pitch to a stadium, read off the seats. Same pips as
              the nine facilities, because it is the same kind of thing. */}
          <div className="inf-head">
            <h3><Glyph name="stadium" /> {club.stadium}</h3>
            <Pips n={groundLevel(club.capacity)} />
          </div>
          <div className="inf-meta">
            {t('world.infSeats', { n: club.capacity.toLocaleString(localeTag()) })}
            {plan.played >= 1 && t('world.infAvgGate', { avg: plan.avg.toLocaleString(localeTag()), pct: Math.round(plan.fill * 100) })}
          </div>
          {/* the board will not build seats it cannot sell, so say out loud
              how many this club could shift on its name alone */}
          <div className="inf-meta">
            {t('world.infCatchment', {
              n: demandCeiling(club).toLocaleString(localeTag()),
              rest: club.capacity >= demandCeiling(club) * 0.95
                ? t('world.infHoldsAll')
                : t('world.infMoreThanHolds', { n: (demandCeiling(club) - club.capacity).toLocaleString(localeTag()) }),
            })}
          </div>
          {standBuild && (
            <div className="inf-builders">
              {t(standWeeks === 1 ? 'world.infBuildersOne' : 'world.infBuilders', { n: standWeeks })}
              {' '}({standBuild.seats.toLocaleString(localeTag())})
            </div>
          )}
          {groundLevel(club.capacity) >= GROUND_TIERS.length - 1 && (
            <div className="inf-top">{t('world.infWorldClass')}</div>
          )}
          {groundLevel(club.capacity) < GROUND_TIERS.length - 1 && (
            <button className="btn ghost inf-word"
              disabled={club.capacity >= 82_000 || club.capacity >= demandCeiling(club) * 0.95 || plan.seats < 100 || busy || doorShut}
              onClick={() => { setMsg({ key: 'expand', text: requestExpansion(game) }); touch() }}>
              {t('world.infAskExpand')} · {t('world.infSeatsCost', { seats: plan.seats.toLocaleString(localeTag()), cost: fmtMoney(plan.cost) })}
            </button>
          )}
          {msg?.key === 'expand' && <div className="inf-reply">{msg.text}</div>}
          {doorShut && (
            <div className="inf-door" data-door-shut>
              {t(doorWeeks === 1 ? 'world.infDoorShutOne' : 'world.infDoorShut', { n: doorWeeks })}
            </div>
          )}
        </Section>
        <Section className="ln-group" title={t('world.infLeagueEstates')} sub={t('world.infLeagueEstatesSub')}>
          {/* A CLUB A ROW: its name bold over its verdict and its seats, its
              estate the figure; your own in gold */}
          <div className="inf-league">
            {ranked.map(c => {
              const g2 = estateGrade(c)
              return (
                <div key={c.id} className={`inf-lrow${c.id === club.id ? ' me' : ''}`}>
                  <span className="inf-lrow-t">
                    <b>{c.short}</b>
                    <span>{t(g2.label)} · {t('world.infSeats', { n: c.capacity.toLocaleString(localeTag()) })}</span>
                  </span>
                  <b className="k-n inf-lrow-v">{g2.sum}<small>/{g2.max}</small></b>
                </div>
              )
            })}
          </div>
        </Section>
      </Sheet>}

      {itab === 'ours' && <>
      {/* THE CAMPUS ITSELF, above the list. Owner, v1.6.6: "get it working so
          when you upgrade the map updates". Every tile is read from the live
          save, so the map is the estate rather than a picture of one. */}
      {/* 2.0: THE CLUB'S OWN GROUND IN 3D, built from this save, where the
          map was; a bought facility rises in it. Without WebGL the 1.9.20
          map is shown exactly as it was. Owner, 6 Dec 2026: seen from above,
          the buildings round the stadium, a tap on one showing it below. */}
      <GroundView game={game} onPick={pick} fallback={<CampusMap game={game} onPick={pick} />} overhead
        selected={focus} lit={filter === 'all' ? null : filterOf(filter).ids}
        onStyle={st => { if (setEstateStyle(game, st)) touch() }} onStore={() => go('supporter')} />
      <div className="inf-filter" role="toolbar" aria-label={t('world.infFilterLabel')}>
        {FILTERS.map(f => (
          <button key={f.id} className={filter === f.id ? 'on' : undefined} aria-pressed={filter === f.id}
            onClick={() => {
              setFilter(f.id)
              // the panel follows the filter: the picked building stays if it is in it, else the first that is
              if (f.id !== 'all' && !f.ids.includes(focus)) setFocus(f.ids[0])
            }}>
            {t(f.label)}
          </button>
        ))}
      </div>
      <Sheet className="inf-sheet ln" data-infra-ours>
      <Section className="inf-panel-sec">
        {focus === 'stadium' ? stadiumPanel : facilityPanel(focus)}
      </Section>
      <Section className="ln-group" title={t('world.infFacilities')} help="infra.levels">
      {/* said again here (1.9.21): the refusal is given in this list, and that
          is where the manager is looking when it lands */}
      {doorShut && (
        <div className="inf-door" data-door-shut-list>
          {t(doorWeeks === 1 ? 'world.infDoorShutOne' : 'world.infDoorShut', { n: doorWeeks })}
        </div>
      )}
      {/* A FACILITY A ROW (the approved look): its name (a tap picks it in
          the picture), its level as pips, what the level gives in a quiet
          line, and the ask as a green word at the right */}
      <div className="inf-list">
        {ids.filter(fid => shown(fid)).map(fid => {
          const info = FACILITY_INFO[fid]
          const lvl = club.facilities?.[fid] ?? 0
          const cost = facilityCost(info, lvl)
          const building = game.facilityBuild?.id === fid ? game.facilityBuild : null
          const weeksLeft = building ? Math.max(1, weeksBetween100(building.done, abs)) : 0
          return (
            <div className={`inf-row${focus === fid ? ' on' : ''}`} key={fid} id={`fac-${fid}`}>
              <div className="inf-row-top">
                <div className="inf-row-t">
                  {/* A TAP ON THE NAME picks it too, ringing it in the picture and opening it in the panel */}
                  <b>
                    <button className="inf-rowpick" onClick={() => pick(fid, 'list')}>
                      <Glyph name={info.icon} /> {t(info.name)}
                    </button>
                    <Pips n={lvl} />
                  </b>
                  <span>
                    {lvl === 0 && fid !== 'pitch'
                      ? t('world.infNothing')
                      : t('world.infLevelIs', { n: lvl, effect: EFFECT[fid](lvl) })}
                  </span>
                  {building && <span className="inf-builders">{t(weeksLeft === 1 ? 'world.infBuildersOne' : 'world.infBuilders', { n: weeksLeft })}</span>}
                </div>
                {!building && lvl < MAX_FACILITY && (
                  <button className="btn ghost inf-ask" disabled={busy || (doorShut && !(game.boardGrant ?? []).includes(fid))}
                    onClick={() => { setMsg({ key: fid, text: requestFacility(game, fid) }); touch() }}>
                    {t('world.infAskBoard')}<br />
                    <span className="inf-btn-sub">{t('world.infLevelCost', { n: lvl + 1, cost: fmtMoney(cost) })}</span>
                  </button>
                )}
                {lvl >= MAX_FACILITY && <span className="inf-max">{t('world.infWorldClass')}</span>}
              </div>
              {msg?.key === fid && <div className="inf-reply">{msg.text}</div>}
            </div>
          )
        })}
      </div>
      </Section>
      </Sheet>
      </>}
      <div className="spacer" />
    </>
  )
}
