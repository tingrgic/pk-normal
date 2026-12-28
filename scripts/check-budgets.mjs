import { readFileSync, readdirSync } from "node:fs";
import { gzipSync } from "node:zlib";
const out = process.env.OUT_DIR || "dist";

const assets = readdirSync(out + "/assets");
for (const [label, pattern, budget] of [
  ["Start script (runs before the throw)", /^(?:index|preload-helper|rolldown-runtime)-.*\.js$/, 6_000],
  ["Site (interactive part)", /^main-.*\.js$/, 90_000],
  ["Deferred scene", /^scene-.*\.js$/, 175_000],
]) {
  const files = assets.filter((name) => pattern.test(name));
  if (!files.length) throw new Error(`Missing ${label} JavaScript bundle`);
  const bytes = files.reduce((sum, file) => sum + gzipSync(readFileSync(`${out}/assets/${file}`)).length, 0);
  console.log(`${label} gzip: ${(bytes / 1000).toFixed(1)} kB / ${budget / 1000} kB`);
  if (bytes > budget) throw new Error(`${label} exceeds its compressed JavaScript budget`);
}
const html = readFileSync(out + "/index.html", "utf8");
if (/<link[^>]+rel="modulepreload"[^>]+href="[^"]*(?:scene-|CityMap-|VenueMap-|maplibre)/.test(html)) {
  throw new Error("Scene or map has leaked into the initial module preloads");
}
// The shop and the duels are switched off for launch: nothing of them may reach visitors.
// vite.config.ts already refuses their modules; this looks at what was actually written.
const { flags } = await import("./flags.mjs");
const files = readdirSync(out, { recursive: true }).map(String);
const text = files.filter((name) => /\.(?:html|js|css)$/.test(name)).map((name) => readFileSync(out + "/" + name, "utf8")).join("\n");
const { products } = await import("../src/hidden/shop/products.ts");
const { oddsSnapshot } = await import("../src/hidden/odds/snapshot.ts");
const messages = Object.keys(JSON.parse(readFileSync("src/hidden/catalog.json", "utf8"))).filter((key) => key.length > 12);
const rivals = oddsSnapshot.players.filter((player) => player.team !== "NORMAL").map((player) => player.name);
for (const [name, shown, traces] of [
  ["shop", flags.shop, ["images/merch", "#shop", ...products.map((product) => product.description)]],
  ["duels", flags.duels, ["pk-normal-virtual-duels", "#dvoboji", ...rivals]],
  ["hidden text", flags.shop || flags.duels, messages],
]) {
  const found = traces.filter((trace) => files.some((file) => file.includes(trace)) || text.includes(trace));
  if (!shown && found.length) throw new Error(`${name}: switched off, but ${out} still contains: ${found.slice(0, 5).join(", ")}`);
  console.log(`${name}: ${shown ? "included" : `absent (${traces.length} traces checked)`}`);
}
