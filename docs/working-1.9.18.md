# 1.9.18 working notes (1 Dec 2026)

A player's written feedback (four points) and the store detail the last three counts-only reports were missing.

## Fixed
- The contract year read a year short everywhere. `contractEnds` is the season a deal ends with, and season 0 is 2026-27, so a deal ending with it runs to June 2027; the screens printed 2026. One helper now does the sum (`contractYear` in model/calendar.ts) and every screen and story uses it: the Squad contracts tab, the player page chip and renewal line, Finances top earners, Offers, the transfer search (which showed "2027-28" while the squad showed a year), and the news for signings, renewals, free transfers and kept jokers. `tests/contractyear.test.ts` pins the printed year between the two seasons.

## Built
- SOLD on the squad list and the team sheet. A bid accepted while the window is shut is agreed, not done, and the player stays until it opens. Only his own page said so, and a player reported the sale as lost. `AvailTag` now adds a gold SOLD mark for a pending sale, after any injury or ban mark.
- One line under the starting XV when three or more starters are in the tired band (under 68%): why, and the three ways out (rotate, bench, a Light training week). No number in the engine moved.
- Feedback report STORE section: Buy taps by product, and failures by product and reason (built 24 Nov on `feedback-store-reasons`, first shipped here).

## Not in this version
- The player's fourth point: the rest of the squad listed under the 23 in position order, in place of the separate swap sheet. Needs a layout decision for portrait and landscape.
- Sponsor deals print "to the end of {year}" with the year their last season starts. Same reading as the old contract year; left alone until the owner says which year he wants there.
- Term labels: "2 years" on a renewal or a free agent means this season and two more. The chip now shows the true end, so a two-year deal signed in 2026-27 reads Jun 2029.
