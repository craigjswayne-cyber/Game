/**
 * ONE WAY FROM THE GAME TO THE GROUND (2.0 stage 5).
 *
 * Everything the 3D ground needs is already in the save: the seats, the nine
 * facilities, the kit colours, the sponsors the commercial department signed,
 * the state of the grass. This is the one function that reads them, so the
 * Infrastructure screen, the match and the test page all build the same
 * ground for the same club. It draws nothing from the world's random stream
 * and changes nothing in the save.
 *
 *   capacity         Club.capacity: the level (ground.ts tierOf)
 *   facilities       Club.facilities, 0 to 5 each (facilities.ts draws them)
 *   builders         GameState.facilityBuild or stadiumBuild, the manager's own club only
 *   colours          Club.colors: the seats and the flags. The discs follow
 *                    kit.ts (a green first colour plays in the second; the
 *                    pitch is always green): discKit below
 *   sponsors         sponsors.ts sponsorsFor
 *   style            Club.estateStyle (game/estatestyle.ts): how the ground is built
 *   pitch            season.ts pitchState, from the pitch facility
 *   a Test or a final at a neutral venue: level 6, the venue's seats, no campus
 *   a Test's crowd   the two nations' colours (data/natcolours.ts), never a club's:
 *                    mostly the host's, a share of the visitors' through the ground
 *                    and their own block in the away end; the seats and the boards
 *                    are the national stadium's own, the host's partners on them
 */
import type { GameState, Fixture, Weather, FinalVenue } from '../game/model'
import type { SiteId } from './facilities'
import type { GroundSpec, PitchState } from './ground'
import { sponsorsFor } from './sponsors'
import { pitchState } from './season'
import { discKit, type Kit } from './kit'
import { hashString } from '../game/rng'
import { clubCode } from '../game/model/club'
import type { OfficeSpec, OfficeStyle, OfficeTrophy, OfficeSlotLabels } from './office'
import type { LightLook } from './light'
import { NAT_KIT_FALLBACK, NAT_KIT_FALLBACK_OPP, natKit } from '../data/natcolours'
import { seasonLabel } from '../game/model/calendar'
import { t, ord, compLabel, localeTag } from '../game/i18n'
import { dreamState } from '../game/dream'
import { rivalsOf } from '../game/rivalries'
import { estateStyleOf } from '../game/estatestyle'
import { normaliseOffice, resolvePlaces, type ItemKind, type OfficePrefs } from '../game/officeplaces'
import { nationName } from '../game/nations'

export interface GroundOpts {
  /** the fixture being played here (its week, its venue, its attendance) */
  fixture?: Pick<Fixture, 'week' | 'homeId' | 'venue' | 'att'> & { awayId?: string }
  /** the weather on the day (the pitch's mud); dry if not given */
  weather?: Weather
  /** how full the ground is, 0..1; from the fixture's attendance, or empty on a training day */
  fill?: number
  /** a Test match: the national stadium, level 6 */
  international?: boolean
  /** the two nations of a Test (codes such as NZL), when the fixture does not name
   *  them itself (the test page plays a club match under a Test's colours). A
   *  fixture between two sides that are not clubs is read as a Test on its own. */
  nations?: { home: string; away: string }
  /** a final at a neutral venue (fixture.venue is read too) */
  venue?: FinalVenue
  /** a pitch to show instead of the club's own (the test page's previews) */
  pitch?: PitchState
  /** facilities kept apart so the screen can raise them */
  reveal?: SiteId[]
}

/** the national stadium's seats when a Test names no venue */
const TEST_CAPACITY = 62_000
/** a national stadium's seats at a Test, lower tier then upper: nobody's colours */
const TEST_SEATS: [string, string] = ['#353a41', '#5c636c']

/** a Test's two nations: given, or read off a fixture between two sides that are not clubs */
export function testNations(state: GameState, clubId: string, opts: GroundOpts = {}): { home: string; away: string } | null {
  if (opts.nations) return opts.nations
  const home = opts.fixture?.homeId ?? clubId, away = opts.fixture?.awayId
  return away && !state.clubs[home] && !state.clubs[away] ? { home, away } : null
}

export function groundFor(state: GameState, clubId: string, opts: GroundOpts = {}): GroundSpec {
  const nations = testNations(state, clubId, opts)
  // a Test is played at the host's national stadium, whoever's id the caller passed
  const club = nations ? undefined : state.clubs[clubId]
  const venue = opts.venue ?? opts.fixture?.venue
  const neutral = !!venue || !!opts.international || !club
  const capacity = venue?.capacity ?? (opts.international || !club ? TEST_CAPACITY : club.capacity)
  const fx = opts.fixture ?? { week: state.week, homeId: clubId, venue }
  const pitch = opts.pitch ?? pitchState(state, fx, opts.weather ?? 'Dry', { international: !!opts.international })
  const att = opts.fixture?.att
  const fill = opts.fill ?? (att != null ? Math.min(1, Math.max(0.25, att / Math.max(1, capacity))) : 0)
  // a national stadium's seats are its own, a dark slate that is nobody's colours, so
  // the two nations' shirts in them are what reads; a club's are its colours
  const colors = nations ? TEST_SEATS : club?.colors ?? ['#f4f1ea', '#1b1f24']
  // a named venue is itself; otherwise a Test is at the host's own stadium, with the
  // host's partners on the boards, the same every time it hosts
  const venueId = venue?.name ?? (nations ? nations.home : clubId)
  return {
    // every club its own layout of trees and houses, the same every time
    seed: hashString(neutral ? `venue|${venueId}` : `ground|${clubId}`) % 1_000_003,
    capacity,
    level: neutral ? 6 : undefined,
    seat: colors[0],
    trim: colors[1],
    // the visitors' supporters wear their side's first colour
    away: nations ? (natKit(nations.away) ?? NAT_KIT_FALLBACK_OPP)[0]
      : opts.fixture?.awayId ? state.clubs[opts.fixture.awayId]?.colors[0] : undefined,
    // and at a Test the home crowd wears the host nation's, not the seats'
    fans: nations ? natKit(nations.home) ?? NAT_KIT_FALLBACK : undefined,
    fill,
    pitch,
    sponsors: sponsorsFor(state, nations && !venue ? `nation:${nations.home}` : neutral ? `venue:${venueId}` : clubId),
    facilities: neutral ? undefined : { ...(club.facilities ?? {}) },
    // the builders: a facility the board has funded, or new seats going in
    building: !neutral && clubId === state.userClubId ? state.facilityBuild?.id ?? (state.stadiumBuild ? 'stadium' : null) : null,
    reveal: opts.reveal,
    // the clubhouse sign and the letters in the seats: the club's own, none at a neutral venue
    name: neutral ? undefined : club.short,
    code: neutral ? undefined : clubCode(club.short),
    // how the club built it (game/estatestyle.ts): a neutral venue is as built
    style: neutral ? undefined : estateStyleOf(state, clubId),
  }
}

/** the disc colours a club plays in (kit.ts): its first colour, or its second when the first is green */
export function clubKit(state: GameState, clubId: string): Kit | null {
  const c = state.clubs[clubId]
  return c ? discKit(c.colors) : null
}

// ---------------------------------------------------------------------------
// THE OFFICE FROM THE GAME (office.ts). Read only, like groundFor: the club,
// its ground for the window, the XV, the last result, and what the career has
// earned (trophies, a shirt per club managed, cuttings from the ledger, Test
// caps, the record gate, a book for every season finished). A career with none
// of them has a bare desk. Every word in the room is in the reader's language.

/** THE BACK PAGE'S HEADLINE, from the score: the margin and which way it went.
 *  A draw is a draw, and a hiding is not "not by much" */
export function backHeadline(us: number, them: number): string {
  const m = us - them
  if (m === 0) return t('office.backDrawn')
  if (m > 0) return t(m <= 5 ? 'office.backWonClose' : m >= 20 ? 'office.backWonBig' : 'office.backWon')
  return t(-m <= 7 ? 'office.backLostClose' : -m >= 20 ? 'office.backLostBig' : 'office.backLost')
}

/** the dreams that are about silverware, and the competitions each one stands for */
const TROPHY_DREAMS: Record<string, string[]> = { europe: ['cc'], double: ['league', 'cc'], dynasty: ['league'], league: ['league'], immortal: [] }
/** the dreams that are about a national side: they name the cap's place */
const TEST_DREAMS = new Set(['world', 'intl'])

/** WHAT FILLS EACH EMPTY PLACE (proposal 7): the goals the game already keeps,
 *  in plain words. The league and the cups the club is entered in, a title
 *  counted as legacy.ts counts them, the dream if it is about silverware or a
 *  Test side, the ledger's firsts not yet had, the record gate. No numbers
 *  still to go, no timers: only what earns the place. */
export function slotLabelsFor(state: GameState): OfficeSlotLabels {
  const id = state.userClubId
  const club = state.clubs[id]
  const m = state.mgr
  const compName = (cid: string) => compLabel(state.comps[cid]?.name ?? t(`compName.${cid.replace(':', '_')}`))
  const covered = new Set<string>()
  const trophies: string[] = []
  // the dream first, when it is about silverware and not yet done
  const dream = dreamState(state)
  if (dream && !dream.progress.done && TROPHY_DREAMS[dream.def.id]) {
    trophies.push(t('office.slotDream', { dream: t(dream.def.titleLowerK, dream.titleV) }))
    for (const c of TROPHY_DREAMS[dream.def.id]) covered.add(c === 'league' ? club?.leagueId ?? '' : c)
  }
  // the league: its title, or the next one as legacy.ts's horizon puts it
  if (club?.leagueId && !covered.has(club.leagueId)) {
    const titles = m.finishes.filter(f => m.trophies.some(x => x.compId === f.leagueId && x.season === f.season)).length
    trophies.push(titles ? t('legacy.hzNthTitle', { n: ord(titles + 1) }) : t('office.slotLeague', { comp: compName(club.leagueId) }))
  }
  // the cups the club is entered in this season and has not won
  for (const c of Object.values(state.comps)) {
    if (c.type !== 'cup' || covered.has(c.id) || !c.teamIds?.includes(id)) continue
    if (m.trophies.some(x => x.compId === c.id)) continue
    trophies.push(t('office.slotCup', { comp: compName(c.id) }))
  }
  // the cap: a national side, or the dream that is about one
  const cap = dream && !dream.progress.done && TEST_DREAMS.has(dream.def.id)
    ? t('office.slotDream', { dream: t(dream.def.titleLowerK, dream.titleV) }) : t('office.slotCap')
  // the ledger's firsts this career has not had yet (season/news.ts writes them)
  const had = (k: string, at?: string) => (state.ledger ?? []).some(e => e.k === k && (at == null || String(e.v.at) === at))
  const cuttings: string[] = []
  if (!had('news.ledgerFirstAway')) cuttings.push(t('office.slotFirstAway'))
  if (rivalsOf(id).length && !had('news.ledgerFirstDerby')) cuttings.push(t('office.slotFirstDerby'))
  for (const n of [10, 20]) if (!had('news.ledgerUnbeaten', String(n))) cuttings.push(t('office.slotUnbeaten', { n }))
  return {
    trophies,
    cap,
    shirts: [t('office.slotShirtFirst'), t('office.slotShirtNext')],
    cuttings,
    ticket: t('office.slotRecordGate'),
  }
}

/** the save's office (state.office): style, jacket and the manager's placings, healed */
export const officePrefs = (state: GameState): OfficePrefs => normaliseOffice(state.office)

export function officeFor(state: GameState, opts: { style?: OfficeStyle; look?: LightLook; fresh?: boolean; jacket?: boolean } = {}): OfficeSpec {
  const id = state.userClubId
  const club = state.clubs[id]
  const name = (cid: string) => state.clubs[cid]?.short ?? cid
  // the XV as picked, by name
  const sheet = (club.tactic?.lineup ?? []).slice(0, 15).map(pid => (pid != null ? state.players[pid]?.name ?? '' : ''))
  // the last match the club played
  const last = [...state.fixtures].filter(f => f.played && (f.homeId === id || f.awayId === id))
    .sort((a, b) => b.week - a.week)[0]
  const us = last ? (last.homeId === id ? last.homeScore : last.awayScore) : 0
  const them = last ? (last.homeId === id ? last.awayScore : last.homeScore) : 0
  const prefs = officePrefs(state)
  const place = (id: string) => prefs.placements[id]
  // the newest silver first: when the sideboard is full, the latest trophy is the one on show
  const trophies: OfficeTrophy[] = (state.mgr?.trophies ?? []).map(tr => {
    const comp = state.comps[tr.compId]
    const kind: OfficeTrophy['kind'] = /eur|champ|chal/i.test(tr.compId) ? 'europe' : comp?.type === 'league' ? 'league' : 'cup'
    const id = `trophy:${tr.compId}:${tr.season}`
    return { id, place: place(id), kind, name: compLabel(comp?.name ?? t(`compName.${tr.compId.replace(':', '_')}`)), season: seasonLabel(tr.season) }
  }).reverse()
  // a shirt for every club the manager has run: the trophies' and the finishes' clubs, and this one
  const clubs = [...new Set([id, ...(state.mgr?.finishes ?? []).map(f => f.clubId), ...(state.mgr?.trophies ?? []).map(tr => tr.clubId)].filter((c): c is string => !!c && !!state.clubs[c]))]
  const fresh = opts.fresh ?? (!last && !trophies.length && !(state.ledger ?? []).length)
  // a cap for every national side coached: the finished stints, and the one in hand
  const nats = [...new Set([...(state.natHistory ?? []).map(n => n.nat), ...(state.natTeam ? [state.natTeam] : [])])]
  return {
    style: opts.style ?? prefs.style,
    look: opts.look ?? 'sun',
    club: { name: club.name, short: club.short, code: clubCode(club.short), colors: club.colors },
    ground: groundFor(state, id),
    fresh,
    teamSheet: sheet.some(Boolean) ? sheet : undefined,
    lastResult: last ? {
      home: name(last.homeId), away: name(last.awayId), hs: last.homeScore, as: last.awayScore,
      headline: backHeadline(us, them),
      date: t('office.backDate', { n: last.week }),
    } : undefined,
    trophies,
    shirts: clubs.map(c => ({ id: `shirt:${c}`, place: place(`shirt:${c}`), club: state.clubs[c].short, colors: state.clubs[c].colors })),
    // the ledger's own line, in the reader's language (the news filed it in English)
    cuttings: (state.ledger ?? []).slice(-3).reverse().map(e => {
      const id = `cut:${e.k}:${e.season}:${e.week}`
      return { id, place: place(id), headline: t(e.k, e.v), date: t('office.cutDate', { season: seasonLabel(e.season), n: e.week }) }
    }),
    // each in the nation's own colours (data/natcolours.ts), the women's side as the men's
    caps: nats.map(n => { const k = natKit(n.replace(/^w:/, '')) ?? NAT_KIT_FALLBACK; return { id: `cap:${n}`, place: place(`cap:${n}`), nation: n, colour: k[0], trim: k[1] } }),
    recordGate: state.gateRecord ? { id: 'ticket', place: place('ticket'), att: state.gateRecord.att, opp: name(state.gateRecord.oppId), date: seasonLabel(state.gateRecord.season) } : undefined,
    jacket: opts.jacket ?? prefs.jacket,
    // a book for every season finished, in the colours of the club it was at
    seasons: (state.mgr?.finishes ?? []).map(f => {
      const c = state.clubs[f.clubId ?? id] ?? club
      const label = seasonLabel(f.season)
      return { season: f.season, label, text: t('office.spine', { season: label, finish: ord(f.pos) }), colors: c.colors,
        trophy: (state.mgr?.trophies ?? []).some(tr => tr.season === f.season) }
    }),
    slotLabels: slotLabelsFor(state),
  }
}

/** AN EARNED THING, as the office screen lists it: its id (the save's key for its place), its
 *  kind, a plain name and a second line, and where it is now (a place id, or null: not on show) */
export interface OfficeItem { id: string; kind: ItemKind; name: string; line: string; place: string | null }

/** everything the career has earned for the room, in the room's own order, and where each sits */
export function officeItemsFor(spec: OfficeSpec): OfficeItem[] {
  if (spec.fresh) return []
  const out: OfficeItem[] = []
  for (const tr of spec.trophies ?? []) out.push({ id: tr.id!, kind: 'trophy', name: tr.name, line: tr.season, place: null })
  for (const c of spec.caps ?? []) out.push({ id: c.id!, kind: 'cap', name: t('office.itemCap', { nation: nationName(c.nation.replace(/^w:/, '')) }), line: '', place: null })
  for (const sh of spec.shirts ?? []) out.push({ id: sh.id!, kind: 'shirt', name: t('office.itemShirt', { club: sh.club }), line: '', place: null })
  for (const c of (spec.cuttings ?? []).slice(0, 3)) out.push({ id: c.id!, kind: 'cutting', name: c.headline, line: c.date, place: null })
  if (spec.recordGate) out.push({ id: 'ticket', kind: 'ticket', name: t('office.itemTicket'), line: t('office.itemTicketLine', { n: spec.recordGate.att.toLocaleString(localeTag()), opp: spec.recordGate.opp }), place: null })
  const { at } = resolvePlaces(out.map(x => ({ id: x.id, kind: x.kind, place: placeOf(spec, x.id) })))
  for (const x of out) x.place = at.get(x.id) ?? null
  return out
}
/** the place the spec carries for a thing (the save's choice), if any */
function placeOf(spec: OfficeSpec, id: string): string | undefined {
  const all: { id?: string; place?: string }[] = [...spec.trophies ?? [], ...spec.caps ?? [], ...spec.shirts ?? [], ...(spec.cuttings ?? []).slice(0, 3), ...(spec.recordGate ? [spec.recordGate] : [])]
  return all.find(x => x.id === id)?.place
}
