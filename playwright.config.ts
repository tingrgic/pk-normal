import { defineConfig } from "@playwright/test";
const remote = process.env.QA_BASE_URL;
const preview = (outDir: string, port: number) => ({
  command: `pnpm exec vite preview --outDir ${outDir} --port ${port} --strictPort`,
  port,
  // Never silently test somebody else's build; PW_REUSE=1 opts in while developing.
  reuseExistingServer: process.env.PW_REUSE === "1",
});
/** The sponsors' build behind the real Worker code, with an empty database each time. */
const worker = (port: number, password = "") => ({
  command: `node worker/local.mjs dist-sponsors ${port}`,
  port,
  env: { ADMIN_PASSWORD: password },
  reuseExistingServer: process.env.PW_REUSE === "1",
});
export default defineConfig({
  testDir: "./tests",
  timeout: 30000,
  fullyParallel: false,
  workers: 1,
  use: {
    headless: true,
    launchOptions: {
      executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
      args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
    },
  },
  projects: [
    { name: "site", testIgnore: ["hidden/**", "sponsors/**"], use: { baseURL: remote || "http://localhost:4173" } },
    // Shop and duels are off for visitors; `pnpm build:hidden` keeps them testable.
    { name: "hidden", testMatch: "hidden/**/*.spec.ts", use: { baseURL: "http://localhost:4174" } },
    // The sponsor configurator with its server, as `pnpm build:sponsors` builds it.
    { name: "sponsors", testMatch: "sponsors/**/*.spec.ts", use: { baseURL: "http://localhost:4175" } },
  ],
  webServer: remote ? undefined : [preview("dist", 4173), preview("dist-hidden", 4174), worker(4175, "proba-lozinka"), worker(4176)],
  reporter: [["list"], ["html", { open: "never" }]],
});
