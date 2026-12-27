/**
 * THE WALK-OUT, FULL TIME AND THE BENCH (owner, 5 Dec 2026: "There should be a
 * tunnel when players run out at the beginning of the game and then they head
 * there at full time and disappear with the full time result showing." and
 * "Subs should also sit on the bench.").
 *
 * Two short scripted scenes on the pitch, both drawn through the view's own
 * setFrame, so nothing about how a highlight plays is changed:
 *   the walk-out: the referee leads, the two sides follow him out of the
 *   tunnel in two lines and fan out to their places for the first moment;
 *   full time: everyone walks from where the last moment left them to the
 *   tunnel and is gone, nearest first, under the full-time card.
 * And the bench: the eight replacements sat in each dugout, a man coming on
 * leaving his seat and the man he replaced sitting down in it as the story
 * passes the change.
 *
 * A TEST (owner, 5 Dec: "When teams have a pre game ritual like the haka they
 * should do this pre game, all internationals need them to line up for
 * anthems"): the two XVs come out to two lines either side of halfway, facing
 * the main stand, for the anthems (the visitors' first), then a side with a
 * challenge lays it down in its own shape (ui/ritual.ts) behind its ten-metre
 * line, the other side in a line behind halfway, before both go to their places.
 */
import { motionOn } from '../device'
import type { PitchFrame, WorldView } from '../view'
import { FIELD_W } from '../ground'
import type { MatchEvent } from '../../game/model'
import { NAT_KIT_FALLBACK, NAT_KIT_FALLBACK_OPP, natAnthem, natChallenge, natHymn, natKit } from '../../data/natcolours'
import { nationNameIn } from '../../game/nations'
import { t as tr, getLang } from '../../game/i18n'
import { ritualFormation, facingLine, RITUAL_FRONT, FACING_FRONT } from '../../ui/ritual'
import { matchKits, statColours } from '../kit'

/** the two nations of a Test (codes such as NZL), for the anthems and any challenge */
export interface Intl { home: string; away: string; colours?: { home: string; away: string } }

/** ?intl=NZL-ENG on the test page: a Test between those two nations (their
 *  kits, names and ceremony; the match itself is played between their squads,
 *  testmatch.ts). Null when the parameter is absent. */
export function previewIntl(param: string | null, view: WorldView, names: HTMLElement[], dots: HTMLElement[]): Intl | null {
  const m = /^([A-Z]{3})-([A-Z]{3})$/.exec((param ?? '').toUpperCase())
  if (!m) return null
  const [home, away] = [m[1], m[2]]
  const kits = matchKits(natKit(home) ?? NAT_KIT_FALLBACK, natKit(away) ?? NAT_KIT_FALLBACK_OPP)
  view.setKits(kits.home, kits.away)
  ;[home, away].forEach((c, i) => { names[i].textContent = nationNameIn('en', c) })
  ;[kits.home, kits.away].forEach((k, i) => { dots[i].style.background = k.fill; dots[i].style.borderColor = k.ring })
  return { home, away, colours: statColours(kits) }
}

type Pt = { x: number; y: number }

export interface WalkoutDeps {
  match: HTMLElement
  /** the world's game: the women's sides keep their own rituals */
  gender?: 'm' | 'w'
  view: WorldView
  events: MatchEvent[]
  homeId: string
  names: { home: string; away: string }
  /** each side's own colour for the card (kit.ts statColours) */
  colours: { home: string; away: string }
  /** a Test's shirt colours for the band along the card's top (the colours above are the readable ones) */
  bands?: { home: string; away: string }
  /** where everyone stands for the first moment (its frame at t = 0) */
  kickoff: () => PitchFrame
  /** the 23 ids of each side as they started, and as they finished */
  lineups: { home: (number | null)[]; away: (number | null)[] }
  finals: { home: (number | null)[]; away: (number | null)[] }
  /** the minute each replacement came on (the engine's own onAt) */
  onAt: { home?: Map<number, number>; away?: Map<number, number> }
  /** back to the story once the teams are out */
  enterStory: () => void
  /** full time is over: round again from the start (the test page) */
  onLoop: () => void
  /** full time is over and there is no going round again: the host takes it from here (the game) */
  onFullTime?: () => void
  /** a Test: anthems, and a challenge where a side has one */
  intl?: Intl | null
}

export interface Walkout {
  /** begin the walk-out (the sides come out of the tunnel) */
  start: () => void
  /** move a scene on by dt match seconds; true while a scene owns the screen */
  tick: (dt: number) => boolean
  /** the last story line has gone: everyone off to the tunnel */
  fullTime: () => void
  /** the story has reached the second half (after the half-time stats): the
   *  pitch cuts to both sides in place at their new ends, the visitors kick
   *  off (Law 12), back to the story when it comes down */
  secondHalf: () => void
  /** the skip button: true when it skipped a scene */
  skip: () => boolean
  busy: () => boolean
  /** drop a scene where it stands, with no hand-back (the test's seek) */
  cancel: () => void
  /** the story or a moment has reached this event: the bench as it stands then */
  passed: (upTo: number) => void
  /** pose a scene at time t, for screenshots (pause the match first) */
  at: (scene: 'walkout' | 'fulltime' | 'restart', t: number) => void
  /** every change of the match: at which event, which seat, who on and who off */
  subs: () => { home: { at: number; seat: number; on: number; off: number }[]; away: { at: number; seat: number; on: number; off: number }[] }
}

// ---- small geometry ----
const smooth = (t: number) => { const x = Math.max(0, Math.min(1, t)); return x * x * (3 - 2 * x) }
const lenOf = (p: Pt[]) => { let l = 0; for (let i = 1; i < p.length; i++) l += Math.hypot(p[i].x - p[i - 1].x, p[i].y - p[i - 1].y); return l }
function along(p: Pt[], d: number): Pt {
  for (let i = 1; i < p.length; i++) {
    const l = Math.hypot(p[i].x - p[i - 1].x, p[i].y - p[i - 1].y)
    if (d <= l || i === p.length - 1) {
      const k = l > 0 ? Math.max(0, Math.min(1, d / l)) : 1
      return { x: p[i - 1].x + (p[i].x - p[i - 1].x) * k, y: p[i - 1].y + (p[i].y - p[i - 1].y) * k }
    }
    d -= l
  }
  return p[p.length - 1]
}
/** the same line moved sideways by o metres (positive: to the right walking along it) */
function offset(p: Pt[], o: number): Pt[] {
  return p.map((q, i) => {
    const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)]
    const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1
    return { x: q.x - (dy / l) * o, y: q.y + (dx / l) * o }
  })
}

/** one disc's journey in a scene: it sets off at `s`, takes `T` seconds over the
 *  route, easing in and out, and is drawn at the size `size` gives for how far it has gone */
interface Leg { route: Pt[]; L: number; s: number; T: number; size: (d: number, L: number) => number; v?: number }
const legAt = (g: Leg, t: number) => {
  // a leg with a walking pace (single file down a club path) keeps the same
  // speed as the man in front, so nobody overtakes on the path, and slows into
  // his place over the last three metres
  let d: number
  if (g.v) {
    const raw = Math.max(0, g.v * (t - g.s)), soft = Math.max(0, g.L - 3)
    d = raw < soft ? raw : Math.min(g.L, soft + (g.L - soft) * Math.sin(Math.min(1, (raw - soft) / (2 * (g.L - soft) || 1)) * Math.PI / 2))
  } else d = g.L * smooth((t - g.s) / g.T)
  return { p: along(g.route, d), k: g.size(d, g.L) }
}

/** two names, or one */
const joinNames = (names: string[]) => names.length > 1 ? tr('world.woBoth', { a: names[0], b: names[1] }) : names[0] ?? ''

const PTS: Record<string, number> = { TRY: 5, CON: 2, PEN: 3, DG: 3 }
/** an event's points: a penalty try is a try with nobody credited, worth seven and
 *  never converted (match/incidents.ts), so it counted five and the score ran two short */
export const pointsOf = (e: MatchEvent) => e.type === 'TRY' && e.playerId == null ? 7 : PTS[e.type] ?? 0

export function createWalkout(d: WalkoutDeps): Walkout {
  const { view, events, match } = d
  // read once a walk-out: the game's motion setting and the phone's (device.ts)
  const MOTION = motionOn()
  const $ = (s: string) => match.querySelector<HTMLElement>(s)
  const tunnel = view.tunnel.path

  // ---- THE BENCH OVER THE MATCH, worked out once from the engine's own record:
  // a replacement who came on left his seat, and the man he replaced sat in it
  // (subs.ts swaps the two in the lineup). Each change is tied to the event that
  // reports it, so the bench changes as the story passes that line. ----
  interface Change { at: number; seat: number; on: number; off: number }
  const changes: { home: Change[]; away: Change[] } = { home: [], away: [] }
  // WORKED OUT AGAIN AS THE MATCH IS PLAYED (2.0 parity, runner.ts): the engine
  // now plays as the story is told, so a change the manager makes at the 50th
  // minute is not in the record until then
  let changesAt = -1
  const workChanges = () => {
  if (changesAt === events.length) return
  changesAt = events.length
  changes.home = []; changes.away = []
  for (const side of ['home', 'away'] as const) {
    const start = d.lineups[side], fin = d.finals[side], on = d.onAt[side]
    if (!on) continue
    for (let b = 15; b < start.length; b++) {
      const p = start[b], off = fin[b]
      if (p == null || off == null || off === p || !on.has(p)) continue
      const m = on.get(p)!
      let at = events.findIndex(e => e.playerId === p && e.type === 'SUB' && e.min >= m - 1)
      if (at < 0) at = events.findIndex(e => e.min >= m)
      changes[side].push({ at: at < 0 ? events.length - 1 : at, seat: b - 15, on: p, off })
    }
    changes[side].sort((a, b) => a.at - b.at)
  }
  }
  const shirt = (side: 'home' | 'away', id: number) => d.lineups[side].indexOf(id) + 1
  let benchKey = ''
  const benchAt = (upTo: number) => {
    workChanges()
    const seats = { home: [16, 17, 18, 19, 20, 21, 22, 23], away: [16, 17, 18, 19, 20, 21, 22, 23] }
    const field = { home: [] as number[], away: [] as number[] }
    for (const side of ['home', 'away'] as const) {
      const cur = d.lineups[side].slice(0, 15)
      for (const c of changes[side]) {
        if (c.at > upTo) break
        seats[side][c.seat] = shirt(side, c.off)
        const slot = cur.indexOf(c.off)
        if (slot >= 0) cur[slot] = c.on
      }
      field[side] = cur.map((id, i) => (id != null ? shirt(side, id) : i + 1) || i + 1)
    }
    const key = JSON.stringify([seats, field])
    if (key === benchKey) return
    benchKey = key
    view.setBench(seats.home, seats.away)
    view.setNumbers(field.home, field.away)
  }

  // ---- the two scenes ----
  // a scene is a run of stages; each stage moves every disc from where the last one left it
  interface Stage { at: number; legs: Leg[]; pulse?: Set<number>; gentle?: boolean; ball?: (local: number) => { ball: Pt; lift: number } }
  interface Caption { from: number; to: number; label: string; title: string }
  let scene: 'walkout' | 'fulltime' | 'restart' | null = null, t = 0, stages: Stage[] = [], end = 0, settled: PitchFrame | null = null
  let captions: Caption[] = [], outTo = 0
  const sizes = new Float32Array(31)
  // THE KICK-OFF LINE-UP (owner, 5 Dec: "players when they run out the tunnel
  // dont go to where players would start for kick off"): they used to walk to the
  // first highlight's opening frame, which is mid-play. Now the home side kicks
  // off from its own half (low x): fourteen spread along a line a metre or two
  // behind halfway, the 10 on the ball in the middle, the 15 sitting deep. The
  // away side receives: the eight forwards in two pods past the ten-metre line,
  // the 9 among them, the 10 behind, centres and wings fanned out, the 15 deep.
  //
  // THE SECOND HALF (owner, 6 Dec 2026: "the two sides should change ends at
  // half time"). The side that did not kick off the first half kicks off the
  // second (Law 12), and the ends have changed: the home side now defends the
  // high-x line, so the visitors kick off from the low-x half towards it. The
  // shape is the same, the sides in it swapped: `homeKicks` false.
  const kickoffAt = (homeKicks = true): PitchFrame => {
    const base = d.kickoff(), M = FIELD_W / 2
    const line = [0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13]   // all but the 10 and the 15
    const lane = [6, 63, 13, 56, 20, 49, 27, 43, 9, 60, 16, 53, 24]
    const kick = new Array<Pt>(15)
    line.forEach((slot, k) => { kick[slot] = { x: 48.2 - (k % 2) * 0.6, y: lane[k] } })
    kick[9] = { x: 46.5, y: M }
    kick[14] = { x: 27, y: M + 4 }
    const recv: Pt[] = [
      { x: 61, y: 22 }, { x: 61.5, y: 25.5 }, { x: 61, y: 29 },     // props and hooker, left pod
      { x: 63, y: 44 }, { x: 63.5, y: 48 },                         // locks, right pod
      { x: 62, y: 41 }, { x: 62, y: 51 }, { x: 64.5, y: 26 },       // flankers, 8
      { x: 66, y: M + 1 },                                          // 9
      { x: 73, y: M - 3 },                                          // 10
      { x: 79, y: 9 }, { x: 71, y: 21 }, { x: 71, y: 50 },          // wing, centres
      { x: 79, y: 61 }, { x: 88, y: M },                            // wing, 15
    ]
    return { ...base, home: homeKicks ? kick : recv, away: homeKicks ? recv : kick, ref: { x: 52, y: M + 9 } }
  }
  const frameOf = (base: PitchFrame, pos: Pt[]): PitchFrame => ({
    ...base, home: pos.slice(0, 15), away: pos.slice(15, 30), ref: pos[30], carrier: -1, lift: 0,
    down: new Array<number>(30).fill(0), aloft: new Array<number>(30).fill(0),
  })
  const pose = () => {
    const pos: Pt[] = []
    let st = stages[0]
    for (const x of stages) if (x.at <= t) st = x
    const local = t - st.at
    for (let i = 0; i < 31; i++) {
      const a = legAt(st.legs[i], local)
      pos.push(a.p)
      // the challenge: a stamp in time, every man together
      // with motion off (device.ts) the walk-out plays without the pulse
      sizes[i] = a.k * (MOTION && st.pulse?.has(i) ? (st.gentle ? 1 + 0.03 * Math.abs(Math.sin(local * 1.7 + i * 0.4)) : 1 + 0.08 * Math.abs(Math.sin(local * 5.2))) : 1)
    }
    const f = frameOf(settled!, pos)
    const b = st.ball?.(local)
    if (b) { f.ball = b.ball; f.lift = b.lift }
    view.setFrame(f)
    view.setOverride({ scale: sizes, ball: !!b })
  }
  const show = (on: boolean) => {
    view.setActive(true)
    match.classList.remove('story-on')
    // (the second-half kick-off clears the feed and the story the same way)
    match.classList.toggle('prematch', on && (scene === 'walkout' || scene === 'restart'))
    match.classList.toggle('fulltime', on && scene === 'fulltime')
  }

  // the chip and the card, built once
  const chip = document.createElement('div')
  chip.className = 'wo-chip glass'
  chip.innerHTML = `<i></i><span>${tr('world.woPreMatch')}</span>`
  match.appendChild(chip)
  const card = document.createElement('div')
  card.className = 'ft-card'
  match.appendChild(card)
  // the anthem and the challenge, named under the scorebug
  const cap = document.createElement('div')
  cap.className = 'wo-cap glass'
  match.appendChild(cap)
  let capShown = ''

  /** the walk-out: the referee first, then the two sides side by side, each
   *  man to his place for the first moment */
  function buildWalkout() {
    const ko = kickoffAt()
    settled = ko
    captions = []
    const legs: Leg[] = []
    const intl = d.intl ?? null
    // at a Test they come out to the anthem lines first: either side of halfway,
    // facing the main stand, one to fifteen out from the middle, the referee between
    const ANTHEM_Y = 49
    const anthemSpot = (home: boolean, slot: number): Pt => ({ x: 50 + (home ? -1 : 1) * (3.6 + slot * 3.05), y: ANTHEM_Y })
    const firstStop = (home: boolean, slot: number): Pt => intl ? anthemSpot(home, slot) : home ? ko.home[slot] : ko.away[slot]
    const mouth = tunnel[tunnel.length - 1]
    // home comes out on the home side of the tunnel (towards the home try line, low x)
    const sideOf = (home: boolean) => {
      const o = offset(tunnel, 1.7), lowX = o[o.length - 1].x < mouth.x
      return home === lowX ? o : offset(tunnel, -1.7)
    }
    const grow = (dd: number) => 0.25 + 0.75 * smooth(dd / 4)
    const legFor = (route: Pt[], s: number): Leg => {
      const L = lenOf(route)
      return { route, L, s, T: Math.max(2.2, Math.min(4.2, L / 14 + 0.8)), size: grow }
    }
    // A CLUB GROUND (owner, 5 Dec: "at the local stadium when they come out the
    // club house all players should come up the path"): the changing room is the
    // clubhouse, and the path to the gate is one man wide, so they come down it in
    // single file at a walking pace, the referee first, the home side, then the
    // visitors, and only spread out once they are through the gate. A stand's
    // tunnel is wide enough for the two sides to come out side by side.
    const clubPath = tunnel.length > 2
    if (clubPath) {
      const PACE = 9, GAP = 3.8 / PACE   // metres a second (sped up), and a disc and a little apart
      for (let i = 0; i < 30; i++) {
        const home = i < 15, slot = home ? i : i - 15
        const route = [...tunnel, firstStop(home, slot)]
        const L = lenOf(route)
        legs.push({ route, L, s: 0.9 + (i + (home ? 0 : 1)) * GAP, T: (L + 3) / PACE, size: grow, v: PACE })
      }
      const rr = [...tunnel, intl ? { x: 50, y: ANTHEM_Y } : ko.ref], rl = lenOf(rr)
      legs.push({ route: rr, L: rl, s: 0, T: (rl + 3) / PACE, size: grow, v: PACE })
    } else {
      // each side comes out in shirt order, one to fifteen
      const rank = (i: number) => i
      for (let i = 0; i < 30; i++) {
        const home = i < 15, slot = home ? i : i - 15
        const lane = sideOf(home)
        legs.push(legFor([...lane, firstStop(home, slot)], 0.9 + rank(slot) * 0.26))
      }
      legs.push(legFor([...tunnel, intl ? { x: 50, y: ANTHEM_Y } : ko.ref], 0))
    }
    const doneAt = (ls: Leg[]) => Math.max(...ls.map(g => g.s + g.T))
    stages = [{ at: 0, legs }]
    let at = doneAt(legs) + (intl ? 0.4 : 0.5)
    outTo = at - 0.2
    if (intl) {
      let where: Pt[] = legs.map(g => g.route[g.route.length - 1])
      const still = (): Leg[] => where.map(p => ({ route: [p, p], L: 0, s: 0, T: 1, size: () => 1 }))
      const moveTo = (to: Pt[], stagger = 0.04, tMin = 1.4, tMax = 3): Leg[] => where.map((p, i) => {
        const route = [p, to[i]], L = lenOf(route)
        return { route, L, s: (i % 15) * stagger, T: Math.max(tMin, Math.min(tMax, L / 12 + 0.7)), size: () => 1 }
      })
      // THE ANTHEMS, the visitors' first; a side with none on file (the Lions) is not named
      const anthems = [intl.away, intl.home].map(c => ({ c, a: natAnthem(c) })).filter(x => x.a)
      if (anthems.length) {
        stages.push({ at, legs: still() })
        for (const { c, a } of anthems) {
          captions.push({ from: at + 0.15, to: at + 3.0, label: tr('world.woAnthem', { nation: nationNameIn(getLang(), c) }), title: a! })
          at += 3.2
        }
      }
      // THE CHALLENGE: the side laying it down in its own shape behind its ten-metre
      // line, the side facing it in a line behind halfway (both perform: both at their tens)
      const perf = [intl.home, intl.away].map(c => natChallenge(c, d.gender))
      if (perf[0] || perf[1]) {
        const both = !!perf[0] && !!perf[1]
        const spotOf = (home: boolean, sp: { x: number; back: number }): Pt => ({ x: 50 + (home ? -sp.back : sp.back), y: sp.x })
        const shape = (home: boolean): Pt[] => {
          const code = home ? intl.home : intl.away, mine = perf[home ? 0 : 1]
          const spots = mine ? ritualFormation(code, 15, RITUAL_FRONT) : facingLine(15, both ? RITUAL_FRONT : FACING_FRONT)
          // the shapes are drawn for men; a disc is wider than a man, so they open out a little
          const front = spots[0]?.back ?? 0
          return spots.map(sp => spotOf(home, { x: 35 + (sp.x - 35) * 1.3, back: mine ? front + (sp.back - front) * 1.35 : sp.back }))
        }
        const formed = [...shape(true), ...shape(false), { x: 50, y: 66 }]
        const set = moveTo(formed)
        stages.push({ at, legs: set })
        at += doneAt(set) + 0.2
        where = formed
        // the challenge itself: the performers come forward a few metres, stamping in time
        const pulse = new Set<number>()
        const fwd = where.map((p, i) => {
          if (i === 30) return p
          const home = i < 15
          if (!perf[home ? 0 : 1]) return p
          pulse.add(i)
          return { x: p.x + (home ? 3.2 : -3.2), y: p.y }
        })
        const perform: Leg[] = where.map((p, i) => ({ route: [p, fwd[i]], L: lenOf([p, fwd[i]]), s: 0.3, T: 4.2, size: () => 1 }))
        stages.push({ at, legs: perform, pulse })
        const who = joinNames([intl.home, intl.away].filter((_, k) => perf[k]).map(c => nationNameIn(getLang(), c)))
        const what = perf.filter(Boolean).map(x => tr('world.woRitual', { name: String(x) })).join(' · ')
        captions.push({ from: at - 0.6, to: at + 4.6, label: tr('world.woChallenge', { who }), title: what })
        at += 4.8
        where = fwd
      }
      // THE HYMN (owner, 5 Dec 2026): a side that sings before a Test instead of
      // laying down a challenge (the Fijiana) gathers in a circle in its own half,
      // arms linked, and sways gently while it sings; the other side waits
      const hymn = [intl.home, intl.away].map(c => natHymn(c, d.gender))
      if (hymn[0] || hymn[1]) {
        const ring = where.map((p, i) => {
          if (i === 30) return p
          const home = i < 15, slot = i % 15
          if (!hymn[home ? 0 : 1]) return p
          const a = (slot / 15) * Math.PI * 2
          return { x: 50 + (home ? -16 : 16) + Math.cos(a) * 7, y: 35 + Math.sin(a) * 7 }
        })
        const gather = moveTo(ring, 0.03, 1.4, 2.6)
        stages.push({ at, legs: gather })
        at += doneAt(gather) + 0.2
        const pulse = new Set<number>()
        ring.forEach((_, i) => { if (i < 30 && hymn[i < 15 ? 0 : 1]) pulse.add(i) })
        stages.push({ at, legs: ring.map(p => ({ route: [p, p], L: 0, s: 0, T: 4.4, size: () => 1 })), pulse, gentle: true })
        const who = joinNames([intl.home, intl.away].filter((_, k) => hymn[k]).map(c => nationNameIn(getLang(), c)))
        captions.push({ from: at - 0.4, to: at + 4.4, label: tr('world.woBeforeKo', { who }), title: tr('world.woHymn') })
        at += 4.6
        where = ring
      }
      // and to their places for the first moment
      const places = [...ko.home, ...ko.away, ko.ref].map(p => ({ x: p.x, y: p.y }))
      const go = moveTo(places, 0.05, 1.6, 3.2)
      stages.push({ at, legs: go })
      at += doneAt(go) + 0.4
    }
    at = kickOff(ko, true, at, tr('world.woKickOff'), tr('world.woUnderWay', { team: d.names.home }))
    end = at
  }

  /**
   * THE KICK-OFF ITSELF (owner, 5 Dec: "every game should start with the tunnel
   * and players see it and the game kick off before cutting back to the
   * commentary"): a beat with the ball on the 10's boot, then a short, high,
   * contestable kick past the ten-metre line. The chase line runs up under it,
   * the receiving pod gathers, and the moment it comes down the story takes over.
   * Played from `ko` with the kicking side `homeKicks`; pushed onto the stages
   * from `at`, and returns when it is over.
   */
  function kickOff(ko: PitchFrame, homeKicks: boolean, at: number, label: string, title: string): number {
    const M = FIELD_W / 2
    const kicker = homeKicks ? ko.home : ko.away
    const kicks = (i: number) => i < 30 && (i < 15) === homeKicks
    const from = [...ko.home, ...ko.away, ko.ref].map(p => ({ x: p.x, y: p.y }))
    const tee = { x: kicker[9].x + 1, y: kicker[9].y }
    const land = { x: 63.5, y: 24 }
    const HOLD = 1.1, FLY = 2.5
    const still: Leg[] = from.map(p => ({ route: [p, p], L: 0, s: 0, T: 1, size: () => 1 }))
    stages.push({ at, legs: still, ball: () => ({ ball: tee, lift: 0 }) })
    captions.push({ from: at, to: at + HOLD + FLY, label, title })
    at += HOLD
    const run = (p: Pt, to: Pt, s: number, T: number): Leg => { const route = [p, to]; return { route, L: lenOf(route), s, T, size: () => 1 } }
    const kick: Leg[] = from.map((p, i) => {
      if (i === 30) return run(p, { x: 56, y: M - 4 }, 0.2, FLY)                     // the referee follows it
      if (kicks(i)) {
        const slot = i % 15
        if (slot === 14) return run(p, { x: p.x + 8, y: p.y - 3 }, 0.3, FLY)         // the 15 steps up
        // the chase: up and across towards where it is coming down, the near men hardest
        const near = Math.max(0, 1 - Math.abs(p.y - land.y) / 30)
        const to = { x: Math.min(land.x - 3, p.x + 9 + 5 * near), y: p.y + (land.y - p.y) * (0.15 + 0.35 * near) }   // up to them, not through them
        return run(p, to, slot === 9 ? 0.15 : 0.05 + (slot % 5) * 0.05, FLY + 0.2)
      }
      // the receivers: the men nearest the drop come under it, the rest hold their width
      const dd = Math.hypot(p.x - land.x, p.y - land.y)
      const k = dd < 12 ? 0.75 : dd < 22 ? 0.3 : 0.08
      const to = { x: p.x + (land.x - p.x) * k, y: p.y + (land.y - p.y) * k }
      return run(p, to, 0.25, FLY - 0.2)
    })
    const flight = (u: number) => {
      const v = Math.min(1, Math.max(0, u / FLY))
      if (u >= FLY) return { ball: land, lift: 1.6 }                              // taken at the top of the jump
      return { ball: { x: tee.x + (land.x - tee.x) * v, y: tee.y + (land.y - tee.y) * v }, lift: 0.2 + 15 * 4 * v * (1 - v) + 1.4 * v }
    }
    stages.push({ at, legs: kick, ball: flight })
    at += FLY + 0.7
    // where they finished, so nothing jumps as the view hands over to the story
    const ends = kick.map(g => g.route[g.route.length - 1])
    settled = { ...ko, home: ends.slice(0, 15), away: ends.slice(15, 30), ref: ends[30], ball: land, lift: 1.6 }
    return at
  }

  /** THE SECOND HALF IS A CUT (owner, 6 Dec 2026: "do not show the teams
   *  walking to swap ends"): the half-time stats have been held on screen
   *  (main.ts), and the pitch comes back with both sides already in their
   *  kick-off places at the ends they have changed to, and the visitors get
   *  it going again (Law 12) */
  function buildRestart() {
    const ko = kickoffAt(false)
    settled = ko
    captions = []
    stages = []
    end = kickOff(ko, false, 0, tr('matchday.secondHalf'), tr('world.woGoingAgain', { team: d.names.away }))
  }

  /** full time: from wherever the last moment left them, nearest first, to the tunnel and in */
  function buildFullTime() {
    const from = view.getFrame() ?? kickoffAt()
    settled = from
    const all: Pt[] = [...from.home, ...from.away, from.ref].map(p => ({ x: p.x, y: p.y }))
    const mouth = tunnel[tunnel.length - 1]
    const back = [...tunnel].reverse()
    const order = all.map((p, i) => ({ i, dd: Math.hypot(p.x - mouth.x, p.y - mouth.y) })).sort((a, b) => a.dd - b.dd)
    const legs = new Array<Leg>(31)
    captions = []
    order.forEach(({ i }, r) => {
      // two files at the mouth, so they do not all funnel through one spot
      const lane = offset(back, (r % 2 ? 1 : -1) * 1.5)
      const route = [all[i], ...lane]
      const L = lenOf(route)
      // shrink over the last few metres: into the dark of the stand, or the clubhouse door
      const fade = Math.min(6, L * 0.3)
      legs[i] = { route, L, s: 0.6 + r * 0.17, T: Math.max(2.4, Math.min(5.4, L / 13 + 1)),
        size: (dd, LL) => 1 - smooth((dd - (LL - fade)) / fade) }
    })
    stages = [{ at: 0, legs }]
    end = Math.max(...legs.map(g => g.s + g.T)) + 2.2
  }

  function fillCard() {
    let h = 0, a = 0
    for (const e of events) { const p = pointsOf(e); if (e.teamId === d.homeId) h += p; else a += p }
    const tries = (home: boolean) => {
      const by = new Map<string, number[]>()
      for (const e of events) {
        if (e.type !== 'TRY' || (e.teamId === d.homeId) !== home) continue
        const n = e.playerName ?? tr('world.woPenTry')
        by.set(n, [...(by.get(n) ?? []), e.min])
      }
      return [...by].map(([n, ms]) => `<li>${n} <b>${ms.map(m => `${m}'`).join(', ')}</b></li>`).join('') || `<li class="none">${tr('world.woNoTries')}</li>`
    }
    const verdict = h === a ? tr('world.woLevel')
      : tr('world.woWinBy', { team: h > a ? d.names.home : d.names.away, n: Math.abs(h - a) })
    card.style.setProperty('--hc', d.colours.home)
    card.style.setProperty('--ac', d.colours.away)
    // a Test's band is the two shirts, a dark one edged in its readable colour (walkout.css)
    if (d.bands) { card.classList.add('edged'); card.style.setProperty('--hb', d.bands.home); card.style.setProperty('--ab', d.bands.away) }
    card.innerHTML = `
      <div class="ft-top"><span class="ft-pill">${tr('matchday.fullTime')}</span><span class="ft-verdict">${verdict}</span></div>
      <div class="ft-score">
        <div class="ft-team home"><i></i><span>${d.names.home}</span></div>
        <div class="ft-nums"><b class="${h >= a ? 'won' : ''}">${h}</b><em>–</em><b class="${a >= h ? 'won' : ''}">${a}</b></div>
        <div class="ft-team away"><span>${d.names.away}</span><i></i></div>
      </div>
      <div class="ft-tries"><ul class="home">${tries(true)}</ul><span class="ft-ball" aria-hidden="true"></span><ul class="away">${tries(false)}</ul></div>`
    // a name takes two lines, and a long single word a smaller size, never "..."
    for (const el of card.querySelectorAll<HTMLElement>('.ft-team span')) {
      for (let rem = 0.98; el.scrollWidth > el.clientWidth && rem > 0.68; rem -= 0.04) el.style.fontSize = `${rem.toFixed(2)}rem`
      if (el.scrollWidth > el.clientWidth) el.style.overflowWrap = 'anywhere'
    }
  }

  function setScorebug(word: string) {
    const b = $('.sb-clock b'); if (b) b.textContent = word
  }

  function finish() {
    const was = scene
    scene = null
    view.setOverride(null)
    chip.classList.remove('in')
    card.classList.remove('in')
    cap.classList.remove('in')
    show(false)
    if (was === 'walkout' || was === 'restart') {
      if (settled) view.setFrame(settled)
      d.enterStory()
    } else if (was === 'fulltime') {
      if (d.onFullTime) { d.onFullTime(); return }
      d.onLoop()
      start()
    }
  }

  function step() {
    if (!scene) return
    show(true)
    pose()
    if (scene === 'walkout' || scene === 'restart') {
      setScorebug(tr(scene === 'walkout' ? 'world.woKickOff' : 'world.woSecondShort'))
      // the pre-match pill is the walk-out's alone
      chip.classList.toggle('in', scene === 'walkout' && t > 0.6 && t < outTo)
      const c = captions.find(x => t >= x.from && t < x.to)
      const key = c ? c.label + c.title : ''
      if (key !== capShown) {
        capShown = key
        if (c) cap.innerHTML = `<span>${c.label}</span><b>${c.title}</b>`
        cap.classList.toggle('in', !!c)
      }
      card.classList.remove('in')
    } else {
      setScorebug(tr('world.woFtShort'))
      card.classList.toggle('in', t > 0.4 && t < end - 0.3)
      // no pre-match pill or anthem line once it is over (a pose can come straight from the walk-out)
      chip.classList.remove('in')
      if (capShown) { capShown = ''; cap.classList.remove('in') }
    }
  }

  function start() {
    scene = 'walkout'; t = 0
    benchKey = ''; benchAt(-1)
    for (const b of match.querySelectorAll<HTMLElement>('.sb-score b')) b.textContent = '0'
    buildWalkout()
    step()
  }

  return {
    start,
    tick(dt) {
      if (!scene) return false
      t += dt
      if (t >= end) { finish(); return false }
      step()
      return true
    },
    fullTime() {
      if (scene) return
      scene = 'fulltime'; t = 0
      fillCard()
      buildFullTime()
      step()
    },
    secondHalf() {
      if (scene) return
      scene = 'restart'; t = 0
      buildRestart()
      step()
    },
    skip() {
      if (!scene) return false
      finish()
      return true
    },
    busy: () => scene != null,
    cancel() {
      if (!scene) return
      scene = null
      view.setOverride(null)
      chip.classList.remove('in'); card.classList.remove('in'); cap.classList.remove('in'); capShown = ''
      match.classList.remove('prematch', 'fulltime')
    },
    subs: () => changes,
    passed: upTo => benchAt(upTo),
    at(which, time) {
      if (scene !== which) {
        if (which === 'walkout') { scene = 'walkout'; buildWalkout() }
        else if (which === 'restart') { scene = 'restart'; buildRestart() }
        else { scene = 'fulltime'; fillCard(); buildFullTime() }
      }
      t = Math.max(0, Math.min(end - 0.01, time))
      step()
    },
  }
}
