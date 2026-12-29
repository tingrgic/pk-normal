// Refreshes dates and results in src/data/fixtures-2026.json from the federation's public schedule.
// Runs by itself every week (.github/workflows/weekly.yml); by hand: node scripts/update-fixtures.mjs
// What is certain is written. What needs a person (a match that is new, gone or has changed teams)
// is left as it was and fails the run, so that GitHub sends an e-mail about it.
import { readFileSync, writeFileSync } from "node:fs";
import { CUP, fromTable, LEAGUE, today } from "./federation.mjs";

const file = "src/data/fixtures-2026.json";
const fixtures = JSON.parse(readFileSync(file, "utf8"));

/** The federation prints Zagreb wall time; find the offset that reads back the same. */
function zagreb(day, month, year, time) {
  const wall = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}T${time.padStart(8, "0").slice(0, 5)}:00`;
  const read = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Zagreb", dateStyle: "short", timeStyle: "medium" });
  for (const offset of ["+01:00", "+02:00"]) {
    if (read.format(new Date(wall + offset)).replace(" ", "T") === wall) return wall + offset;
  }
  throw new Error("Unreadable date: " + wall);
}

const matches = (html) => {
  const ours = [];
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
    ours.push([id, { startsAt, home: teams[0], away: teams[1], result: played ? result : null }]);
  }
  if (!ours.length) throw new Error("no matches of Normal");
  return ours;
};
const found = new Map([...await fromTable(LEAGUE, matches), ...await fromTable(CUP, matches)]);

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

writeFileSync(file, JSON.stringify(fixtures, null, 2) + "\n");
console.log(`Checked ${fixtures.length} matches on ${today}.`);
for (const problem of problems) console.log(`::error::${problem}`);
if (problems.length) {
  console.error("These need a person (docs/atlas.md); the other matches are up to date.");
  process.exit(1);
}
