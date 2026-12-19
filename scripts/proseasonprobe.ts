/**
 * ---- THE PRO CHALLENGES, END TO END, A SEASON EACH (Craig, 12 Dec, C1) ----
 *
 * "Do the pro challenges actually work?" prochallengeprobe.ts tests the
 * rules clause by clause; this plays each challenge as a player meets it:
 *
 *   1. THE DOOR. Open where nothing can be bought (the web build); locked
 *      where a till is open and Pro is not owned; open again the moment the
 *      purchase lands (monetise.proChallengesOpen, buyOwnable).
 *   2. THE START, in NewGame.tsx's order: start(), then startProChallenge,
 *      then the coaching philosophy's dials. The rule and its letter are on.
 *   3. A WHOLE SEASON ON AUTOPILOT (Continue every week, the board held off
 *      as careerloop.ts does) with the rule checked every week: Academy only
 *      takes nobody from outside, Shoestring and Fire sale get no board
 *      money, and the treasury and the board's cheque are shut.
 *   4. A SAVE AND A RELOAD in the middle of it (the save's JSON through
 *      migrate, as the game loads it), and the season finished on the
 *      reloaded career.
 *   5. THE SUMMER: Shoestring's purse halved against the same summer
 *      without the challenge; the challenge still live with seasons left.
 *   6. WIN AND LOSE, on the real summer check (proCheck): the goal met
 *      gives the award letter and the celebration card; the deadline gone
 *      ends the career with the end card's words, in all six languages; both
 *      survive a reload.
 *
 * Run: npx vite-node scripts/proseasonprobe.ts   (CLUB=, SEED= to vary)
 */
import { newGame } from '../src/game/newgame'
import { processWeekAndAdvance } from '../src/game/season'
import { PRO_CHALLENGE_IDS, PRO_SEASONS, SHOESTRING_RUN, proActive, proCheck, startProChallenge, type ProChallengeId } from '../src/game/prochallenge'
import { signFreeAgent } from '../src/game/ai'
import { requestFunds } from '../src/game/season/board'
import { releaseToBudget } from '../src/game/treasury'
import { migrate } from '../src/game/save'
import { COACHING_STYLES } from '../src/game/tactics'
import { t, tIn, type Locale } from '../src/game/i18n'
import type { GameState } from '../src/game/model'
import { firstSteps } from '../src/game/firststeps'
import { ok, done } from './lib/probe'

const CLUB = process.env.CLUB ?? 'leicester'
const SEED = Number(process.env.SEED ?? 4242)
const LOCALES: Locale[] = ['en', 'fr', 'es', 'it', 'af', 'ja']

// the entitlement cache lives in localStorage: a probe-owned one
const mem = new Map<string, string>()
;(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => { mem.set(k, String(v)) },
  removeItem: (k: string) => { mem.delete(k) },
  clear: () => { mem.clear() },
  key: () => null, length: 0,
} as unknown as Storage

const reload = (g: GameState): GameState => migrate(JSON.parse(JSON.stringify(g)))
const m = (n: number) => `${(n / 1e6).toFixed(2)}M`

// ---------------------------------------------------------------- 1. THE DOOR
console.log('\n--- 1. the door\n')
{
  const mon = await import('../src/game/monetise')
  ok(mon.proChallengesOpen(), 'the web build (no till) has the Pro challenges open: a lock nobody can lift is not an offer')
  const gt = globalThis as unknown as { rmBilling?: unknown }
  let bought = 0
  gt.rmBilling = { buy: async () => { bought++; return 'owned' }, owned: async () => [] }
  ok(mon.tillOpen() && !mon.proChallengesOpen(), 'a store build without Pro Manager has them locked')
  const out = await mon.buyOwnable(mon.SUPPORTER_SKU)
  ok(out === 'owned' && bought === 1 && mon.proChallengesOpen(), `buying Pro Manager opens them at once (${out})`)
  delete gt.rmBilling
  mem.clear()
}

// --------------------------------------------------------- 2-6, one challenge each
const style = COACHING_STYLES.find(s => s.id === 'forwards')!

/** The career as NewGame.tsx starts it. */
function begin(id: ProChallengeId | null, seed = SEED): GameState {
  const g = newGame(CLUB, 'Pro Season', seed)
  if (id) startProChallenge(g, id)
  Object.assign(g.clubs[g.userClubId].tactic, style.tactic)
  g.mgrStyle = style.id
  g.boardGrace = 999_999 // held off, as careerloop.ts does: the rule is under test, not the results
  return g
}

/** Continue until the season turns; `each` runs after every week. */
function season(g: GameState, each?: (g: GameState) => void, stopAt?: number): GameState {
  const s = g.season
  let guard = 0
  while (g.season === s && guard++ < 80) {
    processWeekAndAdvance(g); each?.(g)
    if (stopAt != null && g.week === stopAt && g.season === s) return g
  }
  return g
}

for (const id of PRO_CHALLENGE_IDS) {
  console.log(`\n--- ${id}: a season on autopilot (${CLUB}, seed ${SEED})\n`)
  let g = begin(id)
  const uid = g.userClubId
  const c0 = g.proChallenge
  ok(proActive(g)?.id === id && c0?.clubId === uid && c0.since === g.season, `the career starts under ${id} (${JSON.stringify(c0)})`)
  ok(g.news.some(n => n.k === (id === 'firesale' ? 'news.proStartSold' : 'news.proStart')), 'with the board letter that says so')
  ok(g.clubs[uid].tactic.style === style.tactic.style, 'and the philosophy\'s dials on top (NewGame order)')
  // the pre-season checklist offers only what the rule allows: under Academy
  // only "Sign a player" could never be ticked (fixed 12 Dec; in 1.9.21 too)
  g.firstSteps ??= { seen: [] }
  const signStep = (firstSteps(g) ?? []).some(st => st.id === 'sign')
  ok(id === 'academy' ? !signStep : signStep, `the pre-season checklist ${id === 'academy' ? 'leaves out' : 'keeps'} "Sign a player"`)

  // who was where on day one: an arrival who existed before at another club,
  // or as a free agent, is an outside signing
  const firstClub = new Map<number, string | null>()
  for (const p of Object.values(g.players)) firstClub.set(p.id, p.clubId ?? null)
  const atClub = new Set(g.clubs[uid].players)
  const outsiders: string[] = []
  let refusedFree = 0, triedFree = 0, refusedMoney = 0, triedMoney = 0
  const watch = (s: GameState) => {
    for (const p of Object.values(s.players)) if (!firstClub.has(p.id)) firstClub.set(p.id, p.clubId ?? null)
    for (const pid of s.clubs[uid].players) {
      if (atClub.has(pid)) continue
      atClub.add(pid)
      const was = firstClub.get(pid)
      if (was !== uid) outsiders.push(`${s.players[pid]?.name} from ${was ?? 'free'} s${s.season}w${s.week}`)
    }
    if (s.week % 6 === 0 && s.week < 44) {
      // a free agent, offered his own terms (Academy only refuses him)
      const fa = Object.values(s.players).filter(p => p.clubId == null && !p.retiring && !(p as { natOnly?: boolean }).natOnly)
        .sort((a, b) => a.wage - b.wage)[0]
      if (fa && id === 'academy') {
        triedFree++
        const probe = JSON.parse(JSON.stringify(s)) as GameState
        if (!signFreeAgent(probe, fa.id).ok) refusedFree++
      }
      // the board's money (Shoestring and Fire sale refuse it)
      if (id !== 'academy') {
        triedMoney++
        const probe = JSON.parse(JSON.stringify(s)) as GameState
        const ask = requestFunds(probe)
        const rel = releaseToBudget(probe, 500_000)
        if (ask === t('reply.proNoFunds') && !rel.ok && rel.msg === t('reply.proNoFunds')) refusedMoney++
      }
    }
  }

  // to the middle of the season, then save and reload, and play on from the reload
  season(g, watch, 22)
  const mid = { week: g.week, pro: JSON.stringify(g.proChallenge), squad: g.clubs[uid].players.join(','), budget: g.clubs[uid].budget, style: g.mgrStyle }
  g = reload(g)
  ok(g.week === mid.week && JSON.stringify(g.proChallenge) === mid.pro && g.clubs[uid].players.join(',') === mid.squad && g.clubs[uid].budget === mid.budget && g.mgrStyle === mid.style,
    `a save and reload at week ${mid.week} keeps the challenge, the squad, the purse and the philosophy`)
  const preSummerBudget = g.clubs[uid].budget
  season(g, watch)

  if (id === 'academy') {
    ok(outsiders.length === 0, `a whole season and a summer: nobody signed from outside (${outsiders.slice(0, 3).join('; ') || 'none'})`)
    ok(triedFree > 0 && refusedFree === triedFree, `free agents refused every time they were tried (${refusedFree}/${triedFree})`)
  } else {
    ok(triedMoney > 0 && refusedMoney === triedMoney, `the board's money and the treasury refused every time (${refusedMoney}/${triedMoney})`)
  }

  // THE SUMMER
  const pro = g.proChallenge
  ok(!!pro && !pro.over && g.careerOver == null && !g.unemployed, `the summer passes with seasons left: still under ${id} in s${g.season}w${g.week} (${JSON.stringify(pro)})`)
  if (id === 'shoestring') {
    const ctl = begin(null)
    season(ctl)
    const ours = g.clubs[uid].budget, theirs = ctl.clubs[uid].budget
    ok(ours <= theirs * 0.6, `Shoestring's purse after the summer is about half the same summer's without it (${m(ours)} against ${m(theirs)}; before the summer ${m(preSummerBudget)})`)
    ok(Number.isFinite(pro?.streak), `the board's verdict fed the run (streak ${pro?.streak} of ${SHOESTRING_RUN})`)
  }

  // WIN, on the real summer check
  {
    const w = reload(g)
    const c = w.proChallenge!
    if (id === 'academy') w.mgr.trophies.push({ clubId: uid, compId: w.clubs[uid].leagueId, season: w.season - 1 } as GameState['mgr']['trophies'][number])
    else if (id === 'shoestring') c.streak = SHOESTRING_RUN
    else w.history.push({ season: w.season - 1, compId: w.clubs[uid].leagueId, champion: uid } as GameState['history'][number])
    w.celebration = null
    proCheck(w)
    ok(w.proChallenge?.done === true && (w.challengesDone ?? []).includes(`pro.${id}`), `the goal met: done, and on the record (${JSON.stringify(w.proChallenge)})`)
    ok(w.news.some(n => n.k === 'news.proDone') && w.celebration?.hk === 'cel.challenge', 'with the award letter and the celebration card')
    const card = w.celebration!
    ok(LOCALES.every(l => { const s = tIn(l, card.sk!, card.sv); return s.length > 0 && !/[{}]/.test(s) }), 'the card reads in all six languages, no raw {fields}')
    const back = reload(w)
    ok(back.proChallenge?.done === true && back.celebration?.hk === 'cel.challenge', 'and a reload keeps both')
    ok(proActive(back) == null, 'a finished challenge no longer applies its rule')
  }

  // LOSE: the deadline gone
  {
    const l = reload(g)
    l.proChallenge!.since = l.season - PRO_SEASONS[id]
    proCheck(l)
    ok(l.proChallenge?.over === true && l.unemployed && l.careerOver?.k === 'over.proFailed', `the deadline passed: the board ends it (${JSON.stringify(l.careerOver)})`)
    const co = l.careerOver!
    ok(LOCALES.every(loc => { const s = tIn(loc, co.k, co.v); return s.length > 0 && !/[{}]/.test(s) }), 'the end card reads in all six languages, no raw {fields}')
    const back = reload(l)
    ok(back.careerOver?.k === 'over.proFailed' && back.proChallenge?.over === true && back.unemployed, 'and a reload is still the end of the career')
  }
}

done('PRO SEASON PROBE', 'each Pro challenge opens, starts, holds its rule for a season on autopilot, survives a reload, and is won or lost on the real summer check')
