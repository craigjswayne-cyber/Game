/**
 * ---- A REACTION TO EVERY TALK (release2 talkReact, Craig 17 Dec) ----
 *
 * "Players are nervous ahead of a game - i hit calm the nerves and nothing
 * changes. There should be a reaction to each team talk. Positive and
 * negative. They probably shouldn't be nervous for a friendly."
 *
 * Holds, with the switch on:
 *   1. the reaction the match screen shows before the tunnel (Preview.tsx,
 *      match/heard.ts) is the reaction the engine plays with at kick-off,
 *      man for man, and reading it moves nothing in the career
 *   2. Calm settles a nervous room: it lands (verdict good) in at least 80%
 *      of rooms where 40% or more of the men read nervous, and lifts at
 *      least 75% of the nervous men; it never rattles anybody
 *   3. every tone can read good and bad somewhere, so there is a visible
 *      reaction either way (Calm only good or mixed: it never hurts)
 *   4. a friendly leaves nobody nervous, and saying nothing before one is
 *      not logged as a silence
 * And with it off, a friendly room reads exactly as before (the switch is
 * the only door).
 *
 * Run: VITE_RELEASE2=step3 npx vite-node scripts/teamtalkreactprobe.ts
 */
import { newGame } from '../src/game/newgame'
import { beginMatch, openDressingRoom, paperOverall } from '../src/game/matchEngine'
import { heardBeforeKickOff } from '../src/game/match/heard'
import { matchRng } from '../src/game/season/dice'
import { PRE_TONES, baseState, roomMood, roomVerdict, talkSetting } from '../src/game/teamtalk'
import { mulberry32 } from '../src/game/rng'
import { R2, setRelease2 } from '../src/game/release2'
import type { GameState } from '../src/game/model'
import { ok, done } from './lib/probe'

setRelease2({ talkReact: true })
const clubs = ['newcastle', 'bath', 'leicester', 'coventry', 'sale', 'exeter', 'harlequins', 'gloucester']
let untouched = true
let parity = 0, parityN = 0, mism = ''
let nervRooms = 0, calmGood = 0, nervMen = 0, nervLifted = 0, calmDown = 0
const seen: Record<string, Set<string>> = {}
let frMen = 0, frNerv = 0, frLogged = 0, frSilent = 0
const userFx = (g: GameState) => g.fixtures.filter(f => (f.homeId === g.userClubId || f.awayId === g.userClubId) && g.clubs[f.homeId] && g.clubs[f.awayId])

for (const c of clubs) {
  let base: GameState
  try { base = newGame(c, 'React', 9090) } catch { continue }
  for (const fx of userFx(base).slice(0, 26)) {
    for (const tone of PRE_TONES) {
      const g = structuredClone(base)
      // as the preview shows it (Preview.tsx, heard.ts), and the career untouched by it
      const snap = JSON.stringify(g)
      const shown = heardBeforeKickOff(g, fx, tone)
      if (JSON.stringify(g) !== snap) untouched = false
      // as the engine plays it at kick-off (store/slices/match.ts kickOff)
      const ctx = beginMatch(g, fx, matchRng(g), true)
      openDressingRoom(g, ctx, tone)
      const played = ctx.preReads ?? []
      parityN++
      const same = shown.length === played.length && shown.every((x, i) => x.pid === played[i].pid && x.k === played[i].k && Math.abs(x.r - played[i].r) < 1e-9)
      if (same) parity++
      else if (!mism) mism = `${c} fx ${fx.id} ${tone}: shown ${shown.length} men, played ${played.length}`
      const v = roomVerdict(played);
      (seen[tone] ??= new Set()).add(v)
      if (tone === 'calm') {
        const nerv = played.filter(x => x.before < -0.3)
        calmDown += played.filter(x => x.dir < 0).length
        if (nerv.length / played.length >= 0.4) { nervRooms++; if (v === 'good') calmGood++ }
        nervMen += nerv.length; nervLifted += nerv.filter(x => x.dir > 0).length
      }
    }
    if (fx.compId === 'fr') {
      const g = structuredClone(base)
      const ctx = beginMatch(g, fx, mulberry32(fx.id), true)
      const mine = ctx.home.teamId === ctx.userSideId ? ctx.home : ctx.away
      const other = mine === ctx.home ? ctx.away : ctx.home
      const s = talkSetting(paperOverall(g, mine.teamId, mine.lineup), paperOverall(g, other.teamId, other.lineup), mine === ctx.home, false, undefined, true)
      for (const id of mine.lineup.slice(0, 23)) {
        if (id == null) continue
        const m = roomMood(baseState(g, g.players[id], s, fx.id), g.players[id]).k
        frMen++; if (m === 'mood.nervous' || m === 'mood.lowConfidence') frNerv++
      }
      const log = g.preTalkLog ?? ''
      openDressingRoom(g, ctx, null)
      frSilent++; if ((g.preTalkLog ?? '') !== log) frLogged++
    }
  }
}

console.log('--- 1. what the screen shows is what the match plays')
ok(untouched, 'reading the room before the tunnel changes nothing in the career')
ok(parity === parityN, `the reaction before the tunnel equals the engine's, man for man: ${parity} of ${parityN}${mism ? ` (first: ${mism})` : ''}`)
console.log('--- 2. calm calms')
ok(nervRooms >= 20 && calmGood / nervRooms >= 0.8, `Calm lands in nervous rooms: ${calmGood} of ${nervRooms} (${(100 * calmGood / Math.max(1, nervRooms)).toFixed(0)}%, needs 80%)`)
ok(nervMen > 0 && nervLifted / nervMen >= 0.75, `Calm lifts nervous men: ${nervLifted} of ${nervMen} (${(100 * nervLifted / Math.max(1, nervMen)).toFixed(0)}%, needs 75%)`)
ok(calmDown === 0, `Calm rattles nobody (${calmDown})`)
console.log('--- 3. a reaction either way')
for (const tn of PRE_TONES) {
  const v = seen[tn] ?? new Set()
  if (tn === 'calm') ok(!v.has('bad') && v.has('good'), `calm reads good and never bad: ${[...v].join(', ')}`)
  else ok(v.has('good') && v.has('bad'), `${tn} reads good somewhere and bad somewhere: ${[...v].join(', ')}`)
}
console.log('--- 4. friendlies')
ok(frMen > 0 && frNerv === 0, `nobody nervous before a friendly: ${frNerv} of ${frMen} men`)
ok(frSilent > 0 && frLogged === 0, `saying nothing before a friendly is not logged: ${frLogged} of ${frSilent}`)
{
  setRelease2({ talkReact: false })
  const s = talkSetting(100, 100, true, false, undefined, true)
  ok(!('friendly' in s) && R2.talkReact === false, 'with the switch off a friendly setting is the old setting exactly')
  setRelease2({ talkReact: true })
}
done('TEAM TALK REACTION PROBE', 'every talk shows the reaction the match plays, calm calms, friendlies are relaxed')
