# The commentary bank (for 2.0.0)

Craig will send transcriptions of recent rugby matches. This is how lines written from them get into the game: where the commentary lives, the moment tags that can take new lines, what a line can say, the sheet to fill in and the script that checks and adds it. Nothing here adds a line yet: the first new lines are for 2.0.0 (Craig, 22 Dec).

## Copyright: our own words

Broadcast commentary is copyrighted, and so is a transcription of it. Use the transcriptions for what happens and how commentators react (the moments, the rhythm, the turns of phrase rugby people use), then write each line fresh, in our own words. Do not copy a sentence, or a distinctive phrase, from a broadcast. A rule of thumb: if you could find the line by searching for it, rewrite it. The importer warns about double quotes and about a notes column that says "verbatim" or "copied".

## Where the lines live

- The words: `src/locales/<lang>.json`, the `comm` section, one key per line (`comm.try1`, `comm.try2` ...), in all six languages (en, fr, es, it, af, ja). The English is also stored on each match line for the engine to read back, so keys are never renamed.
- The banks: `src/game/match/lines.ts`. Each bank is a list of keys for one kind of moment (`TRY_LINES`, `KICK_TOUCH`, `DEF_HIT` ...). The engine picks one at random from the bank when that moment happens, skipping any of the last twelve lines said (`said()` in `src/game/match/commentary.ts`).
- How a line is written into the match: `pushLine()` in `src/game/match/live.ts`, with the key and the values for its placeholders. `DEPICTS` in the same file says which lines draw a scrum, a lineout or a maul on the pitch; a new line in a scrum or lineout bank does not need an entry to be said, only to be drawn as one.
- Some lines are picked in code rather than from a bank (a TMO review, a card with its reason, the referee's word, the weather). Those 76 families need a code change for new lines and are not in the table below.

## The moment tags that take new lines

A tag is a family of numbered keys (`try` is `comm.try1` to `comm.try26`). A new line becomes the family's next number and is added to the bank that holds its last key. Counts per language, from `npx tsx scripts/importcomm.ts --inventory` on 15 Dec 2026:

| tag | bank (lines.ts) | lines en / fr / es / it / af / ja | placeholders its lines use |
|---|---|---|---|
| chargeDown | CHARGE_DOWN | 5 / 5 / 5 / 5 / 5 / 5 | {kicker} {player} |
| chargeLineout | CHARGE_LINEOUT | 3 / 3 / 3 / 3 / 3 / 3 | {opp} {team} |
| chargeRegather | CHARGE_REGATHER | 3 / 3 / 3 / 3 / 3 / 3 | {player} {team} |
| chargeSafe | CHARGE_SAFE | 3 / 3 / 3 / 3 / 3 / 3 | {team} |
| chargeScrum | CHARGE_SCRUM | 3 / 3 / 3 / 3 / 3 / 3 | {opp} {team} |
| con | CON_LINES | 8 / 8 / 8 / 8 / 8 / 8 | {player} |
| defHit | DEF_HIT | 8 / 8 / 8 / 8 / 8 / 8 | {player} |
| defSet | DEF_SET | 10 / 10 / 10 / 10 / 10 / 10 | {opp} {team} |
| dropMiss | DROP_MISS | 6 / 6 / 6 / 6 / 6 / 6 | {player} |
| flav | FLAVOR | 26 / 26 / 26 / 26 / 26 / 26 | {player} {team} |
| flavDerby | FLAVOR_DERBY | 5 / 5 / 5 / 5 / 5 / 5 | {player} {team} |
| flavGrass | FLAVOR_GRASSROOTS | 8 / 8 / 8 / 8 / 8 / 8 | {player} {team} |
| flavPac | FLAVOR_PACIFIC | 6 / 6 / 6 / 6 / 6 / 6 | {player} {team} |
| flavWet | FLAVOR_WET | 6 / 6 / 6 / 6 / 6 / 6 | {player} {team} |
| flavWind | FLAVOR_WIND | 4 / 4 / 4 / 4 / 4 / 4 | {player} {team} |
| fun | FLAVOR_FUN | 6 / 6 / 6 / 6 / 6 / 6 | {player} {team} |
| kickBox | KICK_BOX | 7 / 7 / 7 / 7 / 7 / 7 | {opp} {player} {team} |
| kickExit | KICK_EXIT | 7 / 7 / 7 / 7 / 7 / 7 | {opp} {player} {team} |
| kickField | KICK_FIELD | 7 / 7 / 7 / 7 / 7 / 7 | {player} {team} |
| kickLong | KICK_LONG | 6 / 6 / 6 / 6 / 6 / 6 | {opp} {player} {team} |
| kickPin | KICK_PIN | 6 / 6 / 6 / 6 / 6 / 6 | {opp} {player} |
| kickTouch | KICK_TOUCH | 6 / 6 / 6 / 6 / 6 / 6 | {opp} {player} {team} |
| kickUp | KICK_UP | 6 / 6 / 6 / 6 / 6 / 6 | {opp} {player} {team} |
| lateChase | LATE_CHASE | 4 / 4 / 4 / 4 / 4 / 4 | {team} |
| lateHold | LATE_HOLD | 4 / 4 / 4 / 4 / 4 / 4 | {team} |
| lateLevel | LATE_LEVEL | 3 / 3 / 3 / 3 / 3 / 3 | {away} {home} |
| lineout | SP_LINEOUT | 10 / 10 / 10 / 10 / 10 / 10 | {opp} {player} {team} |
| pbpDeep | PBP_DEEP | 6 / 6 / 6 / 6 / 6 / 6 | {player} {team} |
| pbpMid | PBP_MID | 12 / 12 / 12 / 12 / 12 / 12 | {player} {team} |
| pbpPhases | PBP_PHASES | 6 / 6 / 6 / 6 / 6 / 6 | {n} {opp} {team} |
| pbpRed | PBP_RED | 10 / 10 / 10 / 10 / 10 / 10 | {opp} {player} {team} |
| pbpRuck | PBP_RUCK | 10 / 10 / 10 / 10 / 10 / 10 | {opp} {player} {team} |
| pbpWet | PBP_WET | 5 / 5 / 5 / 5 / 5 / 5 | {player} {team} |
| pen | PEN_LINES | 11 / 11 / 11 / 11 / 11 / 11 | {player} |
| restart | RESTART | 10 / 10 / 10 / 10 / 10 / 10 | {opp} {player} {team} |
| scrum | SP_SCRUM | 10 / 10 / 10 / 10 / 10 / 10 | {opp} {team} |
| terrCamped | TERR_CAMPED | 5 / 5 / 5 / 5 / 5 / 5 | {opp} {team} |
| terrMiddle | TERR_MIDDLE | 5 / 5 / 5 / 5 / 5 / 5 | {away} {home} |
| tired | TIRED_LINES | 4 / 4 / 4 / 4 / 4 / 4 | {player} |
| try | TRY_LINES | 26 / 26 / 26 / 26 / 26 / 26 | {player} |
| tryCharge | CHARGE_TRY_LINES | 4 / 4 / 4 / 4 / 4 / 4 | {player} |
| tryDerby | TRY_LINES_DERBY | 5 / 5 / 5 / 5 / 5 / 5 | {player} |
| tryWet | TRY_LINES_WET | 5 / 5 / 5 / 5 / 5 / 5 | {player} |

43 tags with a bank; 76 more numbered families are picked in code (not importable without code).

Some banks are picked by the situation: `tryWet` in the rain, `tryDerby` in a derby, `flavGrass` at grassroots grounds, `flavPac` with a Pacific side, `pbpWet` for phases in the wet, `lateChase`, `lateHold` and `lateLevel` in a close finish. The try lines also have trait links (a Jackal's try, the Step) and the forwards-only and backs-only lists in `lines.ts`: a new try line is picked for anyone until it is added to one of those by hand.

## Placeholders

A line can only use the placeholders its tag's lines already use (the table's last column): the code fills those and no others. The common ones:

| placeholder | what goes in |
|---|---|
| `{player}` | the player in the moment, as the commentary names him (surname particles kept) |
| `{team}` | the side in the moment, short name |
| `{opp}` | the other side |
| `{kicker}` | the kicker (charge-downs) |
| `{n}` | a number the moment carries (phases, metres, penalties) |
| `{hs}`, `{ascore}`, `{home}`, `{away}` | the score and the sides, only on the few lines that say the score |

There is no `{minute}`: the minute is printed beside every line already. A placeholder ending `_k` (such as `{move_k}`) is filled with another line in the reader's language and is for code-picked families only.

## The sheet

One row per line, three columns, saved as CSV (UTF-8). `docs/commentary-bank-template.csv` is a copy to start from.

| tag | line_en | notes |
|---|---|---|
| try | {player} picks a lovely line off nine and nobody lays a finger on him. | from Saints v Bath, 13 Dec, rewritten |
| kickTouch | {player} finds touch, a big kick fifty metres downfield. Lineout {opp}. | |

House style for a line: British English, plain and short (most lines are under 100 characters; 140 is long; 200 is the most), no em or en dashes (a comma, a full stop or a colon instead), present tense, the way a commentator says it live.

## The script

```
npx tsx scripts/importcomm.ts lines.csv            check only: errors and warnings, nothing written
npx tsx scripts/importcomm.ts lines.csv --write    check, then add each line to en.json and its bank
npx tsx scripts/importcomm.ts --inventory          the table above, fresh
npx tsx scripts/importcomm.ts                      its own check (the suite runs it)
```

Errors stop the write: an unknown tag or one picked in code, an empty line, a line already in the bank, a placeholder the tag does not fill, a stray brace, a dash, over 200 characters. Warnings do not: over 140 characters, an American spelling (defense, center, color, -ize and others), double quotes, notes that say the line was copied.

After `--write`:

1. The five other languages need the same keys before `npx vite-node scripts/langparity.ts` passes. The script lists the new keys.
2. `npx tsx scripts/resultsgolden.ts` will fail, on purpose: a bigger bank means the same dice pick a different line, so the hashed commentary text changes. No score, card or result changes. Re-record with `npx tsx scripts/resultsgolden.ts --write` and say so in the commit. release2probe's recorded main hashes (scripts/resultsgolden-1922.json) move the same way.
3. Run `npx vite-node scripts/commprobe.ts` (every key in every language, the same placeholders in each).
