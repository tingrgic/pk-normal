# Sources and live factual claims

Checked: 2026-09-16. Factual copy must remain short and traceable. Creative headlines express an identity, not historical claims.

| Fact used                                                     | Source                                                                              | Checked    | Confidence                           | Type                                                   |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------------- | ---------- | ------------------------------------ | ------------------------------------------------------ |
| Club name PK Normal; membership in Pikado savez grada Zagreba | https://psgz.hr/pk-normal-novi-clan-psgza                                           | 2026-09-16 | High                                 | Official PSGZ                                          |
| Admitted on 12 August 2026 (NOT founding date)                | https://psgz.hr/pk-normal-novi-clan-psgza                                           | 2026-09-16 | High                                 | Official PSGZ                                          |
| Registry number 21015646; Rikard Milašinović is president     | https://psgz.hr/user-content/zagreb/files/ud2/2026/8/00000224_registar-20262027.pdf | 2026-09-16 | High                                 | Official PSGZ registry                                 |
| Zagreb, Croatia club context                                  | PSGZ admission and owner project brief; further HPS verification recorded below     | 2026-09-16 | High                                 | Official / owner                                       |
| Tin Grgić is a member                                         | Project owner’s explicit brief in this conversation (no public URL supplied)        | 2026-09-16 | High (independently confirmed below) | Owner statement, later verified by official HPS roster |
| PSGZ publishes competition schedules / results                | https://psgz.hr/competitions and https://hps-dart.hr/ps-grad-zagreb                 | 2026-09-16 | High                                 | Official                                               |

## Exclusions / launch data

Do not infer founding date from admission. No full roster, club email, venue address, social profiles, match result, player ranking or trophy is published without corroboration. Federation contacts belong to federation only. Contact component must explicitly explain unavailable club contact and must not pretend to accept submissions.

## Design / asset provenance

MengTo skills inspected at https://github.com/MengTo/skills (cloned for reference, not copied into implementation). Procedural 3D authored for this project. Typographic wordmark is a temporary digital treatment, not an official crest. Font licenses included with local fonts.

## Additional official HPS verification

The HPS text endpoint was accessed directly with HTTPS on 2026-09-16 after the search renderer could not load its detail URL.

| Fact used                                                                                                                                              | Source URL                                   | Checked    | Confidence | Type                      |
| ------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------- | ---------- | ---------- | ------------------------- |
| Active club PK NORMAL; president and registration number above                                                                                         | https://hps-dart.hr/pk-normal                | 2026-09-16 | High       | Official HPS              |
| Nine players: Rikard Milašinović, Tin Grgić, Ivan Štimac, Stjepan Prusac, Franko Čegec, Mihovil Marjanović, Ivan Žugec, Franko Ermakora, Filip Jakelić | https://hps-dart.hr/normal                   | 2026-09-16 | High       | Official HPS roster       |
| Rikard Milašinović is captain; previous public captain contact (removed at owner request)                                                                                       | https://hps-dart.hr/normal                   | 2026-09-16 | High       | Official HPS team contact |
| Team playing address CB QUATTRO, ZAGREBAČKA 26, SESVETE                                                                                                | https://hps-dart.hr/normal                   | 2026-09-16 | High       | Official HPS team address |
| Player profile links                                                                                                                                   | https://hps-dart.hr/normal (links in roster) | 2026-09-16 | High       | Official HPS              |

The later HPS findings supersede the initial missing-roster/contact notes. Tin is now independently verified as well as owner-confirmed. Nine is a count of that published roster, not a claim about every possible club member. Playing address is not represented as the legal club seat. No birthdates or individual license IDs copied. Profile photographs are default HPS placeholders, so none are reused. Exact league/group and upcoming match could not be established; link to current official competition system without implying results.

## Reflection asset

The baked CubeUV studio texture is generated from Three.js RoomEnvironment (MIT) using scripts/reflection-baker.ts; no room rendering or PMREM processing runs on visitors’ devices. The license is included in docs/licenses/Three-MIT.txt. The texture is lighting data, not a photograph of the club.

## Dart counter rules — checked 2026-09-17

These are rules for the public scoring tool, not club results or membership claims.

| Rule used | Source URL | Confidence | Source type |
|---|---|---|---|
| X01: subtract score, exact zero, double-out, bull 50 as double 25, bust restores turn | https://www.pdc-europe.tv/wiki/rules/ and https://www.pdc.tv/sites/default/files/2020-08/DRA-Rules.pdf | High | Official competition / regulator |
| Open/double entry; open, double or master exit; no-score Cricket | https://help.dartshopper.com/hc/en-us/article_attachments/17450699387805 | High | Manufacturer/retailer product manual, primary |
| Cricket targets 15–20 and bull, three marks to close, scoring against open opponents; cut-throat penalties and low-score win | https://www.dartslive.com/pdf/gameguide/gameguide_en.pdf | High | Official game platform guide |
| Count Up scores every dart; fixed rounds with highest total; 8-round example | https://league.dartslive.com/hk/game_format?co=be519a096ba433ff&di=bf4cc94bde226f1b&gfi=856da6d8eed301d5&li=290c5ad62a5a6e8f | High | Official league game format |
| Around the Clock ordered targets, first to finish; single/double/triple acceptance | https://help.dartshopper.com/hc/en-us/article_attachments/17450699387805 | High | Manufacturer/retailer product manual, primary |
| Shanghai round target, S/D/T in a visit grants instant win | https://docs.autodarts.com/game-modes/party/shanghai/ and https://beskardarts.com/wp-content/uploads/2024/07/Game-Rules.pdf | High | Official scoring product documentation / manufacturer |

Local format choices, explicitly explained in the in-app rules: 1–10 individual players;
one game at a time; Around the Clock finishes on either bull after 20; Shanghai lasts
7/10/20 rounds; Count Up lasts 5/8/10/15/20; tied final high scores share the win.
These are supported app variants, not claims about PSGZ tournament regulations.
Closest-to-bull ordering is manually entered after real throws; the app does not measure
distance or claim to detect dart positions. Random order is a Fisher–Yates shuffle.

## Match atlas — checked 18 September 2026

The live atlas is explicitly a dated snapshot, not a live feed. All dates below
are Zagreb local time. Count claims (13 published fixtures, seven mapped grounds)
are calculated from the sourced entries. Season 2026/27 and 4. liga / skupina B:
https://psgz.hr/ranking-table/831 (official PSGZ, high confidence). Cup A draw:
https://psgz.hr/ranking-table/859 (official PSGZ, high confidence). Public schedule
API used to read the same published data: https://psgz.hr/site/uniondivision/UnionLeagueTable?unionId=2&seasonId=26&leagueId=831
and leagueId=859 for cup. Unplayed 0:0 placeholders are not published as scores.

| Fact: published fixture and start | Source URL | Date checked | Confidence | Type |
|---|---|---|---|---|
| ZAGREB – NORMAL, 2026-09-11T19:00:00+02:00, league round 1; result 9:7 | https://psgz.hr/event/rygexymu | 2026-09-18 | High, published schedule may change | Official PSGZ |
| NORMAL – PKZ VOLTAGE, 2026-09-18T19:00:00+02:00, league round 2 | https://psgz.hr/event/pepuycnd | 2026-09-18 | High, published schedule may change | Official PSGZ |
| BBF BULLY BOYS – NORMAL, 2026-09-25T19:00:00+02:00, league round 3 | https://psgz.hr/event/sshhukuq | 2026-09-18 | High, published schedule may change | Official PSGZ |
| NORMAL – VRAPČE 2, 2026-10-02T19:00:00+02:00, league round 4 | https://psgz.hr/event/lfxviryk | 2026-09-18 | High, published schedule may change | Official PSGZ |
| HOLLYWOOD PROMILI – NORMAL, 2026-10-09T19:00:00+02:00, league round 5 | https://psgz.hr/event/ijotufns | 2026-09-18 | High, published schedule may change | Official PSGZ |
| A1 THRILLER – NORMAL, 2026-10-11T10:00:00+02:00, cup round 1 | https://psgz.hr/event/mrwtxbao/bracket | 2026-09-18 | High, published schedule may change | Official PSGZ |
| NORMAL – MOZART DIAMANTI, 2026-10-30T19:00:00+01:00, league round 7 | https://psgz.hr/event/ylqiwagm | 2026-09-18 | High, published schedule may change | Official PSGZ |
| KOCKA FELGA CVRČAK – NORMAL, 2026-11-06T19:00:00+01:00, league round 8 | https://psgz.hr/event/xgjjijwm | 2026-09-18 | High, published schedule may change | Official PSGZ |
| NORMAL – BLACK M, 2026-11-13T19:00:00+01:00, league round 9 | https://psgz.hr/event/sujvmldw | 2026-09-18 | High, published schedule may change | Official PSGZ |
| EXTERIUM II – NORMAL, 2026-11-20T19:00:00+01:00, league round 10 | https://psgz.hr/event/hgswlsez | 2026-09-18 | High, published schedule may change | Official PSGZ |
| NORMAL – BULLDOG GIANTS, 2026-11-27T19:00:00+01:00, league round 11 | https://psgz.hr/event/kqzcxvqs | 2026-09-18 | High, published schedule may change | Official PSGZ |
| NORMAL – ZAGREB, 2026-12-04T19:00:00+01:00, league round 12 | https://psgz.hr/event/uazauxvk | 2026-09-18 | High, published schedule may change | Official PSGZ |
| PKZ VOLTAGE – NORMAL, 2026-12-11T19:00:00+01:00, league round 13 | https://psgz.hr/event/sfeuffca | 2026-09-18 | High, published schedule may change | Official PSGZ |

### Playing venues and geocodes

Every entry below was checked **2026-09-18**. Playing addresses: high confidence,
**official primary source** HPS (cup: PSGZ). Coordinates: **secondary geographical
source**, high confidence at the stated venue/building/address level; not surveyed
entrance positions. Neighbourhood labels are geographic context from the same OSM
records, not extra club locations. League fixture placement is an explicit inference
from the host team's registered playing venue, disclosed in the UI.

| Venue/address fact | Official address source | Coordinate / neighbourhood source | Precision |
|---|---|---|---|
| CB Quattro, Zagrebačka 26, Sesvete | https://hps-dart.hr/normal | https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?SingleLine=Zagrebacka%20cesta%2026%2C%20Sesvete%2C%20Croatia&f=json | Exact PointAddress geocode (score 100), 16.1024289 / 45.8285209; address, entrance unconfirmed |
| BBF, Savska cesta 150, Zagreb / Knežija | https://hps-dart.hr/bbf-bully-boys | https://www.openstreetmap.org/node/919803676 | Venue, 15.9555944 / 45.7910847 |
| Pivana, Ilica 222, Zagreb / Črnomerec; cup on 11 October | https://psgz.hr/masters-serija-elektronskog-i-klasicnog-pikada-ekipni-kup | https://www.openstreetmap.org/node/2286844151 | Venue, 15.9473690 / 45.8126659 |
| CB DeGusto, Ilica 506, Vrapče, Zagreb | https://hps-dart.hr/kocka-felga-cvrcak | https://www.openstreetmap.org/way/137405864 | Address building, 15.9027403 / 45.8130519 |
| CB Exterium, Poljačka 52, Zagreb / Donja Kustošija | https://hps-dart.hr/exterium-ii | https://www.openstreetmap.org/node/1473213336 | Venue, 15.9174465 / 45.8102634 |
| PKZ Voltage playing ground, Ulica Dragutina Golika 44, Zagreb / Ljubljanica | https://hps-dart.hr/pkz-voltage | https://www.openstreetmap.org/way/181445818 | Address building, 15.9296678 / 45.7990662 |
| CB X, Lermanova 49, Zagreb / Donja Kustošija | https://hps-dart.hr/zagreb | https://www.openstreetmap.org/way/398164148 | Address building, 15.9201477 / 45.8076789 |

Hollywood Promili's playing address is blank at https://hps-dart.hr/hollywood-promili
(official HPS; checked 2026-09-18; high confidence in missing field). The legal club
address on the separate PK Hollywood page is **not** evidence of its playing venue.
No map position or directions are provided until the venue is confirmed.

### Map implementation sources (not club facts)

- https://openfreemap.org/quick_start/ — official provider setup and attribution.
- https://maplibre.org/maplibre-gl-js/docs/examples/display-buildings-in-3d/ — official 3D building technique.
- https://tiles.openfreemap.org/styles/dark — underlying style and geographic source.
- https://www.openstreetmap.org/copyright — geographic data attribution and licensing.

Checked 2026-09-18. Building heights use available map properties with an 8m visual
fallback; the UI explicitly describes 3D heights as orientation aids, not measurements.

## Sponsors — checked 18 September 2026

| Fact / asset | Source URL or record | Date checked | Confidence | Source type |
|---|---|---|---|---|
| Hidra is the first sponsor of PK Normal | Club owner's request in this project conversation, 2026-09-18 (no public URL) | 2026-09-18 | High: owner-confirmed; not independently federation-verified | Owner-provided |
| Hidra contributes drinks, equipment and financial support | Club owner's follow-up in this conversation: “Drinks, equipment and financial support” (no public URL) | 2026-09-18 | High: owner-confirmed; no amounts, frequency or contract terms asserted | Owner-provided |
| Hidra brand attribution to Zagrebačka pivovara | https://zagrebackapivovara.hr/hidra-pise-novo-poglavlje-osvjezenja/ | 2026-09-18 | High | Official manufacturer |
| Hidra website and logo | https://hidra.hr/ and https://hidra.hr/wp-content/uploads/2024/06/HYDRA_LOGO-small.png | 2026-09-18 | High | Official brand website and original logo asset |

Both official pages and the logo returned HTTP 200 when retrieved. The original
200×192 PNG is hosted locally at `public/sponsors/hidra.png`, without recoloring or
redrawing. Brand pages establish branding only; sponsorship and its contributions
are owner-provided facts, not claims verified by PSGZ/HPS. The sponsorship CTA now uses the owner-provided club email recorded below.

## Virtual duels — checked 18 September 2026

| Fact | Source URL | Checked | Confidence | Type |
|---|---|---|---|---|
| 2026/27 4. liga / skupina B; all 11 team standings, completed-fixture W/L, individual-duel and leg totals | https://psgz.hr/ranking-table/831 | 2026-09-18T18:01:17.723Z | High: official dated snapshot, may change | Official PSGZ |
| All 50 listed players' team, appearances, W/L and leg W/L in this competition | https://psgz.hr/site/uniondivision/UnionLeagueTable?unionId=2&seasonId=26&leagueId=831 | 2026-09-18T18:01:17.723Z | High: public renderer for the same PSGZ table | Official PSGZ |
| Normal's registered nine-player roster | https://hps-dart.hr/normal | 2026-09-18 | High | Official HPS |

Every row of `oddsSnapshot` in `src/data/club.ts` inherits the snapshot's official
source URL and exact retrieval date. Normal's individual rows at this check are
Tin Grgić 3/1 (legs 6/4), Franko Ermakora 2/2 (6/5), Ivan Žugec 2/2 (4/5), and
Ivan Štimac 0/4 (2/8). The other five registered Normal players have no individual
row in this snapshot. The interface labels their modeled odds as a team prior.
The first fixture, ZAGREB–NORMAL 9:7, was also inspected at
https://psgz.hr/event/rygexymu (2026-09-18; official PSGZ; high confidence).
Unplayed schedule 0:0 entries and the ongoing second round are not treated as
completed results. Raw extracted values are archived in `docs/qa/odds-source.json`.

All probabilities, odds, weighting choices and virtual outcomes are project
estimates/simulations, not facts supplied or endorsed by either federation.
See `docs/odds.md` for the complete model and limitations.

### Sponsor presentation revision — 2026-09-18

At the owner's request, contribution text and lists were removed. Sponsor names,
companies and original assets remain sourced as above. The PNG is unchanged;
CSS renders its alpha silhouette in warm white directly on graphite. This
monochrome presentation is a site styling choice, not a claim of an official
brand color variant. The sponsorship inquiry CTA remains available.

## Merch concept collection — 2026-09-22
- Source type: owner-requested creative proposals in the project conversation; no public URL.
- Scope: `/#shop`, homepage merch teaser, `src/shop/products.ts`.
- Confidence: confirmed as design concepts only; no claim of manufactured products, inventory, prices, launch date or actual club-member calendar participation.
- Mockup provenance: built-in image_gen; exact prompts in `docs/merch-image-prompts.json`.
- These proposals introduce no new factual club data and require no federation attribution.

### Map readability update — 2026-09-26

https://tiles.openfreemap.org/styles/positron — official OpenFreeMap base style,
checked 2026-09-26; high confidence, primary technical source. Custom road, water,
park and building colors improve contrast; no geographical or match facts changed.

## Owner contact and copy revision — 2026-10-07

| Fact / change | Source URL or record | Checked | Confidence | Type |
|---|---|---|---|---|
| Club email pikadonormal@gmail.com replaces personal phone in all site contact links | Owner-supplied Photo 1.jpg / Photo 2.jpg in this conversation; no public URL | 2026-10-07 | High: owner-provided, not federation-verified | Owner-provided |

The supplied screenshots explicitly request removing the personal phone and repeated
phrases about “crta”, using dart-shaped map markers, and removing the virtual
100-point stake cap. The mailto target matches the supplied address; no message
was sent and mailbox delivery is not independently verified.

| Club Instagram `@pikadonormal` | Owner-provided in this conversation; https://www.instagram.com/pikadonormal/ | 2026-10-07 | High: owner-provided, not federation-verified | Owner-provided |

### Landing illustration geography — 2026-10-07

- Source: https://overpass-api.de/api/interpreter (OpenStreetMap geographic data,
  via Overpass); checked 2026-10-07; high confidence for a simplified overview.
- Features: primary/secondary/trunk roads in Zagreb–Sesvete and the named Sava river.
  Projection and query bounds are documented in docs/atlas.md. Venue facts unchanged.
- License: ODbL, https://www.openstreetmap.org/copyright; visible attribution provided.

## Full season refresh — 2026-10-07

Official PSGZ league API and cup draw rechecked; 20 league fixtures plus one cup fixture. All entries carry their source and check date. Four completed Normal results: 9:7, 4:12, 13:3, 4:12 (home:away). Future 0:0 placeholders remain null. Odds source updated to 11 teams / 68 players.

| Team | Playing address | Source | Checked | Confidence / type |
|---|---|---|---|---|
| a1-thriller | CB A1, CIRKOVCI 72 | https://hps-dart.hr/a1-thriller | 2026-10-07 | High: published address; official HPS |
| bbf-bully-boys | BBF Savska cesta 150 | https://hps-dart.hr/bbf-bully-boys | 2026-10-07 | High: published address; official HPS |
| black-m | CB BLACK M, ZAGREBAČKA CESTA 76, SESVETE | https://hps-dart.hr/black-m | 2026-10-07 | High: published address; official HPS |
| bulldog-giants | CB MARKO, SESVETSKA CESTA 61 | https://hps-dart.hr/bulldog-giants | 2026-10-07 | High: published address; official HPS |
| exterium-ii | CB EXTERIUM, POLJAČKA 52 | https://hps-dart.hr/exterium-ii | 2026-10-07 | High: published address; official HPS |
| hollywood-promili | Not published; no inferred venue | https://hps-dart.hr/hollywood-promili | 2026-10-07 | High: source field blank; official HPS |
| kocka-felga-cvrcak | CB DeGusto, Ilica 506, Vrapče | https://hps-dart.hr/kocka-felga-cvrcak | 2026-10-07 | High: published address; official HPS |
| mozart-diamanti | Not published; no inferred venue | https://hps-dart.hr/mozart-diamanti | 2026-10-07 | High: source field blank; official HPS |
| normal | CB QUATTRO, ZAGREBAČKA 26, SESVETE | https://hps-dart.hr/normal | 2026-10-07 | High: published address; official HPS |
| pkz-voltage | Ulica Dragutina Golika 44, 10000 Zagreb | https://hps-dart.hr/pkz-voltage | 2026-10-07 | High: published address; official HPS |
| vrapce-2 | CB 9, MAJKE TEREZIJE 6, VRAPČE | https://hps-dart.hr/vrapce-2 | 2026-10-07 | High: published address; official HPS |
| zagreb | CB X, LERMANOVA 49 | https://hps-dart.hr/zagreb | 2026-10-07 | High: published address; official HPS |

CB 9 coordinates: https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?SingleLine=Ulica+Majke+Terezije+6%2C+Zagreb%2C+Croatia&f=json&outFields=Addr_type%2CMatch_addr — checked 2026-10-07, score 100, secondary ArcGIS geocoder, address precision (not surveyed entrance).

CB Black M coordinates: https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?SingleLine=Zagreba%C4%8Dka+cesta+76%2C+Sesvete%2C+Croatia&f=json&outFields=Addr_type%2CMatch_addr — checked 2026-10-07, score 100, secondary ArcGIS geocoder, address precision (not surveyed entrance).

CB Marko coordinates: https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?SingleLine=Sesvetska+cesta+61%2C+Zagreb%2C+Croatia&f=json&outFields=Addr_type%2CMatch_addr — checked 2026-10-07, score 100, secondary ArcGIS geocoder, address precision (not surveyed entrance).

The cup location remains Pivana, Ilica 222, as confirmed by https://psgz.hr/masters-serija-elektronskog-i-klasicnog-pikada-ekipni-kup on 2026-10-07. A1 Thriller’s own address is not used for this neutral cup fixture. Hollywood Promili and Mozart Diamanti have blank HPS playing-address fields; neither gets an inferred map marker. Sponsor listing removed at owner request; no assertion that a commercial agreement ended.

### Snapshot reconciliation note — 2026-10-07
The PSGZ published team and individual tables do not fully reconcile for BBF Bully
Boys, Black M, Hollywood Promili, Mozart Diamanti, Vrapče 2 and Zagreb. Some duel
totals differ by one; Hollywood published team legs are 44/34 versus individual
68/48 and Vrapče team legs are 43/38 versus individual 57/62. Source values are
preserved, not silently repaired. This discrepancy is disclosed in the simulator.
Normal reconciles at 18/46 duels and 56/100 legs across four matches.

The official Ner column contains two draw outcomes; their sum is retained as draws in the team record. Played = wins + draws + losses. This differs from player duel results, which remain W/L.

## Owner-requested presentation and local tools — 2026-10-07

Source: owner instructions in this conversation (no public URL); high confidence, owner-provided creative/product choices. Revised club copy, fixed 180-item identity set with shuffled order, smaller roster cards, sponsor invitation, inline tools, and local counter statistics do not assert new federation facts. Counter average/opportunity definitions are documented in docs/counter.md and in the UI.

## Opponent home-venue audit — 2026-10-16

All eleven opponents (ten league teams and cup opponent A1 Thriller), plus Normal,
were checked manually in the visible HPS **Registar ekipa** interface:
https://hps-dart.hr/hps-crews. For each team, the check used the **Ekipa** filter,
entered the published team name, then read the address column in the returned row.
The source is the official HPS team register, not constructed profile URLs. The
complete per-team record and check date are in `docs/qa/venue-audit.json` and
`src/data/club-addresses.json`.

| Team | Reported home playing address | HPS register result | Checked | Confidence / source type |
|---|---|---|---|---|
| A1 THRILLER | CB A1, CIRKOVCI 72 | Published address | 2026-10-16 | High; official primary register |
| BBF BULLY BOYS | BBF Savska cesta 150 | Published address | 2026-10-16 | High; official primary register |
| BLACK M | CB BLACK M, ZAGREBAČKA CESTA 76, SESVETE | Published address | 2026-10-16 | High; official primary register |
| BULLDOG GIANTS | CB MARKO, SESVETSKA CESTA 61 | Published address | 2026-10-16 | High; official primary register |
| EXTERIUM II | CB EXTERIUM, POLJAČKA 52 | Published address | 2026-10-16 | High; official primary register |
| HOLLYWOOD PROMILI | Ljudevita Posavskog 25D, Zagreb | Team register blank; club register finds PK Hollywood | 2026-10-16 | High: official club address; owner-confirmed as hosting location |
| KOCKA FELGA CVRČAK | CB DeGusto, Ilica 506, Vrapče | Published address | 2026-10-16 | High; official primary register |
| MOZART DIAMANTI | Svetice 25, Zagreb | Team register blank; location supplied by owner | 2026-10-16 | High: owner-provided; not independently federation-verified as a playing venue |
| NORMAL | CB QUATTRO, ZAGREBAČKA 26, SESVETE | Published address | 2026-10-16 | High; official primary register |
| PKZ VOLTAGE | Ulica Dragutina Golika 44, 10000 Zagreb | Published address | 2026-10-16 | High; official primary register |
| VRAPČE 2 | CB 9, MAJKE TEREZIJE 6, VRAPČE | Published address | 2026-10-16 | High; official primary register |
| ZAGREB | CB X, LERMANOVA 49 | Published address | 2026-10-16 | High; official primary register |

No reported team-register playing address changed since 7 October. Hollywood
Promili's team field remains blank, but the official HPS club register shows PK
Hollywood at Ljudevita Posavskog 25D; the owner confirmed that address for the
home-match location. Mozart Diamanti's team field remains blank; Svetice 25 was
supplied by the owner as its home-match location. These two assignments are
explicitly distinct from a published HPS team playing-address field.
League fixture locations remain inferences from the home team's reported ground,
not independent confirmation of every individual match. A1 Thriller's own ground
is distinct from the neutral cup location. Existing coordinates were not newly
geocoded or recertified by this address-only audit. Schedule/result freshness stays
7 October; the directory now displays each address's separate 16 October check.

## Rebuild for launch — 2026-12-25

Source: owner instructions; high confidence, creative and product choices. Shop and virtual duels
are hidden from the public site. No club, fixture, result or venue fact was changed or added; the
schedule snapshot is still the one checked on 2026-10-07. "Home matches on Fridays at 7 pm at CB
Quattro" summarises the ten home fixtures in that snapshot, all of them Fridays at 19:00.

## Results and schedule refresh — 2026-12-26

Source: official PSGZ schedules, league https://psgz.hr/ranking-table/831 and cup
https://psgz.hr/ranking-table/859, read through the site's own public table endpoint by
`scripts/update-fixtures.mjs`; official primary source, high confidence. Seven league scores from
9 October to 11 December were added. NORMAL – MOZART DIAMANTI was played on 2 November instead of
30 October. The cup now lists two matches on 11 October: A1 THRILLER – NORMAL 3:1 and
DARTS ANGELS – NORMAL 3:0 (second round of the losers' bracket). Both are shown at the venue PSGZ
announced for that cup day, Pivana; the event pages themselves do not repeat the venue.
The roster and playing address on https://hps-dart.hr/normal were compared on the same day: the
same nine players, captain and address as on the site.

Legs won and lost by each player come from the column "Leg W/L" of the table of players of 4. liga,
skupina B, https://psgz.hr/ranking-table/831 (tab "Igrači"), first read on 29 December 2026; official
primary source, high confidence. The cup is not included. https://hps-dart.hr publishes the same table
from its own server, with the column named "Leg P/I"; the numbers of all nine were identical that day.
As a third check the legs were added up from the twelve league match sheets, `https://psgz.hr/event/`
and the `id` of the match in `src/data/fixtures-2026.json`: again identical for all nine.
`scripts/update-order.mjs` reads the table every week and stores the day in `src/data/legs.json`.
The schedule on both sites was compared the same day: 20 league and 2 cup matches, no differences.
`scripts/update-fixtures.mjs` reads it every week and stores the day with each match.

## Sponsor configurator — 2026-12-30

The shirt: two photographs of the club's shirt supplied by the owner on 30 December 2026; owner-provided, high
confidence for the front, the colour, the collar, the buttons and the embroidery. The photographs are not in this
repository. The back was not photographed and is shown empty at the owner's request. Measures in centimetres come from
the model's own pattern, not from the shirt, and are shown as approximate. The places for a sponsor on the site and on
Instagram are the owner's proposal; the page went public with them at the owner's request the same day. No price, reach, follower count or existing sponsor is
stated anywhere. The match on the Instagram previews comes from `src/data/fixtures-2026.json`.

## Hosting and the privacy page — 2026-12-31

The site stands at https://pikadonormal.com, a domain the owner bought from Cloudflare that day; seen in the owner's
Cloudflare account, high confidence. What `/privatnost/` says about others comes from their own pages, official primary
sources, high confidence, read the same day: Cloudflare sees the IP address and browser data of a visitor of the sites it
serves, https://www.cloudflare.com/privacypolicy/; on the free plan the owner of a domain can look back at its traffic for
at most 31 days, https://developers.cloudflare.com/waf/analytics/security-analytics/; for the check of a sender it names the
IP address and browser data, https://www.cloudflare.com/turnstile-privacy-policy/; OpenFreeMap has its own policy, which also
covers maps shown on other sites, https://openfreemap.org/privacy/.
