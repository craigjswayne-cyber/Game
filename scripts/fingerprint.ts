// Stream fingerprint: exact scores of fixed-seed matches. If this fails,
// something changed the sim's rng consumption - either a bug, or a deliberate
// mechanical change that must update EXPECTED below in the same commit.
// Commentary/flavour additions must NEVER move these numbers (EK/ER lessons).
//
// Also run by vitest (tests/fingerprint.test.ts imports fingerprint() and
// EXPECTED from here), so there is one baseline and one history of it. Under
// vitest the command-line verdict at the bottom is skipped.
import { newGame } from '../src/game/newgame'
import { simMatch } from '../src/game/matchEngine'
import { mulberry32 } from '../src/game/rng'

/** The six fixed-seed results, in order, as 'home H-A away'. */
export function fingerprint(): string[] {
  const g = newGame('leicester', 'Fingerprint', 424242)
  const league = g.fixtures.filter(f => f.week >= 4 && f.week <= 8 && g.clubs[f.homeId] && g.clubs[f.awayId])
  const picks = league.slice(0, 6)
  const results: string[] = []
  picks.forEach((fx, i) => {
    simMatch(g, fx, mulberry32(1000 + i), i < 3) // 3 detailed, 3 quick
    results.push(`${fx.homeId} ${fx.homeScore}-${fx.awayScore} ${fx.awayId}`)
  })
  return results
}

export const EXPECTED: string[] = [
  // REBASELINED for 2.0.0's tries from anywhere (21 Dec 2026, release2.ts
  // openTries, incidents.ts breakawayTick, kickplay.ts CHARGE_TRY_2; Craig:
  // "Lets sort the chargedowns and add in the full length tries"). Deliberate:
  // a breakaway from deep can take a quiet tick, and a charge-down scores about
  // one match in twelve, not one in two. bandcheck 48.0 points, 6.29 tries,
  // 54.1% home, 2.4% draws, 2.1% blowouts (switch off on the same tree: 48.2,
  // 6.30, 53.5%, 2.4%, 2.3%). The six before were:
  //   harlequins 14-30 northampton, bristol 39-12 leicester, gloucester 46-20 exeter,
  //   bath 45-0 newcastle, sale 42-38 saracens, bristol 51-39 harlequins
  //
  // NOT REBASELINED for the QA audit's simulation fixes, its press facts and
  // commText (16 Dec 2026, integration on v2.0-lite): with every switch on the
  // six score as the goal-line siege left them (none of the audit's switches
  // touches these six). scripts/resultsgolden.json was re-recorded for them
  // (10 of 15 hashes move). Combined soak, 8 careers x 4 seasons against the
  // same seeds with the new switches off: points 48.0 to 48.0, tries 6.28 to
  // 6.30, favourites 70.3% to 68.7%, draws 2.2% to 2.3%, 30+ margins 13.1% to
  // 12.4%; bandcheck 48.4 points, 6.33 tries, 53.1% home, 2.4% draws, pass.
  //
  // REBASELINED for 2.0.0's goal-line siege (16 Dec 2026, release2.ts
  // goalSiege, match/siege.ts; Craig: "teams are camped on their line - can
  // they hold off wave after wave of attacks"). Deliberate: an attack on the
  // line is now played phase by phase on the incident dice, so the near-line
  // ticks draw differently and five of six move. The tries expected near the
  // line are the tick's own (shared out, not added), with a 2% lift that
  // bandcheck asked for: eight worlds, 9,975 games, 48.2 points, 6.34 tries,
  // 53.6% home, 2.3% draws, 2.6% blowouts (the switch off on the same tree:
  // 48.1, 6.29, 54.1%, 2.3%, 2.3%). scripts/resultsgolden.json re-recorded
  // in the same commit; the six and the hashes without the siege are kept for
  // release2probe 3d (EXPECTED_NOSIEGE there, resultsgolden-step3-nosiege.json).
  // The six before were:
  //   harlequins 41-34 northampton, bristol 25-34 leicester, gloucester 46-20 exeter,
  //   bath 46-7 newcastle, sale 16-38 saracens, bristol 38-27 harlequins
  //
  // NOT REBASELINED for step 3's tuning of the match rules (15 Dec 2026,
  // release2.ts weatherTune, match/wxtune.ts): the six score as before with it
  // on. scripts/resultsgolden.json was re-recorded for it (7 of 15 hashes
  // move); the rules as recorded before it are resultsgolden-step3raw.json.
  //
  // REBASELINED for 2.0.0 (14 Dec 2026): 2.0's match rules came across on
  // purpose. The conditions engine draws the day through the match (rain that
  // starts and clears, wind with the ends, the light, dew, mud, frost) on the
  // match's own streams, and new careers start on a seeded condition and
  // sharpness instead of 100/70 (formtraits.ts, M8), so five of six move.
  // scripts/resultsgolden.ts was re-recorded in the same tree; the 1,200
  // seeded fixtures against main 26820ae: points 50.86 -> 51.43, favourites
  // win 68.9% -> 66.9%, 30+ margins 9.8% -> 10.5%, draws 2.1% -> 2.4%.
  // The six before were:
  //   harlequins 29-26 northampton, bristol 33-28 leicester, gloucester 46-16 exeter,
  //   bath 46-7 newcastle, sale 17-33 saracens, bristol 51-15 harlequins
  //
  // REBASELINED for 1.9.21 (13 Dec 2026, Gate round 3): the strict whistle
  // levels the sides' craft but no longer their legs (tick.ts: the edge's
  // power on eF reads the weather's level only, not the referee's). At
  // refLevel 0.6 a strict referee took that power from 1.8 to 0.12, so under
  // one referee in three a rested XV and the bench counted for almost
  // nothing (decisionprobe rest 0.90 to 0.29) and the last quarter closed up
  // (auditprobe 24.9% of tries after the hour against a floor of 25.0).
  // Deliberate: the edge each tick reads the legs, so one of six moves.
  // bandcheck on this tree: 48.2 points, 6.32 tries, 54.7% home, 2.3% draws,
  // 2.5% blowouts. The six before were:
  //   harlequins 26-33 northampton, bristol 33-28 leicester, gloucester 46-16 exeter,
  //   bath 46-7 newcastle, sale 17-33 saracens, bristol 51-15 harlequins
  //
  // REBASELINED for 1.9.21 (13 Dec 2026, approved by the owner at 07:14, "Yes
  // to 68%"): STRENGTH.refLevel 0.33 to 0.6 (tick.ts), so a strict whistle
  // levels the edge more and a lenient one lets it run more, by his 12 Dec
  // 09:23 rule that the referee helps cause upsets. Deliberate: the edge each
  // tick reads the referee's style, so three of six move. Full bandcheck on
  // this tree: 48.3 points, 6.32 tries, 53.5% home, 2.1% draws, 2.7% blowouts. The six before were:
  //   harlequins 41-34 northampton, bristol 33-28 leicester, gloucester 46-16 exeter,
  //   bath 46-7 newcastle, sale 30-14 saracens, bristol 38-15 harlequins
  //
  // REBASELINED for 1.9.21 (owner, 12 Dec 2026 09:21 and 09:23: close games,
  // the sin bin, the team talk, and upsets from the weather, the opposition's
  // plan and the referee). Deliberate, every try roll moves: the edge's power
  // 1.55 to 2.8 with the styles' at 1.9, game management from the 48th minute
  // (a lead over 2 protected, the side behind chasing), the garbage-time damp
  // from 18, TRY_BASE 0.0570, a home edge of 3% on the ratio, the wet and the
  // whistle levelling the edge, the weather and the referee's two
  // interpretations reading the styles (styles.ts COND_K, refStyleF), the
  // matchup at 0.09 a step and an AI underdog's coach setting up against the
  // favourite (begin.ts underdogPlan, AI against AI, as all six are), a
  // missing man worth more (MAN_DOWN 0.14, STRENGTH.binTry, CARD_SHARE 0.85)
  // and a tired man starting with less in the tank (TANK_K 0.9).
  // All six move. The six before were:
  //   harlequins 22-34 northampton, bristol 33-24 leicester, gloucester 70-42 exeter,
  //   bath 36-14 newcastle, sale 19-26 saracens, bristol 39-16 harlequins
  //
  // REBASELINED for 1.9.21 (owner, 11 Dec 2026 23:35 and 23:53: favourites
  // win as often as in real rugby, and every call still counts). Deliberate:
  // the attack-against-defence edge each tick is raised to a power of 1.55
  // (tick.ts STRENGTH.pow), the styles' try factor with it (STRENGTH.sty),
  // the garbage-time damp starts at a lead of 20 (28) and TRY_BASE 0.0690 to
  // 0.0662 for the extra tries the steeper curve hands out; and a failed tap
  // gives 40% of the ground back toward halfway (scoring.ts TAP_FAIL). Every
  // try roll is compared against a new threshold, so five of six move (the
  // sixth, sale v saracens, is the same score). Full bandcheck on this tree:
  // 49.0 points, 6.44 tries, 54.0% home, 1.8% draws, 5.7% blowouts (before:
  // 49.0, 6.47, 55.2%, 1.9%, 5.7%). The six before were:
  //   harlequins 10-41 northampton, bristol 35-31 leicester, gloucester 60-25 exeter,
  //   bath 54-5 newcastle, sale 19-26 saracens, bristol 26-29 harlequins
  //
  // REBASELINED for 1.9.21 (owner, 11 Dec 2026 19:36: mauls, held up, the
  // TMO). Deliberate, on several fronts at once: the corner is now a maul, a
  // strike off the top or a peel, and a stalled maul is "use it" with a draw
  // of its own (scoring.ts kickToCorner); the TMO overturns 14% of reviews
  // (33%) and finds a forward pass in 1.2% of handled tries (2%), so tries
  // that used to be ruled out stand and take their conversion draws; the
  // open-play held-up comes up less often (incidents.ts, its own dice, but
  // the field it moves is read by everything after); and TRY_BASE 0.0730 to
  // 0.0690 so the pooled rate stays at 6.5 a game. Quick bandcheck on this
  // tree: 49.1 points, 6.47 tries, 54.7% home, 1.7% draws, 5.9% blowouts.
  // Four of six move. The six before were:
  //   harlequins 11-41 northampton, bristol 35-31 leicester, gloucester 60-25 exeter,
  //   bath 48-17 newcastle, sale 38-55 saracens, bristol 19-21 harlequins
  //
  // REBASELINED for 1.9.21 (owner, 11 Dec 2026 10:41), for the AI's change
  // of plan during a match (match/aiadapt.ts): every AI coach now looks at
  // the game at the break, after a score against, at 56', 60' and 68', and
  // may chase, protect a lead, fix the breakdown or the set piece, or change
  // his defence. These six are all AI against AI, so they move where a coach
  // acted: two of six. With the 1.9.20 rule (AI_ADAPT.mode 'old') the six
  // are exactly the ones before, so nothing else moved. Quick bandcheck on
  // this tree: 49.0 points, 6.45 tries, 54.2% home, 1.9% draws, 5.4%
  // blowouts (the 1.9.20 rule on the same tree: 49.0, 6.46, 54.1%, 2.0%,
  // 5.9%). The six before were:
  //   harlequins 11-41 northampton, bristol 35-31 leicester, gloucester 56-25 exeter,
  //   bath 48-17 newcastle, sale 38-55 saracens, bristol 19-26 harlequins
  //
  // REBASELINED for 1.9.21 Stage 3 (10 Dec 2026), for Premiership DATA again:
  // 44 academy and squad men from second sources (additions.ts PREM_2627_B).
  // The world re-deals. Quick bandcheck passed on this tree: 49.3 points,
  // 6.51 tries, 54.9% home, 1.8% draws, 6.0% blowouts.
  // The six before were:
  //   bristol 34-24 gloucester, newcastle 7-19 northampton, sale 48-25 exeter,
  //   saracens 37-21 harlequins, bath 42-31 leicester, newcastle 24-26 bristol
  //
  // REBASELINED for 1.9.21 Stage 3 (10 Dec 2026), for URC DATA (batch 2):
  // 91 men from the URC's squad pages and profiles (additions.ts URC_2627)
  // and six men put back whom batch 1 had wrongly taken out because the
  // pages spell them differently. Quick bandcheck on this tree: 49.4 points,
  // 6.52 tries, 54.0% home, 1.7% draws, 6.3% blowouts. The six before were:
  //   exeter 31-41 bath, gloucester 12-37 saracens, northampton 35-16 newcastle,
  //   bristol 45-7 harlequins, sale 46-40 leicester, gloucester 36-30 exeter
  //
  // REBASELINED for 1.9.21 Stage 3 (10 Dec 2026), for URC DATA (batch 1):
  // 35 departures and moves from the URC's 2026/27 squad pages (verified.ts),
  // six stale hand-added rows out (additions.ts). The world re-deals.
  // bandcheck is run on the URC data with its additions (batch 2). The six
  // before this were:
  //   newcastle 17-23 northampton, sale 24-43 exeter, bristol 24-25 harlequins,
  //   bath 33-36 saracens, leicester 17-44 gloucester, sale 21-30 newcastle
  //
  // REBASELINED for 1.9.21 Stage 3 (10 Dec 2026), for Premiership DATA:
  // 45 men from premrugby.com's squad pages and the clubs' profiles
  // (additions.ts PREM_2627), four moves and four announced departures
  // (verified.ts). The world re-deals. Quick bandcheck passed on this data
  // with six more men in (49.3 points, 6.51 tries, 53.7% home, 1.8% draws,
  // 6.4% blowouts). The six before this were:
  //   exeter 24-20 bristol, gloucester 18-12 harlequins, northampton 32-10 newcastle,
  //   leicester 50-26 sale, saracens 21-33 bath, gloucester 12-40 exeter
  //
  // REBASELINED for 1.9.21 Stage 3 (10 Dec 2026), for NAMES: the generated
  // players' pools are four to six times wider (namepools.ts), a club's new
  // boys are kept off the surnames it already has (nations.ts regenName
  // avoid), and Japan League One's generated men under 25 are rated as young
  // pros (jl1.ts). The world draws different names, the uniqueness guard
  // redraws a different number of times, and the fixture list re-deals. No
  // engine change. bandcheck (quick, four worlds) passed on this tree.
  // The six before this were:
  //   northampton 39-18 bristol, leicester 24-37 gloucester, exeter 45-34 newcastle,
  //   sale 36-14 bath, saracens 36-15 harlequins, leicester 7-29 northampton
  //
  // The sixth moved again when this data met the match commit of the same
  // evening (bd7be68, decisions stir the match dice): 'leicester 14-33
  // northampton' on the data alone, 'leicester 7-29 northampton' with both.
  //
  // REBASELINED for 1.9.21 Stage 3 (10 Dec 2026), for squad DATA: the 2026-27
  // Top 14 from the LNR's own squad pages (additions.ts LNR_2627 and
  // LNR_2627_REGULARS, 177 first-team men; verified.ts, 78 departures and
  // moves and four older pins corrected), and one selection repair (selection.ts coverFrontRow: a sheet
  // short of front-row MEN no longer swaps a front-rower for a front-rower).
  // The world re-deals, so all six are different matches. bandcheck (quick,
  // four worlds) passed on this tree: 49.5 points, 6.51 tries, 54.7% home,
  // 1.8% draws, 5.9% blowouts. The six before this were:
  //   harlequins 35-20 newcastle, saracens 24-20 gloucester, sale 21-53 bath,
  //   northampton 60-10 bristol, exeter 14-32 leicester, saracens 21-29 harlequins
  //
  // REBASELINED A THIRD TIME for 1.9.19 (3 Dec 2026), for squad DATA again:
  // real players at the six Welsh clubs that had none (cymru.ts: Llandovery,
  // Cardiff Athletic, Aberavon, Carmarthen, Swansea Whites, North Wales), 144
  // men from the clubs' own pages. The day's engine changes (game time, match
  // marks, South African names, loans, the summer wage budget, the sale
  // letter) were all in when this probe last passed on the six below; the
  // squad data then moved it. The six before this were:
  //   northampton 16-13 saracens, newcastle 13-21 bath, leicester 32-26 bristol,
  //   harlequins 28-31 gloucester, sale 37-36 exeter, newcastle 17-43 northampton
  //
  // REBASELINED AGAIN for 1.9.19 (2 Dec 2026), for the WORLD, not the engine: the
  // Welsh Super Division (data/leagues/cymru.ts) puts ten clubs and their
  // players into the men's world, so every id after them moves and the
  // fixture list re-deals. All six are different matches. The later engine
  // changes (a national side's assistants, the form book, prize money, the
  // women's promotion) do not touch a men's Premier Division fixture: this
  // probe passed on the six below with all of them in, before the league.
  // The six before this were:
  //   northampton 36-19 harlequins, sale 16-12 gloucester, newcastle 36-19 saracens,
  //   bristol 57-10 leicester, exeter 19-68 bath, sale 12-29 northampton
  //
  // REBASELINED for 1.9.19 (2 Dec 2026), for squad DATA, not the engine:
  // thirteen real South Africans added from a player's list (additions.ts,
  // DISCORD_1919: six at Durban, three at Johannesburg, three at Cape Town,
  // one at Nevers). The world is dealt from the squads, so the fixture list
  // re-deals and all six are different matches. Shown, not assumed: with
  // every other 1.9.19 change in and additions.ts put back as it was, this
  // probe passed on the old six. That includes the one engine change, the AI
  // coaching baseline scaled by division (match/coaching.ts), which is x1.00
  // in every top flight and so does not touch a Premier Division fixture.
  // The six before this were:
  //   bristol 21-24 bath, harlequins 24-27 leicester, sale 31-23 northampton,
  //   saracens 44-3 newcastle, exeter 14-34 gloucester, harlequins 15-37 bristol
  //
  // REBASELINED ONCE for 1.9.16 (21 Nov 2026), for the world and for two
  // deliberate engine changes, all measured:
  //   DATA. Real 2026 national squads and caps laid over a new world
  //   (intl2026.ts), the men's and women's club audits (additions.ts, jl1.ts,
  //   verified.ts) and 33 senior free agents at the start (their own stream,
  //   but their ids move the fixture ids the kick-off hash reads). The world
  //   is dealt from the squads, so all six are different matches.
  //   BUST-UPS (incidents.ts): in a derby or grudge match one scuffle in five
  //   escalates, on its own random stream. Measured before it shipped on four
  //   worlds, 6,708 matches: points 49.95 to 50.03, yellows 1.45 unchanged.
  //   THE CAMP FLAG (season/internationals.ts): a man left out of the next
  //   squad is released from the last one, so about 14 players a season who
  //   were stuck unavailable play for their clubs again.
  // The goal-kick drawing and the challenge formations were shown to leave
  // this output byte for byte the same (run before and after, same six lines).
  // bandcheck on the finished branch, four worlds, every band holds:
  //   scoring is rugby-shaped 49.4 pts a game; tries hold their rate 6.47; home advantage is
  //   real and not decisive 54.5%; draws stay rare 1.5%; blowouts are the exception 6.8%
  // The six before this were:
  //   bristol 3-34 sale, newcastle 15-17 gloucester, northampton 46-24 exeter,
  //   saracens 36-12 bath, harlequins 12-33 leicester, newcastle 12-44 bristol
  //
  // REBASELINED again for 1.9.12 (12 Nov 2026), for squad DATA, not the
  // engine: Zach Mercer to Toulon, Albert Tuisue to Provence and James Venter
  // to Gloucester (verified.ts), and Gloucester's ratings and reputation
  // raised for a side that is top of the real 2026-27 table (prem_a.ts). The
  // world is dealt from the squads, so the fixture list itself re-deals: all
  // six are different matches now. No engine file changed; bandcheck holds.
  // The six before this were:
  //   sale 19-43 northampton, bath 52-7 saracens, leicester 24-22 exeter,
  //   newcastle 50-26 harlequins, gloucester 14-32 bristol, bath 15-20 sale
  //
  // REBASELINED for 1.9.12 (owner's stats scan, 10 Nov 2026: a side held
  // scoreless in 6% of league matches, and home sides winning 53%). Three
  // dials, no new draw: the trailing side's try chance lifts from 18 points
  // down and when still scoreless after tick 9 (tick.ts, under GARBAGE TIME),
  // TRY_BASE comes down 0.0815 -> 0.0730 to hand the same tries back, and
  // home advantage goes 1.06 -> 1.08 (HOME_EDGE, venue.ts). Five of six
  // re-deal (all but the 5th). bandcheck, four worlds, 9,336 league games,
  // before and after:
  //   pts 49.6 -> 49.2   tries 6.51 -> 6.42   home 53.6% -> 55.7%
  //   draws 1.9% -> 1.6%   blowouts 9.0% -> 6.5%   (every band holds)
  // and across 2,741 league games in three worlds, men's and women's:
  //   a side scoreless 5.4% -> 1.3%   held to five or fewer 13.1% -> 8.8%
  // (0.0745 and 1.09 were tried first: bandcheck held, but movesprobe's one
  // world read 6.61 tries against its 6.6, and home sat at 56.3 of 57.)
  // REBASELINED for 1.9.4 (owner: varied condition "with a real cost for
  // tired legs"). Condition after a match and the week's recovery carry a
  // per-player shift (condition.ts, a hash, not an rng draw), and the kick-off
  // tank's 50 floor is soft (setup.ts kickoffTank). Only the 6th, the first
  // of the six to run on a squad that has played, re-deals. bandcheck, four
  // worlds, 9,336 league games: 49.5 pts, 6.48 tries, 53.8% home, 1.6% draws,
  // 9.1% blowouts (every band holds); autopilotprobe passes (5.9 a season).
  // REBASELINED for 1.9.3 (owner, 19 Oct 2026: no head-injury story for a
  // real player). Only made-up players are led off for an HIA now, so in a
  // side of real men the check that used to happen does not, and two of the
  // six re-deal (the 3rd and 4th); a real player's concussion is a hamstring
  // of the same length, which moves no draw. bandcheck, four worlds, 9,336
  // league games, before (the 1.9.2 tree) and after:
  //   pts 49.3 -> 49.5   tries 6.45 -> 6.48   home 54.7% -> 54.4%
  //   draws 1.6% -> 2.0%   blowouts 7.9% -> 8.4%   (every band holds)
  // REBASELINED for round 3 of the 2026-27 squads (research of 19 Oct 2026).
  // Data, not mechanics: the Australian and Japanese moves, Pro D2's real men
  // and Doncaster's change the world build's draws, so the Premiership's
  // pairings fall differently and ALL SIX re-deal. (The real pitches, the
  // re-centred INJ_NORM and the two referees' dials, committed just before,
  // left these six as they were.) bandcheck, four worlds, 9,336 league games,
  // before (that tree) and after the squads:
  //   pts 49.5 -> 49.3   tries 6.50 -> 6.45   home 53.2% -> 54.7%
  //   draws 1.7% -> 1.6%   blowouts 8.3% -> 7.9%   (every band holds)
  // REBASELINED for the 2026-27 squads (research of 18 Oct 2026). A DATA
  // change, not a mechanical one: about two hundred relocations and GONE pins
  // and two hundred additions across the real leagues, the Championship,
  // National One and Pro D2 rebuilt to their real 2026-27 membership, the MRC
  // on real rosters, and the builder's new shirt minimum (newgame.ts
  // SHIRT_MIN) drawing fillers for the three clubs the window left short of
  // centres; and Josaia Raisuqe, who died in 2025, taken out of Montauban's
  // list (DECEASED, verified.ts). The world build consumes different rng draws, so the
  // Premiership's pairings fall differently and ALL SIX re-deal. No dial, no
  // rule, no rating changed. bandcheck, eight worlds, before (the 1.9.2 tree)
  // and after - 8,184 league games then 9,336 now, the extra clubs playing
  // more rounds:
  //   pts 49.9 -> 49.0   tries 6.52 -> 6.42   home 53.8% -> 53.3%
  //   draws 2.0% -> 1.6%   blowouts 8.2% -> 8.1%   (every band holds)
  // (measured after venue.ts RAW_MEAN was re-centred to 0.0778 for the new
  // world's shorter average trip; that re-centring left these six unchanged)
  // REBASELINED for 1.9.2 (owner feedback, 18 Oct 2026). FOUR of six moved,
  // none from a new draw on the shared stream:
  //   - fifteen referees where there were thirteen (Sara Cox and Aimee
  //     Barrett-Theron, on the column means), so refFor deals most fixtures
  //     a different man or woman with the whistle
  //   - ten energy back for everyone on the pitch at half-time, paid for by a
  //     1.09x drain so the eighty-minute average holds (energy.ts DRAIN_HT_K:
  //     27.42 before, 27.44 after, 1,401 fixtures of seed 4242)
  //   - the manager's team talks carry bigger stakes, most against a stronger
  //     side (teamtalk.ts); AI sides still hear no talk, so only his fixture
  //     can move for that reason
  // sale-bristol and newcastle-northampton held. bandcheck, four worlds,
  // 8,184 league games, before and after:
  //   pts 49.8 -> 49.9   tries 6.52 -> 6.52   home 53.8% -> 53.8%
  //   draws 2.0% -> 2.0%   blowouts 8.1% -> 8.2%   (every band holds)
  // REBASELINED for 1.9.0: the set piece is played and a man tires by his own
  // work (matchEngine.ts setPieceContest, roleDrain). Scrums and lineouts are
  // contested each tick on their own stream (incRng salt 0x5E7), so the main
  // dice are untouched; what moved is what they decide. The ball a set piece
  // gives scales the try chance (centred at parity: clean 1.012, scrappy 0.92,
  // stolen 0.88 for the feeder and 1.06 for the thief), the penalties the
  // scrum actually gave replace scrumEdge in the penalty window (1 + 0.35 x
  // won minus lost), and drain is per shirt with the front row paying for
  // every scrum, normalised so a side's average is the old 1.053 (packprobe:
  // 53.8 and 32.4 at full time against 54.3 and 32.5 on 1.8.17's engine).
  // FIVE of six moved; sale-bristol held. bandcheck, eight worlds, 8,136
  // league games, before and after:
  //   pts 49.7 -> 49.5   tries 6.49 -> 6.48   home 54.7% -> 53.7%
  //   draws 1.6% -> 2.1%   blowouts 8.6% -> 8.0%   (every band holds)
  // The commentary changes of 1.9.0 (said() memory, tryLine) moved nothing:
  // the try line's draw on the main dice is still taken.
  //
  // REBASELINED for tiredness weighing a little more again (1.8.17, owner
  // chose "Restore some fitness cost" so picking your own side is worth
  // points: autopilotprobe). A tired man keeps 0.78 + 0.22 x condition of his
  // craft (was 0.82 + 0.18) and starts a match three quarters of last week's
  // deficit down (was 0.45). No new draws. Exactly ONE result moved, and it
  // is the one it should be: exeter 40-17 saracens became exeter 19-23
  // saracens - the last fixture in the stream, played by a Saracens whose
  // condition the earlier fixtures here had already spent; the five with
  // fresh legs on both sides are unchanged. bandcheck over 8,136 games after:
  // 49.8 pts, 6.49 tries, 53.0% home, 1.9% draws, 8.8% blowouts, all inside
  // their bands.
  //
  // REBASELINED for the AI coaching baseline (the "make it tougher" round), and
  // exactly ONE of the six results moved: leicester 37-30 saracens became
  // leicester 16-48 saracens. That it is the LEICESTER fixture is the whole
  // point of the change rather than a coincidence - Leicester is the user club
  // in this stream, and the user club is now the only side on the field without
  // a coaching department until the manager builds one.
  //
  // WHY. scripts/stackprobe.ts measured the thing nobody had measured: a manager
  // using the whole toolbox won the league NINE TIMES OUT OF NINE from a
  // mid-table club, mean finishing position 1.00, on every seed. facLevel()
  // reads only the user's club and the backroom block was gated to the user's
  // side, so a full staff and level-5 facilities were worth 5-10% on every unit
  // against a world where no club could ever have any coaching at all.
  //
  // Now a professional club turns up with professional coaches: a flat baseline
  // with a light reputation tilt, deliberately not scaling hard with rep because
  // that would stratify the league. Measured after:
  //   stack     70.8pts pos 1.00  9/9 titles  ->  65.8pts pos 1.89  5/9 titles
  //   sheet     60.7pts pos 2.56  5/9         ->  56.6pts pos 3.11  3/9
  //   sleepwalk 44.2pts pos 5.44  1/9         ->  33.1pts pos 8.11  0/9
  //
  // FOUR-SEED BALANCE, in this commit as the rule requires (12345/777/4242/101):
  //   avg total pts 54.0 / 54.3 / 53.5 / 54.4   (was ~52.5-53.0)
  //   tries         6.3  / 6.3  / 6.2  / 6.4    (was ~5.9-6.3)
  //   home win      56%  / 55%  / 56%  / 55%    (was 55.2%) - UNMOVED
  //   draws         1.6% / 2.1% / 2.2% / 1.5%
  // Scores up about a point because every side that is not yours now attacks
  // and defends a few per cent better. Home advantage, which is the number that
  // says whether the competition itself is still healthy, did not move.
  // Rebaselined (leicester fixture ONLY): the absent-manager wave. The user's
  // day-one sheet is now named by the assistant through assistantJudgement,
  // and leicester is this world's user club, so that one scoreline moves; the
  // other five holding is the fuzz's blast radius demonstrated - AI clubs and
  // the shared rng stream untouched. Paired four-seed balance: 53.80 pts/game
  // on both trees, tries 6.3 both, home% and draws inside noise.
  //
  // Rebaselined before that: the bench economy (F4). Clubs now name a 5-3, 6-2 or 4-4 bench,
  // the closing quarter takes the shape the 23 was picked for once three
  // replacements are on, and a side forced to put a forward in a back's shirt
  // pays for it. All three are deliberate mechanical changes, so individual
  // results move.
  //
  // Balanced first, as always: the two alternative splits are mirror images, and
  // the cover charge had to be re-derived because the obvious-looking numbers
  // (attack 0.92, defence 0.96) cost the world 0.4 points a game. Neutrality
  // needs 0.55 * attackLoss == 0.7 * defenceLoss, because that is how the two
  // sides of the ratio are weighted. World scoring is 52.7 against a 52.8
  // baseline, tries and home advantage unmoved.
  //
  // Moved again by feedback 10C: five of the eight bench seats are now OPEN and
  // take whoever you put in them, so the engine reads the split the bench
  // ACTUALLY is rather than the one that was chosen. Verified across the world:
  // intent and reality agree on all 101 clubs (19 six-twos, 68 five-threes, 14
  // four-fours) and every bench covers the front row, so this closed a loophole
  // rather than changing the balance. 52.9 points a game against 52.8.
  //
  // Rebaselined by feedback 10G, the academy round. TWO deliberate changes to
  // world generation, neither of them in the match engine:
  //
  //   The academy is a 27-man squad rather than four named prospects, so newGame
  //   draws 27 players per club where it drew 4 - about 2,300 extra rng calls
  //   before the league draw is even made. That is why the FIXTURES here differ
  //   and not just the scores: the draw itself sees a different stream.
  //
  //   The senior filler now counts SENIOR positions when it looks for the thinnest
  //   shirt. Counting the whole squad meant 27 academy men made every position
  //   look three deep, so the fill spread at random instead of covering real gaps.
  //   Position choice gates a `rng() < 0.3` goal-kicker roll, so fixing it moves
  //   the stream again.
  //
  // Balance verified over four seeds before rebaselining, as always: 52.3 / 52.5 /
  // 52.6 / 52.9 points a game, 5.9-6.0 tries, 55-56% home, 2.2-2.4% draws, across
  // 11,110 league games each. The default seed sits 0.2 under the 52.5 band floor
  // and three of the four sit inside it, so that is seed spread, not a leak - and
  // reaching for a dial to buy back 0.2 points is how the balance gets broken.
  //
  // The A League has its own scoreline model and never enters this stream;
  // scripts/acadprobe.ts holds its distribution to the same band.
  //
  // REBASELINED for the 2025/26 Premiership squad merge. The whole stream depends
  // on who is in the ten Premiership squads, and this round rebuilt them from the
  // user's fact-checked guide: 151 men in, 80 out, and the fixture list itself
  // therefore falls differently. Nothing mechanical changed - no dial was touched
  // and the healthy band held at 52.4 points, 5.9 tries, 56% home, 2.1% draws.
  // A data change of this size cannot leave the fingerprint alone, and pretending
  // otherwise would mean keeping a baseline that no longer describes the game.
  // REBASELINED again, one round later, for the unique-name work. The name pools
  // went from twelve of each to thirty-six and regenName now retries against a
  // registry, so a generated player consumes a different number of rng draws than
  // he used to and every stream downstream of him shifts. Names only: no dial, no
  // rating, no rule. Band held at 52.7 points, 6.0 tries, 55% home, 2.4% draws.
  // NOT rebaselined in the full-audit round, and worth writing down why. That round
  // made two engine changes and this file did not move a digit, because neither of
  // them can reach this stream: the board's per-result swing is applied by
  // processWeekAndAdvance, which the fingerprint never calls, and the analyst payoff
  // needs state.matchPrep set, which it never sets. The two fixes were:
  //   - the board's per-result swing had no floor, so past 1.25 of reputation
  //     difference it changed sign: a big club LOST confidence for beating a
  //     minnow and a small one GAINED it for losing to a giant.
  //   - the analyst's read did nothing. matchPrep gave the same flat bonus
  //     whether the read was sound or nonsense, so a correctly-read weakness now
  //     pays a modest extra edge and a wrongly-read one still pays nothing.
  // Band held: 52.7 points, 6.0 tries, 55% home, 2.4% draws. A test that stays
  // still when you expected it to move is worth a second look, and this is what
  // the second look found.
  //
  // REBASELINED for F23, AI coaching philosophies. This is a deliberate
  // mechanical change: the 100 dugouts you are not sitting in no longer all
  // hold style 50, tempo 50, kicking 50, aggression 50. Each has a philosophy
  // that sets all four, so every side in this stream except Leicester (the user
  // club, whose dials stay yours) now plays to an instruction.
  //
  // ONE of the six results moved, which was worth checking rather than
  // accepting. The dials are genuinely in the stream: slam all eight
  // philosophies to the 0/100 extremes and four of the six results move. The
  // other five held at the real settings because a rugby score is coarse - a
  // few per cent on a unit rating often does not flip a discrete event.
  //
  // Mean-neutral, measured rather than argued. The eight philosophies are four
  // pairs that mirror exactly about 50 on all four dials, and which member of a
  // pair a club gets is decided by whether its squad leans to the pack compared
  // with the rest of the world (the world median, NOT zero - see philosophy.ts
  // for the 67%-pack-heavy measurement that made that necessary). Over nine
  // worlds of ten seasons each, about 100,000 league games a side:
  //   points  52.46 -> 52.54     tries   5.92 -> 5.93
  //   home    55.1% -> 55.2%     draws   2.33% -> 2.37%
  // Well inside the healthy band and inside seed-to-seed noise. The world-wide
  // dial averages come out at style 50.4, tempo 50.4, kicking 49.7,
  // aggression 50.1; scripts/philprobe.ts holds them there.
  //
  // REBASELINED again for F27, travel and altitude. Home advantage was one flat
  // number, 1.06, which said a coach up the M1 and a flight to the highveld cost
  // a visiting side exactly the same. It is now that number times a venue edge
  // built from distance, body-clock shift, altitude gap and climate gap.
  //
  // A REDISTRIBUTION, not an addition, and this is the second half of the trade:
  // all six fixtures in this stream are short English trips, so every one of them
  // gets a slightly SMALLER home advantage than before (edge about 0.996). One
  // result flipped. If travel had simply been added on top, these six would have
  // been untouched and every long trip in the world would have been made worse -
  // which is how a calibrated engine gets retuned by accident.
  //
  // The constant that makes it neutral was measured, and it was wrong in the file
  // before it was wired: RAW_MEAN read 0.1235 as an unwired guess against a true
  // world average of 0.0793 over 6,630 placeable club fixtures. Wiring the guess
  // would have set the mean edge to 0.9978 and taken home advantage down
  // everywhere. scripts/venueprobe.ts now holds the mean edge at 1.00000 and also
  // checks the engine reads it: over 3,240 simmed league fixtures the hardest
  // quarter of trips is won at home 57.5% of the time against 53.2% for the
  // easiest quarter.
  //
  // Five worlds of ten seasons, F23 and F27 together against the pre-F23 baseline
  // on the same five seeds:
  //   points 52.48 -> 52.44    tries 5.94 -> 5.94
  //   home   55.2% -> 55.0%    draws 2.30% -> 2.44%
  // Home-win share is printed to whole percentages by simtest, and the movement
  // was one seed of five reading 55 where it had read 56.
  // REBASELINED for audit 16D, four deliberate mechanical changes in one round:
  //
  //   - Sin-binned players leave the pitch pools for their ten minutes, so a
  //     man in the bin can no longer score, take a second card or pull an
  //     injury while he sits. Scorer and card picks draw from a smaller set
  //     whenever a yellow is live, which shifts the stream.
  //   - The penalty stream reads the game: a side's kickable-penalty concession
  //     is 0.115 scaled by its Physicality dial (up to a fifth either way) and
  //     by the referee's tackle tolerance (2 - ref.breakdown, panel mean
  //     exactly 1.0). It was a flat constant that made max aggression a free
  //     lunch - measured 1.57 / 2.17 / 2.48 penalty goals conceded per game at
  //     dial 0 / 50 / 100 after the change, against a flat 2.2 before.
  //   - units.kicking finally enters resolution, as a symmetric territory
  //     ratio (kicking/oppKicking)^0.10 on the possession ratio. The home and
  //     away factors are exact reciprocals, so the world mean cannot move.
  //     The Kicking dial, the exits' kicking halves, two roles, the kicking
  //     coach and the wind stop being placebos.
  //   - The last quarter opens up: from tick 15 the SHARED fatigue of both
  //     sides raises the try chance, funded by TRY_BASE 0.115 -> 0.108.
  //     Measured try timing went from dead flat (23.7% of tries after the
  //     hour) to a real arc (29.4%), matching professional rugby's ~30%.
  //
  // Bands verified across four seeds (12345 / 777 / 4242 / 9), 11,110 league
  // games each: 52.9 / 53.1 / 52.7 / 52.9 points, 6.0 tries everywhere, 55%
  // home on all four, draws 2.2-2.3%. All inside the healthy band.
  //
  // NOT rebaselined for 20C (AI defensive identities), and worth writing down
  // why, because movement was EXPECTED: every philosophy now sets defLine and
  // defWidth, and all six fixtures in this stream have a side off 50. Checked
  // rather than shrugged at: the dials are genuinely live (home defence in
  // fixture one reads 13.6493 against 13.6233 with the dials deleted), but a
  // fraction of a percent on a unit rating flips no discrete event in these
  // six - the same coarseness that held five of six through F23. Four seeds
  // read 53.2/54.3/53.4/54.1 points against 53.6/53.5/53.8/53.6 before, and
  // philprobe holds all SIX dial averages at 50.
  //
  // REBASELINED for 19C, pre-season friendly variety. The user's three
  // friendly opponents are now DRAWN from a hat (ten cross-league peers plus
  // the four best lower-tier sides) instead of computed as the closest club
  // by reputation - "its not all the same three" every career. That is three
  // extra rng() calls inside schedulePreseason, so everything downstream of
  // it in the newGame stream shifts. The fixture pairings in this stream are
  // drawn BEFORE pre-season and did not move; exactly one score did.
  // Balance is untouched by construction (no engine change; text-only edits
  // elsewhere in the round): four seeds at HEAD read 53.6/53.5/53.8/53.6
  // points against 53.8/55.3 on two of the same seeds before the change -
  // inside seed noise, and scripts/brevityprobe.ts holds the friendly rules.
  // Rebaselined: Bath's announced 2026/27 squad went into the data (round 24).
  // Three more authored men than before shift every rng draw the world builder
  // makes after Bath, so the schedule itself re-deals and all six results move,
  // fixture pairings included. Not an engine change: the four-seed band check
  // read 53.7-54.7 points against the historical 52.5-55.3, and disttest sits
  // at 54.0 points, 6.31 tries, 56% home, 1.6% draws.
  //
  // Rebaselined by the release audit's Pass 2, and this one is two deliberate
  // mechanical changes in the match engine:
  //
  //   KICKING PAYS FOR ITS TERRITORY. It was the only one of the six tactical
  //   dials with a gain and no cost - style gives up scrum, tempo gives up
  //   defence, aggression gives up penalties, and kicking gave up nothing - so
  //   kick-heavy was a free lunch worth eleven league points a season, measured.
  //   It now costs attack (0.035) and breakdown (0.02), which turns it into a
  //   trade: 2.54 points a match against the 4.0 free-lunch ceiling.
  //
  //   AGGRESSION READS THE REFEREE. Its gain and cost both grew (breakdown 0.06
  //   -> 0.09, penalties 0.20 -> 0.30, cards 0.006 -> 0.009) and the penalty
  //   price now scales with the whistle, so physicality is worth +2.67 points a
  //   match in front of a lenient referee and -1.63 in front of a fussy one.
  //   Before this it was worth nothing at all in any circumstance.
  //
  // Both are mean-neutral by construction and by measurement: f(50) is zero on
  // every term, philosophy.ts mirrors each dial pair about 50, and the panel's
  // tolerances mean exactly 1.0. Verified on FOUR seeds with the new
  // scripts/bandcheck.ts rather than on disttest's single world - 54.2 -> 54.4
  // points a game, 6.39 -> 6.41 tries, 1.9% -> 2.1% draws, 7.9% -> 7.4%
  // blowouts, home advantage 55.6% -> 53.7%. Every band still inside tolerance.
  //
  // Worth recording that only two of the six results below moved. The streams
  // stay aligned through four of them, which is what a small, symmetric change
  // to two unit multipliers should look like.
  // (splitprobe-era baseline kept in history: gloucester 46-24 exeter, bath
  // 27-37 sale, northampton 9-24 leicester, newcastle 9-14 saracens,
  // harlequins 41-22 bristol, sale 30-16 gloucester.)
  //
  // Rebaselined for Northampton's announced 2026/27 squad (the user's
  // screenshots of the club's own post): a DATA change, not a mechanical one,
  // but authored players and academy prospects change how many rng draws the
  // world build makes, so the league draw itself sees a different stream and
  // all six results (and their pairings) move - the same shape as the 10G
  // academy rebaseline above. Balance verified as the protocol demands, with
  // a PAIRED four-seed measurement on the same script at the old and new
  // data: 53.4 -> 53.6 points a game (seed spread 1.7 wide), tries 6.28 ->
  // 6.28, home 54% -> 54%, draws 2.0% -> 1.6%. The world did not move; the
  // stream did, which is exactly what a squad-list edit should do.
  // Rebaselined again for the 2026-27 Premiership transfer window. Same shape
  // as the Saints rebaseline above and the same protocol: a DATA change, not a
  // mechanical one, but 59 relocations, 22 departures and six additions change
  // how many rng draws the world build makes, so the league draw itself sees a
  // different stream and every fixture here moves. Balance verified PAIRED at
  // 14a8b95 and at the window, four seeds each: 53.53 -> 53.78 points a game,
  // tries 6.28 -> 6.30, home 53.8% -> 54.3%, draws 1.6% -> 2.0%. Every delta
  // sits inside the seed spread. The world did not move; the stream did.
  //
  // REBASELINED for the verified August 2026 window (v1.0.2). A data-only
  // change, but a big one: the user's transfer PDF was applied and then every
  // claim in it verified against confirmed sources - about sixty men moved,
  // arrived or left, so world generation consumes different rng draws and the
  // fixture pairings themselves fall differently (same as the 2026-27 window
  // rebaseline above). No dial, no rule, no engine change in the same commit.
  // scripts/bandcheck.ts held every band inside tolerance over four worlds on
  // the new data before this baseline was written down.
  //
  // REBASELINED for the namesake fix. The world builder had been keyed on the
  // bare lowercased name across all 101 clubs, so twenty-four REAL players
  // were dropped from every career - two different men called Alex Hughes, a
  // winger of 26 and a lock of 30, and only one of them made it onto a pitch.
  // The builder now splits them the way scripts/dataaudit.ts already did, on
  // name + shirt + age. Twenty-four more men in the world consume different
  // rng draws and the fixture pairings fall differently, so this stream moves.
  //
  // Not a mechanical change: no dial, no rule, no rating. bandcheck was run
  // first and held every band over four worlds - 6.27 tries, 54.3% home,
  // 2.2% draws, 6.5% blowouts.
  // Rebaselined for the 2026-27 window's second instalment (owner's v1.1.6
  // list): sixteen more real men enter the world by hand, eight listings
  // leave it (the new GONE pins - released and out-of-world moves), and the
  // Premiership's fixture pairings fall differently for it. The first three
  // scores hold; the back three re-deal.
  //
  // Not a mechanical change: no dial, no rule, no rating touched - the same
  // shape as the namesake rebaseline above, and dataaudit PASSED on the new
  // world (30 warnings, one fewer than before the window). All six re-deal.
  //
  // 1.6.3: roundRobin balances venues (schedule.ts), so the Premiership's
  // single-round pairings swap sides where the old parity flip had stacked
  // six home games on one club and nine on another. A mechanical change to
  // WHO IS AT HOME, not to the sim: bandcheck held every band on the pool
  // (53.4 pts, 6.24 tries, 54.5% home, 1.7% draws, 6.4% blowouts) before this
  // was rebaselined. Three of six re-deal with the venue; three hold exactly.
  //
  // 1.6.4: the United Provinces Championship plays eighteen rounds (the
  // shield format, schedule.ts), so the week's AI loop sims more URC games
  // with different pairings before it reaches the Premiership, and the one
  // seeded match that follows them in its week re-deals. Mechanical, not a
  // dial: bandcheck held every band on the pool (53.5 pts, 6.22 tries, 54.0%
  // home, 2.3% draws, 6.7% blowouts) before this line moved. Five hold exactly.
  // REBASELINED AGAIN for the v1.6.7 design round, and all six moved because
  // all four changes are mechanical and three of them draw on the shared rng:
  //
  //   ADVANTAGE. A kickable penalty now costs one draw before it is taken, and
  //   about an eighth of them never become a kick at all - the side scores
  //   under the arm, or the referee waves it away with ground made. Every draw
  //   after the first penalty of a match is therefore a different draw.
  //   INJURIES. The match roll went from 0.019 to 0.036 a side a tick and the
  //   short end of the table came down, so a different man breaks down in a
  //   different minute.
  //   GOAL KICKING. No extra draw, but the threshold each kick is compared
  //   against moved, so kicks that used to land now miss and the scoreboard
  //   diverges from there.
  //
  // The training-ground roll in season.ts is outside this stream: fingerprint
  // sims fixtures directly and never advances a week.
  // REBASELINED for v1.8.0, THE TERRITORY ROUND, and this one had to move:
  // the engine now spends a draw a tick deciding where the game is being
  // played, so every draw after the first tick of every match is a different
  // draw. TRY_BASE came down twice alongside it (0.108 to 0.096 to 0.088)
  // because field position multiplies a ratio that is then raised to 2.6, and
  // that convexity lifted the league from 50.6 points a game to 56.2 before
  // it was rebased. The league now measures 52.6, which is on the band.
  //
  // REBASELINED AGAIN for v1.8.4, the audit round, and four of the six moved.
  // Three deliberate mechanical changes, none of which spends a new draw - all
  // three move a threshold a roll is compared against:
  //
  //   TRY_BASE, 0.088 -> 0.0832. bandcheck had the league at 6.66 tries a
  //   game against a 6.0-6.6 band; it is 6.30 now.
  //   THE GARBAGE-TIME DAMP, from lead > 35 with a 0.3 floor to lead > 28
  //   with 0.26. blowprobe had two top clubs reaching 63 against a stated
  //   ceiling of 60; the worst is 59 now, and the median margin (15) and 90th
  //   percentile (31) did not move at all.
  //   A SECOND SHIRT for generated players (attributes.ts). That one draws
  //   from its OWN stream, deliberately, so it moves no attribute anywhere -
  //   but the bench builder reads `alt`, so benches are shaped differently and
  //   the men who come on are not always the same men.
  //
  // The board's extra table reviews (season.ts) are outside this stream for
  // the same reason the training-ground roll is: fingerprint sims fixtures
  // directly and never advances a week.
  //
  // REBASELINED for the TMO (owner, 25 Sep 2026: "we need to be able to
  // overturn a try if the tmo finds it ... there is randomness to whether its
  // a try or not"). All six move, deliberately: scoreTry now spends one draw
  // per try on whether it goes upstairs (16%) and a second, only then, on
  // whether it stands (a third are chalked off), so every draw after the first
  // try of every match is a different draw. About one try in eighteen is
  // disallowed.
  //
  // Alone, that took the league off the bottom of the band: bandcheck pooled
  // 48.0 pts and 6.06 tries against floors of 48 and 6.0. TRY_BASE went up to
  // put the season back where it was, 0.0832 -> 0.0895, the same lever and the
  // same reasoning as every rebase above: the mechanism at full strength, the
  // constant under it moved so the totals stay on the band. More tries are
  // scored and a few are taken away again.
  //
  // FOUR-SEED BALANCE (bandcheck, 3960 games pooled), before -> after:
  //   pts 49.4 -> 49.5   tries 6.30 -> 6.30   home 51.3% -> 52.8%
  //   draws 2.4% -> 1.5%   blowouts 4.6% -> 4.1%
  //
  // REBASELINED for the home crowd (matchEngine.homeCrowdLean): a big ground,
  // a derby or a knockout tilts who concedes the penalties by up to 7% toward
  // the home side. No draw is added; a threshold moves, so only a fixture
  // with a lean can change, and two did, both on the size of the crowd:
  // leicester-gloucester (Welford Road, a 25,849 ground) and harlequins-bristol
  // (14,800). Neither is a derby. The lean reads the counted gate, not the
  // capacity (pointsprobe caught a vast empty bowl leaning like a sell-out),
  // and these six did not move when that changed. bandcheck, pooled: home wins 52.8% ->
  // 54.6% (band 51-57), pts 49.5 -> 49.6, tries 6.30 -> 6.32.
  //
  // REBASELINED for the Major Rugby Competition (1.7.3): six American clubs
  // joined the world, and a world with more clubs in it is drawn differently
  // before the first ball is kicked (the squad, academy and fixture draws all
  // run over every club on the shared stream). NOTHING IN THE MATCH ENGINE
  // CHANGED - the diff touches data and registration only - so all six picks
  // moved at once, including which fixtures they are, which is what a changed
  // world looks like and not what an engine leak looks like (that moves scores
  // on the SAME fixtures). bandcheck, pooled over four seeds, before -> after:
  //   pts 49.5 -> 49.7   tries 6.30 -> 6.31   home 54.6% -> 54.5%
  //   draws 1.7% -> 1.8%   blowouts 4.7% -> 5.2% (4068 games; every band holds)
  //
  // REBASELINED for kicking styles and the two breakdown dials (1.7.3). The
  // user's side with no style and both dials at 50 plays the old game bit for
  // bit (kickbreakprobe proves it), but every AI philosophy now sets a kicking
  // style and a commit/contest pair, so the AI sides in this stream moved. The
  // SAME six fixtures, three scores changed, the other three held: the new
  // levers at work, not a leak. bandcheck, pooled over four seeds:
  //   pts 49.7 -> 50.2   tries 6.31 -> 6.40   home 54.5% -> 54.7%
  //   draws 1.8% -> 1.6%   blowouts 5.2% -> 5.0% (every band holds)
  //
  // REBASELINED for ageing (1.7.3, ageing.ts). Two things moved at once, both
  // deliberately. A man built into the world at 31 now carries the summers he
  // has lived (less pace, more craft), which changes every veteran's
  // attributes before a ball is kicked; and TRY_BASE went 0.0895 -> 0.0945,
  // because slower veteran backs and surer veteran tacklers score fewer tries.
  // Same six fixtures, four scores moved. bandcheck, pooled over four seeds:
  //   pts 50.2 -> 50.3   tries 6.40 -> 6.38   home 54.7% -> 53.7%
  //   draws 1.6% -> 1.9%   blowouts 5.0% -> 5.0% (every band holds)
  //
  // REBASELINED for 1.7.4. Three engine changes at once, all deliberate:
  // a penalty in a side's own half goes to touch instead of at the posts,
  // the penalty count leans toward the defending side's half (PEN_LEAN 1.7,
  // TRY_BASE 0.0945 -> 0.0930 to hold the totals), and a rare light moment
  // joins the atmosphere lines (one more draw on the stream). Every line now
  // also carries where the ball was (MatchEvent.fld), which draws nothing.
  // All six scores moved. bandcheck, pooled over four seeds:
  //   pts 50.3 -> 50.2   tries 6.38 -> 6.41   home 53.7% -> 52.6%
  //   draws 1.9% -> 1.6%   blowouts 5.0% -> 7.1% (every band holds)
  // REBASELINED for ONE MATCH ENGINE (1.8.0, scripts/detailprobe.ts). The
  // three WATCHED fixtures moved because commentary no longer draws from the
  // match's stream (LiveCtx.crng): the atmosphere lines and a missed kick's
  // line used to spend rng() only when somebody was watching, so a watched
  // match was a different match from the same fixture played silently (0 of
  // 120 alike). The silent ones read the same clock as a watched match now
  // (clockTo), so a sin bin runs from the minute the card is stamped in both;
  // fixture six is Saracens again, carrying fixture one's knocks and legs.
  // Fixtures four and five did not move, which is the stream staying put
  // where nothing touched it.
  // AND AGAIN, same release: no one attribute is a whole unit any more
  // (teamUnits: defence is tackling, positioning and work rate; breakdown is
  // rucking and strength; attack reads decisions and agility), each scaled
  // to the world's old mean so the level holds (bandcheck: 50.6 points, 6.47
  // tries over 4,068 games). Same rolls, different thresholds: two of six
  // moved, sale-bristol and harlequins-leicester.
  // and the scrum wins penalties (penWindow x scrumEdge, reciprocal): one
  // of six moved, exeter-gloucester. Bands after: 50.7 pts, 6.48 tries.
  // REBASELINED for kicks from hand and charge-downs (1.8.0). Every side now
  // kicks from hand, counted on a stream of their own that is seeded by one
  // new draw at kick-off, and one kick in forty is charged down (half of them
  // a try for the side that blocked it, the rest on rng like any other event);
  // the drop goal is struck only from their half and more often late in a
  // close game; TRY_BASE 0.0930 -> 0.0843 so the tries off blocked kicks
  // (about 0.4 a match) come out of the scoring roll rather than on top of
  // it. A new draw at kick-off moves everything after it, so all six moved. The
  // hundred-odd new commentary lines draw only from crng and moved nothing
  // (detailprobe 120/120). bandcheck, pooled over four seeds:
  //   pts 50.7 -> 51.0   tries 6.48 -> 6.52   home 51.7% -> 51.3%
  //   draws 2.1% -> 1.7%   blowouts 8.1% -> 8.4% (every band holds)
  // REBASELINED for the two-layer engine (1.8.0, E12). Under every tick,
  // each side's phase is now a contest between men (src/game/contest.ts):
  // a carrier, a tackler and a jackal, whose collision tilts the try and
  // penalty chances by a factor that averages exactly 1 across the world
  // (contestprobe). It draws four numbers per side per tick, always, so all
  // six moved. Same commit: the AI respect layers (E9) are read at kick-off,
  // the home edge 1.06 -> 1.07 (since undone, below) and TRY_BASE 0.0843 -> 0.0815, because the
  // contest's extra variance thinned home advantage below its band. bandcheck,
  // pooled over four seeds, against the numbers just above:
  //   pts 51.0 -> 50.5   tries 6.52 -> 6.40   home 51.3% -> 51.9%
  //   draws 1.7% -> 1.4%   blowouts 8.4% -> 8.4% (every band holds)
  // AND AGAIN, same night: the home edge now also leans on the contest (the
  // home side's carries x hfa, the away side's / hfa), because the home-blind
  // contest had thinned the travel effect (venueprobe, 36 worlds: the hardest
  // trips' gap over the easiest 1.8 -> 0.5 points; now 1.2). With the edge
  // carried there, hfa is back to 1.06. bandcheck: 50.6 pts, 6.45 tries,
  // 52.1% home, 1.6% draws, 8.0% blowouts. Five of six moved.
  // AND ONCE MORE (owner: "if a team is tired then they shouldn't score
  // more they should be easier to score against"): late in a match a tired
  // defence concedes up to 80% more (was 50%) and a tired attack scores up to
  // 30% less. No new draw; two of six moved on the new thresholds. bandcheck:
  // 49.4 pts, 6.29 tries, 52.5% home, 1.5% draws, 8.1% blowouts.
  // And the bench matters (owner: "subs should be important"): from the 56th
  // minute an empty tank keeps 60% of a side's strength, not 78%, so fresh
  // replacements pay (subvalueprobe: four changes +1.27 points over none).
  // One of six moved (harlequins-leicester). bandcheck: 49.7 pts, 6.30 tries,
  // 51.8% home, 1.5% draws, 8.6% blowouts.
  // REBASELINED for who is actually on the pitch (matchEngine fieldChanged).
  // Every side's units are now rebuilt when its personnel changes, so an AI
  // side's replacements, injury cover and HIA stand-ins reach its scrum and
  // its defence (they never did: only the manager's own changes rebuilt
  // anything), and a rebuild starts from a clean base, so a Test side no
  // longer stacks its coaching bonus once per change. The goal kicker is
  // whoever is out there (goalKicker), not a name fixed at kick-off, and an
  // AI side's change for tired legs is like for like. No new draw: the same
  // rolls meet different thresholds, and two of six moved, both after the
  // hour, which is when the benches go on. bandcheck, pooled over four seeds:
  //   pts 49.7 -> 49.6   tries 6.30 -> 6.31   home 51.7% -> 52.2%
  //   draws 1.5% -> 1.7%   blowouts 8.7% -> 8.9% (every band holds)
  // And the empty tank 0.6 -> 0.55 (LATE_FLOOR), because an AI replacement
  // now brings his own quality and the manager's bench had fallen to +0.43
  // points (subvalueprobe; +0.91 now). No new draw; one of six moved back
  // (harlequins-leicester). bandcheck: 49.1 pts, 6.24 tries, 52.7% home,
  // 1.6% draws, 8.8% blowouts.
  // 1.8.2, THE ATTACK AND DEFENCE STYLES (owner request, game/styles.ts):
  // FIVE of six moved, and WITHOUT a new draw on the stream (sale-bristol
  // held). Every club now plays one of five
  // attacks and one of five defences (the AI's from its coach's philosophy,
  // the manager's picked on the Tactics screen), and in every tick the two
  // sides' styles scale the try chance and the penalty window, a tick that
  // comes to nothing can end in a turnover or a metre of gain line, and a
  // kicking game walks the line upfield: the same rolls against different
  // thresholds, the turnover on a hash of the world, the fixture and the
  // tick. A side with no style (a Test side) plays exactly as before. The
  // world's try chance is normalised (styles.TRY_NORM) and the fit to a style
  // is read against the side's own profile (styleFitRel), so the styles move
  // who scores, not how much, and do not pay a strong side twice. bandcheck,
  // pooled over four seeds, before and after:
  //   pts 49.4 -> 49.9   tries 6.28 -> 6.34   home 51.5% -> 52.5%
  //   draws 2.0% -> 1.6%   blowouts 9.0% -> 8.9% (every band holds)
  // (the "before" is the pre-styles engine on its own tree; the release
  // branch merged in at the end reads 49.4 / 6.30 / 52.3% / 1.7% / 8.5%)
  // Home advantage read 51.2% to 53.5% over nine runs while the styles were
  // tuned (per-seed spread 2 to 6 points), against 51.5% before them.
  // Rebaselined (1.8.13), DATA not mechanics: player ratings held to the
  // owner's PHASE rankings (135 men raised, none lowered) and nine men added
  // to the files, Thomas du Toit and eight from the owner's verified club
  // database. The engine and its draws are untouched; three of the six
  // results move because the men in them are rated differently (Sale,
  // Bristol, Quins, Leicester, Newcastle and Northampton all carry raised
  // internationals). bandcheck, pooled over four seeds, main -> this data:
  //   pts 49.0 -> 49.0   tries 6.19 -> 6.20   home 52.8% -> 52.6%
  //   draws 1.5% -> 2.0%   blowouts 9.0% -> 8.6% (every band holds)
  // Rebaselined (1.8.14), MECHANICS, the owner's balance round after the
  // difficulty stress test, and no new draw on any stream: every change moves
  // a threshold or a multiplier the dice are compared against. Four of six
  // results move. What moved them: the room's doubts on the pitch for an
  // unknown at an elite club (authority.ts EXEC_BITE, Leicester is the user
  // here); tempo a trade both ways; condition costs less craft and starts a
  // fuller tank; every club recovers on the same clock; a fifth more knocks;
  // a style that does not fit the squad costs it; coaching levels at 1.3%;
  // a cup knockout squeezes the favourite harder. bandcheck, pooled over four
  // seeds, 1.8.13 -> this:
  //   pts 49.0 -> 48.9   tries 6.20 -> 6.14   home 52.6% -> 53.1%
  //   draws 2.0% -> 1.5%   blowouts 8.6% -> 8.3% (every band holds)
  // REBASELINED for THE AFTERNOON'S INCIDENTS (1.8.16, owner: "lets add all
  // the changes, its important each game feels different and authentic. We
  // need randomness amongst all the tactics"). Five of the six moved, and all
  // of them were always going to, because the first thing kick-off now does is
  // deal THE DAY: every unit of both sides a little up or down for this match
  // (a lineout that will not fire, a scrum on top), and the plan clicking or
  // stalling (exec). That changes every comparison of the afternoon.
  //
  // Mechanical, deliberately, and none of it on the shared stream: every
  // incident decides off its own small stream (incRng, seeded from kickSeed),
  // and what it then does runs on that stream too (withRng), so a match where
  // nothing happens has its dice where they were. What is new: the penalty
  // try and the professional foul, the intercept, held up and the goal-line
  // drop-out, free kicks and crooked throws, the TMO calling back foul play,
  // the referee reversing a penalty, the scuffle, the 50:22 and the kick out
  // on the full, the shot clock, the warm-up withdrawal, a hot afternoon's
  // legs, and the TMO's new reasons for a no-try (offside at the kick, a
  // blocker, offside at the lineout phases back). The old discipline roll
  // fires at CARD_SHARE (0.75) of its rate, since the new incidents give
  // cards of their own.
  //
  // bandcheck, eight worlds, 8,136 league games, before -> after:
  //   points 48.5 -> 49.9   tries 6.08 -> 6.39   home 52.6% -> 54.0%
  //   draws 1.6% -> 1.7%    blowouts 8.4% -> 9.1%       every band holds
  // (with MAN_DOWN at 0.10 a missing man, from 0.07: a yellow was worth 2.8
  // net points to the other side over its ten minutes and is now 3.2; these
  // six fixtures did not move with it)
  // scripts/incidentprobe.ts, 1,200 watched matches, per match after:
  //   yellows 0.96 -> 1.48, reds 0.04, penalty tries 0.17, intercept tries
  //   0.17, held up 0.41, free kicks 3.2, 50:22s 0.31, TMO foul play 0.27,
  //   scuffles 0.45, reversals 0.11, warm-up withdrawals 0.04.
  // The one result that held is sale 39-25 bristol.
  //
  // AND AGAIN, SAME ROUND, after the suite read the tactics gates:
  //   - the execution factor's spread narrowed from 0.28 to 0.15: at 0.28 the
  //     day's luck drowned the plan (tapplayprobe had the wrong play beating
  //     the right one, starveprobe had starving them not cut their tries)
  //   - the rematch lift halved to 0.01 (rematch.ts) and memoryloopprobe's
  //     two unit pairs measured on 1,440 matches, not 720
  //   - a second yellow is a red (Law 9, Regulation 17), no draw taken
  //   - the AI calls posts, corner or tap (owner: "they should also go to the
  //     corner"): 2.90 shots, 0.29 corners and 0.04 taps a match, read off
  //     the clock, the score, the distance and the packs, no draw of its own
  //   - garbage time steepens (power 1.4 on the lead past 28): a strong side
  //     strong every week ran the mismatch tail to 49 in 20,000 past 90; 23 now
  // bandcheck, eight worlds, 8,136 league games: points 49.8, tries 6.51,
  // home 53.8%, draws 1.8%, blowouts 9.0%, every band holds.
  // Four of six moved; sale-bristol and harlequins-leicester held.
  'harlequins 46-16 northampton',
  'bristol 44-34 leicester',
  'gloucester 37-17 exeter',
  'bath 29-7 newcastle',
  'sale 33-21 saracens',
  'bristol 52-31 harlequins',
]
// REBASELINED for 1.8.2 depth (claude/182-depth), FIVE of six moved, and
// WITHOUT a new draw on the shared stream: the match still takes the one draw
// the old weather roll took (and throws it away), so every dice lands where it
// did and only the thresholds they are compared against move. Why they move:
//   - the day is now the fixture's (conditions.ts), by a hash of where and
//     when it is played, so most fixtures get a different sky from before,
//     and a damp day exists where it did not
//   - a wet ball is turned over more, most for the handling styles, and wind
//     cuts a kicking game's territory (styles.ts WET_TURN, WIND_TERR)
//   - AI clubs pick between their coach's two styles with their league's lean
//     (LEAGUE_LEAN), and a pod side plays a pod shape (POD_FX)
//   - the injury roll's threshold carries the contact styles and the pitch
//     (injuryF, centred on the world), and an artificial pitch gives its home
//     side a small edge (ART_HOME)
//   - six secret habits (habits.ts), each centred on the world's average side
//   - a non-specialist in a specialist shirt, and Law 3's man off, where they occur
// bandcheck, pooled over four seeds, before and after:
//   pts 49.5 -> 49.9   tries 6.29 -> 6.36   home 53.0% -> 53.1%
//   draws 1.4% -> 1.8%   blowouts 9.1% -> 8.8% (every band holds)
// 1.8.1, the match engine and preparation round: ONE of six moved, and it is
// the LEICESTER fixture again, because leicester is this world's user club and
// a week nobody watches is now played the way a watched one is. The assistant
// makes the changes (simMatch sets assistantSubs), a standing 'ask' holds the
// kick to the end of the tick as a watched match does, and the testimonial
// and old-boy marks no longer depend on the commentary. Same commit: the
// analyst's read pays once, on the unit that goes after the soft spot; the
// leaked-prep penalty is live; the ruck term takes the referee at kick-off;
// the bench shape is read off the 23 that played; a failed maul concedes the
// penalty it says it does; safe routines no longer gain from misfiring. AI
// fixtures on the shared stream: untouched (five of six held). bandcheck,
// pooled over four seeds, before and after:
//   pts 49.5 -> 49.2   tries 6.30 -> 6.27   home 52.4% -> 52.9%
//   draws 1.6% -> 2.0%   blowouts 8.1% -> 8.4% (every band holds)
// v1.8.1 moved three of them once more, and this time WITHOUT spending a new
// draw: the training pitch now scales every side's breakdown and handling off
// its own estate, so the same rolls are compared against different thresholds.
// The home-surface term came out of the match injury roll in the same change,
// which is one draw whose threshold no longer moves at all.
// 1.8.1, THE ATTACKING MOVES (owner request #99, game/moves.ts): ONE of six
// moved, exeter-gloucester (was 20-3), and WITHOUT a new draw. Every AI club
// now calls a strike move off its lineout and its scrum and a phase-play
// shape, from its coach's philosophy, and a called move tilts the try chance
// and the penalty window in the ticks it runs in and moves the line after
// one that came to nothing: the same rolls against different thresholds.
// Which tick is launched from which set piece is a hash of the fixture, not a
// draw, and a try the move made takes the try-line pool's draw before naming
// the move, so a side with no calls plays exactly as before (movesprobe).
// bandcheck, pooled over four seeds, before and after:
//   pts 49.4 -> 49.6   tries 6.26 -> 6.30   home 53.2% -> 53.2%
//   draws 1.6% -> 1.8%   blowouts 8.0% -> 8.8% (every band holds)
// NOT rebaselined for the forward pass in the build-up (owner, 30 Sep 2026:
// "IF a try happens then the TMO should get involved with 90% ruled off"),
// and worth writing down why. Whether a try carries a forward pass, and
// whether the TMO rules it out, is a hash of the world, the fixture, the side,
// the minute and the try's number (matchEngine.scoreTry), never a draw, so
// only a match with a forward-pass try that is ruled out can move, and none of
// these six has one. scripts/fwdpassprobe.ts proves the rest: with the forward
// pass switched off, every match takes the same draws. It does lower the
// scoring, as a rule that takes tries away must. bandcheck, pooled over four
// seeds, before and after (FWD_PASS.rate 0.03, 0.2 reviews a match):
//   pts 49.8 -> 48.7   tries 6.32 -> 6.16   home 52.4% -> 53.3%
//   draws 1.4% -> 1.7%   blowouts 8.6% -> 7.9% (every band holds)
// NOT rebaselined for Law 3 (1.8.3), though all three of its fixes change
// results where they apply, because none of them applies in these six: no
// front-rower is carded, no sheet is short, no side is at thirteen. A carded
// front-rower with a trained man on the bench now brings him on and sends
// another man off (frontRowCardCover; a yellow is undone when the ten end,
// a red stands), the kick-off test counts players rather than positions (six
// in a 23, five in 19 to 22), and the random yellow keeps the penalty bin's
// floor of thirteen. No new draw anywhere: the same rolls, different men on
// the pitch. Per 1,000 matches between AI sides (scripts/frontrowcardprobe.ts
// has the probe): a front-rower is carded 205 times and the bench cover now
// comes on 199 times; the sides playing a contested scrum with a carded hole
// in the front row fall from 193 to 2.5; yellows shown to a side already at
// thirteen fall from 1.8 to 0; the player count bites on 1 sheet in 10,240
// over four seasons. Paired on the same 4,000 fixtures and seeds, before
// and after: pts 48.96 -> 48.95, tries 6.112 -> 6.110, home 60.5% -> 60.4%,
// draws 2.1% -> 2.1%, tries after the hour 26.48% -> 26.52%. bandcheck, whose
// worlds re-deal as soon as one match plays out differently, pooled over four
// seeds: pts 49.5 -> 49.2   tries 6.26 -> 6.21   home 53.3% -> 52.1%
//   draws 1.6% -> 1.2% (under the 1.4 floor)   blowouts 8.5% -> 9.2%
// and over twelve other seeds (11 to 22), the same check on both trees:
//   pts 49.0 -> 48.9   tries 6.20 -> 6.17   home 52.3% -> 52.4%
//   draws 1.8% -> 1.7%   blowouts 8.5% -> 8.1%
// NOT rebaselined for 1.8.3's tape (claude/183-tape), although it changes
// match outcomes, and worth writing down why. Two changes, both to the
// manager's playbook alone and neither a draw (armsrace.ts THE ANSWER, THE
// WEAR): a coach now reads how predictable the whole tape is, not the one
// call he saw most, so switching strikes match by match no longer beats
// splitting the ball between them; and the wear on a call left out fades
// with a half-life of six matches instead of waiting for the summer. Both
// read the manager's tape and his strike calls, and in this stream his
// fixture is the first he has played, with no strike called: no tape, no
// wear, and the same set-piece count it always had. The AI's wear is counted
// as it always was. So all six held, and bandcheck reads the same to the
// digit on both trees (its managers call no strikes either):
//   pts 49.5   tries 6.26   home 53.3%   draws 1.6%   blowouts 8.5%
// What it does to a manager who calls them is scripts/tapeprobe.ts, the
// strike's worth on its own ticks against an analyst coach, matches 4 to 15:
//   spam one -0.29% -> -0.29%   alternate two +1.77% -> +1.58%
//   mix 50/50 +1.02% -> +1.68%   mix 67/33 +0.72% -> +1.39%
//   rotate three +2.43% -> +2.59%   three pairs at 50/50 +1.94% -> +2.82%
// and a full season of each on four seeds moved the manager's league margin
// only inside its own noise (about two points a match either way).

const results = process.env.VITEST ? [] : fingerprint()
if (process.env.VITEST) {
  // imported by tests/fingerprint.test.ts: the test gives the verdict
} else if (EXPECTED[0] === '@@EXPECTED@@') {
  console.log('BASELINE (paste into EXPECTED):')
  for (const r of results) console.log(`  '${r}',`)
} else {
  let ok = true
  results.forEach((r, i) => {
    if (r !== EXPECTED[i]) { ok = false; console.log(`MISMATCH at ${i}: got '${r}', expected '${EXPECTED[i]}'`) }
  })
  console.log(ok ? 'FINGERPRINT PASSED: sim stream unchanged' : 'FINGERPRINT FAILED: the sim stream moved - deliberate mechanical change, or a leak?')
  if (!ok) process.exit(1)
}
