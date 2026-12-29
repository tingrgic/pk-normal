import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import table from "../src/data/legs.json" with { type: "json" };
import { breakLines, measure, squad } from "../src/data/squad.ts";

const viewports = [[390, 844], [430, 932], [844, 390], [932, 430], [768, 1024], [1024, 768], [1366, 768], [1440, 900], [1920, 1080]];

test("the throw completes, replays, skips and has no runtime or hydration errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto("/");
  const hero = page.locator(".hero");
  await expect(hero).toHaveAttribute("data-phase", "complete", { timeout: 20000 });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Normal, pikado klub iz Zagreba");
  await page.getByRole("button", { name: "Ponovi bacanje" }).click();
  await expect(hero).toHaveAttribute("data-phase", "side");
  await page.getByRole("button", { name: "Preskoči uvod" }).click();
  await expect(hero).toHaveAttribute("data-phase", "complete");
  await expect(page.locator("canvas")).toHaveCount(1);
  expect(errors).toEqual([]);
});

for (const [width, height] of viewports) {
  test(`responsive ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect(page.locator(".hero")).toHaveAttribute("data-phase", "complete");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    for (const name of ["Danas smo", "Utakmice", "Svatko svoj. Zajedno Normal.", "Igramo u Sesvetama.", "Ti bacaj. Mi brojimo.", "Tvoj sljedeći potez."]) {
      await expect(page.getByRole("heading", { name, exact: true, level: 2 })).toBeVisible();
    }
    await expect(page.locator(".club-email")).toHaveAttribute("href", "mailto:pikadonormal@gmail.com");
    // The name, the sentence under it and the next match never sit on each other.
    const title = (await page.locator("#hero-title").boundingBox())!;
    const lead = (await page.locator(".hero-lead").boundingBox())!;
    const strip = (await page.locator(".next-match").boundingBox())!;
    expect(title.x + title.width).toBeLessThanOrEqual(width + 1);
    expect(title.y + title.height).toBeLessThan(lead.y);
    expect(lead.y + lead.height).toBeLessThanOrEqual(strip.y);
    // The next match belongs to the first screen (landscape phones scroll to it).
    if (height > 560) expect(strip.y + strip.height).toBeLessThanOrEqual(Math.max(height, 700) + 1);
    // Nothing readable is smaller than 12px, and every control has a 44px target or is inline text.
    const small = await page.evaluate(() => {
      const found: string[] = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const parent = walker.currentNode.parentElement!;
        if (!walker.currentNode.textContent!.trim() || parent.closest("svg, script, style, noscript") || !parent.checkVisibility()) continue;
        if (parseFloat(getComputedStyle(parent).fontSize) < 12) found.push(walker.currentNode.textContent!.trim());
      }
      for (const control of document.querySelectorAll("button, .button, .button-line, .text-link, .header a, .menu a")) {
        if (control.checkVisibility() && control.getBoundingClientRect().height < 43.5) found.push("control: " + control.textContent);
      }
      return found;
    });
    expect(small).toEqual([]);
  });
}

test("mobile menu traps focus, closes with Escape, restores focus and navigates", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const trigger = page.getByRole("button", { name: "Izbornik" });
  await trigger.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Shift+Tab");
  expect(await page.evaluate(() => document.querySelector("dialog")!.contains(document.activeElement) || document.activeElement === document.body)).toBe(true);
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await dialog.getByRole("link", { name: "Ekipa" }).click();
  await expect(page).toHaveURL(/#ekipa$/);
  await expect(dialog).not.toBeVisible();
  await expect(page.locator("#ekipa")).toBeInViewport();
  expect(await page.evaluate(() => document.body.style.overflow)).toBe("");
});

test("WebGL failure preserves content and the still image", async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type: string, ...args: any[]) {
      if (type.includes("webgl")) return null;
      return original.apply(this, [type, ...args] as any);
    } as typeof original;
  });
  await page.goto("/");
  await expect(page.locator(".hero")).toHaveAttribute("data-phase", "fallback");
  await expect(page.locator(".scene-poster")).toBeVisible();
  await expect.poll(() => page.locator(".scene-poster img").evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
  await expect(page.locator(".next-match")).toBeVisible();
  await expect(page.locator(".throw-again")).toHaveCount(0);
});

for (const [width, height] of [[390, 844], [390, 664], [375, 667], [360, 640], [320, 568]]) {
  test(`phone ${width}x${height}: the board clears the text and the next match starts on the first screen`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const box = async (selector: string) => (await page.locator(selector).boundingBox())!;
    const frame = await box(".scene-frame"), title = await box(".hero h1"), lead = await box(".hero-lead p"), next = await box(".next-match");
    // The board spans 37% of the frame's height, centred a little above its middle.
    const middle = frame.y + frame.height / 2, radius = frame.height * 0.185;
    expect(middle + radius).toBeLessThan(lead.y + 8);
    expect(middle - radius).toBeGreaterThan(title.y + title.height * 0.45);
    expect(next.y + (height < 600 ? 40 : 90)).toBeLessThan(height);
  });
}

for (const [width, height] of [[1280, 610], [1366, 657], [1536, 730], [1600, 820], [1440, 900]]) {
  test(`laptop ${width}x${height}: the text stays under the name and the next match is on screen`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    for (const language of ["Hrvatski", "English", "Deutsch"]) {
      await page.locator(".header-languages").getByRole("button", { name: language, exact: true }).click();
      await expect(page.locator("html")).toHaveAttribute("lang", language.slice(0, 2).toLowerCase());
      const box = async (selector: string) => (await page.locator(selector).boundingBox())!;
      const title = await box(".hero h1"), lead = await box(".hero-lead p"), next = await box(".next-match");
      // The letters fill 0.73em of the 0.8em line, so the box ends just below them.
      expect(lead.y, language).toBeGreaterThan(title.y + title.height);
      expect(next.y + next.height, language).toBeLessThanOrEqual(height + 1);
    }
  });
}

test("the red strip closes the first screen at its very bottom, however tall the screen is", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  for (const [width, height] of [
    [390, 844], [430, 932], [412, 1004], [768, 1024], [820, 1180], [1024, 1366], [1024, 700], [1200, 1920], [1366, 657], [1440, 900],
    [1920, 1080], [1920, 1200], [2560, 1313], [2560, 1440], [3440, 1440], [3840, 2160],
  ]) {
    await page.setViewportSize({ width, height });
    const box = async (selector: string) => (await page.locator(selector).boundingBox())!;
    const strip = await box(".next-match"), title = await box(".hero h1"), lead = await box(".hero-lead p"), frame = await box(".scene-frame");
    expect(Math.abs(strip.y + strip.height - height), `${width}x${height}`).toBeLessThanOrEqual(1);
    expect(lead.y, `${width}x${height}`).toBeGreaterThan(title.y + title.height);
    // In the wide still the rim of the board lies 0.626 of the frame's height to the right of its middle.
    if (width > 1100) expect(frame.x + frame.width / 2 + frame.height * 0.626, `${width}x${height}`).toBeLessThan(width);
  }
});

test("a visitor in another time zone gets the prerendered page without a rebuild", async ({ browser, baseURL }) => {
  for (const timezoneId of ["Pacific/Auckland", "America/Los_Angeles"]) {
    const context = await browser.newContext({ baseURL, timezoneId, reducedMotion: "reduce" });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    // The hour in which the year differs between Zagreb and most of the world.
    await page.route(baseURL + "/", async (route) => {
      const response = await route.fetch();
      const html = (await response.text()).replace(/data-built="\d+"/, `data-built="${Date.parse("2026-12-31T23:30:00Z")}"`).replace(/(©\s*(?:<!-- -->)?)\d{4}/, (_, start) => start + "2027");
      await route.fulfill({ response, body: html });
    });
    await page.clock.install({ time: new Date("2026-12-31T23:30:00Z") });
    await page.goto("/");
    await expect(page.locator(".footer")).toContainText("© 2027 PK Normal");
    expect(errors, timezoneId).toEqual([]);
    await context.close();
  }
});

test("without JavaScript the whole page and its navigation are still there", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator(".scene-frame noscript img")).toBeVisible();
  await expect(page.locator(".header-nav a").first()).toBeVisible();
  await expect(page.locator(".next-match")).toContainText(/NORMAL|odigrana/);
  await expect(page.locator(".players a")).toHaveCount(9);
  await expect(page.locator(".club-email")).toBeVisible();
  await context.close();
});

for (const width of [390, 1440]) {
  test(`accessibility audit ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect(page.locator(".hero")).toHaveAttribute("data-phase", "complete");
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  });
}

test("every local anchor resolves and every player links to the federation", async ({ page }) => {
  await page.goto("/");
  const missing = await page.locator('a[href^="#"]').evaluateAll((links) =>
    links.map((a) => a.getAttribute("href")!).filter((href) => !document.getElementById(href.slice(1))));
  expect(missing).toEqual([]);
  const profiles = await page.locator(".players a").evaluateAll((links) => links.map((a) => (a as HTMLAnchorElement).href));
  expect(profiles).toHaveLength(9);
  for (const href of profiles) expect(href).toMatch(/^https:\/\/hps-dart\.hr\//);
});

test("skip works before the 3D module has loaded", async ({ page }) => {
  await page.route(/\/assets\/scene-.*\.js/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1200));
    await route.continue();
  });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Preskoči uvod" }).click();
  await expect(page.locator(".hero")).toHaveAttribute("data-phase", /fallback|complete/);
  await expect(page.locator(".hero")).toHaveAttribute("data-phase", "complete", { timeout: 20000 });
});

test("the shop and the duels are absent from the page, the bundle and direct links", async ({ page, request }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const hash of ["#shop", "#dvoboji"]) {
    await page.goto("/" + hash);
    await expect(page.locator("#shop, #dvoboji, .merch-page, .odds-page")).toHaveCount(0);
  }
  const html = await page.content();
  for (const word of [/merch/i, /dvoboj/i, /prognoz/i, /koeficijent/i, /klađenj/i]) expect(html).not.toMatch(word);
  const image = await request.get("/images/merch/robe-cutout.webp");
  expect(image.headers()["content-type"] || "").not.toContain("image");
});

test("share and install metadata are complete", async ({ page, request }) => {
  await page.goto("/");
  await expect(page).toHaveTitle("Pikado klub Normal, Zagreb");
  for (const file of ["share.jpg", "apple-touch-icon.png", "favicon-48.png", "icon-192.png", "icon-512.png", "favicon.svg"]) {
    const response = await request.get("/" + file);
    expect(response.headers()["content-type"], file).toContain("image/");
  }
  expect((await (await request.get("/site.webmanifest")).json()).icons).toHaveLength(2);
  expect(await (await request.get("/404.html")).text()).toContain("Ova stranica ne postoji");
});

test("on a phone every control outside the map's own credits is at least 44px tall", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const route of ["/", "/#brojac"]) {
    await page.goto(route);
    if (route !== "/") await expect(page.locator(".counter")).toBeVisible();
    const small = await page.locator("a, button, summary, select, input").evaluateAll((elements) =>
      elements.filter((element) => element.checkVisibility() && Math.round(element.getBoundingClientRect().height) < 44)
        .map((element) => element.textContent));
    expect(small, route).toEqual([]);
  }
});

test("Klub holds the plain facts and nothing else", async ({ page }) => {
  await page.goto("/");
  const facts = page.locator("#o-klubu");
  await expect(facts.locator("dt")).toHaveText(["Domaće igralište", "Liga", "Član PSGZ-a"]);
  await expect(facts).toContainText("Zagrebačka 26, Sesvete");
  await expect(facts.getByRole("link")).toHaveCount(2);
  await expect(facts.getByRole("button")).toHaveCount(0);
  for (const width of [390, 768, 1440]) for (const language of ["Hrvatski", "English", "Deutsch"]) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.locator(".header-languages").getByRole("button", { name: language }).click();
    await page.setViewportSize({ width, height: 900 });
    const lefts = await facts.locator("dt + dd").evaluateAll((cells) => cells.map((cell) => Math.round(cell.getBoundingClientRect().left)));
    expect(new Set(lefts).size, `${language} ${width}`).toBe(1);
    expect(await facts.getByRole("link").evaluateAll((links) => links.every((link) => link.getClientRects().length === 1)), `${language} ${width}`).toBe(true);
  }
});

test("the team reads as a line-up: letters never grow on the way down, and wide lines run from edge to edge", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator(".players a")).toHaveCount(9);
  for (const language of ["Hrvatski", "English", "Deutsch"]) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.locator(".header-languages").getByRole("button", { name: language }).click();
    for (const width of [320, 390, 699, 700, 768, 1024, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      const { lines, off, low, sizes, sum } = await page.evaluate(() => {
        const wall = document.querySelector(".wall")!.getBoundingClientRect();
        const items = [...document.querySelectorAll<HTMLElement>(".players a, .wall-sum > *")].map((item) => {
          const text = document.createRange();
          text.selectNodeContents(item);
          const { left, right } = text.getBoundingClientRect();
          // "Normal." hangs out by the empty edge of its N.
          return { top: Math.round(item.getBoundingClientRect().top), left: left - parseFloat(getComputedStyle(item).marginLeft), right, height: item.getBoundingClientRect().height, size: parseFloat(getComputedStyle(item).fontSize), link: item.tagName === "A" };
        });
        // On phones the names are one size: they start at the edge, and the longest of them fills the line.
        const phone = innerWidth < 700, names = items.filter((item) => item.link);
        const longest = Math.max(...names.map((item) => item.right));
        const rows = Map.groupBy(items, (item) => item.top);
        return {
          lines: rows.size,
          off: [...rows.values()].filter((row) => Math.abs(row[0].left - wall.left) > 1
            || Math.abs((phone && row[0].link ? longest : row.at(-1)!.right) - wall.right) > wall.width * 0.005 + 1
            || row.some((item, i) => i > 0 && Math.abs((item.left - row[i - 1].right) / item.size - 0.24) > 0.07)).length,
          low: names.filter((item) => item.height < 43.9).length,
          sizes: names.map((item) => item.size),
          sum: Math.min(...items.filter((item) => !item.link).map((item) => item.size)),
        };
      });
      const phone = width < 700;
      expect({ lines, off, low }, `${language} ${width}`).toEqual({ lines: phone ? 11 : breakLines(squad).length + 1, off: 0, low: 0 });
      expect(sizes, `${language} ${width}`).toEqual([...sizes].sort((a, b) => b - a));
      if (phone) expect(new Set(sizes).size, `${language} ${width}`).toBe(1);
      expect(sum, `${language} ${width}`).toBeGreaterThan(sizes[0] * 1.3);
    }
  }
});

test("players come in the order of legs won, and every possible order makes a line-up", async ({ page }) => {
  const legs = table.legs as Record<string, number[]>;
  const percent = ([won, lost]: number[]) => won / (won + lost) || 0;
  await page.goto("/");
  const slugs = await page.locator(".players a").evaluateAll((links) => links.map((a) => (a as HTMLAnchorElement).pathname.slice(1)));
  expect(slugs).toEqual([...slugs].sort((a, b) => percent(legs[b]) - percent(legs[a]) || legs[b][0] - legs[a][0]));
  expect(Object.keys(legs).sort()).toEqual([...slugs].sort());

  // All 362,880 of them, because nobody looks at the page after the weekly refresh.
  function* orders<T>(names: T[]): Generator<T[]> {
    if (names.length < 2) yield names;
    for (const [i, name] of names.entries()) for (const rest of names.length < 2 ? [] : orders(names.toSpliced(i, 1))) yield [name, ...rest];
  }
  let count = 0, wrong = 0, longest = 0;
  for (const names of orders(squad)) {
    const lines = breakLines(names), widths = lines.map(measure);
    if (lines.flat().some((name, i) => name !== names[i]) || widths.some((width, i) => width < (widths[i - 1] ?? 9.5))) wrong++;
    longest = Math.max(longest, widths.at(-1)!);
    count++;
  }
  expect({ count, wrong }).toEqual({ count: 362_880, wrong: 0 });
  // On the narrowest wide screen that leaves the smallest letters at 18px.
  expect(longest).toBeLessThan(35);
});

test("on the red field no text is thin or small, and both ways to reach us are black buttons", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const contact = page.locator(".contact");
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const weak = await contact.locator("*").evaluateAll((elements) => elements
      .filter((element) => [...element.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent!.trim()))
      .filter((element) => parseFloat(getComputedStyle(element).fontSize) < 18 || Number(getComputedStyle(element).fontWeight) < 600)
      .map((element) => element.textContent));
    expect(weak, String(width)).toEqual([]);
    for (const [name, href] of [["Piši nam za sponzorstvo", /^mailto:pikadonormal@gmail\.com\?subject=/], ["@pikadonormal", /^https:\/\/www\.instagram\.com\/pikadonormal\/$/]] as const) {
      const button = contact.getByRole("link", { name, exact: true });
      await expect(button).toHaveAttribute("href", href);
      await expect(button).toHaveCSS("background-color", "rgb(13, 13, 12)");
      await expect(button).toHaveCSS("color", "rgb(240, 238, 232)");
      expect((await button.boundingBox())!.height, name).toBeGreaterThanOrEqual(55.5);
    }
  }
});
