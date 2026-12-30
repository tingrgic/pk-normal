import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { fill, magenta, open, PASSWORD, relay, send, server, visitor } from "./help.ts";

async function choose(page: Page) {
  await open(page);
  await page.locator(".sp-place-name", { hasText: "Prsa" }).click();
  await page.locator("#sp-file").setInputFiles(magenta);
  await page.goto("/sponzori/#mediji");
  await page.locator(".sp-place-name", { hasText: "Logo na najavi utakmice" }).click();
  await page.goto("/sponzori/#ponuda");
  await expect(page.locator(".sp-items img")).toHaveCount(2, { timeout: 20_000 });
}
test("fields are checked, the offer is sent once, and the club can find, mark and delete it", async ({ page }) => {
  test.setTimeout(60_000);
  await choose(page);
  await send(page);
  await expect(page.getByLabel("Tvrtka")).toBeFocused();
  await expect(page.locator("form .sp-error")).toHaveCount(3);
  const company = "PROBA " + crypto.randomUUID().slice(0, 8);
  await fill(page, company);
  await page.getByLabel("Iznos u eurima").fill("tisuću");
  await send(page);
  await expect(page.getByLabel("Iznos u eurima")).toBeFocused();
  await page.getByLabel("Iznos u eurima").fill("1.500 €");
  await expect(page.getByText("Slanje nije ugovor. Klub pogleda ponudu i javi se radi dogovora.")).toBeVisible();

  // A draft can be saved as a PDF before anything is sent.
  const [draft] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Skini PDF" }).click()]);
  expect(draft.suggestedFilename()).toMatch(/^PK-Normal-nacrt-PROBA-.+\.pdf$/);

  await send(page);
  await expect(page.getByRole("heading", { name: "Ponuda je spremljena." })).toBeFocused({ timeout: 20_000 });
  const number = (await page.locator(".sp-number").textContent())!;
  expect(number).toMatch(/^PKN-\d{4}-\d{3,}$/);
  const mail = decodeURIComponent((await page.getByRole("link", { name: "Javi klubu da je stigla" }).getAttribute("href"))!);
  expect(mail).toMatch(/^mailto:pikadonormal@gmail\.com/); expect(mail).toContain(number); expect(mail).toContain(company);
  const [paper] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Skini PDF" }).click()]);
  expect(paper.suggestedFilename()).toContain(number);
  const bytes = readFileSync((await paper.path())!);
  expect(bytes.subarray(0, 5).toString()).toBe("%PDF-");
  expect(bytes.length).toBeGreaterThan(50_000);

  // ---- the club's side
  await page.setExtraHTTPHeaders({ "cf-connecting-ip": visitor() });
  await page.goto(server + "/ponude/");
  await page.getByLabel("Lozinka").fill("kriva"); await page.keyboard.press("Enter");
  await expect(page.getByRole("alert")).toHaveText("Lozinka nije točna.");
  await page.getByLabel("Lozinka").fill(PASSWORD); await page.keyboard.press("Enter");
  const row = page.locator(".sp-offers li", { hasText: company });
  await expect(row).toContainText(number); await expect(row).toContainText("1.500"); await expect(row).toContainText("nova");
  const [table] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Skini CSV svih ponuda" }).click()]);
  expect(readFileSync((await table.path())!, "utf8")).toContain(company);
  await row.getByRole("link", { name: company }).click();
  await expect(page.locator(".sp-gallery figcaption")).toHaveText(["Dres sprijeda", "Logo", "Logo na najavi utakmice"]);
  await page.getByLabel("dogovoreno").click();
  await expect(page.getByLabel("dogovoreno")).toBeChecked();
  const [logo] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Skini logo" }).click()]);
  expect(logo.suggestedFilename()).toBe(number + "-logo.png");
  const [copy] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Skini PDF" }).click()]);
  expect(copy.suggestedFilename()).toBe(paper.suggestedFilename());
  await page.getByRole("link", { name: "Natrag na popis" }).click();
  await expect(row).toContainText("dogovoreno");
  await row.getByRole("link", { name: company }).click();
  await page.getByRole("button", { name: "Obriši", exact: true }).click();
  await page.getByRole("button", { name: "Odustani" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.getByRole("button", { name: "Obriši", exact: true }).click();
  await page.getByRole("button", { name: "Obriši zauvijek" }).click();
  await expect(page.getByText("Ponuda je obrisana.")).toBeVisible();
  await expect(page.locator(".sp-list")).not.toContainText(company);
  await page.getByRole("button", { name: "Odjava" }).click();
  await page.reload();
  await expect(page.getByLabel("Lozinka")).toBeVisible();
});
test("a lost connection loses nothing, and trying again does not make a second offer", async ({ page }) => {
  await choose(page);
  await fill(page);
  await page.route("**/api/offers", (route) => route.abort());
  await send(page);
  await expect(page.getByRole("alert")).toContainText("nema veze s poslužiteljem");
  await expect(page.getByLabel("Tvrtka")).toHaveValue("PROBA d.o.o.");
  await expect(page.getByRole("button", { name: "Skini PDF" })).toBeEnabled();
  // The offer arrives but the answer gets lost on the way back.
  await page.unroute("**/api/offers");
  let stored = "";
  await page.route("**/api/offers", async (route) => { stored = ((await (await relay(route, visitor())).json()) as { number: string }).number; await route.abort(); });
  await send(page);
  await expect(page.getByRole("alert")).toContainText("nema veze s poslužiteljem");
  await page.unroute("**/api/offers");
  await send(page);
  await expect(page.locator(".sp-number")).toHaveText(stored, { timeout: 20_000 });
});
test("an item can be changed or dropped from the summary", async ({ page }) => {
  await choose(page);
  await page.getByRole("button", { name: "Makni: Logo na najavi utakmice" }).click();
  await expect(page.locator(".sp-items li")).toHaveCount(1);
  await page.getByRole("button", { name: "Promijeni: Prsa" }).click();
  await expect(page).toHaveURL(/#dres$/);
  await expect(page.locator("li[data-chosen]")).toContainText("Prsa");
  await check0(page);
});
async function check0(page: Page) {
  await page.getByRole("checkbox", { name: "Uključi mjesto: Prsa" }).uncheck();
  await page.goto("/sponzori/#ponuda");
  await expect(page.getByText("Još ništa nije odabrano.")).toBeVisible();
  await fill(page); await send(page);
  await expect(page.getByRole("alert")).toContainText("Odaberi barem jedno mjesto");
}
test("a list without a password in Cloudflare is locked", async ({ page }) => {
  await page.goto("http://localhost:4176/ponude/");
  await expect(page.getByText("Popis je zaključan")).toBeVisible();
  await expect(page.getByRole("textbox")).toHaveCount(0);
});
test("a list whose password is easy to guess is locked too", async ({ page }) => {
  await page.goto("http://localhost:4177/ponude/");
  await expect(page.getByText("lozinka može pogoditi")).toBeVisible();
  await expect(page.getByRole("textbox")).toHaveCount(0);
});
test("Cloudflare is asked only when sending, and a check that fails says what to do", async ({ page }) => {
  const asked: string[] = [];
  page.on("request", (request) => { if (!request.url().startsWith("http://localhost") && !/^(data|blob):/.test(request.url())) asked.push(request.url()); });
  await choose(page);
  await fill(page);
  expect(asked).toEqual([]);
  // The script does not arrive.
  await page.route("https://challenges.cloudflare.com/**", (route) => route.abort());
  await send(page);
  await expect(page.getByRole("alert")).toContainText("Provjera protiv botova nije prošla");
  await expect(page.getByRole("alert")).toBeFocused();
  // It arrives, asks for a tick, and gives a proof the server does not accept.
  await page.route("https://challenges.cloudflare.com/**", (route) => route.fulfill({ contentType: "text/javascript", body: `window.turnstile = { remove() {}, render(box, options) {
    const tick = document.createElement("button"); tick.type = "button"; tick.textContent = "Nisam robot"; tick.onclick = () => options.callback("robot"); box.replaceChildren(tick); options["before-interactive-callback"](); return "w"; } };` }));
  await send(page);
  await expect(page.locator(".sp-terms", { hasText: "Označi kvačicu ispod" })).toBeVisible();
  await page.getByRole("button", { name: "Nisam robot" }).click();
  await expect(page.getByRole("alert")).toContainText("Provjera protiv botova nije prošla");
  await expect(page.getByLabel("Tvrtka")).toHaveValue("PROBA d.o.o.");
});
