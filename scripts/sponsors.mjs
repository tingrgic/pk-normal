/** Adds /sponzori/ and /ponude/ to a finished build. Does nothing unless SHOW_SPONSORS=1. */
import { writeFileSync } from "node:fs";
import { build } from "vite";
import { flags } from "./flags.mjs";
if (flags.sponsors) {
  await build({ configFile: "src/hidden/sponsors/vite.config.ts" });
  // For Cloudflare: a trial address stays out of search engines, and files with a hash in their name never change.
  writeFileSync((process.env.OUT_DIR || "dist") + "/_headers", `/*
  X-Robots-Tag: noindex, nofollow
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
/assets/*
  Cache-Control: public, max-age=31536000, immutable
/sponzori/assets/*
  Cache-Control: public, max-age=31536000, immutable
/ponude/*
  X-Frame-Options: DENY
  Cache-Control: no-store
`);
}
