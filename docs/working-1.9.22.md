# Working notes: 1.9.22

Follows 1.9.21 (Play version code 84). Play version code for this one: 85.

## To do

### Player feedback (French player, email, 14 Dec 2026)
Translated: "After trying a lower league, Elite 2, I've noticed it can be impossible to recruit a coach. The only 3 candidates offered aren't interested, and they stay the same all season. So, for example, you can't get an academy coach or a kicking coach for the season. The list of candidates should be bigger and cover every level." And: "It would be good to be able to move part of the transfer budget into the wage budget."

1. **Staff hiring at small clubs.** In Elite 2 the staff market can offer only three candidates, none of whom will join, and the list doesn't change all season. Check the candidate pool and refresh in the staff hiring code; offer a wider list across every level, so a lower-league club can always hire someone (a weaker coach who will come, if no strong one will).
2. **Move transfer budget into wages.** Let the manager move part of the transfer budget into the wage budget. Owner, 14 Dec 2026, 11:36: "One for one. No the board dont." So the money moves one for one, with no board approval needed.

### Left over from 1.9.21 (owner, 12 and 13 Dec 2026)
3. **Tap play.** The right quick-tap play scores more tap tries (0.65 a match against 0.42 for the wrong one) but since the referee change it doesn't show in the final score; the comeback rules hand it back. tapplayprobe's over-a-match check fails (shipped as known, owner 13 Dec 11:41).
4. **Favourites at about 67%**, just under the 68% the owner agreed.
5. **Resting tired players** counts only slightly (decisionprobe rest about 0.3 points a match, inside its noise).
6. **A board at zero saved by one upset win.** jobstest passes on the merged build but can flip with any change to match results. Owner to decide whether one win at the floor should clear the sack line.
7. **Autopilot board crisis (Soak, 13 Dec).** A top club run on autopilot drags its board into crisis in 16 of 72 seasons, under autopilotprobe's target. Followed the squad-rank board change.
8. **Close margins to watch.** auditprobe late tries 25.3% (floor 25.0), fatiguecap 25% (limit 28%), perfprobe 15.7x (limit 17.3x).
9. **Parked from 1.9.21:** affiliated clubs abroad and a loan playing-time promise, together ("Wait for affiliate").
