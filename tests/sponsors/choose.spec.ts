import { expect, test } from "@playwright/test";
import views from "../../src/hidden/sponsors/jersey/views/views.json" with { type: "json" };
import { shirtPlaces } from "../../src/data/sponsor-places.ts";
import { check, magenta, magentaIn, onWhite, open } from "./help.ts";

const middle = (corners: number[][]) => [0, 1].map((axis) => corners.reduce((sum, corner) => sum + corner[axis]!, 0) / corners.length);
for (const webgl of [true, false]) test(`${webgl ? "3D" : "without WebGL"}: a place is chosen on the shirt and in the list alike, and the logo is on all six`, async ({ page }) => {
  test.setTimeout(90_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1100, height: 800 });
  await open(page, { webgl });
  const press = async (side: "front" | "back", spot: string) => {
    await page.getByRole("button", { name: side === "front" ? "Sprijeda" : "Straga", exact: true }).click();
    await page.waitForTimeout(400);
    const box = (await page.locator(".sp-jersey").boundingBox())!;
    const [x, y] = middle((views[side] as Record<string, number[][]>)[spot]!) as [number, number];
    // The pictures are 9:10 and the shirt is always as tall as the stage.
    await page.mouse.click(box.x + box.width / 2 + (x - 0.5) * box.height * 0.9, box.y + y * box.height);
  };
  await press("front", "chest");
  await expect(check(page, "Prsa")).toBeChecked();
  await expect(page.locator("li[data-chosen]")).toContainText("Prsa");
  await press("back", "backMiddle");
  await expect(check(page, "Leđa sredina")).toBeChecked();
  await expect(page.locator("li[data-chosen]")).toContainText("Leđa sredina");
  for (const { name } of shirtPlaces) await page.locator(".sp-place-name", { hasText: name }).click();
  for (const { name } of shirtPlaces) await expect(check(page, name)).toBeChecked();
  await expect(page.locator(".sp-bar")).toContainText("Dres 6, web 0, Instagram 0");
  await page.locator("#sp-file").setInputFiles(magenta);
  await expect(page.locator(".sp-file-name")).toHaveText("proba.svg");
  await page.getByRole("link", { name: "Dalje: Web i Instagram" }).click();
  await page.getByRole("link", { name: "Dalje: Tvoja ponuda" }).click();
  await expect(page.locator(".sp-items img")).toHaveCount(4, { timeout: 40_000 });
  const [front, back, left, right] = [await magentaIn(page, 'img[alt="Dres sprijeda"]'), await magentaIn(page, 'img[alt="Dres straga"]'), await magentaIn(page, 'img[alt="Lijevi rukav"]'), await magentaIn(page, 'img[alt="Desni rukav"]')];
  expect(front[0]).toBeGreaterThan(0.002);
  for (const band of back) expect(band).toBeGreaterThan(0.005);
  for (const side of [left, right]) expect(Math.max(...side)).toBeGreaterThan(0.004);
});
test("size, colour, background and removing a place", async ({ page }) => {
  await open(page);
  await page.locator(".sp-place-name", { hasText: "Prsa" }).click();
  await page.locator("#sp-file").setInputFiles(onWhite);
  await expect(page.getByText("Logo ima bijelu pozadinu")).toBeVisible();
  await page.getByRole("button", { name: "Makni pozadinu" }).click();
  await expect(page.getByText("Logo je taman")).toBeVisible();
  const size = page.getByRole("slider"), before = await page.locator(".sp-range output").textContent();
  await size.focus(); await page.keyboard.press("Home");
  await expect(page.locator(".sp-range output")).not.toHaveText(before!);
  await expect(page.locator(".sp-range output")).toContainText(/oko \d+([,.]\d)? × \d+([,.]\d)? cm/);
  await page.getByLabel("Jednobojno krem").check();
  await expect(page.getByLabel("Jednobojno krem")).toBeChecked();
  await check(page, "Prsa").uncheck();
  await expect(page.locator(".sp-bar")).toContainText("Dres 0");
});
test("files that are not a usable picture are turned away with a reason", async ({ page }) => {
  await open(page);
  const file = page.locator("#sp-file"), error = page.locator(".sp-logo .sp-error");
  for (const [name, mimeType, buffer, reason] of [
    ["popis.png", "image/png", Buffer.from("ovo je tekst, ne slika"), "To nije slika"],
    ["dokument.pdf", "application/pdf", Buffer.from("%PDF-1.7"), "To nije slika"],
    ["ostecena.png", "image/png", Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4, 5, 6, 7, 8, 9]), "ne može otvoriti"],
    ["velika.png", "image/png", Buffer.alloc(13_000_000, 1), "12 MB"],
    ["prazna.svg", "image/svg+xml", Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"/>'), "potpuno prozirna"],
  ] as const) {
    await file.setInputFiles({ name, mimeType, buffer });
    await expect(error, name).toContainText(reason);
  }
  await file.setInputFiles(magenta);
  await expect(error).toHaveCount(0);
});
test("everything is still there after a reload, and a damaged save starts fresh", async ({ page }) => {
  await open(page);
  await page.locator(".sp-place-name", { hasText: "Leđa gore" }).click();
  await page.locator("#sp-file").setInputFiles(magenta);
  await page.goto("/sponzori/#mediji");
  await page.locator(".sp-place-name", { hasText: "U podnožju" }).click();
  await page.locator(".sp-place-name", { hasText: "Spominjanje u priči" }).click();
  await page.goto("/sponzori/#ponuda");
  await page.getByLabel("Tvrtka").fill("PROBA d.o.o.");
  await page.reload();
  await expect(page.getByLabel("Tvrtka")).toHaveValue("PROBA d.o.o.");
  await expect(page.locator(".sp-bar")).toContainText("Dres 1, web 1, Instagram 1");
  await expect(page.locator(".sp-items img")).toHaveCount(3, { timeout: 20_000 });
  expect(Math.max(...(await magentaIn(page, 'img[alt="Dres straga"]')))).toBeGreaterThan(0.005);
  await page.evaluate(() => localStorage.setItem("pk-normal-sponsor-v1", '{"version":1,"shirt":{"chest":{"on":"da","size":99}},"web":"x"}'));
  await page.goto("/sponzori/"); await page.reload();
  await expect(page.locator(".sp-bar")).toContainText("Dres 0, web 0, Instagram 0");
});
test("the club's real page stands still in the frame and shows the logo where it was chosen", async ({ page }) => {
  await open(page, { step: "#mediji" });
  for (const name of ["Uz raspored utakmica", "Uz brojač", "U dijelu Kontakt", "U podnožju"]) await page.locator(".sp-place-name", { hasText: name }).first().click();
  const frame = page.frameLocator("iframe");
  await expect(page.locator("iframe[data-ready]")).toBeVisible({ timeout: 20_000 });
  await expect(frame.locator("[data-sponsor-place]")).toHaveCount(4);
  await expect(frame.locator(".hero")).toHaveAttribute("data-phase", "complete");
  await expect(frame.locator(".hero canvas")).toBeHidden();
  await expect(frame.locator('[data-sponsor-place="footer"]')).toBeInViewport();
  await page.getByRole("button", { name: "Računalo" }).click();
  expect(await page.locator("iframe").evaluate((node: HTMLIFrameElement) => node.contentWindow!.innerWidth)).toBe(1280);
  await check(page, "U podnožju").uncheck();
  await expect(frame.locator("[data-sponsor-place]")).toHaveCount(3);
});
test("the home page leads here, with the mail link under the button", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator("#sponzori").getByRole("link", { name: "Piši nam za sponzorstvo" })).toHaveAttribute("href", /^mailto:pikadonormal@gmail\.com/);
  await expect(page.locator(".footer")).toContainText("Ponuda sponzora sprema se na poslužitelju");
  await page.locator("#sponzori").getByRole("link", { name: "Složi svoju ponudu" }).click();
  await expect(page).toHaveURL(/\/sponzori\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Tvoj logo na dresu.");
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
  await page.getByRole("link", { name: "PK Normal" }).click();
  await expect(page).toHaveURL(/:4175\/$/);
});
