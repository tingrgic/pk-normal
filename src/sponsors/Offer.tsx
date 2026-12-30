import { useEffect, useRef, useState, type RefObject } from "react";
import Arrow from "../components/Arrow";
import { club } from "../data/club";
import type { ShirtSpot, SocialPlace, WebPlace } from "../data/sponsor-places";
import { useLanguage } from "../i18n/Language";
import { late } from "../lib/late";
import { words } from "../../worker/words";
import type { Sign } from "./logo";
import type { Shown } from "./Media";
import { askPerson } from "./person";
import { download, fileName } from "./save";
import { euros, sendOffer, SendProblem } from "./send";
import type { Camera } from "./Stage";
import { logoFile, placedShirt, sideNames, sides, spotsOn, takeStills, type Still } from "./stills";
import { durations, supports, type Change, type Draft, type Form } from "./store";

const PENDING = "pk-normal-sponsor-sending";
/** Survives a reload, so a second try after a dropped line is still the same offer. */
function sendingKey() {
  try {
    const old = sessionStorage.getItem(PENDING);
    if (old) return old;
    const fresh = crypto.randomUUID();
    sessionStorage.setItem(PENDING, fresh);
    return fresh;
  } catch { return crypto.randomUUID(); }
}
const forget = () => { try { sessionStorage.removeItem(PENDING); } catch { /* Nothing was kept. */ } };

const faults: Record<string, string> = {
  company: "Upiši ime tvrtke.", person: "Upiši osobu za kontakt.", email: "Upiši ispravnu e-mail adresu.",
  phone: "Telefon smije imati samo brojke, razmake i znakove + ( ) / -.", amount: "Upiši cijeli iznos u eurima, na primjer 500.", choice: "Odaberi barem jedno mjesto na dresu, webu ili Instagramu.",
};
const troubles: Record<string, string> = {
  offline: "Ponuda nije poslana jer nema veze s poslužiteljem. Sve je ostalo spremljeno: probaj ponovno ili skini PDF i pošalji ga mailom.",
  slow: "Previše ponuda u kratkom vremenu. Pokušaj kasnije ili skini PDF i pošalji ga mailom.",
  check: "Provjera protiv botova nije prošla, pa ponuda nije poslana. Probaj ponovno ili skini PDF i pošalji ga mailom.",
  server: "Ponuda nije poslana zbog greške na poslužitelju. Sve je ostalo spremljeno: probaj ponovno ili skini PDF i pošalji ga mailom.",
};

type Props = {
  draft: Draft; change: Change; sign: Sign; camera: RefObject<Camera | null>;
  onBusy: (busy: boolean) => void;
  onShirt: (spot: ShirtSpot) => void; onMedia: (shown: Shown) => void; onSent: (sent: { number: string; date: string }) => void;
};
export default function Offer({ draft, change, sign, camera, onBusy, onShirt, onMedia, onSent }: Props) {
  const { t, language, locale } = useLanguage();
  const [stills, setStills] = useState<Still[]>([]);
  const [busy, setBusy] = useState<"pdf" | "send" | null>(null);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [wrong, setWrong] = useState<string[]>([]);
  const [missing, setMissing] = useState(0);
  const form = useRef<HTMLFormElement>(null);
  const done = useRef<HTMLHeadingElement>(null);
  const trouble = useRef<HTMLParagraphElement>(null);
  const person = useRef<HTMLDivElement>(null);
  const trap = useRef<HTMLInputElement>(null);
  const empty = !Object.values(draft.shirt).some(({ on }) => on) && !draft.web.length && !draft.social.length;

  useEffect(() => onBusy(busy !== null), [busy, onBusy]);
  // Focus moves once what it moves to is on the page.
  const [aim, setAim] = useState<{ at: "fault" | "done" | "trouble" } | null>(null);
  useEffect(() => {
    if (aim) (aim.at === "done" ? done.current : aim.at === "trouble" ? trouble.current : form.current?.querySelector<HTMLElement>('[aria-invalid="true"], .sp-error a'))?.focus();
  }, [aim]);

  // ---- the pictures follow the choice
  const { shirt, web, social } = draft;
  const taken = useRef<Promise<Omit<Still, "url">[]>>(Promise.resolve([]));
  useEffect(() => {
    let left = false;
    const urls: string[] = [];
    setStills([]);
    const work = async () => {
      const all: Omit<Still, "url">[] = [];
      for await (const still of takeStills({ ...draft, shirt, web, social }, sign, camera.current)) {
        if (left) break;
        all.push(still);
        const url = URL.createObjectURL(still.blob);
        urls.push(url);
        setStills((old) => [...old, { ...still, url }]);
      }
      return all;
    };
    taken.current = work();
    taken.current.catch((problem: unknown) => console.warn(problem));
    return () => { left = true; urls.forEach((url) => URL.revokeObjectURL(url)); };
    // Typing into the form does not change the pictures.
  }, [shirt, web, social, sign, camera]);

  const set = <K extends keyof Form>(field: K, value: Form[K]) => {
    change((old) => ({ form: { ...old.form, [field]: value } }));
    setWrong((old) => old.filter((one) => one !== field));
  };
  const check = () => {
    const { company, person, email, phone, amount } = draft.form;
    const bad = [
      ...(empty ? ["choice"] : []),
      ...(company.trim() ? [] : ["company"]), ...(person.trim() ? [] : ["person"]),
      ...(/^[^\s@<>"',;:()]+@[^\s@<>"',;:()]+\.[^\s@<>"',;:().]{2,}$/.test(email.trim()) ? [] : ["email"]),
      ...(/^[\d\s+()/.-]*$/.test(phone.trim()) ? [] : ["phone"]),
      ...(euros(amount) === undefined ? ["amount"] : []),
    ];
    setWrong(bad);
    if (bad.length) setAim({ at: "fault" });
    return !bad.length;
  };
  const choice = () => ({ shirt: placedShirt(draft, sign), web: draft.web, social: draft.social });

  const pdf = async () => {
    setBusy("pdf"); setError("");
    try {
      const [{ makePdf }, pictures] = await Promise.all([late("pdf", () => import("./pdf")), taken.current]);
      const { form: values, sent } = draft;
      const blob = await makePdf({
        ...values, company: values.company.trim() || t("Bez imena tvrtke"), amount: euros(values.amount) ?? null,
        number: sent?.number ?? null, date: sent ? new Date(sent.date) : new Date(), choice: choice(),
        pictures: await Promise.all(pictures.map(async ({ kind, blob }) => ({ kind, type: blob.type, bytes: await blob.arrayBuffer() }))),
      }, t, locale);
      download(blob, fileName("PK-Normal", sent?.number ?? "nacrt", values.company) + ".pdf");
    } catch (problem) {
      console.warn(problem);
      setError(t("PDF se nije složio. Provjeri vezu i pokušaj ponovno."));
    } finally { setBusy(null); }
  };
  const send = async () => {
    if (busy || !check()) return;
    setBusy("send"); setError("");
    try {
      setProgress(t("Slažem slike…"));
      const logo = await logoFile(sign);
      const pictures = [...(logo ? [logo] : []), ...(await taken.current)];
      setProgress(t("Provjeravam da nisi robot…"));
      const proof = await askPerson(person.current!, language, () => {
        setProgress(t("Označi kvačicu ispod da potvrdiš da nisi robot."));
        person.current?.scrollIntoView({ block: "center" });
      });
      setProgress(t("Šaljem…"));
      const { number, date, missing } = await sendOffer(sendingKey(), draft, choice(), language, pictures, trap.current?.value ?? "", proof, (now, all) => setProgress(t("Šaljem slike, {now} od {all}…", { now, all })));
      forget();
      setMissing(missing);
      onSent({ number, date });
      setAim({ at: "done" });
    } catch (problem) {
      const { code, field } = problem instanceof SendProblem ? problem : new SendProblem("server");
      if (code === "field" && faults[field]) setWrong([field]);
      setError(t(code === "field" && faults[field] ? faults[field] : troubles[code === "person" ? "check" : code] ?? troubles.server!));
      setAim({ at: "trouble" });
    } finally { setBusy(null); setProgress(""); }
  };

  const cm = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  const placed = placedShirt(draft, sign);
  const picture = (kind: string, name: string) => {
    const still = stills.find((one) => one.kind === kind);
    return still ? <img src={still.url} width={still.width} height={still.height} alt={name} /> : <p className="sp-waiting">{t("Slika se slaže…")}</p>;
  };
  const tools = (name: string, onChange: () => void, onDrop: () => void) => (
    <div className="sp-item-tools">
      <button type="button" className="text-link" aria-label={t("Promijeni: {name}", { name })} onClick={onChange}>{t("Promijeni")}</button>
      <button type="button" className="text-link" aria-label={t("Makni: {name}", { name })} onClick={onDrop}>{t("Makni")}</button>
    </div>
  );
  const field = (name: "company" | "person" | "email" | "phone" | "amount", label: string, more: React.InputHTMLAttributes<HTMLInputElement>) => (
    <div className="sp-field">
      <label htmlFor={"sp-" + name}>{label}</label>
      <input id={"sp-" + name} name={name} value={draft.form[name]} aria-invalid={wrong.includes(name)} aria-describedby={wrong.includes(name) ? `sp-${name}-error` : undefined} onChange={(event) => set(name, event.target.value)} {...more} />
      {wrong.includes(name) && <p className="sp-error" id={`sp-${name}-error`}>{t(faults[name]!)}</p>}
    </div>
  );
  const { sent } = draft;
  const letter = sent && `${club.emailHref}?subject=${encodeURIComponent(`Ponuda sponzora ${sent.number}`)}&body=${encodeURIComponent(`Pozdrav,\n\nna stranici kluba poslali smo ponudu ${sent.number} (${draft.form.company.trim()}).\n\n${draft.form.person.trim()}`)}`;

  return (
    <div className="sp-offer">
      <section aria-labelledby="sp-chosen">
        <h2 id="sp-chosen">{t("Odabrano")}</h2>
        {empty && <p>{t("Još ništa nije odabrano. Kreni od dresa ili weba, ponuda se slaže sama.")}</p>}
        <ul className="sp-items">
          {sides.filter((side) => spotsOn(draft, side).length).map((side) => (
            <li key={side}>
              <figure>{picture(side, t(sideNames[side]))}</figure>
              <div>
                {spotsOn(draft, side).map((id) => {
                  const { width, height, tone } = placed.find((one) => one.id === id)!;
                  return (
                    <div className="sp-item" key={id}>
                      <h3>{t(words[id]!)}</h3>
                      <p>{t("oko {width} × {height} cm", { width: cm.format(width), height: cm.format(height) })}{sign.logo && `, ${t(words[tone]!).toLocaleLowerCase(locale)}`}</p>
                      {tools(t(words[id]!), () => onShirt(id), () => change((old) => ({ shirt: { ...old.shirt, [id]: { ...old.shirt[id], on: false } } })))}
                    </div>
                  );
                })}
              </div>
            </li>
          ))}
          {draft.web.map((id: WebPlace) => (
            <li key={id}>
              <figure>{picture("web-" + id, t(words[id]!))}</figure>
              <div className="sp-item"><h3>{t(words[id]!)}</h3><p>{t("Stranica kluba")}</p>{tools(t(words[id]!), () => onMedia({ kind: "web", id }), () => change((old) => ({ web: old.web.filter((one) => one !== id) })))}</div>
            </li>
          ))}
          {draft.social.map((id: SocialPlace) => (
            <li key={id}>
              <figure>{picture("social-" + id, t(words[id]!))}</figure>
              <div className="sp-item"><h3>{t(words[id]!)}</h3><p>Instagram</p>{tools(t(words[id]!), () => onMedia({ kind: "social", id }), () => change((old) => ({ social: old.social.filter((one) => one !== id) })))}</div>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="sp-form-title">
        {sent ? (
          <div className="sp-sent">
            <h2 id="sp-form-title" ref={done} tabIndex={-1}>{t("Ponuda je spremljena.")}</h2>
            <p>{t("Broj ponude")}</p>
            <p className="sp-number">{sent.number}</p>
            {missing > 0 && <p className="sp-error">{t("Neke slike nisu stigle. Skini PDF i priloži ga mailu.")}</p>}
            <p>{t("Klub ne dobiva automatsku obavijest. Javi mu mailom da ga ponuda čeka.")}</p>
            <a className="button" data-feel="press" href={letter!}>{t("Javi klubu da je stigla")}</a>
            <button type="button" className="button-line" data-feel="press" disabled={!!busy} onClick={() => void pdf()}>{busy === "pdf" ? t("Slažem PDF…") : t("Skini PDF")}</button>
            <p className="sp-hint">{t("Ako nešto promijeniš, slaže se nova ponuda s novim brojem.")}</p>
          </div>
        ) : (
          <form ref={form} id="sp-form" noValidate onSubmit={(event) => { event.preventDefault(); void send(); }}>
            <h2 id="sp-form-title">{t("Tko šalje")}</h2>
            {field("company", t("Tvrtka"), { required: true, maxLength: 80, autoComplete: "organization" })}
            {field("person", t("Osoba"), { required: true, maxLength: 80, autoComplete: "name" })}
            {field("email", "E-mail", { required: true, maxLength: 120, type: "email", autoComplete: "email", inputMode: "email" })}
            {field("phone", t("Telefon, ako želiš"), { maxLength: 40, type: "tel", autoComplete: "tel" })}
            <fieldset className="sp-choices">
              <legend>{t("Koliko dugo")}</legend>
              {durations.map((id) => <label key={id}><input type="radio" name="duration" checked={draft.form.duration === id} onChange={() => set("duration", id)} /><span>{t(words[id]!)}</span></label>)}
            </fieldset>
            <fieldset className="sp-choices">
              <legend>{t("Čime pomažeš")}</legend>
              {supports.map((id) => <label key={id}><input type="checkbox" checked={draft.form.support.includes(id)} onChange={(event) => set("support", supports.filter((one) => (one === id ? event.target.checked : draft.form.support.includes(one))))} /><span>{t(words[id]!)}</span></label>)}
            </fieldset>
            {field("amount", t("Iznos u eurima, ako ga znaš"), { maxLength: 14, inputMode: "decimal", autoComplete: "off" })}
            <div className="sp-field">
              <label htmlFor="sp-message">{t("Poruka, ako želiš")}</label>
              <textarea id="sp-message" maxLength={2000} value={draft.form.message} onChange={(event) => set("message", event.target.value)} />
            </div>
            <div className="sp-trap" aria-hidden="true"><label>Website<input ref={trap} type="text" name="website" tabIndex={-1} autoComplete="off" /></label></div>
            <p className="sp-terms">{t("Slanje nije ugovor. Klub pogleda ponudu i javi se radi dogovora.")}</p>
            <p className="sp-hint">{t("Spremamo ono što upišeš, logo i slike ponude, samo da ti klub može odgovoriti. Ponuda ostaje dok je klub ne obriše. Za brisanje piši na {email} i navedi broj ponude.", { email: club.email })}</p>
            <p className="sp-hint">{t("Pri slanju Cloudflare provjerava da nisi robot i pritom vidi tvoju IP adresu i podatke o pregledniku.")}</p>
            {wrong.includes("choice") && <p className="sp-error" role="alert"><a href="#dres">{t(faults.choice!)}</a></p>}
            {error && <p className="sp-error" role="alert" ref={trouble} tabIndex={-1}>{error}</p>}
            {busy === "send" && <p className="sp-terms">{progress || t("Šaljem…")}</p>}
            <div className="sp-person" ref={person} />
            <div className="sp-send">
              <button type="button" className="button-line" data-feel="press" disabled={!!busy} onClick={() => void pdf()}>{busy === "pdf" ? t("Slažem PDF…") : t("Skini PDF")}</button>
            </div>
            <p className="sr-only" role="status">{progress}</p>
            <p className="sp-hint"><a href={`${club.emailHref}?subject=${encodeURIComponent(t("Sponzorstvo PK Normal"))}`}>{t("Radije bez obrasca? Piši nam.")}<Arrow /></a></p>
          </form>
        )}
      </section>
    </div>
  );
}
