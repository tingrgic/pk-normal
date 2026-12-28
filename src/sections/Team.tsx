import { useState } from "react";
import Arrow from "../components/Arrow";
import Dart from "../components/Dart";
import { club, players } from "../data/club";
import { useLanguage } from "../i18n/Language";

export default function Team() {
  const { t } = useLanguage();
  const [shown, setShown] = useState(players[0].initials);
  return (
    <section className="section team" id="ekipa" aria-labelledby="team-title">
      <h2 className="shout" id="team-title">{t("Svatko svoj.")} <span>{t("Zajedno")} <em>Normal.</em></span></h2>
      <div className="team-grid">
        <div>
          <ul className="players">
            {players.map((player) => (
              <li key={player.slug}>
                <a
                  href={"https://hps-dart.hr/" + player.slug}
                  target="_blank"
                  rel="noreferrer"
                  onPointerEnter={() => setShown(player.initials)}
                  onFocus={() => setShown(player.initials)}
                >
                  <span>{player.first} {player.last}</span>
                  {player.role !== "Igrač" && <small>{t(player.role)}</small>}
                  <Dart />
                </a>
              </li>
            ))}
          </ul>
          <p className="team-source">
            {t("Ime vodi na profil igrača u Hrvatskom pikado savezu.")}{" "}
            <a href={club.sources.team} target="_blank" rel="noreferrer">{t("Profil ekipe u HPS-u")}<Arrow /></a>
          </p>
        </div>
        {/* As on the scoreboard, where a player is two letters. */}
        <p className="team-initials" aria-hidden="true"><span key={shown}>{shown}</span></p>
      </div>
    </section>
  );
}
