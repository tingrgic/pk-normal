/**
 * The same Worker on this computer, for work and tests: `node worker/local.mjs dist-server 4175`.
 * SQLite stands in for D1, and Cloudflare's check against bots is played by a few lines below. Nothing is kept unless DB_FILE names a file. ADMIN_PASSWORD comes from the environment.
 */
import { createServer } from "node:http";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { formerAddress, siteAddress } from "../src/data/sponsor-server.ts";
import worker from "./index.ts";
const [root = "dist-server", port = "4175"] = process.argv.slice(2);

const sqlite = new DatabaseSync(process.env.DB_FILE || ":memory:");
sqlite.exec("PRAGMA foreign_keys = ON");
if (!sqlite.prepare("SELECT 1 FROM sqlite_master WHERE name = 'offers'").get()) {
  const folder = join(import.meta.dirname, "migrations");
  for (const file of readdirSync(folder).sort()) sqlite.exec(readFileSync(join(folder, file), "utf8"));
}
const statement = (sql, values = []) => ({
  bind: (...next) => statement(sql, next),
  first: async () => sqlite.prepare(sql).get(...values) ?? null,
  all: async () => ({ results: sqlite.prepare(sql).all(...values) }),
  run: async () => ({ meta: { changes: Number(sqlite.prepare(sql).run(...values).changes) } }),
});
const DB = { prepare: (sql) => statement(sql), batch: async (all) => { const done = []; for (const one of all) done.push(await one.run()); return done; } };

const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".woff2": "font/woff2", ".ttf": "font/ttf", ".glb": "model/gltf-binary", ".webmanifest": "application/manifest+json", ".txt": "text/plain" };
const ASSETS = {
  async fetch(request) {
    let path = normalize(decodeURIComponent(new URL(request.url).pathname));
    const headers = { "x-robots-tag": "noindex, nofollow" };
    try {
      if (statSync(join(root, path)).isDirectory()) {
        if (!path.endsWith("/")) return Response.redirect(new URL(path + "/", request.url), 307);
        path += "index.html";
      }
      return new Response(readFileSync(join(root, path)), { headers: { ...headers, "content-type": types[extname(path)] ?? "application/octet-stream" } });
    } catch {
      return new Response(readFileSync(join(root, "404.html")), { status: 404, headers: { ...headers, "content-type": types[".html"] } });
    }
  },
};
const env = { DB, ASSETS, ADMIN_PASSWORD: process.env.ADMIN_PASSWORD || undefined, TURNSTILE_SECRET: "proba" };

// Stands in for Turnstile: "person-…" passes once, as a real token does. "former-…" was given out on the site's former
// address and "elsewhere-…" on somebody else's page.
const used = new Set(), real = globalThis.fetch;
const pages = { person: new URL(siteAddress).hostname, former: new URL(formerAddress).hostname, elsewhere: "zlo.example" };
globalThis.fetch = async (url, init) => {
  if (url !== "https://challenges.cloudflare.com/turnstile/v0/siteverify") return real(url, init);
  const token = init.body.get("response"), hostname = pages[token.split("-")[0]], success = !!hostname && !used.has(token);
  used.add(token);
  return Response.json({ success, action: "offer", hostname, "error-codes": success ? [] : ["invalid-input-response"] });
};

createServer(async (incoming, outgoing) => {
  const url = `http://${incoming.headers.host}${incoming.url}`;
  const headers = new Headers(Object.entries(incoming.headers).flatMap(([name, value]) => (typeof value === "string" ? [[name, value]] : [])));
  const body = ["GET", "HEAD"].includes(incoming.method) ? undefined : incoming;
  // Tests give each other's limits a wide berth by naming a visitor; Cloudflare sets this header itself.
  const answer = await worker.fetch(new Request(url, { method: incoming.method, headers, body, duplex: "half" }), env).catch((error) => { console.error(error); return new Response("", { status: 500 }); });
  outgoing.writeHead(answer.status, { ...Object.fromEntries(answer.headers), ...(answer.headers.getSetCookie().length ? { "set-cookie": answer.headers.getSetCookie() } : {}) });
  outgoing.end(Buffer.from(await answer.arrayBuffer()));
}).listen(Number(port), () => console.log("http://localhost:" + port));
