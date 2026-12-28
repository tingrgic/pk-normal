import type { CSSProperties } from "react";
import Arrow from "../components/Arrow";
import { club, players } from "../data/club";
import { useLanguage } from "../i18n/Language";

/** How many names share a line on wide screens; on phones each has its own. */
const LINES = [2, 2, 2, 3];
const GAP = 0.26;
let next = 0;
const wall = LINES.flatMap((count) => {
  const line = players.slice(next, (next += count));
  const row = line.reduce((sum, player) => sum + player.width, GAP * (line.length - 1));
  return line.map((player) => ({ ...player, row }));
});
/** "Zajedno" and its translations alone, for phones, and with "Normal"; measured like the players' names. */
const together = { hr: [3.134, 6.373], en: [3.561, 6.8], de: [3.745, 6.984] };
const NORMAL = 3.054;
const fit = (one: number, row: number) => ({ "--one": one, "--row": row }) as CSSProperties;

/** The headline is the section: each name at its own size, all of them one block, and the block is Normal. */
export default function Team() {
  const { t, language } = useLanguage();
  const [word, sum] = together[language];
  const captain = players.find((player) => player.role !== "Igrač")!;
  return (
    <section className="section team" id="ekipa" aria-labelledby="team-title">
      <h2 id="team-title">{t("Svatko svoj.")}<span className="sr-only"> {t("Zajedno")} Normal.</span></h2>
      <div className="wall">
        <ul className="players">
          {wall.map((player) => (
            <li key={player.slug} style={fit(player.width, player.row)}>
              <a href={"https://hps-dart.hr/" + player.slug} target="_blank" rel="noreferrer">
                {player.first} {player.last}<i className="dot" />
              </a>
            </li>
          ))}
        </ul>
        <p className="wall-sum" aria-hidden="true">
          <span style={fit(word, sum)}>{t("Zajedno")}</span> <em style={fit(NORMAL, sum)}>Normal<i className="dot" /></em>
        </p>
      </div>
      <p className="team-source">
        {t(captain.role)}: {captain.first} {captain.last}.{" "}
        {t("Ime vodi na profil igrača u Hrvatskom pikado savezu.")}{" "}
        <a href={club.sources.team} target="_blank" rel="noreferrer">{t("Profil ekipe u HPS-u")}<Arrow /></a>
      </p>
    </section>
  );
}
