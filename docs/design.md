# Design

**Idea.** The club is called Normal, so the site says normal things plainly and lets one
real dartboard do the showing.

**Colour.** Everything comes from a dartboard.

| Token | Value | Meaning |
|---|---|---|
| `--color-bg` / `--color-raised` | `#0d0d0c` / `#1b1b19` | the club, the stage, the scorer |
| `--color-sisal` | `#e6dfcd` | information: matches and venues |
| `--color-green` | `#174430` | the team |
| `--color-accent` | `#ed382b` | the bull, the next match, contact; always with dark text |
| `--color-text` / `--color-muted` | `#f0eee8` / `#b0aea6` | text on dark |

**Type.** Barlow Condensed 700 for names and headings, Barlow 400/600 for the rest. Scale:
14, 16, 18, 24, 32 and four display sizes. Nothing under 14px outside the map provider's credit.

**Words.** Headings are the plain name of the thing: Utakmice, Ekipa, Klub, Brojač, Kontakt.
Buttons say what happens. No slogans, no numbered labels, no text that only decorates.
The exception is on purpose: the club's own line and the 180 self-descriptions in Klub,
kept from the previous site. Whether the club still stands behind them is the owner's call.

**Signature.** A dart is thrown from the side, the camera swings behind it and follows it
into the bull. Regulation proportions (`src/three/board.ts` works in millimetres), pressed
sisal, raised wires, a wire number ring, one lamp and its shadow; the dart (`src/three/dart.ts`)
is turned from one profile. It renders only while something moves. It can be skipped and
replayed, never blocks scrolling, and is replaced by a still for reduced motion, for failed
WebGL and without JavaScript.

**Order.** Next match in the first screen, then matches and venues, team, club, scorer, contact:
what people come for, most wanted first.

**Changed from the first version.** Numbered labels, outline type, monogram portraits, cards,
the crosshairs, slogans and the pages-inside-a-page are gone. The scorer and the map open in
place with the site's own header. Month and home/away filters were dropped: 22 matches fit in
two short lists. Dart-shaped arrows became plain arrows, because they were not readable at
text size; the dart markers stay on the map, where they work.
