import type { CSSProperties } from "react";
import Arrow from "../components/Arrow";
import { club, players } from "../data/club";
import { breakLines, measure, squad } from "../data/squad";
import { useLanguage } from "../i18n/Language";

const wall = breakLines(squad).flatMap((line) => line.map((player) => ({ ...player, row: measure(line) })));
const longest = Math.max(...squad.map((player) => player.width));
/** "Zajedno" and its translations alone, for phones, and with "Normal"; measured like the players' names. */
const together = { hr: [3.134, 6.373], en: [3.561, 6.8], de: [3.745, 6.984] };
const NORMAL = 3.054;
/** How many em fill the width: alone on a phone's line, and together with the rest of a wide line. */
const fit = (one: number, row: number) => ({ "--one": one, "--row": row }) as CSSProperties;

/** The headline is the section: the names, best leg record first, make one block with "Zajedno Normal." */
export default function Team() {
  const { t, language } = useLanguage();
  const [word, sum] = together[language];
  const captain = players.find((player) => player.role !== "Igrač")!;
  return (
    <section className="section team" id="ekipa" aria-labelledby="team-title">
      <h2 id="team-title">{t("Svatko svoj.")}<span className="sr-only"> {t("Zajedno")} Normal.</span></h2>
      <div className="wall">
        <ol className="players">
          {wall.map((player) => (
            <li key={player.slug} style={fit(longest, player.row)}>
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
        {t(captain.role)}: {captain.first}{"\u00a0"}{captain.last}.{" "}
        {t("Svako ime vodi na profil igrača u Hrvatskom pikado savezu.")}{" "}
        <a href={club.sources.team} target="_blank" rel="noreferrer">{t("Profil ekipe u HPS-u")}<Arrow /></a>
      </p>
    </section>
  );
}
