import { expect, request, test, type APIRequestContext } from "@playwright/test";
import { cell, checkOffer, MAX_IMAGE, network, pictureType, strong } from "../../worker/check.ts";
import worker from "../../worker/index.ts";
import { formerAddress, siteAddress } from "../../src/data/sponsor-server.ts";
import { euros } from "../../src/sponsors/send.ts";
import { offer, PASSWORD, server as at, site, visitor } from "./help.ts";

const as = (more: Record<string, string> = {}, base = at) => request.newContext({ baseURL: base, extraHTTPHeaders: { origin: base, "cf-connecting-ip": visitor(), ...more } });
/** The public page. */
const sender = () => as({ origin: site });
/** Where that page stood before. */
const former = new URL(formerAddress).origin;
const png = (size = 200) => { const bytes = Buffer.alloc(size); Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]).copy(bytes); return bytes; };
const put = (api: APIRequestContext, id: string, kind: string, key: string, data: Buffer) => api.put(`/api/offers/${id}/images/${kind}`, { data, headers: { "x-offer-key": key, "content-type": "image/png" } });
const enter = async () => { const api = await as(); expect((await api.post("/api/login", { data: { password: PASSWORD } })).status()).toBe(200); return api; };

test("the server checks every field again", () => {
  expect(typeof checkOffer(offer())).toBe("object");
  for (const [field, more] of Object.entries({
    company: { company: " " }, person: { person: "x".repeat(81) }, email: { email: "ana@example" }, phone: { phone: "<b>1</b>" }, message: { message: "x".repeat(2001) },
    duration: { duration: "forever" }, support: { support: ["money", "money"] }, amount: { amount: 12.5 }, language: { language: "fr" }, choice: { choice: { shirt: [], web: [], social: [] } },
  })) expect(checkOffer(offer(more)), field).toBe(field);
  const shirt = (placed: Record<string, unknown>) => checkOffer(offer({ choice: { shirt: [{ id: "chest", tone: "own", width: 8, height: 3, ...placed }], web: [], social: [] } }));
  for (const wrong of [{ id: "collar" }, { tone: "red" }, { width: 80 }, { height: 0 }, { width: "8" }]) expect(shirt(wrong)).toBe("choice");
  for (const wrong of [null, [], "x", 5]) expect(checkOffer(wrong)).toBe("body");
  expect(pictureType(png())).toBe("image/png");
  expect(pictureType(Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'>".padEnd(200)))).toBeNull();
});
test("amounts are read as people write them", () => {
  expect(["", "500", "1.500", "1.500,00 €", "1500 eura", "1,500.50"].map(euros)).toEqual([null, 500, 1500, 1500, 1500, 1501]);
  expect(["-5", "pet", "0", "1.50.0", "9999999"].map(euros)).toEqual(Array(5).fill(undefined));
});
test("a cell in the CSV never starts a formula", () => {
  expect(cell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
  for (const start of ["+", "-", "@", "\t", " ="]) expect(cell(start + "1")[1]).toBe("'");
  expect(cell(500)).toBe('"500"');
});
test("sending: origin, repeat, trap and pictures", async () => {
  const api = await sender(), body = offer();
  for (const origin of ["https://zlo.example", site + ".zlo.example", site.replace("https:", "http:"), former + ".zlo.example", "null", ""]) {
    const answer = await (await as({ origin })).post("/api/offers", { data: offer() });
    expect(answer.status()).toBe(403);
    expect(answer.headers()["access-control-allow-origin"]).toBeUndefined();
  }
  expect((await api.post("/api/offers", { data: "nije json", headers: { "content-type": "text/plain" } })).status()).toBe(400);
  expect((await api.post("/api/offers", { data: offer({ message: "x".repeat(30_000) }) })).status()).toBe(400);
  const first = await api.post("/api/offers", { data: body });
  expect(first.status()).toBe(201);
  const { id, number } = await first.json() as { id: string; number: string };
  expect(number).toMatch(/^PKN-\d{4}-\d{3,}$/);
  // Sent again because the answer was lost: still one offer.
  expect(await (await api.post("/api/offers", { data: body })).json()).toMatchObject({ id, number });
  expect((await api.post("/api/offers", { data: offer({ website: "http://bot" }) })).status()).toBe(201);

  expect((await put(api, id, "logo", body.key, png())).status()).toBe(201);
  expect((await put(api, id, "logo", crypto.randomUUID(), png())).status()).toBe(404);
  expect((await put(api, id, "nesto", body.key, png())).status()).toBe(404);
  expect((await put(api, id, "front", body.key, Buffer.from("<svg xmlns='http://www.w3.org/2000/svg' onload='alert(1)'/>"))).status()).toBe(415);
  expect((await put(api, id, "front", body.key, png(MAX_IMAGE + 1))).status()).toBe(413);
  expect((await put(api, id, "front", body.key, png(MAX_IMAGE))).status()).toBe(201);

  const club = await enter();
  const { offers } = await (await club.get("/api/offers")).json() as { offers: { id: string }[] };
  expect(offers.filter((one) => one.id === id)).toHaveLength(1);
  expect(((await (await club.get("/api/offers/" + id)).json()) as { images: unknown[] }).images).toHaveLength(2);
  const picture = await club.get(`/api/offers/${id}/images/front`);
  expect((await picture.body()).equals(png(MAX_IMAGE))).toBe(true);
  expect(picture.headers()["x-content-type-options"]).toBe("nosniff");
});
test("one visitor cannot flood the club", async () => {
  const api = await sender();
  const answers = [];
  for (let i = 0; i < 7; i++) answers.push((await api.post("/api/offers", { data: offer() })).status());
  expect(answers).toEqual([201, 201, 201, 201, 201, 429, 429]);
});
test("nothing of the list without the password", async () => {
  const api = await as();
  const { id } = await (await (await sender()).post("/api/offers", { data: offer() })).json() as { id: string };
  const all = (from: APIRequestContext) => Promise.all([from.get("/api/offers"), from.get("/api/offers.csv"), from.get("/api/offers/" + id), from.get(`/api/offers/${id}/images/logo`), from.patch("/api/offers/" + id, { data: { status: "agreed" } }), from.delete("/api/offers/" + id)]);
  expect((await all(api)).map((answer) => answer.status())).toEqual(Array(6).fill(401));
  const forged = await as({ cookie: `__Host-pk-normal-list=${Date.now() + 9e6}.${"0".repeat(64)}` });
  expect((await all(forged)).map((answer) => answer.status())).toEqual(Array(6).fill(401));
  // No password set in Cloudflare: locked for everyone.
  const locked = await as({}, "http://localhost:4176");
  expect((await all(locked)).map((answer) => answer.status())).toEqual(Array(6).fill(503));
  expect((await locked.post("/api/login", { data: { password: "" } })).status()).toBe(503);
});
test("the password: limited tries, a signed cookie no script can read, and a way out", async () => {
  const api = await as();
  const tries = [];
  for (let i = 0; i < 7; i++) tries.push((await api.post("/api/login", { data: { password: "kriva" + i } })).status());
  expect(tries).toEqual([401, 401, 401, 401, 401, 429, 429]);
  expect((await api.post("/api/login", { data: { password: PASSWORD } })).status()).toBe(429);
  const club = await as();
  const answer = await club.post("/api/login", { data: { password: PASSWORD } });
  const cookies = answer.headersArray().filter(({ name }) => name.toLowerCase() === "set-cookie").map(({ value }) => value);
  expect(cookies).toHaveLength(2);
  for (const one of cookies) expect(one).toMatch(/^__Host-[^;]+; Path=\/; Max-Age=\d+; HttpOnly; Secure; SameSite=Strict$/);
  const [cookie, device] = cookies.map((one) => one.split(";")[0]!) as [string, string];
  const status = async (value: string) => (await (await as({ cookie: value })).get("/api/offers")).status();
  expect(await status(cookie)).toBe(200);
  expect(await status(cookie.slice(0, -1) + (cookie.endsWith("0") ? "1" : "0"))).toBe(401);
  expect(await status(device)).toBe(401);
  // Leaving ends the session on the server too, so a copied cookie is worth nothing afterwards.
  expect((await (await as({ cookie })).post("/api/logout")).status()).toBe(200);
  expect(await status(cookie)).toBe(401);
  // Strangers guessing from the same network do not shut out a device that has been let in before.
  const same = visitor();
  for (let i = 0; i < 6; i++) await (await as({ "cf-connecting-ip": same })).post("/api/login", { data: { password: "kriva" } });
  expect((await (await as({ "cf-connecting-ip": same })).post("/api/login", { data: { password: PASSWORD } })).status()).toBe(429);
  expect((await (await as({ "cf-connecting-ip": same, cookie: device })).post("/api/login", { data: { password: PASSWORD } })).status()).toBe(200);
  const forged = device.replace(/\..*/, "." + "0".repeat(64));
  expect((await (await as({ "cf-connecting-ip": same, cookie: forged })).post("/api/login", { data: { password: PASSWORD } })).status()).toBe(429);
});
test("a password that can be guessed locks the list", async () => {
  for (const weak of ["", "strelica", "PikadoNormal2026", "pikado-klub-normal", "lozinka12345678", "aaaaaaaaaaaaaaaa", "Zagreb2026darts!"]) expect(strong(weak), weak).toBe(false);
  for (const good of [PASSWORD, "xT9#vk2Lq!mz", "kruška vozi bicikl"]) expect(strong(good), good).toBe(true);
  const api = await as({}, "http://localhost:4177");
  const answer = await api.post("/api/login", { data: { password: "PikadoNormal2026" } });
  expect([answer.status(), await answer.json()]).toEqual([503, { error: "weak" }]);
  expect((await api.get("/api/offers")).status()).toBe(503);
});
test("only a person on our own page may send, and each proof works once", async () => {
  const api = await sender();
  for (const person_check of [undefined, "", 5, "robot", "elsewhere-" + crypto.randomUUID(), "person-" + "x".repeat(2050)]) {
    const answer = await api.post("/api/offers", { data: offer({ person_check }) });
    expect([answer.status(), await answer.json()], String(person_check).slice(0, 20)).toEqual([403, { error: "person" }]);
  }
  const { person_check } = offer();
  expect((await api.post("/api/offers", { data: offer({ person_check }) })).status()).toBe(201);
  expect((await api.post("/api/offers", { data: offer({ person_check }) })).status()).toBe(403);
});
test("the site's former address may still send, but only with a proof given out there", async () => {
  const proof = () => "former-" + crypto.randomUUID(), body = offer({ person_check: proof() });
  const before = await as({ origin: former });
  const sent = await before.post("/api/offers", { data: body });
  expect([sent.status(), sent.headers()["access-control-allow-origin"]]).toEqual([201, former]);
  expect((await put(before, (await sent.json() as { id: string }).id, "logo", body.key, png())).status()).toBe(201);
  expect((await before.post("/api/offers", { data: offer() })).status()).toBe(403);
  expect((await (await sender()).post("/api/offers", { data: offer({ person_check: proof() }) })).status()).toBe(403);
});
test("the public page may send and nothing else, and it carries no cookies", async () => {
  const id = crypto.randomUUID(), api = await sender();
  const ask = async (path: string, from = site) => (await as({ origin: from })).fetch(path, { method: "OPTIONS" });
  const allowed = await ask("/api/offers");
  expect(allowed.status()).toBe(204);
  expect(allowed.headers()).toMatchObject({ "access-control-allow-origin": site, "access-control-allow-methods": "POST", "access-control-allow-headers": "content-type, x-offer-key" });
  expect(allowed.headers()["access-control-allow-credentials"]).toBeUndefined();
  expect((await ask(`/api/offers/${id}/images/logo`)).headers()["access-control-allow-methods"]).toBe("PUT");
  for (const answer of [await ask("/api/offers", "https://zlo.example"), await ask("/api/login"), await ask("/api/offers/" + id), await api.get("/api/offers"), await api.post("/api/login", { data: { password: PASSWORD } }), await api.delete("/api/offers/" + id), await api.patch("/api/offers/" + id, { data: { status: "agreed" } })]) {
    expect(answer.status()).toBe(403);
    expect(answer.headers()["access-control-allow-origin"]).toBeUndefined();
  }
});
test("the server's pages: only the club's list, locked down, and never without https", async () => {
  const api = await as();
  const list = await api.get("/ponude/");
  expect(list.headers()).toMatchObject({ "x-frame-options": "DENY", "cache-control": "no-store", "x-content-type-options": "nosniff", "referrer-policy": "no-referrer", "strict-transport-security": "max-age=31536000", "x-robots-tag": "noindex, nofollow" });
  expect(list.headers()["content-security-policy"]).toMatch(/default-src 'none'; script-src 'self';.*frame-ancestors 'none'/);
  for (const path of ["/", "/sponzori/"]) {
    const answer = await api.get(path, { maxRedirects: 0 });
    expect([answer.status(), answer.headers().location]).toEqual([302, siteAddress + path.slice(1)]);
  }
  expect((await api.get("/nema")).status()).toBe(404);
  const plain = await worker.fetch(new Request("http://primjer.workers.dev/ponude/?a=1"), {} as never);
  expect([plain.status, plain.headers.get("location")]).toEqual([301, "https://primjer.workers.dev/ponude/?a=1"]);
});
test("a whole home network counts as one visitor", () => {
  expect(network("203.0.113.7")).toBe("203.0.113.7");
  expect(new Set(["2001:db8:1:2:3:4:5:6", "2001:0db8:0001:0002::1", "2001:DB8:1:2::"].map(network))).toEqual(new Set(["2001:db8:1:2::/64"]));
  expect(network("2001:db8::1")).toBe("2001:db8:0:0::/64");
});
