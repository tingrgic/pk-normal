import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import Arrow from "../components/Arrow";
import { numbers, point, radii, ring } from "../components/boardGeometry";
import { useLanguage } from "../i18n/Language";
import { late } from "../lib/late";

/** Name and line, each in Croatian, English and German. */
type Mood = [name: string[], text: string[]];
const TOTAL = 180;
// The one the page is served with; the other 179 are fetched as the visitor comes near.
const first: Mood = [["Precizni", "Precise", "Präzise"], ["Kad ruka i plan govore istim jezikom.", "When hand and plan speak the same language.", "Wenn Hand und Plan dieselbe Sprache sprechen."]];
const column = { hr: 0, en: 1, de: 2 };

/** Advance widths of the display face in em; every other capital is close to 0.48. */
const widths: Record<string, number> = { I: 0.23, " ": 0.2, "-": 0.33, F: 0.42, L: 0.43, Z: 0.41, Ž: 0.41, M: 0.55, W: 0.69, Đ: 0.51, N: 0.51 };
const width = (line: string) => [...line.toUpperCase()].reduce((sum, letter) => sum + (widths[letter] ?? 0.48), 0);
/** One word per line; the shortest ones ("na", "u") stay with the next. */
const lines = (name: string) => name.replace(/(^|\s)(\S{1,2}) /g, "$1$2\u00a0").split(" ");
/**
 * The edge that keeps the wires off the letters: the word itself, 32 times around in the colour of the ground. A dark
 * text stroke draws the same, but a browser that repaints pages turns it white and the word into a blot.
 */
const edge = Array.from({ length: 32 }, (_, i) => {
  const angle = (i * Math.PI) / 16;
  return `${(0.035 * Math.cos(angle)).toFixed(4)}em ${(0.035 * Math.sin(angle)).toFixed(4)}em var(--color-bg)`;
}).join();

function Wires({ step }: { step: number }) {
  return (
    <svg className="mood-wires" viewBox="-200 -200 400 400" aria-hidden="true">
      <g className="mood-field" style={{ transform: `rotate(${step * 18}deg)` }}>
        <path d={ring(15.9, 99, -9, 9)} /><path d={ring(107, 162, -9, 9)} />
        <path className="is-ring" d={ring(99, 107, -9, 9)} /><path className="is-ring" d={ring(162, 170, -9, 9)} />
      </g>
      {radii.map((radius) => <circle key={radius} r={radius} />)}
      {numbers.map((number, i) => <path key={number} d={`M${point(15.9, i * 18 + 9)}L${point(170, i * 18 + 9)}`} />)}
      {numbers.map((number, i) => {
        const [x, y] = point(185, i * 18).split(" ");
        return <text key={number} className={i === ((step % 20) + 20) % 20 ? "is-lit" : undefined} x={x} y={y} textAnchor="middle" dominantBaseline="central">{number}</text>;
      })}
    </svg>
  );
}

export default function Moods() {
  const { t, language } = useLanguage();
  const root = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [moods, setMoods] = useState<Mood[]>([first]);
  // Counts on past the ends, so the lit field always travels the short way round the board.
  const [step, setStep] = useState(0);
  const [offline, setOffline] = useState(false);
  const deck = useRef<Promise<void> | undefined>(undefined);
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);

  function load() {
    return (deck.current ??= import("../data/moods.json").then(
      ({ default: all }) => {
        const rest = (all as Mood[]).slice(1);
        for (let i = rest.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [rest[i], rest[j]] = [rest[j], rest[i]];
        }
        setMoods([first, ...rest]);
      },
      (error) => {
        deck.current = undefined;
        throw error;
      },
    ));
  }
  useEffect(() => {
    const near = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      near.disconnect();
      load().catch(() => { /* The buttons ask again, and say so if that fails too. */ });
    }, { rootMargin: "50% 0px" });
    near.observe(root.current!);
    return () => near.disconnect();
  }, []);

  function move(by: number) {
    late("moods", load).then(() => {
      setOffline(false);
      setStep((current) => current + by);
    }, () => setOffline(true));
  }
  function release(event: PointerEvent<HTMLDivElement>) {
    const start = drag.current;
    drag.current = null;
    stage.current?.style.removeProperty("--pull");
    if (!start || start.id !== event.pointerId || event.type !== "pointerup") return;
    const x = event.clientX - start.x;
    if (Math.abs(x) >= 40 && Math.abs(x) > 1.4 * Math.abs(event.clientY - start.y)) move(x < 0 ? 1 : -1);
  }

  const index = ((step % TOTAL) + TOTAL) % TOTAL;
  const mood = moods[index] ?? first;
  const name = mood[0][column[language]];
  const words = lines(name);
  const last = words.length - 1;
  const size = { "--em": Math.max(...words.map((word, i) => width(word) + (i === last ? 0.24 : 0))).toFixed(2), "--lines": words.length } as CSSProperties;
  return (
    <section
      className="section moods"
      ref={root}
      aria-labelledby="moods-title"
      onKeyDown={(event) => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        move(event.key === "ArrowRight" ? 1 : -1);
      }}
    >
      <h2 id="moods-title">{t("Danas smo")}</h2>
      <div
        className="mood-stage"
        ref={stage}
        onPointerDown={(event) => {
          if (!event.isPrimary || event.button !== 0) return;
          drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          if (drag.current?.id === event.pointerId) stage.current?.style.setProperty("--pull", (event.clientX - drag.current.x) * 0.3 + "px");
        }}
        onPointerUp={release}
        onPointerCancel={release}
      >
        <Wires step={step} />
        <p className="mood-name" key={step} style={{ ...size, textShadow: edge }} aria-hidden="true">
          {words.map((word, i) => <span key={i}>{word}{i === last && <i className="dot" />}</span>)}
        </p>
      </div>
      <div className="mood-foot">
        <p className="mood-count" aria-hidden="true"><b>{String(index + 1).padStart(3, "0")}</b> / {TOTAL}</p>
        <div aria-live="polite" aria-atomic="true">
          <span className="sr-only">{name}. </span>
          <p className="mood-text">{mood[1][column[language]]}</p>
          {offline && <p className="mood-error">{t("Opis se nije učitao. Provjeri vezu i pokušaj ponovno.")}</p>}
        </div>
        <div className="mood-buttons" role="group" aria-label={t("Opis ekipe")}>
          <button className="button-line" data-feel="press" aria-label={t("Prethodni opis")} onClick={() => move(-1)}><Arrow direction="left" /></button>
          <button className="button-line" data-feel="press" aria-label={t("Sljedeći opis")} onClick={() => move(1)}><Arrow direction="right" /></button>
        </div>
      </div>
    </section>
  );
}
