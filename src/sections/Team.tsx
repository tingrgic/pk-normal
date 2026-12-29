import type { CSSProperties } from "react";
import Arrow from "../components/Arrow";
import { club, players } from "../data/club";
import { breakLines, legsChecked, measure, squad } from "../data/squad";
import { useLanguage } from "../i18n/Language";

const wall = breakLines(squad).flatMap((line) => line.map((player) => ({ ...player, row: measure(line) })));
/** "Zajedno" and its translations alone, for phones, and with "Normal"; measured like the players' names. */
const together = { hr: [3.134, 6.373], en: [3.561, 6.8], de: [3.745, 6.984] };
const NORMAL = 3.054;
const fit = (one: number, row: number) => ({ "--one": one, "--row": row }) as CSSProperties;

/** The headline is the section: names set to the full width, best leg record first, all of them one block. */
export default function Team() {
  const { t, language, locale } = useLanguage();
  const [word, sum] = together[language];
  const captain = players.find((player) => player.role !== "Igrač")!;
  const date = new Intl.DateTimeFormat(locale, { timeZone: "Europe/Zagreb", day: "numeric", month: "long", year: "numeric" }).format(new Date(legsChecked + "T12:00:00Z")).replaceAll(" ", "\u00a0");
  return (
    <section className="section team" id="ekipa" aria-labelledby="team-title">
      <header className="team-head">
        <h2 id="team-title">{t("Svatko svoj.")}<span className="sr-only"> {t("Zajedno")} Normal.</span></h2>
        <p>{t("Igrači redom po postotku dobivenih legova u ligi. Veličina slova ne znači ništa.")}</p>
      </header>
      <div className="wall">
        <ol className="players">
          {wall.map((player) => (
            <li key={player.slug} style={fit(player.width, player.row)}>
              <a href={"https://hps-dart.hr/" + player.slug} target="_blank" rel="noreferrer">
                {player.first} {player.last}<i className="dot" />
              </a>
            </li>
          ))}
        </ol>
        <p className="wall-sum" aria-hidden="true">
          <span style={fit(word, sum)}>{t("Zajedno")}</span> <em style={fit(NORMAL, sum)}>Normal<i className="dot" /></em>
        </p>
      </div>
      <p className="team-source">
        {t("Stanje {date}", { date })}{" "}
        {t(captain.role)}: {captain.first}{"\u00a0"}{captain.last}.{" "}
        {t("Svako ime vodi na profil igrača u Hrvatskom pikado savezu.")}{" "}
        <a href={club.sources.team} target="_blank" rel="noreferrer">{t("Profil ekipe u HPS-u")}<Arrow /></a>
      </p>
    </section>
  );
}
