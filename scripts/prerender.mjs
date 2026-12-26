import { build } from "vite";
import react from "@vitejs/plugin-react";
import { cpSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { define, flags } from "./flags.mjs";
const out = process.env.OUT_DIR || "dist";
await build({
  configFile: false,
  publicDir: false,
  base: process.env.SITE_BASE || "/",
  define,
  plugins: [react()],
  build: { ssr: "src/entry-server.tsx", outDir: ".prerender", emptyOutDir: true },
});
const { render } = await import("../.prerender/entry-server.js");
const built = Date.now();
const html = readFileSync(out + "/index.html", "utf8");
const root = '<div id="root"></div>';
if (!html.includes(root)) throw new Error(out + "/index.html has no empty root to prerender into");
// The browser hydrates with this same moment, then moves to the visitor's clock.
writeFileSync(out + "/index.html", html.replace(root, () => `<div id="root" data-built="${built}">${render(built)}</div>`));
rmSync(".prerender", { recursive: true, force: true });
if (flags.shop) cpSync("hidden-assets", out, { recursive: true });
