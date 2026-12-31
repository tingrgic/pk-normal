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
// What is switched off may not reach visitors. vite.config.ts already refuses its modules; this looks at what was
// actually written.
const { flags } = await import("./flags.mjs");
const files = readdirSync(out, { recursive: true }).map(String);
const text = files.filter((name) => /\.(?:html|js|css)$/.test(name)).map((name) => readFileSync(out + "/" + name, "utf8")).join("\n");
const { products } = await import("../src/hidden/shop/products.ts");
const { oddsSnapshot } = await import("../src/hidden/odds/snapshot.ts");
const messages = Object.keys(JSON.parse(readFileSync("src/hidden/catalog.json", "utf8"))).filter((key) => key.length > 12);
const sponsorTexts = Object.keys(JSON.parse(readFileSync("src/sponsors/catalog.json", "utf8"))).filter((key) => key.length > 12 && key !== "Sponzorstvo PK Normal"); // that one is the subject of the public mail link
const rivals = oddsSnapshot.players.filter((player) => player.team !== "NORMAL").map((player) => player.name);
for (const [name, shown, traces] of [
  ["shop", flags.shop, ["images/merch", "#shop", ...products.map((product) => product.description)]],
  ["duels", flags.duels, ["pk-normal-virtual-duels", "#dvoboji", ...rivals]],
  ["sponsors", flags.sponsors, ["sponzori/", "privatnost/", "ponude/", "pk-normal-sponsor", "pk-normal-okvir", "Složi svoju ponudu", "Ponuda sponzora", "shirt-", "crest-", ".glb", "_headers", "sp-stage", ...sponsorTexts]],
  ["hidden text", flags.shop || flags.duels, messages],
]) {
  const found = traces.filter((trace) => files.some((file) => file.includes(trace)) || text.includes(trace));
  if (!shown && found.length) throw new Error(`${name}: switched off, but ${out} still contains: ${found.slice(0, 5).join(", ")}`);
  console.log(`${name}: ${shown ? "included" : `absent (${traces.length} traces checked)`}`);
}
if (flags.sponsors) {
  // The club's list lives only on the server that holds the offers.
  if (files.some((file) => file.startsWith("ponude")) || text.includes("Ponude sponzora")) throw new Error("The club's list has leaked into the public site");
  const sponsor = readdirSync(out + "/sponzori/assets");
  const size = (pattern) => sponsor.filter((name) => pattern.test(name)).map((name) => readFileSync(`${out}/sponzori/assets/${name}`));
  for (const [label, found, budget, zip] of [
    ["Shirt, model and textures", size(/^(?:shirt|shirt-normal|shirt-shade|crest)-.*\.(?:glb|webp)$/), 1_500_000, false],
    ["Sponsors' page", size(/^(?:sponzori|save|club)-.*\.js$/), 105_000, true],
    ["Shirt scene", size(/^scene-.*\.js$/), 175_000, true],
    ["PDF, only on demand", size(/^pdf-.*\.js$/), 540_000, true],
  ]) {
    if (!found.length) throw new Error(`Missing: ${label}`);
    const bytes = found.reduce((sum, file) => sum + (zip ? gzipSync(file) : file).length, 0);
    console.log(`${label}${zip ? " gzip" : ""}: ${(bytes / 1000).toFixed(1)} kB / ${budget / 1000} kB`);
    if (bytes > budget) throw new Error(`${label} exceeds its budget`);
  }
  const page = readFileSync(out + "/sponzori/index.html", "utf8");
  if (/(?:scene|pdf)-[\w-]+\.js/.test(page)) throw new Error("The shirt scene or the PDF library has leaked into the first load of /sponzori/");
}
