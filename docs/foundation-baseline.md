# Foundation baseline

Measured 6 Dec 2026 on build v2.0-found by `scripts/foundationaudit.mjs`, the stage 4 pass mark (see the "Pass mark" section of `docs/2.0-stage4-foundation.md`). Stage 4 passes when this reads zero in every column.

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
| 124 | 17007 | 0 | 0 | 38 | 0 | 0 | 38 |

Distinct sources (rule and file) behind those: 8. Run time: 68 seconds.

## Per screen

| Screen | Elements | Shadow | Gradient | Colour | Font | Weight | All |
|---|---|---|---|---|---|---|---|
| title | 26 | 0 | 0 | 0 | 0 | 0 | 0 |
| new game › league | 99 | 0 | 0 | 0 | 0 | 0 | 0 |
| new game › club | 38 | 0 | 0 | 0 | 0 | 0 | 0 |
| new game › club preview | 72 | 0 | 0 | 0 | 0 | 0 | 0 |
| new game › manager | 39 | 0 | 0 | 0 | 0 | 0 | 0 |
| new game › confirm | 38 | 0 | 0 | 0 | 0 | 0 | 0 |
| tutorial | 16 | 0 | 0 | 0 | 0 | 0 | 0 |
| shell (masthead, nav) | 33 | 0 | 0 | 0 | 0 | 0 | 0 |
| home | 145 | 0 | 0 | 1 | 0 | 0 | 1 |
| menu › hub | 55 | 0 | 0 | 0 | 0 | 0 | 0 |
| menu › world | 27 | 0 | 0 | 0 | 0 | 0 | 0 |
| menu › manager | 47 | 0 | 0 | 0 | 0 | 0 | 0 |
| inbox | 30 | 0 | 0 | 0 | 0 | 0 | 0 |
| offers | 7 | 0 | 0 | 0 | 0 | 0 | 0 |
| squad | 445 | 0 | 0 | 0 | 0 | 0 | 0 |
| squad › General info | 794 | 0 | 0 | 0 | 0 | 0 | 0 |
| squad › Stats | 542 | 0 | 0 | 0 | 0 | 0 | 0 |
| squad › Game time | 493 | 0 | 0 | 0 | 0 | 0 | 0 |
| squad › Contracts | 582 | 0 | 0 | 0 | 0 | 0 | 0 |
| player | 95 | 0 | 0 | 0 | 0 | 0 | 0 |
| player › Attributes | 102 | 0 | 0 | 0 | 0 | 0 | 0 |
| player › Career | 52 | 0 | 0 | 0 | 0 | 0 | 0 |
| tactics | 102 | 0 | 0 | 0 | 0 | 0 | 0 |
| tactics › Set piece | 104 | 0 | 0 | 0 | 0 | 0 | 0 |
| tactics › Bench | 144 | 0 | 0 | 0 | 0 | 0 | 0 |
| tactics › Prep | 56 | 0 | 0 | 0 | 0 | 0 | 0 |
| tactics › Game plan | 83 | 0 | 0 | 0 | 0 | 0 | 0 |
| selection | 144 | 0 | 0 | 1 | 0 | 0 | 1 |
| fixtures | 298 | 0 | 0 | 0 | 0 | 0 | 0 |
| fixtures › Table | 162 | 0 | 0 | 0 | 0 | 0 | 0 |
| fixtures › Stats | 16 | 0 | 0 | 0 | 0 | 0 | 0 |
| tables | 166 | 0 | 0 | 0 | 0 | 0 | 0 |
| tables › Championship | 213 | 0 | 0 | 0 | 0 | 0 | 0 |
| tables › National 1 | 213 | 0 | 0 | 0 | 0 | 0 | 0 |
| tables › Elite 14 | 213 | 0 | 0 | 0 | 0 | 0 | 0 |
| tables › Elite 2 | 237 | 0 | 0 | 0 | 0 | 0 | 0 |
| tables › UPC | 237 | 0 | 0 | 0 | 0 | 0 | 0 |
| tables › Welsh Super | 165 | 0 | 0 | 0 | 0 | 0 | 0 |
| tables › Pacific | 177 | 0 | 0 | 0 | 0 | 0 | 0 |
| tables › Japan D1 | 189 | 0 | 0 | 0 | 0 | 0 | 0 |
| tables › MRC | 117 | 0 | 0 | 0 | 0 | 0 | 0 |
| tables › Continental Cup | 238 | 0 | 0 | 0 | 0 | 0 | 0 |
| tables › Continental Shield | 237 | 0 | 0 | 0 | 0 | 0 | 0 |
| tables › Internationals | 174 | 0 | 0 | 0 | 0 | 0 | 0 |
| transfers | 195 | 0 | 0 | 0 | 0 | 0 | 0 |
| transfers › Scouting | 49 | 0 | 0 | 0 | 0 | 0 | 0 |
| transfers › Deals | 17 | 0 | 0 | 0 | 0 | 0 | 0 |
| training | 483 | 0 | 0 | 0 | 0 | 0 | 0 |
| training › Staff | 131 | 0 | 0 | 0 | 0 | 0 | 0 |
| training › Condition | 361 | 0 | 0 | 0 | 0 | 0 | 0 |
| training › Season plan | 37 | 0 | 0 | 0 | 0 | 0 | 0 |
| scouting | 43 | 0 | 0 | 0 | 0 | 0 | 0 |
| finances | 104 | 0 | 0 | 0 | 0 | 0 | 0 |
| finances › Commercial | 33 | 0 | 0 | 0 | 0 | 0 | 0 |
| finances › Cap & squad | 36 | 0 | 0 | 0 | 0 | 0 | 0 |
| finances › The board | 31 | 0 | 0 | 0 | 0 | 0 | 0 |
| club | 77 | 0 | 0 | 0 | 0 | 0 | 0 |
| club › Squad | 604 | 0 | 0 | 0 | 0 | 0 | 0 |
| club › History | 17 | 0 | 0 | 0 | 0 | 0 | 0 |
| club (another) | 676 | 0 | 0 | 0 | 0 | 0 | 0 |
| club (another) › The club | 30 | 0 | 0 | 0 | 0 | 0 | 0 |
| club (another) › History | 16 | 0 | 0 | 0 | 0 | 0 | 0 |
| press | 11 | 0 | 0 | 0 | 0 | 0 | 0 |
| nations | 174 | 0 | 0 | 0 | 0 | 0 | 0 |
| nations › Southern Championship | 152 | 0 | 0 | 0 | 0 | 0 | 0 |
| nations › Islands Cup | 180 | 0 | 0 | 0 | 0 | 0 | 0 |
| nations › Nations Trophy | 371 | 0 | 0 | 0 | 0 | 0 | 0 |
| nations › Autumn Tests | 133 | 0 | 0 | 0 | 0 | 0 | 0 |
| nations › Summer Tours | 94 | 0 | 0 | 0 | 0 | 0 | 0 |
| nations › Test nations | 177 | 0 | 0 | 0 | 0 | 0 | 0 |
| history | 7 | 0 | 0 | 0 | 0 | 0 | 0 |
| legacy | 65 | 0 | 0 | 0 | 0 | 0 | 0 |
| handbook | 85 | 0 | 0 | 0 | 0 | 0 | 0 |
| handbook › Squad | 73 | 0 | 0 | 0 | 0 | 0 | 0 |
| handbook › Market | 46 | 0 | 0 | 0 | 0 | 0 | 0 |
| handbook › The club | 61 | 0 | 0 | 0 | 0 | 0 | 0 |
| handbook › Career | 67 | 0 | 0 | 0 | 0 | 0 | 0 |
| handbook › Rugby words | 88 | 0 | 0 | 0 | 0 | 0 | 0 |
| settings | 110 | 0 | 0 | 15 | 0 | 0 | 15 |
| bug | 29 | 0 | 0 | 0 | 0 | 0 | 0 |
| about | 35 | 0 | 0 | 0 | 0 | 0 | 0 |
| jobs | 15 | 0 | 0 | 0 | 0 | 0 | 0 |
| wire | 5 | 0 | 0 | 0 | 0 | 0 | 0 |
| medical | 12 | 0 | 0 | 0 | 0 | 0 | 0 |
| report | 83 | 0 | 0 | 0 | 0 | 0 | 0 |
| report › Best XV | 121 | 0 | 0 | 0 | 0 | 0 | 0 |
| report › Depth | 187 | 0 | 0 | 0 | 0 | 0 | 0 |
| report › Mentoring | 109 | 0 | 0 | 0 | 0 | 0 | 0 |
| profile | 100 | 0 | 0 | 0 | 0 | 0 | 0 |
| saves | 45 | 0 | 0 | 0 | 0 | 0 | 0 |
| day | 12 | 0 | 0 | 0 | 0 | 0 | 0 |
| draw | 5 | 0 | 0 | 0 | 0 | 0 | 0 |
| annual | 10 | 0 | 0 | 0 | 0 | 0 | 0 |
| dreamteam | 76 | 0 | 0 | 0 | 0 | 0 | 0 |
| dreamteam › Elite 14 | 36 | 0 | 0 | 0 | 0 | 0 | 0 |
| dreamteam › UPC | 36 | 0 | 0 | 0 | 0 | 0 | 0 |
| dreamteam › Pacific | 36 | 0 | 0 | 0 | 0 | 0 | 0 |
| dreamteam › Championship | 36 | 0 | 0 | 0 | 0 | 0 | 0 |
| dreamteam › Elite 2 | 36 | 0 | 0 | 0 | 0 | 0 | 0 |
| dreamteam › Japan D1 | 36 | 0 | 0 | 0 | 0 | 0 | 0 |
| dreamteam › National 1 | 30 | 0 | 0 | 0 | 0 | 0 | 0 |
| dreamteam › Welsh Super | 33 | 0 | 0 | 0 | 0 | 0 | 0 |
| dreamteam › MRC | 20 | 0 | 0 | 0 | 0 | 0 | 0 |
| results | 13 | 0 | 0 | 0 | 0 | 0 | 0 |
| seasonreview | 5 | 0 | 0 | 0 | 0 | 0 | 0 |
| agency | 268 | 0 | 0 | 0 | 0 | 0 | 0 |
| agency › Wonderkids | 268 | 0 | 0 | 0 | 0 | 0 | 0 |
| country | 5 | 0 | 0 | 0 | 0 | 0 | 0 |
| infra | 114 | 0 | 0 | 0 | 0 | 0 | 0 |
| infra › The league | 82 | 0 | 0 | 0 | 0 | 0 | 0 |
| academy | 304 | 0 | 0 | 0 | 0 | 0 | 0 |
| sheet › goal kickers | 553 | 0 | 0 | 0 | 0 | 0 | 0 |
| sheet › squad status | 21 | 0 | 0 | 0 | 0 | 0 | 0 |
| sheet › transfer filters | 106 | 0 | 0 | 0 | 0 | 0 | 0 |
| matchday | 176 | 0 | 0 | 0 | 0 | 0 | 0 |
| matchday › Briefing | 90 | 0 | 0 | 5 | 0 | 0 | 5 |
| matchday › Talk | 174 | 0 | 0 | 0 | 0 | 0 | 0 |
| sheet › pre-match talk | 40 | 0 | 0 | 0 | 0 | 0 | 0 |
| live match | 182 | 0 | 0 | 4 | 0 | 0 | 4 |
| sheet › live settings | 32 | 0 | 0 | 0 | 0 | 0 | 0 |
| sheet › live squad | 153 | 0 | 0 | 0 | 0 | 0 | 0 |
| sheet › match panels | 285 | 0 | 0 | 0 | 0 | 0 | 0 |
| full time | 195 | 0 | 0 | 12 | 0 | 0 | 12 |
| after the match (results) | 502 | 0 | 0 | 0 | 0 | 0 | 0 |

## Worst five screens

- settings: 15 (shadow 0, gradient 0, colour 15, font 0, weight 0)
- full time: 12 (shadow 0, gradient 0, colour 12, font 0, weight 0)
- matchday › Briefing: 5 (shadow 0, gradient 0, colour 5, font 0, weight 0)
- live match: 4 (shadow 0, gradient 0, colour 4, font 0, weight 0)
- home: 1 (shadow 0, gradient 0, colour 1, font 0, weight 0)

## By file

| File | All | Shadow | Gradient | Colour | Font | Weight |
|---|---|---|---|---|---|---|
| src/ui/screens/Settings.tsx (inline style) | 15 | 0 | 0 | 15 | 0 | 0 |
| src/ui/screens/matchday/Stats.tsx (inline style) | 10 | 0 | 0 | 10 | 0 | 0 |
| src/ui/screens/matchday/Preview.tsx (inline style) | 5 | 0 | 0 | 5 | 0 | 0 |
| src/ui/screens/matchday/Live.tsx (inline style) | 4 | 0 | 0 | 4 | 0 | 0 |
| src/ui/Desk.tsx (inline style) | 2 | 0 | 0 | 2 | 0 | 0 |
| src/ui/styles/13-live.css | 2 | 0 | 0 | 2 | 0 | 0 |

## Top sources in each check

### Shadow (0 across 0 sources)

None found.

### Gradient (0 across 0 sources)

None found.

### Colour (38 across 8 sources)

| Count | Screens | Where | Values |
|---|---|---|---|
| 15 | 1 | `inline style, Swatches (src/ui/screens/Settings.tsx)  i` | background #0b1320; background #162032; background #00c2ff |
| 10 | 1 | `inline style, StatsPanel (src/ui/screens/matchday/Stats.tsx)  i.a` | background #5eb6e4 |
| 5 | 1 | `inline style, Preview (src/ui/screens/matchday/Preview.tsx)  div` | background #5eb6e4 |
| 2 | 2 | `inline style, DeskCard (src/ui/Desk.tsx)  div.desk-match` | border #5eb6e4 |
| 2 | 2 | `src/ui/styles/13-live.css:28  .scoreboard::after` | background #5eb6e4 |
| 2 | 2 | `inline style, Live (src/ui/screens/matchday/Live.tsx)  span.clubbar` | background #5eb6e4 |
| 1 | 1 | `inline style, Live (src/ui/screens/matchday/Live.tsx)  div.l10-away` | background #5eb6e4 |
| 1 | 1 | `inline style, Live (src/ui/screens/matchday/Live.tsx)  div.press-fill` | background #5eb6e4 |

Most common values: `#5eb6e4` (23), `#0b1320` (1), `#162032` (1), `#00c2ff` (1), `#3ddc84` (1), `#ff7a6e` (1), `#ffb800` (1), `#18181a` (1), `#232326` (1), `#e06d7b` (1), `#ef6c63` (1), `#d8a24a` (1).

### Font (0 across 0 sources)

None found.

### Weight (0 across 0 sources)

None found.

## Not reached

- supporter: no till in this browser, so the route draws Home
- sheet › scout report: Error: no scouted player to open in week one (no scout-row on Scouting)

Only the night palette and English are read. Day mode and the skins wait on stage 1 (see the stage 4 plan, step 5).
