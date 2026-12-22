/**
 * ---- A DECISION CHANGES WHAT HAPPENS NEXT (1.9.21) ----
 *
 * Feedback of 8 Dec 2026, a French player at Bayonne: "results are decided in
 * advance ... if you make a change before, you already know who gets the
 * yellow". Two causes, both fixed: the squad sheet and the match panels read
 * the engine, which runs up to a tick ahead of the commentary, so a card not
 * yet shown was already on the sheet (Live.tsx: opening either now plays on to
 * the stoppage first); and the dice did not care what the manager did. The
 * main stream was one sequence for the match and the incident streams were
 * seeded by the tick, so a substitution met the very rolls it would have met
 * without it: the same card came up in the same minute (match/day.ts
 * stirDice).
 *
 * This plays the manager's match the way the store does (matchRng, the
 * dressing room, his injuries waiting for him), makes a different replacement
 * at the same moment in each branch, and holds:
 *   - nothing already played moves: every branch shares the base's lines up
 *     to the decision;
 *   - what follows is drawn afresh: the cards and the scorers after the
 *     decision differ from the base in most branches (1.9.20: most of them
 *     came up in the same minutes);
 *   - a reload replays it: the record (resume.ts) rebuilds each branch line
 *     for line, and the match with no decision twice is the same match;
 *   - the team he picks counts too: the same fixture with the bench in a
 *     different order is a different match from the first tick.
 *
 *   npx vite-node scripts/decideprobe.ts     (PROBE_QUICK=1: three worlds)
 */
import { newGame } from '../src/game/newgame'
import { beginMatch, makeSubstitution, openDressingRoom, resolveDecision, stepTick, type LiveCtx } from '../src/game/matchEngine'
import { matchRng } from '../src/game/season'
import { replayMatch, type MatchCmd, type MatchResume } from '../src/game/resume'
import type { Fixture, GameState } from '../src/game/model'
import { check, done, ok } from './lib/probe'

const QUICK = !!process.env.PROBE_QUICK
const WORLDS: [string, number][] = [['bayonne', 81], ['toulouse', 82], ['leicester', 83], ['leinster', 84], ['northampton', 85], ['stormers', 86]]
  .slice(0, QUICK ? 3 : 6) as [string, number][]
/** the stoppage the change is made at: after six ticks, about 24' */
const AT = 6

interface Run { g: GameState; ctx: LiveCtx; cmds: MatchCmd[] }

/** kick-off as the store does it (store/slices/match.ts kickOff) */
function kickOff(pre: GameState, fxId: number, shuffleBench = false): Run {
  const g = structuredClone(pre)
  const fx = g.fixtures.find(f => f.id === fxId)!
  if (shuffleBench) {
    const sheet = g.clubs[g.userClubId].tactic.lineup
    sheet.splice(15, 8, ...sheet.slice(15, 23).reverse())
  }
  const ctx = beginMatch(g, fx, matchRng(g), true, g.userClubId)
  ctx.manualInj = true
  openDressingRoom(g, ctx, null)
  return { g, ctx, cmds: [] }
}
/** on to the given tick, his injuries answered with the assistant's pick and
 *  every kickable penalty at the posts, each call written down as the store
 *  writes it (skipToBreak) */
function playTo(r: Run, tick: number) {
  while (r.ctx.tick < tick && r.ctx.seg < 3) {
    if (r.ctx.awaiting) r.ctx.awaiting = null
    stepTick(r.g, r.ctx)
    if (r.ctx.decision) { r.cmds.push({ kind: 'decide', choice: 'posts', at: r.ctx.tick }); resolveDecision(r.g, r.ctx, 'posts') }
  }
}
const line = (e: LiveCtx['events'][number]) => `${e.min}|${e.type}|${e.teamId}|${e.playerId ?? ''}|${e.homeScore}-${e.awayScore}|${e.k ?? ''}`
/** what a manager would call "what happened": cards and scores, with minutes */
const story = (ctx: LiveCtx, from: number) => ctx.events.slice(from)
  .filter(e => e.type === 'YC' || e.type === 'RC' || e.type === 'TRY')
  .map(e => `${e.min}${e.type}${e.teamId}`).join(',')
const cards = (ctx: LiveCtx, from: number) => ctx.events.slice(from)
  .filter(e => e.type === 'YC' || e.type === 'RC').map(e => `${e.min}${e.teamId}`).join(',')

let branches = 0, sameStory = 0, sameCards = 0, withCards = 0
for (const [club, seed] of WORLDS) {
  const pre = newGame(club, 'Decide', seed)
  const fx: Fixture | undefined = pre.fixtures.filter(f => f.compId !== 'fr' && (f.homeId === pre.userClubId || f.awayId === pre.userClubId))
    .sort((a, b) => a.week - b.week)[0]
  if (!fx) { ok(false, `${club}: a league fixture to play`); continue }
  pre.week = fx.week

  // the base: no change, played twice
  const base = kickOff(pre, fx.id); playTo(base, AT)
  const cut = base.ctx.events.length
  playTo(base, 20)
  const again = kickOff(pre, fx.id); playTo(again, 20)
  ok(base.ctx.events.map(line).join('\n') === again.ctx.events.map(line).join('\n'),
    `${club}: the same match with no change is the same match (a reload replays it)`)

  // the same moment, a different replacement each time
  const mine = (r: Run) => (r.ctx.home.teamId === r.g.userClubId ? r.ctx.home : r.ctx.away)
  const probe = kickOff(pre, fx.id); playTo(probe, AT)
  const outs = mine(probe).lineup.slice(3, 15).filter((id): id is number => id != null && mine(probe).onPitch.has(id))
  const ins = mine(probe).lineup.slice(15, 23).filter((id): id is number => id != null)
  let made = 0
  for (let k = 0; k < outs.length && made < 6; k++) {
    const r = kickOff(pre, fx.id); playTo(r, AT)
    const before = r.ctx.events.map(line).slice(0, cut).join('\n')
    const subs0 = r.ctx.subsUsed
    r.cmds.push({ kind: 'sub', outId: outs[k], inId: ins[k % ins.length], at: r.ctx.tick })
    makeSubstitution(r.g, r.ctx, outs[k], ins[k % ins.length])
    if (r.ctx.subsUsed === subs0) continue
    made++
    check(before === base.ctx.events.slice(0, cut).map(line).join('\n'), `${club} branch ${made}: nothing already played moves`)
    const from = r.ctx.events.length
    playTo(r, 20)
    branches++
    const s = story(r.ctx, from), s0 = story(base.ctx, cut)
    if (s === s0) sameStory++
    if (cards(base.ctx, cut)) { withCards++; if (cards(r.ctx, from) === cards(base.ctx, cut)) sameCards++ }
    // and the reload: the record rebuilds the branch, line for line
    const rec: MatchResume = {
      v: 1, pre: structuredClone(pre), stream: 'match', inj: 'manual', fxId: fx.id, userSideId: pre.userClubId, preTalk: null,
      mode: 'full', tick: 20, cursor: 0, cmds: r.cmds,
      season: pre.season, week: pre.week, savedAt: 0,
    }
    const st = rec.pre
    const back = replayMatch(st, rec)
    check(!!back && back.ctx.events.map(line).join('\n') === r.ctx.events.map(line).join('\n'),
      `${club} branch ${made}: a reload with the same change replays the same match`)
  }
  ok(made >= 3, `${club}: at least three replacements made (${made})`)

  // the sheet he picks: the bench in another order is another match
  const shuffled = kickOff(pre, fx.id, true); playTo(shuffled, 20)
  ok(story(shuffled.ctx, 0) !== story(base.ctx, 0), `${club}: a different team sheet is a different afternoon`)
}

console.log(`\n${branches} branches: the story after the change matched the base in ${sameStory}; ` +
  `of ${withCards} with a card after the stoppage, the same cards in the same minutes in ${sameCards}`)
ok(branches >= WORLDS.length * 3, 'enough branches to judge')
ok(sameStory <= branches * 0.2, `the cards and scores after a change are drawn afresh (${sameStory}/${branches} alike, at most a fifth)`)
ok(sameCards <= Math.max(1, withCards * 0.25), `a card is not waiting in the same minute whatever he does (${sameCards}/${withCards})`)
done('DECIDE PROBE', 'a decision changes what happens next, and a reload replays it')
