import { useCallback, useEffect, useRef, useState } from "react";
import Mark from "../../components/Mark";
import { socialPlaces, webPlaces, type SocialPlace, type WebPlace } from "../../data/sponsor-places";
import { useLanguage } from "../../i18n/Language";
import type { Sign } from "./logo";
import { caption, drawPost, sizes } from "./social";
import type { Change, Draft } from "./store";
import { addSigns } from "./web";

export type Shown = { kind: "web"; id: WebPlace } | { kind: "social"; id: SocialPlace };
type Device = "phone" | "computer";
const screens: Record<Device, [number, number]> = { phone: [390, 780], computer: [1280, 800] };

/** The club's real page in a frame, with the sign added to it. */
function Page({ place, places, sign, device }: { place: WebPlace; places: WebPlace[]; sign: Sign; device: Device }) {
  const { t, language } = useLanguage();
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [scale, setScale] = useState(0);
  const [ready, setReady] = useState(false);
  const [width, height] = screens[device];

  useEffect(() => {
    const fit = () => { const { clientWidth: w, clientHeight: h } = box.current!; setScale(Math.min(1, w / width, h / height)); };
    const sizes = new ResizeObserver(fit);
    sizes.observe(box.current!);
    fit();
    return () => sizes.disconnect();
  }, [width, height]);

  // The page itself says when its own script has finished, so nothing is added under React's hands.
  const wait = useRef(0);
  const loaded = useCallback(() => {
    clearInterval(wait.current);
    let tries = 0;
    wait.current = window.setInterval(() => {
      const page = frame.current?.contentDocument;
      if (page?.documentElement.dataset.mounted === undefined && ++tries < 100) return;
      clearInterval(wait.current);
      if (!page?.body) return;
      page.body.inert = true; // to look at and scroll, not to use
      page.documentElement.style.scrollBehavior = "auto";
      setReady(true);
    }, 100);
  }, []);
  useEffect(() => () => clearInterval(wait.current), []);
  useEffect(() => setReady(false), [language]);

  useEffect(() => {
    const page = frame.current?.contentDocument, view = frame.current?.contentWindow;
    if (!ready || !page || !view) return;
    addSigns(page, places, sign, t("Uz podršku"));
    const go = () => {
      const slot = page.querySelector(`[data-sponsor-place="${place}"]`) ?? null;
      if (slot) view.scrollTo(0, view.scrollY + slot.getBoundingClientRect().bottom - view.innerHeight * 0.68);
    };
    go();
    // Pictures further up the page may still be arriving and move it.
    const later = [250, 900].map((time) => setTimeout(go, time));
    return () => later.forEach(clearTimeout);
  }, [ready, place, places, sign, device, t]);

  return (
    <div className="sp-page" ref={box}>
      <div style={{ width: width * scale, height: height * scale }}>
        <iframe key={language} ref={frame} name="pk-normal-okvir" title={t("Stranica kluba s tvojim logom")} src={import.meta.env.BASE_URL} onLoad={loaded} data-ready={ready || undefined} style={{ width, height, transform: `scale(${scale})` }} />
      </div>
      {!ready && <p className="sp-loading" role="status">{t("Stranica se učitava…")}</p>}
    </div>
  );
}

function Post({ place, sign }: { place: SocialPlace; sign: Sign }) {
  const { t } = useLanguage();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => { setFailed(false); drawPost(place, sign, canvas.current!).catch(() => setFailed(true)); }, [place, sign]);
  const name = t(socialPlaces.find(({ id }) => id === place)!.name);
  return (
    <div className="sp-phone" data-place={place}>
      <div className="sp-phone-screen">
        {place !== "story" && place !== "bio" && <p className="sp-phone-head"><Mark /><b>pikadonormal</b>{place === "joint" && <span>{t("i tvoj_profil")}</span>}</p>}
        <canvas ref={canvas} width={sizes[place][0]} height={sizes[place][1]} role="img" aria-label={t("Prijedlog: {name}", { name })} />
        {caption(place) && <p className="sp-phone-words" lang="hr"><b>pikadonormal</b> {caption(place)}</p>}
      </div>
      {failed && <p className="sp-loading" role="alert">{t("Slika se nije učitala. Provjeri vezu i pokušaj ponovno.")}</p>}
    </div>
  );
}

export function MediaStage({ draft, sign, shown, hidden }: { draft: Draft; sign: Sign; shown: Shown; hidden: boolean }) {
  const { t } = useLanguage();
  const [device, setDevice] = useState<Device>("phone");
  return (
    <div className="sp-stage sp-media" hidden={hidden}>
      {!hidden && (shown.kind === "web"
        ? <Page place={shown.id} places={draft.web} sign={sign} device={device} />
        : <Post place={shown.id} sign={sign} />)}
      {shown.kind === "web" && (
        <div className="sp-views" role="group" aria-label={t("Uređaj")}>
          {(["phone", "computer"] as const).map((id) => <button key={id} type="button" data-feel="press" aria-pressed={device === id} onClick={() => setDevice(id)}>{id === "phone" ? t("Mobitel") : t("Računalo")}</button>)}
        </div>
      )}
    </div>
  );
}

type Props = { draft: Draft; change: Change; shown: Shown; onShow: (shown: Shown) => void };
export default function Media({ draft, change, shown, onShow }: Props) {
  const { t } = useLanguage();
  const pickWeb = (id: WebPlace) => { onShow({ kind: "web", id }); change((old) => (old.web.includes(id) ? {} : { web: webPlaces.map((place) => place.id).filter((one) => one === id || old.web.includes(one)) })); };
  const pickSocial = (id: SocialPlace) => { onShow({ kind: "social", id }); change((old) => (old.social.includes(id) ? {} : { social: socialPlaces.map((place) => place.id).filter((one) => one === id || old.social.includes(one)) })); };
  const row = (id: string, name: string, note: string, on: boolean, open: boolean, pick: () => void, drop: () => void) => (
    <li key={id} data-chosen={open || undefined}>
      <div className="sp-place">
        <button type="button" className="sp-place-name" aria-pressed={open} onClick={pick}><b>{t(name)}</b><span>{t(note)}</span></button>
        <input type="checkbox" className="sp-check" checked={on} aria-label={t("Uključi mjesto: {name}", { name: t(name) })} onChange={(event) => (event.target.checked ? pick() : drop())} />
      </div>
    </li>
  );
  return (
    <>
      <p className="sp-hint">{t("Ova mjesta su prijedlog. Konačan popis klub potvrđuje u dogovoru.")}</p>
      <h2>{t("Stranica kluba")}</h2>
      <ul className="sp-places">
        {webPlaces.map(({ id, name, note }) => row(id, name, note, draft.web.includes(id), shown.kind === "web" && shown.id === id, () => pickWeb(id), () => change((old) => ({ web: old.web.filter((one) => one !== id) }))))}
      </ul>
      <h2>Instagram</h2>
      <p className="sp-under">@pikadonormal</p>
      <ul className="sp-places">
        {socialPlaces.map(({ id, name, note }) => row(id, name, note, draft.social.includes(id), shown.kind === "social" && shown.id === id, () => pickSocial(id), () => change((old) => ({ social: old.social.filter((one) => one !== id) }))))}
      </ul>
    </>
  );
}
