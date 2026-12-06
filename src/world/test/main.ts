/**
 * 2.0 TECHNICAL TEST (stage 3 of the build plan, 5 Dec 2026).
 *
 * A seeded match of its own, played by the untouched engine, on the 2.0 match
 * screen the game itself uses (../match/screen.ts). Open /world-test.html on
 * the dev server.
 *
 *   ?club=leicester   the home side (default leicester: a green kit, so the
 *                     flip-to-second-colour rule shows)
 *   ?seed=NN          another world and another match (the day is hashed
 *                     from the world's seed, so this is how to find other days)
 *   ?fx=N             the club's Nth home fixture of the season (0 the first),
 *                     for a winter afternoon rather than an August one
 *   ?intl=NZL-ENG     a Test between those two nations instead of the club match:
 *                     their own squads, kits, crowd and ceremony (testmatch.ts);
 *                     add ?women=1 for the women's game
 *   ?auto=1           the assistant plays the whole match up front
 *   and the screen's own (screen.ts): ?look= ?lite=1 ?speed= ?hud=1 ?minute=
 *   ?boards=ai ?cap= ?pitch= ?fill= ?fac= ?build= ?week= ?weather=
 */
import '../match/screen.css'
import '../match/walkout.css'
import '../match/touchline.css'
import { newGame } from '../../game/newgame'
import { beginMatch } from '../../game/matchEngine'
import { mulberry32 } from '../../game/rng'
import type { Weather } from '../../game/model'
import { liteOn, motionOn, motionPref } from '../device'
import { testFixture } from './testmatch'
import { createRunner } from '../match/runner'
import { mountMatchScreen } from '../match/screen'

const q = new URLSearchParams(location.search)
// ?intl=NZL-ENG plays a Test between those two nations (testmatch.ts); with ?women=1
// it is the women's game, so the world is the women's and the squads are its players
const INTL_CODES = /^([A-Z]{3})-([A-Z]{3})$/.exec((q.get('intl') ?? '').toUpperCase())
const WOMEN_TEST = !!INTL_CODES && q.has('women')
const CLUB = ((c: string) => (WOMEN_TEST && !c.startsWith('w:') ? `w:${c}` : c))(q.get('club') ?? 'leicester')
// THE MOTION SETTING (review I-11), on the same rule as the app (main.tsx):
// on for people, off for automated browsers, ?motion=1 or ?motion=0 to choose;
// the phone's reduce-motion setting always wins (device.ts motionOn). Off:
// no falling rain beyond the wet look, no glides, no pulsing; the walk-out
// still plays.
if ((q.get('motion') === '1' || (q.get('motion') !== '0' && !navigator.webdriver)) && motionPref()) document.documentElement.dataset.motion = 'on'
else delete document.documentElement.dataset.motion

// ---- the match: the 1.9.20 engine, seeded, untouched ----
// with no params the test opens on a winter evening that has it all: low sun,
// rain arriving, dusk and rain under the lights (Leicester, seed 4, fixture 9)
const plain = !q.get('club') && !q.get('seed') && !q.get('fx')
const SEED = Math.floor(Number(q.get('seed'))) || (plain ? 4 : 0)
const g = newGame(CLUB, 'World Test', SEED || 2026, undefined, 'coach', WOMEN_TEST ? 'w' : 'm')
const homeFixtures = g.fixtures.filter(f => f.homeId === CLUB && g.clubs[f.awayId])
// the club's fixture gives the day and the ground; the match on it is that fixture, or
// under ?intl a Test between the two nations on the same day (testmatch.ts), with
// each federation's own squad and the engine's own Test path
const fx = homeFixtures[Math.floor(Number(q.get('fx'))) || (plain ? 9 : 0)] ?? homeFixtures[0]
const mfx = INTL_CODES ? testFixture(g, INTL_CODES[1], INTL_CODES[2], fx) : fx
const ctx = beginMatch(g, mfx, mulberry32(SEED || 77), true)
// how the afternoon starts, before the match moves the sky on
const startWeather = (ctx as unknown as { weather: Weather }).weather
// the 23 of each side as they started, for the bench (walkout.ts)
const startLineups = { home: [...ctx.home.lineup], away: [...ctx.away.lineup] }
// THE MATCH AS IT IS PLAYED (runner.ts, 2.0 parity): the engine is stepped as the
// story needs it and stops wherever 1.9.20 stops for the manager (a kickable
// penalty, a man down, half time, the hour), so his answers change what is played
// next. ?auto=1 hands the whole match to the assistant up front, as this page used
// to; a Test between two nations has nobody to ask. The tackle count and the
// possession are read after every tick (runner.tkl), which changes nothing.
const WATCHED = !!ctx.userSideId && !q.has('auto')
const runner = createRunner(g, ctx, { watched: WATCHED })
if (!WATCHED) runner.finish()

mountMatchScreen({
  root: document.getElementById('root')!,
  flags: document.documentElement,
  g, ctx, runner, fx, mfx, params: q, startWeather, startLineups,
  // a weaker phone, as the app judges it (device.ts), or ?lite=1
  lite: liteOn(), motion: motionOn(),
  ad: '50px banner ad',
  testPage: true,
})
