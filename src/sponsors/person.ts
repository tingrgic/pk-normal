import { turnstileKey } from "../data/sponsor-server";
import { SendProblem } from "./send";

type Turnstile = {
  render: (box: HTMLElement, options: Record<string, unknown>) => string | undefined;
  remove: (id: string) => void;
};
declare global { interface Window { turnstile?: Turnstile } }

let script: Promise<Turnstile> | undefined;
/** Cloudflare's script is fetched only when somebody sends an offer, never for looking around. */
function load() {
  script ??= new Promise<Turnstile>((resolve, reject) => {
    const tag = document.createElement("script");
    tag.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    tag.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new SendProblem("check")));
    tag.onerror = () => reject(new SendProblem("check"));
    setTimeout(() => reject(new SendProblem("check")), 20_000);
    document.head.append(tag);
  });
  // A blocked or lost script may come through on the next try.
  script.catch(() => { script = undefined; });
  return script;
}

/**
 * Proof for the server that a person is sending, good for one try. Most people see nothing; the rest are asked to tick
 * a box, and `onAsk` says that it is there.
 */
export async function askPerson(box: HTMLElement, language: string, onAsk: () => void): Promise<string> {
  const turnstile = await load();
  let id: string | undefined, late = 0;
  const wait = (time: number, stop: () => void) => { clearTimeout(late); late = window.setTimeout(stop, time); };
  try {
    return await new Promise<string>((resolve, reject) => {
      const stop = () => reject(new SendProblem("check"));
      wait(30_000, stop);
      id = turnstile.render(box, {
        sitekey: turnstileKey, action: "offer", language, theme: "dark", size: "flexible", appearance: "interaction-only", retry: "never", "refresh-expired": "never", "refresh-timeout": "never", "response-field": false,
        callback: resolve,
        "before-interactive-callback": () => { wait(180_000, stop); onAsk(); },
        "error-callback": (code: unknown) => { console.warn("Turnstile", code); stop(); return true; },
        "expired-callback": stop, "timeout-callback": stop, "unsupported-callback": stop,
      });
    });
  } finally {
    clearTimeout(late);
    if (id) turnstile.remove(id);
  }
}
