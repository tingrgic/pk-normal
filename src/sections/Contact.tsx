import Arrow from "../components/Arrow";
import { club } from "../data/club";
import { useLanguage } from "../i18n/Language";
import { registerTranslations } from "../i18n/translate";

// The sponsor configurator is off for visitors; see docs/sponsors.md.
if (__SHOW_SPONSORS__) registerTranslations({
  "Ponuda sponzora sprema se na poslužitelju tek kad je pošalješ.": { en: "A sponsor's offer is stored on the server only once it is sent.", de: "Ein Sponsorenangebot wird erst beim Absenden auf dem Server gespeichert." },
  "Složi svoju ponudu": { en: "Put your offer together", de: "Angebot zusammenstellen" },
});

export default function Contact() {
  const { t } = useLanguage();
  const mail = (subject: string) => club.emailHref + "?subject=" + encodeURIComponent(t(subject));
  return (
    <section className="section contact" id="kontakt" aria-labelledby="contact-title">
      <h2 className="shout" id="contact-title">{t("Tvoj sljedeći")} <em>{t("potez.")}</em></h2>
      <div className="contact-grid">
        <div>
          <p className="lead">{t("Imaš dobru ruku? Ili samo dobru volju? Javi se.")}</p>
          <p className="contact-mail"><a className="club-email" href={club.emailHref}>{club.email}</a></p>
        </div>
        <ul>
          <li id="sponzori">
            <h3>{t("Sponzori")}</h3>
            <p>{t("Klub traži sponzora. Javi se i dogovorit ćemo detalje.")}</p>
            {__SHOW_SPONSORS__ ? (
              <>
                <a className="button" data-feel="press" href={import.meta.env.BASE_URL + "sponzori/"}>{t("Složi svoju ponudu")}</a>
                <p><a href={mail("Sponzorstvo PK Normal")}>{t("Piši nam za sponzorstvo")}</a></p>
              </>
            ) : (
              <a className="button" data-feel="press" href={mail("Sponzorstvo PK Normal")}>{t("Piši nam za sponzorstvo")}</a>
            )}
          </li>
          <li>
            <h3>Instagram</h3>
            <p>{t("Slike i novosti iz kluba.")}</p>
            <a className="button" data-feel="press" href={club.instagramHref} target="_blank" rel="noreferrer">{club.instagram}<Arrow /></a>
          </li>
        </ul>
      </div>
    </section>
  );
}
