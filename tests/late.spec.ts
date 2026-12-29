import { test, expect, type Page } from "@playwright/test";

// Parts that are fetched when they open: their file can be gone, the line can be down, or the part itself can break.
// Whatever happens, the page around them stays.
const parts = [
  { hash: "#brojac", link: "Otvori brojač", file: /\/assets\/Counter-.*\.js/, ready: ".counter", said: "Brojač se nije učitao. Provjeri vezu i pokušaj ponovno.", styled: [".counter-heading", "flex"] },
  { hash: "#karta", link: "Otvori kartu", file: /\/assets\/VenueMap-.*\.js/, ready: ".venue-map", said: "Karta se nije učitala. Provjeri vezu i pokušaj ponovno.", styled: [".venue-map", "grid"] },
];
const gone = { status: 404, body: "gone" };

async function stands(page: Page) {
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator(".next-match")).toBeVisible();
  await expect(page.locator(".players a")).toHaveCount(9);
  await expect(page.locator(".club-email")).toBeVisible();
}
/** Serves an earlier version of the page to the first `old` visits; the server itself already has the new one. */
async function publishedSince(page: Page, baseURL: string, old: number) {
  const seen = { visits: 0 };
  await page.route(baseURL + "/", async (route) => {
    const response = await route.fetch(), html = await response.text();
    const before = route.request().isNavigationRequest() && ++seen.visits <= old;
    await route.fulfill({ response, body: before ? html.replace(/data-site="[^"]*"/, 'data-site="/assets/main-before.js"') : html });
  });
  return seen;
}
test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("https://tiles.openfreemap.org/**", (route) => route.abort());
});

for (const { hash, link, file, ready, said, styled } of parts) {
  test(`${hash}: without its file the page stays, says so and tries again`, async ({ page }) => {
    await page.route(file, (route) => route.fulfill(gone));
    await page.goto("/");
    await page.getByRole("link", { name: link }).click();
    await expect(page.getByRole("alert")).toHaveText(said);
    await stands(page);
    // The rest still answers, and leaving and coming back is another try.
    await page.getByRole("button", { name: "Sljedeći opis" }).click();
    await expect(page.locator(".mood-count b")).toHaveText("002");
    await page.evaluate(() => { location.hash = "#ekipa"; });
    await expect(page.getByRole("alert")).toHaveCount(0);
    await page.getByRole("link", { name: link }).click();
    await expect(page.getByRole("alert")).toHaveText(said);
    await page.unroute(file);
    await page.getByRole("button", { name: "Pokušaj ponovno" }).click();
    await expect(page.locator(ready)).toBeVisible();
    await expect(page.getByRole("alert")).toHaveCount(0);
  });

  test(`${hash}: opened again after a try without a connection, it comes with its own styles`, async ({ page, context }) => {
    await page.goto("/");
    await expect(page.locator(".hero")).toHaveAttribute("data-phase", "complete");
    await context.setOffline(true);
    await page.getByRole("link", { name: link }).click();
    await expect(page.getByRole("alert")).toHaveText(said);
    await page.evaluate(() => { location.hash = "#ekipa"; });
    await expect(page.getByRole("alert")).toHaveCount(0);
    await context.setOffline(false);
    await page.getByRole("link", { name: link }).click();
    await expect(page.locator(styled[0])).toHaveCSS("display", styled[1]);
  });

  test(`${hash}: a page open since an earlier version moves to the new one by itself`, async ({ page, baseURL }) => {
    const seen = await publishedSince(page, baseURL!, 1);
    await page.route(file, (route) => (seen.visits === 1 ? route.fulfill(gone) : route.continue()));
    await page.goto("/");
    await page.getByRole("link", { name: link }).click();
    await expect(page.locator(ready)).toBeVisible();
    await expect(page).toHaveURL(new RegExp(hash + "$"));
    expect(seen.visits).toBe(2);
  });
}

test("a cache that keeps giving the earlier version does not send the visitor in circles", async ({ page, baseURL }) => {
  const seen = await publishedSince(page, baseURL!, Infinity);
  await page.route(parts[0].file, (route) => route.fulfill(gone));
  await page.goto("/" + parts[0].hash);
  await expect(page.getByRole("alert")).toHaveText(parts[0].said);
  await page.waitForTimeout(500);
  expect(seen.visits).toBe(2);
  await stands(page);
});

test("offline nothing is taken away: the message stays until the line is back", async ({ page, context }) => {
  await page.goto("/");
  await expect(page.locator(".hero")).toHaveAttribute("data-phase", "complete");
  await context.setOffline(true);
  await page.getByRole("link", { name: parts[0].link }).click();
  await expect(page.getByRole("alert")).toHaveText(parts[0].said);
  const again = page.getByRole("button", { name: "Pokušaj ponovno" });
  await again.click();
  await expect(page.getByRole("alert")).toHaveText(parts[0].said);
  await stands(page);
  await context.setOffline(false);
  await again.click();
  await expect(page.locator(parts[0].ready)).toBeVisible();
});

test("a language chosen on a page from an earlier version arrives with the new one", async ({ page, baseURL }) => {
  const seen = await publishedSince(page, baseURL!, 1);
  await page.route(/\/assets\/catalog-.*\.js/, (route) => (seen.visits === 1 ? route.fulfill(gone) : route.continue()));
  await page.goto("/");
  await page.locator(".header-languages").getByRole("button", { name: "English" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  expect(seen.visits).toBe(2);
});

test("a mistake inside the scorer does not take the page with it", async ({ page }) => {
  // The scorer asks for the last word of a name this way; nothing else on the page does.
  await page.addInitScript(() => { delete (Array.prototype as Partial<unknown[]>).at; });
  await page.goto("/");
  await page.getByRole("link", { name: parts[0].link }).click();
  await expect(page.getByRole("alert")).toHaveText(parts[0].said);
  await stands(page);
  await page.getByRole("button", { name: "Sljedeći opis" }).click();
  await expect(page.locator(".mood-count b")).toHaveText("002");
});

for (const reducedMotion of ["reduce", "no-preference"] as const) {
  test(`a browser too old for the page still shows all of it (${reducedMotion})`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    await page.addInitScript(() => { delete (Object as Partial<ObjectConstructor>).hasOwn; });
    const errors: string[] = [];
    page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
    await page.goto("/");
    // The mistake is real and is reported; the page stays all the same.
    await expect.poll(() => errors.join("\n"), { timeout: 15000 }).toContain("hasOwn");
    await stands(page);
    await page.getByRole("link", { name: "Na vrh" }).click();
    await expect(page).toHaveURL(/#pocetak$/);
  });
}
