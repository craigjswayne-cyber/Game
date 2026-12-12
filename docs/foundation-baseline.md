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
| 127 | 19137 | 0 | 0 | 26 | 0 | 0 | 26 |

Distinct sources (rule and file) behind those: 8. Run time: 79 seconds.

## Per screen

| Screen | Elements | Shadow | Gradient | Colour | Font | Weight | All |
|---|---|---|---|---|---|---|---|
| title | 26 | 0 | 0 | 0 | 0 | 0 | 0 |
| new game › league | 97 | 0 | 0 | 0 | 0 | 0 | 0 |
| new game › club | 38 | 0 | 0 | 0 | 0 | 0 | 0 |
| new game › club preview | 73 | 0 | 0 | 0 | 0 | 0 | 0 |
| new game › manager | 39 | 0 | 0 | 0 | 0 | 0 | 0 |
| new game › confirm | 42 | 0 | 0 | 0 | 0 | 0 | 0 |
| tutorial | 16 | 0 | 0 | 0 | 0 | 0 | 0 |
| shell (masthead, nav) | 33 | 0 | 0 | 0 | 0 | 0 | 0 |
| home | 140 | 0 | 0 | 0 | 0 | 0 | 0 |
| menu › hub | 55 | 0 | 0 | 0 | 0 | 0 | 0 |
| menu › world | 27 | 0 | 0 | 0 | 0 | 0 | 0 |
| menu › manager | 47 | 0 | 0 | 0 | 0 | 0 | 0 |
| inbox | 38 | 0 | 0 | 0 | 0 | 0 | 0 |
| offers | 8 | 0 | 0 | 0 | 0 | 0 | 0 |
| squad | 392 | 0 | 0 | 5 | 0 | 0 | 5 |
| squad › General info | 808 | 0 | 0 | 0 | 0 | 0 | 0 |
| squad › Stats | 683 | 0 | 0 | 0 | 0 | 0 | 0 |
| squad › Game time | 633 | 0 | 0 | 0 | 0 | 0 | 0 |
| squad › Contracts | 637 | 0 | 0 | 0 | 0 | 0 | 0 |
| player | 102 | 0 | 0 | 0 | 0 | 0 | 0 |
| player › Attributes | 154 | 0 | 0 | 0 | 0 | 0 | 0 |
| player › Career | 104 | 0 | 0 | 0 | 0 | 0 | 0 |
| player › Notes | 52 | 0 | 0 | 0 | 0 | 0 | 0 |
| tactics | 63 | 0 | 0 | 0 | 0 | 0 | 0 |
| tactics › Set piece | 76 | 0 | 0 | 0 | 0 | 0 | 0 |
| tactics › Bench | 116 | 0 | 0 | 0 | 0 | 0 | 0 |
| tactics › Prep | 74 | 0 | 0 | 0 | 0 | 0 | 0 |
| tactics › Game plan | 101 | 0 | 0 | 0 | 0 | 0 | 0 |
| selection | 138 | 0 | 0 | 0 | 0 | 0 | 0 |
| fixtures | 375 | 0 | 0 | 0 | 0 | 0 | 0 |
| fixtures › Table | 203 | 0 | 0 | 0 | 0 | 0 | 0 |
| fixtures › Stats | 18 | 0 | 0 | 0 | 0 | 0 | 0 |
| tables | 240 | 0 | 0 | 0 | 0 | 0 | 0 |
| tables › Championship | 311 | 0 | 0 | 0 | 0 | 0 | 0 |
| tables › National 1 | 310 | 0 | 0 | 0 | 0 | 0 | 0 |
| tables › Elite 14 | 311 | 0 | 0 | 0 | 0 | 0 | 0 |
| tables › Elite 2 | 346 | 0 | 0 | 0 | 0 | 0 | 0 |
| tables › UPC | 346 | 0 | 0 | 0 | 0 | 0 | 0 |
| tables › Welsh Super | 238 | 0 | 0 | 0 | 0 | 0 | 0 |
| tables › Pacific | 253 | 0 | 0 | 0 | 0 | 0 | 0 |
| tables › Japan D1 | 274 | 0 | 0 | 0 | 0 | 0 | 0 |
| tables › MRC | 166 | 0 | 0 | 0 | 0 | 0 | 0 |
| tables › Continental Cup | 347 | 0 | 0 | 0 | 0 | 0 | 0 |
| tables › Continental Shield | 346 | 0 | 0 | 0 | 0 | 0 | 0 |
| tables › Internationals | 282 | 0 | 0 | 0 | 0 | 0 | 0 |
| transfers | 387 | 0 | 0 | 0 | 0 | 0 | 0 |
| transfers › Shortlist | 59 | 0 | 0 | 0 | 0 | 0 | 0 |
| transfers › Deals | 52 | 0 | 0 | 0 | 0 | 0 | 0 |
| training | 467 | 0 | 0 | 0 | 0 | 0 | 0 |
| training › Staff | 160 | 0 | 0 | 0 | 0 | 0 | 0 |
| training › Condition | 361 | 0 | 0 | 0 | 0 | 0 | 0 |
| training › Season plan | 37 | 0 | 0 | 0 | 0 | 0 | 0 |
| scouting | 22 | 0 | 0 | 0 | 0 | 0 | 0 |
| scouting › Scouts | 51 | 0 | 0 | 0 | 0 | 0 | 0 |
| finances | 138 | 0 | 0 | 0 | 0 | 0 | 0 |
| finances › Commercial | 99 | 0 | 0 | 0 | 0 | 0 | 0 |
| finances › Cap & squad | 65 | 0 | 0 | 0 | 0 | 0 | 0 |
| finances › The board | 77 | 0 | 0 | 0 | 0 | 0 | 0 |
| club | 71 | 0 | 0 | 0 | 0 | 0 | 0 |
| club › History | 26 | 0 | 0 | 0 | 0 | 0 | 0 |
| club (another) | 394 | 0 | 0 | 0 | 0 | 0 | 0 |
| club (another) › The club | 27 | 0 | 0 | 0 | 0 | 0 | 0 |
| club (another) › History | 26 | 0 | 0 | 0 | 0 | 0 | 0 |
| press | 11 | 0 | 0 | 0 | 0 | 0 | 0 |
| nations | 282 | 0 | 0 | 0 | 0 | 0 | 0 |
| nations › Southern Championship | 260 | 0 | 0 | 0 | 0 | 0 | 0 |
| nations › Islands Cup | 288 | 0 | 0 | 0 | 0 | 0 | 0 |
| nations › Nations Trophy | 509 | 0 | 0 | 0 | 0 | 0 | 0 |
| nations › Autumn Tests | 214 | 0 | 0 | 0 | 0 | 0 | 0 |
| nations › Summer Tours | 173 | 0 | 0 | 0 | 0 | 0 | 0 |
| nations › Test nations | 272 | 0 | 0 | 0 | 0 | 0 | 0 |
| history | 8 | 0 | 0 | 0 | 0 | 0 | 0 |
| legacy | 75 | 0 | 0 | 0 | 0 | 0 | 0 |
| handbook | 85 | 0 | 0 | 0 | 0 | 0 | 0 |
| handbook › Squad | 73 | 0 | 0 | 0 | 0 | 0 | 0 |
| handbook › Market | 46 | 0 | 0 | 0 | 0 | 0 | 0 |
| handbook › The club | 61 | 0 | 0 | 0 | 0 | 0 | 0 |
| handbook › Career | 67 | 0 | 0 | 0 | 0 | 0 | 0 |
| handbook › Rugby words | 88 | 0 | 0 | 0 | 0 | 0 | 0 |
| settings | 131 | 0 | 0 | 0 | 0 | 0 | 0 |
| bug | 29 | 0 | 0 | 0 | 0 | 0 | 0 |
| about | 35 | 0 | 0 | 0 | 0 | 0 | 0 |
| jobs | 48 | 0 | 0 | 0 | 0 | 0 | 0 |
| wire | 5 | 0 | 0 | 0 | 0 | 0 | 0 |
| medical | 21 | 0 | 0 | 0 | 0 | 0 | 0 |
| report | 83 | 0 | 0 | 0 | 0 | 0 | 0 |
| report › Best XV | 121 | 0 | 0 | 0 | 0 | 0 | 0 |
| report › Depth | 190 | 0 | 0 | 0 | 0 | 0 | 0 |
| report › Mentoring | 112 | 0 | 0 | 0 | 0 | 0 | 0 |
| profile | 100 | 0 | 0 | 0 | 0 | 0 | 0 |
| saves | 45 | 0 | 0 | 0 | 0 | 0 | 0 |
| day | 13 | 0 | 0 | 0 | 0 | 0 | 0 |
| draw | 5 | 0 | 0 | 0 | 0 | 0 | 0 |
| annual | 10 | 0 | 0 | 0 | 0 | 0 | 0 |
| dreamteam | 122 | 0 | 0 | 0 | 0 | 0 | 0 |
| dreamteam › Elite 14 | 41 | 0 | 0 | 0 | 0 | 0 | 0 |
| dreamteam › UPC | 41 | 0 | 0 | 0 | 0 | 0 | 0 |
| dreamteam › Pacific | 41 | 0 | 0 | 0 | 0 | 0 | 0 |
| dreamteam › Championship | 41 | 0 | 0 | 0 | 0 | 0 | 0 |
| dreamteam › Elite 2 | 37 | 0 | 0 | 0 | 0 | 0 | 0 |
| dreamteam › Japan D1 | 41 | 0 | 0 | 0 | 0 | 0 | 0 |
| dreamteam › National 1 | 21 | 0 | 0 | 0 | 0 | 0 | 0 |
| dreamteam › Welsh Super | 21 | 0 | 0 | 0 | 0 | 0 | 0 |
| dreamteam › MRC | 21 | 0 | 0 | 0 | 0 | 0 | 0 |
| results | 11 | 0 | 0 | 0 | 0 | 0 | 0 |
| seasonreview | 5 | 0 | 0 | 0 | 0 | 0 | 0 |
| agency | 262 | 0 | 0 | 0 | 0 | 0 | 0 |
| agency › Wonderkids | 276 | 0 | 0 | 0 | 0 | 0 | 0 |
| country | 7 | 0 | 0 | 0 | 0 | 0 | 0 |
| infra | 185 | 0 | 0 | 0 | 0 | 0 | 0 |
| infra › The league | 88 | 0 | 0 | 0 | 0 | 0 | 0 |
| academy | 313 | 0 | 0 | 0 | 0 | 0 | 0 |
| academy › A League table | 168 | 0 | 0 | 0 | 0 | 0 | 0 |
| academy › Fixtures & results | 140 | 0 | 0 | 0 | 0 | 0 | 0 |
| sheet › squad status | 21 | 0 | 0 | 0 | 0 | 0 | 0 |
| sheet › transfer filters | 99 | 0 | 0 | 0 | 0 | 0 | 0 |
| sheet › transfer position | 53 | 0 | 0 | 0 | 0 | 0 | 0 |
| matchday | 289 | 0 | 0 | 0 | 0 | 0 | 0 |
| matchday › Briefing | 96 | 0 | 0 | 5 | 0 | 0 | 5 |
| matchday › Talk | 54 | 0 | 0 | 0 | 0 | 0 | 0 |
| sheet › pre-match talk | 40 | 0 | 0 | 0 | 0 | 0 | 0 |
| live match | 185 | 0 | 0 | 4 | 0 | 0 | 4 |
| sheet › live settings | 37 | 0 | 0 | 0 | 0 | 0 | 0 |
| sheet › live squad | 168 | 0 | 0 | 0 | 0 | 0 | 0 |
| sheet › match panels | 285 | 0 | 0 | 0 | 0 | 0 | 0 |
| full time | 201 | 0 | 0 | 12 | 0 | 0 | 12 |
| after the match (results) | 570 | 0 | 0 | 0 | 0 | 0 | 0 |

## Worst five screens

- full time: 12 (shadow 0, gradient 0, colour 12, font 0, weight 0)
- squad: 5 (shadow 0, gradient 0, colour 5, font 0, weight 0)
- matchday › Briefing: 5 (shadow 0, gradient 0, colour 5, font 0, weight 0)
- live match: 4 (shadow 0, gradient 0, colour 4, font 0, weight 0)
- title: 0 (shadow 0, gradient 0, colour 0, font 0, weight 0)

## By file

| File | All | Shadow | Gradient | Colour | Font | Weight |
|---|---|---|---|---|---|---|
| inline style, Gf | 10 | 0 | 0 | 10 | 0 | 0 |
| assets/Squad-6L1LYCbG.css | 5 | 0 | 0 | 5 | 0 | 0 |
| inline style, Mm | 5 | 0 | 0 | 5 | 0 | 0 |
| inline style, Em | 4 | 0 | 0 | 4 | 0 | 0 |
| assets/index-D5YuQUGE.css | 2 | 0 | 0 | 2 | 0 | 0 |

## Top sources in each check

### Shadow (0 across 0 sources)

None found.

### Gradient (0 across 0 sources)

None found.

### Colour (26 across 8 sources)

| Count | Screens | Where | Values |
|---|---|---|---|
| 10 | 1 | `inline style, Gf  i.a` | background #003087 |
| 5 | 1 | `inline style, Mm  div` | background #003087 |
| 4 | 1 | `assets/Squad-6L1LYCbG.css  .tl-row.u-br` | border #2fd3a3 |
| 2 | 2 | `assets/index-D5YuQUGE.css  .scoreboard::after` | background #003087 |
| 2 | 2 | `inline style, Em  span.clubbar` | background #003087 |
| 1 | 1 | `assets/Squad-6L1LYCbG.css  .tl-legend i.u-br` | background #2fd3a3 |
| 1 | 1 | `inline style, Em  div.l10-away` | background #003087 |
| 1 | 1 | `inline style, Em  div.press-fill` | background #003087 |

Most common values: `#003087` (21), `#2fd3a3` (5).

### Font (0 across 0 sources)

None found.

### Weight (0 across 0 sources)

None found.

## Not reached

- supporter: no till in this browser, so the route draws Home
- sheet › goal kickers: TimeoutError: locator.click: Timeout 8000ms exceeded.
- sheet › scout report: Error: no scouted player to open in week one (no scout-row on Scouting)

Only the night palette and English are read here. Day mode and the skins are held by scripts/skinprobe.ts, nightcontrast.mjs and paletteqa.mjs. A skin swatch in Settings is read in the scope of the skin it offers, because that is the palette it paints.
