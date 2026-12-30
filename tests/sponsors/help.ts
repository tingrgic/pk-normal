import { expect, type Page, type Route } from "@playwright/test";
import { serverAddress, siteAddress } from "../../src/data/sponsor-server.ts";

export const PASSWORD = "tri plave cigle na polici";
/** The server on this computer; it takes offers only from the public address, as the real one does. */
export const server = "http://localhost:4175";
export const site = new URL(siteAddress).origin;
/** An invented company; magenta appears nowhere else on the shirt or the site. */
export const magenta = { name: "proba.svg", mimeType: "image/svg+xml", buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 120"><rect width="300" height="120" rx="60" fill="#ff00ff"/></svg>') };
export const onWhite = { name: "bijela.svg", mimeType: "image/svg+xml", buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 120"><rect width="300" height="120" fill="#fff"/><circle cx="150" cy="60" r="40" fill="#101820"/></svg>') };

/** Each test is its own visitor, so one test's sending does not use up another's limit. */
let last = Date.now() % 60_000;
export const visitor = () => `10.9.${(++last >> 8) & 255}.${last & 255}`;

/** Carries a request for the real server to the one on this computer, as if the page stood on its public address. */
export const relay = async (route: Route, who: string) => {
  const request = route.request();
  return route.fetch({ url: request.url().replace(serverAddress, server + "/"), headers: { ...(await request.allHeaders()), origin: site, "cf-connecting-ip": who } });
};
/** Nothing in these tests may reach the real server or Cloudflare. */
export async function local(page: Page) {
  const who = visitor();
  await page.route("https://challenges.cloudflare.com/**", (route) => route.fulfill({ contentType: "text/javascript", body: `window.turnstile = {
    render(box, options) { box.append(document.createElement("div")); setTimeout(() => options.callback("person-" + crypto.randomUUID()), 50); return "w"; }, remove() { document.querySelector(".sp-person").replaceChildren(); } };` }));
  await page.route(serverAddress + "**", async (route) => {
    const response = await relay(route, who);
    expect(response.headers()["access-control-allow-origin"]).toBe(site);
    await route.fulfill({ response, headers: { ...response.headers(), "access-control-allow-origin": "*" } });
  });
}
/** Most tests need the choices and not the 3D scene, which a machine without a graphics card draws slowly. */
export async function open(page: Page, { webgl = false, step = "", path = "/sponzori/" } = {}) {
  await local(page);
  if (!webgl) await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
      return /webgl/.test(kind) ? null : original.call(this, kind as "2d", ...(rest as []));
    } as typeof original;
  });
  await page.goto(path + step);
  if (path === "/sponzori/") await expect(page.locator(".sp-stage[data-state]").first()).toHaveAttribute("data-state", webgl ? "ready" : "flat", { timeout: 25_000 });
}
export const check = (page: Page, name: string) => page.getByRole("checkbox", { name: "Uključi mjesto: " + name, exact: true });
export async function fill(page: Page, company = "PROBA d.o.o.") {
  await page.getByLabel("Tvrtka").fill(company);
  await page.getByLabel("Osoba").fill("Ana Čćžšđ");
  await page.getByLabel("E-mail").fill("ana@example.com");
}
export const send = (page: Page) => page.getByRole("button", { name: "Pošalji klubu" }).click();
export const offer = (more: Record<string, unknown> = {}) => ({
  key: crypto.randomUUID(), company: "PROBA d.o.o.", person: "Ana Probić", email: "ana@example.com", phone: "", message: "", duration: "season", support: ["money"], amount: 500, language: "hr", person_check: "person-" + crypto.randomUUID(),
  choice: { shirt: [{ id: "chest", tone: "own", width: 8, height: 3 }], web: ["footer"], social: ["story"] }, ...more,
});
/** Share of magenta in each of three bands, top to bottom, of a picture on the page. */
export const magentaIn = (page: Page, selector: string) => page.locator(selector).evaluate(async (image: HTMLImageElement) => {
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
  const context = canvas.getContext("2d")!;
  context.drawImage(image, 0, 0);
  const { data, width, height } = context.getImageData(0, 0, canvas.width, canvas.height);
  const bands = [0, 0, 0];
  for (let i = 0; i < data.length; i += 4) if (data[i]! > 60 && data[i + 2]! > 60 && data[i + 1]! < data[i]! * 0.5 && data[i + 1]! < data[i + 2]! * 0.5) bands[Math.min(2, Math.floor((i / 4 / width / height) * 3))]!++;
  return bands.map((count) => count / (width * height / 3));
});
