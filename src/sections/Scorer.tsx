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
            <p>{t("Odaberi 501, 301, Cricket ili neku drugu igru. Prijava ne treba, a započetu igru možeš nastaviti kasnije na istom uređaju.")}</p>
            <a className="button" data-feel="press" href="#brojac">{t("Otvori brojač")}</a>
            <noscript><p>{t("Za pokretanje brojača uključi JavaScript u pregledniku.")}</p></noscript>
          </div>
          <Board />
        </div>
      )}
    </section>
  );
}
