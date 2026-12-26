import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { define, flags } from "./scripts/flags.mjs";

/** Stops the build if a switched-off feature is pulled in from anywhere, even by accident. */
const keepHidden = {
  name: "keep-hidden",
  moduleParsed({ id }: { id: string }) {
    const part = id.replaceAll("\\", "/").split("/src/hidden/")[1];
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
    rollupOptions: {
      output: {
        // Three.js, with the GSAP timeline that only the scene uses, loads after the page.
        manualChunks: (id) => id.includes("/three/") ? "three" : undefined,
      },
    },
  },
  server: { port: 5173, strictPort: true },
}));
