import Arrow from "../components/Arrow";
import { club } from "../data/club";
import { useLanguage } from "../i18n/Language";

export default function Contact() {
  const { t } = useLanguage();
  const mail = (subject: string) => club.emailHref + "?subject=" + encodeURIComponent(t(subject));
  return (
    <section className="section contact" id="kontakt" aria-labelledby="contact-title">
      <h2 id="contact-title">{t("Kontakt")}</h2>
      <p className="contact-mail"><a className="club-email" href={club.emailHref}>{club.email}</a></p>
      <div className="contact-grid">
        <div>
          <h3>{t("Želiš igrati?")}</h3>
          <p>{t("Javi se mailom ili porukom na Instagramu.")}</p>
          <a className="text-link" href={mail("Želim igrati za PK Normal")}>{t("Piši nam")}</a>
        </div>
        <div id="sponzori">
          <h3>{t("Sponzori")}</h3>
          <p>{t("Klub traži sponzora. Javi se i dogovorit ćemo detalje.")}</p>
          <a className="text-link" href={mail("Sponzorstvo PK Normal")}>{t("Piši nam za sponzorstvo")}</a>
        </div>
        <div>
          <h3>Instagram</h3>
          <p>{t("Slike i novosti iz kluba.")}</p>
          <a className="text-link club-instagram" href={club.instagramHref} target="_blank" rel="noreferrer">{club.instagram}<Arrow /></a>
        </div>
      </div>
    </section>
  );
}
