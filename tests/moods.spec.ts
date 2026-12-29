import { test, expect } from "@playwright/test";
import moods from "../src/data/moods.json" with { type: "json" };

const next = "Sljedeći opis";
test.beforeEach(({ page }) => page.emulateMedia({ reducedMotion: "reduce" }));

test("there are 180 different descriptions, each in three languages", () => {
  expect(moods).toHaveLength(180);
  expect(new Set(moods.map(([name]) => name[0])).size).toBe(180);
  for (const [name, text] of moods) for (const entry of [name, text]) {
    expect(entry).toHaveLength(3);
    for (const translation of entry) expect(translation.trim()).not.toBe("");
  }
});

for (const width of [320, 390, 768, 1024, 1440, 1920]) {
  test(`every description fits its stage at ${width}px, in the tallest and the widest language`, async ({ page }) => {
    test.slow();
    await page.setViewportSize({ width, height: 900 });
    for (const [index, language] of (["hr", "en", "de"] as const).entries()) {
      await page.addInitScript((value) => localStorage.setItem("pk-normal-language-v1", value), language);
      await page.goto("/");
      await expect(page.locator("html")).toHaveAttribute("lang", language);
      await page.locator(".moods").scrollIntoViewIfNeeded();
      const problems = await page.evaluate(async (total) => {
        await document.fonts.ready;
        const stage = document.querySelector<HTMLElement>(".mood-stage")!;
        const button = document.querySelector<HTMLButtonElement>(".mood-buttons button:last-child")!;
        const seen = new Set<string>(), bad: string[] = [];
        for (let i = 0; i < total; i++) {
          const name = document.querySelector<HTMLElement>(".mood-name")!;
          const box = name.getBoundingClientRect(), frame = stage.getBoundingClientRect();
          seen.add(name.innerText);
          const words = [...name.children].map((word) => (word as HTMLElement).scrollWidth);
          if (box.left < -1 || box.right > innerWidth + 1 || Math.max(...words) > innerWidth || box.height > frame.height + 1) bad.push(name.innerText);
          const before = name;
          button.click();
          for (let frames = 0; frames < 60 && document.querySelector(".mood-name") === before; frames++) await new Promise(requestAnimationFrame);
        }
        return { bad, seen: seen.size };
      }, 180);
      expect(problems.bad, language).toEqual([]);
      expect(problems.seen, language).toBe(new Set(moods.map(([name]) => name[index].toUpperCase())).size);
    }
  });
}

test("buttons, arrow keys and a swipe all move through the descriptions, and back past the first", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const count = page.locator(".mood-count b");
  await expect(page.locator(".mood-name")).toHaveText("Precizni");
  await page.getByRole("button", { name: next }).click();
  await expect(count).toHaveText("002");
  await expect(page.locator(".mood-name")).not.toHaveText("Precizni");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await expect(count).toHaveText("180");
  await page.getByRole("button", { name: "Prethodni opis" }).click();
  await expect(count).toHaveText("179");
  const stage = (await page.locator(".mood-stage").boundingBox())!;
  const middle = stage.y + stage.height / 2;
  await page.mouse.move(300, middle);
  await page.mouse.down();
  await page.mouse.move(120, middle + 10, { steps: 5 });
  await page.mouse.up();
  await expect(count).toHaveText("180");
  // A mostly vertical drag is a scroll, not a swipe.
  await page.mouse.move(300, middle);
  await page.mouse.down();
  await page.mouse.move(240, middle + 120, { steps: 5 });
  await page.mouse.up();
  await expect(count).toHaveText("180");
});

test("without a connection the section says so and works once it is back", async ({ page }) => {
  await page.route(/\/moods-/, (route) => route.abort());
  await page.goto("/");
  await page.getByRole("button", { name: next }).click();
  await expect(page.locator(".mood-error")).toContainText("Opis se nije učitao.");
  await expect(page.locator(".mood-name")).toHaveText("Precizni");
  await page.unroute(/\/moods-/);
  await page.getByRole("button", { name: next }).click();
  await expect(page.locator(".mood-count b")).toHaveText("002");
  await expect(page.locator(".mood-error")).toHaveCount(0);
});

test("a browser that does not ask twice for a file gets a fresh page at the second click", async ({ page }) => {
  let visits = 0;
  await page.route(/\/$/, (route) => {
    if (route.request().isNavigationRequest()) visits++;
    return route.continue();
  });
  await page.route(/\/moods-/, (route) => (visits === 1 ? route.abort() : route.continue()));
  await page.goto("/");
  await page.getByRole("button", { name: next }).click();
  await expect(page.locator(".mood-error")).toContainText("Opis se nije učitao.");
  await page.getByRole("button", { name: next }).click();
  await expect.poll(() => visits).toBe(2);
  await expect(page.locator(".mood-error")).toHaveCount(0);
  await page.getByRole("button", { name: next }).click();
  await expect(page.locator(".mood-count b")).toHaveText("002");
});
