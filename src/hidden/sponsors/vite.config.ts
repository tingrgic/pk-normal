import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { define, flags } from "../../../scripts/flags.mjs";

/** /sponzori/ and /ponude/: a build of their own, so the files of the home page stay exactly as they are. */
if (!flags.sponsors) throw new Error("The sponsor pages are built only with SHOW_SPONSORS=1");
const root = import.meta.dirname + "/site";
const top = import.meta.dirname + "/../../..";
export default defineConfig({
  root,
  base: process.env.SITE_BASE || "/",
  publicDir: top + "/public",
  define,
  plugins: [react()],
  build: {
    outDir: top + "/" + (process.env.OUT_DIR || "dist"),
    emptyOutDir: false,
    copyPublicDir: false,
    assetsDir: "sponzori/assets",
    rolldownOptions: { input: { sponzori: root + "/sponzori/index.html", ponude: root + "/ponude/index.html" } },
  },
  server: { port: 5199, strictPort: true, fs: { allow: [top] }, proxy: { "/api": "http://localhost:8787" } },
});
