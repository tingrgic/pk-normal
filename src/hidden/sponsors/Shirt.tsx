import { useEffect, useRef, useState } from "react";
import { shirtPlaces, type ShirtSpot } from "../../data/sponsor-places";
import { useLanguage } from "../../i18n/Language";
import { drawSign, LogoProblem, signShape, type Logo, type LogoError, type Sign } from "./logo";
import { SMALLEST, type Change, type Draft, type Placed } from "./store";

const problems: Record<LogoError, string> = {
  type: "To nije slika koju mogu otvoriti. Probaj PNG, JPG, WebP ili SVG.",
  size: "Datoteka je veća od 12 MB. Probaj manju.",
  broken: "Slika se ne može otvoriti. Možda je oštećena.",
  empty: "Slika je potpuno prozirna, nema se što pokazati.",
};

export function LogoPicture({ sign, cream, dark = true }: { sign: Sign; cream?: boolean; dark?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const context = canvas.current!.getContext("2d")!;
    context.clearRect(0, 0, 480, 240);
    drawSign(context, sign, cream ?? false, 24, 24, 432, 192, dark ? undefined : "#12120f");
  }, [sign, cream, dark]);
  return <canvas ref={canvas} width={480} height={240} aria-hidden="true" />;
}

type LogoProps = { draft: Draft; change: Change; logo: Logo | null; sign: Sign; onFile: (file: File) => Promise<void>; onDrop: () => void };
/** Loaded once, used everywhere. */
export function LogoField({ draft, change, logo, sign, onFile, onDrop }: LogoProps) {
  const { t } = useLanguage();
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const take = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true); setError("");
    try { await onFile(file); }
    catch (problem) { setError(t(problems[problem instanceof LogoProblem ? problem.why : "broken"])); }
    finally { setBusy(false); if (input.current) input.current.value = ""; }
  };
  const cut = draft.cut && !!logo?.cut;
  const onShirt = Object.values(draft.shirt);
  const cream = onShirt.every(({ tone }) => tone === "cream");
  const allCream = () => change((old) => ({ shirt: Object.fromEntries(Object.entries(old.shirt).map(([id, placed]) => [id, { ...placed, tone: "cream" }])) as Draft["shirt"] }));
  return (
    <div className="sp-logo" data-over={over || undefined}
      onDragOver={(event) => { event.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => { event.preventDefault(); setOver(false); void take(event.dataTransfer.files[0]); }}>
      <input ref={input} id="sp-file" className="sr-only" type="file" tabIndex={-1} aria-label={t("Datoteka s logom")} accept=".png,.jpg,.jpeg,.webp,.svg,image/png,image/jpeg,image/webp,image/svg+xml" onChange={(event) => void take(event.target.files?.[0])} />
      {logo ? (
        <div className="sp-logo-have">
          <LogoPicture sign={sign} />
          <div>
            <p className="sp-file-name">{logo.name}</p>
            <button type="button" className="text-link" onClick={() => input.current?.click()}>{t("Zamijeni")}</button>
            <button type="button" className="text-link" onClick={onDrop}>{t("Makni")}</button>
          </div>
        </div>
      ) : (
        <>
          <button type="button" className="button" data-feel="press" disabled={busy} onClick={() => input.current?.click()}>{busy ? t("Učitavanje…") : t("Učitaj svoj logo")}</button>
          <p className="sp-hint">{t("PNG, JPG, WebP ili SVG. Ostaje u tvom pregledniku dok ne pošalješ ponudu.")}</p>
        </>
      )}
      {error && <p className="sp-error" role="alert">{error}</p>}
      {logo?.cut && !cut && (
        <div className="sp-advice" role="status">
          <p>{logo.background === "white" ? t("Logo ima bijelu pozadinu, pa će na crnom dresu biti bijeli pravokutnik.") : t("Logo ima jednobojnu pozadinu, pa će se na dresu vidjeti pravokutnik.")}</p>
          <button type="button" className="button-line" data-feel="press" onClick={() => change(() => ({ cut: true }))}>{t("Makni pozadinu")}</button>
        </div>
      )}
      {logo?.cut && cut && <button type="button" className="text-link" onClick={() => change(() => ({ cut: false }))}>{t("Vrati pozadinu")}</button>}
      {logo?.dark && (cut || !logo.cut) && !cream && (
        <div className="sp-advice" role="status">
          <p>{t("Logo je taman i na crnom dresu će se slabo vidjeti.")}</p>
          <button type="button" className="button-line" data-feel="press" onClick={allCream}>{t("Prebaci u krem")}</button>
        </div>
      )}
      {!logo && (
        <label className="sp-field">
          <span>{t("Nemaš logo pri ruci? Upiši ime tvrtke.")}</span>
          <input type="text" value={draft.form.company} maxLength={80} autoComplete="organization" onChange={(event) => { const company = event.target.value; change((old) => ({ form: { ...old.form, company } })); }} />
        </label>
      )}
    </div>
  );
}

type Props = LogoProps & { chosen: ShirtSpot | null; onPick: (spot: ShirtSpot) => void };
export default function Shirt({ chosen, onPick, ...logoProps }: Props) {
  const { t, locale } = useLanguage();
  const { draft, change, sign } = logoProps;
  const set = (id: ShirtSpot, next: Partial<Placed>) => change((old) => ({ shirt: { ...old.shirt, [id]: { ...old.shirt[id], ...next } } }));
  const cm = (value: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: value < 10 ? 1 : 0 }).format(value);
  return (
    <>
      <LogoField {...logoProps} />
      <h2>{t("Mjesta na dresu")}</h2>
      <ul className="sp-places">
        {shirtPlaces.map(({ id, name, note, width, height }) => {
          const placed = draft.shirt[id];
          const shape = signShape(sign, width * placed.size, height * placed.size);
          const open = chosen === id;
          return (
            <li key={id} data-chosen={open || undefined}>
              <div className="sp-place">
                <button type="button" className="sp-place-name" aria-expanded={open} onClick={() => onPick(id)}>
                  <b>{t(name)}</b><span>{t(note)}</span>
                </button>
                <input type="checkbox" className="sp-check" checked={placed.on} aria-label={t("Uključi mjesto: {name}", { name: t(name) })} onChange={(event) => (event.target.checked ? onPick(id) : set(id, { on: false }))} />
              </div>
              {open && placed.on && (
                <div className="sp-options">
                  <label className="sp-range">
                    <span>{t("Veličina")}</span>
                    <input type="range" min={SMALLEST * 100} max={100} step={1} value={Math.round(placed.size * 100)} aria-valuetext={t("oko {width} × {height} cm", { width: cm(shape.width), height: cm(shape.height) })} onChange={(event) => set(id, { size: Number(event.target.value) / 100 })} />
                    <output>{t("oko {width} × {height} cm", { width: cm(shape.width), height: cm(shape.height) })}</output>
                  </label>
                  <fieldset className="sp-switch">
                    <legend className="sr-only">{t("Boja loga")}</legend>
                    {(["own", "cream"] as const).map((tone) => (
                      <label key={tone}><input type="radio" name={"tone-" + id} checked={placed.tone === tone} onChange={() => set(id, { tone })} /><span>{tone === "own" ? t("Izvorne boje") : t("Jednobojno krem")}</span></label>
                    ))}
                  </fieldset>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <p className="sp-hint">{t("Mjere su okvirne. Klupski vez na lijevoj strani prsa uvijek ostaje.")}</p>
    </>
  );
}
