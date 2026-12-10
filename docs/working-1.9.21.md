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
