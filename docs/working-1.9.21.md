# Working notes: 1.9.21

Play version code 84. Follows 1.9.20 (code 83), uploaded to both stores on 4 Dec 2026.

## The report
Discord, 6 Dec 2026: "I'm currently sat on 1.8 mil in the bank, not transferring funds, and the board isn't letting me upgrade the training field or any other amenities within the club. This has only just started since the new update."

## What was found
- The rule in `requestFacility` (src/game/season/board.ts) has not changed since October. 1.9.20 did not touch it. The only board change in 1.9.19 and 1.9.20 is the wage request, whose refusal on confidence costs two points.
- The rule: confidence under 45 is a no. Above that the board carries 0% (under 58), 30% (58), 55% (70) or 70% (78) of the cost, and the club must hold 1.25 times its own share. At 1.8m and confidence under 58, anything over 1.44m is refused; a level 5 paddock is 2.0m.
- The trap: a refusal shuts the boardroom to every building request for eight weeks, and a request inside that window is `pressBoard`: the first halves the board's confidence, each one after takes a quarter of what is left. The Infrastructure screen showed none of it. The buttons looked as they did before the refusal.
- Not confirmed that this is the player's case: his refusal message and board confidence were asked for.

## What changed
- **Infrastructure screen.** While the door is shut a line reads "The board turned down your last building request. It will hear another in about N weeks." and the request buttons, the stand included, are disabled. The line is shown twice: in the stand card, and above the facility list, which is where the refusal is given. A building the chairman has granted keeps its button, because collecting a grant is not a request. Six languages.
- The engine rule is untouched: `pressBoard` still answers a request made inside the window, for any caller that is not this screen.
- Owner, 6 Dec: "Build 2 not 1". The other half offered (showing the board's share and the club's share before asking) was not built.

## Tests
- `scripts/doorshutui.mjs` (new, in the browser list): notice with the weeks left, every button off, a tap on one presses nobody, a granted building stays live, one week reads as one week, the door reopens after eight.

## Stage 1: match bugs (feedback 8 Dec)
A French player on Discord, 8 Dec 2026, playing Bayonne in the Top 14 on 1.9.20. Item 7 is a second player's report (Discord, 4 Dec). Commits 8ba2ea0, bd7be68, 483b7e2. 1.9.20 figures below were measured on a clean checkout of af4f8f9 with the new probes.

### 1. Champions Cup stats copy the Top 14 stats
- Report: "If LBB has scored 30 tries in the Top 14, you go into the Champions Cup stats and he has 30 there too."
- Cause: a man had one set of season figures (`Player.stats`), and every competition's boards (the Fixtures Stats tab, `seasonBoards` in leaders.ts, and the Tables screen leaders) read it, filtered only by which clubs are in the competition. The labels even said "all comps, this season". The Annual's league top scorers read the same totals.
- Changed: `src/game/match/compstats.ts` takes each man's figures as the first tick kicks off and again at the final whistle, and files the difference under the match's competition (`Player.cstats`, compact lists). So the competitions add up to the season by construction, and the forty places that write a figure did not need to change. The boards, the Tables leaders and the Annual's league scorers read the competition's own figures; the label is now "this competition, this season" (six languages). Player pages and squad lists still show the season total, which is the sum. A season already under way on 1.9.21: what a man had before his next match is filed under his league, and the cups count from there. Tests have no competition stats (Test tries were never on record); international boards were already empty.
- Tests: `tests/compstats1921.test.ts`: 20 weeks at Bayonne, every man's competitions add up to his season figure by figure; the Continental Shield board counts shield tries only; a man with 30 league and 4 cup tries shows 30, 4 and 34; an old save files the season so far under the league at the next match.

### 2. Top 14 bonus points
- Report: the Top 14 bonus points are wrong.
- Cause: `applyToTable` (season/tables.ts) used one rule everywhere: a bonus for four tries, and for a defeat by seven or fewer.
- Real rule (LNR, since 2014-15, checked on the 2023-24 Top 14 and Pro D2 season pages): win 4, draw 2, loss 0; one bonus for winning while scoring at least three more tries than the opponent; one for losing by five points or fewer. The brief said "at least 3 more tries"; the LNR wording requires the win as well, so that is what is built (a side three tries ahead nearly always wins anyway).
- Changed: `BONUS_RULES` in tables.ts, a rule per competition. top14 and prod2 take the LNR rule (Pro D2 verified as the same rule). Every other table keeps four tries and seven points. Not changed, for the owner: Super Rugby Pacific's real rule is also three tries more than the opponent (losing bonus seven or fewer, checked on the 2025 season page); the Pacific Championship (srp) still uses four tries. One line in `BONUS_RULES` switches it.
- Tests: `tests/bonus1921.test.ts`: the rule case by case, and 16 weeks of a Top 14 season with every row recomputed by hand from the results; the test also shows the old rule would give different bonus points on that season, and that the Premiership keeps its rule.

### 3. Results decided in advance
- Report: "if you make a change before, you already know who gets the yellow."
- Causes, two:
  - The engine plays a tick (four minutes) at a time and the ticker reads it out a line at a time, so a pause mid-tick left the rest of the tick played but unread. The squad sheet and the match panels read the engine, not the commentary: a man about to be carded already showed the card flag, was off the pitch on the sheet, and could not be taken off ("in the bin"). That is the "already know".
  - The dice ignored the manager. The manager's match is on `matchRng` (career, season, week) and the incidents (TMO, scuffles, cynical fouls, set piece) on streams seeded from `kickSeed` and the tick alone. A sub or a tactics change altered the units but met the very same rolls, so the card roll of a given minute came up the same either way.
- Changed:
  - Opening the squad sheet or the match panels now plays on to the stoppage first (store `toStoppage`): the lines already played are read out, so the sheet and the commentary are at the same minute and every change is made there. A man of his going down in those lines stops it at his injury, so the injury sheet opens as before.
  - `stirDice` (match/day.ts): every manager decision (the side, the dials and the talk before kick-off, a replacement, an undo, a shirt swap, his pick for an injured man, the half-time talk, the club dials in play) takes one draw from the stream, mixes it with what was decided, and reseeds both the main stream and the incident seed from that moment. Nothing already played moves.
  - Reloads, as the code intends: a match with no decision is the same match, and a reload replays the record (every decision against the tick it was made on) to the same dice, so reloading cannot reroll a card (noscumprobe, resumeprobe pass). Matches nobody manages are never stirred: the fingerprint did not move from this.
  - Limits: a Test's in-match plan changes are not in the record (that was already so) and so do not stir, or a reload would part from the match played. Before kick-off, any change of sheet or dials now gives a different afternoon; reloading an older backup and fiddling the bench is a reroll of a match not yet played. The owner may want to know.
- Tests: `scripts/decideprobe.ts` (new, match area). Six worlds, the same match with a different replacement at 24' in each of 36 branches. 1.9.20: the cards and scores after the change matched the unchanged match in 33 of 36 branches, and the cards came up in the same minutes in 17 of 18. 1.9.21: 0 of 36 and 0 of 30. Every branch shares the lines before the change, a reload of each branch replays it line for line, and the unchanged match twice is the same match.

### 4. Yellow cards don't take a player off
- Report: "When there's play going on you're always 15 even with a card."
- Cause: the engine already took a binned man off the pitch (`onPitch`) and charged the side 10% of its strength in open play (`numF`), but the scrum and the lineout never felt him (units keep his shirt on purpose), nothing said when he came back, and the highlight on the pitch always drew fifteen discs a side.
- Changed: each missing man takes 6% off his side's scrum shove and lineout (`SP_SHORT`, incidents.ts); "Ten minutes up: X is back on from the bin" when he returns (six languages); the highlight leaves a disc off per man in the bin or sent off (highlight/build.ts `offShirts`, `hiddenSlots`; if the choreography has the ball pass through his shirt, another man who never touches it stands down so the count is still right). The scoreboard already listed cards with minutes left (1.9.17), and the team sheet's card flags are now in step with the commentary (item 3). Red is permanent, as the game has decided since 16 Sep (RED-CARD-01); no 20-minute red.
- Tests: `scripts/cardsprobe.ts` (new, match area), 1,000 matches: a side scores 0.384 points a minute while the other side is a man short, 0.308 at even numbers (x1.25; 1.9.20 x1.23); every yellow before the hour has its return said (1,043 of 1,045, the other two end with the man injured or replaced). `tests/binpitch1921.test.ts`: who is off at a line, the discs left off.

### 5. Red cards never appear
- Report: there are no red cards.
- Measured on 1.9.20, 1,000 matches: 0.056 reds a match, 1.52 yellows. The TMO path (`tmoFoulTick`) sent off 5% of its reviews, the derby bust-up (1.9.16) rarely fires (0 in 1,000; it needs a derby or a grudge, a scuffle that escalates and a strict referee).
- Real figure: Top 14 2026-27, first 77 matches: 138 yellows, 8 reds and 6 twenty-minute reds (top14.lnr.fr/statistiques, 10 Dec 2026), so about 0.10 reds a match.
- Changed: a foul-play review by the TMO that is not mitigated is red 24% of the time (`TMO_RED`, from 5%). The same draw; only the verdict moves. The bust-up red is unchanged and stays rare (1 in 1,000).
- Result, 1,000 matches: 0.100 reds a match (TMO 59, from the discipline roll 28, second yellows 12, a fight 1), yellows 1.56. Bandcheck holds every band (49.7 points, 6.55 tries, 54.3% home, 1.8% draws).

### 6. Cards have no reason
- Report: "Sometimes there's no link to what's happening."
- Cause: the card from the discipline roll (tick.ts) was one line picked at random from six, one of them the bare "Yellow card: X to the bin for ten", and its red was always the bare "RED CARD! X is sent off!". Nothing before it said what he did. 1.9.20, 1,000 matches: 106 bare card lines, and 354 cards with no line saying what happened.
- Changed: `cardCause` (discipline.ts) writes what he did first, chosen to fit the man the roll picked and the afternoon (a back slapping a pass down, a forward killing the ball in a ruck, a high shot, a shoulder, a trip, a late hit; offside again only for a side already being penalised; for a red: head contact, a tip tackle, a stamp, a punch), then the card naming it. Words only, on the commentary's dice. Every other card already had its cause line (TMO review, cynical foul, scuffle, bust-up, repeated penalties after the warnings). 24 new lines, six languages; the French in rugby French (plaquage haut, plaquage cathédrale, en-avant volontaire, ballon tué dans le ruck).
- Tests: `scripts/cardsprobe.ts`: every card in 1,000 watched matches has the line that says what happened within the three lines before it, and no bare card line appears (0 and 0; 1.9.20: 354 and 106).

### 7. The match needle is misread and lags
- Report (Discord, 4 Dec): "sometimes you're 5% away from getting over the line ... somehow they are scoring a try against you ... quick turnovers and line breaks, maybe the needle gauge should show that and rapidly change."
- Cause: the needle drew `ctx.momo`, momentum eased once a tick (`momo * 0.62 + swing * 0.55`), read off the engine up to a tick ahead of the ticker, under a label that said possession and a title that said "Who has the ball". A turnover and a try at the other end inside four minutes never moved it.
- Changed: each commentary line carries the needle where it moved (`MatchEvent.mo`), and the needle reads the last line shown, so it moves with the commentary and never ahead. A try, a turnover, an interception and a line break put it over to that side at once (`snapMomo`, and a fast transition on that line); the easing at the end of the tick carries on from there. `ctx.momo` is read by nothing in the simulation, so no result moves. The label now reads "PENALTIES · POSSESSION · MOMENTUM" (the bar's caps style kept) and the title explains the bar, the needle and the mark (six languages). The engine does track where play is (`ctx.field`, written on every line as `fld`), so a small white mark under the bar shows it, home try line at the left.
- Tests: `tests/needle1921.test.ts`: on every turnover line the needle is at least 0.7 over to the side that won it, on every try line at least 0.9 to the scorers, and it still eases between. nightcontrast, contrastprobe, pressureprobe (the needle stays inside the bar), dramaprobe, motionprobe pass.

### Checks run
typecheck, lint, orphancheck, textlint, i18nprobe, keyprobe, langparity, commprobe; fingerprint unchanged by these commits (run on a clean checkout with only them; the fingerprint the other stage rebaselined includes them); bandcheck (quick), incidentprobe, frontrowcardprobe, journeyprobe, auditprobe, detailprobe, replayprobe, resumeprobe, noscumprobe, savedetprobe, reloaddetprobe; browser: subsprobe, telemetryui, reloadprobe, backprobe, tabletprobe, langprobe, ftprobe.

## Stage 3: data (feedback 8 Dec)

A French player on the Discord (8 Dec 2026, v1.9.20), with Bayonne and then UBB: the squads were years out of date ("Marchois, Muscarditz, Fajardo, Scholtz ... they're not even there any more", "Lesgourgues, he's at Biarritz now"), the youngsters all had the same names, the World Rugby ranking moved strangely ("France losing 2 matches but going up places"), and Fin Smith was a free agent at the start.

Existing saves: every change below applies to a new career. A 1.9.20 save loads as before and keeps the squads it was built with: the only migration that reads the league files injects a league a save does not have at all (save.ts), and the Top 14, Premiership and URC are in every save. Names drawn from now on in an old save (intakes, top-ups) come from the new pools; the rankings exchange applies from the next Test.

### 12. Squads audit: the Top 14

**Found.** The 2025-26 files plus the October research were still building men who had left: at Bayonne 11 of 40 (Marchois and Muscarditz at Agen, Scholtz, Fajardo and Béthune gone, Aprasidze at Angoulême, Mikautadze at Brive), at Lyon and Clermont barely 20 real men in the squad, the rest generated names. The first team of most clubs was missing a third of its regulars.

**Source.** Each club's 2026-2027 "Effectif & staff" page on the LNR site, read whole on 10 Dec 2026: https://top14.lnr.fr/club/<club>/effectif-staff for bayonne, toulouse, bordeaux-begles, la-rochelle, clermont, toulon, racing-92, paris (Stade Français), castres, lyon, montpellier, pau, perpignan, vannes (777 names with games played), and every Pro D2 club's page at https://prod2.lnr.fr/club/<club>/effectif-staff the same day (16 clubs, 798 names), so that a man missing from his club could be found again. Age and nationality are each new man's LNR player page (https://top14.lnr.fr/joueur/<id>); a front-rower's side and a back-rower's shirt are his all.rugby page, because LNR gives only "1ère ligne" and "3ème ligne". The source line is on every club's block in additions.ts, and each added row names its LNR page.

**What changed.**
- Departures and moves: 78 pinned in verified.ts (block "THE 2026-27 TOP 14"), 51 moves (to another Top 14 club, or to the Pro D2: Lesgourgues to Biarritz, Marchois and Muscarditz to Agen, Doubrère, Charcosset and Mikautadze to Brive, and so on) and 27 departures out of the world (not on any Top 14 or Pro D2 page: retired, released or abroad; Atonio, Dulin, Fajardo, Scholtz, Willemse among them). Four older pins corrected (Sanconnie to Racing 92, Jedrasiak to Nevers, Harry Plummer from the Blues to Clermont, Riccitelli from the Blues to Montpellier) and three hand-added rows taken out (Iribaren, Loustalot, Urdapilleta).
- Added: 177 men (additions.ts LNR_2627 and LNR_2627_REGULARS): every man on a club page with three or more Top 14 games by 10 Dec, plus capped internationals with fewer (Coleman, Gleeson, Uelese, J-L du Preez, Pedemonte). Rated like the rest of the files, relative to the club: the median of its non-international players, less 4 for 5 to 7 games, 7 for 3 or 4; 3 off at 21 and under, 6 on for a capped international.
- Kept as the same man under his playing name: Manu Tuilagi (Etuale Manusamoa), Tolu Latu, Brian Alainu'uese (Komiti Junior), Taniela Tupou (Daniel), Jonny Gray, AJ Lam, Billy Vunipola, Theo McFarland, Dave Cherry, Tomasi Maka.
- Counts in the built world: Bayonne 36 real seniors (all 35 matched to the page), Toulouse 44 of 44, Pau 44 of 44, Lyon 42 (was 21), Clermont 38 (was 22).
- Selection (src/game/match/selection.ts coverFrontRow): the new world showed a club with five fit front-rowers for six places and an academy prop at home: the repair swapped a front-rower's bench seat for another front-rower and stayed short. It now takes a seat that is not a front-rower's when the shortfall is in men, not in a position. frontrowsquadprobe was red on this data without it.

**Spot checks against the clubs' own sites** (five a club, three who should be there and two who should not; read 10 Dec 2026 through a research agent):
- Agree on all five: Clermont (asm-rugby.com/equipe/effectif), Racing 92 (racing92.fr/racingmen), Stade Français (stade.fr), Lyon (lourugby.fr/effectif), Montpellier (montpellier-rugby.com), Pau (section-paloise.com/effectif), Perpignan (usap.fr).
- Bordeaux-Bègles (ubbrugby.com): four agree; Zaccharie Affane is still on the club's page and on Brive's LNR page with no game. Left at Brive (LNR registration), recorded here as unresolved.
- Castres (castres-olympique.com): Cope agrees and both departures agree; Gurtskaia and Tuqovu, on the LNR page with five and more games, are not on the club page. Kept (LNR).
- Vannes (rugbyclubvannes.bzh): four agree; Joe Edwards (8 games on the LNR page) is not on the club page. Kept.
- Toulon (rctoulon.com): the page read as all five absent, including three with games on the LNR page; not readable. Not counted.
- Bayonne, Toulouse, La Rochelle: no readable squad page on the club site. The LNR page is the only source.

**Checks.** scripts/squad2627probe.ts (new engine probe): for every Top 14 club five or more men who must be there and the departures who must not, the reported men at Biarritz, Agen and Brive, and every Top 14 club at 30 real seniors or more. dataaudit passed (no player at two clubs, no addition duplicating a file listing, 25 real-cover gaps of a budget of 43), namedup, genprobe, intlaudit, squadshapeprobe, frontrowsquadprobe, genderprobe (women's data untouched), orphancheck. Fingerprint rebaselined for the data (scripts/fingerprint.ts says why), quick bandcheck passed: 49.5 points, 6.51 tries, 54.7% home, 1.8% draws, 5.9% blowouts. Then once more for this data meeting the match commit bd7be68 of the same evening (one of six moved).

### 13. Youth player names repeat

**Found.** regenName (src/game/nations.ts) drew a French boy from 36 first names and 36 surnames, so in a new world each French surname was worn by about 25 youngsters. Measured before: 500 French names had the busiest surname 14 times and the busiest first name 23 times; eleven lists of 45 held 133 repeated surnames; French clubs' youngsters shared a surname with a team-mate 228 times. Nationality was never the problem: every intake, top-up and academy boy takes the club's country (810 of 810 at French clubs, before and after). The Japanese names came from elsewhere: Japan League One's squads are generated (jl1.ts) and a generated man was rated on his club's reputation alone, so a 20-year-old at the Wild Knights came out at 84 with a potential to match. 33 of the world's 100 best youngsters by potential were these men.

**What changed.**
- src/game/namepools.ts (new): extra first names and surnames for every union the game generates (France with Basque, Gascon, Béarnais and Catalan names for the south-west, England, Ireland, Scotland, Wales, Italy, South Africa in English, Afrikaans and Nguni, Georgia, Fiji, Samoa, Tonga, Argentina, Japan, New Zealand, Australia, USA) and women's first names. France has about 250 surnames now, against 36. A women's name that is also a men's name for the same union is dropped, as the WF note requires.
- regenName takes the club's surnames (clubSurnames) and redraws a boy who would share one, at the intake, the AI intake, the squad top-up, the academy fill, the replacement regen and the new-world academy.
- jl1.ts: a generated man under 25 loses four points a year under 25, and the Japanese name lists there are twice as long.

**After** (scripts/regenprobe.ts, new): 500 French names for one club in eleven intakes of 45: 199 surnames (busiest 5 times), 112 first names (busiest 12), no surname twice in one intake, no full name twice; 0 shared surnames among any club's generated youngsters in a new world (real brothers planted from prospects.ts aside); French clubs' youngsters 100% French; Japanese among the best 100 youngsters by potential: 13 (6 and 4 on two other seeds), from 33; 200 French women's names use no men's first name. namedup (no generated man wears a real name), genderprobe and dataaudit passed. Fingerprint rebaselined (names only, no engine change), quick bandcheck passed: 49.6 points, 6.55 tries, 54.5% home, 2.0% draws, 6.4% blowouts.

### 14. World Rugby rankings

**Found.** natrank.ts already had World Rugby's exchange: the rating gap capped at 10, a core change of 1 minus a tenth of the gap for a win, a draw moving a tenth of the gap, x1.5 for a win by more than 15, x2 for every World Cup match (the brief has those two the other way round; World Rugby's own page and its worked example say 1.5 for the margin and double for the World Cup), zero-sum. One thing differed: the home side was treated as three points better everywhere but the World Championship. World Rugby removed the home weighting from 1 July 2026: "where a match is played (home, away, or neutral venue) now has no relevance on the rating points exchanged" (lassen.co.nz/pagmisc.php; RugbyPass, "Major change introduced to world rankings in time for Nations Championship", June 2026). The game's first season is 2026-27.

**What changed.** rankExchange (natrank.ts) is a pure function with no home allowance (HOME_EDGE = 0); updateNatRank uses it, with its 40 to 100 bounds as before.

**Tested** (tests/natrank.test.ts):
- World Rugby's worked example, Wales 76.92 v Scotland 76.36 in Cardiff, 23-10, under the old rule: 0.64 exchanged (0.96 for a 30-10 win), as published (world.rugby/rankings/explanation; ultimaterugby.com's copy has the worked numbers).
- The weekend of 13-15 Nov 2026 from the official rankings API (api.wr-rims-prod.pulselive.com/rugby/v3/rankings/mru?date=2026-11-16, points before and after) and its match feed: France 21-19 South Africa, Italy 14-19 Argentina, Georgia 55-31 Tonga, Hong Kong 17-38 Canada, Wales 35-28 New Zealand, Portugal 5-36 Samoa, Zimbabwe 15-20 Uruguay, Spain 20-25 Chile, Romania 24-53 USA, England 78-15 Japan, Ireland 43-15 Fiji, Scotland 15-12 Australia. Replayed from the official points before, all 24 sides land on the official points after, to 0.01. With the old three points France's home win would have been worth 1.26, not the 1.56 World Rugby gave.
- A loss never gains, a win never loses, and the sum is zero.

**The player's case.** Not a bug. A loss can only cost points (or nothing: a defeat by a side ten or more points better costs 0), so a side climbs after losing only when sides above it drop below it, and the Rankings screen's arrows compare with the table published up to four weeks earlier (rankprobe), so they add up a month of everyone's results. The test builds it: France lose narrowly at home to South Africa and away to New Zealand and fall 0.97, while Ireland and England lose at home to Italy and Wales and give away 2 each; France go from fourth to second having lost twice. With the old home allowance a home defeat cost more, which made the effect rarer and harder to read; it is the same system World Rugby runs.

### 12 (continued). The Premiership

**Source.** premrugby.com/clubs/<club>/squad for all ten clubs, read 10 Dec 2026 (bath-rugby, bristol-bears, exeter-chiefs, gloucester-rugby, harlequins, leicester-tigers, newcastle-redbulls, northampton-saints, sale-sharks, saracens), and the clubs' own player profiles for the men added.

**Found.** The page lists each man by initial and surname and stops at 42 (eight of ten clubs show exactly 42). The clubs' own sites still list men it leaves out: Gloucester's "Cherry Whites confirm 2026/27 playing squad" has Ford-Robinson, Will Joseph and Hathaway; Northampton's and Leicester's player pages have Langdon, Iyogun, Clare, Ilione and Dan Kelly. So absence from the page was not taken as a departure. The Premiership had already had the 2026-27 window applied (verified.ts, earlier rounds), and 10 Dec agreed with it on the big names: Furbank at Harlequins, Fin Smith at Northampton.

**What changed.**
- Moves: Joseph Dweba to Exeter (both old listings), Richie Asiata from the Reds to Leicester (leicestertigers.com signing story), Carwyn Tuipulotu from the Scarlets to Exeter, James Lang from Edinburgh (pinned gone in October) to Harlequins.
- Departures announced by club or union: Greg Peterson (retired), Ollie Hoskins (retired), Kapeli Pifeleti (Saracens: "departs"), Tom Ellis (Sale's departures list).
- Added: 45 men (additions.ts PREM_2627) whose club profile (or all.rugby) gave a full name, an age or date of birth and a country, most of them academy graduates now in the senior squad. Not added, for want of a stated country or age: most of Gloucester's, Bristol's and Saracens' young men and Newcastle's (whose profiles say only "United Kingdom"); they stay generated. Six Northampton names on the page (Ainsworth-Cave, Scola, Ulcoq, Lumley, Pater, Weimann) are already in the game as Northampton academy names (prospects.ts) and were not added twice (namedup caught it). Franco Molina is on Newcastle's page and in additions.ts at the Force from an earlier round: the sources disagree and he is left where he was.
- Fin Smith: at Northampton in every new world tried (six seeds, six clubs) and still there after six weeks; real life agrees (Northampton's page; rugbydatabase has him playing for them on 24 Oct 2026). The report was not reproduced on 1.9.21 data. What can free a man like him: a world-build contract runs one to three seasons, and at the summer rollover an AI club renews an expiring man on a coin flip (rollover/contracts.ts, rng < 0.5, less for a dear man at a club that cannot pay). That is the free-agent rule Stage 2 owns; flagged to it here, not changed by Stage 3.

**Spot checks.** The added men are each from their club's own profile page (URL on every row). squad2627probe now also holds five a club for eight Premiership clubs (Fin Smith, Mitchell and Pollock at Northampton; Furbank, Marcus Smith and Lang at Harlequins; Dweba and Slade at Exeter; Asiata at Leicester; Hoskins, Pifeleti, Ellis and Peterson gone).

**Checks.** dataaudit, squad2627probe, namedup passed on the committed tree; frontrowsquadprobe, squadshapeprobe and a quick bandcheck (49.3 points, 6.51 tries, 53.7% home, 1.8% draws, 6.4% blowouts) passed on it with the six Northampton duplicates still in. Fingerprint rebaselined for this data.

### 12 (continued). The URC: not done

Not started in this stage: the Top 14 and its 30 club pages, the names and the rankings took the time. The method is ready to repeat (read each club's squad page through the research agent, compare by name, find leavers on every other page, then pins and additions), and the URC's 2026-27 window from October (verified.ts, research of 18 Oct 2026) stays as it was. Pro D2 was done only where a Top 14 man landed (51 moves include Pro D2 clubs).

### Files and commits (Stage 3)
- 6de73e8 and 28a511c: the Top 14 (src/data/additions.ts, src/data/verified.ts, src/game/match/selection.ts one hunk, scripts/squad2627probe.ts new, scripts/fingerprint.ts).
- 92348f4: names (src/game/namepools.ts new, nations.ts, data/leagues/jl1.ts, academy.ts, rollover/ageing.ts, rollover/squads.ts, rollover/intake.ts and newgame.ts one line each, scripts/regenprobe.ts new, scripts/fingerprint.ts).
- ebc45bd: rankings (src/game/natrank.ts, tests/natrank.test.ts new).
- 3d8628e: tests/dec3feedback.test.ts, the South African names test (see below).
- The Premiership and these notes: the last Stage 3 commit.

### A unit test the names change broke (reported by Stage 1)
tests/dec3feedback.test.ts, "never pairs an Afrikaans first name with a Nguni or Sotho surname", failed on "Siyabonga Zwane". The game was right: Zwane is one of the Nguni surnames namepools.ts added, and regenName drew it for a Nguni first name. The test kept its own copy of the 1.9.19 surname list; it now adds KIN_MORE_RSA.last to it. The assertion is unchanged, so the test was stale rather than weakened.

### Not run
The full Gate (engine probes in eight shards, the browser harnesses). Run here on each committed tree: type check, orphancheck, textlint, dataaudit, namedup, genprobe, intlaudit, squadshapeprobe, frontrowsquadprobe, genderprobe, squad2627probe, regenprobe, rankprobe, quick bandcheck, fingerprint, and the unit tests migrate, determinism, fingerprint, openlist, career, gloucester2627, cymru, intl1916, intlstart, natrank, natwin, natera. A full `npm test` was started and stopped by the 30-minute limit on two shared cores.

### 12 (continued). The URC (done after the notes above; this replaces "The URC: not done")

**Source.** The URC match centre's 2026/27 squad page for each of the 16 clubs, https://stats.unitedrugby.com/clubs/<club>/players (benetton, connacht, edinburgh, glasgow-warriors, leinster, munster, ulster, zebre-parma, vodacom-bulls, cardiff-rugby, dragons-rfc, lions, ospreys, scarlets, hollywoodbets-sharks, dhl-stormers), read 10 Dec 2026: 47 to 64 names a club, the academy men registered with the squad included, so unlike the Premiership's pages an absence means something. Each new man's details are his URC profile (birthday, birth country, this season's carries and tackles); a prop's side is all.rugby's.

**What changed.**
- Batch 1 (7617504): 8 moves between URC clubs (Mbonambi to the Stormers, Matanzima and Hartzenberg to the Sharks, Sithole to the Bulls, Nott to Cardiff, Blacker to the Scarlets, Efan Daniel to the Ospreys, O'Conor to Edinburgh) and departures for men on no URC page (Owen Lane, Kirby Myhill, Billy Burns, Max Nagy, Jannes Kirsten, Leon Brown, Santiago Cordero, Andrew Warwick, Aidan Morgan and others; Atuanya's old plain pin turned to gone). Six old hand-added rows taken out.
- Batch 2 (e56a724): 91 men added (additions.ts URC_2627), each with a birthday and a birth country on his URC profile and ten or more carries and tackles this season. Batch 1 had wrongly taken out six men the pages spell differently (Dave McCann, Michael Lowry, Bautista Stavile Bravin, Jacopo Botturi, Rodrigo Martinez Manzano, Manu Tshituka): all six put back.
- Kept where two sources disagree: Menoncello (Toulouse's LNR page and Benetton's URC page), Whitcombe and Dan Kelly (Leicester's profiles and Edinburgh's and Munster's pages), Henry Walker (Northampton and Ulster), Ben White (Toulon and Edinburgh), Franco Molina (Newcastle and the Force). The 1.9.19 player-supplied Sharks and Lions men (Siyaya, Bester, Mnebelele, Felix) are on the URC pages under their own spellings and stay.
- Not added: men with no birth country or no game this season, Ross Moriarty (the profile gives England, his birth country; he is capped by Wales, and the rule is one country from the source, not a guess), and stale listings: Ma'a Nonu (born 1982) on the Sharks' page and Hyron Andrews, who died in October (DECEASED in verified.ts), on the Lions'. Welsh academy men on a URC page and already in a Super Rygbi squad (dual registration) stay at their Super Rygbi club.
- nat is the birth country the URC profile gives. For a few men that is not the Test country they may choose (Connacht's Sean O'Brien and Leinster's Niall Smyth were born in the USA, Caspar Gabriel in Austria); recorded as given.
- scripts/namedup.ts: the namesake budget 30 to 31, for two real Sean O'Briens (Munster's centre, Connacht's flanker).

**Spot checks.** squad2627probe holds eight URC clubs: the moved men at their new clubs, Kolisi, Etzebeth, Stockdale, Lowry and McCann, Flannery, Beirne, Crowley and Casey where the pages put them, and Lane, Myhill, Burns, Nagy, Kirsten, Warwick and Morgan gone.

**Checks.** On the committed tree: dataaudit, namedup, squad2627probe, frontrowsquadprobe, squadshapeprobe, genprobe, intlaudit, orphancheck, type check; quick bandcheck 49.4 points, 6.52 tries, 54.0% home, 1.7% draws, 6.3% blowouts; fingerprint rebaselined after each batch.

### 12 (continued). The Premiership gaps, from second sources

The men on premrugby.com's pages whose club profile gave no country or age were looked up on their EPCR player page (epcrugby.com, which gives birthday and country) or all.rugby, checking it was the same man at the same club. 44 added (additions.ts PREM_2627_B): Bristol 16, Gloucester 14, Saracens 10, Bath 3, Exeter 1. Left out: where the two sources disagreed (Harrison Bellamy's and Max Knight's birthdays, Charlie Poynton's country), where no birthday was found (Newcastle's young men, Harlequins' Staples, Streeter and Elliot Williams), where a prop's side was not given (Claudius Wheeler, Ciaran Knight), and Sonny Goode, already a Northampton academy name. namedup's budget 31 to 32 for two real Harry Taylors (Gloucester's flanker, the Cornish Pirates' prop). Checks on the committed tree: dataaudit, namedup, squad2627probe, frontrowsquadprobe, fingerprint (rebaselined), quick bandcheck 49.3 points, 6.51 tries, 54.9% home, 1.8% draws, 6.0% blowouts.

### Stage 3 totals
- Top 14: 177 added, 78 pinned (51 moves, 27 out), 4 older pins corrected, 3 rows out.
- Premiership: 89 added (45 + 44), 4 moves, 4 announced departures.
- URC: 91 added, 8 moves, about 25 out; six wrongly removed men put back in the same evening.
- Later commits: 7617504 and e56a724 (URC), and the commit carrying these lines (Premiership second sources and the notes).

## Stage 2: balance (feedback 8 Dec)

The report: a Bayonne player on 1.9.20 found the game too easy once he had the right tactic (Vannes 57-3, wins away at Connacht, Clermont and Joburg, one loss); an in-game report showed 29-0-11 and the title in season one. A second report (coordinator, 10 Dec) showed the other end: a title in season one, then 4th, then board 26 and fans 30 by season four. So the aim was season one a little harder, and seasons two to four no harder. 1.9.20 is how the owner wants the game to play: everything here is a tune, and every change has a probe.

### 7. The AI did not adapt
**Cause.** The analyst coach (oppcoach.ts) read the manager's dials and moved the opposition's dials a shade, which nobody could feel, and no AI coach ever changed his defence. The styles' matchup (styles.ts MATCHUP) is where a habit pays: width is two steps up against the choke tackle, and the French league plays the choke and man-to-man most weeks. A manager who found width in France found it against nearly every side for a season.
**Change.** `counterStyle`: once the manager has played the same attack for more than eight club matches this season, winning at least half, a share of coaches (10% more each match after that) set their defence for that match against it: an analyst or reactive coach picks the best of the five, a stubborn one only after losing to him last time, and only from his own two. A countering side's defence is 3% sharper for the day. The plan is set for one match and taken off after, and the pre-match report and the preview say it in words in six languages ("They have studied your recent wins and changed their defence: the drift to stop the wide game."). `styleStaleness`: an attack played more than five club matches in a row loses 0.5% of the attack a match, to 3% at most. A change of attack clears both at once, and after the coordinator's note on the swing the habit is counted per season only (`atkRun.season`): a new season starts every count at nothing, so a manager who cruised is not a marked man the next year.
**Tests.** `scripts/adaptprobe.ts` (new, LONG): thirty matches, the second fifteen the same fixtures and dice as the first, each played twelve times with the league's reading on and off. Final run on the shared tree: Toulouse with a fixed attack 72.8% in the first fifteen, 68.3% in the second (unread: 75.0% both); a varied attack 72.2% both halves, with every score identical on and off. Bayonne, a mid club that wins under half, is only touched by staleness: 42.2% then 40.6% (unread 42.8%).
**Four seasons** (`scripts/seasonswing.ts`, a reporter: best available XV every week, every contract renewed, width and drift all career; three seeds; before is the 1.9.20 tree, after is this build before the contract change in item 8):
- Toulouse before: finish 1.0, 1.7, 1.3, 1.7; won 29.3, 28.7, 28.7, 27.7; board 92, 98, 99, 89.
- Toulouse after: finish 1.0, 2.7, 1.0, 1.0; won 27.0, 25.0, 26.3, 27.3; board 95, 75, 98, 97.
- Bayonne before: finish 7.7, 10.0, 9.0, 10.0; won 15.7, 14.3, 12.0, 11.7; board 62, 55, 41, 41.
- Bayonne after: finish 7.7, 8.0, 9.5, 9.0; won 14.7, 13.5, 14.5, 13.0; board 54, 47, 53, 40 (one of three sacked in season two).
- Bayonne after with item 11's mood rules off (four seeds): board 62, 58, 44, 41, two sacked in season four.
Season one is harder at the top club (about two wins fewer), and seasons three and four are no harder. Toulouse's season two read worse in this sample, but single seasons swing hugely with the seed (Bayonne seed 19 went 3rd, 2nd, 7th, 12th before and 12th, 3rd, 2nd, 7th after), so three seeds cannot settle it; the slump exists on 1.9.20 too (Bayonne's board 62 to 41).
**The board after a title.** Not changed. The aim comes from the club's reputation (chairman.ts demandedFinish), and the title is only demanded of the best squad in the league; the season-long reading (board.ts boardReadsTheTable) sours faster than it warms. The 1.9.20 Bayonne runs show the board falling with the results, not with a raised bar.

### 8. Season-one free agents were too strong
**Cause.** Three doors. (1) The 33 generated free agents of 1.9.16 had a top band of 63 to 70 in every world: below the average senior in a top flight, but a star in the Championship (average 51). (2) A data row a club's 2026-27 list leaves out opens as a free agent: Bristol's women carry five, one rated 78. (3) After the first summer: at the rollover an AI club renewed an expiring man on a coin flip (rollover/contracts.ts, 50%, less for a dear man at a club that cannot pay), so half the world's stars out of contract walked every summer, and the AI only ever signed free agents rated 85 or more. Fin Smith himself is at Northampton in every new world (Stage 3 checked six seeds); the third door is the likely way he became free.
**Change.** `startFaCap` (the average senior in the manager's league) caps every generated band; `placeStartStars` puts any international (2026 squad, capped, or marked) or above-ceiling free agent with the AI club nearest his level that has room, never the manager's, after the real squads are applied. At the rollover an AI club keeps a man in its best 23 or an international nine times in ten (a little less at a board that cannot pay). The AI free-agent boards also sign a current international from 75.
**Tests.** `scripts/freeagentcap.ts` (new): eight new worlds, men's and women's, three tiers: nobody above the ceiling (Championship best was 70, now 51; Bristol women's best was 78, now 70), no international, at least 20 to sign. Three seasons at Northampton, counting free internationals and men of 80+ at every window week: 17.2 a week and 69 at worst on 1.9.20, 3.6 and 27 now.

### 9. Too many top prospects at one club
**Cause.** Not the intake, mostly. The eight unattached gems of a new world (ceilings 84 to 98) and the three a summer after were the manager's alone: the AI youth hunt read only men with a club, and the AI free-agent boards only seniors of 85. And no prospect ever said no to a club already full of them. The agency list also shows only under-21s who have played senior rugby, so a manager who plays his kids shows them and an AI academy's unpicked boy does not; that stays (the scouting fog). Separately the manager's intake made wonderkids at 13% a boy before any building, against 2% at every AI club.
**Change.** `hoard.ts`: one of the world's top 20 under-21s (true ceiling) will not join a club that already holds three of them, for the manager (fee, terms, free agent, pre-contract: "{name} wants first-team rugby. With 3 of the world's best young players already at the club, the answer is no.", six languages) and the AI alike. `aiProspectSignings`: a free prospect is signed by an AI board with a 10% chance a window week and 3.5% otherwise, so the manager's scouts still get first go. Intake: the manager's wonderkid chance is 5% plus 3 points a level of the academy (level 3 is the old 14%), and AI clubs follow their own academy around the old 2%; the Infrastructure line now says the right figure.
**Tests.** `scripts/hoardprobe.ts` (new, LONG): an all-seeing manager with a bottomless budget buys the best ceilings every window for three seasons: the most any club held at a season's end was 3 (he bought 12 and was refused 279 times). A manager who never looks: 7 of the 8 first-morning gems at AI clubs by week 30 (before: none, ever).

### 10. Stamina outweighed ability
**Cause.** Condition was read twice: the tank and the last quarter, and also every man's craft (match/selection.ts, 22% of every attribute in the units at 0% condition). At 25% condition a side of 75s lost to fresh 50s 32% of the time.
**Change.** `CRAFT_COND_FLOOR` 60: below 60% the craft costs no more; the tank, the late-game band and the post-match floors are untouched. The tired-starters line on Selection shows from two tired starters and in the risk colour, not the grey of a footnote.
**Tests.** `scripts/fatiguecap.ts` (new), 200 matches a row, final run on the shared tree: fresh 50s against 75s at 35% condition 27.5% before, 18.0% after; at 25%, 32.0% and 16.5%; fresh 75s against tired 75s 90.0% and 85.5%. condition.test unchanged and passing.

### 11. Morale had no bite
**Cause.** The engine read only the starting XV's mean mood, about 3% either way, so a squad of sulking reserves cost nothing on the field. A losing run cost only the men who played half a point, and the weekly drift put everyone back. A talk that went down badly cost at most 0.4. The tension emails were the tabloid feud (gossip.ts), sparked at random between two clashing personalities whatever their mood, with "still frosty" sequels on the same dice.
**Change.** `harmony.ts`: the senior squad's harmony (mean mood less 0.2 for each open rift or feud) costs the manager's side 1.5% a point under 5.5, and a sour XV now costs 1.5% a point under 6.5 (a happy one still gains 0.9%). Two defeats in a row lower the mood the squad drifts toward by 0.4, each one after by as much again, to 1.2 (season/training.ts). A talk that went down badly costs up to 0.8, more after a defeat. A feud only sparks between two men at 5.5 or under, and the sequel only while one of them is. The manager's club only; AI squads are as they were.
**Tests.** `scripts/moodbite.ts` (new, LONG), each part with the rules on and off in one build: the same squads on the same dice, content (7.5) against sour (3.5): a sour room cost 4.2 points of margin a match before and 7.1 after (a content room unchanged). After six defeats the squad's mood is 3.00 against 3.33 before. A bad talk then a defeat: -0.40 before, -0.80 after. Two seasons with the squad kept content: 8 feud stories before, 0 after; left to run, 3 stories about two content men before, 0 after.

### Checks
On a tree of HEAD plus these changes only: fingerprint unchanged (no rebaseline), bandcheck passed (49.5 points, 6.52 tries, 54.6% home, 1.7% draws, 5.9% blowouts), `npm test` 96 files and 682 tests passed. On the shared tree at the end: typecheck, lint, textlint, langparity, keyprobe, orphancheck, fingerprint, adaptprobe and fatiguecap passed. teamtalkprobe fails four checks (two "drew nothing from the match rng", one on the underdog's cost) on 1.9.21 HEAD without these changes too: not this stage's, flagged.

### For the owner
- The counter's strength (READ_FROM 8, READ_STEP 0.1, COUNTER_DRILL 3%, oppcoach.ts) costs a dominant fixed-tactic club about 4 to 7 points of win rate late in a season. Stronger or weaker is one number.
- The hoard rule makes a top prospect turn the manager down when he already has three. Is three right, and should the line count only the agency's visible list?
- The feud emails are now rare in a squad that is mostly content. If the room should feel busier, the spark chance (5.5% a week) can rise without breaking the rule that it is about unhappy men.
- The season-two-to-four swing needs a bigger sample than two shared cores allow (seasonswing with ten seeds or more).

### Files and commits (Stage 2)
fed13c8: oppcoach.ts, tendency.ts, styles.ts, oppreport.ts, match/begin.ts, model/types.ts, season.ts, newgame.ts, rollover/contracts.ts, rivalbids.ts, ai.ts, hoard.ts (new), rollover/intake.ts, match/selection.ts, match/setup.ts, harmony.ts (new), season/training.ts, teamtalk.ts, gossip.ts, the six locales, Preview.tsx, Selection.tsx, Infrastructure.tsx, scripts/suite.sh, and the probes adaptprobe, freeagentcap, hoardprobe, fatiguecap, moodbite and the reporter seasonswing. These notes: the next commit.

## Also in 1.9.21 (10 Dec, alongside the three stages)
- **iPhone portrait only.** A player (Discord, 4 Dec) found the menus "very zoomed in" with the phone sideways. `packaging/ios/scaffold.sh` now rewrites the iPhone orientation key to portrait on every run; iPad keeps all four. Android was always portrait. Run the scaffold before the next iOS build.
- **iOS purchase failures say why.** A heal purchase came back "unreachable" with no reason, because every StoreKit throw fell into one catch. `PhaseBilling.swift` now catches network, storefront, not entitled, store fault and purchase-set-up errors separately and sends a fixed word as `code`; `storekit.ts` passes it to the report's failed: line. Not compiled here (no Swift toolchain): the next Xcode build is the check.
- **The feedback report** carries a `sent` date (the version line is the build's time, so two reports from one build read the same), labels the device-wide counts ALL CAREERS, and puts phone or tablet on the platform line to pay for the label inside the mail body. `feedbackprobe` and `feedbackui` pass.
- **Room to sign on day one.** With the 2026-27 squads, five clubs (three Premiership, two URC) opened at exactly 46, the registration limit, so a manager there could sign nobody. A new world now moves up to two more under-22 seniors to the academy where the shirt minimums allow (`OPEN_ROOM` in newgame.ts). Nobody is released for it. This fixed the free-agent, Pro challenge and economy tests that the new squads had broken.
- **Gloucester test** relaxed from top five to top six on their best 23: Dweba really left for Exeter, and generated filler rated 71-73 gave way to real signings rated at the club median. Gloucester sit sixth by 0.1. Owner to rule.
- **teamtalkprobe** fails the same 4 checks on 1.9.20 (af4f8f9) as on this branch: not a 1.9.21 regression. Three of them assert the talk draws nothing from the match dice, which Stage 1 now changes on purpose (every decision stirs the dice); the probe needs rewriting to the new rule.

## Parked for later (owner, 10 Dec)
- **Affiliated clubs abroad** for young players with guaranteed minutes (Discord, 7 Dec), and the smaller **loan playing-time promise** with an early recall if it is broken. Owner: "Wait for affiliate", so both go together in a later version.
- **Full-match pitch view** during matches (Discord, 4 Dec): that is the 2.0 live match.

## Owner follow-ups, 11 Dec (data)

### 15. Rugby World's Top 50 are the game's 50 dearest men

**The list.** Rugby World's "Top 50 Men's Rugby Players in the World", counted down online from 16 to 24 November 2026 and printed in the issue on sale 24 November (Jack Willis, Player of the Year 2026). Index page: https://www.rugbyworld.com/news/the-rugby-world-top-50-mens-rugby-players-in-the-world-the-definitive-list-of-rugbys-50-best-players-right-now-186566, with the eight countdown pages it links (50-41 to 1). All 50 were read from rugbyworld.com itself on 11 Dec 2026; nothing came from second-hand reports.

1 Jack Willis (Toulouse), 2 Malcolm Marx (Kubota Spears), 3 Ardie Savea (Blues), 4 Louis Bielle-Biarrey (Bordeaux-Bègles), 5 Antoine Dupont (Toulouse), 6 Pieter-Steph du Toit (Toyota Verblitz), 7 Jordie Barrett (Hurricanes), 8 Dan Sheehan (Leinster), 9 Finn Russell (Bath), 10 Thomas Ramos (Toulouse), 11 Thomas du Toit (Sharks), 12 Damian McKenzie (Chiefs), 13 Cheslin Kolbe (Stormers), 14 Will Jordan (Crusaders), 15 Cam Roigard (Hurricanes), 16 Jasper Wiese (Urayasu D-Rocks), 17 Ox Nché (Sharks), 18 Maxime Lucu (Bordeaux-Bègles), 19 Len Ikitau (Brumbies), 20 Tommy Freeman (Northampton), 21 Ollie Chessum (Leicester), 22 Jac Morgan (Gloucester), 23 Tom Willis (Bordeaux-Bègles), 24 Damian Willemse (Stormers), 25 Damian de Allende (Wild Knights), 26 Matthieu Jalibert (Bordeaux-Bègles), 27 Sacha Feinberg-Mngomezulu (Stormers), 28 Fraser McReight (Reds), 29 Tadhg Beirne (Munster), 30 Tommaso Menoncello (Toulouse), 31 Emmanuel Meafou (Toulouse), 32 Codie Taylor (Crusaders), 33 Fin Smith (Northampton), 34 Eben Etzebeth (Sharks), 35 Jiuta Wainiqolo (Lyon; the magazine prints "Juita"), 36 Sione Tuipulotu (Glasgow), 37 Maro Itoje (Saracens), 38 Tomos Williams (Saracens), 39 Santiago Carreras (Bath), 40 Kyle Steyn (Glasgow), 41 Harry Wilson (Reds), 42 Jamison Gibson-Park (Leinster), 43 Warner Dearns (magazine: Hurricanes), 44 Andre Esterhuizen (Sharks), 45 Fabian Holland (Highlanders), 46 Charles Ollivon (Toulon), 47 Wilco Louw (magazine: Bulls), 48 Ellis Genge (Bristol), 49 Julien Marchand (Toulouse), 50 Pablo Matera (Honda Heat).

**Clubs.** All 50 are in the data, each at a real club; 48 at the club the magazine names. Two differ and stay as Stage 3 had them:
- Warner Dearns stays at Toshiba Brave Lupus. He won Super Rugby 2026 with the Hurricanes (the magazine's label), and RugbyJP reported his return to Toshiba for League One 2026-27 (the source on his row in additions.ts). The game's season is 2026-27.
- Wilco Louw stays at the Stormers. The magazine's label and photo caption are from his Bulls years; the Bulls' URC 2026/27 squad page (stats.unitedrugby.com/clubs/vodacom-bulls/players, read 11 Dec 2026) does not list him, and the Stage 3 URC read kept him at the Stormers.
- Malcolm Marx is "set to join the Bulls next year" (the magazine): at the Spears for 2026-27, as built. Menoncello was already at Toulouse (Stage 3). The Harry Wilson and Julien Marchand who are listed are the Reds' No 8 and Toulouse's hooker; the generated namesakes at Exeter and Aurillac are untouched (the match is by name and club).

**How a price is set (before).** `playerValue` (attributes.ts) reads ability (ca cubed), an age curve by position, form, years left on the contract and caps. A new world prices every man once (newgame.ts), the weekly training pass reprices with form and contract (season/training.ts), the summer reprices with age (rollover/ageing.ts), and the scouts read the same formula on their own estimate (scout.ts seenValue). The age curve is steep, so the list's older men were cheap: Pieter-Steph du Toit was the 2,988th dearest man in the world.

**The mechanism.** A floor, not a rescale (src/game/stars.ts, new). Each listed man carries his rank (`Player.star`, set by `markStars` at the very end of a new men's world, no rng). His price is the larger of the normal price and a ladder value: 18m at #1 down to 12m at #50, an even ratio per place, times the form factor every price uses. The floor fades with the seasons: whole in season one, 75% in the second, 50% in the third, 25% in the fourth, gone in the fifth, when a listed man is priced like anyone else. Nobody else's price changes. The ladder's foot sits 15% above the dearest unlisted man (Tom Curry, 10.43m). Club budgets top out at 6.5m (Toulouse), and AI bids need 80% of a man's value in budget, so nobody could afford a 10m man before either. The economy loops (econexploit) are unchanged.

**Before and after** (a new world, seed 11; rank by value among men):

| player | before | after |
|---|---|---|
| Jack Willis (#1) | 7.24m, 86th | 18.00m, 1st |
| Antoine Dupont (#5) | 10.14m, 3rd | 17.41m, 5th |
| Pieter-Steph du Toit (#6) | 1.82m, 2,988th | 17.27m, 6th |
| Eben Etzebeth (#34) | 1.95m, 2,764th | 13.70m, 34th |
| Kyle Steyn (#40) | 3.07m, 1,448th | 13.04m, 40th |
| Pablo Matera (#50) | 3.31m, 1,169th | 12.00m, 50th |
| Tom Curry (unlisted) | 10.43m, 1st | 10.43m, 51st |

**Ratings.** The list's men should be among the very best at their positions, and 14 were rated lower than that. Each is lifted to 87 or more (higher near the top), and each row carries a comment: Jack Willis 88 to 93 (the best flanker in the game now, two-time Top 14 player of the year), Malcolm Marx 91 to 92, Jasper Wiese 86 to 89, Maxime Lucu 85 to 89, Ollie Chessum 87 to 88, Tom Willis 82 to 88 (Premiership player of the year 2025-26), Kyle Steyn 81 to 87, Andre Esterhuizen 82 to 87, Jiuta Wainiqolo 84 to 87, Harry Wilson 86 to 87, Charles Ollivon 86 to 87, Wilco Louw 86 to 87, Julien Marchand 86 to 87, Pablo Matera 85 to 87. They are not forced into the top 50 by rating: a 34-year-old Etzebeth at 92 and a 23-year-old Fin Smith at 88 are both right. All 50 are now 87 or more.

**After the start.** The weekly reprice and the summer reprice pass the floor, so form moves a listed man's price both ways (a 10 adds a quarter, a 1 takes 15% off) and the seasons take the floor away. A save from before this change has no `star` field and keeps its prices.

**Tested.** tests/rwtop50.test.ts (new): every listed man in the world once at his club; the 50 dearest men of a new world are exactly the 50; Spearman's rank correlation with the list of 0.95 or more (it is 1.0: the exact order) with Jack Willis first; the 51st at no more than 90% of the 50th (he is at 87%); every listed man rated 87 or more and Willis the best flanker; the price moves with form, fades over the seasons and is gone in the fifth; an unlisted man's price is untouched; the ladder falls at every place.

**A test the change broke.** tests/intl1916.test.ts took the best-rated Englishman for a call-and-drop check. That is now Jack Willis, whom England may not pick (he plays in France), so natCallUp refused him. The game was right: the test now takes the best home-based Englishman, and the assertion is unchanged.

### 16. Gloucester are playing well

**Real form.** Second in the PREM after six rounds (ESPN table, read 11 Dec 2026): Leicester 26, Gloucester 21 (won 4, lost 2, +98, 214 points and 31 tries, the league's best attack), Saracens 21, Bristol 20, Northampton 18, Bath 17. RugbyPass: a 48-0 over Harlequins to go top in October (Loader and Jac Morgan among the scorers) and a 53-21 over Newcastle (Will Joseph, George Barton with a try and five conversions, Dewi Lake, Loader, Charlie Atkinson).

**What changed** (src/data/leagues/prem_a.ts, urc_b.ts; source on each row):
- Will Joseph 72 to 80, and now an international: England's starting left wing this November, five tries against Japan, kept for New Zealand (PA via Express & Star, 19 Nov 2026). He was the clearest miss in the squad.
- Charlie Atkinson 76 to 79 (the fly-half the side runs through, Rugby World's PREM preview).
- George Barton 74 to 77, Ben Loader 76 to 78, Dewi Lake 84 to 85 (captain).
- Left at the club median: the 2026-27 signings Jack Innard, Eliot Salt, Harry Taylor, Freddie Thomas (69). Nothing read on 11 Dec rated any of them above that, so they stay. Ciaran Knight is still not in the game (no source gives his side of the scrum, as Stage 3 found).

**Result.** Best 23: 77.4 (sixth) to 78.1 (third). Bath 80.8 and Saracens 80.1 stay above, then Gloucester, Bristol 77.9, Sale 77.8. tests/gloucester2627.test.ts is back to `toBeLessThanOrEqual(4)` (top half) with its comment rewritten; the "Bath and Saracens still the benchmark" check still holds.

### Checks
On the committed tree: typecheck, lint, dataaudit, namedup, squad2627probe, intlaudit, genprobe passed. The fingerprint is unchanged, so there was no rebaseline (its six fixed-seed matches do not use these men). Quick bandcheck passed after both items: 49.2 points, 6.48 tries, 54.2% home, 1.9% draws, 5.6% blowouts. `npx vitest run` (with the other agent's uncommitted balance work in the tree): 100 files, 708 tests. 707 passed first time; the one failure was intl1916 (above), which passes after its fix.

### Files and commits
- a8fd13a: src/game/stars.ts (new), attributes.ts (playerValue's floor), model/types.ts (`Player.star`), newgame.ts, season/training.ts, rollover/ageing.ts, scout.ts, the 14 rating rows (additions.ts, leagues/jl1.ts, prem_b.ts, srp_b.ts, top14_a.ts, urc_a.ts, urc_b.ts), tests/rwtop50.test.ts (new).
- 0fd20f8: Gloucester (leagues/prem_a.ts, urc_b.ts, tests/gloucester2627.test.ts).
- 0754784: tests/intl1916.test.ts.
- These notes: the next commit.

### For the owner
- The ladder (18m to 12m) and the fade (a quarter a season) are two numbers each in stars.ts. The list is 2026's; next year's list would be a new table, not an edit of this one.
- Wages were not touched: a listed man's wage is still his ability and age. If the 50 should also be the best paid, that is a separate change.

## Owner follow-ups, 11 Dec (balance)

The owner's answers to Stage 2's three questions: the AI counter "should be worked out", the prospect cap "should be more random", and feud emails "occasional".

### A. The counter is worked out from the evidence
**Change** (oppcoach.ts habitRead, tendency.ts). The fixed rule (nobody reads before eight matches, 10% more coaches a match, 3% defence, staleness 0.5% a match to 3%) is gone. The game now keeps this season's tape on each attack the manager plays (`atkSeason`: matches, wins, summed margin, and the clubs that faced it). A coach's read of the attack he played last time is the product of four things:
- clarity: its share of his season (nothing at 40% or less, all of it at 100%), and it must be his attack two matches running (two thirds) or three (all);
- evidence: matches seen this season, a coach who met it counting two more each time, as 1 - e^(-seen/10);
- success: half from the win rate (nothing at 40%, all at 80%), half from the average margin (all at 12 points); a losing habit is not read;
- the coach: analyst 1, reactive 0.85, stubborn 0.45, times 0.6 to 1.0 by the club's analysis suite (briefing, 0 to 5).

The read (0 to 1) is how often he sets his defence against it (a hashed coin, no rng) and how hard (3% defence at a full read), and the attack loses up to 3% of its edge against a coach who has read it, whether he moves his defence or not. Per season; a change of attack clears it at once. The pre-match report and the preview add a line on how well they have read you (a little tape, studied, inside out; six languages) above the counter line.
**adaptprobe** (Toulouse, fixed attack, 30 matches x 12 on the same dice; unread 75.0% in both halves):
- before (8 Dec rule): 72.8% first fifteen, 68.3% second (cost 2.2 then 6.7 points);
- after: 71.7% first, 70.6% second (cost 3.3 then 4.4). The opponent's read averaged 0.11 over matches 1 to 5, 0.39 over 6 to 15, 0.58 over 16 to 30, 0.81 at most.
- varied attack: never read, every score identical on and off (as before).
- Bayonne (wins under half): before 42.2% then 40.6% (staleness alone); after 42.8% both halves, the same as unread: a habit that is not winning is not worth reading.
**seasonswing** (three seeds, four seasons, width and drift throughout; season means, finish / won / board):
- Toulouse before (HEAD 7616fe0, the 8 Dec rule): S1 4.5 / 21.0 / 31 (two of three careers; seed 7 sacked in S1, seed 11 in S2).
- Toulouse after: S1 2.3 / 25.0 / 87, S2 1.0 / 28.0 / 100, S3 2.5 / 25.5 / 92, S4 4.5 / 19.5 / 49 (seed 3 sacked in S2 after a title).
- Toulouse with no counter at all (this build, ADAPT_OFF): 2.3 / 24.3 / 75, 2.7 / 28.3 / 84, 1.7 / 26.7 / 92, 2.7 / 25.0 / 74.
- Bayonne before: 6.3 / 17.0 / 63, 7.7 / 15.3 / 59, 6.0 / 16.0 / 64 (one career); all three sacked by season four.
- Bayonne after: 4.7 / 21.0 / 93, 7.7 / 15.3 / 64, 9.3 / 13.3 / 48, 6.5 / 16.5 / 61 (one sacked in S4).
- Bayonne with no counter: 7.7 / 14.3 / 55, 4.7 / 21.0 / 87, 8.7 / 13.7 / 60, 6.3 / 16.0 / 61.
The after and no-counter runs also carry items B and C, and the seasons diverge at the first changed match, so three seeds show the direction only: the old rule was the harsher one on this tree, and the new one sits close to no counter over a career while still costing a dominant one-tactic side about 4 points of win rate late in a season (adaptprobe).
**Tests.** adaptprobe adds: a varied attack gives no coach anything to read; a coach who has seen little reads little; no read past 1; the clearest habit costs at most 9 points in the second fifteen. tests/habitread.test.ts (new): no tape and a varied season read nothing; more tape reads more; a losing habit is not read and a narrow one less than a dominant one; a change of attack and a new season clear it; a coach who met him reads more; an analyst reads more than a stubborn coach; the report's three bands.

### B. A top prospect's no is a chance
**Change** (hoard.ts hoardChance, ai.ts). The chance a top-20 under-21 turns a club down, by how many it already holds: 0 at one, 10% at two, 40% at three, 80% at four, 99% at five, certain from six. His character moves it in log-odds (ambitious +0.6, leader +0.3, professional +0.2, loyal +0.3 when he has a club, mercenary -0.7), so does being ready to play now (rated 65 or more, +0.25) and the men at least as good in his position there (+0.25 each past two, -0.5 to +0.75). His own lean counts fully up to three held, half at four, not at all from five, so nobody walks into a hoard. The answer is a coin hashed from the world, the man, the club, the season and the count: asking again gets the same answer until the count or the season changes. AI clubs use the same function. The refusal line is unchanged and now names the real count.
**hoardprobe.** The curve across the world's top 20 (one world, moving n of them to one club): 0%, 17%, 53%, 84%, 99%, 100% at one to six held; at three held, ambitious 61% against mercenary 33%. The unlimited buyer over three seasons (two worlds): season-end holdings 6, 2, 4 (Bayonne) and 5, 3, 4 (Northampton); one season-end above five, none at seven or more; refused 290 and 277 times. Before: never more than 3. A manager who never looks: 8 of 8 first-morning gems at AI clubs by week 30.

### C. Feud emails are occasional
**Change** (gossip.ts dressingRoomFallout, harmony.ts). A new feud sparks at SPARK_SOUR 12% a week when two clashing men are unhappy (5.5 or under), and SPARK_CONTENT 5% a week when nobody is (a clash of characters; the other man is most often after the same shirt, with a new line in six languages, "a row over who wears the same starting shirt"). Seniors only, so the rift is always in the harmony the engine reads. Every story is a feud the game carries (0.2 off harmony, 0.9 off both men) until it heals (50% a week from the second week) or the manager brokers peace; the "still frosty" sequel still needs one of the two to be unhappy. One weekly draw as before.
**moodbite** (two seasons each, seeds 3 and 31): content squad (mood held at 7.5) 1 and 3 new feuds, no sequels, all healed (yesterday 0, the pre-1.9.21 rule 4 and 2 stories); unhappy squad (held at 4.5) 8 and 9 new feuds plus 4 and 2 sequels. Over six more seeds: content 1.7 a season, unhappy 3.7. Every new feud story was a feud in the game's state that week and lowered harmony (one man was sold in the same week's rollover, which takes the rift with him). Parts one and two unchanged: a sour room costs 7.5 points of margin (2.9 before), a losing run leaves the squad at 2.83 (3.48 before).

### Checks
On the shared tree with all three items: typecheck, lint, textlint, langparity, keyprobe, orphancheck passed; fingerprint unchanged (no rebaseline: a fresh world has no tape, and the feud and prospect changes are outside the six fixed matches); quick bandcheck passed (49.2 points, 6.49 tries, 54.7% home, 1.8% draws, 5.6% blowouts); adaptprobe, hoardprobe and moodbite passed; `npx vitest run` 100 files, 708 tests passed.

### For the owner
- The read's scale: READ_SCALE 10 (matches of tape to 63% of a full read), OWN_MEETING 2, READ_SHARE 0.4, COUNTER_DRILL 3% and STALE_MAX 3% at a full read (oppcoach.ts). Toulouse's late read was 0.58 on average, 0.81 at the sharpest dugout.
- The prospect curve is HOARD_ODDS in hoard.ts, one number a count.
- Feuds: SPARK_CONTENT 5% and SPARK_SOUR 12% a week (harmony.ts).
- seasonswing still needs ten or more seeds to say anything firm about seasons two to four.

### Files and commits
- 6d1546a (A): oppcoach.ts, tendency.ts, model/types.ts (`atkSeason`, `vsUser.k`), match/begin.ts, oppreport.ts, Preview.tsx, six locales (oppreport.readLight, readWell, readFull), scripts/adaptprobe.ts.
- 96389ba (B): hoard.ts, ai.ts, scripts/hoardprobe.ts, tests/habitread.test.ts (new, covers A and B).
- 6ee87b5 (C): gossip.ts, harmony.ts, six locales (news.riftShirt), scripts/moodbite.ts.
- These notes: the next commit.

## Owner follow-up, 11 Dec 10:20 (Top 50 pay and age)
- **Best paid:** "Yeah best paid". A listed man's weekly wage floor runs from £16,000 at #1 to £13,500 at #50 (`starWage` in stars.ts), above the best unlisted wage (about £12,900 for a 92). Applied where a wage is set: the new world, the AI's renewals, the manager's terms, a transfer and a rival's bid. It fades with the price (gone by season five).
- **Age:** "age should be a factor though - cheaper as older". `starAge`: full to 28, then 7% less a year (0.86 at 30, 0.72 at 32, 0.58 at 34, never under 0.4), on both the price floor and the wage floor. Neither goes under the band's base (£11.6m price, £13,500 wage), so all 50 still open as the 50 dearest and best paid, with the older men at the bottom of the band. Pieter-Steph du Toit (34, #6) now opens at the base, not £17.3m.
- **Checks:** no capped club opens over its cap (Super Rugby and Japan clubs with listed men all under). `rwtop50` now checks the age-discounted order, that older is cheaper, and that the 50 are the best paid. 710 tests pass; fingerprint unchanged; bandcheck passes.

## Owner follow-up, 11 Dec 10:41 (the AI reads more of your game)

The owner: "the game must be challenging; opponents should learn how you play." Until now the league read only the manager's attack (item A above). Then at 10:47: "Don't give it away that they've read it. It shouldn't be impossible to win, just more of a challenge." Both are in.

### What was built
Every facet uses the attack read's rules, through one function (`readTape` and `coachRead`, oppcoach.ts): this season's tape only (`state.gameTape`, kept by tendency.ts with the result and the opponent of every club match), a call must be most of his season and two or three matches running, the read grows with the tape (a coach who met him counts it double), it needs the habit to be winning, an analyst reads more than a reactive coach and far more than a stubborn one, the analysis suite adds to it, a new season starts empty and a change clears it at once. Each effect is a fixed number times the read (0 to 1), and applies only while the manager still plays what was read, so a change on the day steps round it.
- **Defence** (`counterAtk`). A coach who has read his defence picks the attack that beats it in styles.ts MATCHUP, on a hashed coin that comes up as often as the read (a stubborn coach only from his own two attacks), plays it that week (`vsUser.atk`, read by `stylesOf`, dials from ATK_PRESET) and is 3% sharper in attack at a full read (ATK_DRILL); the manager's defence loses 2% (DEF_STALE).
- **Kicking game** (`kickKey`, `readCosts`). The call is the kick style he picked, or "heavy" with the kicking dial at 65 or more; a balanced, mixed kicking game is no habit. A read side's back three and chase cost him up to 5% of his kicking unit against touch-finding and the big boot, 3% at the breakdown against the contest kick, 2% of the attack against grubbers and cross-kicks (KICK_READ).
- **Set piece: penalties** (`penReadCut`, scoring.ts `decide`, `kickToCorner`, `tapAndGo`). His answer to every kickable penalty is counted on the fixture (`penCalls`), standing call or touchline answer alike. A side that has read "corner" takes up to 12 points off the maul's try chance; "tap", up to 10 off the tap's. The posts are no habit: nobody can defend a kick at goal. The lineout and scrum calls were already read on their own tape (playbook.ts routineEffect, armsrace.ts), so they were left alone.
- **Selection, lightly: the man at 10.** The engine has no per-player marking, so this is a unit layer, not a new subsystem: the fly-half on his sheet is kept on the tape, and a coach who has read that he runs the game every week puts a man on him, 1.5% of the attack at a full read (KEY_READ), only while that man starts at 10. A single strike runner was skipped: there is no natural hook that tells a strike runner from the rest without a new subsystem.
- **It stiffens winners, not strugglers** (`formDamp`, coordinator's note from a real report: a title, then 4th, 16th, 13th). Every read, the attack's included, is halved after three defeats in his last five club matches this season, quartered after four, and halved in the bottom third of the table.
- **Not said** (owner, 10:47). Neither the pre-match report nor the preview says they have read him, and there is no inbox tip. The lines added this morning (oppreport.readLight, readWell, readFull) and the 8 Dec counter line (counterDef) are gone from oppreport.ts and Preview.tsx, with their keys in six languages. The opponent's setup still shows as it always has: his dials on the preview, which move when he changes attack or defence. One older line remains and is not part of this work: `oppreport.readingYou` ("They have been reading our tape"), shown when the dial-reading analyst of 1.8 (analystShift) leans on him at a sharp report. Owner to rule whether it goes too.

### Numbers
**adaptprobe** (on HEAD with this work only, the other agent's in-match changes not in the tree; 30 matches x 12 on the same dice; ON every read, ATK the attack read only, OFF none):
- Toulouse, one plan (width, drift, the corner every time, the same XV): OFF 68.3% in both halves; ATK 68.3% and 68.3%; ON 64.4% first fifteen, 62.2% second. The late cost is 6.1 points (owner's band 5 to 8), 3.9 early. Late reads averaged 0.45 on the attack and 0.51 at most on the rest.
- Toulouse, never touches the tactics (the club's own plan as the new world gave it, penalties left to the game): 73.9% unread, 70.0% and 68.3% read (3.9 then 5.6 points).
- Toulouse, varies attack, defence, kicking game and penalty call every match: 63.9% and 62.2% unread, 63.9% and 63.3% read. No attack, defence, kicking or penalty read ever; the one read is on the 10 he keeps picking (up to 0.75, 1.1% of the attack at most).
- Bayonne (a mid-table side that wins 36% in this world) and Vannes (the weakest, 19%): every case identical read and unread. A habit that is not winning is not read, and the damp keeps a losing side untouched.
- One match: the biggest single fall was 42 points and the lowest a clearly stronger side (75% unread) was left with was 33%, both on 12 replays, which is too few to hold to a line. So the ceiling: every read full at once (attack, defence, kicking, the corner, the 10, both counters), Toulouse away to each Top 14 side, 36 replays each: the lowest win chance a clearly stronger side was left with is 53% (Racing 92, 75% unread); Vannes 83% to 78%, Castres 78% to 56%. Nothing makes winning hopeless, and a real coach never reaches a full read (0.81 was the most seen).
- The attack read alone costs nothing measurable in today's harness (it cost about 4 points this morning). Two things changed: the fixed plan now also goes to the corner, which moves the dice of every match, and the attack read is now damped for a side in a losing run. Most of the 6.1 points comes from the new facets.

**seasonswing** (three seeds, four seasons, HEAD with this work only; finish / won / board, season means; sackings):
- Toulouse, one plan, all reads: 2.0 / 23.3 / 70, 3.3 / 24.0 / 70, 4.0 / 24.0 / 73, 3.0 / 23.3 / 78; none sacked.
- Toulouse, attack read only: 1.7 / 24.3 / 86, 3.7 / 24.7 / 89, 3.7 / 21.7 / 62, 2.7 / 25.0 / 75; none sacked.
- Toulouse, no read: 2.0 / 26.7 / 88, 3.7 / 25.3 / 75, 3.7 / 21.3 / 46, 2.7 / 23.3 / 61; none sacked.
- Bayonne, one plan, all reads: 6.7 / 17.7 / 60, 9.7 / 11.7 / 42, 12.0 / 10.5 / 27, 5.5 / 19.5 / 59; one sacked (seed 3, season three, after 2nd then 7th).
- Bayonne, attack read only: 8.7 / 12.3 / 35, 8.7 / 16.3 / 42, 9.7 / 12.3 / 36, 13.0 / 9.0 / 13; one sacked (season four).
- Bayonne, no read: 8.7 / 12.0 / 33, 3.0 / 20.3 / 82, 7.5 / 13.0 / 64, 7.0 / 15.0 / 64; two sacked (seasons three and four).
- Never touches the tactics, all reads: Bayonne 6.7 / 15.7 / 58, 6.0 / 16.5 / 57, 3.5 / 18.5 / 70, 9.0 / 14.5 / 44, one sacked (season two); Toulouse 3.3 / 22.0 / 53, 1.7 / 21.7 / 50, 2.7 / 23.0 / 60, 3.3 / 22.0 / 42, none sacked.
- Never touches the tactics, no read: Bayonne 5.7 / 16.3 / 65, 7.0 / 13.7 / 43, 8.7 / 15.3 / 42, 8.5 / 12.5 / 41, one sacked; Toulouse 4.0 / 18.0 / 22, 4.0 / 24.0 / 76, 6.0 / 21.0 / 39, three of three sacked by season four.
Three seeds cannot separate these runs (one changed match changes the season), but nothing points to a stacking slump: Toulouse with every read finished 3.0 on average in season four with board 78, and the sackings sit in the unread runs as often as the read ones. The tape is per season, so nothing carries over.

### Checks
On HEAD plus this work only (a scratch worktree, since the other agent's in-match work was uncommitted in the shared tree): typecheck clean; fingerprint unchanged (no rebaseline: a fresh world has no tape); quick bandcheck passed (49.0 points, 6.46 tries, 54.1% home, 2.0% draws, 5.9% blowouts); `npx vitest run` 100 files, 715 tests passed; adaptprobe passed. On the shared tree: lint, textlint, langparity, keyprobe and orphancheck passed. `npm run typecheck` on the shared tree fails in src/game/match/aiadapt.ts, the other agent's uncommitted file, not this work.
**Tests.** tests/habitread.test.ts: a one-plan winner is read on every facet, more with more tape and never past 1; a varied manager gives nothing; a losing habit is not read and a losing run halves the read; a change and a new season clear it; the posts are no habit; and the pre-match report and the inbox say nothing about it while the plan is set. The old test of the three report bands went with the bands.

### For the owner
- The sizes are one number each in oppcoach.ts: ATK_DRILL 3%, DEF_STALE 2%, KICK_READ 5%, PEN_READ corner 0.12 and tap 0.10, KEY_READ 1.5%, and formDamp's halves. Late cost for a dominant one-plan club: 6.1 points.
- Should `oppreport.readingYou` (the 1.8 dial analyst's "They have been reading our tape") go as well, under "don't give it away"?
- A manager who varies everything is still read on his 10 if he never changes his fly-half (1.1% of the attack at most). Keep, or only read the 10 alongside another habit?

### Files and commits
- 6881546: tendency.ts (`gameTape`, `kickKey`, `penKey`), oppcoach.ts (`readTape`, `coachRead`, `formDamp`, `facetRead`, `counterAtk`, `readCosts`, `penReadCut`; `readBand` removed), styles.ts (`vsUser.atk`), match/begin.ts, match/scoring.ts (three small hunks), model/types.ts (`gameTape`, `Fixture.penCalls`, `vsUser.atk`, `vsUser.reads`), oppreport.ts and Preview.tsx (the read lines removed), six locales (four keys removed), tests/habitread.test.ts.
- defff1d: scripts/adaptprobe.ts, scripts/seasonswing.ts (CASUAL=1, FACETS_OFF=1).
- These notes: the next commit.

## Owner follow-up, 11 Dec 10:41 (the AI changes its plan during a match)

The owner: "the game must be challenging; opponents should react. Today AI coaches don't change their tactics during a match." The pre-match read is the section above; this one is what an AI coach does once the match has started.

### What was there
- `aiTacticShift` (control.ts, 1.9.0): once a match an AI side ten points down after 48' chased (attack +6%, defence -5%, tempo +14%, cards +15%, "Bench emptied, and X will run everything", though nobody came on), and one ten up after 64' managed the game. A reactive coach losing to the manager by five from 20' (and by ten from 56') countered the manager's loudest dial, at most twice. Nothing else: no change at the break, after a score, for a close game late, for a beaten breakdown or set piece, or for a change the manager made during the match.
- The AI's bench (subs.ts aiAutoSubs): tired men off one at a time from 44', the bulk change at 61-64'. Its penalties (scoring.ts aiPenaltyCall): the corner when more than three down in the last ten.
- The manager's own levers in a match: the four dials (store liveTactics, recorded for a reload), replacements, shirts, the half-time talk. Each stirs the dice (day.ts stirDice).

### What was built (src/game/match/aiadapt.ts, new)
- **When he looks.** At the start of the tick after half time (40'), at 56', 60' and 68', and after any score against from 40'. Run by stepTick before the tick is played, so a change the manager made at the stoppage just gone is in front of the coach, and the line is the first of the minutes it changes.
- **What he can change**, one thing a look, twelve minutes apart, with the manager's levers:
  - chase (from 40' when eight down, from 52' when four down): attack +6%, tempo +5%, kicking -6% and a fifth fewer kicks from hand, defence -2%, cards +4%;
  - hard (from 60' when eight down, from 68' when behind at all): attack +10%, tempo +10%, kicking -12% and 30% fewer kicks from hand, defence -6%, cards +10%, up to three tired men off for fresh ones like for like, and penalties to the corner from 60' when more than seven down (aiPenaltyCall);
  - protect (from 60' when four up, from 68' when ahead at all): defence +4%, kicking +5% and 20% more kicks from hand, attack -2%, tempo -7%; the posts were already his late call when ahead;
  - defence (at 40' or 60', once): the other side's attack is beating his defence in styles.ts MATCHUP, so he changes to the defence that meets it (applyModifiers reads `defOver`, and the fit of his men to it with it). Against any side;
  - breakdown (from 32', once): two more turnovers lost than won: breakdown +5%, attack -1.5%, cards +6%, a fresh back-rower if one is tiring;
  - set piece (from 32', once): three of his own scrums or lineouts lost (a quarter of them), or three more scrum penalties against: up to two fresh front-five men like for like, scrum +2% or lineout +3%;
  - counter (manager only, analyst or reactive coach): the manager has moved a dial 15 or more since kick-off, or switched his attack, and the coach answers it (the 1.9.0 dial counters, or the defence that meets the new attack); a reactive coach losing by five also answers the manager's loudest dial once, as before.
- **Who and how often.** The coach's type (oppcoach.ts archetypeOf) sets his budget (stubborn 1, analyst 2, reactive 3) and his will to act (0.2, 0.4, 0.5); the club's standing (rep 40 to 90) stands for the dugout's quality, scaling both the chance (x0.65 to x1.1) and the size of each change (x0.75 to x1.1). A stubborn coach never counters the manager and changes his defence only when more than seven down. A game within seven from 60' raises the chance by 40%. One coin a look, off the incident dice (incRng, its own salt), so the main stream never moves when nobody acts, and a reload replays the same looks. AI-against-AI matches run the same code: a few comparisons a tick and at most three coins.
- **Said.** Thirteen new commentary lines in six languages, one per change, at the look's minute, naming the side: "Changes at the break: Bath come out to go wide and lift the tempo, chasing the game.", "Leinster shut it down and kick for territory, protecting the lead.", "Toulon empty the bench and throw everything at it now, running every ball from deep.", "Clermont change their defence to the drift to stop the wide game.", "The Racing bench has seen the problem: ..." The 1.9.20 lines named the coach or, with no coach, an English "The X coach" in every language; the new ones name the team.
- 1.9.20's rule is kept in aiadapt.ts as `legacyShift`, run only when the probe sets `AI_ADAPT.mode` to 'old'.

### Numbers (scripts/aiadaptprobe.ts, new, match area; 6 worlds, every league opponent home and away, 12 dice each, the manager on a fixed plan with a half-time change of dials in half the matches, plus AI-against-AI fixtures; 1,980 matches a rule on the same dice)

| rule | points | tries | blowouts | within 7 | comeback from 8+ down at 60' | manager win | AI changes a side a match |
|---|---|---|---|---|---|---|---|
| 1.9.20 (old) | 53.2 | 6.72 | 6.5% | 24.5% | 6.1% (of 1,387) | 58.7% | (one shift, rarely) |
| no change (off) | 52.9 | 6.67 | 6.0% | 24.4% | 5.5% (of 1,389) | 59.0% | 0 |
| this build (new) | 52.8 | 6.67 | 6.0% | 24.0% | 5.6% (of 1,390) | 58.2% | 1.21 |

- Changes by kind: chase 629, hard 649, protect 639, defence 303, counter 288 (manager only), set piece 92, breakdown 50. By coach: stubborn 0.66 a match, analyst 1.44, reactive 1.79; never more than three.
- The manager's margin, this build against no change on the same fixtures: -0.15 points a match (standard error 0.14). Win rate 59.0% to 58.2% (-0.8 points, noise about 0.9).
- Every change had its line at its minute and ahead of the minutes it changes (241 checked); the same match twice is the same match, and a reload with the half-time change in the record replays it (6 of 6).

**Honest reading.** The changes are visible and occasional, and they cost the manager a little, but less than the 1 to 3 points asked for, and they do not measurably raise comebacks or close games: a side eight down at the hour comes back about one time in eighteen with or without them (1.9.20's harsher shift read 6.1%, inside the noise). The engine is built so that no dial decides a match (a 5% unit swing for the last half hour is worth about half a point of margin, measured), so honest per-cent changes cannot do much more. Measured on a quick sample with every change two and a half times larger: the manager lost 1.5 points of win rate, comebacks still did not move. If the owner wants more bite, the size of each change is one table (MODE_M in aiadapt.ts) and the chance of acting another (WILL); the bands are wide enough for some of it.

### Checks
On the shared tree: typecheck, lint, textlint, langparity, keyprobe, i18nprobe, commprobe, orphancheck passed. Fingerprint rebaselined (two of the six AI-against-AI matches move where a coach acted; with the 1.9.20 rule the six are exactly as before; scripts/fingerprint.ts says why). Quick bandcheck passed: 49.0 points, 6.45 tries, 54.2% home, 1.9% draws, 5.4% blowouts (the 1.9.20 rule on the same tree: 49.0, 6.46, 54.1%, 2.0%, 5.9%). replayprobe, resumeprobe, noscumprobe, decideprobe, cardsprobe passed; `npx vitest run` 100 files, 715 tests passed (binpitch1921 among them). aiadaptprobe passes at full size and with PROBE_QUICK=1 (its statistical checks allow for the sample's own noise).

### For the owner
- The effect on the manager's results is about one point of win rate, below the 1 to 3 asked. More bite is MODE_M (sizes) and WILL (chance) in aiadapt.ts; say the word and it is tuned against bandcheck.
- The breakdown and set-piece fixes are rare (about one AI side in twenty a match), because the engine rarely shows a side losing either by a clear margin in the first half hour.
- AI-against-AI matches adapt too, so the world's results move a little (the fingerprint did); the bands are unchanged.

### Files and commits
- src/game/match/aiadapt.ts (new); control.ts (aiTacticShift out, the look before each tick); side.ts (`adapt`, `defOver`, `kickF`); setup.ts (`defOver` read, one hunk); subs.ts (aiAutoSubs takes a fresh-legs request and returns how many it made); scoring.ts (the hard chase's corner, one hunk); kickplay.ts (`kickF`, one hunk); six locales (comm.aiChaseHt, aiChase, aiChaseHard, aiChaseHardBench, aiProtect, aiBreakdown, aiBreakdownSub, aiSetPieceSub, aiScrumCalls, aiLineoutCalls, aiCounterDef, aiCounterDial, aiDefence); scripts/aiadaptprobe.ts (new), scripts/suite.sh and docs/testing.md (match area), scripts/fingerprint.ts.

## Owner ruling, 11 Dec 10:47: never give the read away
- "They have been reading our tape" (oppreport.readingYou, 1.8) is removed with its key in all six languages, alongside the read lines the pre-match agent took out. The manager learns he has been read from results only. The in-match commentary line when an AI side changes its approach stays: a crowd sees that.

## Owner follow-up, 11 Dec 19:36 (mauls, held up, the TMO)

### The report
A player, 11 Dec 2026: "Genuinely completely remove the held up tries, they seem to be so badly distributed and every single penalty lineout ends up being a driving maul which seems to always fail. Make it so that if it is going to be held up it still gets passed out. It also seems like a) the TMO check is always bad and b) is always nothing to do with what's on the screen."

### What was found (main, before)
- `kickToCorner` (scoring.ts) always made a maul. A drive that did not score was a coin flip between held up and another penalty, on top of one in ten that got over being held up. scripts/maulprobe.ts, 1,000 AI matches: 0.38 corner calls a match, all mauls; try 35.4%, held up 34.3%, another penalty 30.3%; 2.16 points a corner call against 2.34 a shot at goal (2.47 from inside the 22).
- Held up in open play (`heldUpTick`, 24% of eligible ticks near the line) 0.41 a match, the maul 0.13: 0.54 a match, one every other match.
- The TMO: 0.90 reviews and 0.13 forward-pass checks a match; 0.32 tries overturned and 0.12 ruled out for a forward pass, 0.44 a match. The question was picked by `(min + scorerId) % 7`, so a maul could be checked for offside at a kick nobody made. The review line carried nothing about the try, and a try ruled out has no try line, so its clip was a random run (overlap or phases): on 300 matches 88 of 294 reviewed or ruled-out clips did not show what the review was about (a touchline check finishing 50 m in, a maul ruled out drawn as a run).

### What changed
- **The corner has options** (scoring.ts `cornerPlay`). Mostly the maul; off the top to the backs, or a peel round the back of the maul, picked from the two sides' units (the pack against their defence and breakdown for the maul and the peel, the backs' attack against their defence for the strike) and the playbook (`cornerCalls`, commentary.ts: a lineout strike in the book makes the strike likelier and adds its edge, as the tap's play does; a peel in the book does the same for the peel; the maul switch in the red-zone slot favours the maul). Picked on a hash of the world, the fixture, the side, the minute and the call's number: no draw.
- **The maul** (`maulDrive`). One draw as before: a try (0.26 plus 0.03 a point of pack edge, less the league's read of the corner), held up over the line 25% (30% from 65' in a game within seven: the owner's "3 in 12", the late bump modest), pulled down for another penalty 12%, and the rest stall short.
- **"Use it"** (`useIt`). A stalled maul is not the end: the referee calls use it and the backs attack from five metres, one more draw: a try (0.26 plus 0.03 a point of backs' edge), held up in open play 4%, another penalty 10%, otherwise knocked on or turned over and cleared.
- **Off the top** (`offTheTop`): the backs' try chance from the 5 m lineout, 0.32 plus 0.035 a point of attack against defence plus the strike's edge; held up 3%, a penalty 10%, otherwise lost (stolen throw, knock-on, smashed behind the gain line). The try line names the move and the clip plays it from a lineout five metres out (`near`).
- **The peel** (`peel`): read off the pack and the backs both; held up 10%, a penalty 12%, otherwise stopped.
- **Held up in open play**: `HELD_UP_P` 0.24 to 0.16 (incidents.ts, its own dice). The restart is still the goal-line drop-out; the shared code is `heldUpOver` (scoring.ts).
- **The TMO asks what fits the try** (`TMO_REASONS`, `TryFrom`). scoreTry knows where a try came from: the caller says (the corner's maul, peel, strike and use it, the tap), else the move that made it (a lineout, scrum or tap move; the maul switch is a maul), else a kick into their 22 by this side in the last four minutes (`atkKickMin`, kickplay.ts, a note, no draw), else phase play. The question is picked on a hash from those that apply, weighted to grounding: maul and peel only grounding and the lineout; a set-piece move grounding, a knock-on, a blocker, and the lineout for a lineout one; the touchline and the final pass only for phase play and the use-it phase; offside at the kick only after a kick. The forward pass is checked only on handled tries (as before, plus the strike off the top).
- **Fewer tries chalked off**: `TMO_OVERTURN` 33% to 14%, `FWD_PASS.rate` 2% to 1.2% of handled tries (90% of those still ruled out, the owner's 30 Sep rule). Reviews stay where they were.
- **The clip shows the try that was checked.** The review line carries `from`, `clip` (what to draw when the try line does not say: a maul for a maul or peel, a grubber for offside at the kick, a run out wide for the touchline, the final pass or a blocker, phases otherwise) and `wide`. build.ts draws a ruled-out try from it, puts a touchline or final-pass try by the flag, and a try that stands has its line swapped after the draw when it cannot be the try that was checked (lines.ts `fitReview`: a kick through for offside at the kick, a try out wide for the touchline, a handled try for a knock-on or a blocker). A maul ruled out as held up keeps the ball off the grass in the clip (`heldOver`). A ruled-out try was already a SUB line with fx NOTRY and the score unchanged: no TRY banner, no change on the scorebug; maulprobe now asserts it.
- **Tries kept on their band**: with fewer tries ruled out and fewer attacks held up, TRY_BASE 0.0730 to 0.0690 (tick.ts, the TMO's third adjustment of it, the other way from 1.7). Quick bandcheck: 6.68 tries at 0.0730 with the change, 6.47 at 0.0690.
- **Words, six languages**: the corner off the top (3), the peel (3), "use it" (3), the use-it phase lost (3) and its penalty (2), the strike's try (3, naming the move), the strike lost (3) and its penalty (2), the peel's try (3) and the peel stopped (2), naming the team as the old lines do; and six touchline lines for the manager's answer (`touch.topDelivers`, `peelDelivers`, `useItDelivers`, `useItNothing`, `cornerNothing`, `cornerRuledOut`; a corner try the TMO rules out now says so instead of "The maul gets there"). French with the non-breaking space before its punctuation; Afrikaans losgemaal and lynstaan as the existing lines have them.

### Numbers (scripts/maulprobe.ts, 1,000 AI matches, the same fixtures and dice before and after)

| | before (main) | after |
|---|---|---|
| corner calls a match | 0.38 | 0.40 |
| played as | maul 100% | maul 72%, off the top 22%, peel 7% |
| maul: try / held up / penalty / use it | 35% / 34% / 30% / 0 | 27% / 24% / 11% / 38% (use it: 10.5% of mauls a try, 22.5% lost, 4.6% a penalty, 0.7% held up) |
| off the top: try / lost / penalty / held up | | 40% / 49% / 8% / 3% |
| a try from the corner call | 35% | 37% |
| points a corner call | 2.16 | 2.44 |
| points a shot at goal (inside the 22) | 2.34 (2.47) | 2.31 (2.45) |
| held up a match (open play + corner) | 0.54 (0.41 + 0.13) | 0.35 (0.28 + 0.07) |
| TMO reviews a match (incl. forward-pass checks) | 1.02 | 1.02 |
| tries ruled out a match (incl. forward passes) | 0.44 | 0.20 |
| reviews with a reason that cannot apply | (not tracked; the reason was the minute) | 0 |
| clips that do not show what was reviewed (300 matches) | 88 of 294 | 0 of 309 |

The corner is now worth what a shot at goal from inside the 22 is worth (2.44 against 2.45), where it was 0.3 below; both remain real choices, and the strike off the top is the riskier one. A held-up try now comes about one match in three.

### Checks
typecheck, lint, textlint, langparity, keyprobe, i18nprobe, commprobe, commvoiceprobe, englishprobe, orphancheck (maulprobe in the match area, suite.sh and testing.md), incidentprobe --assert, fwdpassprobe (its floor now follows the rate: 100 at 2%, 60 at 1.2%; 64 found), hlprobe, highlightprobe, passprobe, bandcheck quick (49.1 points, 6.47 tries, 54.7% home, 1.7% draws, 5.9% blowouts), fingerprint (rebaselined, four of six moved, the reason is in scripts/fingerprint.ts), replayprobe, resumeprobe, decideprobe, cardsprobe, aiadaptprobe (quick), maulprobe (full and quick), `npx vitest run` 100 files, 715 tests.

frenchprobe fails on main before this work: it counts ten entries with a breakable space before their punctuation and names eight (matchday.momoTitle, comm.ycWhy_shoulder, comm.rcHead, rcTip, rcStamp, rcPunch, comm.binBack, comm.aiChaseHt), all from earlier 1.9.21 work. None of the new lines is among them; left as it was, not changed here.

### Store text
Not updated. The French 1.9.21 "What's new" is at 499 of 500 characters, so no line about the corner or the TMO fits without cutting something else (es 488, af 493, it 481).

### For the owner
- The shares: CORNER_W (maul 0.70, top 0.07, peel 0.06, before each side's units and playbook) in scoring.ts; most AI coaches have a lineout strike in their book, which is why off the top lands near a fifth.
- Held up: MAUL_HELD 0.25 and MAUL_HELD_CLOSE 0.30 (scoring.ts), HELD_UP_P 0.16 (incidents.ts).
- The TMO: TMO_OVERTURN 0.14, FWD_PASS.rate 0.012, and the questions each kind of try can get, TMO_REASONS (scoring.ts).
- The corner now edges the posts from inside the 22 by nothing (2.44 against 2.45); before it was 0.3 short. If the corner should stay a little the weaker call, the maul's base try chance (0.26) or the use-it phase's (0.26) is the number.

## Owner follow-up, 11 Dec 20:24 (the corner a bit riskier)
- "Yeah a bit riskier": the maul's base try chance 0.26 to 0.22 (scoring.ts maulDrive). maulprobe, 1,000 matches: 2.24 points a corner call (was 2.44) against 2.45 for a shot at goal inside the 22; a try from 34% of corner calls; mauls held up over the line 21%. Bandcheck and fingerprint unchanged, 715 tests pass.

## Player feedback 11 Dec 22:00: set-piece groups and kickers with the captain
A player, 11 Dec 2026: "Could you group the set pieces into categories and put kicking order in the team responsibilities bit with the captain."

### What changed
- **Moves in groups.** Tactics, Set Piece, Moves (`src/ui/MovesSection.tsx`) drew all 21 moves as one wall of chips. They now sit under four small headings, by the same tests the playbook slots use: open-play shapes (3), set-piece strikes (14), red-zone calls (the maul switch alone, since every strike is also a red-zone call and is shown once, under its first group), penalty plays (the three tap plays). An "Other moves" group is drawn only if a move fits none; none does today. A tapped empty slot still shows only the moves that fit it, as one list. The Lineout & Scrum view already has a heading per call and the Kicking view a heading per choice, so both were left as they are.
- **Goal kickers on the leadership card.** The first and second goal kicker moved from Tactics, Set Piece, Kicking to the Team screen's leadership card (`src/ui/screens/Selection.tsx`), as "First goal kicker" and "Second goal kicker" rows under the captain and vice, opening the same kind of sheet: the whole squad by goal kicking, men who cannot play this week marked, "Assistant picks" to clear it. Same data (`tactic.kickers`). Nothing is left on Tactics. The rule line ("The first kicker takes every kick...") is now at the top of the sheet: on the card it took the Team page to 3.03 screenfuls at 844x390, over scrollaudit's limit of three.
- The leadership jobs are one grid now: one column on a phone held up; on its side captain beside vice and first kicker beside second, so the Team page stays at 2.98 screenfuls there (2.97 before).
- The two coaching tips that sent the manager to Set Piece for the kicking order (`coachfix.kickOrderHow`, `coachfix.teeHow`) now say the leadership card on the Team screen. Nothing else linked to the old place; the handbook never named it.
- New text in six languages: `moves.group*`, `selection.kickerFirst`, `selection.kickerSecond`. `kickerNote`, `kickerSheetSub` and `assistantPicks` moved from `tacticsScreen` to `selection` with their wording unchanged; `tacticsScreen.goalKickers`, `first` and `second` went. `releaseaudit` reads the moved key.

### Tests
- `setpieceui`: the four groups in order, each move once (21), the expected members, no headings on a tapped slot's list, Show all brings the groups back; no kicker rows on the Kicking view; on the Team screen the rows read C, VC, first kicker, second kicker, the sheet carries the rule, is the whole squad in goal-kicking order, a name sets the first kicker and the row says so, "Assistant picks" clears the second.
- `screensave` (the kicker row's choice is marked for saving) and `tapsize` (the Kicking view measured by its tiles; the kicker rows with Team) point at the new place.
- Passed: typecheck, lint, textlint, langparity, keyprobe, i18nprobe, orphancheck, vitest (100 files, 715 tests), build, setpieceui, screensave, tapsize, scrollaudit, overlapaudit, smalltype, keyscreen, nightcontrast.
- Screenshots: `docs/shots/ui-setpiece-groups/` (phone 390x844 day and night, tablet 820x1180 day): the Moves card and screen, the leadership card, the kicker sheet.

## Player feedback 11 Dec 22:46: an HIA stand-in may come on again
- "If you do get HIA, the player who comes on, if [the] player passes, the one who came on can't come back on." Law 3: a temporary replacement has not been replaced. When the assessed man passes and returns, his stand-in goes back to the bench and may still come on (side.ts `hiaStood`, `usedUp`; the squad sheet, touchline and match panels use it). Come on again and replaced again, he is done; a man tactically replaced still cannot return.
- `scripts/hiastandin.ts`: 8 passed HIAs found, 8 stand-ins came back on, 8 refused a third time, the old rule held in 8. Fingerprint unchanged, bandcheck, replay, resume and decide probes pass, 715 tests pass.

## Owner follow-up, 11 Dec 23:35 (favourites win as often as in real rugby)

### The finding
Over 1,000 AI matches in four worlds (strength = average current ability of each club's best 23 fit seniors), the side stronger by more than 1.5 won only 63.6%; a home side clearly stronger (gap over 4) 72% at home, an away side clearly stronger only 62%, even matchups 57% to the home side. Real rugby: betting favourites win about 75% (URC 74.8% in 2016-17, 75.7% in 2017-18, olbg.com). One fixture replayed 60 times: margin sd 20, -48 to +47.

### Where strength turns into play
Every tick each side's try chance is `TRY_BASE x ratio^2.6 x` the move, style, contest and set-piece factors, where `ratio` is the attack unit against the defence unit times the home lean, the men on the pitch and field position (tick.ts). The units are the players' attributes with the tactics, talk, fitness and coaching on top (selection.ts teamUnits, setup.ts). The penalty window does not read strength at all, and the contest layer is centred, so the unit edge is the one place a squad's quality reaches the scoreboard.

### What changed (one lever, two companions)
- **The edge is raised to a power** (`STRENGTH.pow` 1.55, tick.ts): `ratio` now carries `(att / def)^0.55` more. Only the attack against the defence: the home lean, a man in the bin and field position are worth what they were. Raising the home lean with it was tried (home even-match share 59%, bandcheck home 56%) and dropped.
- **The garbage-time damp starts at a lead of 20, not 28** (`STRENGTH.dampFrom`): with the steeper edge, the 8+ gap matches went over 40 points 15% of the time (11% before) and the pooled routs to 8.8%; starting the damp earlier brings them back to where they were.
- **TRY_BASE 0.0690 to 0.0662** (`STRENGTH.tryBase`): the curve is convex, so it hands out more tries; this keeps the rate on 6.5.

### Numbers (scripts/favprobe.ts, the owner's measurement; 1.9.21 before against after)
| | before | after (1,000) | after (5,446) |
|---|---|---|---|
| favourites (gap > 1.5) win | 67.2% to 68.0% (this probe's samples; owner's 63.6%) | 73.3% | 73.0% |
| home clearly stronger (gap > 4) | 77.9% to 78.6% | 84.5% | 83.7% |
| away clearly stronger (gap > 4) | 66.8% to 69.1% | 77.7% | 77.4% |
| even (gap 1.5 or less), home wins | 56.3% to 58.4% | 53.1% | 55.8% |
| favourite beaten (upsets) | 30.3% | 25.3% | 25.6% |
| margins within 7 / 8-14 / 15-28 / 29+ | 24.7 / 21.8 / 32.9 / 20.6% | 20.0 / 18.7 / 36.6 / 24.7% | 21.8 / 19.5 / 35.7 / 23.0% |
| over 40 | 5.5% | 7.3% | 5.5% |
| one fixture 60 times (valence v angouleme) | sd 15.4, -38 to 33, home 23 of 60 | sd 16.0, -37 to 33, home 25 of 60 | |

By gap (5,446 matches after, against the same sample size before): 1.5-4 the favourite wins 61.6% (57.9%), 4-8 76.1% (69.9%), 8+ 87.6% (79.3%). The even-match home share is the noisiest figure (about 1.5 points of standard error on 1,200 matches; repeated runs read 53 to 57%). The margins: this pool is every AI league in four worlds, lower tiers included, and had fewer close games than the top flight (about a third within 7) before the change too; it lost about 2 points of the within-7 share, to 15-28. Routs are where they were.

**bandcheck (full, eight worlds):** before 49.0 points, 6.47 tries, 55.2% home, 1.9% draws, 5.7% blowouts; after 49.0, 6.44, 54.0%, 1.8%, 5.7%.

### Owner, 11 Dec 23:53: "Every decision has an impact. Every call affects the results."
**scripts/decisionprobe.ts** (new, match area, LONG): Bayonne against every league opponent home and away, six dice each, every decision played both ways on the same dice (decisions do not stir the dice here, day.ts `STIR`, a probe hook), each pair with 1.9.20's numbers and with this build's. The measure is the expected margin (the try chances each side was given, at seven a try), because the realised score parts between two arms at the first differing roll; realised margins are printed too. Points a match the better call is worth, before and after (full run):

| decision | before | after |
|---|---|---|
| talk: best-received pre-match talk against worst | 5.6 | 9.7 |
| tactic: attack that suits their defence against one that does not | 2.0 (2.4 in a second run) | 2.6 (2.9) |
| subs: five fresh legs like for like at 56' against none | 2.4 | 3.1 |
| set piece: the drilled maul and shove called against the least drilled calls | 2.3 | 3.0 |
| penalty: posts in range (corner late when chasing) against tapping every one, per call | 0.9 | 0.1 (see below) |
| position: fly-half at 10, wing on the wing, against the two swapped | 1.8 (2.1 in another run) | 1.5 (1.6 and 2.2 in two other runs) |
| rest: five tired starters (45%) rested for fresh men within three of their ability | -0.3 | 0.6 |

What it took:
- **The styles' edge grows with the units** (`STRENGTH.sty` 1.55, tick.ts): the matchup, the fit of the men to the plan and the weather multiply the try chance directly (styles.ts styleTick), so they did not grow with the unit edge while the dials a style sets did; the tactic call fell from 2.4 to 1.2 points. Raising MATCH_K to 0.06 or 0.07 was tried and gave 1.5 and 1.9; the style factor raised to the same power as the units gives 2.6 to 2.9.
- **A failed tap gives the ground back** (scoring.ts `TAP_FAIL.keep` 0.6): the penalty call had no effect over a match. Call for call the posts were already worth more (a tap from 40 to 50 metres 1.05 points against 2.3 to 2.4 at the posts, unchanged by this work), but a tap that came to nothing left the side camped where the penalty was given, so tapping every penalty was worth as much over a match as the posts (1.9.20 rules, 416 matches each: always posts -7.5 a match, always tap -7.3). Now play goes 40% of the way back toward halfway, as after a kick at goal: always posts -7.1, always tap -9.0. The per-call column above moves with which penalties each arm happens to be given (its standard error is 0.4); the direct per-call table (Bayonne, 12 reps) is the same before and after.
- **Rest** had no effect in the realised or expected margin before (Stage 2's 60% craft floor and the kick-off tank's floor mean a man at 45% plays almost like one at 60%). After, it is about half a point, from the stronger unit edge alone. Lowering the craft floor to 50 was tried and moved it by 0.1 (noise), so Stage 2's floor stays. Resting also spares injuries, which no margin counts.
- Set piece: on a new world's playbook every call is close to orthodox (the best and worst lineout calls are x1.00 and x0.95 on the unit) and the call was worth nothing measurable (0.0 before and after). A manager who has drilled a call is the real case, so the probe drills the maul and the shove: then it is 2.3 before and 3.0 after. No engine change.

decisionprobe asserts each better call is worth more than nothing after the change, and no less than before beyond two standard errors of the pair. PROBE_QUICK runs two dice a fixture.

### The manager's side
- **adaptprobe** (quick, passed): Toulouse with one plan 74.4% unread, read late 65.6% (8.9 points, band 4 to 10; 6.1 on the evening's full run before this); Bayonne (34%) and Vannes never read; the ceiling leaves a clearly stronger side 39% at worst (owner's floor a third).
- **aiadaptprobe** (quick), **cardsprobe** (1.45 yellows, 0.104 reds a match), **maulprobe** (quick), **replayprobe**, **resumeprobe**, **decideprobe**: passed.
- **seasonswing** (three seeds, four seasons, width and drift; `STRENGTH_1920=1` plays 1.9.20's curve and tap; finish / won / board, season means):
  - Toulouse before: 2.3 / 23.3 / 66, 2.7 / 22.7 / 70, 4.7 / 18.7 / 39, 5.5 / 19.0 / 31; one sacked (seed 11, season four).
  - Toulouse after: 5.0 / 20.3 / 41, 2.5 / 28.0 / 74, 1.0 / 28.5 / 98, 2.5 / 23.5 / 92; one sacked (seed 3, in season two after third in season one).
  - Bayonne before: 8.0 / 14.7 / 53, 11.0 / 13.7 / 35, 9.3 / 11.3 / 32, 12.0 / 8.0 / 8; two sacked in season four.
  - Bayonne after: 8.3 / 17.7 / 67, 4.7 / 18.3 / 78, 12.0 / 12.0 / 28; three sacked (seasons three, three and four), after finishes of 4th, 2nd and 4th along the way.
  The top club, once settled, wins more (28 a season in seasons two and three against 23); the mid club is not hopeless (second and fourth places in season two) but swings harder. Three seeds cannot separate these runs (one changed match re-deals a season), as every seasonswing note this week has said.

### Checks
typecheck, lint, orphancheck (favprobe and decisionprobe in the match area, decisionprobe LONG, docs/testing.md), fingerprint (rebaselined, five of six moved, the reason in scripts/fingerprint.ts), bandcheck full, favprobe (full and quick), decisionprobe (full), replayprobe, resumeprobe, decideprobe, cardsprobe, maulprobe (quick), aiadaptprobe (quick), adaptprobe (quick), `npx vitest run` 100 files, 715 tests passed.

### For the owner
- The strength of the edge is one number (`STRENGTH.pow` 1.55); 1.45 gives favourites about 72%, 1.55 about 73%, 2.0 about 79% with routs and the home share out of band.
- Close games: about 22% of this pool is within 7 after, 25% before; real top flights about a third. More close games needs less scoring noise, not a weaker favourite; not touched.
- The mid club's careers swing harder in three seeds; ten or more seeds would say whether that is real.
- Not run: the browser harnesses (nothing in the UI changed), the full Gate.

### Files and commits
- tick.ts (`STRENGTH`: the edge, the damp, TRY_BASE, the styles' power), scoring.ts (`TAP_FAIL`), day.ts (`STIR`, probe hook), scripts/favprobe.ts and scripts/decisionprobe.ts (new), scripts/seasonswing.ts (`STRENGTH_1920`), scripts/fingerprint.ts, scripts/suite.sh, docs/testing.md.

## Final check, 12 Dec 05:20
- Every check run on main 445b250: typecheck, lint, build, 715 tests, fingerprint, bandcheck, favprobe, decisionprobe, cardsprobe, maulprobe, replay, resume, decide, hiastandin, squad2627probe, dataaudit, freeagentcap, adaptprobe, aiadaptprobe, hoardprobe, orphancheck all passed.
- moodbite failed one check after the favourites change: on seed 3 an unhappy squad started 5 new feuds against a content squad's 4, though its feud stories ran 21 against 4 (16 were "still frosty" sequels). The check now counts feud stories (new rifts and sequels), which is what the manager sees; quick and full runs pass.

## Owner follow-up, 12 Dec 09:21 (final fixes before release)

The owner's rule (12 Dec 09:23) governed every number here: "Team set up, tactics, strength, should be key and then factors like weather, opposition tactics, referee should impact the game and help cause upsets." Where the targets conflicted, decisions came first (the coordinator's ruling).

### What changed
- **Team talk** (teamtalk.ts): cap and slopes scaled by 0.8 together (TALK_CAP 0.12 to 0.096, slopes 0.2/0.15 to 0.16/0.12). decisionprobe now asserts the best talk against the worst at 4.5 to 7 points a match.
- **Strength and game management** (tick.ts STRENGTH): the edge's power 1.55 to 2.8, the styles' power 1.55 to 1.9, TRY_BASE 0.0662 to 0.0570, the garbage-time damp from 20 to 18, a 3% home edge on the ratio. From the 48th minute a side more than 2 up plays for territory and the posts (its try chance down by up to 50%, full at ten up) and the side behind chases (up by up to 60%).
- **Weather** (styles.ts COND_K, tick.ts wxLevel): a wet or windy day blunts the stronger side's edge (up to 35% of the exponent), the wet suits the direct and kicking games and costs the wide and offload games (about 10-12% at full wet, then the styles' power), and wind favours the carrying games.
- **Opposition tactics**: between two AI sides the weaker side's coach often sets his defence and attack to meet the favourite's (begin.ts underdogPlan: analyst 4 in 5, reactive 3 in 5, stubborn 1 in 5, only when clearly weaker on the day's units). A plan that suits the matchup is worth a little more to the weaker side (tick.ts dogPlan, at most about +24%). The matchup is 0.09 a step (0.04).
- **Referee**: a strict whistle levels the edge (refLevel 0.33) and a lenient one lets the better side run; the scrum and breakdown dials now suit styles (styles.ts refStyleF: a scrum pedant suits the set-piece attacks, a whistle that lets the jackal work slows the quick-ball attacks and rewards a contest defence), within about 12% at the panel's extremes.
- **Sin bin**: a missing man takes 14% of the side's strength (10%), and the defence a man short gives up more try chance (STRENGTH.binTry 2.4 a man, half that off the short side's attack). CARD_SHARE 0.75 to 0.85 keeps the yellow rate where it was.
- **Selection** (selection.ts OUT_POS_K 0.5): a man out of position plays below himself in the match (0.96 in a listed second position, 0.9 in a neighbouring one, 0.775 elsewhere; before, only his attributes counted).
- **Fatigue** (selection.ts): TANK_K 0.75 to 1.0, FIT_W 0.22 to 0.3, craft floor 60 to 50. This partly walks back the 8 Dec feedback "ability still decides": a man at 45% now plays like one at 50%, not 60%, and starts with less in the tank. Without it, resting five tired men read about nothing.
- **Board targets by strength rank** (chairman.ts, season/board.ts): the aim is the first rung of the ladder at or below the squad's rank in its league (best squad the title, 2nd top two, 3rd-4th top four, 5th-6th playoffs, 7th top half, then stay up, then not bottom); the kind of job can only ease it. Patience and the weight of a result read the smaller of the club's stature and what its squad rank makes it (boardStature), and a result is judged against the two squads' depth, not their names.
- **Probes**: favprobe measures what the weather, the opposition plan and the referee each add to the upsets (each switched off in turn on the same fixtures and dice, four sets), asserts each is positive beyond two standard errors and the three together at least 4 points. cardsprobe measures a bin's ten minutes. teamtalkprobe follows the Stage 1 dice rule (a talk stirs the dice; one draw, a new stream, a reload replays it) and switches the stir off only for its paired measurement. referee.ts REF_HOOK and begin.ts DOG_PLAN are probe hooks the game never writes.

### Before and after
| | main 445b250 | this build |
|---|---|---|
| favourites (gap > 1.5) | 73.3% | 70.5% |
| home clearly stronger | 84.5% | 77.4% |
| away clearly stronger | 77.7% | 73.8% |
| upsets | 25.3% | 28.7% |
| within 7 | 20.0% | 22.4% |
| one fixture 60 times, sd | 16.0 | 14.3 |
| bandcheck points / tries / home / draws / blowouts | 49.0 / 6.44 / 54.0 / 1.8 / 5.7 | 48.7 / 6.38 / 53.5 / 2.3 / 2.7 |
| yellows / reds a match | 1.45 / 0.104 | 1.49 / 0.111 |
| a bin's ten minutes, points to the fifteen | 2.19 | 3.79 |

Where the upsets come from (favprobe, four sets of dice): the weather adds 1.6 points (se 0.7), the opposition plan 2.5 (0.8), the referee 1.2 (0.8), all three together 4.3; with all three neutral 25.4% of favourites are beaten.

decisionprobe, points a match the better call is worth (main / this build, full run):
| decision | main | this build |
|---|---|---|
| talk | 9.66 | 4.56 |
| tactic | 2.60 | 4.08 |
| subs | 3.06 | 2.05 |
| set piece | 2.96 | 3.66 |
| penalty | 0.12 | 0.61 |
| position (selection) | 1.46 | 3.28 |
| rest | 0.62 | 0.84 |

A single run's standard error is 0.4 to 1.1 a decision. On 18 reps: position 3.82 (se about 0.6) and tactic 3.10 with the out-of-position factor in; rest 0.46 (se about 0.4) with the fatigue settings above.

### The trade-offs, plainly
- **Close games against decisions.** Strong game management (a lead over 2 losing up to 90% of its try chance from 40', the chase up 115%, the power at 7) put 28.8% of games within 7 with favourites at 73.0% and the three sources adding 7.5 points (each about 4), dice-only upsets at 18.1%. But a better call builds a lead and the lead is then managed away: selection fell to 0.50 points and resting tired men to -0.47. The owner's rule puts decisions first, so management is moderate and close games are 22-25% (20.0% on main), not 28-33%.
- **Strength against decisions.** Above a power of about 2.5-3 picking men in their positions and resting tired men stopped being worth anything, so the edge could not rise to pay for the upsets the three sources add; the favourites' bands moved to 70-75%, 77-83% at home and 71-78% away. Selection now carries real weight (OUT_POS_K), which brought them back up from about 68%.
- **The dice.** Cutting the per-phase noise not tied to a decision or a condition (the line's dice, the contest's try tilt, the day's form and plan spread) did not move the dice-only upset rate (23% either way): it sits in the try rolls themselves and in favprobe's measure of strength (the best 23's ability), not in noise that can be trimmed.
- **The same fixture replayed**: the floor is now sd 8 (was 12); the strong-management build read 8.4. This build reads about 14.
- **Leicester in tests/preseasonplan.test.ts** (seed 3) finishes bottom: its squad ranks 8th of 10 (75.5; only Exeter and Newcastle weaker), it won 1 of its first 8 and 7 of its last 11. The plan window correctly shuts for its play-off week; the test now expects that.

### Not met at release
- **favprobe, close games**: 22.4% within 7 against a floor of 24 (the run before the fatigue change read 24.8%; 20.0% on main). Not loosened.
- **favprobe, the referee**: adds 1.2 points of upsets (se 0.8), short of the asserted two standard errors; the run before the fatigue change read +2.0 (se 0.8). The weather (+1.6) and the plan (+2.5) pass; all three together +4.3 against a floor of 4.
- **teamtalkprobe, three balance checks** in its paired section: the even-game swing is 20.2pp (band 8 to 20, target 10 to 18); a wrong talk costs an underdog 6.5pp against an even side's 13.1pp (the probe wants at least as much); and a habit of silence is no longer smaller than a badly judged talk. The dice-rule checks (section 1, the four that had failed since 1.9.20) all pass. The talk is 4.56 points a match in decisionprobe, inside its new band.
- **seasonswing**: Bayonne sacked in 1 of 3 seeds (seed 11, season three), from 3 of 3; Toulouse 1 of 3 (seed 11, season four, after a title in season three). Bayonne season means: finish 7.7, 8.3, 11.5, 13.0, so the slide over four seasons is still there.

### Checks
Final build, all on this tree: typecheck, lint, build passed; vitest full run 714 of 715 passed, the one failure tests/condition.test.ts, which hard-coded TANK_K 0.75's figures; made to follow TANK_K and rerun with preseasonplan.test.ts (above) and fingerprint.test.ts, 18 of 18 passed; fingerprint rebaselined and passed (all six moved, the reason in scripts/fingerprint.ts); orphancheck, bandcheck, cardsprobe, maulprobe, replayprobe, resumeprobe, decideprobe, hiastandin, squad2627probe, dataaudit, freeagentcap, decisionprobe (full) passed; adaptprobe, aiadaptprobe, hoardprobe, moodbite passed (quick, as on 12 Dec 05:20; adaptprobe Toulouse late cost 5.6, band 4 to 10). favprobe failed 2 and teamtalkprobe 3, as listed above.

## Owner follow-up, 12 Dec 17:28 (release call and salary cap remover)

- Owner's call: merge everything done for release tonight. The misses listed in the section above ship as known and are written down there: close games 22.4% against the floor of 24, the referee's upset effect not clearly above zero (+1.2, se 0.8), three teamtalkprobe balance checks, and one seasonswing seed where Toulouse's manager is sacked the season after a title. They are first in line for 1.9.22.
- Player report (12 Dec): "I bought the one time salary cap remover. The purchase has not been applied to the save." The purchase had worked; buying only granted the entitlement, and the save needed a second tap on "Activate on this career". A purchase made with a career open now signs the charter on that career at once (Supporter row and the Boardroom desk). The two-tap Activate stays for a receipt already owned and a new save.

## CI regressions after the 12 Dec merge

The Gate on the merge of PR #141 failed 14 engine probes that were green before it (storeprobe fixed in #142). Branch ci-fix-1921. Each was run locally on main, and where needed on the commit before the merge, to tell a bug from a figure the owner moved on purpose.

### Real bugs, fixed in the code
- **depthprobe** (selection.ts teamUnits): the new out-of-position factor charged a tighthead at loosehead (effAt reads the other prop shirt as a neighbouring position, 0.9 of himself) and stacked on the specialist charge for a non-specialist prop (16% on the scrum became more). A prop now pays nothing in either prop shirt, and in the unit a specialist charge already covers (the props' and hooker's scrum, the hooker's lineout, the nine's attack and kicking) the specialist charge is his out-of-position cost; his other units still pay OUT_POS_K. Fingerprint unchanged.
- **analystprobe** (setup.ts, homework 0.09 to 0.13, now ANALYST_K): the fatigue settings (TANK_K 1.0, FIT_W 0.3, craft floor 50) made a fitness week worth more again, and following sound reads read -22.9 points a season against always preparing fitness. The same collapse as 16D, 1.8.0 and 1.8.14, with the same remedy. At 0.13: +29.4 over 48 seasons, ahead in 33.
- **careerarcprobe** (chairman.ts demandedFinish): the new squad-rank aim sat behind the career arc's probe switch, so with the arc off the board read its old stature aim and with it on the squad-rank aim; the two worlds' boards differed from week one, which moved the shared id counter by 32 and the fixtures from week 33. The rung is the board's rule and now stands either way; only the kind of job is the arc's. 0 and identical over 58 weeks.
- **commvoiceprobe** (scoring.ts): a conversion's words are drawn on the match's dice and never went through the commentary's memory, so two conversions a few lines apart could read the same. More tries close together (the bin's gap, the chase) took repeats from 0.94% to 1.03%. After the draw the next fresh line in the bank is used, so the stream is untouched: 0.79%.

### The owner's changes, bands moved with a reason in the probe
- **fatiguecap**: fresh 50s against tired 75s win 22.5% (35%) and 23.0% (25%), from 9.0% and 11.0%, by the 12 Dec fatigue call. Bound 22 to 28; the floor still cuts it from 35.5% and 44.5% with no floor.
- **auditprobe**: game management from the 48th minute takes late tries away by design (24.5% after the hour, 25.2% without it). The fatigue floor of 25.0% is now asserted with management off; with it on, the probe asserts it stays above flat play (23.7%).
- **careerarcprobe, the newcomer's aim**: the 12 Dec rule says a newcomer asks no more than its squad can give, so the check that it asks more than its stature is turned round with the rule.
- **chargeprobe**: the edge's power and the bin put more tries in one-sided games (8,271 to 8,566 tries over the 1,200 matches) and the long tail of lines with them. The band's top moves from 165 to 170 lines, 95% still required; the mean is 148.7 (147.6).
- **packprobe**: the side that makes no changes, the drain itself, is unchanged (36.6 against 36.9). The home side's figure includes the AI's bench, which now makes 6.3 changes a match (6.0), so it ends fresher: its baseline moves from 53.3 to 56.1, same width.

### Neither: probes made steadier, band unchanged
- **awaymoraleprobe**: the stream picked a man with 4 games of 6, inside the bench drag's three-game grace for the first week, so he paid one week where the claim is about two. The probe now picks a man the drag applies to from week one.
- **econparity**: the women's step against the men's read 1.40 on one world (1.35 before the merge); with the board change reverted it still read 1.40, so it is the season's results moving one median club's budget by £100k. Seeds 100 to 102 read 1.30, 1.38, 1.37. The step is now the mean over seeds 99 to 101; the band stays 0.7 to 1.4.
- **starveprobe**: starve was +2.94 a match against +1.96 for the best other plan on the merge, about one standard error. On this branch it reads +1.10 against +4.78 and passes. No change made.
- **pointsprobe**: on the merge the empty ground's board sat 4.0 points above the full one where the football was equal (7 worlds); with the board change reverted it read 4.2, so the board change is not the cause. On this branch it passes (-28.1 over 5 like worlds). No change made; the claim rests on few worlds and is worth a bigger sample in 1.9.22.

### Still failing, as shipped
- **favprobe** (full run): close games 23.0% against the floor of 24 and the referee +1.2 (se 0.8), the two misses the owner shipped as known. The weather (+1.8) and the plan (+2.6) pass, all three +4.7. The Gate runs it with PROBE_QUICK (2 sets, 300 matches), where the per-source checks cannot reach two standard errors; not changed. Bands: favourites 70.1% (70.5 on the merge), home 77.7% (77.4), away 71.5% (73.8), all inside.

### Checks
On this branch: typecheck, lint, build passed; vitest 715 of 715 (100 files); fingerprint unchanged; bandcheck 48.7 points, 6.38 tries, 53.8% home, 2.4% draws, 2.5% blowouts (all inside); decisionprobe, cardsprobe, depthprobe, analystprobe, careerarcprobe, econparity, awaymoraleprobe, packprobe, pointsprobe, starveprobe, chargeprobe, commvoiceprobe, fatiguecap, auditprobe passed; favprobe failed the two known misses above; suite.sh smoke passed (11 of 11). decisionprobe, points a match: talk 4.57, tactic 4.08, subs 2.12, set piece 3.67, penalty 0.62, position 3.28, rest 0.90.

### Probes already failing on main (owner, 21:33: "All issues should be fixed")
Fixed in the code:
- **sheetprobe**: the opening trim (trimToLimit) sends men to the academy after the sheets are picked and left their shirt empty (Bath opened with shirt 19 blank). The hole is now repaired at once (repairSheet, no draw). Fingerprint unchanged.
- **rivalbidprobe**: the Player screen filled the terms box with personalTermsDemand, but signOnTerms judges against buyTermsDemand (rounded up to £50), so offering exactly what the camp opened at could be turned down as too low. The box now opens at buyTermsDemand; the probe offers that figure.
- **frenchprobe**: ten French entries had a breakable space before : ! ? (no-break space now).
- **handbookprobe**: the TMO entry still said "roughly a third" are chalked off; TMO_OVERTURN has been 0.14 since 11 Dec. Six languages now say about one in seven.
- **valuationprobe**: the probe computed the minutes term with a flat -0.10 for a man with two starts or fewer, but ageing.ts has scaled that by his benchDrag since 1.8.0. Read as the game applies it, the term averaged -0.0100 on the 2026-27 young pros; MINUTES_CENTRE 0.015 to 0.005 puts it at 0.0000. (A first attempt at 0.0015, centred on the probe's old formula, pushed freeagentcap over its bounds, 9.27 stars a window week against 7; at 0.005 it reads 5.93.)
Stale expectations, with the reason in each probe:
- **fixprobe**: the kicking order moved to Leadership on the Team screen on 11 Dec; the probe's list of controls now knows it.
- **careerloop**: World Rugby dropped the home weighting from 1 July 2026 (natrank.ts HOME_EDGE 0), so a home draw between equals moves nothing.
- **billprobe**: seed 77's ninth league match is now a derby, which rightly outranks the run; the probe finds a world where it is not.
- **acadprobe**: since the opening trim, an academy holds 27 scholars plus the real seniors sent down (Bath 33 = 27 + 6); the probe counts the scholars.
- **devprojectprobe**: the user's squad no longer has a quick handler slow at the set piece; the probe takes the first in the world.
- **exileprobe**: the sacked manager's physio was checked against a fixed 25-point week; this man's own recovery is 26. Now paired: a level-3 physio and none give the same week (66 and 66).
Not fixed tonight, needing the owner's call:
- **teamtalkprobe** (3 balance checks) and **favprobe** (close games, the referee): the misses shipped as known at 17:28; they need tuning runs against decisionprobe.
- **capprobe** (fixed later on the owner's order): CAP_OVER_MEDIAN 1.16 to 1.145, a small economy shift. Every division's median-rule cap is about 1.3% lower; the opening floor still keeps every club out of breach. The Premiership's biggest spender is now at 95% (94%). 1.14 left 13 of 123 clubs over the line after five seasons (limit 12); 1.145 leaves 9 (6 at 1.16). The probe now reads the constant instead of a hard-coded 1.16. econparity, freeagentcap, hoardprobe and squad2627probe pass with it.

### favprobe and teamtalkprobe, tried and not changed
- **favprobe**: with STRENGTH.refLevel 0.6 (from 0.33) the referee adds +2.7 points of upsets (se 0.8) and every check passes, close games included; but favourites fall to 68.6% and away to 69.2%, under the 70-75 and 71-78 bands (they pass only by the probe's one-standard-error widening). refLevel 0.45 moved the referee only to +1.3. Adding pow 3.0 and more game management did not bring favourites back (68.5%) and the plan dropped to +1.5. Every extra point of upsets from a source comes off the favourites, the trade written down at 09:21; not changed without the owner's choice between the two.
- **teamtalkprobe**: the even-game swing (20.9pp), a wrong talk costing an underdog less than an even side (6.5pp against 12.8pp) and a habit of silence costing 8.6pp (limit 8) all come from the edge's power of 2.8 amplifying small multipliers. Each needs tuning runs against decisionprobe's talk band; not changed tonight.

### The four Gate failures on de4ad67 (13 Dec)
- **bondsprobe**, fixed in the code (alerts.ts). The dressing-room alerts (low morale, try drought, slump, 1.9.13) only tell the manager what the week holds, but each took a whole id from state.nextId. The ledger lifts a man's morale in one twin and not the other, so a low-morale alert fired in one world only (w0.44) and the knockout ties minted after it carried different ids, while every AI result in the run matched. The prop fix in selection.ts (a8c110c) moved the stream so this landed after the last AI result; on main the twins part earlier (w0.38) and the list check is skipped. The alerts now file on a held id (heldnews.ts), like memory, bonds, room and fallout. Fingerprint unchanged.
- **moodbite**, not caused by a commit. The content room's feud count is dice: over 16 worlds (two seasons, mood held at 7.5) main and this branch both average 4.4 new feuds, and 4 of 16 go past the probe's 5 on each; every code change only moves which worlds those are (seed 3 read 5 on main, 6, 6, 5, 8, 8, 8 across this branch's commits, 6 after the alerts fix, and seed 31 now 6). SPARK_CONTENT 0.05 makes 2.2 a season, above the "about 1.7" first measured; 0.04 and 0.035 averaged 3.8 and 3.6 and still left seed 31 at 6. Not changed: it needs the owner's call (a lower rate, a cap of two a season, or more worlds in the probe).
- **perfprobe**, failing on every Gate since 11 Dec 12:35, not this branch. The ten-season save is 12,050,005 characters against a limit of 12,000,000 (11.49 in the probe's MB, which divides by 1,048,576). On 10 Dec it was 11,989,137; the 61k is careers and injury logs (more men with longer records), no new field. Not changed.
- **respectprobe**, failing on every Gate since 11 Dec 12:35, not this branch. Since the owner's 11 Dec reads (counterStyle, habitRead, facetRead), a coach writes vsUser at any standing when he has read the manager's tape, and the probe counts any vsUser as a respect plan and takes the reads off with the plan in its "without" arm. So a new name's 45 "plans" are tape reads at respect 0, and the 1.3pp is what the reads cost him. A stale measurement after an owner-approved change; not changed.
- **freeagentcap** failed on the Gate after the alerts fix (7.13 stars a window week, limit 7; 5.93 on de4ad67). One world, and dice: over 16 worlds the mean is 5.66 after the fix and 5.60 before, 2 and 3 worlds above 7. Not changed.
Checks after the fix: typecheck, lint passed; vitest 715 of 715 (100 files); fingerprint unchanged; bandcheck 48.7 points, 6.39 tries, 53.6% home, 2.3% draws, 2.5% blowouts; decisionprobe, cardsprobe, capprobe, sheetprobe, analystprobe (+31.5 over 48 seasons), careerarcprobe, depthprobe and bondsprobe passed.

## Owner approvals, 13 Dec 07:14

The owner approved six changes in chat on 13 Dec at 07:14: "Yes to 68%" for the referee and the favourites' bands, then "Yes to all five" for the other five. Each is a separate commit on ci-fix-1921, with the approval and the reason written into the code or probe it changes.

### 1. The referee helps cause upsets (tick.ts, favprobe, fingerprint)
STRENGTH.refLevel 0.33 to 0.6, by the owner's 12 Dec 09:23 rule that the referee helps cause upsets. Every extra point of upsets comes off the favourites, so favprobe's bands move: favourites 68-74% (was 70-75), away 69-77% (was 71-78), home stays 77-83%. Quick mode (the Gate's PROBE_QUICK run: 300 matches, 2 sets of dice) now asserts the three sources together and the bands; one source's paired difference has a standard error of about 1.6 points there, so a source adding 2 to 3 points cannot clear two standard errors (the weather read -0.6, se 1.6). Each source on its own is still checked in the full run. Fingerprint rebaselined: three of six results move.

| favprobe, full run | before (this branch, 12 Dec) | after |
|---|---|---|
| favourites (gap over 1.5) | 70.1% | 68.6% |
| home clearly stronger | 77.7% | 78.8% |
| away clearly stronger | 71.5% | 69.2% |
| within 7 (floor 24%) | 23.0% | 27.1% |
| the referee adds | +1.2 (se 0.8) | +2.7 (se 0.8) |
| the weather adds | +1.8 | +2.4 (se 0.7) |
| the opposition plan adds | +2.6 | +1.6 (se 0.8) |
| all three | +4.7 | +6.2 (se 0.8) |

Quick run after: favourites 70.1%, home 81.5%, away 67.1% (inside its two-error widening), within 7 25.7%, all three +5.4 (se 2.1). Both modes pass.

bandcheck: 48.7 points, 6.39 tries, 53.6% home, 2.3% draws, 2.5% blowouts before; 48.3, 6.32, 53.5%, 2.1%, 2.7% after.

### 2. The team talk (teamtalk.ts, teamtalkprobe, decisionprobe)
The cap and both slopes are scaled by TALK_SCALE 0.95 (cap 0.096 to 0.0912). An underdog's downside stake TALK_UNDERDOG_DOWN goes from 0.75 to 3.0, because underdogs have more riding on the dressing room and a side already likely to lose has less win rate left to lose; the stakes bound TALK_CAP_MAX widens from 0.17 to 0.36. The upside is unchanged. decisionprobe's talk floor moves from 4.5 to 4.0.

| teamtalkprobe, full run | before | after |
|---|---|---|
| even-game swing (band 8-20) | 20.2 to 20.9pp | 16.8pp |
| favourites' swing | | 13.9pp |
| a wrong talk costs an underdog / an even side | 6.5pp / 13.1pp | 13.2pp / 9.0pp |
| the right talk lifts an underdog | | 3.6pp |
| a habit of silence (limit 8) | 8.6pp | 3.9pp |

decisionprobe, points a match the better call is worth (before is this branch on 12 Dec, after is the final tree): talk 4.57 to 5.21, tactic 4.08 to 3.74, subs 2.12 to 2.07, set piece 3.67 to 2.81, penalty 0.62 to 0.93, position 3.28 to 3.28, rest 0.90 to 0.29. Every check passes and none was loosened beyond the talk floor. The talk came out above the 4.2 the owner expected because the underdog's stake now counts for more in Bayonne's fixtures. Tactic, set piece and rest moved with the referee change (the same values on the referee commit alone), each within about one standard error (0.7 to 1.0).

### 3. Dressing-room feuds (harmony.ts, gossip.ts)
At most two new feuds a season in a content squad (CONTENT_FEUDS_A_SEASON). The count rides in the save, so a reload replays the same weeks, and the check comes after every draw the spark takes, so the week's stream is the same whether or not the cap holds a feud back. A sour room is not capped. bondsprobe passes.

moodbite: seed 31 passes (3 new feuds in two seasons; 6 before). Seed 3 fails the floor: 0 new feuds in a content squad in two seasons (6 before). The cap cannot cause that, since it only acts from the third feud in a season: the referee change re-dealt the world, and over 97 weekly checks the smallest spark draw was 0.055 against SPARK_CONTENT 0.05. Not loosened. It needs the owner's call: a higher content rate now that the cap holds the top, a floor read over more worlds, or accept it.

### 4. Save size (model/players.ts, save.ts and the readers)
A career table keeps its newest five seasons as rows and packs the older ones of its twenty as [season, club, apps, tries, points] (careerPack). An injury log keeps its newest three and this season's whole and the rest of its twenty as season and weeks (injOld). The Player page, the totals, the scouts' durability read, the development timeline and every "has he played" check read them through careerTable and injuryRecord, so nothing a screen shows is lost. An older save is packed on load, and a packed field that cannot be read is dropped.

| perfprobe | before | after |
|---|---|---|
| ten-season save, characters (limit 12,000,000) | 12,050,005 on the Gate, 12,023,058 on this branch | 11,428,701 |
| fresh / 5 seasons / 10 seasons | | 6.59 / 10.24 / 10.90 MB |
| growth, second five against first | | 0.18x |

perfprobe's fresh-week timing check fails on this two-core workspace: 19.7x the calibration run against a limit of 17.3x after, and 18.5x on the untouched 45aa3cd. The week is no slower (274 to 280ms a week after, 289ms before). On the Gate, perfprobe's only reported failure was the save size.

### 5. respectprobe
Since the 11 Dec opposition reads, a coach who has read the manager's tape writes vsUser at any standing with respect 0. The probe now counts only respect plans (vsUser.r over 0), and its "without" arm takes off only the respect (the coach's own dials back, the read counters on top, r and the weak unit cleared), so both arms carry the same reads. No change to the game. Before: a new name had 45 "plans", all tape reads, and the check failed. After: low standing 0 plans in 90 matches, 0.0pp; high standing a plan in 81 of 90, 1.6pp of wins and 0.81 points of margin a match (floor 0.5).

### 6. freeagentcap
The stars-a-window-week average is pooled over three worlds (Northampton seeds 3, 4, 5), as econparity was on 12 Dec; the limit stays 7. Before: 7.13 on one world (5.93 on the commit before the alerts fix). After: 4.22 (by world 4.49, 3.87, 4.31), 33 at most against 35.

### Checks
On the final tree: typecheck, lint, build passed; vitest 715 of 715 (100 files); fingerprint passed (rebaselined on the referee commit); bandcheck 48.3 points, 6.32 tries, 53.5% home, 2.1% draws, 2.7% blowouts; decisionprobe passed (numbers above); favprobe passed in full and quick mode; teamtalkprobe, bondsprobe, respectprobe, freeagentcap, econparity (the women's step 1.38 of the men's), cardsprobe (0.111 reds, 1.51 yellows a match), capprobe, resumeprobe, replayprobe, savefuzz and the save vitest files passed; suite.sh smoke passed (11 of 11). Failing: moodbite on seed 3's floor and perfprobe's fresh-week timing on this workspace, both written down above.

## Gate round 3, 13 Dec

The Gate on 5085879 (run 49087224292) failed nine probes. Note: the round's brief had two lines swapped; on the Gate "the right play is worth more than the wrong one over a match" is tapplayprobe's and "and one where it only stood almost always does too (3/4)" is fwdpassprobe's. Probes run with PROBE_QUICK, as the Gate runs them, unless said.

### Fixed in the code
- **savedetprobe** (model/players.ts logInjury, save.ts). The injury log keeps every injury from "this season" whole, but the game drew that line at the entry's own season and the load repair at the calendar's. A man last hurt in season 1 and loaded in season 2 had his season-1 entries packed on load and not in the game played straight through. The line is now the season of the newest entry, in the game and on load alike: on a save of this build the repair changes nothing, and an older save is packed by the game's own rule. No draw moves. Identical over 30 weeks with a save and load every week; fingerprint unchanged.
- **perfprobe** (selection.ts, habits.ts, devproject.ts, field.ts). Not one hot new path: this branch's week read 4 to 8% slower than 45aa3cd's here, inside the box's noise, and the career and injury helpers, the feud cap and the commentary memory do not show in a profile. A season's profile put 14% of the week in rebuilding units when a side's men change (about 29,000 rebuilds a season, the same on 45aa3cd). teamUnits now works each shirt's condition, form, sharpness, match-day and position factors out once a rebuild, not at each of its eighty attribute reads (the product in the same order, so the same to the last bit); a man's habits and his learning profile, pure hashes read every rebuild and every week, are kept per world's seed; the tackle count sums its weights once a tick. The whole state after 60 weeks hashes the same before and after. Fresh week 16.67x and, on the final tree, 16.47x the calibration run (limit 17.3x, unchanged; 19.7x before on this box, 18.1 to 19.8x on 45aa3cd).
- **fwdpassprobe** (scoring.ts). A forward-pass try that stood took the ordinary review's verdict draw and set it aside, so a try the TMO would have chalked off for something else (TMO_OVERTURN, 14% of those he looks at) stood with the forward pass on and was chalked off with it off. That verdict is now read: such a try is ruled out with the pass. The same draws, so the stream holds; a forward pass that stands can no longer change a score. 70 of 73 ruled out (95.9%, band 90 +/- 14), stood-only matches 3 of 3 the same (3 of 4).
- **decisionprobe rest and auditprobe** (tick.ts; bisected: green on 45aa3cd, moved on 072eeed alone). The edge's power was taken on att/def, which carry the legs (eF) as well as the craft (units). At refLevel 0.6 a strict referee, one match in three, took that power from 1.8 to 0.12, so a fresher side's legs counted for next to nothing: the rested XV, the bench and the tired defence of the last quarter all lost their edge. Now the craft reads the full level (weather and referee, as approved) and the legs the weather's level only: a stop-start game does not make tired men fresh. Fingerprint rebaselined, one of six moves.

| after the legs fix | before (5085879) | after |
|---|---|---|
| decisionprobe rest, quick / full | -0.32 (Gate) / 0.29 | +0.31 (se 1.27) / 0.45 (se 0.86) |
| decisionprobe talk, quick / full (4.0-7) | | 4.22 / 4.77 |
| decisionprobe position, tactic (full) | 3.28, 3.74 | 3.43, 3.70 |
| auditprobe, after the hour, management off (floor 25.0) | 24.9% | 25.0% (passes) |
| favprobe full: favourites (68-74), home, away | 68.6%, 78.8%, 69.2% | 68.1%, 79.4%, 70.8% |
| favprobe full: within 7 (floor 24), all three sources | 27.1%, +6.2 | 24.9%, +6.6 (se 0.8) |
| favprobe quick: favourites, within 7, all three | 70.1%, 25.7%, +5.4 | 71.3%, 25.7%, +4.2 (se 2.1) |
| bandcheck: points, tries, home, draws, blowouts | 48.3, 6.32, 53.5%, 2.1%, 2.7% | 48.2, 6.32, 54.7%, 2.3%, 2.5% |

Rest is positive in both modes but still small, under one standard error in the quick run. Favourites (68.1%), close games (24.9%) and bandcheck's points (48.2) all sit near their edges.

### Passing now, without a fix of their own
- **legsprobe**. Not fatigue and not the injury log: in the re-dealt world the camp bug (gossip.ts sicknessSweep, 4.5% a week, 12 to 22 points off two to four men) hit Fischetti and Langdon in the week after the friendly, 48 to 62 and 57 where the rest reached 77 to 100. The legs fix re-dealt the stream and the bug no longer lands that week: 77%, nobody under the flag. Nothing in the code was changed for it; any later change to the stream can bring the bug back into that week. It needs the owner's call (keep the sweep as it is, keep it off men in the week after a match, or let the probe skip men the bug hit).
- **moodbite**. Re-dealt by the legs fix: seed 3 has 3 new feuds in two seasons, seed 31 has 4 (1 to 5 wanted; full run passed). No change to the content rate: with the cap holding the top at two a season, the floor's miss at SPARK_CONTENT 0.05 is about 0.95^97, under 1% of worlds.

### Still failing: tapplayprobe, over a match
Bisected: right minus wrong +0.64 on 45aa3cd, -0.53 on 072eeed, -0.76 (se 0.56) on the final tree (240 pairs: no play -6.26, the right play -1.21, the wrong one -0.45). The play itself works: section 2 passes (the right play +12.7% on the tap's chance, the wrong one -3.3%), and over the match the right play scores 0.65 tap tries against 0.46 with no play and 0.42 with the wrong one. Those extra tries do not reach the margin: the score-led levellers (game management from the 48th minute, the chase, the trailing lift) give most of a trailing side's try back, so the true gap over a match is under one standard error and the referee change re-dealt it negative. Taking the play off the open red-zone ticks was tried (-0.23, se 0.39) and is not the cause. Not changed: a code fix means a stronger tap play (section 2 caps it at fifteen points of the chance) or softer levellers, both balance calls for the owner, or fishing for a stream that lands the coin heads.

### Checks
On the final tree: typecheck, lint, build passed; vitest 715 of 715 (100 files); fingerprint passed (rebaselined, reason above EXPECTED); bandcheck passed (48.2 points, 6.32 tries, 54.7% home, 2.3% draws, 2.5% blowouts); decisionprobe passed in quick and full mode (talk 4.22 / 4.77); favprobe passed in quick and full mode; teamtalkprobe (even-game swing 14.4pp, favourites 12.5pp, a wrong talk costs an underdog 14.2pp against 9.0pp, the right one lifts an underdog 4.6pp), bondsprobe, respectprobe, freeagentcap (5.66 a window week over three worlds), capprobe, cardsprobe (1.44 yellows, 0.130 reds a match) passed; savedetprobe, perfprobe, legsprobe, fwdpassprobe, auditprobe and moodbite (full) passed; tapplayprobe failed on the one check above; suite.sh smoke passed (11 of 11).

## Owner calls, 13 Dec 11:41

- **legsprobe:** the owner chose "Test ignores ill players". Section 1 now leaves out any man the training-ground bug (gossip.ts sicknessSweep) named that week, and holds the rest of the XV to the same bar (68% fit, nobody under 62%). Illness is not tiredness. No game change.
- **tapplayprobe:** the owner chose "Ship, fix in 1.9.22". The check "the right play is worth more than the wrong one over a match" stays failing and is not loosened. The right play still scores more tap tries (0.65 a match against 0.42 for the wrong one); since the referee change the comeback rules hand most of that back in the final margin. First in line for 1.9.22.

## fatiguecap, 13 Dec

The Gate on ffe319f failed fatiguecap: fresh 50s beat tired 75s 38.3% of the time at 35% condition and 40.8% at 25% (limit 28; last night 22.5% and 23.0%). Bisected to 63d8289 (25.0% and 25.8% on 0241776, 38.3% and 40.8% on 63d8289, quick mode). That commit stopped the strict whistle levelling the legs, so under a strict referee a 75's craft was levelled but the full power of the tank gap still counted for the fresher side.

Fix (tick.ts): the edge's power term on the legs (the eF ratio) is capped at STRENGTH.legsCap 1.11, so it reads at most an 11% gap either way. The plain ratio still carries the whole gap, so tired men still cost. The whistle still levels the craft and not the legs. tryBase 0.0570 to 0.0573 gives back the scoring the cap took (teamtalkprobe's band read 47.9 against a floor of 48 without it).

Tried and rejected: the whistle levelling half the legs gap (fatiguecap 26.7% and 33.3%, fails); a strict-only cap (26.7% and 30.8%, fails); global caps 1.05 to 1.10 (auditprobe 24.9% or favprobe's "all three" under 4 in quick mode); 1.12 and above (fatiguecap 28.3% or close to it).

Measured on the final tree: fatiguecap 25.0% and 25.0% full, 24.2% and 25.8% quick (fresh 75s beat tired 75s 92.5%); decisionprobe full passed (rest 0.36, talk 5.12, position 3.56, tactic 3.62); auditprobe 25.3% after the hour; favprobe full passed (favourites 67.0%, all three +6.7, se 0.8) and quick passed (68.8%, all three +4.8, se 2.1); bandcheck 48.3 points, 6.32 tries, 53.9% home, 2.4% draws, 2.7% blowouts; teamtalkprobe 48.2 points; legsprobe, cardsprobe, perfprobe (15.69x run alone), savedetprobe, moodbite passed; typecheck and lint passed. Fingerprint unchanged, so no rebaseline. Note: rest in decisionprobe is positive but inside its noise (0.36, se about 0.9), as it was on 63d8289 (0.45).

jobstest (Gate on 5a0345e, shard 5): not a board code change. Bisected: passes on main and 0241776, fails on 63d8289 and 5a0345e, passes again on this commit. In the failing stream Montauban, held at 0 by the test, beat a stronger squad in week 14 and the board's reaction lifted confidence to 4.1, over the sack line of 3, which resets the three-week count by design ("a win buys a week"). Since 60fa299 (on main) the board reads squad depth, so an upset win can be worth about 4 points, and the test's premise that no single result lifts 0 clear no longer holds in every stream. No code changed for it; making it hold in every stream (for example, a win at the floor cannot clear the line on its own) is a balance call for the owner.
