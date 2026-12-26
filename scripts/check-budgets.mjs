import { readFileSync, readdirSync } from "node:fs";
import { gzipSync } from "node:zlib";
const out = process.env.OUT_DIR || "dist";

const assets = readdirSync(out + "/assets");
for (const [label, pattern, budget] of [
  ["Initial JS (app + shared motion/runtime)", /^(?:index|motion|rolldown-runtime)-.*\.js$/, 160_000],
  ["Deferred scene", /^three-.*\.js$/, 175_000],
]) {
  const files = assets.filter((name) => pattern.test(name));
  if (!files.length) throw new Error(`Missing ${label} JavaScript bundle`);
  const bytes = files.reduce((sum, file) => sum + gzipSync(readFileSync(`${out}/assets/${file}`)).length, 0);
  console.log(`${label} gzip: ${(bytes / 1000).toFixed(1)} kB / ${budget / 1000} kB`);
  if (bytes > budget) throw new Error(`${label} exceeds its compressed JavaScript budget`);
}
const html = readFileSync(out + "/index.html", "utf8");
if (/<link[^>]+rel="modulepreload"[^>]+href="[^"]*(?:three-|CityMap-)/.test(html)) {
  throw new Error("Scene or map has leaked into the initial module preloads");
}
// The shop and the duels are switched off for launch: nothing of them may reach visitors.
const { flags } = await import("./flags.mjs");
const files = readdirSync(out, { recursive: true }).map(String);
const text = files.filter((name) => /\.(?:html|js|css)$/.test(name)).map((name) => readFileSync(out + "/" + name, "utf8")).join("\n");
for (const [name, shown, traces] of [
  ["shop", flags.shop, ["images/merch", "Istraži kolekciju"]],
  ["duels", flags.duels, ["pk-normal-virtual-duels", "Otvori dvoboje"]],
]) {
  const found = traces.filter((trace) => files.some((file) => file.includes(trace)) || text.includes(trace));
  if (!shown && found.length) throw new Error(`The ${name} is switched off but dist still contains: ${found.join(", ")}`);
  console.log(`${name}: ${shown ? "included" : "absent from the build"}`);
}
