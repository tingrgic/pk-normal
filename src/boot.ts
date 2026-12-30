import "./styles/fonts.css";
import "./styles/main.css";
import "./styles/hero.css";
import "./lib/feel/feel.css";
import { isClubPage, sceneArrived, throwEarly } from "./sections/heroCinema";
import { isLanguage, LANGUAGE_KEY } from "./i18n/choice";
import { late } from "./lib/late";

// The board and the dart come first. This small script starts them on the served page; the rest
// of the site is already readable and becomes interactive when the flight ends or at a touch.
let started = false;
let pending: HTMLElement | null = null;
const signals = ["pointerdown", "keydown", "scroll", "hashchange", "focusin"] as const;
function start() {
  if (started) return;
  started = true;
  for (const signal of signals) removeEventListener(signal, start);
  late("main", () => import("./main")).then(({ mount }) => mount(release), release);
}
/** From here on the page answers by itself, first of all to what was pressed while it could not. */
function release() {
  removeEventListener("click", keep, true);
  if (__SHOW_SPONSORS__) document.documentElement.dataset.mounted = "";
  pending?.click();
  pending = null;
}
/** A button (or the way back to the top) pressed before React is ready is pressed again once it is. */
function keep(event: MouseEvent) {
  const button = (event.target as Element).closest<HTMLElement>('button, a[href="#pocetak"]');
  if (!button) return;
  event.preventDefault();
  pending = button;
  start();
}
// iOS Safari applies :active only on pages that listen for touches.
document.addEventListener("touchstart", () => {}, { passive: true });

let translated = false;
try {
  const saved = localStorage.getItem(LANGUAGE_KEY);
  translated = isLanguage(saved) && saved !== "hr";
} catch { /* Croatian, as served. */ }

const hero = document.querySelector<HTMLElement>(".hero");
if (!hero || !isClubPage() || translated || matchMedia("(prefers-reduced-motion: reduce)").matches) start();
else {
  addEventListener("click", keep, true);
  for (const signal of signals) addEventListener(signal, start, { passive: true });
  const early = throwEarly((phase) => {
    hero.dataset.phase = phase;
    hero.dataset.static = String(phase === "fallback");
    if (phase === "complete" || phase === "fallback") start();
  });
  if (early) {
    // The line is free once the scene is in: fetch the rest of the site, but do not run it yet.
    early.ready.then(() => {
      const href = document.getElementById("root")!.dataset.site;
      if (href) document.head.append(Object.assign(document.createElement("link"), { rel: "preload", as: "script", crossOrigin: "anonymous", href }));
    }, start);
  } else start();
  // On a slow line the page need not wait for a scene that is still on its way.
  setTimeout(() => { if (!sceneArrived()) start(); }, 2500);
}
