import React, { useEffect, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import "../../../styles/fonts.css";
import "../../../styles/main.css";
import "../../../lib/feel/feel.css";
import "../../sponsors.css";
import Arrow from "../../../components/Arrow";
import Mark from "../../../components/Mark";
import { club } from "../../../data/club";
import { LanguageProvider, LanguageSwitcher, useLanguage } from "../../../i18n/Language";
import { registerTranslations } from "../../../i18n/translate";
import catalog from "./catalog.json";

registerTranslations(catalog);

const Outside = ({ href, children }: { href: string; children: ReactNode }) => <p><a href={href} target="_blank" rel="noreferrer">{children}<Arrow /></a></p>;

/** Every sentence here is a fact about the code or a provider; docs/sponsors.md says where each one comes from. */
function Privacy() {
  const { language, t } = useLanguage();
  useEffect(() => {
    // The shared provider names the page after the club in the same round, so ours comes a moment later.
    const timer = setTimeout(() => { document.title = t("Privatnost | PK Normal"); });
    return () => clearTimeout(timer);
  }, [language, t]);
  return (
    <div className="sp sp-list">
      <header className="sp-header">
        <a href={import.meta.env.BASE_URL} className="wordmark"><Mark />PK Normal</a>
        <LanguageSwitcher />
      </header>
      <main className="sp-notice">
        <h1 className="shout">{t("Privatnost.")}</h1>
        <p className="sp-lead">{t("Stranica nema kolačiće ni praćenje. Spremamo samo ono što nam pošalješ.")}</p>

        <h2>{t("Tko vodi stranicu")}</h2>
        <p>{t("Pikado klub Normal iz Zagreba. Za sve o podacima piši na mail kluba.")}</p>
        <p><a href={club.emailHref}>{club.email}</a></p>

        <h2>{t("Kad otvoriš stranicu")}</h2>
        <p>{t("Stranica je na Cloudflareu. Kad je otvoriš, Cloudflare vidi tvoju IP adresu i podatke o pregledniku, da ti je može prikazati i zaštititi od napada. Klub te podatke na svom računu može vidjeti najviše 31 dan.")}</p>
        <Outside href="https://www.cloudflare.com/privacypolicy/">{t("Cloudflareova pravila privatnosti")}</Outside>

        <h2>{t("Što ostaje kod tebe")}</h2>
        <p>{t("Jezik, igre iz brojača i ponuda koju slažeš, zajedno s logom, spremaju se samo u tvom pregledniku. Nestanu kad u njemu obrišeš podatke ove stranice.")}</p>

        <h2>{t("Kad pošalješ ponudu")}</h2>
        <p>{t("Spremamo ono što upišeš, logo i slike ponude, samo da ti klub može odgovoriti. Podaci su na serveru kod Cloudflarea, a popis ponuda otvara samo klub, lozinkom. Ponuda ostaje dok je klub ne obriše.")}</p>
        <p>{t("Pri slanju Cloudflare provjerava da nisi robot i pritom vidi tvoju IP adresu i podatke o pregledniku.")}</p>
        <p>{t("Server broji pokušaje slanja da nas nitko ne zatrpa. IP adresu ne sprema, nego samo njezin otisak. On vrijedi jedan dan, a briše se kad nakon toga stigne sljedeći pokušaj.")}</p>
        <Outside href="https://www.cloudflare.com/turnstile-privacy-policy/">{t("Cloudflareova pravila za tu provjeru")}</Outside>

        <h2>{t("Karta i linkovi")}</h2>
        <p>{t("Interaktivna karta učitava se s OpenFreeMapa tek kad je otvoriš. Tada se tvoj preglednik javlja njihovom serveru. Na stranicama na koje vode naši linkovi vrijede njihova pravila.")}</p>
        <Outside href="https://openfreemap.org/privacy/">{t("Pravila privatnosti OpenFreeMapa")}</Outside>

        <h2>{t("Tvoja prava")}</h2>
        <p>{t("Možeš tražiti da vidiš, ispraviš ili obrišeš svoje podatke. Piši na mail kluba i navedi broj ponude. Ako misliš da s podacima ne postupamo kako treba, možeš se obratiti Agenciji za zaštitu osobnih podataka.")}</p>
        <Outside href="https://azop.hr/zahtjev-za-utvrdivanje-povrede-prava/">{t("Agencija za zaštitu osobnih podataka")}</Outside>
      </main>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<React.StrictMode><LanguageProvider><Privacy /></LanguageProvider></React.StrictMode>);
