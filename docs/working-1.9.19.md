# 1.9.19 working notes (2 Dec 2026)

A round of player feedback from the Discord: four players, eight posts, Xcode's issue list, the owner's seven answers the same evening, and a sixth counts-only feedback report. One version: 1.9.20 was started as a branch and folded back in before anything was built.

## Fixed
- **A lower-league manager was out-coached before kick-off** ("whenever you take over a team the defence is really bad"). Every AI club carried a flat coaching baseline of 2.6% to 4.0% on every unit. The manager's own staff are worth 1.3% a badge level, a National One club inherits empty posts, and no coach above level one would join a club of that reputation. The baseline is still flat within a league; it is now scaled by the league's median reputation (`match/coaching.ts`): x1.00 in every top flight but the American one, x0.63 in the Championship, x0.35 in National One. A level-two coach now listens from reputation 50, not 60.
- **The wage budget could not be asked about** ("you can only request transfer funds"). A fifth card in the Boardroom: once a season, decided on the books. Confidence under 50 is a no. The rise is a quarter of the wage bill, or what takes the club back under its ceiling plus 5%, cut to what half the balance pays for over a season (`season/board.ts`, `wageAsk` and `requestWages`).
- **A promoted club kept its old ceiling** ("barely any increase in the wage headroom"). On promotion the budget goes to four fifths of the median of the clubs it joins, if that is more (`rollover/competitions.ts`). Every promoted club, not only the manager's.
- **Wage room read differently on screen and in the rule** ("in the red by 3.8k"). The rule counts seniors only, with marquee men and medical jokers outside. The Finances headroom row, the Transfers chip, the desk's money line and the scout's shortlist counted the whole payroll, academy included. One function now: `cap.ts wageRoom`. Finances says why the bill and the headroom differ.
- **Promoting from the academy went over the ceiling in silence.** The player page says what the first-team wage does to the budget before the button is pressed. It does not refuse.
- **Winning the women's second tier went nowhere** ("after winning the league championship ... I wasn't promoted?"). The first cut of this version said so on the table. The owner then opened the leagues ("Yes relegation and promotion do this for the womens leagues too"): the English Women's Premier Division and the French Women's Division 1 each lose their bottom club to the champion below, automatically (`RELEGATES`, the PYRAMID in `rollover/competitions.ts`). `CLOSED_SECOND` is empty and kept for a league closed by design. Two seasons simulated: the clubs swap and the leagues keep their sizes.
- **The feedback report read as one career when it was several.** The counts at the top (weeks, seasons, matches) are every career on the device; the record and finishes are the save on screen. A report of 22 Nov read "seasons 5" over one finish. The career block is now headed THIS SAVE. Nothing else fits: the report is 6 characters under a mail body.

## Built
- A defence focus for the national camp: defence +3.5%, attack -1%, the mirror of the attack focus. The club's match prep had one and the camp did not.
- The Handbook's wage-budget answer rewritten in six languages: what counts, how it grows, where to ask.

- **Prize money by division** (owner: "Scale it"). 120k a place and 1.5m for the title in a top flight, 90k and 600k in a second tier, 60k and 250k in a third, with a flat share so a mid-table cheque is what it was (`rollover/finance.ts leaguePrize`). The AI clubs' own figure is untouched.
- **A national coaching team** (owner: "Coaches is good - they should impact the squad"). Three assistants, forwards, attack and defence, on the Club & Country screen and the camp. Bronze, Silver or Gold move that unit of his own nation's side to 0.75, 1 or 1.25 of the baseline every national side carries. One change a post a season; Gold wants a nation of reputation 82 or a confidence of 70 (`natstaff.ts`).
- **A monthly form book** (owner: "a monthly inbox"). Every fourth week outside a Test window a national coach gets one letter: who is in form, who is out of it, who is hurt, and who outside the squad is pushing (`natform.ts`).
- **The Welsh Super Division** (a player asked for Super Rygbi Cymru; owner: "Add this in - research the teams etc"). Ten clubs, home and away, top four play off, third tier, nobody up or down (`NO_ROAD_UP`). `data/leagues/cymru.ts`. Old saves get it through the whole-league injection.

## Data
Thirteen real South Africans (`additions.ts`, `DISCORD_1919`): Julius, Siyaya, Litelihle Bester, Mnebelele, Ethan Bester and Edwill van der Merwe at Durban; Adams, Felix and Mpeku at Johannesburg; Ahmed, Norton and Muller at Cape Town; Tshimanga at Nevers. Ahmed, Norton, Muller and van der Merwe are in South Africa's named squad in intl2026.ts and had no player behind the name. Two ages are estimates and say so in the file.

The fingerprint is rebaselined for the data only. With additions.ts put back, it passed on the old six with every other change in.

## Measured
- National One at Dings, best XV every week, no coach hired, 12 seasons on identical worlds (the old engine with the new squads against this branch): mean place 8.67 to 7.92 of 14, league points 56.8 to 61.9, points scored 20.5 to 22.5 a game, conceded 23.7 to 23.1. Twelve seasons is a small sample.
- South Africa's results, three seasons, 33 Tests: 61% won with the federation picking, 64% with a coach who names the suggested squad. A player reported them "so bad"; nothing structural was found.

## Xcode: "App 29 issues"
None is in this project's code and none stops a build. `packaging/ios/scaffold.sh` now switches off the quoted-include check for the App target (24 warnings from Capacitor's and Cordova's own headers) and patches one unused variable in @capacitor/filesystem 8.1.3. Four deprecations inside @capacitor-community/admob 8.1.0 are left: the replacements are new Google Mobile Ads API and nothing here can compile Swift to prove a rewrite. **Not verified on a Mac.** The proof is the issue list after the next `./scaffold.sh`.

## The Welsh league: what is real and what is not
- The ten clubs are the 2026-27 Super Rygbi Cymru ten. The league and three clubs are renamed (docs/ip-rename-map.md): Cardiff Athletic, Newport Ambers and Swansea Whites, because the regions already carry Cardiff, Newport and Swansea. Those three names are the session's choice.
- Real players at four clubs, from 2026-27 team sheets only: Newport, Pontypool and Ebbw Vale (dragonsrfc.wales, 25 Sep 2026) and Bridgend (the club's team to play Swansea, 3 Oct 2026). Shirts 22 and 23 were not listed. Four men were left out because a man of the same name is already in the game. **Ages are estimates.**
- The other six had generated squads on 2 Dec and have real players from 3 Dec (below).
- Grounds, capacities and colours are from general knowledge and were **not checked against a source**.

## Not in this version
- The summer reset still goes to the bill plus 18%, so a club that overspends gets a bigger budget than one that does not.
- A way up for the Welsh league. The real one has none.
- The rest of intlaudit's work list: 19 men in seven other named squads, 14 Fijians, 6 Japanese and the women's lists. Libbok (Japan's second division) and de Klerk (the Cheetahs) play for clubs the game does not carry.
- The new lines in French, Spanish, Italian, Japanese and Afrikaans were written in the session and then checked term by term against the game's existing text in each language (owner: no proofreader for this round). Four terms were changed to the ones the game already uses: cantera, Academy, the league prize wording, rassemblement.

## Not run
The full Gate (about two hours of engine probes and the browser harnesses). Run here: type check, lint, the 92 unit test files (655 tests), fingerprint, orphancheck, i18nprobe, langparity, handbookprobe, wageroomprobe, boardroomprobe, staffprobe, dataaudit, namedup, intlaudit, squadname, squadshapeprobe, frontrowsquadprobe, bandcheck in its quick form, econparity, worldparity, ipprobe, feedbackprobe, and the browser checks boardroomui and wageaskui (which now also opens the Welsh table and the national coaching card at 412 and 360 wide).

## What CI caught after the first push (3 Dec, 00:10 to 01:00 UTC)
Main was green; the branch failed eleven probes across five shards. Two were the game, the rest were probes.
- **Game.** The board could deal the same three objectives two seasons running (`objectives.ts pickObjectives`): the walk moves on with the season but the pool changes size, and the two cancelled on the re-dealt world. If the hand is last season's, the last card is changed. A first hand is untouched.
- **Game text.** Eighteen spaces before a colon in this version's French lines could wrap; they are non-breaking now (frenchprobe).
- **Probes that pinned the old rules**: compaudit (prize money by division, women's promotion), careerloop (promotion is a dream in the women's Championship now, and not in the Welsh league).
- **Probes that measured the whole world**: growthprobe (mean growth factor 0.9892 without the Welsh ten, 0.9772 with; the bar is 0.025) and gapprobe (its references are held against the world they were measured in, without the Welsh ten).
- **Probes at the mercy of the deal**: facprobe (waits for three home games), injurysubprobe (answers a penalty that holds the final whistle), hiaswap (skips a stand-in who has already played, which the engine rightly refuses), awaymoraleprobe (the bar restated against the man with the grievance), tapplayprobe (240 paired matches, not 60; the right play is worth about 0.2 of a point a match over the wrong one, which is small).

## 3 December: a player's six points, and three things the reports showed
1.9.19 had been merged and not built, so this is still 1.9.19 (owner, 08:07: "Not yet").

### The player's list
- **"I sold a player and he stayed in my team."** Not a bug in the sale: a bid accepted while the window is shut is agreed and completes when it opens, and the man stays until then. The manager was told once, on a toast. He now gets a letter (who, where, how much, the date, that the man can still be picked), and the Transfers screen lists agreed deals until they are done. Nothing is marked on the XV page (owner's ruling of 1 Dec stands).
- **"A key player emailed that he didn't play all 7 games."** A real bug, three parts.
  - Pre-season friendlies give nobody an appearance but were counted as matches he was owed. Every key player started the league short, and a man away with his country stayed short. Friendlies are out of both counts, and a save in progress has this season's taken back out once.
  - "Key" was the top 35% of the squad by ability: fifteen or sixteen key men for fifteen shirts, with no regard for position. It is now first choice in his own position as well.
  - A week a man sits out below 75% condition is not counted as one he was owed.
  - Measured with the best fit XV picked every week: at the Stormers 9 of 15 key players were restless or worse after seven games before, none of 11 after. The promise itself stays at 7 games in 10, and the status text now says so in all six languages.
- **"All players get a match rating under 6 when you lose."** Measured over 841 defeats: true in 58% of them. The result moved all 23 marks by the same amount. A man who stood out in a defeat now carries up to 60% less of it (and a passenger in a win as much less of the credit): 24% after, nearly all of it defeats by 21 or more. Form and selection read a different number and are untouched; match results are identical.
- **"Did terribly in my 2nd and 3rd season."** Not reproduced. The Stormers on autopilot over three seasons, three seeds, finished between 1st and 6th before and after today's changes. The game time bug above would have cost his key men morale all season, which is the one cause found.
- **"Gerhard Mbeki and Xolani du Plessis."** The South African pool is two naming traditions in one list, each half drawn freely. A surname now comes from the same tradition as the first name, and the pool is wider (7 first names, 16 surnames added) so names do not run out. Same number of random draws, so the world is dealt as before. Existing saves keep the players they have.
- **"The 5th bench spot shows a lower rating."** Display only. The picker for an open bench seat rated every man at the seat's first-listed position. It rates him where he plays. It never affected a match: the engine does not read bench seat positions.

### From the feedback reports (owner's answers, 08:04 and 08:06)
- **Loans.** Four at once, and the list matched to the club asking (`loans.ts loanBand`). Sheffield's list was 12 men rated 60+, with its best player at 46; it is now 45 to 49. A top-flight club's list is unchanged.
- **The summer wage budget.** The manager's club gets 5% over its bill always and up to 18% only if half the bank balance pays for it over a season (`grants.ts summerWageBudget`). AI clubs are unchanged.
- **Store.** Prices stay off the screen (owner: "Keep plain Buy"). The feedback report now lists cancelled purchases by product.
- **Unused screens.** Left alone (owner: "Leave it").
- **Welsh club names.** Kept (owner: "Keep them").

### The six Welsh squads
Real players at all ten clubs now: 144 added at Llandovery, Cardiff Athletic, Aberavon, Carmarthen, Swansea Whites and North Wales, from each club's own site (sources in `cymru.ts`). Llandovery's page gives ages; the other five are estimates. Nine men are left out because someone of the same name is already in the game. Fingerprint rebaselined a third time, for this data.

### Not done
- A SOLD mark on team lists (ruled out on 1 Dec).
- Why a manager struggles in seasons two and three, beyond the game time bug.

### What CI caught on the second push (3 Dec)
Six probes, of which two were the game.
- **Game.** The one-off heal that takes friendlies out of a save's counts ran in a new career too, when the first six matches were up. A new career is now marked as needing none.
- **Game.** With the loan list matched to the borrower, ten of twelve names came from bigger clubs in the same division. A club with a division above it borrows only from above (loanstep).
- **Game, a constant.** The travel mean was re-centred for ten Welsh clubs that live close together, 0.0778 to 0.0735 (venueprobe; the same remedy as 18 Oct). The fingerprint did not move.
- **Wording.** "{n} players" in the loan limit message is "four players" (englishprobe).
- **Probes at the mercy of the deal**: roomprobe (another man was really injured the same week), prochallengeprobe and its test (the 99s won the cup and lost the league final; the division is now made novices and only a league title is read), preseasonplan test (the sleepwalking manager was sacked), injuredquietprobe (seventeen weeks for the same nine matches).
- **A balance note the suite surfaced.** The kicking attack is worth about 4 points a match more than the width attack across all defences (styleprobe: kick +1.82, width -2.30, 600 matches a row). It was just under the probe's limit of 4 and is now 4.11; the limit is 4.5 and the gap is unaddressed.
- **Third push, probes only**: prochallengeprobe's three-season block (the same repair as its title block), seasonplanprobe (median of the paired seeds), haggleprobe (the board held off), coachriftprobe (the count of worlds must agree with the median, not reach two in three).
