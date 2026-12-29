// The federation's public table of a league or cup, for the scripts that run every week.

/** New every season: the first year, and the numbers in the addresses of the league's and the cup's pages, https://psgz.hr/ranking-table/831 */
export const SEASON = 26, LEAGUE = 831, CUP = 859;
if (new Date() > new Date(2001 + SEASON, 8, 1)) throw new Error("A new season: the numbers in scripts/federation.mjs are last year's");

/** The national and the city federation publish the same tables, each from its own server. */
const HOSTS = ["hps-dart.hr", "psgz.hr"];

export const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Zagreb" }).format(new Date());

/** What `read` makes of the table. It throws when the table cannot be trusted; then the other server is asked. */
export async function fromTable(league, read) {
  for (const host of [...HOSTS, ...HOSTS]) {
    try {
      const response = await fetch(`https://${host}/site/uniondivision/UnionLeagueTable?unionId=2&seasonId=${SEASON}&leagueId=${league}`, { signal: AbortSignal.timeout(30_000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return read((await response.json()).html);
    } catch (error) {
      console.log(`${host}, table ${league}: ${error.cause?.code ?? error.message}`);
    }
  }
  throw new Error(`Table ${league} could not be read; nothing changed`);
}
