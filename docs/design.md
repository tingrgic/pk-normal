# Design

**Idea.** The club is called Normal, so the site says normal things plainly, with a straight
face, and lets one real dartboard do the showing.

**Best of both (28 December 2026, the owner's request).** From the first version: the nerve,
meaning huge type, black, white and red, short dry lines, the 180 descriptions and
the dart as a sign. From the second: the calm, meaning the real board, the next match on the
first screen, open lists, sourced facts, and tools that open in place. Not brought back: the shop,
the forecasts, numbered labels, outline type, cards and the plate joke.

**Colour.** Everything comes from a dartboard.

| Token | Value | Meaning |
|---|---|---|
| `--color-bg` / `--color-raised` | `#0d0d0c` / `#1b1b19` | the club, the stage, the scorer |
| `--color-sisal` | `#e6dfcd` | information: matches and venues |
| `--color-accent` | `#ed382b` | the full stop, the next match, contact; always with dark text |
| `--color-text` / `--color-muted` | `#f0eee8` / `#b0aea6` | text on dark; the first is also the team's field |

**Type.** Barlow Condensed 700 for names and headings, Barlow 400/600 for the rest. Scale:
14, 16, 18, 24, 32 and four display sizes. Nothing under 14px outside the map provider's credit.
Thin strokes drown in the red of the contact section, so its text is semibold and at least 18px, and
its two buttons are black with light text.

**Words.** The menu keeps the plain names: Utakmice, Ekipa, Klub, Brojač, Kontakt. The headings
may talk ("Ti bacaj. Mi brojimo."), one line per section and never in place of a fact. Buttons say
what happens. No numbered labels. No sentimental slogans: "Novo ime. Isti gušt." became "Igramo u
Sesvetama." and "Normal je imati svoj đir." went (29 December 2026, the owner's request). No trade
talk a newcomer cannot read: the scorer says 301 and 501, never X01.

**Danas smo.** 180 descriptions of the team, one for each point of a perfect visit
(`src/data/moods.json`). One word fills the stage over a wire board; the lit field moves one place
with every description. Buttons, arrow keys and a swipe all work, and nothing moves on its own.

**Signature.** A dart is thrown from the side, the camera swings behind it and follows it
into the bull. Regulation proportions (`src/three/board.ts` works in millimetres), pressed
sisal, raised wires, a wire number ring, one lamp and its shadow; the dart (`src/three/dart.ts`)
is turned from one profile. It renders only while something moves. It can be skipped and
replayed, never blocks scrolling, and is replaced by a still for reduced motion, for failed
WebGL and without JavaScript.

**The team.** The headline is the section: "Svatko svoj." is followed by the nine names, and the block
ends in "Zajedno Normal." No list, no picture beside it. The name under the pointer, the finger or
the keyboard focus turns red.

The best share of legs won in the league comes first; of equal shares, the one with more legs won.
The cup does not count. The order changes every week by itself (`docs/launch.md`). No caption
explains it (the owner had it removed), so the layout must not contradict it: every line is set to
the full width and holds at least as much as the one above, so nobody is set larger than the player
before them. `src/data/squad.ts` breaks any order that way and a test tries all 362,880. On phones
each name is a line of its own and all nine are one size. The page prints nobody's percentage.
Widths of the names are measured in the display face and stored in `src/data/club.ts`; a test
measures them again.

**Start.** The throw is the first thing the page does. The scene file is requested from the head,
runs without React and warms the graphics card up before the first frame; React arrives when the
flight ends, or at once if the visitor touches something. On a slow line the text and the first
frame of the dart are there from the first paint, so nothing jumps. Fonts are cut to the characters
in use (41 kB together).

**First screen.** The red strip with the next match closes it at the very bottom, however tall the screen is
(29 December 2026, the owner's request). Only a window too short for the board, the text and the strip lets it run over.

**Forced dark modes.** The page is dark by design and says so: `color-scheme: only dark`, `only light` for the matches,
and a lock for Dark Reader. A browser may repaint it all the same, so nothing rests on a dark text stroke; the edge
around the big word is made of shadows.

**Order.** Next match in the first screen, then the team in a word, matches and venues, team, club, scorer, contact:
what people come for, most wanted first.

**Corners.** Fields, lists and dialogs are square. Buttons and form fields are rounded, all by the same 10px
(`--corner`; 29 December 2026, the owner's request). Buttons that used to share edges, the games in the scorer and the
map controls, stand 6px apart.

**The small board.** Every click is a dart, however fast. With the third, "Otvori brojač" swells once to say where the
real counter is; not with reduced motion.

**Changed from the first version.** Numbered labels, outline type, cards, the crosshairs
and the pages-inside-a-page are gone. The
scorer and the map open in place with the site's own header. Month and home/away filters were dropped: 22 matches fit in
two short lists. Dart-shaped arrows became plain arrows, because they were not readable at
text size; the dart stays on the map, where it is large enough.
