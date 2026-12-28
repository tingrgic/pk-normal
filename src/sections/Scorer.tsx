import { lazy, Suspense } from "react";
import Board from "../components/Board";
import { useHashPanel } from "../components/useHashPanel";
import { useLanguage } from "../i18n/Language";

const Counter = lazy(() => import("../counter/Counter"));

export default function Scorer() {
  const { t } = useLanguage();
  const { open, close, panel } = useHashPanel("brojac");
  return (
    <section className="section scorer" id="brojac" ref={panel} tabIndex={-1} aria-label={t("Brojač pikada")} data-open={open}>
      {open ? (
        <Suspense fallback={<p className="loading" role="status">{t("Učitavanje…")}</p>}><Counter onClose={close} /></Suspense>
      ) : (
        <div className="scorer-intro">
          <div>
            <h2 className="shout">{t("Ti bacaj.")} <span>{t("Mi brojimo.")}</span></h2>
            <p className="lead">{t("Upisuješ pogotke, brojač računa ostatak, prosjek i izlaz. Za jednog do deset igrača.")}</p>
            <p>{t("X01 od 301 do 1001, Cricket, Cut-throat, Count Up, Around the Clock i Shanghai. Bez prijave, igra ostaje spremljena na tvom uređaju.")}</p>
            <a className="button" data-feel="press" href="#brojac">{t("Otvori brojač")}</a>
            <noscript><p>{t("Za pokretanje brojača uključi JavaScript u pregledniku.")}</p></noscript>
          </div>
          <Board />
        </div>
      )}
    </section>
  );
}
