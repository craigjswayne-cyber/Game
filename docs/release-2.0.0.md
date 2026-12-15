# PHASE: Rugby Manager 2.0.0

Version 2.0.0, Play versionCode 85. Baseline: 1.9.21, code 84. 1.9.22 does not ship on its own (Craig, 14 Dec 2026): its changes are in 2.0.0. iOS: MARKETING_VERSION 2.0.0 comes from package.json; set the build number in Xcode one higher than the 1.9.21 upload (there is no field for it in the repository).

2.0.0 is 1.9.22 as it looks and plays, plus a few parts of the 2.0 work. Everything else from 2.0 (the menu redesign, the office, move packs, the board's target ladder) stays parked on v2.0-conditions.

## Release notes (for the stores)

Short version (Play "What's new", App Store "What's New in This Version"):

> Your club's own ground, in 3D. Watch every match from the stands, with the weather changing as the game goes on: rain that comes and goes, wind that turns with the ends, low sun, mud and frost. A frozen or waterlogged pitch can now call a game off, and it is played midweek instead. See your club's grounds from above on the Infrastructure screen, and watch each new building rise.
>
> Also new: a warning before a save goes over another career, squads that come back from the summer at different fitness, a coaching philosophy that matters when your game plan fights it, free agents valued at £0, and a fresh new look on the title screen.

Longer notes, plain:

- The match, in your ground. Matches play out in your club's own 3D ground: the walk-out, the kick-off and every big moment on the pitch, with the commentary in step. Prefer the old screen? Match settings has the choice, and the game remembers it. Phones that cannot draw 3D get the old screen automatically.
- The weather plays. Rain starts and stops during a match, the wind favours one end and swaps at half time, the light fades into the evening, and a heavy pitch tires legs. Some goal kickers read the wind better than others. Frozen or waterlogged league pitches are inspected on Monday and the game is rearranged for midweek.
- Your grounds, from above. Infrastructure shows your club's whole estate in 3D. Tap a building to find its card. Each card now says what the next level gives and how long the builders take.
- Saves. Saving over another career, or starting a new career in a used slot, now asks first and names the career that would be lost.
- Fitness at the start. A new career's squad comes back from the summer at different condition and sharpness, not everyone at 100 and 70.
- Your philosophy. The coaching philosophy you pick at the start now matters: a game plan that pulls against it confuses the squad for a few weeks, and your assistant says so on Tactics and at the touchline.
- Money. Moving money from the bank to the transfer budget no longer upsets the board, unless it puts the accounts in the red now or within eight weeks. You are warned first and asked to confirm.
- Free agents show a value of £0 everywhere, because they cost no fee.
- Academy only: the pre-season list no longer asks you to sign a player.
- A new logo and title screen.

## The switches (src/game/release2.ts)

Every 2.0 part in 2.0.0 has one switch in `src/game/release2.ts` (`RELEASE2_DEFAULTS`). Set one to `false` and rebuild: that part is 1.9.22 again, with no other code change. All are on for 2.0.0.

| switch | what it turns on | off is |
|---|---|---|
| `match3d` | the 3D match screen, the Test walk-out on the ground, upright only on phones, count-ups and haptics on the match screens, 2.0's goal-kick and change-of-ends highlight clips | 1.9.22's match screen |
| `matchRules` | the conditions engine: the day through the match, wind reader, kicks off the upright, weather at the gate, grass sides on plastic, pitch inspections and rearranged games, whose front row ran out | 1.9.22's results, to the bit |
| `grounds3d` | the 3D grounds on Infrastructure | the campus map |
| `facilityRules` | the ground's stage, each card's next rung and builders' weeks | 1.9.22's cards |
| `fixSaveWarn` | the named warning before a save goes over a career (M3) | 1.9.22's slots |
| `fixStartCond` | seeded starting condition and sharpness, new careers (M8) | 100 and 70 |
| `fixPhilClash` | the philosophy clash (M2) | no clash |
| `fixFloat` | the board minds the red, not the float (M12) | 1.9.22's float rule |
| `fixFreeAgent` | free agents at £0 (M13) | their market value |
| `fixAcademyStep` | Academy only without "Sign a player" (C1) | the step shown |
| `brand` | the new logo and title art, first paint included | 1.9.22's badge, words and art |

Proof: `npx vite-node scripts/release2probe.ts`. With every switch off the seeded matches and careers hash exactly as main 26820ae and the fingerprint scores as main; with every switch on they are the recorded 2.0.0; with only the result switches off (`matchRules`, `fixStartCond`, `fixPhilClash`) results are main's again; a career played with the switches on loads and plays on with them off, and the other way round. In a browser, the dev server reads `localStorage['phase.r2']` (for example `{"match3d":false}`) so a screen can be checked both ways; a built game ignores it. With every switch off, all 35 screens at 390x844 are pixel-identical to main except the version number and the save times.

## Every change against 1.9.21

### From 1.9.22 (main after 1.9.21, 260da41..26820ae)

- Match: the legs' power term capped at an 11% gap; a strict referee levels the craft, not the legs; the referee's part in upsets raised (refLevel 0.33 to 0.6); the TMO rules out a forward-pass try with the pass.
- Team talks scaled to 0.95, silence costs a little less; at most two new feuds a season in a content squad.
- Salary cap ceiling 1.16 to 1.145 of the median; transfer terms open at the figure the camp judges; the minutes term in valuations re-centred.
- Saves: older career rows and injury entries packed (a ten-season save 12.0 MB to 11.4 MB); dressing-room alerts filed on a held id; the injury log packed so a reload replays.
- A week about a tenth cheaper to process, same results.
- French: no-break spaces before : ; ! ?; the handbook's TMO figure (one review in seven) in six languages.
- Probes and CI fixes (storeprobe's Charter, sheetprobe, fixprobe, acadprobe and others).

### 2.0 parts (each behind its switch)

- The 3D match (`match3d`): Live3D and the world code (src/world, without the office), the walk-out and anthems on the ground, the moment on the pitch with the commentary in step, the scorebug with cards, penalties and momentum, the story so far at stoppages, the 1.9.20 match menu, settings and full-time review over the ground; the 12 and 13 Dec in-game fixes (the play button clear of the empty assistant bar, the talk verdict on one row, tries at 1.9.21's pace, nothing showing through the sheets, upright only on phones on both match screens); no markers on the discs. The 1.9.22 screen stays as the fallback and as a choice in Match settings, remembered.
- The match rules (`matchRules`): see the switch table. Results move: see "Results" below.
- The 3D grounds (`grounds3d`) and the facility detail (`facilityRules`) on Infrastructure, in 1.9.22's cards. 2.0 did not change the facility levels, costs, build times or effects; they are 1.9.21's.
- The six fixes, each in 1.9.22's style: M3, M8, M2, M12, M13, C1 (above).
- The brand (`brand`): Craig's logo and the coach's office title art on the intro, the title screen, the first paint and the store card on Home.

### Not switches

- Version 2.0.0, versionCode 85, the landing page's footer.
- three.js 0.187.0 (MIT) added, kept out of the first download and the service worker's precache; its licence in public/third-party-notices.txt.
- Tests and probes: release2probe, resultsgolden (re-recorded), the fingerprint (rebaselined), carryover20 and carryover21make, philclashprobe, proseasonprobe, proseasonui, live3dprobe, commprobe3d, lightprobe3d; econprobe, upkeepprobe, purchasestate and proprompt follow the new rules.

### Left on v2.0-conditions (not in 2.0.0)

The 2.0 menu redesign (Home, Tactics, Transfers, Finances, Staff, Training, kit, type, boxes); the office; move packs; the board's target ladder; the analyst's hedged hint; Team of the week by round; surname particles in the menus (the match uses them); Saracens' black and gold; the estate style chooser (a Pro Manager perk in 2.0, flag off in 2.0.0); the help centre; the lighter graphics and motion switches in Settings (the 3D screens use the phone's own guess and reduce-motion); the portrait lock for the whole game (2.0.0 locks only the match screens; the Android build was already portrait).

## Results (the match rules move them on purpose)

RESULTS_PLACEHOLDER

## Checks

CHECKS_PLACEHOLDER

## Commercial readiness

COMMERCIAL_PLACEHOLDER

## Launch checklist: what still needs Craig

- Decide the open questions at the end of LITE-STATUS.txt (fatigue in bad weather, the estate style chooser, the Settings switches).
- Store screenshots: the old set shows the 1.9.x title and match. New ones wanted: the 3D match (walk-out, a try, full time), the 3D grounds on Infrastructure, the new title with the logo. Candidates at 390x844 in /home/claude/shared/lite-shots/. The logo for the listing art: /home/claude/shared/brand/phase-logo.png (transparent, 859x381) and phase-logo.webp. App icons are unchanged (the green ball).
- Store listing text: the short release notes above; the description could add "your club's ground in 3D" and "weather that changes the match".
- Permissions: none new. three.js is JavaScript; no plugin, no native code, no new Android or iOS permission. WebGL needs none.
- Orientation: the Android build was already portrait (screenOrientation portrait, the portrait feature declared not required since 1.9.14). The web manifest stays "any"; on a phone the match screens ask to be turned upright and hold until they are, and lock upright where the browser allows. iPad keeps every orientation and the match is not locked there (short side 600 px or more).
- Privacy policy and support pages: unchanged in what they say (the game still collects nothing itself; ads and consent are 1.9.21's). The dates on them are 16 Nov and 10 Oct 2026; nothing in 2.0.0 needs them changed.
- Test on a real phone, in this order: a cheap Android (3D match frame rate, heat, the fallback if it stutters: Match settings, Classic screen), an S25 Ultra at 384x832, an iPhone; turn the phone sideways in a match; a 1.9.21 career loaded and played to its next match; buy Full Fitness on day one of a new career (it heals at once now, since the squad starts below full condition); the Max upgrade facilities row and Restore purchases on the shelf; a rewarded advert and the banner during the 3D match; airplane mode on Infrastructure and in a match (three.js is fetched on first use and then cached).
- App size: the first download adds nothing (three.js and the world code load when a match or Infrastructure first opens, about 580 KB of three.js and the world chunks, cached after).
