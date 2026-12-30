import { expect, request, test, type APIRequestContext } from "@playwright/test";
import { cell, checkOffer, MAX_IMAGE, pictureType } from "../../worker/check.ts";
import { euros } from "../../src/hidden/sponsors/send.ts";
import { offer, PASSWORD, visitor } from "./help.ts";

const at = "http://localhost:4175";
const as = (more: Record<string, string> = {}, base = at) => request.newContext({ baseURL: base, extraHTTPHeaders: { origin: base, "cf-connecting-ip": visitor(), ...more } });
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
  const api = await as(), body = offer();
  for (const origin of ["https://zlo.example", ""]) expect((await (await as({ origin })).post("/api/offers", { data: offer() })).status()).toBe(403);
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
  const api = await as();
  const answers = [];
  for (let i = 0; i < 7; i++) answers.push((await api.post("/api/offers", { data: offer() })).status());
  expect(answers).toEqual([201, 201, 201, 201, 201, 429, 429]);
});
test("nothing of the list without the password", async () => {
  const api = await as();
  const { id } = await (await api.post("/api/offers", { data: offer() })).json() as { id: string };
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
  expect(answer.headers()["set-cookie"]).toMatch(/^__Host-[^;]+; Path=\/; Max-Age=\d+; HttpOnly; Secure; SameSite=Strict$/);
  const cookie = answer.headers()["set-cookie"]!.split(";")[0]!;
  const [until, signature] = cookie.split("=")[1]!.split(".");
  expect((await (await as({ cookie })).get("/api/offers")).status()).toBe(200);
  expect((await (await as({ cookie: cookie.replace(until!, String(Number(until) + 1)) })).get("/api/offers")).status()).toBe(401);
  expect(signature).toHaveLength(64);
});
