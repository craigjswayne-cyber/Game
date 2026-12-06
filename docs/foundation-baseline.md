# Foundation baseline

Measured 6 Dec 2026 on build v2.0-conditions by `scripts/foundationaudit.mjs`, the stage 4 pass mark (see the "Pass mark" section of `docs/2.0-stage4-foundation.md`). Stage 4 passes when this reads zero in every column.

## How it measures

The audit opens the game on a Vite dev server in headless Chrome (412 by 915, night, English, a seeded world), starts a new career at Northampton and walks every screen it can reach, each tab on those screens, the three menus on the rail, the sheets listed below and one match from the matchday screen to full time. On each it reads `getComputedStyle` for every visible element and its `::before` and `::after`, and counts:

- **shadow**: a `box-shadow`, `text-shadow` or `filter: drop-shadow()`, except the focus ring on the focused element and the discs (today the Jersey SVG; the shared Disc should carry class `disc`)
- **gradient**: any gradient in `background-image`, except the 3D world layer (`canvas`, `.gv`, `.hl-canvas`, `[data-world]`)
- **colour**: a text, background or border colour that is not a token value from `src/ui/tokens.css`, as the night palette resolves them. A match is within 3 per channel and 0.05 on alpha, so a token at a different strength (a `color-mix` with transparent, an `rgba()` of a token colour) counts as a stray. Text colour is read only where the element has text of its own; SVG paint is not read
- **font**: a first font family other than Barlow or Barlow Semi Condensed, on elements with text
- **weight**: a font weight other than 400, 500 or 700, on elements with text

Counts are elements, so one rule used forty times counts forty. The masthead, the bottom nav and the page frame are counted once in the shell row and left out of every other row. A sheet or menu row counts only what is inside the sheet or menu. The "where" column is the audit's best guess at the rule that sets the value: the most specific matching rule, the later one on a tie; "(inherited)" means an ancestor sets it.

## Totals

| Screens read | Elements read | Shadow | Gradient | Colour | Font | Weight | All |
|---|---|---|---|---|---|---|---|
| 124 | 16733 | 1289 | 214 | 964 | 61 | 2165 | 4693 |

Distinct sources (rule and file) behind those: 181. Run time: 70 seconds.

## Per screen

| Screen | Elements | Shadow | Gradient | Colour | Font | Weight | All |
|---|---|---|---|---|---|---|---|
| title | 24 | 4 | 1 | 0 | 0 | 3 | 8 |
| new game › league | 98 | 6 | 3 | 15 | 0 | 12 | 36 |
| new game › club | 37 | 2 | 10 | 1 | 0 | 1 | 14 |
| new game › club preview | 71 | 5 | 10 | 3 | 0 | 12 | 30 |
| new game › manager | 38 | 3 | 0 | 2 | 0 | 1 | 6 |
| new game › confirm | 37 | 5 | 0 | 3 | 0 | 6 | 14 |
| tutorial | 16 | 2 | 0 | 1 | 0 | 0 | 3 |
| shell (masthead, nav) | 33 | 4 | 1 | 1 | 0 | 6 | 12 |
| home | 144 | 4 | 0 | 6 | 0 | 26 | 36 |
| menu › hub | 55 | 1 | 0 | 15 | 0 | 12 | 28 |
| menu › world | 27 | 1 | 0 | 8 | 0 | 6 | 15 |
| menu › manager | 47 | 1 | 0 | 13 | 0 | 11 | 25 |
| inbox | 29 | 1 | 0 | 4 | 0 | 1 | 6 |
| offers | 6 | 1 | 0 | 0 | 0 | 0 | 1 |
| squad | 444 | 72 | 0 | 2 | 23 | 34 | 131 |
| squad › General Info | 752 | 125 | 41 | 160 | 0 | 56 | 382 |
| squad › Stats | 500 | 43 | 41 | 140 | 0 | 56 | 280 |
| squad › Game Time | 451 | 43 | 41 | 80 | 0 | 56 | 220 |
| squad › Contracts | 540 | 125 | 41 | 120 | 0 | 56 | 342 |
| player | 94 | 6 | 0 | 8 | 0 | 5 | 19 |
| player › Attributes | 101 | 10 | 0 | 4 | 0 | 25 | 39 |
| player › Career | 51 | 3 | 0 | 4 | 0 | 3 | 10 |
| tactics | 101 | 32 | 1 | 30 | 0 | 35 | 98 |
| tactics › Set piece | 103 | 4 | 10 | 3 | 0 | 7 | 24 |
| tactics › Bench | 143 | 18 | 0 | 10 | 0 | 14 | 42 |
| tactics › Prep | 55 | 1 | 0 | 0 | 0 | 5 | 6 |
| tactics › Game plan | 82 | 5 | 0 | 2 | 0 | 16 | 23 |
| selection | 143 | 4 | 0 | 6 | 0 | 26 | 36 |
| fixtures | 297 | 1 | 0 | 3 | 0 | 41 | 45 |
| fixtures › Table | 161 | 2 | 0 | 14 | 0 | 21 | 37 |
| fixtures › Stats | 15 | 1 | 0 | 0 | 0 | 11 | 12 |
| tables | 165 | 2 | 0 | 14 | 0 | 24 | 40 |
| tables › Championship | 212 | 1 | 0 | 5 | 0 | 28 | 34 |
| tables › National 1 | 212 | 1 | 0 | 0 | 0 | 28 | 29 |
| tables › Elite 14 | 212 | 1 | 0 | 7 | 0 | 28 | 36 |
| tables › Elite 2 | 236 | 1 | 0 | 6 | 0 | 30 | 37 |
| tables › UPC | 236 | 1 | 0 | 8 | 0 | 30 | 39 |
| tables › Welsh Super | 164 | 1 | 0 | 4 | 0 | 24 | 29 |
| tables › Pacific | 176 | 1 | 0 | 6 | 0 | 25 | 32 |
| tables › Japan D1 | 188 | 1 | 0 | 4 | 0 | 26 | 31 |
| tables › MRC | 116 | 1 | 0 | 4 | 0 | 20 | 25 |
| tables › Continental Cup | 237 | 2 | 0 | 17 | 0 | 30 | 49 |
| tables › Continental Shield | 236 | 1 | 0 | 8 | 0 | 30 | 39 |
| tables › Internationals | 173 | 1 | 0 | 0 | 0 | 28 | 29 |
| transfers | 194 | 31 | 0 | 4 | 0 | 15 | 50 |
| transfers › Scouting | 48 | 4 | 0 | 1 | 0 | 6 | 11 |
| transfers › Deals | 16 | 1 | 0 | 1 | 0 | 3 | 5 |
| training | 482 | 61 | 0 | 4 | 0 | 79 | 144 |
| training › Staff | 130 | 7 | 0 | 16 | 0 | 19 | 42 |
| training › Condition | 360 | 1 | 0 | 0 | 0 | 73 | 74 |
| training › Season plan | 36 | 2 | 0 | 3 | 0 | 5 | 10 |
| scouting | 42 | 3 | 0 | 0 | 0 | 3 | 6 |
| finances | 103 | 1 | 0 | 4 | 0 | 14 | 19 |
| finances › Commercial | 32 | 1 | 0 | 4 | 0 | 4 | 9 |
| finances › Cap & Squad | 35 | 1 | 0 | 0 | 0 | 4 | 5 |
| finances › The Board | 30 | 1 | 0 | 1 | 0 | 4 | 6 |
| club | 77 | 5 | 1 | 0 | 0 | 3 | 9 |
| club › Squad | 603 | 125 | 0 | 0 | 0 | 46 | 171 |
| club › History | 16 | 1 | 0 | 0 | 0 | 3 | 4 |
| club (another) | 675 | 137 | 0 | 0 | 0 | 50 | 187 |
| club (another) › The Club | 30 | 1 | 1 | 0 | 0 | 3 | 5 |
| club (another) › History | 15 | 1 | 0 | 0 | 0 | 3 | 4 |
| press | 10 | 0 | 0 | 0 | 0 | 3 | 3 |
| nations | 173 | 1 | 0 | 0 | 0 | 28 | 29 |
| nations › world.natTrc | 151 | 1 | 0 | 0 | 0 | 23 | 24 |
| nations › world.natPnc | 179 | 1 | 0 | 0 | 0 | 28 | 29 |
| nations › world.natNc | 370 | 1 | 0 | 0 | 0 | 55 | 56 |
| nations › world.natAut | 132 | 1 | 0 | 0 | 0 | 25 | 26 |
| nations › world.natTour | 93 | 1 | 0 | 0 | 0 | 19 | 20 |
| nations › world.agTestNations | 176 | 1 | 0 | 0 | 0 | 32 | 33 |
| history | 6 | 0 | 0 | 0 | 0 | 0 | 0 |
| legacy | 64 | 0 | 4 | 1 | 0 | 0 | 5 |
| handbook | 84 | 1 | 0 | 0 | 0 | 6 | 7 |
| handbook › Squad | 72 | 1 | 0 | 0 | 0 | 6 | 7 |
| handbook › Market | 45 | 1 | 0 | 0 | 0 | 6 | 7 |
| handbook › The Club | 60 | 1 | 0 | 0 | 0 | 6 | 7 |
| handbook › Career | 66 | 1 | 0 | 0 | 0 | 6 | 7 |
| handbook › Rugby Words | 87 | 1 | 0 | 0 | 0 | 6 | 7 |
| settings | 109 | 2 | 0 | 38 | 0 | 0 | 40 |
| bug | 28 | 7 | 0 | 1 | 0 | 2 | 10 |
| about | 34 | 1 | 0 | 5 | 0 | 0 | 6 |
| jobs | 14 | 0 | 0 | 1 | 0 | 0 | 1 |
| wire | 4 | 1 | 0 | 0 | 0 | 0 | 1 |
| medical | 11 | 0 | 0 | 6 | 0 | 0 | 6 |
| report | 82 | 7 | 0 | 5 | 0 | 7 | 19 |
| report › Best XV | 120 | 31 | 0 | 0 | 15 | 19 | 65 |
| report › Depth | 186 | 12 | 0 | 0 | 0 | 4 | 16 |
| report › Mentoring | 108 | 1 | 0 | 0 | 0 | 35 | 36 |
| profile | 99 | 0 | 1 | 3 | 0 | 0 | 4 |
| saves | 44 | 5 | 0 | 3 | 0 | 0 | 8 |
| day | 11 | 1 | 1 | 0 | 0 | 1 | 3 |
| draw | 4 | 1 | 0 | 0 | 0 | 0 | 1 |
| annual | 9 | 1 | 0 | 1 | 0 | 0 | 2 |
| dreamteam | 75 | 1 | 0 | 1 | 0 | 21 | 23 |
| dreamteam › Elite 14 | 35 | 1 | 0 | 1 | 0 | 13 | 15 |
| dreamteam › UPC | 35 | 1 | 0 | 1 | 0 | 13 | 15 |
| dreamteam › Pacific | 35 | 1 | 0 | 1 | 0 | 13 | 15 |
| dreamteam › Championship | 35 | 1 | 0 | 1 | 0 | 13 | 15 |
| dreamteam › Elite 2 | 35 | 1 | 0 | 1 | 0 | 13 | 15 |
| dreamteam › Japan D1 | 35 | 1 | 0 | 1 | 0 | 13 | 15 |
| dreamteam › National 1 | 29 | 1 | 0 | 1 | 0 | 11 | 13 |
| dreamteam › Welsh Super | 32 | 1 | 0 | 1 | 0 | 12 | 14 |
| dreamteam › MRC | 19 | 1 | 0 | 1 | 0 | 10 | 12 |
| results | 12 | 2 | 0 | 0 | 0 | 1 | 3 |
| seasonreview | 4 | 1 | 1 | 0 | 0 | 0 | 2 |
| agency | 267 | 21 | 0 | 0 | 0 | 22 | 43 |
| agency › world.agWonderkids | 267 | 21 | 0 | 1 | 0 | 22 | 44 |
| country | 4 | 0 | 0 | 0 | 0 | 0 | 0 |
| infra | 114 | 8 | 0 | 6 | 0 | 8 | 22 |
| infra › world.infTheLeague | 81 | 2 | 0 | 2 | 0 | 13 | 17 |
| academy | 303 | 54 | 0 | 0 | 0 | 33 | 87 |
| sheet › goal kickers | 553 | 69 | 0 | 1 | 0 | 68 | 138 |
| sheet › squad status | 21 | 1 | 0 | 0 | 0 | 0 | 1 |
| sheet › transfer filters | 106 | 2 | 0 | 1 | 0 | 4 | 7 |
| matchday | 175 | 25 | 0 | 0 | 23 | 26 | 74 |
| matchday › Briefing | 89 | 7 | 0 | 11 | 0 | 7 | 25 |
| matchday › Talk | 173 | 2 | 0 | 0 | 0 | 26 | 28 |
| sheet › pre-match talk | 40 | 2 | 0 | 1 | 0 | 6 | 9 |
| live match | 181 | 5 | 2 | 18 | 0 | 28 | 53 |
| sheet › live settings | 32 | 5 | 0 | 4 | 0 | 0 | 9 |
| sheet › live squad | 153 | 3 | 0 | 1 | 0 | 0 | 4 |
| sheet › match panels | 285 | 25 | 0 | 26 | 0 | 73 | 124 |
| full time | 194 | 4 | 3 | 34 | 0 | 4 | 45 |
| after the match (results) | 501 | 3 | 0 | 5 | 0 | 123 | 131 |

## Worst five screens

- squad › General Info: 382 (shadow 125, gradient 41, colour 160, font 0, weight 56)
- squad › Contracts: 342 (shadow 125, gradient 41, colour 120, font 0, weight 56)
- squad › Stats: 280 (shadow 43, gradient 41, colour 140, font 0, weight 56)
- squad › Game Time: 220 (shadow 43, gradient 41, colour 80, font 0, weight 56)
- club (another): 187 (shadow 137, gradient 0, colour 0, font 0, weight 50)

## By file

| File | All | Shadow | Gradient | Colour | Font | Weight |
|---|---|---|---|---|---|---|
| src/ui/styles/05-tables.css | 1661 | 4 | 0 | 533 | 0 | 1124 |
| src/ui/styles/02-shell.css | 703 | 97 | 1 | 37 | 0 | 568 |
| src/ui/styles/01-base.css | 401 | 400 | 0 | 0 | 0 | 1 |
| src/ui/styles/04-cards.css | 368 | 331 | 1 | 9 | 0 | 27 |
| src/ui/screens/Squad.tsx (inline style) | 328 | 164 | 164 | 0 | 0 | 0 |
| src/ui/styles/03-controls.css | 317 | 129 | 0 | 108 | 0 | 80 |
| src/ui/styles/11-tactics.css | 190 | 48 | 0 | 45 | 0 | 97 |
| src/ui/styles/08-home.css | 160 | 31 | 1 | 4 | 0 | 124 |
| src/ui/LeagueTable.tsx (inline style) | 70 | 0 | 0 | 70 | 0 | 0 |
| src/ui/styles/10-squad.css | 69 | 41 | 0 | 2 | 0 | 26 |
| src/ui/screens/DevelopmentPanel.tsx (inline style) | 57 | 0 | 0 | 0 | 0 | 57 |
| src/ui/styles/07-title.css | 56 | 14 | 22 | 17 | 0 | 3 |
| src/ui/DataTable.tsx (inline style) | 38 | 0 | 0 | 0 | 38 | 0 |
| src/ui/screens/matchday/Preview.tsx (inline style) | 38 | 5 | 0 | 10 | 23 | 0 |
| src/ui/styles/16-settings.css | 24 | 1 | 0 | 18 | 0 | 5 |
| src/ui/MatchPanels.tsx (inline style) | 23 | 0 | 0 | 23 | 0 | 0 |
| src/ui/styles/13-live.css | 21 | 5 | 5 | 6 | 0 | 5 |
| src/ui/screens/matchday/Stats.tsx (inline style) | 20 | 0 | 0 | 20 | 0 | 0 |
| src/ui/screens/Settings.tsx (inline style) | 16 | 0 | 0 | 16 | 0 | 0 |
| src/ui/styles/06-sheets.css | 15 | 11 | 3 | 1 | 0 | 0 |
| src/ui/styles/15-world.css | 15 | 0 | 15 | 0 | 0 | 0 |
| src/ui/screens/matchday/Live.tsx (inline style) | 12 | 1 | 0 | 11 | 0 | 0 |
| src/ui/styles/09-news.css | 9 | 0 | 0 | 4 | 0 | 5 |
| src/ui/screens/Infrastructure.tsx (inline style) | 8 | 0 | 0 | 1 | 0 | 7 |
| src/ui/styles/14-club.css | 6 | 0 | 0 | 0 | 0 | 6 |
| src/ui/tokens.css | 6 | 6 | 0 | 0 | 0 | 0 |
| src/ui/screens/Home.tsx (inline style) | 6 | 0 | 0 | 0 | 0 | 6 |
| src/ui/screens/Scouting.tsx (inline style) | 6 | 0 | 0 | 0 | 0 | 6 |
| src/ui/screens/Training.tsx (inline style) | 6 | 0 | 0 | 0 | 0 | 6 |
| src/ui/theme.css | 6 | 0 | 0 | 6 | 0 | 0 |
| src/ui/styles/groundview.css | 6 | 1 | 0 | 5 | 0 | 0 |
| src/ui/components.tsx (inline style) | 5 | 0 | 0 | 0 | 0 | 5 |
| src/ui/screens/TeamReport.tsx (inline style) | 5 | 0 | 0 | 5 | 0 | 0 |
| src/ui/styles/12-matchday.css | 4 | 0 | 0 | 0 | 0 | 4 |
| src/ui/screens/matchday/Verdict.tsx (inline style) | 4 | 0 | 0 | 4 | 0 | 0 |
| src/ui/screens/Transfers.tsx (inline style) | 3 | 0 | 0 | 3 | 0 | 0 |
| src/ui/screens/NewGame.tsx (inline style) | 2 | 0 | 0 | 2 | 0 | 0 |
| src/ui/Desk.tsx (inline style) | 2 | 0 | 0 | 2 | 0 | 0 |
| src/ui/screens/PlayerScreen.tsx (inline style) | 2 | 0 | 0 | 0 | 0 | 2 |
| src/ui/screens/ClubScreen.tsx (inline style) | 2 | 0 | 2 | 0 | 0 | 0 |
| src/ui/screens/Agency.tsx (inline style) | 2 | 0 | 0 | 1 | 0 | 1 |
| browser default | 1 | 0 | 0 | 1 | 0 | 0 |

## Top sources in each check

### Shadow (1289 across 45 sources)

| Count | Screens | Where | Values |
|---|---|---|---|
| 400 | 17 | `src/ui/styles/01-base.css:313  .pos-badge` | box-shadow: rgba(255, 255, 255, 0.15) 0px 1px 0px 0px inset |
| 171 | 8 | `src/ui/styles/04-cards.css:24  .ovr` | box-shadow: rgb(74, 85, 83) 0px 0px 0px 1px inset |
| 164 | 4 | `inline style, FitRing (src/ui/screens/Squad.tsx)  span` | box-shadow: rgb(74, 85, 83) 0px 0px 0px 1px inset |
| 121 | 6 | `src/ui/styles/04-cards.css:33  .form-pill` | box-shadow: rgba(255, 255, 255, 0.2) 0px 1px 0px 0px inset |
| 85 | 82 | `src/ui/styles/02-shell.css:231  .tab-bar button.active` | box-shadow: rgb(52, 192, 111) 0px -3px 0px 0px inset |
| 75 | 7 | `src/ui/styles/03-controls.css:6  .btn` | box-shadow: rgba(255, 255, 255, 0.12) 0px 1px 0px 0px inset |
| 52 | 31 | `src/ui/styles/03-controls.css:18  .btn.gold` | box-shadow: rgba(255, 255, 255, 0.45) 0px 1px 0px 0px inset |
| 41 | 1 | `src/ui/styles/10-squad.css:214  .status-dot` | box-shadow: color(srgb 0.141176 0.168627 0.160784 / 0.7) 0px 0px 0px 2px |
| 38 | 7 | `src/ui/styles/04-cards.css:30  .ovr-elite` | box-shadow: color(srgb 0.913726 0.745098 0.407843 / 0.55) 0px 0px 0px 1px inset |
| 23 | 1 | `src/ui/styles/08-home.css:411  .tele-no span` | box-shadow: color(srgb 0.941176 0.956863 0.94902 / 0.2) 0px 0px 0px 1px inset |
| 15 | 1 | `src/ui/styles/11-tactics.css:35  .form-chip .fc-kit` | filter: drop-shadow(rgba(255, 255, 255, 0.95) 0px 0px 0.6px) drop-shadow(rgba(255, 255,  |
| 15 | 1 | `src/ui/styles/11-tactics.css:56  .form-chip .fc-name` | box-shadow: rgba(255, 255, 255, 0.14) 0px 0px 0px 1px |
| 8 | 1 | `src/ui/styles/11-tactics.css:266  .b23-seat .b23-kit` | box-shadow: rgb(74, 85, 83) 0px 0px 0px 1px |
| 7 | 5 | `src/ui/styles/11-tactics.css:99  .speech-tile.sel` | box-shadow: rgb(78, 216, 140) 0px 0px 0px 2px inset |
| 6 | 6 | `src/ui/tokens.css:865  :where(.app) .btn:disabled` | box-shadow: rgba(255, 255, 255, 0.45) 0px 1px 0px 0px inset |

Most common values: `box-shadow` (1264), `filter` (15), `text-shadow` (10).

### Gradient (214 across 12 sources)

| Count | Screens | Where | Values |
|---|---|---|---|
| 164 | 4 | `inline style, FitRing (src/ui/screens/Squad.tsx)  span` | conic-gradient(rgb(52, 192, 111) 360deg, rgb(56, 66, 64) 0deg) |
| 20 | 2 | `src/ui/styles/07-title.css:530  .club-tile::before` | linear-gradient(90deg, rgb(0, 60, 113) 0%, rgb(0, 60, 113) 50%, rgb(255, 255, 255) 50%, rg; linear-gradient(90deg, rgb(0 |
| 15 | 3 | `src/ui/styles/15-world.css:61  .rt-bar i` | linear-gradient(90deg, rgb(78, 216, 140), color(srgb 0.26 0.804706 0.497843)) |
| 3 | 1 | `src/ui/styles/06-sheets.css:116  .pro-card::before` | linear-gradient(rgb(233, 190, 104), color(srgb 0.913725 0.745098 0.407843 / 0.35)) |
| 2 | 2 | `src/ui/styles/07-title.css:103  .app.night .title-screen` | radial-gradient(120% 90% at 50% -20%, rgb(23, 51, 42), rgba(0, 0, 0, 0) 60%), linear-gradi |
| 2 | 2 | `inline style, ClubScreen (src/ui/screens/ClubScreen.tsx)  div` | linear-gradient(90deg, rgb(0, 0, 0) 0px, rgb(0, 0, 0) 65%, rgb(0, 132, 61) 65%, rgb(0, 132; linear-gradient(90deg, rgb(0 |
| 2 | 2 | `src/ui/styles/13-live.css:13  .scoreboard` | radial-gradient(140% 200% at 50% -60%, color(srgb 0 0 0 / 0.3), rgba(0, 0, 0, 0) 60%), lin |
| 2 | 2 | `src/ui/styles/13-live.css:22  .scoreboard::after` | linear-gradient(90deg, rgb(0, 132, 61) 0px, rgb(0, 132, 61) 50%, rgb(94, 182, 228) 50%, rg |
| 1 | 1 | `src/ui/styles/02-shell.css:20  .masthead` | radial-gradient(120% 180% at 15% -40%, color(srgb 0 0 0 / 0.32), rgba(0, 0, 0, 0) 55%), li |
| 1 | 1 | `src/ui/styles/04-cards.css:69  .form-pitch` | linear-gradient(rgba(4, 12, 8, 0.52), rgba(4, 12, 8, 0.52)), url("http://localhost:7299/sr |
| 1 | 1 | `src/ui/styles/08-home.css:234  .day-head` | radial-gradient(120% 200% at 12% -60%, color(srgb 0 0 0 / 0.22), rgba(0, 0, 0, 0) 60%), li |
| 1 | 1 | `src/ui/styles/13-live.css:235  .ft-stamp` | radial-gradient(rgba(6, 12, 24, 0.5) 0%, rgba(6, 12, 24, 0.26) 48%, rgba(6, 12, 24, 0) 74% |

Most common values: `conic-gradient(rgb(52, 192, 111) 360deg, rgb(56, 66, 64) 0deg)` (164), `linear-gradient(90deg, rgb(78, 216, 140), color(srgb 0.26 0.804706 0.497843))` (15), `linear-gradient(rgb(233, 190, 104), color(srgb 0.913725 0.745098 0.407843 / 0.35))` (3), `radial-gradient(120% 90% at 50% -20%, rgb(23, 51, 42), rgba(0, 0, 0, 0) 60%), linear-gradi` (2), `linear-gradient(90deg, rgb(0, 60, 113) 0%, rgb(0, 60, 113) 50%, rgb(255, 255, 255) 50%, rg` (2), `linear-gradient(90deg, rgb(0, 0, 0) 0%, rgb(0, 0, 0) 50%, rgb(0, 132, 61) 50%, rgb(0, 132,` (2), `linear-gradient(90deg, rgb(0, 0, 0) 0%, rgb(0, 0, 0) 50%, rgb(201, 162, 39) 50%, rgb(201, ` (2), `linear-gradient(90deg, rgb(0, 86, 63) 0%, rgb(0, 86, 63) 50%, rgb(200, 16, 46) 50%, rgb(20` (2), `linear-gradient(90deg, rgb(139, 13, 50) 0%, rgb(139, 13, 50) 50%, rgb(255, 255, 255) 50%, ` (2), `linear-gradient(90deg, rgb(10, 34, 64) 0%, rgb(10, 34, 64) 50%, rgb(255, 255, 255) 50%, rg` (2), `linear-gradient(90deg, rgb(0, 26, 77) 0%, rgb(0, 26, 77) 50%, rgb(255, 106, 19) 50%, rgb(2` (2), `linear-gradient(90deg, rgb(0, 0, 0) 0%, rgb(0, 0, 0) 50%, rgb(255, 255, 255) 50%, rgb(255,` (2).

### Colour (964 across 54 sources)

| Count | Screens | Where | Values |
|---|---|---|---|
| 500 | 4 | `src/ui/styles/05-tables.css:40  .dtable.zebra tbody tr:nth-child(2n) td` | background #29302e |
| 108 | 46 | `src/ui/styles/03-controls.css:23  .btn.ghost` | border #34c06f @0.45 |
| 69 | 12 | `inline style, LeagueTable (src/ui/LeagueTable.tsx)  tr` | background #e9be68 @0.12; background #f27a71 @0.1 |
| 32 | 4 | `src/ui/styles/05-tables.css:151  .dtable .me td` | background #1e2422 |
| 29 | 3 | `src/ui/styles/02-shell.css:299  .submenu-item` | border #ffffff @0.06 |
| 23 | 1 | `inline style, Telemetry (src/ui/MatchPanels.tsx)  span` | background #000000 |
| 18 | 1 | `src/ui/styles/16-settings.css:103  .skin-swatches i` | border #253148; border #34343a; border #2e2e32 |
| 16 | 1 | `inline style, Swatches (src/ui/screens/Settings.tsx)  i` | background #0b1320; background #162032; background #00c2ff |
| 15 | 1 | `src/ui/styles/11-tactics.css:46  .form-chip .fc-num` | background #080c12 @0.58 |
| 15 | 1 | `src/ui/styles/11-tactics.css:56  .form-chip .fc-name` | background #080c12 @0.78 |
| 14 | 1 | `src/ui/styles/07-title.css:315  .challenge-card` | background #383a2f; border #786d4b |
| 10 | 1 | `inline style, Preview (src/ui/screens/matchday/Preview.tsx)  div` | background #000000; background #5eb6e4 |
| 10 | 1 | `inline style, StatsPanel (src/ui/screens/matchday/Stats.tsx)  i.h` | background #00843d |
| 10 | 1 | `inline style, StatsPanel (src/ui/screens/matchday/Stats.tsx)  i.a` | background #5eb6e4 |
| 9 | 8 | `src/ui/styles/04-cards.css:474  [style*="--band"]` | background #383a2f; background #202725; border #202524 |

Most common values: `#29302e` (500), `#34c06f @0.45` (108), `#e9be68 @0.12` (67), `#000000` (32), `#1e2422` (32), `#ffffff @0.06` (30), `#080c12 @0.58` (23), `#5eb6e4` (21), `#00843d` (21), `#383a2f` (17), `#080c12 @0.78` (15), `#786d4b` (10).

### Font (61 across 2 sources)

| Count | Screens | Where | Values |
|---|---|---|---|
| 38 | 2 | `inline style, DataTable (src/ui/DataTable.tsx)  td.num` | monospace |
| 23 | 1 | `inline style, Preview (src/ui/screens/matchday/Preview.tsx)  td.num` | monospace |

Most common values: `monospace` (61).

### Weight (2165 across 68 sources)

| Count | Screens | Where | Values |
|---|---|---|---|
| 690 | 31 | `src/ui/styles/05-tables.css:327  .dtable td.name` | 600 |
| 528 | 82 | `src/ui/styles/02-shell.css:350  .tab-bar button` | 600 |
| 387 | 19 | `src/ui/styles/05-tables.css:327  .dtable td.name (inherited)` | 600; 900 |
| 57 | 1 | `inline style, DevelopmentPanel (src/ui/screens/DevelopmentPanel.tsx)  span.muted` | 600 |
| 51 | 3 | `src/ui/styles/11-tactics.css:6  .club-pick .cname` | 650 |
| 40 | 10 | `src/ui/styles/03-controls.css:187  .preset-chip (inherited)` | 600 |
| 32 | 10 | `src/ui/styles/03-controls.css:187  .preset-chip` | 600 |
| 29 | 3 | `src/ui/styles/02-shell.css:350  .submenu-item (inherited)` | 600 |
| 23 | 1 | `src/ui/styles/05-tables.css:391  .mood-table td.nm` | 600 |
| 23 | 1 | `src/ui/styles/05-tables.css:413  .talk-react .tr-list .nm` | 600 |
| 23 | 1 | `src/ui/styles/08-home.css:411  .tele-no span` | 800 |
| 23 | 1 | `src/ui/styles/08-home.css:417  .tele-nm` | 600 |
| 23 | 1 | `src/ui/styles/08-home.css:429  .tele-e` | 600 |
| 22 | 2 | `src/ui/styles/08-home.css:359  .home-tile .ht-l` | 800 |
| 18 | 1 | `src/ui/styles/10-squad.css:69  .fm-attr .fm-chip` | 800 |

Most common values: `600` (1946), `800` (147), `650` (51), `900` (21).

## Not reached

- supporter: no till in this browser, so the route draws Home
- sheet › scout report: Error: no scouted player to open in week one (no scout-row on Scouting)

Only the night palette and English are read. Day mode and the skins wait on stage 1 (see the stage 4 plan, step 5).
