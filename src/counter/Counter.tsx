import { useLanguage } from "../i18n/Language";
import { counted } from "../i18n/translate";
import { useEffect, useMemo, useRef, useState } from "react";
import Arrow from "../components/Arrow";
import { shut } from "../lib/feel/presence";
import { useWakeLock } from "./useWakeLock";
import { MODES, TARGETS, SAVE_KEY, advance, hitLabel, isCricket, parseSession, replay, shuffled, statistics } from "./engine";
import type { Config, Player, Session } from "./engine";
import "./counter.css";
import {VisitTable, MatchSummary} from "./Statistics";

const defaultConfig: Config = {
  mode: "x01", start: 501, entry: "open", out: "double", rounds: 8,
  players: [{ id: "p1", name: "Igrač 1", tag: "", generatedName: true }, { id: "p2", name: "Igrač 2", tag: "", generatedName: true }],
};
const modeName = (c: Config) => c.mode === "x01" ? String(c.start) : MODES.find(m => m.id === c.mode)!.name;
// For this visit only: the setup in progress, and the game itself where storage is blocked.
const visit: { config?: Config; session?: Session | null } = {};
function readSaved() {
  if (visit.session !== undefined) return visit.session;
  try { return parseSession(localStorage.getItem(SAVE_KEY)); } catch { return null; }
}
/** The lowest "Igrač N" nobody at the table has. */
function nextNumber(players: Player[]) {
  const taken = new Set(players.filter(p => p.generatedName).map(p => Number(p.name.split(" ").at(-1))));
  let number = 1;
  while (taken.has(number)) number++;
  return number;
}

export default function Counter({ onClose }: { onClose: () => void }) {
  const { t, language, locale } = useLanguage();
  const playerName = (p: Player) => p.generatedName ? t("Igrač") + " " + p.name.split(" ").at(-1) : p.name;

  const [session, setSession] = useState<Session | null>(readSaved);
  const [resume, setResume] = useState(() => {
    // Coming back from the map or the menu goes straight on; a new visit asks first.
    const saved = readSaved();
    return !!saved && (visit.session === undefined || replay(saved).winners.length > 0);
  });
  const [config, setConfig] = useState<Config>(() => readSaved()?.config || visit.config || defaultConfig);
  const [step, setStep] = useState<"setup" | "order">("setup");
  const [order, setOrder] = useState<"bull" | "random" | "list">("bull");
  const [ordered, setOrdered] = useState<Player[]>([]);
  const [multiplier, setMultiplier] = useState<1 | 2 | 3>(1);
  const [storageError, setStorageError] = useState(false);
  const confirm = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const pad = useRef<HTMLDivElement>(null);
  const handover = useRef<HTMLButtonElement>(null);
  const stats = useMemo(() => session ? statistics(session) : [], [session]);
  const game = useMemo(() => session ? replay(session) : null, [session]);

  useEffect(() => { visit.config = config; }, [config]);
  // The third dart disables the pad and the handover button disables itself, which would drop
  // keyboard focus on the page body. Hand it to the control that comes next.
  const waiting = !!game?.turnOver && !game.winners.length;
  const waited = useRef(waiting);
  useEffect(() => {
    if (waited.current === waiting) return;
    waited.current = waiting;
    const lost = !document.activeElement || document.activeElement === document.body || document.activeElement.matches(":disabled, :disabled *");
    if (!lost || resume) return;
    if (waiting) handover.current?.focus({ preventScroll: true });
    else pad.current?.querySelector("button")?.focus({ preventScroll: true });
  }, [waiting, resume]);
  /** A new step starts at the top, for the eyes and for the keyboard. */
  function toTop() {
    requestAnimationFrame(() => {
      heading.current?.scrollIntoView({ block: "start" });
      heading.current?.focus({ preventScroll: true });
    });
  }
  useEffect(() => {
    visit.session = session;
    if (!session) return;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(session)); setStorageError(false); }
    catch { setStorageError(true); }
  }, [session]);
  function begin(players = ordered) {
    const clean = players.map(p => ({ ...p, name: p.name.trim(), tag: "" }));
    setSession({ version: 1, config: { ...config, players: clean }, actions: [] });
    setResume(false); setMultiplier(1); toTop();
  }
  function updatePlayer(id: string, change: Partial<Player>) {
    setConfig(c => ({ ...c, players: c.players.map(p => p.id === id ? { ...p, ...change } : p) }));
  }
  function move(index: number, direction: number) {
    setOrdered(list => {
      const result = [...list];
      [result[index], result[index + direction]] = [result[index + direction], result[index]];
      return result;
    });
  }
  function hit(number: number, fixed?: 1 | 2) {
    if (!session || !game || game.turnOver) return;
    const action = { type: "dart" as const, hit: { number, multiplier: fixed || multiplier } };
    if (advance(game, action, session.config) === game) return;
    setSession({ ...session, actions: [...session.actions, action] });
    setMultiplier(1);
  }
  async function newGame() {
    if (session) setConfig(session.config);
    setSession(null); setResume(false); setStep("setup"); setMultiplier(1);
    try { localStorage.removeItem(SAVE_KEY); } catch { setStorageError(true); }
    // Until the dialog has left, the page under it cannot take focus.
    if (confirm.current) await shut(confirm.current);
    toTop();
  }
  // One player, or an order the group already agreed on, needs no extra step.
  const needsOrder = config.players.length > 1 && order !== "list";
  const current = game?.players[game.active];
  const playing = session && game && !resume;
  useWakeLock(!!playing && !game.winners.length);
  const mode = MODES.find(m => m.id === (playing ? session.config.mode : config.mode))!;
  const rules = <details className="counter-rules"><summary>{t("Pravila igre i objašnjenje izračuna ")}<span aria-hidden="true">+</span></summary>
    <p>{t(mode.rule)}</p><p>{t("Bull: vanjski 25, unutarnji 50. Promašaj ili ispala strelica: 0. Ovdje svi igraju pojedinačno; do 10 igrača. Nema vremenskog ograničenja.")}</p>
    <p>{t("U igrama od 301 do 1001 upiši stvarno pogođeno polje, čak i kad igra još nije otvorena. Brojač primjenjuje odabrani ulaz i izlaz.")}</p>
    <p>{t("AVG je broj priznatih bodova podijeljen brojem stvarno bačenih strelica, puta tri. Promašaji se broje; u igrama od 301 do 1001 prebačaj poništava bodove cijele ruke, ali bačene strelice ostaju u nazivniku. Strelice prije double ulaza ne donose bodove.")}</p>
    <p>{t("AVG prvih 9 koristi samo prvih devet stvarno bačenih strelica; ako ih je manje, računa se dostupni broj prikazan uz prosjek. U ostalim igrama, kao što su Cricket i Shanghai, prosjek prikazuje vrijednost pogođenih polja, ne kazne ili zatvaranja.")}</p>
    <p>{t("Najveći checkout je zbroj završne pobjedničke ruke u ovoj partiji. Checkout učinak je broj uspješnih izlaza / broj strelica bačenih kad je preostali rezultat bilo moguće završiti jednom strelicom, prema odabranom izlazu. Ne zaključujemo kamo je igrač ciljao.")}</p>
    <p>{t("Redoslijed unosa je bitan: 112 → T20 → 52 → 2 → 50 → 13 → 37. Prije posljednje strelice bull je mogao završiti partiju: checkout učinak je 0/1. Poništi zadnji unos vraća i statistiku. Normal out dopušta bilo koje polje; double out samo double ili bull 50, master out i triple.")}</p>
  </details>;
  return <div className="counter">
    <section id="counter-main" className="counter-main">
      <div className="counter-heading">
        <h2 ref={heading} tabIndex={-1}>{playing ? t(modeName(session.config)) : t("Brojač")}</h2>
        <button className="button-line" data-feel="press" onClick={onClose}>{t("Zatvori brojač")}</button>
      </div>
      {storageError && <p role="status" className="counter-alert">{t("Spremanje nije dostupno u ovom pregledniku. Ostavi stranicu otvorenom da igra ostane sačuvana.")}</p>}
      {resume && session && game ? <section className="resume-panel" aria-labelledby="resume-title">
        <p className="counter-small">{t("Spremljeno na ovom uređaju")}</p>
        <h2 id="resume-title">{t("Imaš započetu igru")}</h2>
        <p>{t(modeName(session.config))} · {session.config.players.map(p => playerName(p)).join(", ")}</p>
        <p>{game.winners.length ? t("Završena igra") : t("Krug ") + game.round + t(" · Na redu: ") + playerName(game.players[game.active])}</p>
        <div className="counter-actions"><button data-feel="press" className="counter-primary" onClick={() => { setResume(false); toTop(); }}>{t("Nastavi igru")}</button><button data-feel="press" className="counter-secondary" onClick={() => confirm.current?.showModal()}>{t("Nova igra")}</button></div>
      </section> : !playing ? <>
        {step === "setup" ? <form onSubmit={e => {
          e.preventDefault();
          setOrdered(order === "random" ? shuffled(config.players) : [...config.players]);
          if (!needsOrder) { begin(config.players); return; }
          setStep("order"); toTop();
        }}>
          <div className="counter-setup-grid">
            <section className="setup-mode">
              <h2 className="counter-section-title">{t("Igra")}</h2>
              <div className="mode-grid">{MODES.map(m => <button key={m.id} type="button" className={"mode-option " + (config.mode === m.id ? "selected" : "")} aria-pressed={config.mode === m.id} onClick={() => setConfig(c => ({ ...c, mode: m.id, rounds: m.id === "shanghai" ? 7 : 8 }))}>
                <span>{m.id === "x01" ? "301 / 501 / …" : t(m.name)}</span><small>{t(m.subtitle)}</small><span className="mode-target" aria-hidden="true" />
              </button>)}</div>
              <div className="game-options">
                {config.mode === "x01" && <>
                  <label>{t("Početni rezultat")}<select value={config.start} onChange={e => setConfig(c => ({ ...c, start: Number(e.target.value) }))}>{[301, 501, 701, 901, 1001].map(n => <option key={n}>{n}</option>)}</select></label>
                  <label>{t("Ulaz")}<select value={config.entry} onChange={e => setConfig(c => ({ ...c, entry: e.target.value as Config["entry"] }))}><option value="open">{t("Normal in · bilo koje polje")}</option><option value="double">{t("Double in · dvostruko")}</option></select></label>
                  <label>{t("Izlaz")}<select value={config.out} onChange={e => setConfig(c => ({ ...c, out: e.target.value as Config["out"] }))}><option value="double">{t("Double out · dvostruko")}</option><option value="open">{t("Normal out · bilo koje polje")}</option><option value="master">{t("Master out · double ili triple")}</option></select></label>
                </>}
                {(config.mode === "countup" || config.mode === "shanghai") && <label>{t("Broj krugova")}<select value={config.rounds} onChange={e => setConfig(c => ({ ...c, rounds: Number(e.target.value) }))}>{(config.mode === "shanghai" ? [7, 10, 20] : [5, 8, 10, 15, 20]).map(n => <option key={n}>{n}</option>)}</select></label>}
              </div>
            </section>
            <section className="setup-players">
              <h2 className="counter-section-title">{t("Igrači")}<small>{config.players.length} / 10</small></h2>
              <p className="counter-muted">{t("Ime po želji. Za trening je dovoljan jedan igrač.")}</p>
              <div className="player-edit-list">{config.players.map((p, i) => <div className="player-edit" key={p.id}>
                <span className="counter-player-number">{(i + 1) + "."}</span>
                <label><span className="sr-only">{t("Ime igrača ")}{i + 1}</span><input required maxLength={24} pattern=".*\S.*" value={playerName(p)} onChange={e => updatePlayer(p.id, { name: e.target.value, generatedName: false })} autoComplete="off" /></label>
                <button type="button" className="remove-player" aria-label={t("Ukloni igrača ") + (i + 1)} disabled={config.players.length === 1} onClick={() => setConfig(c => ({ ...c, players: c.players.filter(q => q.id !== p.id) }))}>×</button>
              </div>)}</div>
              <button data-feel="press" type="button" className="add-player" disabled={config.players.length === 10} onClick={() => setConfig(c => ({ ...c, players: [...c.players, { id: "p" + Date.now(), name: "Igrač " + nextNumber(c.players), tag: "", generatedName: true }] }))}>{t("+ Dodaj igrača ")}<small>{config.players.length === 10 ? t("Popis je pun") : t("Do 10 igrača")}</small></button>
              {config.players.length > 1 && <label className="order-label">{t("Tko prvi baca?")}<select value={order} onChange={e => setOrder(e.target.value as typeof order)}><option value="bull">{t("Najbliži bullu")}</option><option value="random">{t("Nasumični redoslijed")}</option><option value="list">{t("Redoslijed s popisa")}</option></select></label>}
              <button data-feel="press" className="counter-primary setup-submit" type="submit">{needsOrder ? t("Dogovori redoslijed") : t("Počni igru")}</button>
            </section>
          </div>
        </form> : <section className="order-panel">
          <h2>{order === "bull" ? t("Tko je najbliže bullu?") : order === "random" ? t("Izvučeni redoslijed") : t("Redoslijed")}</h2>
          <p>{order === "bull" ? t("Svatko baca jednu strelicu prema bullu. Strelicama uz imena složi poredak od najbližeg prema najdaljem. Izjednačeni igrači bacaju ponovno.") : t("Prvi na popisu prvi baca. Redoslijed možeš prilagoditi prije početka.")}</p>
          <ol className="order-list">{ordered.map((p, i) => <li key={p.id}><span className="counter-small">{(i + 1) + "."}</span><strong>{playerName(p)}</strong><button disabled={i === 0} onClick={() => move(i, -1)} aria-label={t("Pomakni {name} gore", {name:playerName(p)})}><Arrow direction="up" /></button><button disabled={i === ordered.length - 1} onClick={() => move(i, 1)} aria-label={t("Pomakni {name} dolje", {name:playerName(p)})}><Arrow direction="down" /></button></li>)}</ol>
          <div className="counter-actions"><button data-feel="press" className="counter-primary" onClick={() => begin()}>{t("Počni igru")}</button>{order === "random" && <button data-feel="press" className="counter-secondary" onClick={() => setOrdered(shuffled(ordered))}>{t("Ponovno izvuci")}</button>}<button data-feel="press" className="counter-secondary" onClick={() => { setStep("setup"); toTop(); }}>{t("Uredi postavke")}</button></div>
        </section>}
        <p className="counter-footnote">{t("Bez prijave. Igra se sprema samo u ovom pregledniku. Nazive i rezultate ne šaljemo na poslužitelj.")}</p>
      </> : <>
        <div className="match-bar"><span className="counter-small">{t("Krug ")}{game.round}{["countup", "shanghai"].includes(session.config.mode) ? " / " + session.config.rounds : ""}</span><span>{session.config.mode === "x01" ? (session.config.entry === "double" ? "Double in" : "Normal in") + " / " + ({ open: "Normal out", double: "Double out", master: "Master out" }[session.config.out]) : t(mode.subtitle)}</span><button onClick={() => confirm.current?.showModal()}>{t("Nova igra")}</button></div>
        <div className="match-grid">
          <section className="throw-station" aria-label={t("Unos rezultata")}>
            {game.winners.length > 0 ? <div className="winner-panel" role="status">
              <span className="counter-now">{game.winners.length > 1 ? t("Podijeljena pobjeda") : t("Pobjeda")}</span>
              <h2>{game.players.filter(p => game.winners.includes(p.id)).map(p => playerName(p)).join(", ")}</h2>
              <p>{t(game.notice)}</p><button data-feel="press" className="counter-primary" onClick={() => { setSession({ ...session, actions: [] }); setMultiplier(1); }}>{t("Još jedna igra")}</button>
            </div> : <div className={"current-player " + (game.bust ? "is-bust" : "")}>
              <div><span className="counter-now">{t("Na redu")}</span><h2>{playerName(current!)}</h2></div>
              <div className="current-total"><strong>{session.config.mode === "clock" ? current!.target === 21 ? "BULL" : current!.target : current!.score}</strong><span className="counter-small">{session.config.mode === "clock" ? t("Sljedeći cilj") : session.config.mode === "x01" ? t("Preostalo") : t("Bodova")}</span></div>
              {session.config.mode === "shanghai" && <p className="round-target">{t("U ovom krugu vrijedi samo ")}<strong>{game.round}</strong>.</p>}
              {session.config.mode === "x01" && !current!.opened && <p className="round-target">{t("Za početak pogodi double.")}</p>}
            </div>}
            <div className="dart-slots" aria-label={t("Strelice u ovom potezu")}>{[0, 1, 2].map(i => <div key={i} className={game.hits[i] ? "filled" : ""}><small>{i + 1}.</small><span>{game.hits[i] ? t(hitLabel(game.hits[i])) : "—"}</span></div>)}</div>
            <p className="throw-status" role="status" aria-live="polite">{t(game.notice) || (game.turnOver ? t("Potez završen. Izvadi strelice pa nastavi.") : t("Unesi {number}. strelicu", { number: game.hits.length + 1 }) + " · " + playerName(current!) + (session.config.mode === "x01" ? " · " + current!.score + t(" preostalo") : ""))}</p>
            {!game.winners.length && <>
              {isCricket(session.config.mode) && <div className="current-marks" role="group" aria-label={t("Cricket oznake: ") + playerName(current!)}>{TARGETS.map((n, i) => <div key={n} role="img" className={current!.marks[i] === 3 ? "closed" : ""} aria-label={(n === 25 ? "Bull" : n) + ": " + current!.marks[i] + t(" od 3 oznake")}><small aria-hidden="true">{n === 25 ? "BULL" : n}</small><strong aria-hidden="true">{["—", "/", "×", "⊗"][current!.marks[i]]}</strong></div>)}</div>}
              <fieldset className="score-pad" disabled={game.turnOver}><legend className="sr-only">{t("Pogođeno polje")}</legend>
                <div className="multipliers">{([1, 2, 3] as const).map(m => <button key={m} data-feel="press" type="button" aria-pressed={multiplier === m} onClick={() => setMultiplier(m)}>{["", "Single ×1", "Double ×2", "Triple ×3"][m]}</button>)}</div>
                <div ref={pad} className={"number-pad " + (isCricket(session.config.mode) ? "cricket-pad" : "")}>{(isCricket(session.config.mode) ? TARGETS.slice(0, 6) : Array.from({ length: 20 }, (_, i) => 20 - i)).map(n => <button key={n} data-feel="press" type="button" onClick={() => hit(n)} aria-label={t(hitLabel({ number: n, multiplier }))}>{n}</button>)}</div>
                <div className="bull-pad"><button type="button" data-feel="press" onClick={() => hit(25, 1)}>25 <small>BULL</small></button><button type="button" data-feel="press" onClick={() => hit(25, 2)}>50 <small>BULL</small></button><button type="button" data-feel="press" onClick={() => hit(0, 1)}>0 <small>{t("Promašaj")}</small></button></div>
              </fieldset>
              <button ref={handover} data-feel="press" className="counter-primary next-player" disabled={!game.turnOver} onClick={() => { setSession({ ...session, actions: [...session.actions, { type: "next" }] }); setMultiplier(1); }}>
                {game.turnOver && game.active === game.players.length - 1 && ["countup", "shanghai"].includes(session.config.mode) && game.round === session.config.rounds ? t("Prikaži rezultat") : t("Sljedeći: ") + playerName(game.players[(game.active + 1) % game.players.length])}
              </button>
            </>}
            <button data-feel="press" className="undo-score counter-secondary" disabled={!session.actions.length} onClick={() => { setSession({ ...session, actions: session.actions.slice(0, -1) }); setMultiplier(1); }}>{t("Poništi zadnji unos")}</button>
            <p className="counter-muted pad-hint">{t("Za double ili triple prvo odaberi množitelj, zatim broj. Množitelj se nakon unosa vraća na single. Bull tipke uvijek vrijede 25 / 50.")}</p>
          </section>
          <aside className="match-scoreboard" aria-label={t("Rezultati igrača")}>
            <h2 className="counter-section-title">{t("Rezultat")}</h2>
            <ol className="score-list">{game.players.map((p, i) => <li key={p.id} className={i === game.active ? "active" : ""} aria-current={i === game.active ? "true" : undefined}>
              <span className="score-name">{playerName(p)}<small>{counted(p.darts, "dart", language)} · AVG {(stats[i]?.average ?? 0).toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {i === game.active && !game.winners.length ? t("· na redu") : ""}</small></span><strong>{session.config.mode === "clock" ? p.target > 20 ? p.target === 21 ? "BULL" : "✓" : p.target : p.score}</strong>
            </li>)}</ol>
            {isCricket(session.config.mode) && <div className="cricket-table-wrap" role="region" aria-label={t("Cricket oznake, tablica se može pomicati vodoravno")} tabIndex={0}><table className="cricket-table"><caption>{t("Polja / tri oznake zatvaraju broj")}</caption><thead><tr><th scope="col">{t("Cilj")}</th>{game.players.map(p => <th key={p.id} scope="col">{playerName(p)}</th>)}</tr></thead><tbody>{TARGETS.map((n, j) => <tr key={n}><th scope="row">{n === 25 ? "BULL" : n}</th>{game.players.map(p => <td key={p.id} className={p.marks[j] === 3 ? "closed" : ""} aria-label={p.marks[j] + t(" od 3 oznake")}><span aria-hidden="true">{["—", "/", "×", "⊗"][p.marks[j]]}</span></td>)}</tr>)}</tbody></table></div>}

            <p className="counter-footnote">{storageError ? t("Igra traje dok je ova stranica otvorena.") : t("Automatski spremljeno na ovom uređaju. Možeš zatvoriti brojač i nastaviti kasnije.")}</p>
          </aside>
        </div>
        <VisitTable session={session} stats={stats} playerName={playerName} />
        <MatchSummary session={session} stats={stats} playerName={playerName} finished={game.winners.length>0} />
      </>}
      {rules}
    </section>
    <dialog ref={confirm} data-feel="dialog" onCancel={(e) => { e.preventDefault(); void shut(e.currentTarget); }} className="counter-confirm" aria-labelledby="confirm-title"><h2 id="confirm-title">{t("Nova igra?")}</h2><p>{t("Trenutni rezultat bit će zamijenjen. Želiš li nastaviti?")}</p><div className="counter-actions"><button data-feel="press" className="counter-secondary" autoFocus onClick={() => confirm.current && void shut(confirm.current)}>{t("Zadrži igru")}</button><button data-feel="press" className="counter-primary" onClick={newGame}>{t("Nova igra")}</button></div></dialog>
  </div>;
}
