import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { club as facts } from "../src/data/club.ts";
const out = process.env.OUT_DIR || "dist";

// The error page stands alone, so it borrows the site's fonts by their hashed names.
const missing = readFileSync(out + "/404.html", "utf8");
const faces = readdirSync(out + "/assets").flatMap((file) => {
  const [, condensed, weight] = file.match(/^barlow(-condensed)?-(\d+)-.*\.woff2$/) || [];
  if (!weight) return [];
  return `@font-face { font-family: "Barlow${condensed ? " Condensed" : ""}"; font-weight: ${weight}; font-display: swap; src: url("${process.env.SITE_BASE || "/"}assets/${file}") format("woff2"); }`;
});
if (!missing.includes("/* fonts */") || faces.length !== 3) throw Error("404.html did not get its fonts");
writeFileSync(out + "/404.html", missing.replace("/* fonts */", () => faces.join("\n      ")));

// Absolute URLs exist only once the address is known, so they are added at build time.
const origin = process.env.SITE_URL;
if (origin) {
  const url = new URL(origin);
  // GitHub reports a new custom domain as http until its certificate is ready; the site is https.
  if (url.protocol === "http:") url.protocol = "https:";
  if (url.protocol !== "https:") throw Error("SITE_URL must be a web address");
  url.search = "";
  url.hash = "";
  const base = url.href.replace(/\/?$/, "/");
  const club = {
    "@context": "https://schema.org",
    "@type": "SportsTeam",
    name: "Pikado klub Normal",
    alternateName: facts.name,
    sport: "Darts",
    url: base,
    logo: base + "icon-512.png",
    image: base + "share.jpg",
    email: facts.email,
    sameAs: [facts.instagramHref, facts.sources.club],
    memberOf: { "@type": "SportsOrganization", name: "Pikado savez Grada Zagreba", url: "https://psgz.hr/" },
  };
  const tags = [
    `<link rel="canonical" href="${base}" />`,
    `<meta property="og:url" content="${base}" />`,
    `<meta property="og:image" content="${base}share.jpg" />`,
    '<meta property="og:image:width" content="1200" />',
    '<meta property="og:image:height" content="630" />',
    '<meta property="og:image:alt" content="Riječ Normal i pikado ploča sa strelicom u bullu" />',
    '<meta name="twitter:card" content="summary_large_image" />',
    `<script type="application/ld+json">${JSON.stringify(club)}</script>`,
  ].join("\n    ");
  const html = readFileSync(out + "/index.html", "utf8");
  if (!html.includes("</head>")) throw Error(out + "/index.html has no head");
  writeFileSync(out + "/index.html", html.replace("</head>", () => tags + "\n  </head>"));
  writeFileSync(
    out + "/sitemap.xml",
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${base}</loc></url></urlset>\n`,
  );
  writeFileSync(out + "/robots.txt", `User-agent: *\nAllow: /\nSitemap: ${base}sitemap.xml\n`);
}
