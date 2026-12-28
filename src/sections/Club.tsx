import Arrow from "../components/Arrow";
import { club } from "../data/club";
import { directions } from "../data/atlas";
import { useLanguage } from "../i18n/Language";

export default function Club() {
  const { t } = useLanguage();
  return (
    <section className="section club" id="o-klubu" aria-labelledby="club-title">
      <h2 className="shout" id="club-title">{t("Novo ime.")} <span>{t("Isti")} <em>{t("gušt.")}</em></span></h2>
      <dl>
        <div><dt>{t("Domaće igralište")}</dt><dd>{club.venue}<span>{club.address}</span></dd><dd><a href={directions("CB Quattro, " + club.address)} target="_blank" rel="noreferrer">{t("Upute za dolazak")}<Arrow /></a></dd></div>
        <div><dt>{t("Liga")}</dt><dd>{t(club.competition)}</dd></div>
        <div><dt>{t("Član PSGZ-a")}</dt><dd>{t("od {date}", { date: t(club.admission) })}</dd><dd><a href={club.sources.admission} target="_blank" rel="noreferrer">{t("Objava saveza")}<Arrow /></a></dd></div>
      </dl>
    </section>
  );
}
