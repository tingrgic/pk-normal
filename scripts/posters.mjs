// Renders the still images from the real scene, plus the share image and icons.
// Run against the development server: pnpm dev, then node scripts/posters.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const base = process.env.QA_BASE_URL || "http://localhost:5173";
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
const converter = await browser.newPage();
const webp = async (png, file, quality, width) => {
  const data = await converter.evaluate(async ([source, quality, width]) => {
    const image = new Image();
    image.src = "data:image/png;base64," + source;
    await image.decode();
    const canvas = Object.assign(document.createElement("canvas"), { width: width || image.width, height: width ? Math.round(image.height * width / image.width) : image.height });
    const context = canvas.getContext("2d");
    context.imageSmoothingQuality = "high";
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/webp", quality).split(",")[1];
  }, [png.toString("base64"), quality, width]);
  writeFileSync(file, Buffer.from(data, "base64"));
  console.log(file, Math.round(data.length * 0.75 / 1024) + " KB");
};

for (const [width, height, suffix] of [[1440, 900, ""], [768, 1024, "-tablet"], [430, 932, "-mobile"]]) {
  const page = await browser.newPage({ viewport: { width, height }, reducedMotion: "no-preference", deviceScaleFactor: 1.5 });
  // Capture hooks live only in this route; they never enter the production build.
  await page.route("**/src/three/scene.ts*", async (route) => {
    const response = await route.fetch();
    const source = await response.text();
    const hooked = source.replace(/onUpdate: render,\s*onComplete: end\s*}\);/, () =>
      `paused: true }); window.__face = () => {
        // Straight on and nearly parallel, to the millimetre grid of src/components/Board.tsx.
        dart.visible = false;
        renderer.setPixelRatio(1); renderer.setSize(1200, 1200, false);
        camera.position.set(0, 0, 60); camera.lookAt(0, 0, 0);
        camera.aspect = 1; camera.fov = 2 * Math.atan(230 * 2.8 / 225.5 / 60) * 180 / Math.PI;
        camera.updateProjectionMatrix(); renderer.render(scene, camera);
        return canvas.toDataURL("image/png").split(",")[1];
      };
      window.__pose = (done) => { if (done) end(); else { timeline.time(0); render(); } };`);
    if (hooked === source) throw new Error("scene.ts changed: update the capture hook");
    await route.fulfill({ response, body: hooked });
  });
  await page.goto(base);
  await page.waitForFunction(() => window.__pose);
  // The frame's real height on this screen, before the rest of the page is taken away.
  const frame = await page.locator(".scene-frame").boundingBox();
  await page.addStyleTag({ content: `
    body, .hero { background: transparent !important; }
    .hero-stage { overflow: visible !important; }
    .hero > :not(.hero-stage), .hero-stage > :not(.scene-frame), .scene-frame picture, .header, main ~ *, .hero ~ * { display: none !important; }
    .scene-frame { position: fixed !important; inset: 0 auto auto 0 !important; width: 100vw; height: ${frame.height}px !important; transform: none !important; }
    .scene-frame canvas { visibility: visible !important; }` });
  // The dart comes in from the right, so the opening takes in the whole frame; the board needs only the screen.
  for (const [name, done, wide] of [["opening", false, Math.round(frame.width)], ["poster", true, width]]) {
    await page.setViewportSize({ width: wide, height: Math.ceil(frame.height) });
    await page.waitForTimeout(500);
    await page.evaluate((done) => window.__pose(done), done);
    const png = await page.screenshot({ omitBackground: true });
    await webp(png, `public/hero-${name}${suffix}.webp`, name === "poster" ? 0.7 : 0.84);
  }
  if (!suffix) {
    const face = Buffer.from(await page.evaluate(() => window.__face()), "base64");
    await webp(face, "public/board.webp", 0.72);
    await webp(face, "public/board-700.webp", 0.72, 700);
  }
  await page.close();
}

const font = readFileSync("src/fonts/barlow-condensed-700.woff2").toString("base64");
const board = readFileSync("public/hero-poster.webp").toString("base64");
const share = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await share.setContent(`<style>
  @font-face { font-family: B; src: url(data:font/woff2;base64,${font}); font-weight: 700; }
  body { margin: 0; width: 1200px; height: 630px; overflow: hidden; position: relative; background: #0d0d0c; color: #f0eee8; font: 700 40px/1 B; }
  h1 { position: absolute; left: 52px; top: 40px; margin: 0; font-size: 300px; line-height: .8; letter-spacing: -.015em; }
  h1 i { position: absolute; left: 862px; bottom: 0; width: 62px; height: 62px; border-radius: 50%; background: #ed382b; }
  img { position: absolute; height: 660px; left: 340px; top: 34px; }
  p { position: absolute; left: 60px; bottom: 56px; margin: 0; font-size: 64px; }
</style><h1>NORMAL<i></i></h1><img src="data:image/webp;base64,${board}"><p>Pikado klub iz Zagreba</p>`);
await share.evaluate(() => document.fonts.ready);
await share.screenshot({ path: "public/share.jpg", type: "jpeg", quality: 86 });

const mark = readFileSync("public/favicon.svg", "utf8");
for (const [file, size, art] of [
  ["favicon-48.png", 48, mark],
  // Home-screen icons are masked by the system, so these run to the edge.
  ["apple-touch-icon.png", 180, mark.replace(' rx="7"', "")],
  ["icon-192.png", 192, mark.replace(' rx="7"', "")],
  ["icon-512.png", 512, mark.replace(' rx="7"', "")],
]) {
  await share.setViewportSize({ width: size, height: size });
  await share.setContent(`<style>body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${art}`);
  await share.screenshot({ path: "public/" + file, omitBackground: true });
}
await browser.close();
