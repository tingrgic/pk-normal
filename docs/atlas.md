# Matches and venues

The match lists (`src/sections/Matches.tsx`) and the next match (`src/sections/Hero.tsx`) read
one dated snapshot. The venue map (`src/atlas/VenueMap.tsx`, `CityMap.tsx`) opens in place at
`/#karta` and loads MapLibre only then.

- `src/data/fixtures-2026.json`: the 2026/27 season, 20 league matches and one cup match, with source URLs.
- `src/data/atlas.ts`: venues, address and coordinate provenance, date helpers, freshness date.
- `src/data/club-addresses.json`: the HPS team register, one checked record per team.
- `src/atlas/calendar.ts`: UTF-8 folded iCalendar export with UTC timestamps.

## What the visitor's clock decides

The page is prerendered with the build time and hydrated with the same moment, then switches to
the visitor's clock (`src/components/useNow.tsx`). A match counts as upcoming until five hours
after its start. After the last one the first screen says that the season is over instead of
presenting an old match as the next.

A played match without a stored score links to its official page. Never invent a score and never
publish the source's 0:0 placeholders for unplayed matches; use `null`.

## Updating the schedule

1. Open the PSGZ league and cup links in `src/data/atlas.ts`. The public schedule also reads
   `https://psgz.hr/site/uniondivision/UnionLeagueTable?unionId=2&seasonId=26&leagueId=831`
   (league) and the same URL with `leagueId=859` (cup).
2. Compare Normal's matches with the snapshot. Preserve event IDs, home/away order and event URLs.
3. Start times carry the Zagreb offset: +02:00 in summer time, +01:00 in winter time.
4. Venues come from the HPS team register's playing address (https://hps-dart.hr/hps-crews, filter
   by exact team name), not a club's legal address. Use `null` for an unknown venue. Record new
   coordinates with source and precision.
5. Update `atlasMeta.checked`, each fixture's `checked`, and `docs/sources.md`. Run `pnpm test`.

This is a curated snapshot, not a live feed, and the page shows its date. Downloaded calendars are
imports; later changes do not reach them. No end time is invented.

## Venues that need care

Hollywood Promili and Mozart Diamanti have no playing address in the HPS team register. Ljudevita
Posavskog 25D (the PK Hollywood club address) and Svetice 25 were confirmed by the owner on
2026-10-16. A1 Thriller's own ground is distinct from the neutral cup venue, Pivana, named by PSGZ.
League venues are inferred from the host team's registered ground.

## Map

OpenFreeMap Positron tiles, recoloured, with 3D buildings close up. Pins are focusable buttons
anchored at the dart's tip; the venue list, addresses and directions work without the map. Two
fingers pan on phones. Failed loading shows a retry. Provider and OpenStreetMap attribution stays.

The still map on the page is `public/maps/zagreb-context.svg`: OSM primary, secondary and trunk
roads and the Sava from the Overpass API, retrieved 2026-10-07 (roads 45.76,15.88,45.86,16.13;
Sava 45.74,15.85,45.88,16.14), projected with x=(longitude−15.875)×2000, y=(45.852−latitude)×2870
for both paths and markers. It is an overview, not a navigation map.

`tests/matches.spec.ts` covers data integrity, time zones, calendar output, dates in and out of
season, and the map view without the provider. The provider itself has to be checked by eye.
