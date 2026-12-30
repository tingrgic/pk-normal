/** Packs the sponsors' server into one file for Cloudflare: dist-worker/index.js. See docs/sponsors.md. */
import { build } from "vite";
await build({ configFile: false, publicDir: false, build: { ssr: "worker/index.ts", outDir: "dist-worker", target: "es2023", minify: true, rolldownOptions: { output: { entryFileNames: "index.js" } } } });
