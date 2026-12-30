/** Photographs the finished shirt from four sides for browsers without WebGL. Usage: node scripts/jersey/views.mjs */
import { createServer } from "vite";
import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
process.env.SHOW_SPONSORS = "1";
const folder = "src/hidden/sponsors/jersey/views";
mkdirSync(folder, { recursive: true });
const server = await createServer({ configFile: "src/hidden/sponsors/vite.config.ts", server: { port: 5198 }, logLevel: "error" });
await server.listen();
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE, args: ["--no-sandbox", "--enable-unsafe-swiftshader"] });
try {
  const page = await browser.newPage();
  await page.goto("http://localhost:5198/favicon.svg");
  await page.goto("http://localhost:5198/@vite/client").catch(() => {});
  await page.setContent('<div id="host" style="width:450px;height:500px"></div>');
  const shots = await page.evaluate(async ({ root }) => {
    const { createJersey } = await import(/* @vite-ignore */ root + "/src/hidden/sponsors/jersey/scene.ts");
    const { createArt } = await import(/* @vite-ignore */ root + "/src/hidden/sponsors/jersey/art.ts");
    const jersey = await createJersey(document.getElementById("host"), createArt(), { reduced: () => true, onPick() {}, onLost() {} });
    const result = { size: [900, 1000] };
    for (const view of ["front", "back", "left", "right"]) {
      result[view] = { picture: jersey.still(view, 900, 1000).toDataURL("image/webp", 0.86), quads: jersey.corners(view, 900, 1000) };
    }
    return result;
  }, { root: "http://localhost:5198/@fs" + process.cwd() });
  const places = { size: shots.size };
  for (const view of ["front", "back", "left", "right"]) {
    writeFileSync(`${folder}/${view}.webp`, Buffer.from(shots[view].picture.split(",")[1], "base64"));
    places[view] = shots[view].quads;
  }
  writeFileSync(folder + "/views.json", JSON.stringify(places, null, 1) + "\n");
  console.log(places);
} finally {
  await browser.close();
  await server.close();
}
