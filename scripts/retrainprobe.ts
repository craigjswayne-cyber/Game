/**
 * ---- RETRAINING GOES SEVERAL WAYS (release2 retrainMix, 2.0.0) ----
 *
 * Owner (21 Dec 2026): "Retraining should deliver mixed results - they should
 * always try but with some being successful but also others being terrible
 * and giving up/asking not to continue retraining. It should be more minor
 * than a prop retraining to be a fly half... backs and forwards should rarely
 * retrain to swap apart from the odd flanker."
 *
 * Every senior at one club tries every shirt he could learn, under a handful
 * of seeds, with the clock wound on a week at a time and settleRetrains run
 * each week (no match is played: the retrain reads nothing else). When a man
 * asks to stop, the manager in turn lets him go, pushes him on, or says
 * nothing. Printed: the outcome mix by how far the move is (retrain.ts
 * moveOf). Held:
 *   - near moves mostly land, and some of them still go badly and ask to stop
 *   - every kind of ending happens: early, on time, late, asked and let go,
 *     pushed on and came good, pushed on and failed, walked away, told no
 *   - a prop at fly-half and every other big jump across the units is
 *     blocked, with its reason, and the forward-back swaps that are allowed
 *     are a handful of back-row, centre and wing moves, and rarely land
 *   - with retrainMix off, 1.9.22's: no blocks and no request to stop
 *
 * Run: VITE_RELEASE2=step3 npx vite-node scripts/retrainprobe.ts
 */
import { newGame } from '../src/game/newgame'
import { POS_ORDER, type GameState, type Player, type Pos } from '../src/game/model'
import { setRelease2 } from '../src/game/release2'
import {
  FORWARDS, askedToStop, moveOf, pushOnRetrain, retrainBlock, retrainOf, retrainTargets, settleRetrains, startRetrain, stopRetrain,
  type Move,
} from '../src/game/retrain'
import { ok, done } from './lib/probe'

setRelease2({ retrainMix: true })

const SEEDS = [11, 23, 37, 41, 59, 73]
type Outcome = 'quick' | 'onTime' | 'slow' | 'late' | 'failEnd' | 'askStopped' | 'askPushedFail' | 'walked'
const OUTCOMES: Outcome[] = ['quick', 'onTime', 'slow', 'late', 'failEnd', 'askStopped', 'askPushedFail', 'walked']

const g = newGame('northampton', 'Probe', 21)
const club = g.clubs[g.userClubId]
const seniors = club.players.map(id => g.players[id]).filter((p): p is Player => !!p && !p.acad && !p.onLoan)

/** One attempt, played to its end. Returns its outcome, or null if it never started. */
function attempt(state: GameState, p: Player, to: Pos, seed: number, answer: number): Outcome | null {
  const alt = [...p.alt], morale = p.morale, week = state.week, season = state.season
  state.seed = seed; state.retrains = []; state.retrainFails = []; state.plans = []; state.news = []
  let out: Outcome | null = null
  if (startRetrain(state, p.id, to, answer % 2 === 0)) {
    let asked = false, pushed = false, slow = false
    for (let i = 0; i < 40 && retrainOf(state, p.id); i++) {
      state.week++
      settleRetrains(state)
      const r = retrainOf(state, p.id)
      const last = state.news.at(-1)?.k
      if (r?.slow) slow = true
      if (r && askedToStop(r) && !asked) {
        asked = true
        // the manager's answer, in turn: let him go, push him on, or nothing
        if (answer % 3 === 0) { stopRetrain(state, p.id); out = 'askStopped'; break }
        if (answer % 3 === 1) { pushOnRetrain(state, p.id); pushed = true }
      }
      if (!r) {
        out = last === 'news.retrainQuick' ? 'quick' : last === 'news.retrainLate' ? 'late'
          : last === 'news.retrainDone' ? (slow ? 'slow' : 'onTime') : last === 'news.retrainQuit' ? 'walked'
            : last === 'news.retrainFail' ? (pushed ? 'askPushedFail' : 'failEnd') : null
      }
    }
  }
  state.retrains = []; p.alt = alt; p.morale = morale; state.week = week; state.season = season
  return out
}

const tally: Record<Move, Record<Outcome, number>> = Object.fromEntries((['near', 'unit', 'far', 'cross', 'blocked'] as Move[])
  .map(m => [m, Object.fromEntries(OUTCOMES.map(o => [o, 0]))])) as Record<Move, Record<Outcome, number>>
let blockedStarted = 0, blockedTried = 0, unexplained = 0, n = 0
for (const p of seniors) {
  for (const to of retrainTargets(p)) {
    const move = moveOf(p.pos, to)
    for (const seed of SEEDS) {
      const o = attempt(g, p, to, seed, n++)
      if (move === 'blocked') { blockedTried++; if (o) blockedStarted++; continue }
      if (o) tally[move][o]++
      else unexplained++
    }
  }
}

const WON: Outcome[] = ['quick', 'onTime', 'slow', 'late']
const ASKED: Outcome[] = ['askStopped', 'askPushedFail', 'walked']
const sum = (m: Move, os: Outcome[]) => os.reduce((s, o) => s + tally[m][o], 0)
const total = (m: Move) => sum(m, OUTCOMES)
const pct = (a: number, b: number) => (b ? (100 * a / b).toFixed(0) + '%' : '-')
console.log(`\n${seniors.length} seniors at Northampton, ${SEEDS.length} seeds, every shirt each could learn\n`)
console.log('move     tries  landed  asked-to-stop  no-at-end | ' + OUTCOMES.join(' '))
for (const m of ['near', 'unit', 'far', 'cross'] as Move[]) {
  const t = total(m)
  console.log(`${m.padEnd(8)} ${String(t).padStart(5)}  ${pct(sum(m, WON), t).padStart(6)}  ${pct(sum(m, ASKED), t).padStart(13)}  ${pct(tally[m].failEnd, t).padStart(9)} | `
    + OUTCOMES.map(o => String(tally[m][o]).padStart(o.length)).join(' '))
}
console.log(`blocked  ${blockedTried} tries, ${blockedStarted} started\n`)

const near = total('near')
ok(unexplained === 0, `every attempt that started ended in a known way (${unexplained} did not)`)
ok(sum('near', WON) / near >= 0.5, `near moves mostly land (${pct(sum('near', WON), near)})`)
ok(sum('near', ASKED) / near >= 0.05, `some near moves still go badly and ask to stop (${pct(sum('near', ASKED), near)})`)
ok(sum('near', WON) / near > sum('unit', WON) / total('unit') && sum('unit', WON) / total('unit') > sum('far', WON) / total('far'),
  'the further the move, the less often it lands')
ok(sum('far', WON) / total('far') <= 0.25, `a forward far from his own shirt rarely makes it (${pct(sum('far', WON), total('far'))})`)
ok(total('cross') > 0 && sum('cross', WON) / total('cross') <= 0.15, `a back-rower out wide, or a back into the back row, is rare (${pct(sum('cross', WON), total('cross'))})`)
ok(sum('far', ASKED) / total('far') > sum('near', ASKED) / near, 'a big move asks to stop more often than a near one')
for (const o of OUTCOMES) ok((['near', 'unit', 'far', 'cross'] as Move[]).some(m => tally[m][o] > 0), `"${o}" happens`)
ok(blockedTried > 0 && blockedStarted === 0, `every blocked move refuses to start (${blockedTried} tried)`)

// the shape of the map itself
const prop = seniors.find(p => p.pos === 'TP' || p.pos === 'LP')!
ok(moveOf(prop.pos, 'FH') === 'blocked' && retrainBlock(g, prop, 'FH') === 'training.retrainWhyTooFar', 'a prop at fly-half is blocked, with its reason')
ok(moveOf('LK', 'FL') === 'near' && moveOf('CE', 'WG') === 'near' && moveOf('WG', 'FB') === 'near' && moveOf('FH', 'CE') === 'near'
  && moveOf('LP', 'TP') === 'near' && moveOf('HK', 'TP') === 'near', 'lock to flanker, centre to wing, wing to full-back, ten to twelve, a prop side switch and hooker to prop are near')
const crossPairs = POS_ORDER.flatMap(a => POS_ORDER.filter(b => FORWARDS.has(a) !== FORWARDS.has(b)).map(b => moveOf(a, b)))
const allowed = crossPairs.filter(m => m !== 'blocked').length
ok(allowed > 0 && allowed <= 6, `of ${crossPairs.length} forward-back swaps, ${allowed} can be tried at all`)
ok(POS_ORDER.flatMap(a => POS_ORDER.filter(b => moveOf(a, b) === 'cross').map(b => [a, b]))
  .every(([a, b]) => a === 'FL' || a === 'N8' || b === 'FL' || b === 'N8'), 'every allowed swap has a back-rower on one side')

// 1.9.22 with the switch off: the old reaches, one roll at the end
setRelease2({ retrainMix: false })
{
  g.retrains = []; g.retrainFails = []; g.plans = []; g.news = []
  ok(retrainBlock(g, prop, 'FH') === null, 'off: a prop may try fly-half, as 1.9.22')
  let asks = 0
  for (const p of seniors.slice(0, 12)) for (const to of retrainTargets(p).slice(0, 4)) for (const seed of SEEDS.slice(0, 3)) {
    g.seed = seed; g.retrains = []; g.news = []
    const alt = [...p.alt], morale = p.morale, week = g.week
    if (startRetrain(g, p.id, to, true)) for (let i = 0; i < 20 && retrainOf(g, p.id); i++) {
      g.week++; settleRetrains(g)
      if (g.news.some(x => x.k === 'news.retrainAsk' || x.k === 'news.retrainQuick')) asks++
    }
    p.alt = alt; p.morale = morale; g.week = week
  }
  ok(asks === 0, 'off: nobody asks to stop and nobody lands early')
}

done('RETRAIN PROBE', 'retraining goes several ways, near moves mostly land, big jumps are blocked or rare')
