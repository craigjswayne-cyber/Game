# 1.9.19 working notes (2 Dec 2026)

A round of player feedback from the Discord: four players, eight posts, and Xcode's issue list.

## Fixed
- **A lower-league manager was out-coached before kick-off** ("whenever you take over a team the defence is really bad"). Every AI club carried a flat coaching baseline of 2.6% to 4.0% on every unit. The manager's own staff are worth 1.3% a badge level, a National One club inherits empty posts, and no coach above level one would join a club of that reputation. The baseline is still flat within a league; it is now scaled by the league's median reputation (`match/coaching.ts`): x1.00 in every top flight but the American one, x0.63 in the Championship, x0.35 in National One. A level-two coach now listens from reputation 50, not 60.
- **The wage budget could not be asked about** ("you can only request transfer funds"). A fifth card in the Boardroom: once a season, decided on the books. Confidence under 50 is a no. The rise is a quarter of the wage bill, or what takes the club back under its ceiling plus 5%, cut to what half the balance pays for over a season (`season/board.ts`, `wageAsk` and `requestWages`).
- **A promoted club kept its old ceiling** ("barely any increase in the wage headroom"). On promotion the budget goes to four fifths of the median of the clubs it joins, if that is more (`rollover/competitions.ts`). Every promoted club, not only the manager's.
- **Wage room read differently on screen and in the rule** ("in the red by 3.8k"). The rule counts seniors only, with marquee men and medical jokers outside. The Finances headroom row, the Transfers chip, the desk's money line and the scout's shortlist counted the whole payroll, academy included. One function now: `cap.ts wageRoom`. Finances says why the bill and the headroom differ.
- **Promoting from the academy went over the ceiling in silence.** The player page says what the first-team wage does to the budget before the button is pressed. It does not refuse.
- **Winning a closed league said nothing** ("after winning the league championship ... I wasn't promoted?"). The women's leagues are closed by design (docs/womens-challenges.md) and the Handbook has always said so. The table of a second tier now says it underneath, and the manager who wins one gets a board story on the day (`CLOSED_SECOND`).

## Built
- A defence focus for the national camp: defence +3.5%, attack -1%, the mirror of the attack focus. The club's match prep had one and the camp did not.
- The Handbook's wage-budget answer rewritten in six languages: what counts, how it grows, where to ask.

## Data
Thirteen real South Africans (`additions.ts`, `DISCORD_1919`): Julius, Siyaya, Litelihle Bester, Mnebelele, Ethan Bester and Edwill van der Merwe at Durban; Adams, Felix and Mpeku at Johannesburg; Ahmed, Norton and Muller at Cape Town; Tshimanga at Nevers. Ahmed, Norton, Muller and van der Merwe are in South Africa's named squad in intl2026.ts and had no player behind the name. Two ages are estimates and say so in the file.

The fingerprint is rebaselined for the data only. With additions.ts put back, it passed on the old six with every other change in.

## Measured
- National One at Dings, best XV every week, no coach hired, 12 seasons on identical worlds (the old engine with the new squads against this branch): mean place 8.67 to 7.92 of 14, league points 56.8 to 61.9, points scored 20.5 to 22.5 a game, conceded 23.7 to 23.1. Twelve seasons is a small sample.
- South Africa's results, three seasons, 33 Tests: 61% won with the federation picking, 64% with a coach who names the suggested squad. A player reported them "so bad"; nothing structural was found.

## Xcode: "App 29 issues"
None is in this project's code and none stops a build. `packaging/ios/scaffold.sh` now switches off the quoted-include check for the App target (24 warnings from Capacitor's and Cordova's own headers) and patches one unused variable in @capacitor/filesystem 8.1.3. Four deprecations inside @capacitor-community/admob 8.1.0 are left: the replacements are new Google Mobile Ads API and nothing here can compile Swift to prove a rewrite. **Not verified on a Mac.** The proof is the issue list after the next `./scaffold.sh`.

## Not in this version
- Promotion between the French women's divisions. It exists in real life; the game keeps both closed. Owner's call.
- Prize money by tier. It is the same in every league (120k a place and 1.5m for the title), which is why a National One champion can bank more than the division's clubs hold.
- The summer reset still goes to the bill plus 18%, so a club that overspends gets a bigger budget than one that does not.
- A national coach's backroom staff and a between-windows report on his players (a player asked for both). Features, not started.
- Super Rygbi Cymru as a playable league (a player asked). It is ten clubs in 2026-27, not the eight he listed: his list leaves out RGC and Swansea. The United Rugby Championship he also asked for is already in the game as the United Provinces Championship.
- The rest of intlaudit's work list: 19 men in seven other named squads, 14 Fijians, 6 Japanese and the women's lists. Libbok (Japan's second division) and de Klerk (the Cheetahs) play for clubs the game does not carry.
- The new lines in French, Spanish, Italian, Japanese and Afrikaans were written in the session and then checked term by term against the game's existing text in each language (owner: no proofreader for this round). Four terms were changed to the ones the game already uses: cantera, Academy, the league prize wording, rassemblement.

## Not run
The full Gate (about two hours of engine probes and the browser harnesses). Run here: type check, lint, the 89 unit test files, fingerprint, orphancheck, i18nprobe, langparity, handbookprobe, wageroomprobe, boardroomprobe, staffprobe, dataaudit, namedup, intlaudit, squadname, squadshapeprobe, frontrowsquadprobe, and bandcheck in its quick form.
