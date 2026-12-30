import { useCallback, useEffect, useRef, useState } from "react";
import Mark from "../components/Mark";
import { siteAddress } from "../data/sponsor-server";
import { late } from "../lib/late";
import { words } from "../../worker/words";
import { download, fileName } from "./save";
import type { Choice } from "./send";

/** The club's own list of offers, in Croatian only. Everything on it was typed by a stranger, so it is only ever shown as text. */
type Offer = {
  id: string; number: string; created_at: string; status: string; language: string;
  company: string; person: string; email: string; phone: string; message: string;
  duration: string; support: string[]; amount: number | null; choice: Choice;
};
type Picture = { kind: string; type: string; size: number };
const api = import.meta.env.BASE_URL + "api/";
const states = ["new", "answered", "agreed", "declined"];
const views: Record<string, string> = { front: "Dres sprijeda", back: "Dres straga", left: "Lijevi rukav", right: "Desni rukav", logo: "Logo" };
const pictureName = (kind: string) => views[kind] ?? words[kind.replace(/^(web|social)-/, "")] ?? kind;
const known = [...Object.keys(views), ...Object.keys(words)];
const order = (kind: string) => known.indexOf(kind.replace(/^(web|social)-/, ""));
const when = (date: string) => new Intl.DateTimeFormat("hr-HR", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Zagreb" }).format(new Date(date));
const money = (amount: number | null) => (amount ? new Intl.NumberFormat("hr-HR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(amount) : "po dogovoru");
const cm = (value: number) => String(value).replace(".", ",");

class Refused extends Error { constructor(readonly code: string) { super(code); } }
async function ask(path: string, init?: RequestInit) {
  const answer = await fetch(api + path, { ...init, cache: "no-store" }).catch(() => { throw new Refused("offline"); });
  if (!answer.ok) throw new Refused(((await answer.json().catch(() => ({}))) as { error?: string }).error ?? "server");
  return answer;
}
const says: Record<string, string> = {
  password: "Lozinka nije točna.", slow: "Previše pokušaja. Pričekaj petnaest minuta.", missing: "Te ponude više nema.",
  offline: "Nema veze s poslužiteljem. Pokušaj ponovno.", server: "Greška na poslužitelju. Pokušaj ponovno.",
};
const why = (problem: unknown) => says[problem instanceof Refused ? problem.code : "server"] ?? says.server!;

function Door({ locked, onOpen }: { locked: "locked" | "weak" | null; onOpen: () => void }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (locked === "weak") return <p className="sp-lead">Popis je zaključan jer se lozinka može pogoditi. U Cloudflareu postavi novu tajnu ADMIN_PASSWORD: barem 12 znakova, bez imena kluba i drugih očitih riječi.</p>;
  if (locked) return <p className="sp-lead">Popis je zaključan jer lozinka još nije postavljena. Postavlja se u Cloudflareu, kao tajna ADMIN_PASSWORD.</p>;
  return (
    <form className="sp-door" onSubmit={(event) => {
      event.preventDefault();
      setBusy(true); setError("");
      ask("login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password }) })
        .then(onOpen, (problem: unknown) => { if (problem instanceof Refused && (problem.code === "locked" || problem.code === "weak")) onOpen(); setError(why(problem)); })
        .finally(() => setBusy(false));
    }}>
      <div className="sp-field">
        <label htmlFor="sp-password">Lozinka</label>
        <input id="sp-password" type="password" autoComplete="current-password" required value={password} aria-invalid={!!error} aria-describedby="sp-password-error" onChange={(event) => setPassword(event.target.value)} />
        <p className="sp-error" id="sp-password-error" role="alert">{error}</p>
      </div>
      <button className="button" data-feel="press" disabled={busy}>Otvori popis</button>
    </form>
  );
}

function One({ id, onChanged, onGone, onRefused }: { id: string; onChanged: (offer: Offer) => void; onGone: () => void; onRefused: (problem: unknown) => void }) {
  const [data, setData] = useState<{ offer: Offer; images: Picture[] } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    let left = false;
    ask("offers/" + id).then((answer) => answer.json()).then((loaded: { offer: Offer; images: Picture[] }) => {
      if (left) return;
      loaded.images.sort((a, b) => order(a.kind) - order(b.kind));
      setData(loaded);
    }, (problem: unknown) => { if (!left) { setError(why(problem)); onRefused(problem); } });
    return () => { left = true; };
  }, [id, onRefused]);
  const here = data !== null;
  useEffect(() => { if (here) heading.current?.focus(); }, [here]);
  if (!data) return <p className="sp-lead" role={error ? "alert" : "status"}>{error || "Učitavanje…"} {error && <a href="#">Natrag na popis</a>}</p>;
  const { offer, images } = data;
  const attempt = async (work: () => Promise<void>) => { setBusy(true); setError(""); try { await work(); } catch (problem) { setError(why(problem)); onRefused(problem); } finally { setBusy(false); } };
  const mark = (status: string) => attempt(async () => {
    await ask("offers/" + id, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ status }) });
    const next = { ...offer, status };
    setData({ offer: next, images });
    onChanged(next);
  });
  const pdf = () => attempt(async () => {
    const { makePdf } = await late("pdf", () => import("./pdf"));
    const pictures = await Promise.all(images.filter(({ kind }) => kind !== "logo").map(async ({ kind, type }) => ({ kind, type, bytes: await (await ask(`offers/${id}/images/${kind}`)).arrayBuffer() })));
    const plain = (text: string, values: Record<string, string | number> = {}) => text.replace(/\{(\w+)\}/g, (all, name: string) => String(values[name] ?? all));
    download(await makePdf({ ...offer, date: new Date(offer.created_at), pictures }, plain, "hr-HR"), fileName("PK-Normal", offer.number, offer.company) + ".pdf");
  });
  const remove = () => attempt(async () => { await ask("offers/" + id, { method: "DELETE" }); dialog.current?.close(); onGone(); });
  const row = (name: string, value: React.ReactNode) => (value ? <div><dt>{name}</dt><dd>{value}</dd></div> : null);
  const logo = images.find(({ kind }) => kind === "logo");
  return (
    <article className="sp-one">
      <p><a className="text-link" href="#">Natrag na popis</a></p>
      <h2 ref={heading} tabIndex={-1}>{offer.company}</h2>
      <p>{offer.number}, {when(offer.created_at)}</p>
      <div className="sp-send">
        <button type="button" className="button" data-feel="press" disabled={busy} onClick={() => void pdf()}>Skini PDF</button>
        {logo && <a className="button-line" data-feel="press" href={`${api}offers/${id}/images/logo?download`} download>Skini logo</a>}
        <button type="button" className="button-line" data-feel="press" onClick={() => dialog.current?.showModal()}>Obriši</button>
      </div>
      {error && <p className="sp-error" role="alert">{error}</p>}
      <fieldset className="sp-switch sp-states" disabled={busy}>
        <legend>Stanje</legend>
        {states.map((state) => <label key={state}><input type="radio" name="status" checked={offer.status === state} onChange={() => void mark(state)} /><span>{words[state]}</span></label>)}
      </fieldset>
      <dl className="sp-facts">
        {row("Osoba", offer.person)}
        {row("E-mail", <a href={`mailto:${encodeURIComponent(offer.email).replace("%40", "@")}?subject=${encodeURIComponent("Ponuda sponzora " + offer.number)}`}>{offer.email}</a>)}
        {row("Telefon", offer.phone && <a href={"tel:" + offer.phone.replace(/[^\d+]/g, "")}>{offer.phone}</a>)}
        {row("Iznos", money(offer.amount))}
        {row("Trajanje", words[offer.duration])}
        {row("Podrška", offer.support.map((one) => words[one]).join(", "))}
        {row("Dres", offer.choice.shirt.map(({ id: spot, width, height, tone }) => <span key={spot}>{words[spot]}: oko {cm(width)} × {cm(height)} cm, {words[tone]!.toLowerCase()}<br /></span>))}
        {row("Web", offer.choice.web.map((one) => words[one]).join(", "))}
        {row("Instagram", offer.choice.social.map((one) => words[one]).join(", "))}
        {row("Poruka", offer.message)}
        {row("Jezik", { hr: "hrvatski", en: "engleski", de: "njemački" }[offer.language])}
      </dl>
      <div className="sp-gallery">
        {images.map(({ kind }) => <figure key={kind} data-kind={kind}><img src={`${api}offers/${id}/images/${kind}`} alt="" loading="lazy" /><figcaption>{pictureName(kind)}</figcaption></figure>)}
      </div>
      <dialog ref={dialog} className="sp-dialog" aria-labelledby="sp-delete">
        <h2 id="sp-delete">Obrisati ponudu {offer.number}?</h2>
        <p>Brišu se podaci i sve slike. To se ne može vratiti.</p>
        <div className="sp-send">
          <button type="button" className="button" data-feel="press" disabled={busy} onClick={() => void remove()}>Obriši zauvijek</button>
          <button type="button" className="button-line" data-feel="press" onClick={() => dialog.current?.close()}>Odustani</button>
        </div>
      </dialog>
    </article>
  );
}

export default function List() {
  const [state, setState] = useState<"loading" | "login" | "locked" | "weak" | "open" | "failed">("loading");
  const [offers, setOffers] = useState<Offer[]>([]);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(() => location.hash.slice(1));
  const [note, setNote] = useState("");
  const load = useCallback(() => {
    ask("offers").then((answer) => answer.json()).then((data: { offers: Offer[] }) => { setOffers(data.offers); setState("open"); }, (problem: unknown) => {
      const code = problem instanceof Refused ? problem.code : "server";
      if (code === "login" || code === "locked" || code === "weak") return setState(code);
      setError(why(problem)); setState("failed");
    });
  }, []);
  useEffect(load, [load]);
  useEffect(() => {
    const moved = () => { setOpen(location.hash.slice(1)); scrollTo({ top: 0 }); };
    addEventListener("hashchange", moved);
    return () => removeEventListener("hashchange", moved);
  }, []);
  // The session ran out while the list was open.
  const refused = useCallback((problem: unknown) => { if (problem instanceof Refused && problem.code === "login") setState("login"); }, []);
  const leave = () => { void ask("logout", { method: "POST" }).catch(() => {}).finally(() => { setOffers([]); setState("login"); }); };
  const summary = ({ choice: { shirt, web, social } }: Offer) => [shirt.length && `dres ${shirt.length}`, web.length && `web ${web.length}`, social.length && `Instagram ${social.length}`].filter(Boolean).join(", ");
  return (
    <div className="sp sp-list">
      <header className="sp-header">
        <a href={siteAddress} className="wordmark"><Mark />PK Normal</a>
        {state === "open" && <button type="button" className="text-link" onClick={leave}>Odjava</button>}
      </header>
      <main>
        <h1 className="shout">Ponude sponzora.</h1>
        <p role="status" className="sp-hint">{note}</p>
        {state === "loading" && <p className="sp-lead" role="status">Učitavanje…</p>}
        {state === "failed" && <p className="sp-lead" role="alert">{error} <button type="button" className="text-link" onClick={load}>Pokušaj ponovno</button></p>}
        {(state === "login" || state === "locked" || state === "weak") && <Door locked={state === "login" ? null : state} onOpen={load} />}
        {state === "open" && open && <One key={open} id={open} onRefused={refused} onChanged={(next) => setOffers((old) => old.map((one) => (one.id === next.id ? next : one)))}
          onGone={() => { setOffers((old) => old.filter(({ id }) => id !== open)); setNote("Ponuda je obrisana."); location.hash = ""; }} />}
        {state === "open" && !open && (offers.length ? (
          <>
            <p><a className="button-line" data-feel="press" href={api + "offers.csv"} download>Skini CSV svih ponuda</a></p>
            <ul className="sp-offers">
              {offers.map((offer) => (
                <li key={offer.id}>
                  <a href={"#" + offer.id}>{offer.company}</a>
                  <p><b data-state={offer.status}>{words[offer.status]}</b><br />{offer.number}<br />{when(offer.created_at)}</p>
                  <p>{offer.person}<br />{offer.email}{offer.phone && <><br />{offer.phone}</>}</p>
                  <p>{summary(offer)}<br />{money(offer.amount)}</p>
                </li>
              ))}
            </ul>
          </>
        ) : <p className="sp-lead">Još nema ponuda.</p>)}
      </main>
    </div>
  );
}
