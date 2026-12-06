/**
 * ---- EVERY CLUB GETS A GROUND THAT FITS IT (2.0 stage 5) ----
 *
 * Builds the ground spec (world/fromgame.ts groundFor) for every club in a new
 * game, men's and women's, the way the Infrastructure screen and the match
 * build it, and reports:
 *
 *   1. the level of every club's ground, and how many clubs sit at each level
 *   2. any club whose ground looks wrong for its size or its league: a level a
 *      long way from its league's middle, a capacity outside what the ground
 *      ladder can hold, an estate far richer than the ground it sits beside
 *   3. where the 3D level and the Infrastructure screen's own ground stage
 *      (model.ts groundLevel, the pips) disagree
 *   4. THE COLOURS: no side's disc too close to the pitch green, and no pair of
 *      league opponents still alike once the kit-clash rule has run (kit.ts)
 *   5. a Test and a neutral final are level 6, and a club's own facilities reach
 *      its spec unchanged; a Test's crowd is in the two nations' colours, with no
 *      club's colours in the ground (the game's own fixture and the test page's)
 *
 * It reports; it changes no data. Hard failures are only the things the
 * ground itself promises (every spec builds, the levels are right, a Test is
 * level 6, the facilities arrive). Everything else is listed for the owner.
 *
 * Run: npx vite-node scripts/groundprobe.ts            (add --all for every club's line)
 */
import { newGame } from '../src/game/newgame'
import { W, type Gender } from '../src/game/gender'
import { groundLevel, type Club, type GameState, type FacilityId } from '../src/game/model'
import { groundFor } from '../src/world/fromgame'
import { levelOf, tierOf, TIER_WORD, type Level } from '../src/world/ground'
import { discKit, matchKits, colourDistance, isGreen } from '../src/world/kit'
import { FAC_IDS } from '../src/world/facilities'
import { ok, done } from './lib/probe'
import { natKit } from '../src/data/natcolours'

const ALL = process.argv.includes('--all')
const LEVELS: Level[] = [1, 2, 3, 4, 5, 6]

/** the grass the discs play on: the pitch texture's base colour at a quality (ground.ts pitchTexture) */
function pitchGreen(quality: number): string {
  const q = Math.max(0, Math.min(5, quality)) / 5
  const c = [Math.round(96 - q * 16), Math.round(146 + q * 6), Math.round(58 + q * 2)]
  return '#' + c.map(v => v.toString(16).padStart(2, '0')).join('')
}
/** the line the kit code draws for two kits looking alike (kit.ts matchKits) */
const CLASH = 140

const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor(s.length / 2)] }

const notes: string[] = []
const note = (s: string) => { notes.push(s); console.log(`  note  ${s}`) }

function world(gender: Gender): GameState {
  return newGame(gender === 'w' ? `${W}saracens` : 'bath', 'Ground Probe', 2026, undefined, 'coach', gender)
}

const counts: Record<string, Record<Level, number>> = {}
const examples: Record<Level, string[]> = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] }

for (const gender of ['m', 'w'] as Gender[]) {
  const g = world(gender)
  const clubs = Object.values(g.clubs)
  const tag = gender === 'm' ? "men's" : "women's"
  console.log(`\n==== the ${tag} game: ${clubs.length} clubs ====`)
  counts[tag] = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 }
  const byLeague = new Map<string, Club[]>()
  for (const c of clubs) { if (!byLeague.has(c.leagueId)) byLeague.set(c.leagueId, []); byLeague.get(c.leagueId)!.push(c) }

  let built = 0, facOk = 0, stageOff = 0
  const lvl = new Map<string, Level>()
  for (const c of clubs) {
    const spec = groundFor(g, c.id)
    const L = levelOf(spec)
    lvl.set(c.id, L)
    counts[tag][L]++
    if (examples[L].length < 40) examples[L].push(`${c.id}|${gender}|${c.capacity}`)
    if (Number.isFinite(spec.capacity) && spec.capacity > 0 && L === tierOf(c.capacity) && spec.level === undefined) built++
    // the facilities reach the spec as they are in the save
    if (FAC_IDS.every(id => (spec.facilities?.[id] ?? 0) === (c.facilities?.[id] ?? 0))) facOk++
    // the Infrastructure pips (stage 0..5) against the 3D level (1..6)
    const stage = groundLevel(c.capacity) + 1
    if (Math.abs(stage - L) >= 1) stageOff++
    if (ALL) {
      const f = FAC_IDS.map(id => c.facilities?.[id] ?? 0).join('')
      console.log(`  ${c.leagueId.padEnd(8)} ${c.short.padEnd(14)} ${String(c.capacity).padStart(6)}  L${L} ${TIER_WORD[L].padEnd(22)} stage ${stage}  fac ${f}  ${c.colors.join('/')}`)
    }
  }
  ok(built === clubs.length, `${tag}: every club's spec builds at the level its seats give (${built}/${clubs.length})`)
  ok(facOk === clubs.length, `${tag}: every club's facilities reach its ground unchanged (${facOk}/${clubs.length})`)
  console.log(`  levels: ${LEVELS.map(l => `L${l} ${counts[tag][l]}`).join(' · ')}`)

  // ---- does any ground look wrong for its size or its league? ----
  for (const [lid, cs] of byLeague) {
    const mid = median(cs.map(c => lvl.get(c.id)!))
    for (const c of cs) {
      const L = lvl.get(c.id)!
      if (Math.abs(L - mid) >= 3) note(`${tag} ${lid}: ${c.short} is a level ${L} ground (${c.capacity.toLocaleString('en-GB')} seats) in a league whose middle is level ${mid}`)
    }
  }
  for (const c of clubs) {
    if (c.capacity < 1000 || c.capacity > 82_000) note(`${tag}: ${c.short} has ${c.capacity} seats, outside the ground ladder`)
    const est = FAC_IDS.reduce((s, id) => s + (c.facilities?.[id] ?? 0), 0)
    const L = lvl.get(c.id)!
    if (L <= 2 && est >= 30) note(`${tag}: ${c.short} (${c.leagueId}) has a level ${L} ground (${c.capacity.toLocaleString('en-GB')} seats) beside an estate of ${est}/45`)
  }
  if (stageOff) note(`${tag}: ${stageOff} of ${clubs.length} clubs show a different ground stage in the Infrastructure pips (model.ts GROUND_TIERS 1,500/3,000/6,000/9,000/15,000/32,000) from the 3D level (ground.ts 2,500/5,000/10,000/20,000/40,000)`)

  // ---- THE COLOURS ----
  let greenNear = 0, clashes = 0, plain = 0, pairs = 0
  for (const c of clubs) {
    const k = discKit(c.colors)
    const q = c.facilities?.pitch ?? 2
    const dPitch = Math.min(colourDistance(k.fill, pitchGreen(q)), colourDistance(k.fill, '#6a8f3f'))
    if (isGreen(k.fill) || dPitch < CLASH) {
      greenNear++
      note(`${tag} colour: ${c.short} plays in ${k.fill} (${c.colors.join('/')}), ${Math.round(dPitch)} from the pitch green${isGreen(k.fill) ? ', and both its colours are green' : ''}`)
    }
    if (colourDistance(c.colors[0], c.colors[1]) < 80) note(`${tag} colour: ${c.short}'s two colours ${c.colors.join(' and ')} are almost the same (the ring and the stand trim will not show)`)
  }
  for (const cs of byLeague.values()) for (const h of cs) for (const a of cs) {
    if (h === a) continue
    pairs++
    const m = matchKits(h.colors, a.colors)
    const d = colourDistance(m.home.fill, m.away.fill)
    if (d < CLASH) { clashes++; note(`${tag} colour: ${h.short} v ${a.short} still alike after the clash rule (${m.home.fill} v ${m.away.fill}, ${Math.round(d)})`) }
    else if (m.away.fill === '#f4f1ea' || m.away.fill === '#1b1f24') plain++
  }
  ok(clashes === 0, `${tag}: no two league opponents alike on the pitch once the clash rule has run (${pairs} pairings)`)
  console.log(`  ${greenNear} side(s) near the pitch green; ${plain} of ${pairs} league pairings need the away side in plain white or black`)

  // ---- a Test and a neutral final ----
  const any = clubs[0].id
  ok(levelOf(groundFor(g, any, { international: true })) === 6, `${tag}: a Test is played at a level 6 ground`)
  // A REAL TEST from the season's own fixtures (two nations, no club): the crowd in the two
  // nations' colours and no club's colours anywhere in the ground; the test page's ?intl=
  // (a club fixture under a Test's colours) builds the same ground
  const test = g.fixtures.find(f => !g.clubs[f.homeId] && !g.clubs[f.awayId] && natKit(f.homeId) && natKit(f.awayId))
  if (test) {
    const t = groundFor(g, test.homeId, { fixture: test, international: true })
    const clubCols = new Set(clubs.flatMap(c => c.colors.map(x => x.toLowerCase())))
    ok(levelOf(t) === 6 && !t.facilities && !t.name, `${tag}: a Test (${test.homeId} v ${test.awayId}) is level 6 with no club's estate or name`)
    ok(t.fans?.join() === natKit(test.homeId)!.join() && t.away === natKit(test.awayId)![0],
      `${tag}: the Test's crowd wears the host's colours with the visitors' among it`)
    ok(!clubCols.has(t.seat.toLowerCase()) && !clubCols.has(t.trim.toLowerCase()), `${tag}: the Test's seats and boards carry no club's colours`)
    const club = g.fixtures.find(f => g.clubs[f.homeId] && g.clubs[f.awayId])!
    const page = groundFor(g, club.homeId, { fixture: club, international: true, nations: { home: test.homeId, away: test.awayId } })
    ok(JSON.stringify({ ...page, pitch: 0, fill: 0 }) === JSON.stringify({ ...t, pitch: 0, fill: 0 }), `${tag}: the test page's Test builds the same ground as the game's`)
    ok(!groundFor(g, club.homeId, { fixture: club }).fans, `${tag}: a club match keeps its club crowd`)
  } else ok(false, `${tag}: a Test fixture to check`)
  const fin = groundFor(g, any, { venue: { name: 'Neutral', city: 'London', capacity: 82_000 } })
  ok(levelOf(fin) === 6 && !fin.facilities, `${tag}: a neutral final is level 6 with no club's estate round it`)
  // the builders: the manager's club shows its site, nobody else's does
  g.facilityBuild = { id: 'gym' as FacilityId, done: 9999, level: 3 }
  ok(groundFor(g, g.userClubId).building === 'gym' && groundFor(g, clubs.find(c => c.id !== g.userClubId)!.id).building === null,
    `${tag}: the builders show at the manager's own ground and nowhere else`)
}

console.log('\n==== COUNTS PER LEVEL ====')
for (const [tag, c] of Object.entries(counts)) console.log(`  ${tag.padEnd(8)} ${LEVELS.map(l => `L${l} ${String(c[l]).padStart(3)}`).join('  ')}`)
console.log('\n==== ONE CLUB AT EACH LEVEL (for the screenshots) ====')
for (const l of LEVELS) console.log(`  L${l} ${TIER_WORD[l].padEnd(22)} ${examples[l].slice(0, 6).join('  ')}`)
console.log(`\n${notes.length} note(s) for the owner (listed above, data unchanged)`)
done('GROUND PROBE', 'every club in both games gets a ground spec at the level its seats give')
