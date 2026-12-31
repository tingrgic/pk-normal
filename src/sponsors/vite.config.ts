import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { define } from "../../scripts/flags.mjs";

/**
 * Builds of their own, so the files of the home page stay exactly as they are: `--mode site` adds /sponzori/ to the
 * public site, `--mode privacy` adds /privatnost/, `--mode server` makes /ponude/, the club's list, for the server that holds the offers.
 */
const root = import.meta.dirname + "/site";
const top = import.meta.dirname + "/../..";
export default defineConfig(({ mode }) => {
  const server = mode === "server", name = server ? "ponude" : mode === "privacy" ? "privatnost" : "sponzori";
  return {
    root,
    mode: "production",
    base: (!server && process.env.SITE_BASE) || "/",
    publicDir: top + "/public",
    define,
    plugins: [react()],
    build: {
      outDir: top + "/" + (server ? "dist-server" : process.env.OUT_DIR || "dist"),
      emptyOutDir: false,
      copyPublicDir: false,
      assetsDir: name + "/assets",
      rolldownOptions: { input: { [name]: `${root}/${name}/index.html` } },
    },
    server: { port: 5199, strictPort: true, fs: { allow: [top] } },
  };
});
