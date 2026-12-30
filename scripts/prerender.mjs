import { build } from "vite";
import react from "@vitejs/plugin-react";
import { cpSync, readdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { define, flags } from "./flags.mjs";
const out = process.env.OUT_DIR || "dist";
const temporary = ".prerender/" + out; // one per output, so two builds can run side by side
await build({
  configFile: false,
  publicDir: false,
  base: process.env.SITE_BASE || "/",
  define,
  plugins: [react()],
  build: { ssr: "src/entry-server.tsx", outDir: temporary, emptyOutDir: true },
});
const { render } = await import(`../${temporary}/entry-server.js`);
const built = Date.now();
const html = readFileSync(out + "/index.html", "utf8");
const root = '<div id="root"></div>';
if (!html.includes(root)) throw new Error(out + "/index.html has no empty root to prerender into");
// The browser hydrates with this same moment, then moves to the visitor's clock.

// The throw starts first, so its files are asked for in the head, before anything has run.
const base = process.env.SITE_BASE || "/";
const asset = (pattern) => {
  const names = readdirSync(out + "/assets").filter((name) => pattern.test(name));
  if (names.length !== 1) throw new Error(`Expected one asset for ${pattern}, found ${names.length}`);
  return names[0];
};
const page = html.replace(root, () => `<div id="root" data-built="${built}" data-site="${base}assets/${asset(/^main-.*\.js$/)}">${render(built)}</div>`);
const early = `<script>
      if (${flags.sponsors ? `name !== "pk-normal-okvir" && ` : ""}!/^#(${["brojac", "karta", ...(flags.duels ? ["dvoboji"] : []), ...(flags.shop ? ["shop"] : [])].join("|")})$/.test(location.hash) && !matchMedia("(prefers-reduced-motion: reduce)").matches)
        for (const link of [{ rel: "modulepreload", href: "${base}assets/${asset(/^scene-.*\.js$/)}" }, { rel: "preload", as: "image", crossOrigin: "anonymous", href: "${base}studio-reflections.webp" }])
          document.head.append(Object.assign(document.createElement("link"), link));
    </script>`;
// The one stylesheet travels inside the page: a round trip less before the first paint.
const sheet = asset(/^index-.*\.css$/);
const linked = new RegExp(`<link rel="stylesheet"[^>]*${sheet.replaceAll(".", "\\.")}[^>]*>`);
if (!linked.test(page)) throw new Error("The stylesheet link has changed; check the inlining");
// So does the display face: the name is set right from the first paint, and the dart's print needs it too.
const face = asset(/^barlow-condensed-.*\.woff2$/);
const css = readFileSync(`${out}/assets/${sheet}`, "utf8").trim()
  .replace(`${base}assets/${face}`, () => "data:font/woff2;base64," + readFileSync(`${out}/assets/${face}`, "base64"));
if (!css.includes("data:font/woff2")) throw new Error("The display face was not inlined");
writeFileSync(out + "/index.html", page
  .replace(/<meta charset[^>]*>/, (meta) => meta + "\n    " + early)
  .replace(linked, () => `<style>${css}</style>`));
rmSync(temporary, { recursive: true, force: true });
if (flags.shop) cpSync("hidden-assets", out, { recursive: true });
