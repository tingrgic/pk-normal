import type { Cinema, CinemaPhase } from "../three/scene";

const tools = ["#brojac", "#karta", ...(__SHOW_DUELS__ ? ["#dvoboji"] : []), ...(__SHOW_SHOP__ ? ["#shop"] : [])];
export function isClubPage() {
  // Shown inside the sponsors' page the site stands still.
  if (__SHOW_SPONSORS__ && window.name === "pk-normal-okvir") return false;
  return !tools.includes(location.hash);
}

let modulePromise: Promise<typeof import("../three/scene")> | undefined;
let arrived = false;
/** The scene's code is here, so from now on the main thread belongs to the throw. */
export const sceneArrived = () => arrived;
function loadCinema() {
  return (modulePromise ??= import("../three/scene").then(
    (module) => {
      arrived = true;
      return module;
    },
    (error) => {
      modulePromise = undefined;
      throw error;
    },
  ));
}

export type Throw = {
  cinema: Cinema | null;
  phase: CinemaPhase;
  onPhase: (phase: CinemaPhase) => void;
  /** Settles when the scene exists; the flight starts by itself soon after. */
  ready: Promise<void>;
};
export function beginThrow(canvas: HTMLCanvasElement, onPhase: (phase: CinemaPhase) => void): Throw {
  const started: Throw = {
    cinema: null,
    phase: "loading",
    onPhase,
    ready: loadCinema().then(({ createCinema }) => {
      started.cinema = createCinema(canvas, false, (phase) => {
        started.phase = phase;
        started.onPhase(phase);
      }, () => {});
    }),
  };
  return started;
}

let early: Throw | undefined;
/** Throws the dart on the served page, before React has arrived. The hero takes it over later. */
export function throwEarly(onPhase: (phase: CinemaPhase) => void) {
  const canvas = document.querySelector<HTMLCanvasElement>(".scene-frame canvas");
  if (!canvas) return;
  early = beginThrow(canvas, onPhase);
  return early;
}
export function takeOver() {
  const started = early;
  early = undefined;
  return started;
}
