import { lazy, Suspense } from "react";
import Arrow from "./components/Arrow";
import Mark from "./components/Mark";
import Navigation from "./components/Navigation";
import { returnToTop } from "./components/returnToTop";
import { useNow } from "./components/useNow";
import { club } from "./data/club";
import { useLanguage } from "./i18n/Language";
import Club from "./sections/Club";
import Contact from "./sections/Contact";
import Hero from "./sections/Hero";
import Moods from "./sections/Moods";
import Matches from "./sections/Matches";
import Scorer from "./sections/Scorer";
import Team from "./sections/Team";

const HiddenTools = __SHOW_SHOP__ || __SHOW_DUELS__ ? lazy(() => import("./hidden/HiddenTools")) : null;

export default function App() {
  const { t } = useLanguage();
  const year = new Intl.DateTimeFormat("en", { timeZone: "Europe/Zagreb", year: "numeric" }).format(useNow());
  return (
    <>
      <Navigation />
      <main id="main">
        <Hero />
        <Moods />
        <Matches />
        <Team />
        <Club />
        <Scorer />
        {HiddenTools && <Suspense><HiddenTools /></Suspense>}
        <Contact />
      </main>
      <footer className="footer">
        <a href="#pocetak" className="wordmark" onClick={returnToTop}><Mark />PK Normal</a>
        {__SHOW_SPONSORS__
          ? <p>{t("Stranica nema kolačiće ni praćenje. Jezik i igre iz brojača spremaju se samo u tvom pregledniku. Interaktivna karta učitava se s OpenFreeMapa tek kad je otvoriš.")} {t("Ponuda sponzora sprema se na poslužitelju tek kad je pošalješ.")}</p>
          : <p>{t("Stranica nema kolačiće ni praćenje. Jezik i igre iz brojača spremaju se samo u tvom pregledniku. Interaktivna karta učitava se s OpenFreeMapa tek kad je otvoriš.")}</p>}
        <ul>
          <li>© {year} PK Normal</li>
          <li><a href={club.sources.club} target="_blank" rel="noreferrer">{t("Klub u HPS-u, reg. br. {number}", { number: club.registration })}<Arrow /></a></li>
          {__SHOW_SPONSORS__ && <li><a href={`${import.meta.env.BASE_URL}privatnost/`}>{t("Privatnost")}</a></li>}
          <li><a href="#pocetak" onClick={returnToTop}>{t("Na vrh")}<Arrow direction="up" /></a></li>
        </ul>
      </footer>
    </>
  );
}
