# Skins (2.0)

Five palettes, each with a night and a day half. A skin changes the glass and
the six interface roles and nothing else: never the world, the kits, the pitch
or the light (Art Bible, "Skins, day and night"). The colours live in
`src/ui/tokens.css`, the only file allowed to hold a hex; `scripts/skinprobe.ts`
measures every pair and fails the build under WCAG AA.

| Skin | Who wears it | Glass (night / day) | Action (night / day) |
|---|---|---|---|
| Default (the Clubhouse card) | everyone | `#1a201e` / `#ffffff` | green `#34c06f` / `#0f7a43` |
| Tactical Midnight | Pro Manager | deep navy `#0B1424` / `#F6F9FD` | cyan `#00C2FF` / `#00627D` |
| Heritage Gold | Pro Manager | warm charcoal `#1D1A16` / programme cream `#FCF8EF` | old gold `#D9A441` / `#6E4D08` |
| OLED Stealth | Pro Manager | black `#000000`, 94%, no blur / white, no blur | white `#FFFFFF` / black `#111113` |
| Tour | the game, during the secret tour job only | deep red `#2A0C12` / pale rose `#FFF6F7` | jersey rose `#F57A87` / crimson `#A30B24` |

Ownership is unchanged: `src/store/skins.ts` (`skinLocked`, `effectiveSkin`)
keeps the three paid skins for Pro Manager where there is a store to buy it,
and App.tsx puts Tour on by itself for the tour weeks. Skin names are product
names and keep their capitals; fr, es, it and af use the English names, as they
do for Pro Manager, and ja keeps its katakana.

## The six roles, one to one

| Role | Token | Default | Midnight | Heritage | Stealth | Tour |
|---|---|---|---|---|---|---|
| text | `--text-primary` | `#f0f4f2` | `#EEF2F8` | `#F3ECDD` | `#EBEBEB` | `#FBEFF0` |
| secondary | `--text-secondary` | `#b3bdb9` | `#A3AEC2` | `#BDB2A0` | `#A8A8AE` | `#D1AEB3` |
| action | `--primary` | `#34c06f` | `#00C2FF` | `#D9A441` | `#FFFFFF` | `#F57A87` |
| value | `--gold` | `#e9be68` | `#FFB800` | `#EBD9A8` | `#C8A05A` | `#E8B860` |
| danger | `--danger` | `#f27a71` | `#FF7A6E` | `#F2776F` | `#EC5C66` | `#FFA27A` |
| info | `--info` | `#5aa9e6` | `#A78BFA` | `#9AB6D8` | `#8FB8D8` | `#9CC3E6` |

Night values shown; the day half of each block in tokens.css holds the same
six as dark inks. Everything else a skin block declares (hover, pressed and
tint shades, the inks on a filled role, the surface ramp older components still
read, the focus ring, `--positive`) is derived from these. A win stays green in
every skin through `--positive`, so the form guide reads at a glance even where
the action is cyan or white.

Two judgement calls, both written beside the blocks:

- **Heritage Gold is gold-led**, so the action is the badge's old gold and
  value is the paler champagne of a programme's foil. The two golds part by
  weight rather than hue. Danger stays a clear red so a price never reads as a
  loss.
- **Tour's danger is orange**, not red, because its action is already the
  jersey red. A warning must never read as the button.

## Day and night

The choice lives in Settings (top of the page, two buttons: Night and Day) and
nowhere else; the header switch went in 1.9.2. Day is the pale frosted panel
with dark type: each skin's glass tone becomes its pale surface. Night is the
default.

The live match stays at night whatever is chosen (App.tsx): it is played over
the floodlit ground, and its glass, team-colour lines and labels are made for a
dark pane. It wears the night half of the chosen skin, including on the 3D
match screen, whose shadow root reads the app's tokens through the `--m3d-`
block in tokens.css.

## How it is held

- `scripts/skinprobe.ts`: every pair on the old surfaces, the focus ring, the
  masthead by day, and (section 6) the six roles on all three glass levels over
  the backdrop, in every palette; that each palette names its glass and six
  distinct roles; that no skin declares a world, kit or light token; and that
  the Settings swatch row can paint every palette in its own scope.
- `scripts/skinui.mjs`: the Settings page, the swatches (glass and six roles),
  choosing and reloading a skin, day and night on every skin, the Pro lock.
- `scripts/paletteqa.mjs`: the Default values are exactly as they were.
- `scripts/nightcontrast.mjs`, `scripts/contrastprobe.mjs`: every screen in
  every palette and both modes, measured in the browser.
- `scripts/foundationaudit.mjs` reads a swatch in Settings in the scope of the
  skin it offers, so the swatch row is no longer counted as stray colour.

## History

The 1.x notes follow: three skins in v1.2.1, their daylight halves in v1.2.3,
and Tour in 1.5. The values in the tables below are the 1.x ones and are kept
for the record; tokens.css is the source.

# Skins (v1.2.1, daylight added v1.2.3)

Three palettes, chosen in Settings (manager menu, above Report a Bug). Each is
a complete swap of the same role tokens the built-in night/day pair uses, so a
skin can only reach colours the design system already owns.

**Each skin has two palettes, not one.** v1.2.1 shipped them as dark-only and
hid the floodlight switch on them — but the header icon still toggled the
class, so on a skin the button was live and repainted nothing (owner, v1.2.3:
"night/day mode is useless on new skins, fix this so it still works with the
colours but has a light mode version"). The cause is specificity: `.app.skin-*`
carries the same weight as `.app.day` and sits after it, so a skin did not
merely outrank the floodlight, it silenced it. The daylight blocks answer to
`.app.day.skin-*`, which outranks both. Six palettes are now measured, and a
light one that fails AA is as unshippable as a dark one.

The colours live in `src/ui/tokens.css` — the one file in the game allowed to
hold a hex (`scripts/tokenlint.ts` enforces it). `scripts/skinprobe.ts` measures
every pair below and fails the build if any drops under WCAG AA;
`scripts/skinui.mjs` drives the real page in a browser.

## The mapping

The brief named tokens in one vocabulary and the game uses another. They line
up like this — the left column is what was asked for, the right is what the
game actually reads:

| Brief | Token in the game | Notes |
|---|---|---|
| `appBackground` | `--canvas` | the page behind everything |
| `cardBackground` | `--surface-1` | every card and table row |
| — | `--surface-2`, `--surface-3` | elevation is surface lightness, never shadow |
| `headerBackground` | `--hero-gradient` | club header and matchday hero only |
| `primaryButtonBackground` | `--primary` | also the interactive/accent text colour |
| `primaryButtonText` | `--on-primary` | |
| `textPrimary` | `--text-primary` | |
| `textSecondary` | `--text-secondary` | |
| `textMuted` | `--text-muted` | |
| `border` / `divider` | `--border`, `--border-strong` | |
| `statusSuccess` | `--positive` (+ `--on-positive`) | wins, positive deltas |
| `statusDanger` | `--danger` (+ `--danger-fill`) | losses, alerts |
| `statusWarning` | `--gold` (+ `--gold-fill`) | value, attention, prices |

`--positive` is new in v1.2.1. It used to be an alias of `--primary`, which was
true only while every theme's accent was the positive green. Two of these skins
have a cyan or near-white accent, and a form guide that draws a win in the
button colour stops reading at a glance — which the brief specifically said must
not happen. Themes that do not declare `--positive` still fall back to
`--primary`, so the built-in pair is unchanged.

## The three

| | Tactical Midnight | Heritage Gold | OLED Stealth |
|---|---|---|---|
| `--canvas` | `#0B1320` | `#18181A` | `#000000` |
| `--surface-1` | `#162032` | `#232326` | `#1C1C1E` |
| `--primary` | `#00C2FF` | `#E06D7B` | `#E5E5EA` |
| `--gold` | `#FFB800` | `#D8A24A` | `#C8A05A` |
| `--danger` | `#FF7A6E` | `#EF6C63` | `#EC5C66` |
| `--positive` | `#3DDC84` | `#4ED88C` | `#4ED88C` |

## The three, in daylight

The same skin with the ink taken from the other end of each ramp — Midnight
keeps navy and cyan, Heritage keeps burgundy and brass, Stealth keeps its
monochrome and its one red.

| | Tactical Midnight | Heritage Gold | OLED Stealth |
|---|---|---|---|
| `--canvas` | `#EDF1F7` | `#F4F1EA` | `#F2F2F4` |
| `--surface-1` | `#FFFFFF` | `#FFFDF8` | `#FFFFFF` |
| `--primary` | `#00647F` | `#8C1D2A` | `#3F3F46` |
| `--gold` | `#7A5300` | `#6E5210` | `#6B5010` |
| `--danger` | `#C22E20` | `#B32E22` | `#C1281F` |
| `--positive` | `#0F7A43` | `#186B3C` | `#15703E` |

Worst measured pair, of the sixteen each palette is held to: Midnight 5.41:1,
Heritage 6.20:1, Stealth 5.85:1 — all above the 4.5:1 floor.

The WCAG pass (1.9.x) lifted each dark skin's muted and secondary ink so
muted text clears 4.5:1 on the raised home card (surface-2), deepened the tour
skin's hero to `#7A0A1C -> #9C0C24` so the masthead's soft ink reads on it,
and gave every palette a `--focus-ring` at 3:1 or better against the canvas
and all three surfaces. See docs/contrast-audit.md for the numbers.

Heritage's daylight palette is worth one note. The brief supplied `#8C1D2A` as
the interactive colour and the dark block could not use it: 1.73:1 on its own
card, so it became the header gradient instead. On paper it measures 8.6:1, so
daylight Heritage gives the owner's own burgundy back as the accent it was
meant to be.
| `--text-primary` | `#FFFFFF` | `#F4F1EA` | `#FFFFFF` |
| `--text-secondary` | `#A3AEC2` | `#ABA59E` | `#A8A8AE` |
| worst measured pair | 4.8:1 | 4.63:1 | 4.95:1 |

## Where the brief and the game disagreed

Three supplied values could not ship as given. Each was changed as little as
possible and the reason is repeated beside the block in `tokens.css`:

1. **Heritage `#8C1D2A`** measured **1.73:1** on its own card — unusable as
   text. It is a surface colour, and is used as one: it is the header gradient,
   carrying `#F4F1EA` at 8.01:1. The interactive accent is its text-safe twin,
   `#E06D7B` (4.96:1).
2. **Stealth `#7C7C80`** secondary text measured **4.09:1** on `#1C1C1E`, under
   the 4.5 floor the brief itself asked for. Lifted to `#9A9AA0` (6.08:1).
3. **Stealth named one highlight** (`#E63946`) for a game that needs two roles:
   value/attention and loss/risk. Painted with one colour, a price and a defeat
   look identical. The red is kept exactly as given for alerts and losses (as
   `--danger-fill`, with `#EC5C66` as its text-safe twin) and a low-saturation
   amber carries value.

## What a skin does not touch

- **The pitch stays grass.** `--pitch-a`/`--pitch-b` are green in every skin;
  skinning the interface does not repaint a rugby field.
- **Club crests are club data**, not theme, and are unchanged — the skins were
  checked against the league table for exactly this.
- **Referee's cards, the ball, the posts and the tee** are depictions, not
  interface colour, and sit outside the palette in both modes already.
- **Nothing about the football.** No rule, rating or result reads a colour.
