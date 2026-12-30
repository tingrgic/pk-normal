import { useEffect, useRef, useState, type RefObject } from "react";
import type { ShirtSpot } from "../../data/sponsor-places";
import { useLanguage } from "../../i18n/Language";
import { flatPick, flatShirt, sideOf } from "./jersey/flat";
import { createArt, paint, spotNames, type Art } from "./jersey/art";
import type { Jersey, View } from "./jersey/scene";
import type { Sign } from "./logo";
import type { Draft } from "./store";

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const views: [View, string][] = [["front", "Sprijeda"], ["back", "Straga"], ["left", "Lijevo"], ["right", "Desno"]];

/** What the offer needs from the shirt. */
export type Camera = { still: (view: View, width: number, height: number) => Promise<HTMLCanvasElement> };
type Props = {
  shirt: Draft["shirt"]; sign: Sign; chosen: ShirtSpot | null; hidden: boolean;
  onPick: (spot: ShirtSpot) => void; onWhole: () => void; camera: RefObject<Camera | null>;
};

export default function Stage({ shirt, sign, chosen, hidden, onPick, onWhole, camera }: Props) {
  const { t } = useLanguage();
  // Pictures may be asked for before the shirt is here.
  const [arrival] = useState(() => { let open = () => {}; return { here: new Promise<void>((resolve) => { open = resolve; }), open: () => open() }; });
  const host = useRef<HTMLDivElement>(null);
  const jersey = useRef<Jersey | null>(null);
  const [art] = useState<Art>(createArt);
  const [state, setState] = useState<"loading" | "ready" | "flat">("loading");
  const [view, setView] = useState<View>("front");
  const now = useRef({ shirt, sign, chosen, onPick });
  now.current = { shirt, sign, chosen, onPick };

  useEffect(() => {
    let left = false;
    const start = async () => {
      const { createJersey } = await import("./jersey/scene");
      if (left) return;
      const made = await createJersey(host.current!, art, {
        reduced: calm,
        onPick: (spot) => now.current.onPick(spot),
        onLost: () => { if (!left) setState("flat"); },
      });
      if (left) return made.dispose();
      jersey.current = made;
      if (now.current.chosen) made.focus(now.current.chosen);
      setState("ready");
    };
    start().catch((error: unknown) => { console.warn(error); if (!left) setState("flat"); });
    return () => { left = true; jersey.current?.dispose(); jersey.current = null; };
  }, [art]);

  const flat = useRef<HTMLCanvasElement>(null);
  const [faces, setFaces] = useState(0);
  useEffect(() => { void document.fonts.load("700 40px 'Barlow Condensed'", "Ltč").then(() => setFaces(1), () => {}); }, []);
  useEffect(() => {
    for (const name of spotNames) {
      paint(art[name], shirt[name], sign, chosen === name, false);
      jersey.current?.refresh(name);
    }
  }, [art, shirt, sign, chosen, state, faces]);

  // ---- without WebGL
  useEffect(() => {
    if (state !== "flat" || hidden) return;
    let left = false;
    const show = async () => {
      const box = flat.current!.getBoundingClientRect(), ratio = Math.min(2, devicePixelRatio);
      const picture = await flatShirt(view, art, Math.round(box.width * ratio), Math.round(box.height * ratio));
      if (left || !flat.current) return;
      flat.current.width = picture.width; flat.current.height = picture.height;
      flat.current.getContext("2d")!.drawImage(picture, 0, 0);
    };
    const sizes = new ResizeObserver(() => void show().catch(() => {}));
    sizes.observe(flat.current!);
    return () => { left = true; sizes.disconnect(); };
  }, [state, view, hidden, art, shirt, sign, chosen, faces]);

  useEffect(() => {
    if (!chosen) return;
    setView(sideOf[chosen]);
    jersey.current?.focus(chosen);
  }, [chosen]);

  const mode = useRef(state);
  mode.current = state;
  useEffect(() => { if (state !== "loading") arrival.open(); }, [state, arrival]);
  useEffect(() => {
    camera.current = {
      async still(side, width, height) {
        await arrival.here;
        const { shirt, sign, chosen } = now.current;
        for (const name of spotNames) { paint(art[name], shirt[name], sign, false, true); jersey.current?.refresh(name); }
        try {
          return mode.current === "ready" && jersey.current ? jersey.current.still(side, width, height) : await flatShirt(side, art, width, height);
        } finally {
          for (const name of spotNames) { paint(art[name], shirt[name], sign, chosen === name, false); jersey.current?.refresh(name); }
        }
      },
    };
    return () => { camera.current = null; };
  }, [art, arrival, camera]);

  const look = (side: View) => { setView(side); onWhole(); jersey.current?.view(side); };
  const keys = (event: React.KeyboardEvent) => {
    const step = { ArrowLeft: [-0.3, 0], ArrowRight: [0.3, 0], ArrowUp: [0, 0.08], ArrowDown: [0, -0.08] }[event.key];
    if (step) {
      if (state === "flat") {
        const order: View[] = ["front", "right", "back", "left"];
        if (step[0]) setView(order[(order.indexOf(view) + (step[0] > 0 ? 1 : 3)) % 4]!);
      } else jersey.current?.turn(step[0]!, step[1]!);
    } else if (event.key === "Home" || event.key === "Escape") look("front");
    else return;
    event.preventDefault();
  };
  return (
    <div className="sp-stage" hidden={hidden} data-state={state}>
      <div className="sp-jersey" ref={host} tabIndex={0} role="application" aria-label={t("Dres. Strelice ga okreću, a mjesta za logo su i na popisu.")} onKeyDown={keys}>
        {state === "flat" && (
          <canvas ref={flat} onClick={(event) => {
            const box = event.currentTarget.getBoundingClientRect();
            const spot = flatPick(view, event.clientX - box.left, event.clientY - box.top, box.width, box.height);
            if (spot) onPick(spot);
          }} />
        )}
      </div>
      {state === "loading" && <p className="sp-loading" role="status">{t("Dres se učitava…")}</p>}
      <div className="sp-views" role="group" aria-label={t("Strana dresa")}>
        {views.map(([side, name]) => <button key={side} type="button" data-feel="press" onClick={() => look(side)}>{t(name)}</button>)}
      </div>
    </div>
  );
}
