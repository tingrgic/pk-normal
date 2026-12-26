// Refreshes dates and results in src/data/fixtures-2026.json from the federation's public
// schedule. Run by hand, read the report and the diff, then build: node scripts/update-fixtures.mjs
import { readFileSync, writeFileSync } from "node:fs";

const file = "src/data/fixtures-2026.json";
const meta = "src/data/atlas.ts";
const fixtures = JSON.parse(readFileSync(file, "utf8"));
const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Zagreb" }).format(new Date());

/** The federation prints Zagreb wall time; find the offset that reads back the same. */
function zagreb(day, month, year, time) {
  const wall = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}T${time.padStart(8, "0").slice(0, 5)}:00`;
  const read = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Zagreb", dateStyle: "short", timeStyle: "medium" });
  for (const offset of ["+01:00", "+02:00"]) {
    if (read.format(new Date(wall + offset)).replace(" ", "T") === wall) return wall + offset;
  }
  throw new Error("Unreadable date: " + wall);
}

const found = new Map();
for (const league of [831, 859]) {
  const url = `https://psgz.hr/site/uniondivision/UnionLeagueTable?unionId=2&seasonId=26&leagueId=${league}`;
  const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  const { html } = await response.json();
  for (const row of html.split('class="table-game-row"').slice(1)) {
    const date = row.match(/(\d{1,2})\.(\d{1,2})\.(\d{4})\.\s+([\d:]+)/);
    const id = row.match(/href="\/event\/(\w+)"/)?.[1];
    const teams = [...row.matchAll(/res-team-link"[^>]*title="([^"]+)"/g)].map((match) => match[1]);
    const score = row.match(/class="home">(\d+)<\/span>\s*:\s*<span class="away">(\d+)</);
    if (!date || !id || !teams.includes("NORMAL")) continue;
    const startsAt = zagreb(...date.slice(1));
    const result = score && [Number(score[1]), Number(score[2])];
    // The source prints 0:0 for matches that have not been played.
    const played = result && result[0] + result[1] > 0 && Date.parse(startsAt) < Date.now();
    found.set(id, { startsAt, home: teams[0], away: teams[1], result: played ? result : null });
  }
}

const problems = [];
for (const fixture of fixtures) {
  const official = found.get(fixture.id);
  found.delete(fixture.id);
  const name = `${fixture.home} - ${fixture.away}`;
  if (!official) { problems.push(`${name} (${fixture.id}) is no longer in the official schedule`); continue; }
  if (official.home !== fixture.home || official.away !== fixture.away) { problems.push(`${name}: now ${official.home} - ${official.away}`); continue; }
  if (fixture.result && !official.result) { problems.push(`${name}: the stored score is gone from the source`); continue; }
  if (Date.parse(official.startsAt) !== Date.parse(fixture.startsAt)) console.log(`${name}: moved from ${fixture.startsAt} to ${official.startsAt}`);
  if (String(official.result) !== String(fixture.result)) console.log(`${name}: ${fixture.result?.join(":") ?? "no score"} -> ${official.result?.join(":")}`);
  if (!official.result && Date.parse(official.startsAt) < Date.now()) console.log(`${name}: played on ${official.startsAt.slice(0, 10)}, no official score yet`);
  Object.assign(fixture, { startsAt: official.startsAt, result: official.result, checked: today });
}
for (const [id, match] of found) problems.push(`not in our file: ${id} ${match.startsAt} ${match.home} - ${match.away}`);

if (problems.length) {
  console.error("Nothing written. Check by hand:\n" + problems.join("\n"));
  process.exit(1);
}
writeFileSync(file, JSON.stringify(fixtures, null, 2) + "\n");
writeFileSync(meta, readFileSync(meta, "utf8").replace(/(atlasMeta = \{[^}]*?checked: ')[\d-]+/, "$1" + today));
console.log(`Checked ${fixtures.length} matches on ${today}.`);
