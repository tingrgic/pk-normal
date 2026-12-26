import { useRef, useState } from "react";
import Arrow from "../components/Arrow";
import { club } from "../data/club";
import { directions } from "../data/atlas";
import { useLanguage } from "../i18n/Language";

type Mood = { name: string; text: string };
const first: Mood = { name: "Skoro precizni", text: "Plan je bio dobar. Meta ima svoju verziju." };

/** The club's 180 self-descriptions, one at a time. The rest load on the first request. */
function Moods() {
  const { t } = useLanguage();
  const [mood, setMood] = useState(first);
  const [offline, setOffline] = useState(false);
  const deck = useRef<Mood[]>([]);
  async function next() {
    if (!deck.current.length) {
      const { rhythm } = await import("../data/rhythm");
      const shuffled = rhythm.filter((item) => item.name !== mood.name);
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }
      deck.current = shuffled;
    }
    setMood(deck.current.pop()!);
    setOffline(false);
  }
  return (
    <div className="moods">
      <h3>{t("Kakvi smo danas")}</h3>
      <div aria-live="polite" aria-atomic="true">
        <p className="mood-name">{t(mood.name)}</p>
        <p className="mood-text">{t(mood.text)}</p>
        {offline && <p className="mood-error">{t("Opis se nije učitao. Provjeri vezu i pokušaj ponovno.")}</p>}
      </div>
      <button className="button-line" data-feel="press" onClick={() => void next().catch(() => setOffline(true))}>{t("Ipak nismo")}</button>
    </div>
  );
}

export default function Club() {
  const { t } = useLanguage();
  return (
    <section className="section club" id="o-klubu" aria-labelledby="club-title">
      <header className="section-head"><h2 id="club-title">{t("Klub")}</h2></header>
      <div className="club-grid">
        <div className="club-copy">
          <p className="lead">{t("Drugi igraju pikado. Mi ga dišemo, jedemo i živimo. Strelice ipak vadimo iz tanjura.")}</p>
          <dl>
            <div><dt>{t("Liga")}</dt><dd>{t(club.competition)}</dd></div>
            <div><dt>{t("Domaće igralište")}</dt><dd>{club.venue}, {club.address}<br /><a href={directions("CB Quattro, " + club.address)} target="_blank" rel="noreferrer">{t("Upute za dolazak")}<Arrow /></a></dd></div>
            <div><dt>{t("Član PSGZ-a")}</dt><dd>{t("od {date}", { date: t(club.admission) })}<br /><a href={club.sources.admission} target="_blank" rel="noreferrer">{t("Objava saveza")}<Arrow /></a></dd></div>
          </dl>
        </div>
        <Moods />
      </div>
    </section>
  );
}
