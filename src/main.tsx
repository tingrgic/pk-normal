import React from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import "@fontsource/barlow-condensed/latin-700.css";
import "@fontsource/barlow-condensed/latin-ext-700.css";
import "@fontsource/barlow/latin-400.css";
import "@fontsource/barlow/latin-ext-400.css";
import "@fontsource/barlow/latin-600.css";
import "@fontsource/barlow/latin-ext-600.css";
import "./styles/main.css";
import "./styles/hero.css";
import "./lib/feel/feel.css";
import Root from "./Root";
import { prepareHero } from "./sections/heroCinema";

prepareHero();
// iOS Safari applies :active only on pages that listen for touches.
document.addEventListener("touchstart", () => {}, { passive: true });

const root = document.getElementById("root")!;
const built = Number(root.dataset.built) || Date.now();
const app = (
  <React.StrictMode>
    <Root now={built} />
  </React.StrictMode>
);
if (root.hasChildNodes()) hydrateRoot(root, app);
else createRoot(root).render(app);
