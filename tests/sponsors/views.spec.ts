import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import catalog from "../../src/sponsors/catalog.json" with { type: "json" };
import { shirtPlaces, socialPlaces, webPlaces } from "../../src/data/sponsor-places.ts";
import { words } from "../../worker/words.ts";
import { check, magenta, open, PASSWORD, offer, server, site } from "./help.ts";

const viewports = [[390, 844], [430, 932], [844, 390], [932, 430], [768, 1024], [1024, 768], [1366, 768], [1440, 900], [1920, 1080]] as const;
const steps = ["#dres", "#mediji", "#ponuda"];
const measure = (page: Page) => page.evaluate(() => {
  const found: string[] = [];
  if (document.documentElement.scrollWidth > innerWidth) found.push("wider than the screen: " + document.documentElement.scrollWidth);
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const parent = walker.currentNode.parentElement!;
    if (!walker.currentNode.textContent!.trim() || parent.closest("svg, script, style, noscript") || !parent.checkVisibility()) continue;
    if (parseFloat(getComputedStyle(parent).fontSize) < 14) found.push("small: " + walker.currentNode.textContent!.trim());
  }
  for (const control of document.querySelectorAll("button, .button, .button-line, .text-link, .sp-steps a, .sp-check, .sp-choices label, .sp-field input, .sp-range input")) {
    if (control.checkVisibility() && control.getBoundingClientRect().height < 43.5) found.push("low control: " + control.textContent);
  }
  return found;
});
for (const [width, height] of viewports) test(`nine screens: ${width}×${height}`, async ({ page }) => {
  await page.setViewportSize({ width, height });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await page.locator(".sp-place-name", { hasText: "Leđa sredina" }).click();
  await page.locator("#sp-file").setInputFiles(magenta);
  for (const step of steps) {
    await page.goto("/sponzori/" + step);
    await expect(page.locator(".sp")).toHaveAttribute("data-step", step.slice(1));
    expect(await measure(page), step).toEqual([]);
    await page.evaluate(() => scrollTo(0, 0));
    // The bar is always at hand, and the shirt or the page never covers the whole screen.
    const bar = (await page.locator(".sp-bar").boundingBox())!;
    expect(Math.round(bar.y + bar.height)).toBe(height);
    if (step === "#ponuda") continue;
    const stage = (await page.locator(".sp-stage:visible").boundingBox())!, panel = (await page.locator(".sp-panel").boundingBox())!;
    if (width <= 900 && height > 500) expect(panel.y).toBeGreaterThanOrEqual(stage.y + stage.height - 1);
    else expect(panel.x).toBeGreaterThanOrEqual(stage.x + stage.width - 1);
    expect(stage.height).toBeGreaterThan(height * 0.35);
  }
});
for (const [width, height] of [viewports[0], viewports[7]]) test(`privacy page, ${width}×${height}`, async ({ page }) => {
  await page.setViewportSize({ width, height });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const outside: string[] = [];
  page.on("request", (request) => { if (!request.url().startsWith("http://localhost")) outside.push(request.url()); });
  await page.goto("/");
  await page.locator(".footer").getByRole("link", { name: "Privatnost" }).click();
  await expect(page).toHaveTitle("Privatnost | PK Normal");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Privatnost.");
  await expect(page.locator("main")).toContainText("vidi tvoju IP");
  expect((await new AxeBuilder({ page }).analyze()).violations.map(({ id }) => id)).toEqual([]);
  for (const [button, title] of [["Hrvatski", "Privatnost"], ["English", "Privacy"], ["Deutsch", "Datenschutz"]]) {
    await page.getByRole("button", { name: button, exact: true }).click();
    await expect(page).toHaveTitle(title + " | PK Normal");
    expect(await measure(page), button).toEqual([]);
    if (button !== "Hrvatski") expect((await page.locator(".sp").innerText()).match(/[^\s]*[čćžšđ][^\s]*/gi) ?? [], button).toEqual([]);
  }
  await page.locator(".wordmark").click();
  await expect(page.locator(".footer")).toBeVisible();
  expect(outside).toEqual([]);
});
test("the form links to the page on privacy, and nothing filled in is lost", async ({ page }) => {
  await open(page, { step: "#ponuda" });
  await page.getByLabel("Tvrtka").fill("PROBA d.o.o.");
  await page.locator("#sp-form").getByRole("link", { name: "Privatnost" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Privatnost.");
  await page.goBack();
  await expect(page.getByLabel("Tvrtka")).toHaveValue("PROBA d.o.o.");
});
test("every text is in the catalogue with its placeholders", () => {
  const messages = catalog as Record<string, { en: string; de: string }>;
  for (const text of [...[...shirtPlaces, ...webPlaces, ...socialPlaces].flatMap(({ name, note }) => [name, note]), ...["once", "half", "season", "talk", "money", "gear", "drinks", "other", "own", "cream"].map((id) => words[id]!)]) expect(messages[text], text).toBeDefined();
  for (const [source, entry] of Object.entries(messages)) for (const language of ["en", "de"] as const) {
    expect(entry[language].trim(), source).not.toBe("");
    expect((entry[language].match(/\{\w+\}/g) ?? []).sort(), source).toEqual((source.match(/\{\w+\}/g) ?? []).sort());
  }
});
for (const [language, button] of [["en", "English"], ["de", "Deutsch"]] as const) test(`no Croatian is left in ${language}`, async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: button, exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", language);
  await expect(page).toHaveTitle(language === "en" ? "Put your offer together | PK Normal" : "Stell dein Angebot zusammen | PK Normal");
  await page.locator(".sp-place-name").first().click();
  for (const step of steps) {
    await page.goto("/sponzori/" + step);
    const text = await page.locator(".sp").innerText();
    expect(text.match(/[^\s]*[čćžšđ][^\s]*/gi) ?? [], step).toEqual([]);
    for (const word of ["Dres", "Tvoj", "ponud", "klub ", "Slika", "Makni", "mjest"]) expect(text, step).not.toContain(word);
    expect(await measure(page), step).toEqual([]);
  }
});
test("no accessibility violations in any step or on the club's list", async ({ page }) => {
  test.setTimeout(60_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await page.locator(".sp-place-name", { hasText: "Prsa" }).click();
  await page.locator("#sp-file").setInputFiles(magenta);
  const scan = async (name: string) => expect((await new AxeBuilder({ page }).exclude("iframe").analyze()).violations.map(({ id, nodes }) => [id, nodes[0]!.html]), name).toEqual([]);
  await scan("shirt");
  await page.goto("/sponzori/#mediji");
  await page.locator(".sp-place-name", { hasText: "Zajednička objava" }).click();
  await scan("media");
  await page.goto("/sponzori/#ponuda");
  await expect(page.locator(".sp-items img")).toHaveCount(2, { timeout: 20_000 });
  await page.getByRole("button", { name: "Pošalji klubu" }).click();
  await scan("offer");
  await page.request.post(server + "/api/offers", { data: offer(), headers: { origin: site } });
  await page.goto(server + "/ponude/");
  await expect(page.getByLabel("Lozinka")).toBeVisible();
  await scan("door");
  await page.getByLabel("Lozinka").fill(PASSWORD); await page.keyboard.press("Enter");
  await expect(page.locator(".sp-offers")).toBeVisible();
  await scan("list");
  await page.locator(".sp-offers a").first().click();
  await expect(page.getByRole("button", { name: "Skini PDF" })).toBeVisible();
  await scan("one offer");
});
test("the whole way with the keyboard alone", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page);
  const reach = async (name: string | RegExp, role: "link" | "button" | "checkbox" | "textbox" | "application") => {
    const target = page.getByRole(role, { name, exact: typeof name === "string" }).first();
    for (let i = 0; i < 45; i++) { if (await target.evaluate((node) => node === document.activeElement)) return target; await page.keyboard.press("Tab"); }
    throw new Error(`Not reachable by Tab: ${String(name)}`);
  };
  await reach(/^Dres\. Strelice/, "application");
  const picture = () => page.locator(".sp-jersey canvas").evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL().length);
  await page.waitForTimeout(300);
  const before = await picture();
  await page.keyboard.press("ArrowRight");
  await expect.poll(picture).not.toBe(before);
  await reach("Učitaj svoj logo", "button");
  await reach(/^Leđa gore/, "button"); await page.keyboard.press("Enter");
  await expect(check(page, "Leđa gore")).toBeChecked();
  await reach("Uključi mjesto: Leđa dolje", "checkbox"); await page.keyboard.press("Space");
  await expect(page.locator(".sp-bar")).toContainText("Dres 2");
  // Nothing in focus hides behind the header or the bar.
  const inView = () => expect.poll(() => page.evaluate(() => {
    const { top, bottom } = document.activeElement!.getBoundingClientRect();
    return top >= document.querySelector(".sp-header")!.getBoundingClientRect().bottom - 1 && bottom <= document.querySelector(".sp-bar")!.getBoundingClientRect().top + 1;
  })).toBe(true);
  await inView();
  await reach("Dalje: Web i Instagram", "link"); await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  await reach("Dalje: Tvoja ponuda", "link"); await page.keyboard.press("Enter");
  await reach("Tvrtka", "textbox"); await inView();
  await reach("Pošalji klubu", "button");
});

test("without its own script the page says so instead of staying empty", async ({ page }) => {
  await page.route(/assets\/(sponzori|ponude)-.*\.js/, (route) => route.fulfill({ status: 404 }));
  for (const path of ["/sponzori/", server + "/ponude/"]) {
    await page.goto(path);
    await expect(page.locator(".sp-late")).toHaveCSS("opacity", "1", { timeout: 8000 });
  }
});
