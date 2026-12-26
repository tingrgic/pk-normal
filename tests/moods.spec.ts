import { test, expect } from "@playwright/test";
import { rhythm } from "../src/data/rhythm";
import catalog from "../src/i18n/catalog.json" with { type: "json" };

test("all 180 descriptions are distinct, translated and fit on the narrowest and widest screens", async ({ page }) => {
  expect(new Set(rhythm.map((entry) => entry.name)).size).toBe(180);
  const messages = catalog as Record<string, { en: string; de: string }>;
  for (const { name, text } of rhythm) for (const source of [name, text]) expect(messages[source], source).toBeDefined();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const names = rhythm.flatMap(({ name }) => [name, messages[name].en, messages[name].de]);
  for (const width of [320, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    const clipped = await page.locator(".mood-name").evaluate((element, names) => {
      const original = element.textContent;
      const wide = names.filter((name) => { element.textContent = name; 
        // One line box per word: a second one means that the word was broken to fit.
        const node = element.firstChild!;
        return [...name.matchAll(/\S+/g)].some(({ 0: word, index }) => {
          const range = document.createRange();
          range.setStart(node, index); range.setEnd(node, index + word.length);
          return new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size > (word.includes("-") ? 2 : 1);
        });
      });
      element.textContent = original;
      return wide;
    }, names);
    expect(clipped, String(width)).toEqual([]);
  }
});

test("without a connection the button says so and works once it is back", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.route(/rhythm/, (route) => route.abort());
  await page.getByRole("button", { name: "Ipak nismo" }).click();
  await expect(page.locator(".mood-error")).toContainText("Opis se nije učitao.");
  await expect(page.locator(".mood-name")).toHaveText("Skoro precizni");
  await page.unroute(/rhythm/);
  await page.getByRole("button", { name: "Ipak nismo" }).click();
  await expect(page.locator(".mood-error")).toHaveCount(0);
  await expect(page.locator(".mood-name")).not.toHaveText("Skoro precizni");
});

test("the button deals every other description once before any repeats, and announces it", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const name = page.locator(".mood-name");
  const first = await name.innerText();
  const seen = new Set([first]);
  const button = page.getByRole("button", { name: "Ipak nismo" });
  await button.click();
  await expect(name).not.toHaveText(first);
  seen.add(await name.innerText());
  await button.focus();
  for (let i = 0; i < 178; i++) {
    await page.keyboard.press("Enter");
    seen.add(await name.innerText());
  }
  expect(seen.size).toBe(180);
  await expect(page.locator(".moods [aria-live=polite]")).toContainText(await name.innerText());
});
