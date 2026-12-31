/** Adds /sponzori/ and /privatnost/ to a finished build. Does nothing with SHOW_SPONSORS=0. */
import { readFileSync, writeFileSync } from "node:fs";
import { build } from "vite";
import { flags } from "./flags.mjs";
if (flags.sponsors) {
  await build({ configFile: "src/sponsors/vite.config.ts", mode: "site" });
  await build({ configFile: "src/sponsors/vite.config.ts", mode: "privacy" });
  const out = process.env.OUT_DIR || "dist";
  // The address is known only at build time; scripts/metadata.mjs has already cleaned it for the sitemap.
  if (process.env.SITE_URL) {
    const map = readFileSync(out + "/sitemap.xml", "utf8");
    const base = /<loc>([^<]+)<\/loc>/.exec(map)[1], address = base + "sponzori/";
    writeFileSync(out + "/sitemap.xml", map.replace("</urlset>", `<url><loc>${address}</loc></url></urlset>`));
    const html = readFileSync(out + "/sponzori/index.html", "utf8");
    const tags = [`<link rel="canonical" href="${address}" />`, `<meta property="og:url" content="${address}" />`, `<meta property="og:image" content="${base}share.jpg" />`, '<meta name="twitter:card" content="summary_large_image" />'];
    writeFileSync(out + "/sponzori/index.html", html.replace("</head>", () => "  " + tags.join("\n    ") + "\n  </head>"));
  }
}
