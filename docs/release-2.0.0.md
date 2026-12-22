# PHASE: Rugby Manager 2.0.0

Version 2.0.0, Play versionCode 85. Baseline: 1.9.21, code 84, the last release (origin/main 26820ae carries it and the fixes made on main since; they ship in 2.0.0). The next release after 1.9.21 is 2.0.0, submitted on Thursday 17 Dec as step3 plus the 15 Dec fixes below (Craig, 15 Dec 22:36). iOS: MARKETING_VERSION 2.0.0 comes from package.json; set the build number in Xcode one higher than the 1.9.21 upload (there is no field for it in the repository).

2.0.0 is 1.9.21 (main 26820ae) as it looks and plays, plus a few parts of the 2.0 work. Everything else from 2.0 (the menu redesign, the office, move packs, the board's target ladder) stays parked on v2.0-conditions.

## Store listing

- Subtitle (App Store) / short description lead (Play): **Think you'd do better? Prove it.** (Craig approved, 15 Dec 22:35.)

## Craig's decisions (15 Dec 22:35)

- Ship the tuned weather (`weatherTune`, step3).
- Accept the two near-misses: favprobe close games 23.3% against a floor of 24, and decisionprobe's quick team-talk 3.96 against a band starting at 4.0 (the full decisionprobe run passes at 4.11).
- Approve the probe harness changes: packprobe, adaptprobe and decisionprobe dealt their worlds as before M8; fatiguecap at 1,000 matches a row (600 quick), same bound.
- Keep M8 (random starting fitness) and M2 (the philosophy clash).
- Keep the ground style chooser free (see "The ground style chooser" below: with the grounds work).
- Superseded 22 Dec: the items planned for 2.0.1 are now in 2.0.0 (see the to-do list below).

## 2.0.0 to-do list (Craig, 22 Dec: everything in 2.0.0)

Nothing has been uploaded; the 17 Dec submission did not happen. Proposed dates: transcriptions by 29 Dec, code freeze 8 Jan, submit 12 Jan 2027.

- [ ] Store review ask after 3 competitive matches instead of 8 (PR #122).
- [ ] Smoother moves.
- [ ] More variety in the moves (rerun balance checks).
- [ ] Commentary written from match transcriptions, six languages (docs/commentary-bank.md; waiting on transcriptions).
- [ ] Deeper player knowledge from rugbypy, used offline for ratings and attributes (check the data's source and terms first).
- [ ] Release notes: add the 22 Dec redesign and the items above.
- [ ] New store screenshots and listing text.
- [ ] Real phone tests, including purchases, restore and adverts.

## Release notes (for the stores)

Short version (Play "What's new", App Store "What's New in This Version"):

> Your club's own ground, in 3D. Watch every match from the stands, with the weather changing as the game goes on: rain that comes and goes, wind that turns with the ends, low sun, mud and frost. A frozen or waterlogged pitch can now call a game off, and it is played midweek instead. See your club's grounds from above on the Infrastructure screen, and watch each new building rise.
>
> Tries from anywhere: breakaways from deep that turn into a race for the line, intercepts picked off all over the pitch, and charge-downs that score only now and then. On a tablet, turn it on its side for the whole pitch from above, with the score and your buttons in one bar and the squad and tactics side by side.
>
> Also new: Skip goes straight to half time, 60 minutes and full time, replacements made at the next stoppage, a warning before a save goes over another career, squads that come back from the summer at different fitness, a coaching philosophy that matters when your game plan fights it, free agents valued at £0, lighter graphics and reduce motion settings for every phone, and a fresh new look on the title screen.

Google Play "What's new" (500 characters at most; 352):

> Your club's own ground in 3D, with weather that changes as you play. Tries from anywhere: breakaways from deep, intercepts all over the pitch. On a tablet, turn it sideways for the whole pitch from above. Skip goes to half time, 60 minutes and full time. Plus replacements at the next stoppage, a philosophy that matters, tidier screens and a new look.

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
- Replacements at a stoppage. Ask for a change while the ball is in play and the match plays on to the next stoppage (a score, a penalty, a scrum or lineout, an injury, a card), then pauses and opens your bench. At a stoppage the bench opens straight away.
- Match settings on the ground. The gear on the 3D match opens every match setting: commentary speed, what the ticker stops for, highlights, sound and buzz, large commentary and the match screen.
- Clearer commentary on the ground: each line is its own coloured box.
- For every phone: Settings has Lighter graphics (Automatic, On or Off) for cheaper phones, and Reduce motion, which follows your phone's own setting until you change it.
- Played upright. On a phone the whole game asks to be turned upright; tablets keep every orientation.
- Tries from anywhere. A breakaway from deep is a race: a quick winger or full-back can run in from his own half, a slow man is hauled down by the cover and you keep the ground. Intercepts come from anywhere between 25 and 75 metres out, and a charge-down scores about one match in a dozen. Each has its own replay.
- Tablets on their side. The camera looks down on the whole pitch; the clock, the score and the match buttons share one bar along the top; big moments come up as a caption along the foot of the pitch; the squad, half time and the 60-minute break are full screens with your team on the left and your tactics on the right, and the XV shows once the team talk is given.
- Skip goes to the next break: half time, 60 minutes, then full time. Kickable penalties on the way go for the posts, as in 1.9; an injury to one of your men still stops it.
- Straighter running: in the replays, a carrier off a ruck runs at the line, with the pass covering the ground across.
- Tidier screens: no score line under the penalty call, so it fits without scrolling; player of the match only under your own result; the Wooden Spoon talk only for the Six Nations; no wage ask or status columns on the transfer list (wage ask is a filter on the free agents list); a dark shirt has a light edge on the team sheet; the captain and roles explainer is in the handbook; shorter text on scouting, the manager profile, the academy, team selection and the job centre.
- News: Next unread sits between the arrows, leaving more room for the story.

## The switches (src/game/release2.ts)

Every 2.0 part in 2.0.0 has one switch in `src/game/release2.ts` (`RELEASE2_DEFAULTS`). Set one to `false` and rebuild: that part is main's (26820ae) again, with no other code change. All are on for 2.0.0.

| switch | what it turns on | off is |
|---|---|---|
| `commentary1921` | inside `match3d`: 1.9.21's commentary feed (stacked lines, kit colours, key-moment stripes, the try flash) over the 3D view on a dark scrim, in place of the ground's one-line band (Craig, 15 Dec) | the ground's own band |
| `match3d` | the 3D match screen, the Test walk-out on the ground, upright only on phones, count-ups and haptics on the match screens, 2.0's goal-kick and change-of-ends highlight clips | main's match screen |
| `matchRules` | the conditions engine: the day through the match, wind reader, kicks off the upright, weather at the gate, grass sides on plastic, pitch inspections and rearranged games, whose front row ran out | main's results, to the bit |
| `weatherTune` | inside `matchRules`: step 3's tuning of the conditions engine (src/game/match/wxtune.ts): the units read the sky's step, the pitch stays wet after the rain, rain arrives in a dry-forecast match less often, the try rate lifted 2% | 2.0's rules exactly as recorded on 15 Dec (`step3raw`) |
| `grounds3d` | the 3D grounds on Infrastructure | the campus map |
| `facilityRules` | the ground's stage, each card's next rung and builders' weeks | main's cards |
| `fixSaveWarn` | the named warning before a save goes over a career (M3) | main's slots |
| `fixStartCond` | seeded starting condition and sharpness, new careers (M8) | 100 and 70 |
| `fixPhilClash` | the philosophy clash (M2) | no clash |
| `fixFloat` | the board minds the red, not the float (M12) | main's float rule |
| `fixFreeAgent` | free agents at £0 (M13) | their market value |
| `fixAcademyStep` | Academy only without "Sign a player" (C1) | the step shown |
| `brand` | the new logo and title art, first paint included | main's badge, words and art |
| `subsAtStoppage` | replacements asked for in play wait for the next stoppage, on both match screens (Craig, 15 Dec) | the sheet at once, after the lines already played (1.9.21) |
| `portraitLock` | the whole game upright on phones: the notice on every screen, the lock asked for (Craig, 15 Dec) | only the match screens ask |
| `tablesV2` | the tables page like FM's (Craig, 16 Dec): one competition dropdown, the table with each side's move since last round and the zone bars, the competition's leaders under it (src/ui/screens/TablesV2.tsx) | main's Competitions page |
| `eliteAccess` | the Elite 14 access match (Craig, 16 Dec): 13th hosts the losing Elite 2 finalist the week after that final, the winner in the Elite 14 (season.ts scheduleAccessMatch, rollover accessMatch); that one fixture's day (match/begin.ts accessDay) | 13th is safe, as in main |
| `defHighlights` | the defence's moments as highlights (Craig, 16 Dec, from a fan's note): try-saving tackles, turnovers won in the own 22, interceptions that stop an attack, held-up tries (Key and Extended) and knock-ons that end an attack in the 22 (Extended only), read off the engine's own lines (src/game/defmoments.ts), on both pitches and in the Big moments ticker, each with a line of its own; the Extended subtitle names them; a one-time tip at the first match (per device) points to Key, Extended and Full commentary. Presentation only: scripts/defhlprobe.ts plays 200 step3 matches both ways, same scores and lines | 1.9.22's highlights, no tip |
| `goalSiege` | the goal-line siege (Craig, 16 Dec: "teams are camped on their line - can they hold off wave after wave of attacks"): an attack on the line (open play inside the five-metre zone, the backs' "use it" after a stalled maul, a quick tap five metres out) is played phase by phase (pick-and-go, carries, the odd pass wide) and ends in a try, held up (goal-line drop-out), a knock-on, bundled into touch (only near a touchline), a turnover, a jackal penalty or a penalty to the attack; the odds read off the two sides (src/game/match/siege.ts); its own commentary in six languages; on both pitches as a run of phases near the line with the count and the outcome, Key when held up or stopped after four or more phases, Extended otherwise. Inside `matchRules` only. Moves results: see "16 Dec: the goal-line siege" | v2.0-lite's step3 results exactly (release2probe 3d) |
| `pressFacts` | the QA audit's MAJ-1 press fix (16 Dec): the cards question is about the club's latest competitive match (this week or last, not a friendly weeks old), says "in the book again" only for a man with two or more cards of his own in it, is asked once per match, and a question about one match keeps one outlet (src/game/media.ts). The room's dice are thrown as 1.9.22 threw them, but a different question asked is a different answer's morale and board effect, so a long career moves (Bath 101, 4 seasons, every other new switch off: from season 4, week 34). Off: 1.9.22's press room, and that career is f789f08's to the last fixture | 1.9.22's press room exactly |

Presets: `RELEASE2_PRESETS.full` (2.0.0, every part on), `RELEASE2_PRESETS.step1` (Craig's first step: the six fixes and the brand, every 2.0 match and ground part off) , `RELEASE2_PRESETS.step2` (step1 plus `match3d`, `commentary1921`, `grounds3d`, `facilityRules`; `matchRules` off, so results are step1's to the bit, and main's without M8 and M2: release2probe 3b) and `RELEASE2_PRESETS.step3` (step2 plus `matchRules` with `weatherTune`, `subsAtStoppage` and `portraitLock`: every switch on, the same as `full`; step1 and step2 keep the two 15 Dec switches off, as they were built). `RELEASE2_PRESETS.step3raw` is step3 with `weatherTune` off, 2.0's rules as recorded on 15 Dec, kept to compare against (release2probe 3c). `goalSiege` and `pressFacts` (16 Dec) are on in step3 and full and off in step1, step2 and step3raw; step3 with them, `commText` and the audit's simulation fixes off is v2.0-lite f789f08's step3 to the bit (release2probe 3d). `RELEASE2_PRESET` picks one; `VITE_RELEASE2=step1 npx vite build` (or `step2`, `step3`) builds that step without editing the file. For probes in Node, `PHASE_R2='{"fixStartCond":false}'` changes single switches over the preset. To take a single part out, set its value in the preset.

Proof: `npx vite-node scripts/release2probe.ts`. With every switch off the seeded matches and careers hash exactly as main 26820ae and the fingerprint scores as main; with every switch on they are the recorded 2.0.0; with only the result switches off (`matchRules`, `fixStartCond`, `fixPhilClash`) results are main's again; a career played with the switches on loads and plays on with them off, and the other way round. In a browser, the dev server reads `localStorage['phase.r2']` (for example `{"match3d":false}`) so a screen can be checked both ways; a built game ignores it. With every switch off, all 35 screens at 390x844 are pixel-identical to main except the version number and the save times.

## Every change against 1.9.21

### Fixed on main since 1.9.21 (260da41..26820ae), first released in 2.0.0

- Match: the legs' power term capped at an 11% gap; a strict referee levels the craft, not the legs; the referee's part in upsets raised (refLevel 0.33 to 0.6); the TMO rules out a forward-pass try with the pass.
- Team talks scaled to 0.95, silence costs a little less; at most two new feuds a season in a content squad.
- Salary cap ceiling 1.16 to 1.145 of the median; transfer terms open at the figure the camp judges; the minutes term in valuations re-centred.
- Saves: older career rows and injury entries packed (a ten-season save 12.0 MB to 11.4 MB); dressing-room alerts filed on a held id; the injury log packed so a reload replays.
- A week about a tenth cheaper to process, same results.
- French: no-break spaces before : ; ! ?; the handbook's TMO figure (one review in seven) in six languages.
- Probes and CI fixes (storeprobe's Charter, sheetprobe, fixprobe, acadprobe and others).

### 2.0 parts (each behind its switch)

- The 3D match (`match3d`): Live3D and the world code (src/world, without the office), the walk-out and anthems on the ground, the moment on the pitch with the commentary in step, the scorebug with cards, penalties and momentum, the story so far at stoppages, the 1.9.20 match menu, settings and full-time review over the ground; the 12 and 13 Dec in-game fixes (the play button clear of the empty assistant bar, the talk verdict on one row, tries at 1.9.21's pace, nothing showing through the sheets, upright only on phones on both match screens); no markers on the discs. The classic screen stays as the fallback and as a choice in Match settings, remembered; a phone too slow for the ground (half its frames over 80 ms for eight seconds) is handed the classic screen, told once, and the choice is kept.
- The match rules (`matchRules`): see the switch table. Results move: see "Results" below.
- The 3D grounds (`grounds3d`) and the facility detail (`facilityRules`) on Infrastructure, in the 1.9 cards. 2.0 did not change the facility levels, costs, build times or effects; they are 1.9.21's.
- The six fixes, each in the 1.9 style: M3, M8, M2, M12, M13, C1 (above).
- The brand (`brand`): Craig's logo and the coach's office title art on the intro, the title screen, the first paint and the store card on Home.

### Not switches

- Version 2.0.0, versionCode 85, the landing page's footer.
- three.js 0.187.0 (MIT) added, kept out of the first download and the service worker's precache; its licence in public/third-party-notices.txt.
- Tests and probes: release2probe, resultsgolden (re-recorded), the fingerprint (rebaselined), carryover20 and carryover21make, philclashprobe, proseasonprobe, proseasonui, live3dprobe, commprobe3d, lightprobe3d; econprobe, upkeepprobe, purchasestate and proprompt follow the new rules.

### Left on v2.0-conditions (not in 2.0.0)

The 2.0 menu redesign (Home, Tactics, Transfers, Finances, Staff, Training, kit, type, boxes); the office; move packs; the board's target ladder; the analyst's hedged hint; Team of the week by round; surname particles in the menus (the match uses them); Saracens' black and gold; the estate style chooser (a Pro Manager perk in 2.0, flag off in 2.0.0; Craig wants it free, with the grounds work, see below); the help centre.

## Results (the match rules move them on purpose)

All with `matchRules`, `fixStartCond` and `fixPhilClash` on; with them off every result is main's to the bit (release2probe).

1,200 seeded league fixtures (six worlds, the same fixtures and dice on both trees, 15 Dec):

| per match | main 26820ae | 2.0.0 |
|---|---|---|
| points | 50.86 | 51.43 |
| margin | 14.50 | 14.57 |
| 30+ margins | 9.8% | 10.5% |
| favourites win (834 clear favourites) | 68.9% | 66.9% |
| home wins | 56.2% | 55.4% |
| draws | 2.1% | 2.4% |
| tries | 6.50 | 6.59 |
| yellows / reds | 1.52 / 0.111 | 1.50 / 0.112 |
| identical final score | | 89 of 1,200 |

bandcheck, eight worlds, about 10,000 games: main 48.3 points, 6.32 tries, 53.9% home, 2.4% draws, 2.7% blowouts; 2.0.0 48.3, 6.32, 53.8%, 2.5%, 2.7%. Both pass every band.

resultsgolden re-recorded on purpose (every hash moves); the fingerprint rebaselined on purpose (five of six move). scripts/resultsgolden-1922.json keeps main's for release2probe.

main's own match probes, run on main and on 2.0.0 (PROBE_QUICK unless said):

| probe | main | 2.0.0 |
|---|---|---|
| bandcheck (quick and full) | pass | pass |
| favprobe (full) | pass | FAIL 2: the weather adds +0.1 points of upsets (main +1.8), the opposition plan +1.0 (main +2.3); all three together 5.1 (pass, bound 4); favourites win 68.9% (band 68-74) |
| decisionprobe | pass | pass |
| cardsprobe | pass | pass |
| maulprobe | pass | pass |
| fatiguecap (full) | pass | FAIL 2: fresh 50s beat tired 75s 29.0% at 35% and 28.5% at 25% (bound 28; main reads 22.5 and 23.0) |
| packprobe | pass | FAIL 1: sides end a match more tired (53.2 and 31.5, were 56.1 and 36.9) |
| adaptprobe | pass | FAIL 1: Toulouse's fixed plan loses 12.2 points late (band 4 to 10) |
| careerarcprobe, boardprobe, teamtalkprobe | pass | pass |
| decideprobe, aiadaptprobe, blowprobe, scrumlaw, forfeitprobe, splitprobe, hiastandin, legsprobe, freeagentcap, hoardprobe, simtest | pass | pass |
| moodbite | pass | not rerun after the environment restart |
| perfprobe | pass (15.8x to 17.0x) | FAIL 1: a fresh week costs 18.2x to 18.4x the calibration (limit 17.3x); the live match, instant result and saves pass |
| creditprobe | pass | FAIL 2, the same on untouched v2.0-conditions: the sky's rebuild is quantised, so units at the end of a tick can differ in the last places from a fresh rebuild |

What the failures have in common: 2.0's weather drains legs (mud, cold, heat) and levels the sides in the wet, on top of 1.9.21's fatigue tuning. Each is a matter of tuning, not a fault, so nothing was retuned without Craig.

## Step 3 (15 Dec, branch v2.0-step3): the match rules, tuned

Step 3 is step 2 plus `matchRules` with `weatherTune` (`RELEASE2_PRESETS.step3`, the same switches as `full`). `step3raw` is the same with `weatherTune` off: 2.0's rules exactly as recorded before step 3. The table above and the 2.0.0 column below it are `step3raw`. scripts/resultsgolden.json is now step 3 (re-recorded twice on purpose, 7 of 15 hashes move; the six fingerprint matches do not); `step3raw`'s is kept in scripts/resultsgolden-step3raw.json and release2probe 3c holds it.

### Speed (no result changed)

- The sky's rebuilds (37% of ticks, both sides) ran the whole modifier stack each time. It is now kept per side by the weather word and the match's own layers until the next full rebuild, and the sky is laid on the copy (match/field.ts skyUnits). The rebuild key is a number, not a string. The style fit's cache compares the shirts instead of joining them.
- Same results to the bit: resultsgolden and release2probe pass; SKYMEMO_CHECK=1 compared 134,552 reuses against fresh builds over three two-season careers, all identical.
- In one process, CPU time for a season: the rules cost 2.6% to 6.7% over step 2 before, and 0% to 2% now (tuned included).
- perfprobe's fresh week (limit 17.3x): step3 read 17.01x (pass) at 14:15 after the change. Later in the afternoon the same box read step2 17.89x, step3 17.41x, step3raw 17.82x, all over the limit; cold single seasons straight after: step2 17.50 and 17.71, step3 17.69 and 17.81, step3raw 20.51 and 19.04. The rules no longer cost the week anything measurable; whether the probe passes on this box now depends on the box (main read 15.8x to 17.0x earlier in the day). The limit is unchanged.

### The tuning (`weatherTune`, src/game/match/wxtune.ts)

Each item acts only with `matchRules` and `weatherTune` on and a day plan in the match.

1. The units read the sky's step (creditprobe). A rebuild laid the exact light, mud and wind of the tick it happened on while the rebuild key reads them in steps, so a fresh build a tick later could differ (creditprobe failed 2, on untouched 2.0 too). Now any rebuild under the same step lands on the same units: creditprobe passes.
2. The pitch stays wet after the rain (favprobe). 2.0 dried the pitch and the ball the minute rain stopped, and rain clears far more often than it arrives in an afternoon: over six worlds' seasons the engine played 25.3% of its minutes wet or damp against 35.0% of forecasts, so the weather and the opposition plan stopped causing upsets (favprobe +0.1 and +1.0; main +1.8 and +2.3). Now the surface dries 0.01 a four-minute tick after the rain stops. The rain itself, the mud, the commentary and the 3D picture still follow the sky.
3. Rain arrives in a dry-forecast match at 0.35 of 2.0's rate (7% of dry forecasts see some, from 17%), so with the pitch holding it the season is as wet as its forecasts (35.3% of minutes) and not wetter (39.5%).
4. The base try rate is 2% higher with the tuned rules. With wet days wet again, dusk at grounds with poor lights, dew, fog and mud took about half a point a match off a season (teamtalkprobe's world 47.7 on a 48 floor). Dry against wet is unchanged.

### Checks on v2.0-step3

tsc (app), resultsgolden (step3), release2probe (with 3c), langparity, carryover20, vitest 715 of 715, `VITE_RELEASE2=step3 npx vite build` (the preset inlined), the world build and worldfile, the world smoke (errors 0), and a full 3D match on the step3 build in rain and a gale plus a frozen-pitch call-off in a browser (0 page errors; shots in /home/claude/shared/step3-shots/). packsprobe is 2.0's (not in 2.0.0). orphancheck fails on three step 2 scripts (slotwarnfit, step2shots, step2smoke), as on v2.0-lite.

### Probe harnesses: M8, not the weather

packprobe, adaptprobe and decisionprobe play many matches from a new world's squads, and since M8 (`fixStartCond`, on from step 1) those squads start below full condition. All three failed on step 2, with no weather at all: packprobe 52.7 and 31.9 (were 56.1 and 36.9), adaptprobe's Toulouse 11.7 points late (band 4 to 10; 5.6 with M8 off, 10.6 with M2 off), decisionprobe's rest -0.85 (quick; +0.30 with M8 off). Their worlds are now dealt as before M8. The game is unchanged.

fatiguecap now plays 1,000 matches a row (600 quick) against the same bound. At 200 a row its standard error was about 3 points, one above the true rate: 1,000 a row on the same dice read step 2 26.5% and 25.5%, step3 26.8% and 26.4%, step3raw 26.5% and 25.8% (bound 28), while 200 read anywhere from 25 to 29.5 on these builds. The weather does not move it.

### Results, 1,200 seeded fixtures (lite's six worlds, the same fixtures and dice)

| per match | main 26820ae | step2 | step3raw | step3 |
|---|---|---|---|---|
| points | 50.86 | 50.71 | 51.43 | 50.56 |
| 30+ margins | 9.8% | 10.3% | 10.5% | 11.3% |
| favourites win | 68.9% | 65.2% | 66.9% | 66.0% |
| draws | 2.1% | 2.3% | 2.4% | 1.9% |

(step2 differs from main only by M8 and M2: release2probe.) bandcheck, about 10,000 games: step2 48.3 points, 2.3% draws, 2.2% blowouts; step3raw 48.3, 2.5%, 2.7%; step3 48.1, 2.3%, 2.3%; all pass.

What the weather does in the same fixtures, by the forecast (points a match, attack unit against its raw build at half and full time, goal kicks landed):

| | step2 dry / wet | step3raw dry / wet / heavy mud | step3 dry / wet / heavy mud |
|---|---|---|---|
| points | 53.3 / 44.9 | 52.8 / 47.4 / 44.7 | 53.7 / 43.1 / 42.4 |
| attack (handling) | 1.044 / 0.933 | 1.034 / 0.965 / 0.911 | 1.038 / 0.933 / 0.900 |
| goal kicks | 79.3% / 68.1% | 78.7% / 72.0% / 69.9% | 78.8% / 69.0% / 70.9% |
| energy at full time | 24.4 / 20.9 | 24.4 / 20.5 / 20.3 | 24.6 / 20.6 / 20.5 |

### Match probes, three ways (PROBE_QUICK for cards, maul, board, careerarc, decision, moodbite, adapt; full for fav, fatiguecap, teamtalk, bandcheck)

| probe | step2 | step3raw | step3 |
|---|---|---|---|
| favprobe | pass | FAIL 2 (weather +0.1, plan +1.0) | FAIL 1: close games 23.3% (floor 24); weather +2.0, plan +2.4, referee +3.7, favourites 67.6% all pass. With the try rate unlifted it passes (26.2% close) |
| decisionprobe | pass | FAIL 1 (talk 3.71, band 4-7) | FAIL 1 (talk 3.96, band 4-7); the full run passes (talk 4.11; step2 5.12) |
| cardsprobe, maulprobe | pass | pass | pass |
| fatiguecap (1,000 a row) | pass | pass | pass |
| careerarcprobe, boardprobe | pass | pass | pass |
| teamtalkprobe | pass (48.0) | pass (48.2) | pass (48.3) |
| adaptprobe | pass | FAIL 1 (Toulouse 3.3 late, band 4-10) | pass (4.4) |
| packprobe | pass | pass | pass |
| creditprobe | pass | FAIL 2 | pass |
| moodbite | pass | FAIL 1 (8.5 points "in all") | pass |
| bandcheck | pass | pass | pass |
| perfprobe | see Speed: over 17.3x on this box late in the day for all three; step3 within about 1% of step2 |

## The 15 Dec fixes (Craig's notes from playing step3 on his phone)

On v2.0-lite after the step 3 merge, each its own commit. Shots in /home/claude/shared/launch-shots/ (before-* and after-*).

- Commentary boxes (comm1921.css, Comm1921.tsx): each line on the 3D match is just its coloured box. The outline, the side stripe and the dark panel round the feed are gone; the newest line is in its side's kit, older lines are a dark box tinted with their side, the key moments by the minute's colour. Try, card, TMO and penalty lines and Large commentary checked.
- Match settings on the ground: the 3D match's gear already opened every 1.9.21 match setting (commentary speed, what the ticker stops for, highlights key or extended, sound and buzz, large commentary) plus the screen choice, saved as 1.9.21 saves them (matchPrefs, audio). What was missing was a recognisable button: the app's settings glyph is a ring of rays and read as a sun on the puck. The puck now has a toothed cog, and the sheet is drawn in the ground's glass (the touchline's look). Auto-pause is not a 1.9.21 setting (the match pauses itself at a call, an injury and the intervals, unchanged).
- Replacements at a stoppage (`subsAtStoppage`): 1.9.21 did not wait; it read out the lines already played and opened the sheet at once. Now, in play, a tap on Squad is an ask: the status line reads "Changes at the next stoppage", the puck is ringed in gold, the match plays on (a paused one starts again) and a second tap takes it back. Once a line that stops the game has been told (src/game/stoppage.ts: a try or conversion, a penalty or kick at goal, a drop goal, a card, an injury or head check, a scrum, a lineout or the kick into touch, a free kick, the TMO, the intervals) the engine plays no further, the story tells what was already played (no line skipped, nothing known early) and the bench opens with the match held. At a dead ball, at half time, at a call or after an injury it opens at once. Same rule on the classic screen. AI replacements untouched; resultsgolden and release2probe pass.
- Settings: Lighter graphics (Automatic, On, Off; Automatic guesses from the phone's memory and cores and says what it chose) and Reduce motion (follows prefers-reduced-motion until changed), both per device (localStorage rm-lite, rm-motion), all six languages. Lighter graphics caps the pixel ratio at 1, turns off antialiasing, halves the shadow map, draws 60 rain ripples instead of 140, takes the blur from the panels and (new) thins the crowd to three in five. Never forced, except the existing slow-phone hand-over to the classic screen. Frame time at 4x CPU throttle, the world test match at 390x844 and a 3x pixel ratio, software WebGL (no GPU here, so only the ratios mean anything): full graphics with motion 683 ms median (p95 867), full without motion 400 (433), lighter with motion 133 (183), lighter without motion 100 (117).
- Upright everywhere (`portraitLock`): on a phone (touch, short side under 600 px) every screen shows "Turn your phone upright" in landscape and the lock is asked for (errors caught); the live match keeps its own notice, which also pauses it. Tablets and desktop unaffected. public/manifest.webmanifest orientation any to portrait; packaging/twa/twa-manifest.json default to portrait. The Capacitor Android build was already portrait (packaging/android/scaffold.sh) and iPhone portrait-only from 1.9.21 (packaging/ios/scaffold.sh, iPad all four).
- News: Next unread, with the count, sits between the arrows in place of "6 of 10"; with nothing unread the position shows as before and Clear read stays below. 44 px tall.
- Commentary bank for 2.0.1: docs/commentary-bank.md, docs/commentary-bank-template.csv and scripts/importcomm.ts (no new lines).

### 16 Dec: half time and settings that stay (Craig, 08:21)

- No commentary at half time or the hour on the 3D match ("Remove commentary from the half time bit"): the half-time sheet stands alone and now runs down to the controls (412x915: 657 px tall, was 393 with the log under it). The classic screen's half time is unchanged.
- Full time (Craig, 08:37: "put it behind a button at full time so you click and it opens up and you scroll. Currently it's inconsistent due to lines of text so you end up with a random line"): no commentary under the review, which now runs to the foot of the screen. Commentary (n) in the review opens the whole match's commentary in its own sheet that scrolls, opened on the latest line, Close back to the review.
- In play the feed shows only lines that fit whole, fewer when they run long, worked out again whenever the feed changes size (Large commentary, text size, a turn). step2scroll checks it at every size and with big type.
- Settings that stay ("Make sure if someone selects a setting in the settings menu it remembers each time a game is played"). Two faults found and fixed: what the ticker stops for (Full commentary or Big moments) was kept per competition in the career, so a cup tie, a Test or another save opened on Full commentary again; and any later choice in the same sheet wrote the sheet's stale copy back over it. It is now this device's, and each choice is written over what is stored. scripts/settingspersist.mjs checks every setting across the next match, a reload, another career and the classic screen (in suite.sh BROWSER).
- Where each setting lives:

| setting | kept |
|---|---|
| commentary speed, what the ticker stops for, highlights (key or extended), large commentary, match screen (the ground or classic) | this device (localStorage phase.matchPrefs), every career |
| sound and buzz | this device (rm-sound) |
| haptics | this device (rm-haptics) |
| lighter graphics, reduce motion | this device (rm-lite, rm-motion) |
| floodlights, skin, text size, language, opening titles | this device |
| manager's pronouns | the career, and this device as the default for a new career |
| Instant result (not watching a competition's matches) | the career, per competition |

### 16 Dec: the Elite 14 access match, closer (Craig, 11:18)

Left to the units alone the Elite 14 side won 98% of access matches (192 replays of 24 drawn matches, median margin 28 points). The real match is a fight the second tier wins about one time in four, and Craig asked for it closer. Only that one fixture changes (`fx.stage === 'ACC'`, behind `eliteAccess`), in `src/game/match/begin.ts` (`accessDay`):

- the 13th has had a long, losing season and plays it at the end of it: 25% less in attack and defence
- the Elite 2 side comes off a play-off run with momentum and nothing to lose: 25% more in attack and defence
- nerves at home with the top flight to lose: 10% worse at the breakdown, 40% more cards
- the day itself: one swing of form, either way, up to 15% each side, drawn from the fixture's own hash (not the match dice, so no other match in the week moves)

The factors are larger than a home edge because the database's gap between the two tiers is wide. International absences were checked and are not a factor: nobody from either club is in a summer squad that week. resultsgolden and release2probe are unchanged. Measured with `npx vite-node scripts/accessprobe.ts --many N [from]` over natural seasons (no result set by the probe): 40 natural seasons with the match in week 43, the Elite 2 side won 13 (32.5%); 6 of the 40 within seven points, 10 Elite 2 wins by eight or more, 21 Elite 14 wins by 15 or more; every one moved the right clubs, and the calendar kept every rule every week. (The first 40, with the match in week 44, gave 11, 27.5%.)

The week (QA E1, 16 Dec): the match was in week 44, inside the summer Test, Nations Trophy and tour windows (validateCalendar rule 3, calinvariant). With `eliteAccess` on, the Elite 2's play-offs move a week earlier (barrage 40, semi-finals 41, final 42: calendar.ts `PROD2_ACCESS_KO_WEEKS`; no other club competition holds an Elite 2 club, so week 41 is free) and the access match is in week 43, before the window. A season drawn before the move, with its Elite 2 final in 43, has no access match that once.

### 16 Dec: the QA audit's simulation fixes (branch v2.0-audit-sim)

Each fix that moves a result has its own switch in `src/game/release2.ts`, on in step3 and full, off in step1, step2 and step3raw; with all of them off the game is step3 as it was (resultsgolden passes with them off, release2probe section 1 is main to the bit). Measured against the same seeds with the switch off. Soaks: `scripts/qa/simsoak.ts` (the QA harness; `AUDIT=` picks which of these switches are on), 8 careers of 4 seasons for the whole set (Bath 101, Newcastle 202, Vannes 303, Ealing 404, Exeter women 505, Leicester 606, Gloucester 707, Perpignan 808), 4 careers of 3 seasons for a switch on its own.

| ID | switch | what changed | before | after |
|---|---|---|---|---|
| M2b | `premPlayoff` | the Premier play-off's day, as the access match's, smaller (match/begin.ts `playoffDay`: tired 12%, momentum 12%, nerves 10%, a hashed swing up to 12%); that fixture only, no dice drawn elsewhere | Championship side won 4 of 80 natural seasons (5%) | 24 of 80 (30%); margins 0-7: 19, 8-14: 21, 15-29: 30, 30+: 19 (premplayoffprobe, two sets of 40) |
| M3, E2 | `philClashFair` | half the cost (3%); learnt by matches played with it, not weeks; fades after 3 unused weeks; starts again at the rollover or when 8 of today's XV have never played it; Tactics says the cost and the matches left | fresh clash: margin 11.4 to 6.0, wins 72% to 60%; played once in pre-season, free for good | margin 11.4 to 9.5, wins 72% to 67%; never played, still 3% five weeks on; next season 3% (philclashprobe 5b and 7, edge-econ section 3) |
| M1 | `boardReview` | the summer review (Craig, 16 Dec: "very unhappy board"): relegated with board confidence under 25 (where the bar turns red and the board is "losing patience") ends the job; never in a first season; a trophy in the last two seasons buys a summer. In the season the old rule stands (3 or less for three weeks running) | 2 sackings in 32 career-seasons | all switches: 6 in 32. At the review: Exeter women and Newcastle, both relegated with the board under 25. In the season, old rule: Bath and Perpignan (relegated that season, board at 0), Leicester and Gloucester (first season, board at 0 to 1 for three weeks) |
| M4 | `pacificMoney` | a union grant for Pacific clubs while the balance is low; a board in debt sheds in a window, or outside one only in real crisis, once every four weeks, never an injured man, the dearest outside its best 23 first | Pacific clubs in the red at season end 4.5 of 11; 8 men of 78+ released mid-season, 1 injured (Bath 101, 3 seasons) | 2.3 of 11; 0 released mid-season, 0 injured |
| M5 | `aiMarket` | the summer market's need buying (6% a club a week) and listed sales (30% a week) run, under the old play-him and carry-his-wage tests; every club's reputation moves with its finish, a top-flight title +1 | 21 club-to-club moves a season; reputation mean change 0.20 a club-season | 82 a season; 0.65. AI loans not done: loans are the manager's in loans.ts |
| M6 | `eliteFreeAgents` | AI boards look at every free agent of 75+, more often; two looks at the rollover; cap trimming lets the dearest man outside the best eight go first | Bath 101, season 3: 18 men of 75+ free at week 1, 5 at week 10; 78+ released in a season-set: 119 | 9 at week 1, 1 at week 10; 74 |
| M6 (Craig) | `freeAgentPool` | journeymen, released academy men and veterans topped up to 420 (women 240), retiring after 30 weeks unsigned below 72; £0 until signed (fapool.ts) | pool at week 1: 41 (women 50), ratings p10/p50/p90 47/59/68 | 420 (240), 46/57/65; at week 20 867 (488 before; most of either are the Nations Trophy squads' unattached amateurs, rated about 40); save at most 3.8% larger; Transfers free-agent list 125 ms to open on a loaded box (203 ms before) |
| M7 | `moraleDrift` | a quarter of the way back to neutral in a week without a match, pulled half way up from under 3, two thirds back at the rollover | manager's squad morale weeks under 2: 91 of 576, lowest 1.10 | 0 of 576, lowest 2.83 |
| S1 | `midweekRearrange` | nearest date within three weeks, weekend or legal midweek (no two midweeks running) | 82 postponed (4 careers, 3 seasons): 6 midweek, mean 3.5 weeks later, latest 19 | 95 (a moved game can be called off again): 59 midweek, mean 1.1, latest 3; calinvariant passes |
| S3 | `longKicks` | beyond 40 m of kick each metre costs 1.6% more (floor 15%); short ones a little better (0.35% a metre under 32 m) so the overall rate holds | 50+ m out 54.9%, 40-49 61.4%, all 73.4% | 40.7%, 50.3%, all 74.1% (longkickprobe) |
| S5 | none | nothing to fix: the Nations Trophy crowns a champion in each pool and both are written to the history, so it reads USA, Georgia, USA, Georgia. Georgia win their pool 19 times in 21, as they dominate the real Rugby Europe Championship | | |
| O2 | `redWarning` | the eight-week outlook runs on past the season's end (the close season counts as nothing, then next season's weekly flow, no gates) | Leicester 102, week 44, moving £2.00m: red £0.09m | red £0.87m (redwarnprobe) |

S2 (weather is light) and S4 (concussion shown as hamstrings) left as they are.

All switches on, 8 careers of 4 seasons (40,872 league matches), against the same seeds before: points 48.0 to 47.9, tries 6.28 to 6.28, margin 15.5 to 15.1, 30+ margins 13.1% to 11.7%, favourites 70.3% to 68.9%, draws 2.2% to 2.3%, yellow cards 1.57 to 1.55 and reds 0.092 to 0.093 a match, injury spells 32.8 to 32.7 a club-season; penalty kicks 73.3% to 73.5% overall (under 22 m out 78.4% to 81.9%, 40-49 m 61.9% to 51.9%, 50 m and more 58.2% to 40.0%). Pacific clubs in the red 5.0 to 1.4 of 11; 78+ men released 471 to 85; free agents of 75+ at the rollover 20.5 to 4.5; club-to-club moves 23.5 to 80.5 a season; manager's squad morale weeks under 2: 126 to 0; postponed games 10 of 222 midweek to 155 of 240, mean 3.5 to 1.2 weeks later. Sackings 2 to 6 in 32 career-seasons (autopilot, no team talks): Exeter women and Newcastle at the summer review (relegated, board under 25); Bath, Perpignan, Leicester and Gloucester in the season on the old rule, the board at 0 or 1.

### 16 Dec: the goal-line siege (`goalSiege`, Craig 16 Dec)

Craig: "Goal line defence... this is a big part of the game at times, teams are camped on their line - can they hold off wave after wave of attacks... outcome should be try, held up, knock on, put into touch if close to sideline." In 2.0.0 behind a switch, odds "truly unpredictable": nothing fixed, the sides decide it, either outcome always possible.

What it is (src/game/match/siege.ts). An attack on the line is played phase by phase: open play inside the defending side's five-metre zone (the engine's own "close to the line", where held up in open play was read), the backs' "use it" after a stalled maul, and a quick tap five metres out. Pick-and-go, carries and the odd pass wide; the first phase sets it up and from the second each one can end it. It ends in a try, held up over the line (the goal-line drop-out), a knock-on (scrum to the defence), bundled into touch (only when the phase is near a touchline), a turnover, a jackal penalty to the defence, or a penalty to the attack. In open play that penalty goes through the engine's own penalty path (the manager's call, the AI's posts, corner or tap, advantage, the bin for repeated infringing), so the corner and the maul can bring another siege; inside a use-it or a tap the attack taps and goes again (twice at most), and the count and the bin climb.

The odds: the attack's pack power and carrying (scrum, breakdown and attack units) against the defence's tackling, breakdown and pack (defence, breakdown, scrum), each with its legs and the men on the pitch (a man in the bin counts); the defence's discipline sets how often it gives a penalty away; a wet ball adds knock-ons and costs a little at the line; the last ten minutes of a close game make it longer and more desperate (more penalties and errors). The edge is squashed so even the biggest mismatch is never certain.

Not a second try engine. Near the line the tick's own roll is shared out: a share is a siege and a share an ordinary try, so the tries expected there are the tick's (with a 2% lift, below); the penalties a siege gives the attack come out of the tick's penalty window, the siege never squeezes out the penalty and drop-goal share, and with the siege on the open-play held-up roll is not taken where a siege can run (the siege holds them up). The phases draw from the incident dice, as the other near-line incidents do, so a siege watched or simulated is the same siege. With the switch off nothing new is drawn. Inside `matchRules` only.

Presentation. Commentary for every phase and every ending in six languages (written without pronouns, so no women's-game siblings are needed). On both pitches the siege is played as its last few phases near the line, where the engine put them across the field, then the ending, with the count of phases: the 3D tag reads "Siege · 7 phases", the notice says how it ended and the feed adds the siege's own line ("7 phases, and Elliott Stooke holds it up."); the classic pitch shows the banner (HELD UP, INTO TOUCH, KNOCK-ON, TURNOVER, PENALTY WON, PENALTY) and the same line. Key: held up, or a stop by the defence (touch, turnover, jackal) after four or more phases. Extended: every other ending. A siege that ends in a try is the try (always on), played as the phases and the finish. The siege's lines are its own, so defmoments' try-saver and held-up reads never see them (siegeprobe: no doubles).

Measured (scripts/siegeprobe.ts, step3, six worlds, the same fixtures and dice with the switch off and on, 3,000 matches):

| | |
|---|---|
| sieges a match | 2.38 (open play 96%, use it 2.4%, tap 1.8%) |
| phases | mean 5.8; 10th percentile 2, median 5, 90th 11, 99th 17, longest 20 |
| how they end | try 55.4%, held up 12.5%, knock-on 8.8%, touch 2.8%, turnover 6.3%, jackal 4.0%, penalty to the attack 10.2% |
| try rate by the pack gap | weak attack on strong defence 34.4%, weaker 45.8%, evenly matched 50.8%, stronger 59.9%, strong on weak 66.8%; the biggest mismatches 25.0% and 73.8% |
| wet against dry | 51.5% against 57.2% (knock-ons 12.7% against 6.9%) |
| last ten minutes of a close game | 51.9%, 6.3 phases, penalties to the attack 15.9% |
| highlights | siege endings 1.05 a match at Extended, 0.50 at Key |

Results, the same 3,000 fixtures and dice, switch off and on (and two more sets of dice):

| per match | off | on | dice 1 off / on | dice 2 off / on |
|---|---|---|---|---|
| points | 48.35 | 48.25 | 48.26 / 48.06 | 48.04 / 48.16 |
| tries | 6.32 | 6.31 | 6.28 / 6.29 | 6.27 / 6.30 |
| 30+ margins | 14.5% | 14.0% | 12.6% / 13.6% | 12.4% / 13.6% |
| favourites | 70.5% | 68.9% | 69.5% / 70.0% | 69.2% / 69.5% |
| draws | 2.1% | 1.9% | 2.4% / 2.0% | 2.4% / 2.1% |
| yellows | 1.42 | 1.45 | 1.44 / 1.42 | 1.42 / 1.45 |
| held up (all) | 0.43 | 0.37 | | |

(The two extra dice sets were measured before the held-up share was raised and the 2% lift added; neither moves who scores.)

Probes with the switch on (step3): bandcheck pass, 48.2 points, 6.34 tries, 53.6% home, 2.3% draws, 2.6% blowouts (off on this tree: 48.1, 6.29, 54.1%, 2.3%, 2.3%; at a lift of 1 it read 47.9, under the 48 floor, hence the lift). favprobe (full): FAIL 1, favourites 65.4% against the 68-74% band (its tolerance reaches 66.3%); close games now pass (24.4%, were 23.3%); weather +2.1, plan +3.0, referee +4.2, all three 7.2. It is the dice: on favprobe's own worlds and fixtures over four sets of dice the switch off reads 67.6, 65.6, 68.2, 68.1 (mean 67.4) and on 65.4, 65.7, 64.9, 71.5 (mean 66.9). decisionprobe (full) pass. fatiguecap pass (27.9% and 27.8%, bound 28; step3 read 26.8 and 26.4). cardsprobe pass (1.46 yellows, 0.115 reds). resultsgolden re-recorded on purpose (15 of 15 hashes move: every detailed match carries the siege's lines); the fingerprint rebaselined (five of six move). release2probe adds 3d: step3 with `goalSiege` off hashes and scores exactly as v2.0-lite did (scripts/resultsgolden-step3-nosiege.json).

Other checks on v2.0-siege: tsc, langparity, release2probe (with 3d), resultsgolden, calinvariant, carryover20, vitest 715 of 715, defhlprobe (presentation unchanged by it: the defence's own moments now 1.70 a match at Extended, 0.09 at Key, as held-ups near the line are sieges' now), commprobe3d (614 checks, a siege held up among them), live3dprobe (47 checks; two earlier runs lost the renderer mid-match on the loaded box, the third passed), subsstopprobe (passed on the second run; the first did not see the tired-player note inside its five-minute clock), the step3 build and a smoke on its own port (0 errors). runtimematrix was run reduced (both worlds, one seed, three seasons, clean): the full 90 seasons do not fit this box tonight. Siege clips: the last three phases, median 12 s, longest 17 s. Shots at 390x844, normal and big text: /home/claude/shared/siege-shots/ (siege-heldup-*, siege-try-*).

### 16 Dec night: the combined build (text, simulation, press facts and the siege)

v2.0-lite with the QA audit's text fixes (`commText`), its simulation fixes (the eleven switches above), the MAJ-1 press fix behind its own switch (`pressFacts`: without one a long career moved with every other new switch off, Bath 101 from season 4, week 34) and the goal-line siege (`goalSiege`). Every one is on in step3 and full. Measured against the same seeds with every new switch off.

| | new switches off | all on |
|---|---|---|
| soak, 8 careers x 4 seasons, 40,872 league matches: points | 48.0 | 48.0 |
| tries | 6.28 | 6.30 |
| margin / 30+ margins | 15.5 / 13.1% | 15.4 / 12.4% |
| favourites (gap 1.5+) | 70.3% | 68.7% |
| draws | 2.2% | 2.3% |
| yellows / reds a match | 1.57 / 0.092 | 1.58 / 0.095 |
| sackings in 32 career-seasons | 2 | 3 (Gloucester, Leicester, Perpignan) |
| bandcheck, eight worlds: points, tries, home, draws, blowouts | 48.1, 6.29, 54.1%, 2.3%, 2.3% (pass) | 48.4, 6.33, 53.1%, 2.4%, 2.5% (pass) |
| favprobe (1,000 matches) | 67.6% (fails close games, 23.3%) | 64.7% (fails favourites, band 68-74, and away wins 63.7%) |
| favprobe at FAV_N=3000 | 70.6% (fails the even-match home lean, 52.7%) | 68.2% (pass) |
| siegeprobe, 3,000 fixtures, siege off / on | favourites 71.9%, points 48.27 | 68.7%, 48.42 (pass) |

favprobe at 1,000 matches with one switch off at a time: `goalSiege` off 68.6%, `longKicks` off 65.4%, every other new switch off 64.7% (no change: they act over a season, not inside a match). The siege is the switch that lowers favourites, by about two to three points; at 3,000 matches the combined build passes.

Two probes fail only with `goalSiege` and `longKicks` both on (each alone passes); nothing was changed for them, the call is Craig's:
- decisionprobe, penalty: posts in range and the corner when chasing late are worth -0.02 points a match against tapping every penalty (se 0.46); `longKicks` off 0.37, `goalSiege` off 0.87. Long kicks at goal got harder and a quick tap five metres out became a siege, so tapping everything is now about as good as the sensible call.
- fatiguecap: fresh 50s beat tired 75s 28.6% and 28.1% (bound 28); `longKicks` off 27.9 and 27.8, `goalSiege` off 27.7 and 26.9.

**17 Dec, 02:00: `longKicks` OFF in step3 and full.** The penalty call must have an outcome (Craig's rule), so `longKicks` was retuned against decisionprobe with the siege on (penalty-only runs, the same dice): fall-off from 45 m 0.17 points, 45 m with slope 0.012 and floor 20% 0.19, 40 m slope 0.010 floor 20% 0.11, 48 m 0.20, 42 m 0.09, 43 m slope 0.014 floor 18% 0.15 (se about 0.45 every time), where the gentler starts also put 50 m+ kicks back over 49 to 57% (longkickprobe, about 45 kicks a run). None gave a clear margin with a sensible kicking rate, so the switch is off in step3 and full (kept for a retune with the siege). With it off: decisionprobe passes (penalty call 0.37, se 0.43; with the siege off it reads 0.87, so the siege is what narrows it), fatiguecap passes (27.9%, 27.8%), bandcheck 48.1 points, 6.30 tries, 53.7% home, 2.0% draws, 2.7% blowouts (pass), favprobe at 3,000 67.8% (pass; away 69.3%, close games 27.7%); kicks at goal 73.7% overall, 50 m+ 60.5% as before the audit. resultsgolden re-recorded (3 of 15 move); the fingerprint's six do not move; release2probe passes in full. The soak and favprobe rows in the table above were measured with `longKicks` on.

Final checks on the combined build (17 Dec, with `longKicks` off): `tsc -b`, vitest 726 of 726, langparity, textlint, keyprobe, calinvariant, carryover20, defhlprobe, presscardsprobe (and with `pressFacts` off it fails as the base did: 41 questions about the friendly), commprobe3d (614 checks), live3dprobe (47 checks), settingspersist, subsstopprobe (passed on the second run; the first saw the 3D bench open after a colour line), the step3 build and its smoke on :5391 (errors 0).

Passed on the combined build: cardsprobe (1.47 yellows, 0.101 reds), calinvariant, carryover20, runtimematrix reduced (men and women, one seed, five seasons). resultsgolden re-recorded (10 of 15 move); the fingerprint's six do not move. release2probe passes in full, 3d with `goalSiege`, `commText`, `pressFacts` and the simulation fixes off against f789f08; textblindgolden passes with `commText` on and off.

### 17 Dec night: the balance pass (Craig's list after the overnight test)

Each item moves results, so each has its own switch in src/game/release2.ts, on in step3 and full, and is in `BALANCE_PASS_OFF` (scripts/lib/r2sets.ts), which the release probe turns off with the 16 Dec switches. Every switch off is still 1.9.22 to the bit.

**1. Team talks (`talkReact`).** Craig: "i hit calm the nerves and nothing changes. There should be a reaction to each team talk. Positive and negative. They probably shouldn't be nervous for a friendly." Measured first (158 rooms, six clubs): 54% of a league room read nervous, Calm left 47% of the nervous men Unmoved and the room's verdict was "mixed" in 66% of rooms; friendlies had 27% nervous; and the reaction was never shown when the talk was chosen (the tile went straight to the match; the 3D match showed one summary line).
- Calm draws a man below settled 65% of the way back (was 42%); above settled as before. In rooms 40% or more nervous Calm now lands in 94% (was 63%) and lifts 79% of the nervous men; it still rattles nobody.
- A friendly: the room sits half as far from settled and never below the edge of nervous (0 of 345 men nervous); saying nothing before one is not counted as neglect.
- The reaction shows the moment the talk is given, before the tunnel (Preview.tsx): the talk's name, a verdict line (lands, mixed, misses, or a new "nothing to fix" for a settled room, in six languages), every man's reaction, and Kick off. It is read by opening the dressing room on a copy of the career exactly as kick-off does (match/heard.ts): 812 of 812 rooms match the engine man for man, and the career is untouched. The tone cannot be changed once heard. The ready check comes first if the sheet has a problem.
- The verdict is judged by who moved, not only the average (a third lifted and almost nobody rattled lands; nearly half rattled misses).
- Checks: teamtalkreactprobe (new), talkreactsmoke (new, browser), teamtalkprobe (the even-game swing 18.7pp, band 10-18 since 1.9.2 by its tolerance; underdogs 18.1pp; bounded), bandcheck pooled 48.1 on and off. teamtalkprobe's own world bands read 48.0 points against its 48 floor (base 48.2); on eight seasons the talk switch moves the world's scoring by -0.18 (se 0.17), the knock-on of different results in the manager's own matches, and bandcheck's eight worlds do not move.
- The harnesses that pass through the talk modal click through the reaction sheet (38 files, one line each).

**2. Weather by place and time of year (`climateTable`).** Craig: "its not snowing in south Africa in the height of summer." The 2.0 engine never snowed in South Africa, but its one curve for the world drew Durban, Cape Town and Sydney as a frosted midwinter in August and September (156 fixtures on eight seeds), put Johannesburg's rain in its dry winter, Cape Town's in its dry summer, and Kanto's in its dry winter. Now a climate table per region and calendar month (src/game/climate.ts: the highveld, Natal, the Cape, New Zealand north and south, eastern and western Australia, Canberra, the Pacific, Japan and four American climates), read off the fixture's real date: how wintry, the rainy season, snow, frost, hot days and wind. Britain, Ireland, France and Italy keep the calibrated curve exactly (10,384 fixtures identical). The 3D ground's season and frost look follow the place, and spring and autumn follow its months. climateprobe (new): no snow or frozen pitch in southern Africa, coastal Australia or the Pacific; Johannesburg wet in summer, dry in winter; Kanto's January and February 15% wet days (old curve 38%) against September's 36%; every southern December to February on screen as summer or a wet day. Hot days are read from each month's average high (24 degrees and under never, 32 and over always).

**3. Does team selection still matter? (investigation, no switch).** The overnight test read never touching the team sheet as costing 0.3 +/- 3.7 league points a season in 2.0 against 11.7 +/- 3.8 in 1.9.22, and pointed at the conditions engine. Per match the rules do not weaken selection: the same fixtures and dice with the starting XV tired (condition 68) cost 12.9 points of margin with `matchRules` off and 11.8 with it on; low form and morale 4.1 and 2.8. Over a season (scripts/selectionseason.ts: Northampton, a manager who picks the best fit XV every week against one who never opens the game's sheet, the same seed both ways), 30 paired seasons each: 2.0.0 costs 6.1 +/- 2.2 league points, 1.9.22 3.6 +/- 1.8; with the manager's own sheet left untouched (no assistant tidy-up) 8 seeds read 8.3 in 2.0. Selection matters at least as much as it did; the overnight figure was its sample's noise. Nothing changed.

**4. The counter-pick (`counterCost`).** The overnight test: the report's counter every week won titles, because switching plan cost nothing and the analysts read only habits. Measured first (16 paired Harlequins seasons, best fit XV every week both ways): the counter every week against a fixed plan with no preparation +5.0 +/- 3.1 league points; against a fixed plan given the same week's preparation +0.5 +/- 3.7. So the counter's dials were worth little within a season; the edge was the preparation, and over several seasons not being read. Two prices now (oppcoach.ts):
- A plan new this week is rough the first time: the four plan dials moved since the last match, summed, cost attack, defence and the breakdown 0.03% a point for this match, at most 3% (a switch from one counter to another 2.8%, from the middle of the dials to a counter 1.4%, a tweak nothing worth noticing, the same plan or a new season nothing). The commentary says so at kick-off when it is 1.5% or more.
- A sharp dugout sees it coming: an analyst or reactive coach facing a manager who has counter-picked in two or more of his last five matches (recorded on his tape), when this week's dials are the counter to his own side, plans against the dials actually in front of him, as the analyst's homework plans against a habit: pulled toward their counter by his club's quality and the picks seen, never past 0.45. A stubborn coach never does; a counter with no clear shape gives him nothing to plan against. Commentary at kick-off.
- With both on, the same 16 seasons: +3.8 +/- 2.5 without preparation for the fixed plan, -0.8 +/- 3.4 with it. Bath +1.5 +/- 2.5 (was +0.6). counterprobe (new) holds the rules; resultsgolden does not move (no seeded career counter-picks); release2probe passes.

**5. Board targets and mid-table swings (`boardRaise`).** The aim followed the squad's rank alone, which falls as a winning squad ages, so success made the job easier (overnight: Bath asked for 1st, 2nd, then 6th to 7th while winning titles). Now the manager's own last season with this club in this league sets a floor (chairman.ts raisedRung): after a top-four finish the board asks for the first rung at or below one place under it (champions the top two, third the top four), after two titles running the title; a mid-table finish, another club, another league or an older title change nothing, and the aim only ever gets harder. Four seasons on autopilot (seasonswing's manager, Toulouse and Bath, three seeds): Bath's fourth-season aim after titles is now the top two or the title where it was the top four; Toulouse unchanged (its squad already earned the title aim). boardraiseprobe (new), boardaimprobe and release2probe pass; resultsgolden does not move.
- The mid-table swings are not the board's: measured over four worlds and four seasons (Premiership and Top 14), squads hold their order from season to season (rank correlation 0.92 in both builds), but a finish follows the squad's strength at only 0.53 in 2.0.0 (1.9.22 0.56) and last season's finish predicts this one at 0.37 (1.9.22 0.45; clubs move 2.8 places a season against 2.65). The swing is the match results' noise against squad strength, a little wider in 2.0 since the siege and the weather (favourites 68.7% against 70.3%). Narrowing it means the stronger side winning more often everywhere, an engine change with its own testing: left for Craig's call.

**6. The Championship play-off (`playoffHome`).** The overnight test: Coventry won the Championship five times and lost all five play-offs, away. Measured with the Premier club at home (premplayoffprobe, `premPlayoff` on): the Championship side won 12 of 40 (30%) and 19 of 60 (32%), inside Craig's 25-35% target; a stronger play-off day did not move it (27% and 30% on 60 cached seasons). Craig, 18 Dec: move it to the Championship winner's ground. Now drawn there (season.ts), with the day's tired legs and nerves still on the Premier club and the momentum on the challenger whoever is at home (begin.ts), the news in six languages saying so (news.barrageAtUp, its subject, news.upDownBarHome). Measured on 80 seasons: the Championship side wins 25 (31%), 9 (11%) without the play-off day. The engine's home edge is small (STRENGTH.hfa 1.03), so the venue reads as fair rather than as a lift; still inside the target, so left there. premplayoffprobe now reads who is who by league, not venue.

**7. The training load (`trainBalance`).** A trained point is paid for by another (ageing.ts trainPoint, by design: ratings stay true), so the load moved no ability and Light's extra recovery was free. Measured (20 paired seasons each, best fit XV every week): Light +2.1 league points a season against Normal at both Northampton and Bath, Hard -2.6 and -0.2, top-23 ability the same to the hundredth whatever the load. Now the week's intensity is also in the next match (retrain.ts LOAD_EDGE): a hard week x1.012 on attack, defence and the breakdown, a light week x0.993. The same seasons: Light +0.1 and -0.2, Hard -2.1 and +2.1, so each load is a trade (fresh legs and fewer knocks against an edge on the day) and none wins everywhere. The Training screen says so (new words in six languages, shown only with the switch on), and Balanced now says what it does: every attribute keeps its shape, and a focus moves ability into its area and takes it from the others (the overnight's "focus invisible in results"). trainbalanceprobe (new); resultsgolden does not move; release2probe passes.

**8. Money (`fringePrices`).** A bid for one of the manager's men was his price whoever made it, so a fringe youngster fetched a starter's fee from a club he would never play for (overnight: 60-rated 22-year-olds at £2m to £4m, Newcastle £1.3m to £24.9m). Now the buyer looks at its own squad (transferRules.ts needFactor), in the weekly bids and the summer's fringe bids: a man below its 23rd best is bid at half his value, a man whose potential would put him in its first fifteen at four fifths, a man who would make its 23 as before. Newcastle listing everyone outside its best 23 and accepting every bid, six seasons: £67.4m a season off, £55.1m on (the rest is real squad players at fair prices); a 60-rated 22-year-old now draws £1.0m to £1.3m. fringeprobe (new). Not reproduced: the overnight's unspent injection winning matches (+3.4 margin): an unspent XL injection over 8 paired Northampton seasons read -0.8 margin a match, inside the noise; nothing in the match engine reads the balance or the budget. Not changed: money still piles up with nothing to spend it on (a design question), and the board does not mind a fire sale.

**9. Women's possession (`possCurve`, words and figures only).** The possession figure is a tally of each minute's strength ratio, which grows without limit with the gap between the sides; PWR gaps are twice the men's (median paper gap 11% against 5%), so one women's game in eight showed a side under 25% of the ball. Nothing that decides a result reads the figure. The share shown (stats panel, half-time line, feedback evidence, the 3D scorebug) is eased toward rugby's bounds (match/stats.ts possShare): an even game untouched, 85% reads 74%, nobody under about a fifth. 180 league games each: PWR games with a side under 25% 24 (13%) before, 3 (2%) after; the men's Premiership 2 and 0. textblindgolden passes (words only); resultsgolden re-recorded for the half-time line's figures; possshareprobe (new).

**10. Long kicks back on (`longKicks` on in step3 and full).** Shipped off on 17 Dec because, with the siege, kicking at goal read as worth no more than tapping every penalty (decisionprobe -0.02). Broken down by distance out (decisionprobe BANDS=1), posts beat the tap by 0.6 to 0.8 points a call beyond 25 m and match it inside 25 m with long kicks on; the flat aggregate came from the probe's good captain going for the corner late when chasing, a right call a points measure cannot value (1.2 points a call from 15 to 25 m out). Posts against tapping every one, 12 dice a fixture: +0.56 points a match with long kicks off, +0.45 on. The probe's penalty decision is now that: kicking at goal against tapping every one (+0.17 to +0.20 at six dice; passes). Close-in kicks go over a little more (SHORT_K 0.0035 to 0.0055: under 22 m out 83.5%, 40-49 m 53.9%, 50 m and more 37.7%, overall 74.5% against 74.0% off), so the world's points hold: bandcheck 48.0 pooled, 6.27 tries, pass (at 0.0035 it read 47.97, just under the floor). longkickprobe, siegeprobe, release2probe pass; resultsgolden re-recorded.

**11. Small items (`storyGaps` on in step3 and full; words only, resultsgolden unchanged).**
- Play-off defeat story: the news now says what the play-off meant on the day it is played (went up, fell short, stayed up, went down), in place of the old "kept, just" line.
- Headline repeats: the boss's "not looking down" and pressure lines wait eight weeks before they are said again (boss.ts saidAlready); bossprobe passes on and off.
- Salary-cap warning: a club over the cap is told eight weeks and three weeks before the audit, with the amount over and the cap (Bath, £20k a week over a £311k cap: weeks 40 and 45).
- Goal-kicker value, measured, no change: the named kicker takes 81 to 94% of the kicks when he plays, and naming the worst boot (goal kicking 5 against 15) drops success from 79.7% to 65.0%, about 1.5 points a match (Bayonne, 78 matches each way, switch tested and reverted as it changed nothing). The overnight season read of -0.07 is the rotation: when he is rested, the best boot on the pitch takes over.
- Captain value, measured, no change: with this squad's best and worst leaders (12 against 9) the armband is worth 0.25 points a match over 312 matches; a leadership-20 captain is worth 1.4. A wider lift (0.35% a point from 8) was tried and read 0.0 on the real squad, so it was not worth moving every match for and was reverted.
- Full Fitness: kept as it is (owner, 18 Dec).
- Contract expiry: no change. Renewals stay the manager's job (owner, 18 Dec); warnings already go out at 26, 13, 4 and 2 weeks.

**12. Loans between AI clubs (`aiLoans` on in step3 and full; owner 18 Dec: "never the best players, always under 23 tops and rarely in the same league").** The week the summer window shuts, each AI club lends some of its young men who would not get a game at home (ailoans.ts): 23 or under, outside its best 23, not academy, injured, called up, listed or out of contract. He goes to a smaller AI club in the same country, in the same tier or the one below, that would play him; the same league only on a 10% hash per man. At most two out of a club and two in. The borrower pays half his wage, and he comes home at the rollover with the manager's loans (loans.returnLoanIn now takes him from whichever club holds him; for the manager's own loans nothing changes). One inbox line lists the loans that touch the manager's league. Academy men can be lent too (owner, 18 Dec): the best 23 is read off the seniors, and an academy man plays as a senior at the borrower (selection skips the academy) and goes back into his academy, youth list included, when he comes home (Player.loanAcad, loanYouth). ailoanprobe (Leicester world, seed 4242): 60 loans between 123 clubs, 20 of them academy men, ages 17 to 23, none from a best 23, none abroad, 9 inside one league (the same-league gate is one draw a man), all home after the rollover, none with the switch off. release2probe and bandcheck pass; resultsgolden re-recorded.


**15. From CI, 18 to 19 Dec.**
- The shop ladder is trimmed (SHOP_WEEK 9 / 19 / 30 / 42 / 55 thousand a week, from 9 / 20 / 33 / 48 / 65): econprobe's median career had reached 6.2x the AI median against a limit of 6 (5.8x after). Every shop level still repays within three seasons (estatevalueprobe).
- A sour room bites again (`moodBite` on in step3 and full): each point of the starting XV's mood under 6.5 costs 2.5% (1.5% in 1.9.21). The 2.0 match had brought a sour room's cost down from 10 points of win rate to 7 (moodbite, Bayonne); now 11.5 quick, 16.2 full. A content room plays as before.
- An underdog's wrong team talk costs at least what it costs an even side again (owner's rule of 13 Dec): the underdog's downside stake is 3.6 under `talkReact` (3.0 off); 11.5pp against 12.1pp.
- The first morning's deeper free-agent pool is held under the start ceiling (freeagentcap); the pool no longer drops a man a scout report, the shortlist, an offer, a pledge, a pre-contract or the agency names (invariants).
- The penalty-count warning on the live scoreboard is a filled chip, readable on any club colour (nightcontrast).

The whole pass on (step3): bandcheck 48.1 points, 6.31 tries, 53.9% home, 2.4% draws, 2.6% blowouts (pass); release2probe passes.

resultsgolden re-recorded on purpose (careers leicester, bath and connacht move; the twelve seeded matches and the fingerprint's six do not). release2probe and textblindgolden pass.

### The ground style chooser

It exists (src/game/estatestyle.ts, the chooser in src/ui/GroundView.tsx, behind `ESTATE_STYLE_FLAG = false`, with keeping a style tied to Pro Manager). Making it free for everyone has moved to the grounds work (the agent rebuilding the Infrastructure grounds view this week), so it lands with that: a release2 switch read in place of the flag, stylesOwned() true with it on, and Infrastructure passing onStyle to GroundView.

## Checks

On v2.0-lite at the final commit (15 Dec), with every switch on unless said:

- Pass: `npx tsc -b --noEmit`; textlint, tokenlint, cssaudit, eslint (src/ui and src/world), orphancheck; langparity and i18nprobe; vitest 715 of 715 (the fingerprint rebaselined); resultsgolden; release2probe; carryover20 on 1.9.20, 1.9.21 (260da41 and main 26820ae) and 2.0-dev saves (two seasons each through the winter, every rearranged game played); `npx vite build`; the world build and worldfile; the world smoke (errors 0); live3dprobe (four matches on the ground, penalties, half time, the hour, an injury, a reload mid-match, a Test's walk-out on the ground, the classic screen without WebGL, no console errors); commprobe3d (565 checks); lightprobe3d; e2e; resilience; reloadprobe; savequeue; slotprobe; backupreach; keyscreen; exportui; telemetryui; philclashprobe; proseasonprobe; proseasonui; econprobe; upkeepprobe.
- helpcentre and packsprobe are 2.0's (the help centre and move packs are not in 2.0.0): not applicable.
- Screens: every menu screen shot at 390x844 on main and on 2.0.0 (/home/claude/shared/lite-shots/menus/main-*, lite-*, off-*). With every switch on, 27 of 35 are pixel-identical to main (Home differs by sub-pixel antialiasing only); the other seven differ only where 2.0.0 means them to: the title (logo and art), About (the version), Infrastructure (the 3D grounds), Squad, the player page and Match day (the seeded starting condition), Saves (the times). With every switch off, all are identical but the version and the save times.
- Shots: the intro and title at 390x844, 360x640 and 1080x2400, night and day (lite-shots/lite-intro-*, lite-title-*); the 3D match frames from live3dprobe (lite-shots/match/); the grounds (lite-shots/grounds/); the slow-phone fallback (lite-shots/match-slow-fallback.png); the save warning (lite-shots/fix-M3-saves-warning.png).
- Performance, 4x CPU throttle in Playwright (this box draws WebGL in software, with no GPU, so the 3D frame rates below are far worse than any phone): the title ready in 1.7 s (main 2.0 s), 10 MB heap; Home 60 fps; the grounds drawn in 3.0 s and holding 60 fps (drawn on demand), 33 MB heap; the 3D match up in 5.0 s, about 4 fps in software GL, 29 MB heap. The build's assets grow from 7.8 MB to 8.9 MB, none of it in the first download.
- Release build: `npm run build` (tsc -b and vite build) passes; the service worker's precache leaves three.js and the world code out; index.html carries the brand from the first byte. The Android and iOS scaffolds were not run here (no SDKs on this box).

## Commercial readiness

Each item with its proof (15 Dec, the release build, the test billing bridge the store probes use):

| item | result | proof |
|---|---|---|
| every store item on the shelf, bought, acknowledged and banked once | pass | storeprobe 107 checks, tillprobe, spendprobe, moneyprobe |
| Pro Manager, save slots (one free, four with Pro), the Pro prompt | pass | storeprobe, proprompt, slotprobe |
| Max upgrade facilities on sale and working (off sale in 2.0) | pass | storeprobe's shelf rows; Infrastructure keeps its sign; SELLABLE_SKUS is 1.9.21's |
| the salary cap remover (Charter), supporter items, board injections | pass | storeprobe, purchasestate, healrefresh |
| Restore purchases, cancelled purchases, receipts kept across reload, language change, import and a new career | pass | purchasestate (its day-one heal step now starts from a fresh squad: with M8 the squad starts below full condition, so Full Fitness heals at once instead of banking) |
| rewarded and banner adverts, consent first, the no-ads entitlement | pass | adsprobe, rewardedprobe, everypagead, floorad, matchad, spotadui |
| no price drawn by the game, the store quotes | pass | tillface |
| nothing double-charged | pass | tillprobe, spendprobe, purchasestate |
| 1.9.x entitlements carry over | pass | entitlements live outside the save (monetise.ts) and are untouched; purchasestate's restore; carryover20 loads 1.9.20 and 1.9.21 careers |
| zero page errors: e2e, resilience, a season | pass | e2e, resilience, reloadprobe, live3dprobe, the shot runs (page errors 0); a full autopilot season in the browser was not run, engine seasons in carryover20 and release2probe |
| a 1.9.21 career loads and plays a full season | pass (engine) | carryover20: two full seasons from 1.9.21 saves (260da41 and main 26820ae) and from 2.0-dev saves; not run end to end in the browser |
| the 3D match falls back if WebGL fails or the phone is too slow, and remembers | pass | live3dprobe (no WebGL, a lost context); the slow fallback at 4x throttle handed over after 16 s with the note and the choice kept |
| privacy policy and support pages current | pass | public/privacy.html (16 Nov) and support.html (10 Oct): the game still collects nothing itself, ads and consent unchanged |
| no new permissions | pass | no new plugin or native code; three.js is JavaScript; netprobe: nothing shipped reaches the network |
| orientation lock and store rules | pass | Android was already portrait with the portrait feature not required (1.9.14's fix); the match's lock is a request a browser may refuse; tablets left alone |
| telemetry and consent unchanged | pass | telemetryui; no change to the consent or telemetry code against main |
| third-party licences | pass | three.js's MIT notice added to public/third-party-notices.txt |
| Gate: perfprobe | FAIL | a fresh week 18.2x to 18.4x against a 17.3x limit with the conditions engine on (main 15.8x to 17.0x); see Results |

## Launch checklist: what still needs Craig

- The ground style chooser, free: comes with the grounds work (above).
- Store screenshots: the old set shows the 1.9.x title and match. New ones wanted: the 3D match (walk-out, a try, full time), the 3D grounds on Infrastructure, the new title with the logo. Candidates at 390x844 in /home/claude/shared/lite-shots/. The logo for the listing art: /home/claude/shared/brand/phase-logo.png (transparent, 859x381) and phase-logo.webp. App icons are unchanged (the green ball).
- Store listing text: the short release notes above; the description could add "your club's ground in 3D" and "weather that changes the match".
- Permissions: none new. three.js is JavaScript; no plugin, no native code, no new Android or iOS permission. WebGL needs none.
- Orientation: the Android build was already portrait (screenOrientation portrait, the portrait feature declared not required since 1.9.14), iPhone portrait-only and iPad all four (the iOS scaffold). 2.0.0 sets the web manifest and the TWA manifest to portrait, and on a phone every screen asks to be turned upright and locks where the browser allows. Nothing to change in Android Studio or Xcode; if a TWA build is still published, rebuild it so the new orientation is in it.
- Privacy policy and support pages: unchanged in what they say (the game still collects nothing itself; ads and consent are 1.9.21's). The dates on them are 16 Nov and 10 Oct 2026; nothing in 2.0.0 needs them changed.
- Test on a real phone, in this order: a cheap Android (3D match frame rate, heat, Settings, Lighter graphics On, the fallback if it stutters: Match settings, Classic screen), a replacement asked for in open play (the status line, then the bench at the next stoppage), the gear on the 3D match, a menu screen turned sideways, an S25 Ultra at 384x832, an iPhone; turn the phone sideways in a match; a 1.9.21 career loaded and played to its next match; buy Full Fitness on day one of a new career (it heals at once now, since the squad starts below full condition); the Max upgrade facilities row and Restore purchases on the shelf; a rewarded advert and the banner during the 3D match; airplane mode on Infrastructure and in a match (three.js is fetched on first use and then cached).
- App size: the first download adds nothing (three.js and the world code load when a match or Infrastructure first opens, about 580 KB of three.js and the world chunks, cached after).


**13. Office chats that bite (`chatsBite` on in step3 and full; owner 18 Dec: "a bigger impact but the outcome should be based off character and can be either positive or negative").** Praise, a quiet word and an arm round now each land well or badly. Character sets the odds (chats.ts CHAT_ODDS), form moves them (praise to a man out of form -0.25, a quiet word to a man in form -0.4, an arm round to a man in form -0.2), and a hash of the seed, the man and the week decides, so a reload does not re-roll it and the shared stream does not move. Landing well or badly moves his form 0.4 to 0.8 and his morale up to 1.5 either way (it was 0.1 to 0.3 of form), and the player screen shows the change under his reply. Two new replies: praise going to his head, and an arm round read as going soft. chatbiteprobe (every man in the Premiership, ten weeks in form and ten out): every chat can go either way for every character; praise lands well 85% with a Loyal man in form against 48% with a Mercenary; a quiet word 81% with a Professional out of form against 27% with a hothead, and 40% to a Professional in form; an arm round 79% with a hothead out of form against 41% with a Mercenary. One man's form only nudges the side's result: this is about the man, his rating and his mood. officeprobe now pins the switch off (it checks the fixed 1.9.22 chats). release2probe and resultsgolden pass unchanged.

**14. The shop and the boxes pay their way (`estateValue` on in step3 and full; owner 18 Dec: "find a way to make them more value").** Each level cost more than the last and earned the same, so the top of each ladder never repaid; and the boxes earned 4% of the gate against a flat £2,800 a week, which lost money at a small ground. Played a season at each level (seed 4242, before): a shop step repaid in 1.1 to 5.3 seasons at Leicester; a hospitality step in 5.6 to 27.8 seasons at Leicester and never at Bedford. Now each level earns more than the last (model/facilities.ts SHOP_WEEK 9k, 20k, 33k, 48k, 65k a week at a neutral crowd; HOSP_LIFT 6% to 40% of a home gate, with a match-day floor HOSP_MATCH £20k to £140k so a small ground's lounges still sell), and the boxes cost £0.05 a seat a level a week to run in place of the flat £2,800. The Infrastructure card says how long the next level takes to repay at this ground (repaySeasons, from the ledger's own sums: takings less the level's running cost over the ledger's 45 weeks), or that it will not. estateValueprobe, list price, every level: shop 0.6 to 1.4 seasons at Leicester, Bedford and Newcastle; boxes 1.5 to 4.0 at Leicester, 2.5 to 5.8 at Bedford, 4.9 to 9.7 at Newcastle (a 10,200-seat Premiership ground with nine home league games is the slowest: faster there would need more than £100k a match in corporate money at a ground that size). Switch off: Bedford's boxes never repay, Leicester's top level 25.5 seasons, as 1.9.22. release2probe, resultsgolden (unchanged), econprobe and econparity pass.
