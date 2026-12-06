# Working notes: 1.9.21

Play version code 84. Follows 1.9.20 (code 83), uploaded to both stores on 4 Dec 2026.

## The report
Discord, 6 Dec 2026: "I'm currently sat on 1.8 mil in the bank, not transferring funds, and the board isn't letting me upgrade the training field or any other amenities within the club. This has only just started since the new update."

## What was found
- The rule in `requestFacility` (src/game/season/board.ts) has not changed since October. 1.9.20 did not touch it. The only board change in 1.9.19 and 1.9.20 is the wage request, whose refusal on confidence costs two points.
- The rule: confidence under 45 is a no. Above that the board carries 0% (under 58), 30% (58), 55% (70) or 70% (78) of the cost, and the club must hold 1.25 times its own share. At 1.8m and confidence under 58, anything over 1.44m is refused; a level 5 paddock is 2.0m.
- The trap: a refusal shuts the boardroom to every building request for eight weeks, and a request inside that window is `pressBoard`: the first halves the board's confidence, each one after takes a quarter of what is left. The Infrastructure screen showed none of it. The buttons looked as they did before the refusal.
- Not confirmed that this is the player's case: his refusal message and board confidence were asked for.

## What changed
- **Infrastructure screen.** While the door is shut a line reads "The board turned down your last building request. It will hear another in about N weeks." and the request buttons, the stand included, are disabled. The line is shown twice: in the stand card, and above the facility list, which is where the refusal is given. A building the chairman has granted keeps its button, because collecting a grant is not a request. Six languages.
- The engine rule is untouched: `pressBoard` still answers a request made inside the window, for any caller that is not this screen.
- Owner, 6 Dec: "Build 2 not 1". The other half offered (showing the board's share and the club's share before asking) was not built.

## Tests
- `scripts/doorshutui.mjs` (new, in the browser list): notice with the weeks left, every button off, a tap on one presses nobody, a granted building stays live, one week reads as one week, the door reopens after eight.
