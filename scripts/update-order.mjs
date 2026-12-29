// Refreshes src/data/legs.json, which decides the order of the players on the page: legs won and
// lost in the league, from the federation's public table. Runs by itself every week
// (.github/workflows/weekly.yml); by hand: node scripts/update-order.mjs
// It writes only when all of our players are found, so a bad answer leaves the last good order.
import { writeFileSync } from "node:fs";
import { players } from "../src/data/club.ts";

/** New every season: the first year, and the number in the address of the league's page, https://psgz.hr/ranking-table/831 */
const SEASON = 26, LEAGUE = 831;
/** The national and the city federation publish the same table, each from its own server. */
const HOSTS = ["hps-dart.hr", "psgz.hr"];

const plain = (cell) => cell.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();

async function read(host) {
  const response = await fetch(`https://${host}/site/uniondivision/UnionLeagueTable?unionId=2&seasonId=${SEASON}&leagueId=${LEAGUE}`, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const { html } = await response.json();
  const table = html.split(`id="igracitab${LEAGUE}" `)[1]?.split("</table>")[0] ?? "";
  // Won and lost, in English on one site and in Croatian on the other.
  if (!/Leg (W\/L|P\/I)\s*<\/th>\s*<\/tr>/.test(table)) throw new Error("the last column of the players' table is not legs won/lost");

  const found = new Map();
  for (const row of table.split("<tbody>")[1].split("</tr>")) {
    const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((match) => plain(match[1]));
    const legs = cells.at(-1)?.match(/^(\d+)\/(\d+)$/);
    if (legs && cells[2] === "NORMAL") found.set(cells[1], legs.slice(1).map(Number));
  }
  const ours = players.map(({ first, last, slug }) => {
    const name = `${first} ${last}`, score = found.get(name);
    if (!score) throw new Error(`${name} is not in the table`);
    found.delete(name);
    return [slug, score];
  });
  // GitHub shows these lines on the run; the order of the others is still right.
  for (const name of found.keys()) console.log(`::warning::${name} plays for Normal but is not on the page (src/data/club.ts)`);
  return ours;
}

let legs;
for (const host of [...HOSTS, ...HOSTS]) {
  legs = await read(host).catch((error) => console.log(`${host}: ${error.cause?.code ?? error.message}`));
  if (legs) break;
}
if (!legs) throw new Error("No source could be read; the order stays as it was");

const checked = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Zagreb" }).format(new Date());
const lines = legs.map(([slug, score]) => `    "${slug}": [${score.join(", ")}]`);
writeFileSync("src/data/legs.json", `{\n  "checked": "${checked}",\n  "legs": {\n${lines.join(",\n")}\n  }\n}\n`);
console.log(`Legs of ${legs.length} players on ${checked}`);
