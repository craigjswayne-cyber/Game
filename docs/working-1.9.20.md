# 1.9.20 working notes (3 Dec 2026)

The open points 1.9.19 left, each researched and closed or stated as it stands (owner: "Solve everything thats open. Research, and solve those").

## Fixed
- **The kicking game was worth more than width.** Measured over 1,200 matches a style against all five defences: the kicking game won by 4.70 points a match, width by 1.41, the other three between 3.06 and 3.82. Width's try factor 1.08 to 1.16, penalty factor 0.95 to 1.0, turnover 1.1 to 0.95; the kicking game's territory 1.0 to 0.8 (`styles.ts ATK_FX`). After: width 3.11, the kicking game 3.72. styleprobe's limit is back at 4 and its own 600-match rows read within 1.6. Fingerprint unchanged.
- **Welsh grounds.** Checked against Wikipedia's list of stadiums in Wales by capacity and the clubs' pages: Aberavon 3,000 to 8,000, Newport 5,000 to 3,246, Colwyn Bay 6,000 to 6,080, Swansea 5,000 to 7,000 (rebuilt in 2026; sources say "close to 7,000" and 8,396 planned). Six stood. Carmarthen's colours are red and gold (the kit maker's post on the 2026-27 shirt), not navy and gold.
- **Welsh ages.** Cardiff's and Newport's own squad pages print an age: 15 and 13 men corrected. Llandovery had them already.
- A Newport name was misspelt (Callum Bradbury).

## Researched, nothing to change
- **"Did terribly in my 2nd and 3rd season."** The Stormers and Dings were run for four seasons on six seeds, once as the manager's club (best fit XV every week, nothing else done) and once AI-run with the manager elsewhere. Mean finish at the Stormers: managed 2.0, 1.8, 5.7, 4.8; AI-run 4.0, 3.3, 4.5, 4.2. At Dings: managed 6.8, 9.5, 4.5, 8.7; AI-run 10.7, 9.2, 9.3, 8.0. No handicap on the manager's club. The managed side's third season is where it falls, and its senior squad has gone from 42 to about 28 by then: nobody was renewed. A manager who renews everyone due (tested: every renewal accepted at the asking wage, wage room left over every summer) finished 2, 2, 8 and 2, 3, 4 at the Stormers and 2, 5, 3 at Harlequins. Letting contracts run out is meant to cost a squad (owner, v1.1.17), and it does.
- **The iOS scaffold.** `packaging/ios/scaffold.sh` was run end to end on Linux on this branch: exit 0, the quoted-include check is off in both build configurations of the App target, and the unused `responseType` is patched in the filesystem plugin Xcode compiles. What a Mac alone can show is whether Xcode's issue list is shorter; the four AdMob deprecations are expected to remain.
- **The new translations.** Every string added in 1.9.19 (62 keys, five languages) was checked by program against the terms the game already uses for wage budget, board, loan, window, assistant, squad and relegation: no outliers.

## Still as it was
- Ages at seven Welsh clubs are estimates (their sites print none).
- North Wales' black and red is not checked against a source.
- The five languages have not been read by a native speaker.

## What CI caught
Three probes, no game code.
- **pyramidprobe** read a drawn barrage as an away win; it now asks the engine's own `tieWinner`.
- **roomprobe**'s broken-promise scene: the signing was hurt for three of the eight weeks and the starter got his shirt back; the signing is kept fit and the starter off the bench.
- **coachriftprobe** now reads the rift's pull after three weeks, before the two copies of a world diverge: lower in 32 of 32. Its twelve-week reading had needed rescuing four times.

## Added on 4 Dec, after the screenshots
- **An agreed transfer stands.** Owner, on seeing the sale letter: "You should not be able to call off an agreed transfer." The "Call the deal off" button is gone from the player page, `callOffDeal` is gone from the engine, and the sale letter no longer mentions a way out (six languages). This covers signings and sales agreed while the window is shut. A signing can still fall through on the day if the club cannot pay for it; that is the engine's rule, not the manager's choice. `dealwindowprobe` now checks there is no call-off.
