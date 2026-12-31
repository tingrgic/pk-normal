import { formerAddress, siteAddress } from "../src/data/sponsor-server.ts";
import { cell, checkOffer, imageKinds, MAX_IMAGE, MAX_IMAGES, MAX_OFFER, MAX_STORED, network, pictureType, statuses, strong, type Offer } from "./check.ts";
import type { Database, Env } from "./env.ts";
import { words } from "./words.ts";

/**
 * Takes the sponsors' offers from the public site and shows them to the club. Public: sending an offer and its
 * pictures. Everything else needs the club's password (secret ADMIN_PASSWORD); while it is not set or is easy to
 * guess, the list is locked.
 */
const HOUR = 3_600_000, DAY = 24 * HOUR;
const SESSION = 12 * HOUR;
const COOKIE = "__Host-pk-normal-list", DEVICE = "__Host-pk-normal-device";
/** The public pages that may send an offer. */
const senders = [siteAddress, formerAddress].map((address) => new URL(address).origin);
const text = new TextEncoder();

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", "x-robots-tag": "noindex", ...headers } });
const problem = (code: string, status: number, field?: string) => json({ error: code, ...(field ? { field } : {}) }, status);
const log = (event: string, more: Record<string, unknown> = {}) => console.log(JSON.stringify({ event, ...more }));

const hex = (bytes: ArrayBuffer) => [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
const sha = async (value: string) => hex(await crypto.subtle.digest("SHA-256", text.encode(value)));
/** Both sides are hashed first, so neither the length nor the first wrong letter shows in the time taken. */
async function same(a: string, b: string) {
  const [x, y] = await Promise.all([a, b].map(async (value) => new Uint8Array(await crypto.subtle.digest("SHA-256", text.encode(value)))));
  let differs = 0;
  for (let i = 0; i < x!.length; i++) differs |= x![i]! ^ y![i]!;
  return differs === 0;
}

/** Reads no more than it is allowed to, whatever the headers claim. */
async function readAtMost(request: Request, most: number): Promise<Uint8Array | null> {
  if (Number(request.headers.get("content-length") ?? 0) > most || !request.body) return null;
  const reader = (request.body as ReadableStream<Uint8Array>).getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > most) { await reader.cancel(); return null; }
    parts.push(value);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const part of parts) { all.set(part, at); at += part.length; }
  return all;
}
async function readJson(request: Request, most: number): Promise<unknown> {
  if (!request.headers.get("content-type")?.startsWith("application/json")) return undefined;
  const bytes = await readAtMost(request, most);
  if (!bytes) return undefined;
  try { return JSON.parse(new TextDecoder().decode(bytes)); } catch { return undefined; }
}

// ---- limits
async function salt(db: Database) {
  await db.prepare("INSERT OR IGNORE INTO settings (name, value) VALUES ('salt', ?)").bind(crypto.randomUUID() + crypto.randomUUID()).run();
  return (await db.prepare("SELECT value FROM settings WHERE name = 'salt'").first<{ value: string }>())!.value;
}
const address = (request: Request) => network(request.headers.get("cf-connecting-ip") ?? "local");
async function visitor(request: Request, db: Database) {
  return (await sha((await salt(db)) + "|" + address(request))).slice(0, 32);
}
const hurried = async (request: Request, env: Env, what: string) => !!env.RATE && !(await env.RATE.limit({ key: what + "|" + address(request) })).success;
async function count(db: Database, kind: string, since: number, who?: string) {
  const query = who
    ? db.prepare("SELECT COUNT(*) AS n FROM attempts WHERE kind = ? AND at > ? AND who = ?").bind(kind, since, who)
    : db.prepare("SELECT COUNT(*) AS n FROM attempts WHERE kind = ? AND at > ?").bind(kind, since);
  return (await query.first<{ n: number }>())!.n;
}
/** Written down before the work, so many tries at once cannot slip through together. */
async function note(db: Database, kind: string, who: string, now: number) {
  await db.batch([
    db.prepare("DELETE FROM attempts WHERE at < ?").bind(now - DAY),
    db.prepare("INSERT INTO attempts (kind, who, at) VALUES (?, ?, ?)").bind(kind, who, now),
  ]);
}

// ---- the club's session: a random token in a cookie, its fingerprint in the database. The fingerprint is made with the
// password, so a new password ends every session.
async function sign(password: string, value: string) {
  const key = await crypto.subtle.importKey("raw", text.encode("pk-normal-list|" + password), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, text.encode(value)));
}
const random = () => hex(crypto.getRandomValues(new Uint8Array(32)).buffer);
const crumb = (request: Request, name: string) => request.headers.get("cookie")?.split(/;\s*/).find((part) => part.startsWith(name + "="))?.slice(name.length + 1) ?? "";
const TOKEN = /^[0-9a-f]{64}$/;
/** What stands in the way of the list, whoever asks. */
const shut = (env: Env) => (!env.ADMIN_PASSWORD ? "locked" : strong(env.ADMIN_PASSWORD) ? null : "weak");
async function isClub(request: Request, env: Env) {
  const token = crumb(request, COOKIE);
  if (shut(env) || !TOKEN.test(token)) return false;
  return !!(await env.DB.prepare("SELECT 1 AS n FROM sessions WHERE hash = ? AND until > ?").bind(await sign(env.ADMIN_PASSWORD!, token), Date.now()).first());
}
const cookie = (name: string, value: string, seconds: number) => `${name}=${value}; Path=/; Max-Age=${seconds}; HttpOnly; Secure; SameSite=Strict`;

/** A device that has been let in before is counted apart, so strangers guessing cannot shut the club out. */
async function knownDevice(request: Request, password: string) {
  const [id, signature] = crumb(request, DEVICE).split(".");
  return id && signature && TOKEN.test(id) && (await same(signature, await sign(password, "device|" + id))) ? id : null;
}

async function login(request: Request, env: Env) {
  const closed = shut(env);
  if (closed) return problem(closed, 503);
  if (await hurried(request, env, "login")) return problem("slow", 429);
  const password = env.ADMIN_PASSWORD!, now = Date.now();
  const device = await knownDevice(request, password);
  const who = device ? (await sha("device|" + device)).slice(0, 32) : await visitor(request, env.DB), kind = device ? "login-known" : "login";
  await note(env.DB, kind, who, now);
  if ((await count(env.DB, kind, now - HOUR / 4, who)) > 5 || (!device && (await count(env.DB, kind, now - HOUR)) > 60)) { log("login_slowed"); return problem("slow", 429); }
  const body = (await readJson(request, 2000)) as { password?: unknown } | undefined;
  if (typeof body?.password !== "string" || !(await same(body.password, password))) { log("login_refused"); return problem("password", 401); }
  const token = random(), id = device ?? random();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM attempts WHERE kind = ? AND who = ?").bind(kind, who),
    env.DB.prepare("DELETE FROM sessions WHERE until < ?").bind(now),
    env.DB.prepare("INSERT INTO sessions (hash, until) VALUES (?, ?)").bind(await sign(password, token), now + SESSION),
  ]);
  log("login");
  const answer = json({ ok: true });
  answer.headers.append("set-cookie", cookie(COOKIE, token, SESSION / 1000));
  answer.headers.append("set-cookie", cookie(DEVICE, id + "." + (await sign(password, "device|" + id)), (180 * DAY) / 1000));
  return answer;
}
async function logout(request: Request, env: Env) {
  const token = crumb(request, COOKIE);
  if (env.ADMIN_PASSWORD && TOKEN.test(token)) await env.DB.prepare("DELETE FROM sessions WHERE hash = ?").bind(await sign(env.ADMIN_PASSWORD, token)).run();
  return json({ ok: true }, 200, { "set-cookie": cookie(COOKIE, "", 0) });
}

// ---- sending
type Row = Omit<Offer, "support" | "choice"> & { id: string; number: string; created_at: string; status: string; support: string; choice: string };
const KEY = /^[0-9a-f-]{36}$/;

/** Asks Cloudflare whether a person on the page this came from sent it. No clear yes means no. */
async function isPerson(token: unknown, request: Request, env: Env) {
  if (!env.TURNSTILE_SECRET || typeof token !== "string" || !token || token.length > 2048) return false;
  try {
    const from = new URL(request.headers.get("origin") ?? "").hostname;
    const answer = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST", signal: AbortSignal.timeout(10_000),
      body: new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: token, remoteip: request.headers.get("cf-connecting-ip") ?? "" }),
    });
    const { success, action, hostname, "error-codes": codes } = (await answer.json()) as { success?: boolean; action?: string; hostname?: string; "error-codes"?: string[] };
    const passed = answer.ok && success === true && action === "offer" && hostname === from;
    if (!passed) log("person_refused", { codes, action, hostname });
    return passed;
  } catch (error) {
    log("person_unchecked", { message: String(error) });
    return false;
  }
}

async function send(request: Request, env: Env) {
  if (await hurried(request, env, "offer")) return problem("slow", 429);
  const raw = (await readJson(request, 20_000)) as Record<string, unknown> | undefined;
  if (!raw || typeof raw !== "object") return problem("body", 400);
  if (typeof raw.key !== "string" || !KEY.test(raw.key)) return problem("body", 400);
  const hash = await sha(raw.key);
  const before = await env.DB.prepare("SELECT id, number, created_at FROM offers WHERE key_hash = ?").bind(hash).first<Row>();
  // The answer got lost on the way last time: same offer, same number.
  if (before) return json({ id: before.id, number: before.number, date: before.created_at });
  const now = Date.now(), who = await visitor(request, env.DB);
  // The field no person sees. A bot gets an answer that looks right, and nothing is stored.
  if (raw.website) { log("offer_trap"); return json({ id: crypto.randomUUID(), number: "PKN-" + new Date(now).getUTCFullYear() + "-000", date: new Date(now).toISOString() }, 201); }
  const offer = checkOffer(raw);
  if (typeof offer === "string") return problem("field", 422, offer);
  await note(env.DB, "try", who, now);
  if ((await count(env.DB, "try", now - HOUR, who)) > 15) return problem("slow", 429);
  if (!(await isPerson(raw.person_check, request, env))) return problem("person", 403);
  // Only what a person sent counts here, so bots cannot use up the day for everybody.
  await note(env.DB, "offer", who, now);
  if ((await count(env.DB, "offer", now - HOUR, who)) > 5 || (await count(env.DB, "offer", now - DAY)) > 60) return problem("slow", 429);
  const id = crypto.randomUUID(), date = new Date(now).toISOString();
  const year = Number(new Intl.DateTimeFormat("en", { timeZone: "Europe/Zagreb", year: "numeric" }).format(now));
  const { last } = (await env.DB.prepare("INSERT INTO counters (year, last) VALUES (?, 1) ON CONFLICT (year) DO UPDATE SET last = last + 1 RETURNING last").bind(year).first<{ last: number }>())!;
  const number = `PKN-${year}-${String(last).padStart(3, "0")}`;
  await env.DB.prepare("INSERT INTO offers (id, number, key_hash, created_at, company, person, email, phone, message, duration, support, amount, choice, language) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .bind(id, number, hash, date, offer.company, offer.person, offer.email, offer.phone, offer.message, offer.duration, JSON.stringify(offer.support), offer.amount, JSON.stringify(offer.choice), offer.language).run();
  log("offer_stored", { number });
  return json({ id, number, date }, 201);
}

async function addImage(request: Request, env: Env, id: string, kind: string) {
  const key = request.headers.get("x-offer-key") ?? "";
  if (!KEY.test(key) || !imageKinds.includes(kind)) return problem("missing", 404);
  const offer = await env.DB.prepare("SELECT created_at FROM offers WHERE id = ? AND key_hash = ?").bind(id, await sha(key)).first<Row>();
  if (!offer || Date.now() - Date.parse(offer.created_at) > HOUR) return problem("missing", 404);
  const bytes = await readAtMost(request, MAX_IMAGE);
  if (!bytes) return problem("size", 413);
  const type = pictureType(bytes);
  if (!type) return problem("type", 415);
  const { n } = (await env.DB.prepare("SELECT COUNT(*) AS n FROM images WHERE offer_id = ? AND kind <> ?").bind(id, kind).first<{ n: number }>())!;
  const { mine, all } = (await env.DB.prepare("SELECT COALESCE(SUM(CASE WHEN offer_id = ? AND kind <> ? THEN size END), 0) AS mine, COALESCE(SUM(size), 0) AS \"all\" FROM images").bind(id, kind).first<{ mine: number; all: number }>())!;
  if (n >= MAX_IMAGES || mine + bytes.length > MAX_OFFER) return problem("many", 409);
  if (all + bytes.length > MAX_STORED) { log("storage_full"); return problem("full", 507); }
  await env.DB.prepare("INSERT OR REPLACE INTO images (offer_id, kind, type, size, data) VALUES (?, ?, ?, ?, ?)").bind(id, kind, type, bytes.length, toBase64(bytes)).run();
  return json({ ok: true }, 201);
}
type Modern = Uint8Array & { toBase64?: () => string };
type ModernClass = typeof Uint8Array & { fromBase64?: (value: string) => Uint8Array<ArrayBuffer> };
function toBase64(bytes: Uint8Array) {
  const fast = (bytes as Modern).toBase64?.();
  if (fast) return fast;
  let out = "";
  for (let i = 0; i < bytes.length; i += 0x6000) out += btoa(String.fromCharCode(...bytes.subarray(i, i + 0x6000)));
  return out;
}
const fromBase64 = (value: string) => (Uint8Array as ModernClass).fromBase64?.(value) ?? Uint8Array.from(atob(value), (letter) => letter.charCodeAt(0));

// ---- the list
const shape = ({ support, choice, ...row }: Row) => ({ ...row, support: JSON.parse(support) as string[], choice: JSON.parse(choice) as Offer["choice"] });
const COLUMNS = "id, number, created_at, status, company, person, email, phone, message, duration, support, amount, choice, language";

async function list(env: Env) {
  const { results } = await env.DB.prepare(`SELECT ${COLUMNS} FROM offers ORDER BY created_at DESC LIMIT 500`).all<Row>();
  return json({ offers: results.map(shape) });
}
async function one(env: Env, id: string) {
  const row = await env.DB.prepare(`SELECT ${COLUMNS} FROM offers WHERE id = ?`).bind(id).first<Row>();
  if (!row) return problem("missing", 404);
  const { results } = await env.DB.prepare("SELECT kind, type, size FROM images WHERE offer_id = ?").bind(id).all<{ kind: string; type: string; size: number }>();
  return json({ offer: shape(row), images: results });
}
async function image(env: Env, id: string, kind: string, download: boolean) {
  const row = await env.DB.prepare("SELECT images.type, images.data, offers.number FROM images JOIN offers ON offers.id = images.offer_id WHERE offer_id = ? AND kind = ?").bind(id, kind).first<{ type: string; data: string; number: string }>();
  if (!row) return problem("missing", 404);
  return new Response(fromBase64(row.data), { headers: {
    "content-type": row.type, "cache-control": "private, no-store", "x-content-type-options": "nosniff", "content-security-policy": "default-src 'none'; sandbox", "cross-origin-resource-policy": "same-origin",
    ...(download ? { "content-disposition": `attachment; filename="${row.number}-${kind}.${row.type.split("/")[1]}"` } : {}),
  } });
}
async function setStatus(request: Request, env: Env, id: string) {
  const body = (await readJson(request, 500)) as { status?: unknown } | undefined;
  if (!statuses.includes(body?.status as (typeof statuses)[number])) return problem("field", 422, "status");
  const done = await env.DB.prepare("UPDATE offers SET status = ? WHERE id = ?").bind(body!.status as string, id).run();
  return done.meta.changes ? json({ ok: true }) : problem("missing", 404);
}
async function remove(env: Env, id: string) {
  const [, gone] = await env.DB.batch([env.DB.prepare("DELETE FROM images WHERE offer_id = ?").bind(id), env.DB.prepare("DELETE FROM offers WHERE id = ?").bind(id)]);
  if (!gone!.meta.changes) return problem("missing", 404);
  log("offer_deleted");
  return json({ ok: true });
}
async function csv(env: Env) {
  const { results } = await env.DB.prepare(`SELECT ${COLUMNS} FROM offers ORDER BY created_at DESC`).all<Row>();
  const names = ["Broj", "Datum", "Stanje", "Tvrtka", "Osoba", "E-mail", "Telefon", "Iznos (EUR)", "Trajanje", "Podrška", "Dres", "Web", "Instagram", "Poruka", "Jezik"];
  const rows = results.map(shape).map((o) => [
    o.number, new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Zagreb", dateStyle: "short", timeStyle: "short" }).format(new Date(o.created_at)), words[o.status]!,
    o.company, o.person, o.email, o.phone, o.amount, words[o.duration]!, o.support.map((id) => words[id]).join(", "),
    o.choice.shirt.map((p) => `${words[p.id]} (${String(p.width).replace(".", ",")} × ${String(p.height).replace(".", ",")} cm)`).join(", "),
    o.choice.web.map((id) => words[id]).join(", "), o.choice.social.map((id) => words[id]).join(", "), o.message, o.language,
  ]);
  return new Response("\ufeff" + [names, ...rows].map((row) => row.map(cell).join(";")).join("\r\n") + "\r\n", {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="ponude-pk-normal.csv"', "cache-control": "no-store", "x-content-type-options": "nosniff" },
  });
}

async function api(request: Request, env: Env, url: URL): Promise<Response> {
  const { method } = request;
  const origin = request.headers.get("origin");
  const path = url.pathname.slice("/api/".length);
  const [, id, , kind] = /^offers\/([0-9a-f-]{36})(\/images\/([\w-]+))?$/.exec(path) ?? [];
  // Sending is the one thing the public site may ask for from its own address, and it carries no cookies.
  const sending = path === "offers" ? "POST" : id && kind ? "PUT" : null;
  if (sending && origin && senders.includes(origin)) {
    const allowed = { "access-control-allow-origin": origin, vary: "Origin" };
    if (method === "OPTIONS") return new Response(null, { status: 204, headers: { ...allowed, "access-control-allow-methods": sending, "access-control-allow-headers": "content-type, x-offer-key", "access-control-max-age": "86400" } });
    if (method !== sending) return problem("origin", 403);
    const answer = await (method === "POST" ? send(request, env) : addImage(request, env, id!, kind!));
    for (const [name, value] of Object.entries(allowed)) answer.headers.set(name, value);
    return answer;
  }
  // Anything else that changes something must come from this address itself.
  if (method !== "GET" && origin !== url.origin) return problem("origin", 403);
  if (path === "login" && method === "POST") return login(request, env);
  if (path === "logout" && method === "POST") return logout(request, env);
  if (!(await isClub(request, env))) return problem(shut(env) ?? "login", shut(env) ? 503 : 401);
  if (path === "offers" && method === "GET") return list(env);
  if (path === "offers.csv" && method === "GET") return csv(env);
  if (id && kind && method === "GET") return image(env, id, kind, url.searchParams.has("download"));
  if (id && !kind) {
    if (method === "GET") return one(env, id);
    if (method === "PATCH") return setStatus(request, env, id);
    if (method === "DELETE") return remove(env, id);
  }
  return problem("missing", 404);
}

/** The club's page may run only its own code, load only its own files and never sit in somebody else's frame. */
const POLICY = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; font-src 'self'; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'";
async function page(request: Request, env: Env, url: URL) {
  const found = await env.ASSETS.fetch(request);
  // This address is only the club's; everybody else belongs on the public site.
  if (found.status === 404 && (url.pathname === "/" || url.pathname.startsWith("/sponzori"))) return Response.redirect(siteAddress + url.pathname.slice(1), 302);
  const answer = new Response(found.body, found);
  answer.headers.set("x-robots-tag", "noindex, nofollow");
  answer.headers.set("referrer-policy", "no-referrer");
  if (url.pathname.startsWith("/ponude")) {
    answer.headers.set("content-security-policy", POLICY);
    answer.headers.set("x-frame-options", "DENY");
    answer.headers.set("permissions-policy", "camera=(), microphone=(), geolocation=(), payment=()");
    answer.headers.set("cache-control", url.pathname.startsWith("/ponude/assets/") && found.ok ? "public, max-age=31536000, immutable" : "no-store");
  }
  return answer;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    // A password never travels unprotected.
    if (url.protocol === "http:" && url.hostname !== "localhost") return Response.redirect(url.href.replace(/^http:/, "https:"), 301);
    let answer: Response;
    try {
      answer = url.pathname.startsWith("/api/") ? await api(request, env, url) : await page(request, env, url);
    } catch (error) {
      console.error(JSON.stringify({ event: "error", path: url.pathname.replace(/[0-9a-f-]{36}/, ":id"), message: error instanceof Error ? error.message : String(error) }));
      answer = problem("server", 500);
    }
    if (answer.status >= 300 && answer.status < 400) return answer;
    answer.headers.set("strict-transport-security", "max-age=31536000");
    answer.headers.set("x-content-type-options", "nosniff");
    return answer;
  },
};
