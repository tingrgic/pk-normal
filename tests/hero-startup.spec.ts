import { test, expect } from "@playwright/test";

test("slow scene loading shows the opening image and early skip cannot restart the flight", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  await page.route(/\/assets\/scene-.*\.js/, async (route) => {
    await gate;
    await route.continue();
  });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.locator(".hero")).toHaveAttribute("data-phase", "loading");
  await expect(page.locator(".scene-opening")).toBeVisible();
  await expect.poll(() => page.locator(".scene-opening img").evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
  await page.screenshot({ path: "test-results/hero-loading-desktop.png" });
  await page.getByRole("button", { name: "Preskoči uvod" }).click();
  await expect(page.locator(".scene-poster")).toBeVisible();
  await expect(page.locator(".hero-lead")).toHaveCSS("opacity", "1");
  const phases: string[] = [];
  await page.exposeFunction("recordHeroPhase", (phase: string) => phases.push(phase));
  await page.evaluate(() => {
    const hero = document.querySelector(".hero")!;
    new MutationObserver(() => (window as any).recordHeroPhase(hero.getAttribute("data-phase")))
      .observe(hero, { attributes: true, attributeFilter: ["data-phase"] });
  });
  release();
  await expect(page.locator(".hero")).toHaveAttribute("data-phase", "complete", { timeout: 15000 });
  expect(phases).not.toContain("side");
});

test("desktop startup loads reflections in parallel and reaches the first frame promptly", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() => {
    new MutationObserver(() => {
      if (document.querySelector('.hero[data-phase="side"]') && !performance.getEntriesByName("hero-first-frame").length) {
        performance.mark("hero-first-frame");
      }
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ["data-phase"] });
  });
  await page.goto("/");
  await expect(page.locator(".hero")).toHaveAttribute("data-phase", "complete", { timeout: 15000 });
  const timing = await page.evaluate(() => {
    const resources = performance.getEntriesByType("resource") as PerformanceResourceTiming[];
    const scene = resources.find((entry) => /\/assets\/scene-.*\.js/.test(entry.name))!;
    const reflections = resources.filter((entry) => entry.name.endsWith("/studio-reflections.webp"));
    return {
      firstFrameMs: Math.round(performance.getEntriesByName("hero-first-frame")[0].startTime),
      sceneStartMs: Math.round(scene.startTime),
      reflectionStartMs: Math.round(reflections[0].startTime),
      reflectionRequests: reflections.length,
      mapRequested: resources.some((entry) => /VenueMap-|maplibre/.test(entry.name)),
    };
  });
  console.log("Hero startup (local software-rendered Chromium):", timing);
  expect(timing.firstFrameMs).toBeLessThan(6000);
  expect(timing.reflectionStartMs).toBeLessThanOrEqual(timing.sceneStartMs + 50);
  expect(timing.reflectionRequests).toBe(1);
  expect(timing.mapRequested).toBe(false);
});

test("reduced motion and direct tool routes do not request the cinema", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator(".scene-poster")).toBeVisible();
  await expect(page.locator(".scene-opening")).toBeHidden();
  expect(requests.some((url) => /\/assets\/scene-|studio-reflections/.test(url))).toBe(false);
  await page.goto("about:blank");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  requests.length = 0;
  await page.goto("/#brojac");
  await expect(page.locator(".counter")).toBeVisible();
  expect(requests.some((url) => /\/assets\/scene-|studio-reflections/.test(url))).toBe(false);
  await page.goto("/");
  await expect(page.locator(".hero")).toHaveAttribute("data-phase", "complete", { timeout: 15000 });
  expect(requests.some((url) => /\/assets\/scene-/.test(url))).toBe(true);
});

test("missing reflections still allow the flight and context loss preserves the final poster", async ({ page }) => {
  await page.route("**/studio-reflections.webp", (route) => route.abort());
  await page.goto("/");
  await expect(page.locator(".hero")).toHaveAttribute("data-phase", "complete", { timeout: 15000 });
  await page.locator(".scene-frame canvas").evaluate((canvas: HTMLCanvasElement) => {
    const extension = canvas.getContext("webgl2")!.getExtension("WEBGL_lose_context")!;
    (window as any).__contextExtension = extension;
    extension.loseContext();
  });
  await expect(page.locator(".hero")).toHaveAttribute("data-phase", "fallback");
  await expect(page.locator(".scene-poster")).toBeVisible();
  await expect(page.locator(".scene-frame canvas")).toBeHidden();
  // Nothing is left to replay, and going back to the top must not swap the still for a dead canvas.
  await expect(page.locator(".throw-again")).toHaveCount(0);
  await page.locator(".header > .wordmark").click();
  await expect(page.locator(".hero")).toHaveAttribute("data-phase", "fallback");
  await expect(page.locator(".scene-poster")).toBeVisible();
  await page.locator(".scene-frame canvas").evaluate((canvas: HTMLCanvasElement) => new Promise<void>((resolve) => {
    canvas.addEventListener("webglcontextrestored", () => resolve(), { once: true });
    (window as any).__contextExtension.restoreContext();
  }));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".hero")).toHaveAttribute("data-phase", "complete");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(page.locator(".hero")).toHaveAttribute("data-static", "false");
  await expect(page.locator(".hero")).toHaveAttribute("data-phase", "complete", { timeout: 15000 });
  await expect(page.locator(".scene-frame canvas")).toBeVisible();
});

test("a screen that turns while the board is scrolled away does not leave an empty frame", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.locator(".hero")).toHaveAttribute("data-phase", "complete", { timeout: 15000 });
  await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: "instant" }));
  await page.waitForTimeout(300);
  // Count drawing on the canvas while it is off screen: the resize must repaint it there and then.
  await page.evaluate(() => {
    const gl = document.querySelector<HTMLCanvasElement>(".scene-frame canvas")!.getContext("webgl2")!;
    const draw = gl.drawElements.bind(gl);
    document.body.dataset.draws = "0";
    gl.drawElements = (...args) => { document.body.dataset.draws = String(Number(document.body.dataset.draws) + 1); draw(...args); };
  });
  await page.setViewportSize({ width: 844, height: 390 });
  await expect.poll(() => page.evaluate(() => scrollY > innerHeight * 2 && Number(document.body.dataset.draws))).toBeGreaterThan(0);
});

for (const [width, height] of [[768, 1024], [820, 1180], [834, 1194], [1024, 1366]]) {
  test(`tablet ${width}x${height}: the whole rim of the board stays on screen after the throw`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await expect(page.locator(".hero")).toHaveAttribute("data-phase", "complete", { timeout: 15000 });
    const stage = (await page.locator(".hero-stage").boundingBox())!;
    const strip = await page.screenshot({ clip: { x: width - 6, y: stage.y + stage.height * 0.35, width: 6, height: stage.height * 0.5 } });
    const colours = await page.evaluate(async (data) => {
      const image = new Image();
      image.src = "data:image/png;base64," + data;
      await image.decode();
      const context = Object.assign(document.createElement("canvas"), { width: image.width, height: image.height }).getContext("2d")!;
      context.drawImage(image, 0, 0);
      const pixels = context.getImageData(0, 0, image.width, image.height).data;
      let lightest = 0;
      for (let i = 0; i < pixels.length; i += 4) lightest = Math.max(lightest, pixels[i], pixels[i + 1], pixels[i + 2]);
      return lightest;
    }, strip.toString("base64"));
    // The page is #0d0d0c; the metal rim is lighter.
    expect(colours).toBeLessThan(24);
  });
}

test("the throw comes first: it needs nothing from the rest of the site and the rest waits for it", async ({ page }) => {
  const order: string[] = [];
  page.on("request", (request) => order.push(request.url().split("/").pop()!));
  await page.route(/\/assets\/main-.*\.js/, (route) => route.abort());
  await page.goto("/");
  await expect(page.locator(".hero")).toHaveAttribute("data-phase", "complete", { timeout: 15000 });
  await expect(page.locator(".scene-frame canvas")).toBeVisible();
  const at = (pattern: RegExp) => order.findIndex((name) => pattern.test(name));
  expect(at(/^scene-/)).toBeGreaterThanOrEqual(0);
  expect(at(/^scene-/)).toBeLessThan(at(/^main-/));
  expect(order.filter((name) => /^(?:board|hero-poster|moods|maplibre|catalog)/.test(name))).toEqual([]);
});

test("a button pressed in mid-flight works as soon as the page can answer", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.locator(".hero")).toHaveAttribute("data-phase", /side|orbit|follow/, { timeout: 15000 });
  await page.getByRole("button", { name: "Izbornik" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  // Taking the running scene over must not start the throw again.
  await expect(page.locator(".hero")).not.toHaveAttribute("data-phase", "loading");
  await expect(page.locator(".hero")).toHaveAttribute("data-phase", "complete", { timeout: 15000 });
});
