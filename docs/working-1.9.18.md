# 1.9.18 working notes (1 Dec 2026)

A player's written feedback (four points) and the store detail the last three counts-only reports were missing.

## Fixed
- The contract year read a year short everywhere. `contractEnds` is the season a deal ends with, and season 0 is 2026-27, so a deal ending with it runs to June 2027; the screens printed 2026. One helper now does the sum (`contractYear` in model/calendar.ts) and every screen and story uses it: the Squad contracts tab, the player page chip and renewal line, Finances top earners, Offers, the transfer search (which showed "2027-28" while the squad showed a year), and the news for signings, renewals, free transfers and kept jokers. `tests/contractyear.test.ts` pins the printed year between the two seasons.

## Built
- SOLD on the squad list and the team sheet. A bid accepted while the window is shut is agreed, not done, and the player stays until it opens. Only his own page said so, and a player reported the sale as lost. `AvailTag` now adds a gold SOLD mark for a pending sale, after any injury or ban mark.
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
