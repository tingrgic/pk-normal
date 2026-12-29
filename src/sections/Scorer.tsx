import Board from "../components/Board";
import { Missing, usePart } from "../components/usePart";
import { useLanguage } from "../i18n/Language";

export default function Scorer() {
  const { t } = useLanguage();
  const counter = usePart("brojac", () => import("../counter/Counter"));
  return (
    <section className="section scorer" id="brojac" ref={counter.panel} tabIndex={-1} aria-label={t("Brojač pikada")} data-open={counter.open}>
      {counter.open ? counter.render({ onClose: counter.close }) : (
        <div className="scorer-intro">
          <div>
            <h2 className="shout">{t("Ti bacaj.")} <span>{t("Mi brojimo.")}</span></h2>
            <p className="lead">{t("Upisuješ pogotke, brojač računa ostatak, prosjek i izlaz. Za jednog do deset igrača.")}</p>
            <p>{t("Odaberi 501, 301, Cricket ili neku drugu igru. Prijava ne treba, a započetu igru možeš nastaviti kasnije na istom uređaju.")}</p>
            {counter.missing
              ? <Missing button="button">{t("Brojač se nije učitao. Provjeri vezu i pokušaj ponovno.")}</Missing>
              : <a className="button" data-feel="press" href="#brojac">{t("Otvori brojač")}</a>}
            <noscript><p>{t("Za pokretanje brojača uključi JavaScript u pregledniku.")}</p></noscript>
          </div>
          <Board />
        </div>
      )}
    </section>
  );
}
