import { test, expect, type Page } from "@playwright/test";

// Some browsers darken pages by force. This is Chromium's own way of doing it, the one behind "darken websites".
test.use({
  launchOptions: {
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
    args: ["--no-sandbox", "--blink-settings=forceDarkModeEnabled=true"],
  },
});
const black = "13,13,12", white = "240,238,232", red = "237,56,43", sisal = "230,223,205", ink = "18,18,15";

/** What fills most of an element, its usual dark and its usual light colour, and how much of it is light. */
async function look(page: Page, selector: string) {
  const picture = await page.locator(selector).first().screenshot();
  return page.evaluate(async (data) => {
    const image = new Image();
    image.src = "data:image/png;base64," + data;
    await image.decode();
    const context = Object.assign(document.createElement("canvas"), { width: image.width, height: image.height }).getContext("2d")!;
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, image.width, image.height).data;
    const every = new Map<string, number>(), dark = new Map<string, number>(), light = new Map<string, number>();
    const add = (to: Map<string, number>, colour: string) => to.set(colour, (to.get(colour) ?? 0) + 1);
    const most = (of: Map<string, number>) => [...of].sort((a, b) => b[1] - a[1])[0]?.[0];
    let lit = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      const colour = pixels.slice(i, i + 3).join(), sum = pixels[i] + pixels[i + 1] + pixels[i + 2];
      add(every, colour);
      if (sum < 120) add(dark, colour);
      if (sum > 600) { add(light, colour); lit++; }
    }
    return { ground: most(every), dark: most(dark), light: most(light), lit };
  }, picture.toString("base64"));
}
/** White as this browser paints it on a page that says nothing about colours. */
const whitePaper = (page: Page) => page.evaluate(() => {
  const paper = document.createElement("div");
  paper.style.cssText = "display:none; color-scheme:light; background-color:canvas";
  document.body.append(paper);
  const colour = getComputedStyle(paper).backgroundColor;
  paper.remove();
  return colour;
});

for (const colorScheme of ["dark", "light"] as const) {
  test(`every field keeps its own colours when the browser darkens pages (system: ${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce", colorScheme });
    await page.goto("/");
    await expect(page.locator(".hero")).toHaveAttribute("data-phase", "complete");
    expect(await whitePaper(page), "this browser no longer darkens pages: the test proves nothing").not.toBe("rgb(255, 255, 255)");
    for (const [selector, ground, text] of [
      [".next-teams", red, ink], [".mood-stage", black, white], [".matches .section-head", sisal, ink],
      [".wall", white, ink], [".club dl", black, white], [".contact h2", red, ink], [".contact .button", black, white],
    ]) {
      const seen = await look(page, selector);
      expect(seen.ground, selector).toBe(ground);
      expect(text === ink ? seen.dark : seen.light, selector).toBe(text);
    }
    await page.goto("/404.html");
    expect(await look(page, "h1")).toMatchObject({ ground: red, dark: ink });
  });
}

test("where the browser repaints the page all the same, the big word stays clean", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "light" });
  await page.goto("/");
  const before = await look(page, ".mood-stage");
  // Take back what the page asks for, as if the browser did not care.
  await page.evaluate(() => document.querySelector('meta[name="color-scheme"]')!.remove());
  await page.addStyleTag({ content: ":root, .matches { color-scheme: light !important; }" });
  expect((await look(page, ".matches .section-head")).ground).not.toBe(sisal);
  const after = await look(page, ".mood-stage");
  // A dark edge turned white would make the letters a third fatter.
  expect(after.lit / before.lit).toBeGreaterThan(0.97);
  expect(after.lit / before.lit).toBeLessThan(1.03);
});

test("both pages tell Dark Reader to leave them alone", async ({ request }) => {
  for (const path of ["/", "/404.html"]) {
    const head = (await (await request.get(path)).text()).split("</head>")[0];
    expect(head, path).toContain('<meta name="darkreader-lock"');
    expect(head, path).toContain('<meta name="color-scheme" content="dark"');
  }
});
