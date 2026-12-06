# 2.0 working notes: the night of 5 to 6 Dec 2026

The owner's brief at 23:28: "work through pages, identify and then design what is needed. Assess all your work for issues and improve." Everything below is on `v2.0-conditions`. Nothing is on main.

## Owner decisions taken tonight
- Lightning is out of the game entirely. Frozen and waterlogged call-offs stay. Old saves with a lightning abandonment are migrated (`migrateLightning`).
- No characters anywhere except the crowd: no manager figure, stewards, photographers, ball kids, physios, programme sellers, police officers, horses, dogs or camera operators.
- The 3D ground follows the Infrastructure pips: level = `groundLevel` + 1.
- Saracens are black and gold. Old saves take the new pair.
- Snow stays off the playing surface.
- Away sides on an artificial pitch carry a tenth more injury risk, unless their own ground is artificial.
- Ceremonies only for sides that do one: New Zealand haka, Fiji Cibi, Samoa Siva Tau, Tonga Sipi Tau; Black Ferns haka; Samoa and Tonga women their challenge; the Fijiana a hymn.

## The match screen
- Ground name bottom right in place of the plan text. Weather words off the scoreboard.
- Tackles in the stats instead of cards. Card chips in the commentary; a card line names its card once.
- Commentary in the 1.9.20 style, snappier, in a fixed team colour.
- "Pre-match" in place of "Teams are out". Match buttons in sentence case.
- Discs no longer jump when players pass: jerky moments down from 14 to 21% to about 1%.
- Rain drawn in depth with ripples, mist and a wet sheen. Floodlit nights darker, the pitch lit by the lights. Churned mud in the middle, the lineout channels and in front of the posts.
- At the village ground, players come down the clubhouse path in single file.

## The grounds
- Matchday detail at every level: touch flags, pylons, gantry, press box, seat letters, clubhouse, cars, a standing shed, filled corners.
- At a normal crowd the lettered seats fill last, so the club name reads until about three-quarters full.
- The 7,000 ground has a low terrace behind the near posts.
- An empty ground (fill 0) has nobody in it.
- A Test ground: slate seats, the crowd mostly in the host nation's kit with the visitors' colours spread through it, the host's partners on the boards, no club colours.

## The office and title screens
- Real 3D rooms in three styles (timber, painted, modern), with no figures. The window shows the club's own ground, framed at every level.
- Desk, wall clock, ball, rug, rugby holdall, club jacket on a peg, a captain's chair (a task chair in the modern room).

## The test page
- `?intl=NZL-ENG` and `?intl=FIJ-ENG&women=1` play a real Test with the game's own call-ups: names, commentary, scorers and colours are the nations'.
- A penalty try counts seven on the scorebug and the full-time card. Before, the card was wrong in 11 of 48 seeded club matches.
- No console errors on any page.

## For the 2.0 release notes
- **A 1.9.20 match left half-played replays differently in 2.0** (review M-13). The replay now runs with the sky and conditions timeline, so the events and the score after the point it was saved can differ from what was seen. Nothing breaks. Finished matches, careers and results carry over as they were: `carryover20` plays a 1.9.20 career two seasons on in 2.0.
- Lightning abandonments in old saves are cleared on load.

## Weather on the gate (review M-12)
Rain, snow and frost now cut walk-up interest at small grounds. The AI economy probe (`aiecon.ts`, cut to three seasons for time, 24 worlds of 123 clubs) was run on 1.9.20 main and on 2.0 side by side:
- the mean club's gain: 0.80M a season in both;
- the median balance: 0.5M to 2.9M in both;
- clubs in the red at the worst point: 7 in 1.9.20, 9 in 2.0 (of 123);
- the worst club: -2.5M in 1.9.20, -1.9M in 2.0; the richest 12.6M in both.
The weather on the gate does not move club finances in any way the probe can see. The same three checks fail on both, because their limits are set for the full ten seasons; the full ten-season run takes over half an hour and was not repeated.

## Caught at 06:00
- **Raw labels on Nations, Agency and Infrastructure.** The M-16 change (0fe943a, 01:40) added a second `world` section to every language file, and the second replaced the first on load: 240 labels showed as keys such as `world.natTrc`. The new words now sit inside the original section. `langparity` now fails any file that writes a section twice, and fails all six of tonight's broken files.

## Stage 4 pass mark
`scripts/foundationaudit.mjs` walks 124 screens and tabs (night mode, English) in about 70 seconds and counts what the Art Bible rules out. Today's baseline is in `docs/foundation-baseline.md`: 4,693 in all (1,289 shadows, 214 gradients, 964 colours off the token list, 61 fonts, 2,165 weights other than 400, 500 and 700). The squad tabs are the worst screens; `05-tables.css` is the worst file. Stage 4 passes at zero.

## Checks, every merge tonight
tsc, `eslint src/world`, `resultsgolden` (re-recorded on purpose only when the conditions engine changed results), `langparity`, `groundprobe`, `carryover20`. `bandcheck` after the last engine change: 49.3 points, 6.49 tries, 53.8% home wins, 1.7% draws, 6.6% blowouts, all inside the bands.

## Open, waiting on the owner
- Should "play-offs" mean top four everywhere? The board ladder, `treasury.ts` and the chairman's wish disagree today.
- About 750 title-case labels outside match day (screen titles, menus, philosophy names). Changing them touches about 100 probes.
- On a tall phone the office shot shows a lot of floor below the desk. Fine if cards sit over it in the app; to tighten if it shows full screen.
- The 3D ground is drawn only on the Infrastructure screen today. The live match and the Test day do not draw it yet.
- The `news.grLightning` gossip line is still in the language files.
