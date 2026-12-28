import { useEffect, useRef, useState } from "react";
import { downloadCalendar } from "../atlas/calendar";
import { RETURN_TO_TOP } from "../components/returnToTop";
import { useNow } from "../components/useNow";
import { atlasMeta, localDate, localTime, nextFixture, venueFor } from "../data/atlas";
import { useLanguage } from "../i18n/Language";
import type { Cinema, CinemaPhase } from "../three/scene";
import { beginThrow, isClubPage, takeOver, type Throw } from "./heroCinema";

const image = (name: string) => import.meta.env.BASE_URL + name + ".webp";
const nothing = "data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'/%3E";
function Still({ name, className, spare }: { name: string; className?: string; spare?: boolean }) {
  return (
    <picture className={className}>
      {/* While the scene may still play, its stand-in is not worth a download. */}
      {spare && <source media="(prefers-reduced-motion: no-preference)" srcSet={nothing} />}
      <source media="(max-width: 699px)" srcSet={image(name + "-mobile")} />
      <source media="(min-width: 700px) and (max-width: 1099px) and (orientation: portrait)" srcSet={image(name + "-tablet")} />
      <img src={image(name)} alt="" />
    </picture>
  );
}

function NextMatch() {
  const { t, language, locale } = useLanguage();
  const match = nextFixture(useNow());
  if (!match) {
    return (
      <div className="next-match is-over">
        <p>{t("Sezona {season}. je odigrana. Novi raspored objavit će PSGZ.", { season: atlasMeta.season })}</p>
        <a className="text-link" href="#utakmice">{t("Svi rezultati")}</a>
      </div>
    );
  }
  const venue = venueFor(match);
  return (
    <div className="next-match">
      <div className="next-when">
        <h2>{t("Sljedeća utakmica")}</h2>
        <p><time dateTime={match.startsAt}>{localDate(match, locale)}, {localTime(match, locale)}</time></p>
      </div>
      <p className="next-teams">{match.home} <span>–</span> {match.away}</p>
      <p className="next-where">{venue ? <>{t(venue.name)}<br />{venue.address}</> : t("Lokacija čeka potvrdu")}</p>
      <button className="button" data-feel="press" onClick={() => downloadCalendar([match], language)}>{t("Dodaj u kalendar")}</button>
    </div>
  );
}

export default function Hero() {
  const { t } = useLanguage();
  const canvas = useRef<HTMLCanvasElement>(null);
  const cinema = useRef<Cinema | null>(null);
  const skipRequested = useRef(false);
  const [phase, setPhase] = useState<CinemaPhase>("loading");
  const [reduced, setReduced] = useState(false);
  const [still, setStill] = useState(false);
  // No WebGL here, or its context was lost: the still image is final and there is nothing to replay.
  const [broken, setBroken] = useState(false);
  // Direct visits to a tool start without the scene; "replay" asks for it later.
  const [requested, setRequested] = useState(false);

  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    if (!isClubPage() && !requested) {
      setReduced(media.matches);
      setStill(true);
      setPhase("complete");
      return;
    }
    let thrown: Throw | undefined;
    const fail = () => {
      setBroken(true);
      setStill(true);
      setPhase("fallback");
    };
    const stop = () => {
      const last = thrown;
      thrown = undefined;
      cinema.current = null;
      if (!last) return;
      last.onPhase = () => {};
      last.ready.then(() => last.cinema?.dispose(), () => {});
    };
    const setup = () => {
      stop();
      setBroken(false);
      setReduced(media.matches);
      if (media.matches) {
        setStill(true);
        setPhase("complete");
        return;
      }
      // The first throw is usually in the air already; see boot.ts.
      const current = takeOver() ?? beginThrow(canvas.current!, () => {});
      thrown = current;
      current.onPhase = (next) => {
        setPhase(next);
        setStill(next === "fallback");
        if (current.cinema?.failed) setBroken(true);
      };
      current.onPhase(current.phase);
      current.ready.then(() => {
        if (thrown !== current) return;
        cinema.current = current.cinema;
        if (skipRequested.current) current.cinema?.skip();
      }, () => { if (thrown === current) fail(); });
    };
    setup();
    const settle = () => {
      skipRequested.current = true;
      if (cinema.current) cinema.current.skip();
      else {
        setStill(true);
        setPhase(media.matches ? "complete" : "fallback");
      }
    };
    window.addEventListener(RETURN_TO_TOP, settle);
    media.addEventListener("change", setup);
    return () => {
      stop();
      media.removeEventListener("change", setup);
      window.removeEventListener(RETURN_TO_TOP, settle);
    };
  }, [requested]);

  const settled = phase === "complete" || phase === "fallback";
  function toggleThrow() {
    if (settled) {
      skipRequested.current = false;
      if (cinema.current) cinema.current.replay();
      else setRequested(true);
      return;
    }
    skipRequested.current = true;
    if (cinema.current) cinema.current.skip();
    else {
      setStill(true);
      setPhase("fallback");
    }
  }
  return (
    <section className="hero" id="pocetak" aria-labelledby="hero-title" data-phase={phase} data-static={still} suppressHydrationWarning>
      <div className="hero-stage">
        <h1 id="hero-title">Normal<i className="dot" /><span className="sr-only">, {t("pikado klub iz Zagreba")}</span></h1>
        <div className="scene-frame" aria-hidden="true">
          <Still name="hero-poster" className="scene-poster" spare={!still} />
          <noscript><Still name="hero-poster" /></noscript>
          <canvas ref={canvas} />
          <Still name="hero-opening" className="scene-opening" />
        </div>
        <div className="hero-lead">
          <p>{t("Pikado klub iz Zagreba. Domaće utakmice igramo petkom u\u00a019\u00a0sati u CB Quattro u Sesvetama.")}</p>
          {!reduced && !broken && (
            <button className="throw-again" data-feel="press" onClick={toggleThrow}>
              {settled ? t("Ponovi bacanje") : t("Preskoči uvod")}
            </button>
          )}
        </div>
      </div>
      <NextMatch />
    </section>
  );
}
