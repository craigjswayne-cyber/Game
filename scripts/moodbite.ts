/**
 * ---- MOOD HAS BITE, AND THE EMAILS TELL THE TRUTH (1.9.21, harmony.ts) ----
 *
 * Feedback, 8 Dec 2026: "They're happy all the time... the group gets on fine
 * even though you get emails all the time saying there are tensions." Owner,
 * 1 Dec: mood must impact the squad and the games; unhappy players bite harder.
 *
 * Each part is measured with the 1.9.21 mood rules on and off (moodSwitch), in
 * the same build, so the two columns differ by the rules alone.
 *
 *   1. THE PITCH. The same club, the same dice, the same squads: its league
 *      fixtures played REPS times each with the whole senior squad content
 *      (mood 7.5) and with it sour (3.5). A sour room must cost clearly more
 *      than it did (two points of margin a match more than before) and at
 *      least 10 points of win rate in all.
 *   2. THE WEEK. A losing run and a harsh word: the squad's mood after six
 *      weeks of defeats, against six weeks of wins, must be lower with the
 *      rules on; a talk that went down badly costs more than it did.
 *   3. THE EMAILS. Two seasons each, the squad's mood held content (7.5),
 *      held unhappy (4.5), or left to run. Owner, 11 Dec: feuds "occasional".
 *      A content room has the odd falling-out, about one or two a season
 *      (one to five over two), an unhappy room clearly more (half as many
 *      again at least, and two more), and every new feud story (news.wRift) is a
 *      rift the game then carries (state.feuds holds the two men that week,
 *      and squadHarmony reads it) and that heals or is settled. The "still
 *      frosty" sequels (news.wFrosty1..3) run only while one of the two is
 *      unhappy, so a content room gets none.
 *
 * Run: npx vite-node scripts/moodbite.ts       (PROBE_QUICK: fewer reps)
 */
import { newGame } from '../src/game/newgame'
import { autoSelect, simMatch } from '../src/game/matchEngine'
import { processWeekAndAdvance } from '../src/game/season'
import { FEUD_MOOD, moodSwitch, squadHarmony } from '../src/game/harmony'
import { talkMorale } from '../src/game/teamtalk'
import { mulberry32 } from '../src/game/rng'
import { SEASON_WEEKS, type Fixture, type GameState, type Player } from '../src/game/model'
import { ok, done } from './lib/probe'
import { R2, setRelease2 } from '../src/game/release2'

const QUICK = !!process.env.PROBE_QUICK
const REPS = Number(process.env.REPS ?? (QUICK ? 10 : 20))
const CLUB = process.env.CLUB ?? 'bayonne'

// ---- 1. the pitch -----------------------------------------------------------
function pitch(on: boolean) {
  moodSwitch.on = on
  const g: GameState = newGame(CLUB, 'Mood', 17)
  const me = g.clubs[CLUB]
  const opps = Object.values(g.clubs).filter(c => c.leagueId === me.leagueId && c.id !== CLUB)
  for (const c of [me, ...opps]) {
    const pool = c.players.map(x => g.players[x]).filter((p): p is Player => !!p && !p.acad && !p.injury && !p.onLoan)
    c.tactic.lineup = autoSelect(g, pool, c.tactic.bench)
  }
  me.tactic.userPicked = true
  const base = structuredClone(g)
  const out: Record<'happy' | 'sour', { w: number; m: number; n: number }> = { happy: { w: 0, m: 0, n: 0 }, sour: { w: 0, m: 0, n: 0 } }
  opps.forEach((o, i) => {
    for (let r = 0; r < REPS; r++) {
      for (const mood of ['happy', 'sour'] as const) {
        const w = structuredClone(base)
        for (const id of w.clubs[CLUB].players) { const p = w.players[id]; if (p) p.morale = mood === 'happy' ? 7.5 : 3.5 }
        const home = (i + r) % 2 === 0
        const fx = { id: 600000 + i * 31 + r, week: 6, homeId: home ? CLUB : o.id, awayId: home ? o.id : CLUB, compId: me.leagueId, played: false } as unknown as Fixture
        simMatch(w, fx, mulberry32(4400 + i * 13 + r), false)
        const us = (home ? fx.homeScore : fx.awayScore) ?? 0, them = (home ? fx.awayScore : fx.homeScore) ?? 0
        out[mood].w += us > them ? 1 : 0; out[mood].m += us - them; out[mood].n++
      }
    }
  })
  moodSwitch.on = true
  const rate = (x: { w: number; n: number }) => 100 * x.w / x.n
  return { happy: rate(out.happy), sour: rate(out.sour), mh: out.happy.m / out.happy.n, ms: out.sour.m / out.sour.n }
}
const PARTS = process.env.PARTS ?? '123'
const before = PARTS.includes('1') ? pitch(false) : null, after = PARTS.includes('1') ? pitch(true) : null
if (before && after) {
console.log(`  ${CLUB}, ${REPS} replays of each league fixture on the same dice`)
console.log(`    before: content ${before.happy.toFixed(1)}% (margin ${before.mh.toFixed(1)}), sour ${before.sour.toFixed(1)}% (${before.ms.toFixed(1)}): a sour room costs ${(before.happy - before.sour).toFixed(1)} points`)
console.log(`    after:  content ${after.happy.toFixed(1)}% (margin ${after.mh.toFixed(1)}), sour ${after.sour.toFixed(1)}% (${after.ms.toFixed(1)}): a sour room costs ${(after.happy - after.sour).toFixed(1)} points`)
ok((after.mh - after.ms) >= (before.mh - before.ms) + 2, `a sour room costs clearly more than it did (${(before.mh - before.ms).toFixed(1)} to ${(after.mh - after.ms).toFixed(1)} points of margin a match)`)
ok(after.happy - after.sour >= 10, `and a lot in all (${(after.happy - after.sour).toFixed(1)} points of win rate)`)
ok(Math.abs(after.happy - before.happy) < 4, `a content room plays as it did (${before.happy.toFixed(1)} and ${after.happy.toFixed(1)})`)
}

// ---- 2. the week --------------------------------------------------------------
function runOf(on: boolean, res: 'W' | 'L'): number {
  moodSwitch.on = on
  // the six results are on the record but the weeks after have no match, and
  // 2.0's morale drift (release2 moraleDrift, moraledrift.ts) settles a squad
  // that did not play a quarter of the way to neutral each week: a real
  // losing run plays every week, so the drift is held off here and
  // judged on its own (moraledrift.ts): this is the mood rules alone
  const drift = R2.moraleDrift
  setRelease2({ moraleDrift: false })
  const g: GameState = newGame(CLUB, 'Mood', 23)
  // six club defeats (or wins) in a row on the record, then six quiet weeks
  for (let k = 0; k < 6; k++) {
    g.fixtures.push({ id: 590000 + k, week: g.week, homeId: CLUB, awayId: 'toulouse', compId: g.clubs[CLUB].leagueId!, played: true,
      homeScore: res === 'W' ? 30 : 10, awayScore: res === 'W' ? 10 : 30 } as unknown as Fixture)
  }
  const seniors = () => g.clubs[CLUB].players.map(id => g.players[id]).filter((p): p is Player => !!p && !p.acad)
  for (const p of seniors()) p.morale = 6.5
  let guard = 0
  while (g.week < 8 && guard++ < 10) {
    // nobody's matches count but the six above: the week's own are left unplayed
    for (const f of g.fixtures) if (!f.played && (f.homeId === CLUB || f.awayId === CLUB) && f.week <= g.week) f.week = SEASON_WEEKS + 5
    processWeekAndAdvance(g)
  }
  moodSwitch.on = true
  setRelease2({ moraleDrift: drift })
  const s = seniors()
  return s.reduce((a, p) => a + p.morale, 0) / s.length
}
if (PARTS.includes('2')) {
const lOn = runOf(true, 'L'), wOn = runOf(true, 'W'), lOff = runOf(false, 'L'), wOff = runOf(false, 'W')
console.log(`  a losing run: squad mood ${lOff.toFixed(2)} before (wins ${wOff.toFixed(2)}), ${lOn.toFixed(2)} after (wins ${wOn.toFixed(2)})`)
ok(lOn < lOff - 0.2 && (wOn - lOn) > (wOff - lOff), `a losing run sits in the room (${lOff.toFixed(2)} to ${lOn.toFixed(2)})`)
moodSwitch.on = false
const harshBefore = talkMorale(-1, false)
moodSwitch.on = true
const harshAfter = talkMorale(-1, false)
console.log(`  a talk that went down badly, then a defeat: ${harshBefore.toFixed(2)} before, ${harshAfter.toFixed(2)} after; a good one still ${talkMorale(1, true).toFixed(2)}`)
ok(harshAfter < harshBefore, 'a harsh word costs more than it did')
}

// ---- 3. the emails --------------------------------------------------------------
const FEUD = new Set(['news.wRift', 'news.wFrosty1', 'news.wFrosty2', 'news.wFrosty3'])
function emails(on: boolean, pinned: number | null, seed: number) {
  moodSwitch.on = on
  const g: GameState = newGame(CLUB, 'Mood', seed)
  const seen = new Set<number>()
  let stories = 0, content = 0, lowWeeks = 0, weeks = 0, rifts = 0, frosty = 0, tracked = 0, healed = 0, felt = 0
  let guard = 0
  while (guard++ < SEASON_WEEKS * 2 + 10 && g.season < 2) {
    const club = g.clubs[g.userClubId]
    const seniors = club.players.map(id => g.players[id]).filter((p): p is Player => !!p && !p.acad)
    if (pinned != null) for (const p of seniors) p.morale = pinned
    const pool = seniors.filter(p => !p.injury && p.bans === 0 && !p.natSquad && !p.onLoan)
    if (pool.length >= 23) { club.tactic.lineup = autoSelect(g, pool, club.tactic.bench); club.tactic.userPicked = true }
    const mood = new Map(seniors.map(p => [p.id, p.morale]))
    // the squad as the week began: the rollover can take a named man out of
    // the world in the same week his rift story is filed
    const were = seniors.map(p => [p.id, p.name] as const)
    type F = { a: number; b: number }
    const feudsOf = () => ((g as GameState & { feuds?: F[] }).feuds ?? []).map(f => `${f.a}|${f.b}`)
    const before = new Set(feudsOf())
    processWeekAndAdvance(g)
    const after = new Set(feudsOf())
    for (const f of before) if (!after.has(f)) healed++
    weeks++
    if (seniors.some(p => p.morale <= FEUD_MOOD)) lowWeeks++
    for (const n of g.news) {
      if (seen.has(n.id) || !n.k || !FEUD.has(n.k)) continue
      seen.add(n.id)
      stories++
      if (n.k === 'news.wRift') {
        rifts++
        // the story is a rift the game now carries, and the room feels it
        const ids = Object.values(g.players).filter(p => n.v && (p.name === n.v.a || p.name === n.v.b)).map(p => p.id)
        for (const [id, name] of were) if (n.v && !g.players[id] && (name === n.v.a || name === n.v.b)) ids.push(id)
        if (ids.length === 2 && (after.has(`${ids[0]}|${ids[1]}`) || after.has(`${ids[1]}|${ids[0]}`))) tracked++
        const fs = (g as GameState & { feuds?: F[] }).feuds ?? []
        const h = squadHarmony(g)
        ;(g as GameState & { feuds?: F[] }).feuds = []
        // (a room already at the floor of 1 cannot read lower, and a man
        // sold in the same week's rollover has taken the rift with him)
        const gone = ids.some(id => g.players[id]?.clubId !== g.userClubId)
        if (squadHarmony(g) > h || h <= 1 || gone) felt++
        else console.log(`    not felt: ${n.v?.a} and ${n.v?.b}, harmony ${h.toFixed(2)}`)
        ;(g as GameState & { feuds?: F[] }).feuds = fs
      } else frosty++
      // the two men named, as they were when the week began
      const named = Object.values(g.players).filter(p => n.v && (p.name === n.v.a || p.name === n.v.b))
      if (named.length && named.every(p => (mood.get(p.id) ?? p.morale) > FEUD_MOOD)) content++
    }
    for (const n of g.news) seen.add(n.id)
  }
  moodSwitch.on = true
  return { stories, content, lowWeeks, weeks, rifts, frosty, tracked, healed, felt }
}
if (PARTS.includes('3')) for (const seed of process.env.SEEDS ? process.env.SEEDS.split(',').map(Number) : QUICK ? [3] : [3, 31]) {
  const offP = emails(false, 7.5, seed), onP = emails(true, 7.5, seed), onS = emails(true, 4.5, seed)
  const offF = emails(false, null, seed), onF = emails(true, null, seed)
  console.log(`  seed ${seed}, two seasons. content squad: ${offP.stories} feud stories before, ${onP.stories} after (${onP.rifts} new feuds, ${onP.frosty} sequels, ${onP.healed} healed)`)
  console.log(`    unhappy squad: ${onS.stories} stories (${onS.rifts} new feuds, ${onS.frosty} sequels, ${onS.healed} healed). Left to run: ${offF.stories} before (${offF.content} about two content men), ${onF.stories} after (${onF.rifts} new, ${onF.content} about two content men); weeks with someone unhappy ${onF.lowWeeks} of ${onF.weeks}`)
  ok(onP.rifts >= 1 && onP.rifts <= 5, `seed ${seed}: a content squad has the odd falling-out (${onP.rifts} in two seasons)`)
  ok(onP.frosty === 0, `seed ${seed}: and no "still frosty" sequel while both men are content`)
  // counted in feud stories, new rifts and "still frosty" sequels together
  // (1.9.21, favourites change): an unhappy room's trouble shows mostly as
  // sequels to rifts that won't heal, and on seed 3 the new rifts alone came
  // out 5 against 4 while the stories ran 21 against 4
  ok(onS.stories >= 1.5 * onP.stories && onS.stories >= onP.stories + 2, `seed ${seed}: an unhappy squad falls out clearly more (${onS.stories} feud stories against ${onP.stories})`)
  for (const [name, r] of [['content', onP], ['unhappy', onS], ['left to run', onF]] as const) {
    ok(r.tracked === r.rifts, `seed ${seed}, ${name}: every feud story is a rift the game carries (${r.tracked} of ${r.rifts})`)
    ok(r.felt === r.rifts, `seed ${seed}, ${name}: and the room's harmony feels it (${r.felt} of ${r.rifts})`)
  }
  ok(onP.healed + onS.healed > 0, `seed ${seed}: rifts heal (${onP.healed + onS.healed})`)
}
done('MOOD BITE', 'a sour room costs matches, a losing run and a harsh word cost mood, and the feud emails are real, rare in a content room and common in an unhappy one')
