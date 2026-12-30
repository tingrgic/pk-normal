import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { define, flags } from "./scripts/flags.mjs";

/** Stops the build if a switched-off feature is pulled in from anywhere, even by accident. */
const keepHidden = {
  name: "keep-hidden",
  moduleParsed({ id }: { id: string }) {
    const path = id.replaceAll("\\", "/");
    if (path.includes("/src/sponsors/")) throw new Error("The sponsors' page has a build of its own; the home page must not import from it");
    const part = path.split("/src/hidden/")[1];
    const off = part && (part.startsWith("shop/") ? !flags.shop : part.startsWith("odds/") ? !flags.duels : !flags.shop && !flags.duels);
    if (off) throw new Error(`src/hidden/${part} is switched off but something public imports it`);
  },
};
export default defineConfig(({ mode }) => ({
  base: loadEnv(mode, process.cwd(), "").SITE_BASE || "/",
  define,
  plugins: [react(), keepHidden],
  build: {
    outDir: process.env.OUT_DIR || "dist",
  },
  server: { port: 5173, strictPort: true },
}));
