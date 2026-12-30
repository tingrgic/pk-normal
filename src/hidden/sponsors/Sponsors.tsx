import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Arrow from "../../components/Arrow";
import Mark from "../../components/Mark";
import type { ShirtSpot } from "../../data/sponsor-places";
import { LanguageSwitcher, useLanguage } from "../../i18n/Language";
import { readLogo, toBlob, type Logo, type Sign } from "./logo";
import Media, { MediaStage, type Shown } from "./Media";
import Offer from "./Offer";
import Shirt from "./Shirt";
import Stage, { type Camera } from "./Stage";
import { dropLogo, keepLogo, keptLogo, useDraft } from "./store";

const steps = [
  { id: "dres", name: "Dres", title: "Tvoj logo na dresu." },
  { id: "mediji", name: "Web i Instagram", title: "Na webu i Instagramu." },
  { id: "ponuda", name: "Tvoja ponuda", title: "Tvoja ponuda." },
] as const;
type Step = (typeof steps)[number]["id"];
const here = (): Step => steps.find(({ id }) => "#" + id === location.hash)?.id ?? "dres";

export default function Sponsors() {
  const { language, t } = useLanguage();
  const [draft, change] = useDraft();
  const [logo, setLogo] = useState<Logo | null>(null);
  /** The logo from last time is back, or there was none. */
  const [settled, setSettled] = useState(false);
  const [step, setStep] = useState<Step>(here);
  const [chosen, setChosen] = useState<ShirtSpot | null>(null);
  const [shown, setShown] = useState<Shown>({ kind: "web", id: "matches" });
  const [busy, setBusy] = useState(false);
  const camera = useRef<Camera | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    let left = false;
    void keptLogo().then(async (kept) => {
      const read = kept && (await readLogo(new Blob([kept.bytes]), kept.name).catch(() => null));
      if (left) return;
      if (read) setLogo((now) => now ?? read);
      setSettled(true);
    });
    return () => { left = true; };
  }, []);
  const onFile = useCallback(async (file: File) => {
    const read = await readLogo(file, file.name);
    setLogo(read);
    change(() => ({ cut: false }));
    void toBlob(read.source).then((blob) => blob.arrayBuffer()).then((bytes) => keepLogo({ name: read.name, bytes }));
  }, [change]);
  const onDrop = useCallback(() => { setLogo(null); change(() => ({ cut: false })); void dropLogo(); }, [change]);

  const company = draft.form.company.trim();
  const words = t("Tvoj logo").replace(/\u00a0/g, " ");
  const sign = useMemo<Sign>(() => ({ logo, cut: draft.cut, text: company || words }), [logo, draft.cut, company, words]);

  // The shared provider names the page after the club; this page has a name of its own.
  useEffect(() => {
    // It does so in the same round as this, so ours comes a moment later.
    let timer = 0;
    const name = () => { timer = window.setTimeout(() => { document.title = t("Složi svoju ponudu | PK Normal"); }); };
    const moved = () => { setStep(here()); name(); };
    name();
    addEventListener("hashchange", moved);
    return () => { clearTimeout(timer); removeEventListener("hashchange", moved); };
  }, [language, t]);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    scrollTo({ top: 0 });
    heading.current?.focus({ preventScroll: true });
  }, [step]);

  const pick = useCallback((spot: ShirtSpot) => {
    setChosen(spot);
    change((old) => (old.shirt[spot].on ? {} : { shirt: { ...old.shirt, [spot]: { ...old.shirt[spot], on: true } } }));
  }, [change]);
  const onShirt = Object.values(draft.shirt).filter(({ on }) => on).length;
  const current = steps.findIndex(({ id }) => id === step);
  const next = steps[current + 1];
  const { number } = draft.sent ?? {};
  return (
    <div className="sp" data-step={step}>
      <header className="sp-header">
        <a href={import.meta.env.BASE_URL} className="wordmark"><Mark />PK Normal</a>
        <nav className="sp-steps" aria-label={t("Koraci")}>
          {steps.map(({ id, name }) => <a key={id} href={"#" + id} aria-current={id === step ? "step" : undefined}>{t(name)}</a>)}
        </nav>
        <LanguageSwitcher />
      </header>
      <main className="sp-main">
        <Stage hidden={step !== "dres"} shirt={draft.shirt} sign={sign} chosen={chosen} onPick={pick} onWhole={() => setChosen(null)} camera={camera} />
        <MediaStage hidden={step !== "mediji"} draft={draft} sign={sign} shown={shown} />
        <div className="sp-panel">
          <h1 ref={heading} tabIndex={-1} className="shout">{t(steps[current]!.title)}</h1>
          {step === "dres" && <Shirt draft={draft} change={change} logo={logo} sign={sign} onFile={onFile} onDrop={onDrop} chosen={chosen} onPick={pick} />}
          {step === "mediji" && <Media draft={draft} change={change} shown={shown} onShow={setShown} />}
          {step === "ponuda" && settled && (
            <Offer onBusy={setBusy} draft={draft} change={change} sign={sign} camera={camera}
              onShirt={(spot) => { setChosen(spot); location.hash = "dres"; }}
              onMedia={(one) => { setShown(one); location.hash = "mediji"; }}
              onSent={(sent) => change(() => ({ sent }))} />
          )}
        </div>
      </main>
      <footer className="sp-bar">
        <p>{t("Dres {shirt}, web {web}, Instagram {social}", { shirt: onShirt, web: draft.web.length, social: draft.social.length })}{step === "ponuda" && !number && <span>{t("Slanje nije ugovor.")}</span>}</p>
        {next
          ? <a className="button" data-feel="press" href={"#" + next.id}>{t("Dalje: {step}", { step: t(next.name) })}</a>
          : number ? <p>{t("Poslano")} <b>{number}</b></p>
          : <button type="submit" className="button" data-feel="press" form="sp-form" disabled={busy || !settled}>{t("Pošalji klubu")}</button>}
      </footer>
    </div>
  );
}
