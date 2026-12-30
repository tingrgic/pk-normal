import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Mark from "../../components/Mark";
import type { ShirtSpot } from "../../data/sponsor-places";
import { LanguageSwitcher, useLanguage } from "../../i18n/Language";
import { readLogo, toBlob, type Logo, type Sign } from "./logo";
import Shirt from "./Shirt";
import Stage, { type Camera } from "./Stage";
import { dropLogo, keepLogo, keptLogo, useDraft } from "./store";

const steps = [
  { id: "dres", name: "Dres", title: "Tvoj logo na dresu." },
] as const;
type Step = (typeof steps)[number]["id"];
const here = (): Step => steps.find(({ id }) => "#" + id === location.hash)?.id ?? "dres";

export default function Sponsors() {
  const { language, t } = useLanguage();
  const [draft, change] = useDraft();
  const [logo, setLogo] = useState<Logo | null>(null);
  const [step, setStep] = useState<Step>(here);
  const [chosen, setChosen] = useState<ShirtSpot | null>(null);
  const camera = useRef<Camera | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    let left = false;
    void keptLogo().then(async (kept) => {
      if (!kept) return;
      const read = await readLogo(new Blob([kept.bytes]), kept.name).catch(() => null);
      if (!left && read) setLogo((now) => now ?? read);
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
  useLayoutEffect(() => {
    const name = () => queueMicrotask(() => { document.title = t("Složi svoju ponudu | PK Normal"); });
    const moved = () => { setStep(here()); name(); };
    const timer = setTimeout(name);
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
  return (
    <div className="sp" data-step={step}>
      <header className="sp-header">
        <a href={import.meta.env.BASE_URL} className="wordmark"><Mark />PK Normal</a>
        <LanguageSwitcher />
      </header>
      <main className="sp-main">
        <Stage hidden={step !== "dres"} shirt={draft.shirt} sign={sign} chosen={chosen} onPick={pick} onWhole={() => setChosen(null)} camera={camera} />
        <div className="sp-panel">
          <h1 ref={heading} tabIndex={-1} className="shout">{t(steps[current]!.title)}</h1>
          <Shirt draft={draft} change={change} logo={logo} sign={sign} onFile={onFile} onDrop={onDrop} chosen={chosen} onPick={pick} />
        </div>
      </main>
      <div className="sp-bar">
        <p aria-live="polite">{t("Dres: {count}", { count: onShirt })}</p>
      </div>
    </div>
  );
}
