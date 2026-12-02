# 1.9.18 working notes (1 Dec 2026)

A player's written feedback (four points) and the store detail the last three counts-only reports were missing.

## Fixed
- The contract year read a year short everywhere. `contractEnds` is the season a deal ends with, and season 0 is 2026-27, so a deal ending with it runs to June 2027; the screens printed 2026. One helper now does the sum (`contractYear` in model/calendar.ts) and every screen and story uses it: the Squad contracts tab, the player page chip and renewal line, Finances top earners, Offers, the transfer search (which showed "2027-28" while the squad showed a year), and the news for signings, renewals, free transfers and kept jokers. `tests/contractyear.test.ts` pins the printed year between the two seasons.

## Built
- No SOLD mark on the lists. It was built on the squad list and team sheet for a sale agreed and waiting on the window, then taken out the same day (owner: "Sold should just be in their profile not on the XV page"). The player's own page already says it, and that is the one place it stays.
- One line under the starting XV when three or more starters are in the tired band (under 68%): why, and the three ways out (rotate, bench, a Light training week). No number in the engine moved.
- Feedback report STORE section: Buy taps by product, and failures by product and reason (built 24 Nov on `feedback-store-reasons`, first shipped here).

## Second round, same day
- The rest of the squad under the 23 (the player's fourth point). First-team men outside the 23 are listed under the bench on the sheet's own grid, forwards then backs, in position order. A name then a shirt, or a shirt then a name, moves a man. Unavailable men stay listed, dimmed, with the reason. The picker sheet is unchanged and still holds the scholars. `scripts/restsquadprobe.mjs` checks it at 412 and 360.
- The in-match tactics counter needed nothing: 1.9.13 already made it one count a stoppage (report #2's 1,025 was a count per slider step).
- `scripts/tacticsimpactprobe.ts`: what the tactics are worth over a league season with the team sheet held equal. Figures in the section below.

## Not in this version
- Sponsor deals print "to the end of {year}" with the year their last season starts. Same reading as the old contract year; left alone until the owner says which year he wants there.
- Term labels: "2 years" on a renewal or a free agent means this season and two more. The chip now shows the true end, so a two-year deal signed in 2026-27 reads Jun 2029.

## What the tactics are worth (tacticsimpactprobe, Northampton, 24 worlds, one league season each)
| Manager | League points | Wins | Mean place |
|---|---|---|---|
| Absent: never opens a screen | 41.1 | 7.5 | 6.54 |
| Picker: best XV, tactics untouched | 52.3 | 10.3 | 3.71 |
| Planner: best XV and the analyst's plan every week | 58.5 | 11.3 | 2.79 |
| Wrecker: best XV, every dial at one end | 41.3 | 8.0 | 6.17 |

- Picking the side: +11.2 points a season (standard error 2.5), ahead in 19 of 24 worlds.
- Taking the analyst's plan: +6.2 (1.7), ahead in 17 of 24.
- Tactics badly wrong: -11.0 (2.8), ahead in 4 of 24.
- Not measured: what watching a match adds over an instant result (a person's substitutions and stoppage changes against the assistant's). The probe cannot play a watched match as a person would.

## What the squad's mood is worth (moodimpactprobe, Northampton, 16 worlds, best XV every week)
| Room | League points | Wins | Mean place |
|---|---|---|---|
| Sour: every senior pinned at 3 | 46.5 | 9.0 | 5.06 |
| Left to run | 52.3 | 10.3 | 3.69 |
| Happy: pinned at 9 | 55.9 | 11.3 | 2.94 |

- Happy over sour: +9.4 points a season (standard error 2.7), ahead in 15 of 16 worlds.
- Left alone the squad averages 6.6 of 10. About 21 men a season spend at least a week unsettled (4.5 or under; the probe never rotates, so the fringe sit out), and 0.4 ask to leave.
- A sale agreed while the window is shut changes nothing about the man until it completes: no mood change, no change in how he plays. The room's reaction (fallout.saleFelt) lands on the day he goes.

## A mood that costs something (restless.ts, owner: "Both")
Three rules at the manager's club only. No draws, stories through heldnews, the AI world's fingerprint unchanged.

- Waiting to go. A sale agreed with the window shut lands on the man that day. Wanted out (unsettled, listed, not in the plans): mood +1. Had not asked: mood -1.2 (a loyal or professional man x1.3, a mercenary or ambitious one x0.6); until the window opens his mood is held at 5 or under and his form loses 0.2 a week down to 4.
- The letter. A key, rotation or squad man with his mood at 4 or under for six weeks running asks to leave, whatever his minutes. Withdrawn when his mood is back to 5.5, never by the team sheet alone. Three mood letters open at once at most. The player page chip says which kind of request it is.
- The drag. From his third sour week, and while a mood letter is in, his two best friends (a bond of 30 or more) lose 0.12 a week, down to 5 and no further. Said once a season per man.

Measured after (moodimpactprobe, Northampton, 16 worlds):

| | Before | After |
|---|---|---|
| Best XV every week: league points | 52.3 | 51.9 |
| Best XV every week: requests to leave a season | 0.4 | 2.0 (0.4 over minutes, 1.6 over mood) |
| Best XV every week: a sour mood reaching friends | never | 1.4 times a season |
| Team sheet left to the game: requests to leave a season | not measured | 4.2 (1.8 over minutes, 2.4 over mood) |
| Happy room over sour room | +9.4 points | +8.9 points |

- The first cut used bonds.ts's CLOSE (50) for "friend" and the drag never ran: a first season seeds bonds up to 36 and none reaches 50. It also had no cap on open letters, and the manager who never picks a side took 7.3 mood letters a season.
- bondsprobe's "has something to say" check needed a third fallback world (190). The three it asked all landed on nought once the mood rules re-dealt them; over 18 worlds the ledger told 21 stories before and 13 after, 0 to 3 a world both times.
- Not run: autopilotprobe (108 worlds, about an hour).

## The requests, turned up (owner, evening: "Fix those requests")
Read as: the 2.0 a season was too soft. Sour weeks before a letter 6 -> 4, open letters at once 3 -> 5.

- Four weeks on its own did almost nothing (1.6 -> 1.8 mood letters a season). The cap of three was the limit: 47 of 282 weeks were spent at it, because a letter stays open until the mood is put right. About 4.7 counted men a season reach four sour weeks; another 4.8 are prospects, who write no letter.
- After both changes (16 worlds): the manager who names the same XV every week gets 3.0 requests a season (0.4 over minutes, 2.6 over mood), league points 52.5. The manager who never picks a side gets 5.1 (1.5 and 3.6).
- The table above this section is the six-week, cap-of-three reading.

## The Gate after the merge (1 Dec, evening)
The first Gate on main after the merge failed in every job. Two causes, both from this version:

- `scripts/restsquadprobe.mjs` was in no suite list, so the orphan check stopped every engine shard in its first minute. It is in the BROWSER list now. `tacticsimpactprobe` and `moodimpactprobe` are measurements of 11 to 16 minutes and are in SLOW (the weekly soak), where they would otherwise have run in the engine shards against a 15 minute timeout.
- The scroll audit: with the rest of the squad listed, the team sheet was 4.31 screenfuls deep in landscape against a limit of three. The list is now shut until asked for, behind a button with a count on the Replacements heading (a heading of its own still measured 3.07), and the choice is kept on the device. Shut, the page measures 2.97.
- Not from this version: `natonlyui` timed out in browser shard 2 on the scheduled run of 30 Nov, before the merge.

## A second player's report (2 Dec 2026)
A second player's written report (French, 2 Dec). 1.9.18 had been merged the evening before and not built, so the owner kept it all in this version: "It should all be under 1.9.18 as that hasnt been uploaded yet". Built on the branch named v1.9.19 before that was said; the branch name is the only place the other number survives.

### Fixed (three anomalies)
- A lad here on loan could ask, in the press room, to be sent out on loan. A young loanee keeps his academy mark; `media.ts` now passes him over.
- The office flagged a man as well below his standard the week the training report named him best on the grass. The report (`gossip.ts`) picks on form and the incident (`authority.ts`) on one poor match. The report now passes over anyone flagged in the last three weeks or coming off a poor game, and the man it named in the last fortnight is not the one flagged (`GameState.trStar`). A first cut made a form of 7 or more excuse a poor match; it cut the incidents in a two-season walk from twelve to three and the pull request's Gate caught it through `bondsprobe` (the rooms that sour over ignored incidents stopped souring).
- A man away with his country complained he was left out and the promise to play him broken (`memory.ts`, the old grudge): "has not played this week" was the whole test. Away, injured, banned or out on loan, it waits.

### Built
- **The length of a bought man's deal** (`ai.buyTerm`, `ai.buyTermsDemand`, the terms sheet). One, two or three seasons, as for free agents and renewals. His own choice is unchanged (three under thirty, two from thirty) and costs what it did; each season away from it costs 6%. A deal agreed with the window shut keeps its length (`PendingDeal.years`). `tests/buyterm.test.ts`, `scripts/buytermui.mjs`.
- **A club's name moves with its results** (`standing.ts`, called in the rollover before the divisions swap). The manager's club only. Finish against the place its reputation predicts (+1 to +3, -1 to -2), a league title (+3 top flight, +1 second tier), the Continental Cup +3, the Shield +2, another cup +1; +6 at most and -3 at worst in a season, between 30 and 95. Perpignan, expected thirteenth, champions: 68 to 74. One board story says so. `tests/standing.test.ts`.
  - Not done for the other 112 clubs: budgets, intakes and the buying rules all read reputation, and a world where winners grow every summer has not been measured.
- **Places that grow with the building** (a player: limits "en fonction des installations ou des entraîneurs"). Nobody loses a place they had.
  - Development focus: five, plus one for each Training Paddock level above 2 (eight at most). `development.focusSlots`.
  - Personal plans: as before (two, the assistant's badge, the coaching route), plus one for each paddock level above 3. `planCap`.
  - Mentoring: four, plus one at Centre of Excellence level 3, another at level 5, and one for an academy coach on the top badge (seven at most). `mentorCap`.
  - The rule lines on the Development panel and Handbook answer 29 say so in all six languages. `devpickprobe`, `planprobe` and `quickfeaturesprobe` pin the building and check both ends.

- **Unit sessions** (owner: "Lets go with A"). The squad session can be split so the forwards and the backs each work their own weekly focus (`season/training.ts sessionFocus`, `GameState.unitFocus`). Off, nothing moves: the same focus and the same single draw a man. On, each man's session is his unit's; the specialist coach, the paddock and the load count as before, a man on a personal plan follows his plan, and while the pre-season plan is doing its work the whole squad is on the plan's session. On the Training screen it is one button and two rows of chips. `tests/unitsessions.test.ts`, `scripts/unitsessionsui.mjs`.

### Not in this version
- A second, lighter session in the week and free-form groups (the rest of the player's last point). The owner chose unit sessions from three shapes offered; these two were the others.
- Sponsor deal years and the wording of contract lengths (open since 1.9.18).
