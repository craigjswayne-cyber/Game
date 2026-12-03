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
- Generated squads at six: Llandovery, Cardiff, Aberavon, Carmarthen, Swansea, North Wales. A 2025-26 Cardiff sheet and a positionless Ospreys list were found and not used.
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
