# 1.9.19 working notes (2 Dec 2026)

A second player's written report (French, 2 Dec). 1.9.18 was merged the evening before and never built, so this version carries it: the store sees 1.9.19 as the first build after 1.9.17, on version code 81.

## Fixed (three anomalies)
- A lad here on loan could ask, in the press room, to be sent out on loan. A young loanee keeps his academy mark; `media.ts` now passes him over.
- The office flagged a man as well below his standard the week the training report named him best on the grass. The report (`gossip.ts`) picks on form and the incident (`authority.ts`) on one poor match. The report now passes over anyone flagged in the last three weeks or coming off a poor game, and one bad match from a man with form of 7 or more raises no incident.
- A man away with his country complained he was left out and the promise to play him broken (`memory.ts`, the old grudge): "has not played this week" was the whole test. Away, injured, banned or out on loan, it waits.

## Built
- **The length of a bought man's deal** (`ai.buyTerm`, `ai.buyTermsDemand`, the terms sheet). One, two or three seasons, as for free agents and renewals. His own choice is unchanged (three under thirty, two from thirty) and costs what it did; each season away from it costs 6%. A deal agreed with the window shut keeps its length (`PendingDeal.years`). `tests/buyterm.test.ts`, `scripts/buytermui.mjs`.
- **A club's name moves with its results** (`standing.ts`, called in the rollover before the divisions swap). The manager's club only. Finish against the place its reputation predicts (+1 to +3, -1 to -2), a league title (+3 top flight, +1 second tier), the Continental Cup +3, the Shield +2, another cup +1; +6 at most and -3 at worst in a season, between 30 and 95. Perpignan, expected thirteenth, champions: 68 to 74. One board story says so. `tests/standing.test.ts`.
  - Not done for the other 112 clubs: budgets, intakes and the buying rules all read reputation, and a world where winners grow every summer has not been measured.
- **Places that grow with the building** (a player: limits "en fonction des installations ou des entraîneurs"). Nobody loses a place they had.
  - Development focus: five, plus one for each Training Paddock level above 2 (eight at most). `development.focusSlots`.
  - Personal plans: as before (two, the assistant's badge, the coaching route), plus one for each paddock level above 3. `planCap`.
  - Mentoring: four, plus one at Centre of Excellence level 3, another at level 5, and one for an academy coach on the top badge (seven at most). `mentorCap`.
  - The rule lines on the Development panel and Handbook answer 29 say so in all six languages. `devpickprobe`, `planprobe` and `quickfeaturesprobe` pin the building and check both ends.

## Not in this version
- Training groups and a weekly programme (the player's last point). A feature with more than one sensible shape; waiting on the owner's choice.
- Sponsor deal years and the wording of contract lengths (open since 1.9.18).
