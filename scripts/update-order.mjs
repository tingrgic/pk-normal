// Refreshes src/data/legs.json, which decides the order of the players on the page: legs won and
// lost in the league, from the federation's public table. Runs by itself every week
// (.github/workflows/weekly.yml); by hand: node scripts/update-order.mjs
// It writes only when all of our players are found, so a bad answer leaves the last good order.
import { writeFileSync } from "node:fs";
import { players } from "../src/data/club.ts";

/** New every season: the first year, and the number in the address of the league's page, https://psgz.hr/ranking-table/831 */
const SEASON = 26, LEAGUE = 831;

const url = `https://psgz.hr/site/uniondivision/UnionLeagueTable?unionId=2&seasonId=${SEASON}&leagueId=${LEAGUE}`;
const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
const { html } = await response.json();

const plain = (cell) => cell.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
const table = html.split(`id="igracitab${LEAGUE}" `)[1]?.split("</table>")[0] ?? "";
if (!/Leg W\/L\s*<\/th>\s*<\/tr>/.test(table)) throw new Error("The table of players has changed: its last column is not Leg W/L");

const found = new Map();
for (const row of table.split("<tbody>")[1].split("</tr>")) {
  const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((match) => plain(match[1]));
  const legs = cells.at(-1)?.match(/^(\d+)\/(\d+)$/);
  if (legs && cells.includes("NORMAL")) found.set(cells[1], [Number(legs[1]), Number(legs[2])]);
}

const legs = {};
for (const { first, last, slug } of players) {
  const name = `${first} ${last}`;
  if (!found.has(name)) throw new Error(`${name} is not in the table; nothing written`);
  legs[slug] = found.get(name);
  found.delete(name);
}
// GitHub shows these lines on the run; the order of the others is still right.
for (const name of found.keys()) console.log(`::warning::${name} plays for Normal but is not on the page (src/data/club.ts)`);

const checked = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Zagreb" }).format(new Date());
const lines = Object.entries(legs).map(([slug, score]) => `    "${slug}": [${score.join(", ")}]`);
writeFileSync("src/data/legs.json", `{\n  "checked": "${checked}",\n  "legs": {\n${lines.join(",\n")}\n  }\n}\n`);
console.log(`Legs of ${players.length} players on ${checked}`);
