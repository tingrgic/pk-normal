/**
 * Builds what goes to Cloudflare: the club's list of offers in dist-server/ and the server itself, packed into one file,
 * dist-worker/index.js. See docs/sponsors.md.
 */
import { copyFileSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { build } from "vite";
rmSync("dist-server", { recursive: true, force: true });
await build({ configFile: "src/sponsors/vite.config.ts", mode: "server" });
for (const file of ["favicon.svg", "favicon-48.png", "apple-touch-icon.png"]) copyFileSync("public/" + file, "dist-server/" + file);
writeFileSync("dist-server/404.html", readFileSync("public/404.html", "utf8").replace("/* fonts */", ""));
writeFileSync("dist-server/robots.txt", "User-agent: *\nDisallow: /\n");
await build({ configFile: false, publicDir: false, build: { ssr: "worker/index.ts", outDir: "dist-worker", target: "es2023", minify: true, rolldownOptions: { output: { entryFileNames: "index.js" } } } });
