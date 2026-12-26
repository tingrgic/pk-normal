import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { define } from "./scripts/flags.mjs";
export default defineConfig(({ mode }) => ({
  base: loadEnv(mode, process.cwd(), "").SITE_BASE || "/",
  define,
  plugins: [react()],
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
