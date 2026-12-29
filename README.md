# PK Normal

Website of Pikado klub Normal, a darts club from Zagreb: next match, schedule and results, venue
map, team, a darts scorer and contact. Croatian, English and German. A static site with no
backend, cookies or tracking.

React 19, TypeScript, Vite 8, Three.js with GSAP for the opening throw, MapLibre for the map.
Fonts are self-hosted (licences in `docs/licenses`).

## Run

Node.js 22.18+ and pnpm 11.

```sh
corepack enable
pnpm install --frozen-lockfile
pnpm dev            # http://localhost:5173
```

## Build and test

```sh
pnpm build          # dist/, prerendered and checked against size budgets
pnpm build:hidden   # dist-hidden/, with the shop and duels switched on, for their tests
pnpm test           # makes both builds and runs Playwright with axe against them
```

`pnpm exec playwright test tests/site.spec.ts` runs one file against builds that already exist.
Set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` to use an existing Chromium; `QA_BASE_URL` points the site
tests at another address.

## Publish

A push to `main` builds and publishes through GitHub Pages (`.github/workflows/pages.yml`). Moving
to the club's own domain, switching the shop and duels back on, and returning to the previous
version are described step by step in [docs/launch.md](docs/launch.md) (Croatian).

`SITE_URL` (canonical address, share image, sitemap, structured data) and `SITE_BASE` (subfolder)
come from GitHub in that workflow. On another host set `SITE_URL` to the real HTTPS address;
without it those tags are left out.

## Where things are

| | |
|---|---|
| `src/sections/` | the page, top to bottom: Hero, Matches, Team, Club, Scorer, Contact |
| `src/data/` | every fact on the page, with sources |
| `src/three/` | the board, the dart, camera framing and the throw |
| `src/counter/` | the scorer; rules in `engine.ts`, independent of the interface |
| `src/atlas/` | venue map and calendar export |
| `src/i18n/` | translations; Croatian is the source text |
| `src/hidden/` | shop and duels, not in the public build |
| `scripts/` | prerendering, metadata, budgets, still images |

`node scripts/update-fixtures.mjs` brings in new match results and moved dates; see
[docs/atlas.md](docs/atlas.md). The order of the players refreshes itself every week
(`.github/workflows/weekly.yml`).

After changing the 3D scene run `pnpm dev` and `node scripts/posters.mjs` to regenerate the still
images, the share image and the icons.

Rules for changes are in [AGENTS.md](AGENTS.md); see also [docs/design.md](docs/design.md),
[docs/atlas.md](docs/atlas.md), [docs/counter.md](docs/counter.md), [docs/i18n.md](docs/i18n.md)
and [docs/sources.md](docs/sources.md).
