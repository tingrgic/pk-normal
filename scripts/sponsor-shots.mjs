/**
 * Photographs the four places on the club's page, empty, for the offer and its PDF. Run after a change to the look of
 * the page: `pnpm build:sponsors && node scripts/sponsor-shots.mjs`, then build again.
 */
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";
const folder = "src/hidden/sponsors/web";
mkdirSync(folder, { recursive: true });
const homes = { matches: [".matches-lists > div:first-child", "margin-top:40px;padding-top:20px;border-top:1px solid #12120f3d", "#12120f"], scorer: [".scorer-intro > div:first-child", "margin-top:40px", "#b0aea6"], contact: [".contact-grid > div:first-child", "margin-top:48px", "#12120f"], footer: [".footer", "grid-column:1/-1;padding-top:24px;border-top:1px solid #3a3934", "#b0aea6"] };
const server = spawn(process.execPath, ["worker/local.mjs", "dist-sponsors", "4197"], { stdio: ["ignore", "pipe", "inherit"] });
await new Promise((resolve) => server.stdout.once("data", resolve));
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE, args: ["--no-sandbox"] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
  const encoder = await browser.newPage();
  await page.goto("http://localhost:4197/");
  await page.waitForSelector("html[data-mounted]", { timeout: 10_000 });
  await page.evaluate(() => document.fonts.ready);
  const shots = {};
  for (const [place, [inside, style, colour]] of Object.entries(homes)) {
    const slot = await page.evaluate(([inside, style, colour]) => {
      const box = document.createElement("div");
      box.setAttribute("style", style);
      box.innerHTML = `<p style="margin:0 0 12px;font-weight:600;font-size:1rem;color:${colour}">Uz podršku</p><div data-slot style="width:260px;height:84px"></div>`;
      document.querySelector(inside).append(box);
      box.scrollIntoView({ block: "center" });
      const { x, y, width, height } = box.querySelector("[data-slot]").getBoundingClientRect();
      return [x, y, width, height];
    }, [inside, style, colour]);
    await page.waitForTimeout(400);
    // The width of the page and enough above and below to see where on it we are.
    const top = Math.max(0, Math.min(900 - 640, slot[1] - 400));
    const png = await page.screenshot({ clip: { x: 0, y: top, width: 1280, height: 640 } });
    const webp = await encoder.evaluate(async (data) => {
      const image = new Image(); image.src = "data:image/png;base64," + data; await image.decode();
      const canvas = document.createElement("canvas"); canvas.width = image.width; canvas.height = image.height;
      canvas.getContext("2d").drawImage(image, 0, 0);
      return canvas.toDataURL("image/webp", 0.8).split(",")[1];
    }, png.toString("base64"));
    writeFileSync(`${folder}/${place}.webp`, Buffer.from(webp, "base64"));
    shots[place] = [slot[0], slot[1] - top, slot[2], slot[3]].map(Math.round);
  }
  writeFileSync(folder + "/shots.json", JSON.stringify(shots, null, 1) + "\n");
  console.log(shots);
} finally {
  await browser.close();
  server.kill();
}
