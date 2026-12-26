# PK Normal — project rules

## PROJECT PURPOSE

An original Croatian one-page darts club website. Static-deployable, accurate and equally considered on phones and desktops.

## DESIGN PRINCIPLES

Say normal things plainly and let one real dartboard do the showing. See `docs/design.md`. Preserve premium visual quality. No generic UI components without a documented reason.

## VISUAL RULES

Flat full-width fields, hairline rules, square edges, open lists. No stock people, fake crests or portraits, cards, decorative dashboards, numbered or eyebrow labels, outline type or slogans.

## TYPOGRAPHY RULES

Barlow Condensed 700 display; Barlow 400/600 body. Local font files, Croatian glyphs. Use the scale tokens in `src/styles/main.css`; no readable text under 14px. One semantic H1. Sentence case, except NORMAL and official team names.

## COLOR RULES

Dartboard colours: black #0d0d0c, sisal #e6dfcd (matches), ring green #174430 (team), signal red #ed382b (next match, main action, contact; dark text on it), warm white #f0eee8 text, muted #b0aea6.

## SPACING SYSTEM

8px base; 16/24/32/48/64/96/144 progression. Fluid gutters from 20 to 88px. Generous vertical rhythm.

## MOTION RULES

GSAP orchestrates a real Three.js side-to-rear dart flight and impact. Native scrolling. No scroll hijacking, no scroll-triggered reveals. Stop rendering after motion, pause hidden scenes, dispose resources. Replay and skip always accessible.

## ACCESSIBILITY RULES

Semantic sections, visible focus, 44px controls, dialog focus management, reduced-motion static final scene, no hover-only meaning. Content must survive WebGL failure.

## RESPONSIVE RULES

Phone portrait and desktop are separate compositions. Safe area insets, svh, landscape treatment, no horizontal overflow. Inspect nine required viewports.

## DATA INTEGRITY RULES

Facts live in `src/data/`, source records in docs/sources.md. Owner-provided membership is explicitly distinguished from federation verification. No invented roster, scores, address, contact or founding history.

## PERFORMANCE RULES

Budgets in `scripts/check-budgets.mjs`. Lazy Three.js chunk, capped DPR, procedural geometry, one shadow map, no postprocessing or continuous render loop. Fonts self-hosted. No analytics or tracking.

## CODE QUALITY RULES

TypeScript strict, React functional components, clear cleanup. pnpm install, pnpm build, pnpm test. Do not ship unused scaffolding or TODO sections.

## FACT CHECKING RULES

Official PSGZ/HPS first. Log URL, check date, confidence and source type for every factual statement. Check links before changing data. Federation contact is never club contact.

## ANTI-PATTERNS

No pill grids, generic icons, glass panels, gradients everywhere, fictitious statistics, fake biographies, excessive pinned sections or perpetual motion.

## ACCEPTANCE CRITERIA

Build passes; factual content sourced; mobile/desktop screenshots reviewed; side-entry, camera orbit, rear follow, board and bull impact verified; menu, anchors, keyboard, reduced motion and WebGL fallback tested. Pushing to `main` publishes the site: never without the owner's authorization.

## DART COUNTER
`/#brojac` is a lazy-loaded scoring view. Keep rules in `src/counter/engine.ts`,
independent of UI, and test scoring edge cases before changing them. Preserve
versioned local saves, undo, accessible controls and ten-player layouts. Document
format variants in `docs/counter.md` and source any rule changes. Never treat locally
entered names/results as official club data. New styles must not collide with landing-page
classes; namespace counter-specific components.

## MATCHES AND VENUES
The next match, the match lists and the venue map (`/#karta`, lazy) read
`src/data/fixtures-2026.json` and `src/data/atlas.ts`. Preserve per-event and per-venue
provenance, snapshot freshness, unknown-location handling and Zagreb time-zone correctness.
Never guess venues from legal registration addresses or publish unplayed 0:0 placeholders as
results. What is next is decided by the visitor's clock, not the build. Addresses and calendar
actions must work without WebGL or the map provider. Preserve attribution. See `docs/atlas.md`.

## HIDDEN FEATURES
The merch shop and the virtual duels are off for launch at the owner's request. They live in
`src/hidden/` and `hidden-assets/` and must not reach the public build; `SHOW_SHOP=1` and
`SHOW_DUELS=1` switch them on (`docs/launch.md`). `pnpm build:hidden` keeps them testable.
