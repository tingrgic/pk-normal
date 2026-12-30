import { defineConfig } from "@playwright/test";
const remote = process.env.QA_BASE_URL;
const preview = (outDir: string, port: number) => ({
  command: `pnpm exec vite preview --outDir ${outDir} --port ${port} --strictPort --bypass-lock`,
  port,
  // Never silently test somebody else's build; PW_REUSE=1 opts in while developing.
  reuseExistingServer: process.env.PW_REUSE === "1",
});
/** The sponsors' server on this computer, with an empty database each time. */
const worker = (port: number, password = "") => ({
  command: `node worker/local.mjs dist-server ${port}`,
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
    // Shop and duels are off for visitors, the sponsors are off here; `pnpm build:hidden` keeps them testable.
    { name: "hidden", testMatch: "hidden/**/*.spec.ts", use: { baseURL: "http://localhost:4174" } },
    // The public page of the sponsors, talking to the server from `pnpm build:server` on this computer.
    { name: "sponsors", testMatch: "sponsors/**/*.spec.ts", use: { baseURL: "http://localhost:4173" } },
  ],
  webServer: remote ? undefined : [preview("dist", 4173), preview("dist-hidden", 4174), worker(4175, "tri plave cigle na polici"), worker(4176), worker(4177, "PikadoNormal2026")],
  reporter: [["list"], ["html", { open: "never" }]],
});
