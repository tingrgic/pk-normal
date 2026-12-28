import { useState } from "react";
import Arrow from "../components/Arrow";
import Dart from "../components/Dart";
import { club, players } from "../data/club";
import { useLanguage } from "../i18n/Language";
import NineDarts from "./NineDarts";

export default function Team() {
  const { t } = useLanguage();
  const [thrown, setThrown] = useState<number | null>(null);
  return (
    <section className="section team" id="ekipa" aria-labelledby="team-title">
      <h2 className="shout" id="team-title">{t("Svatko svoj.")} <span>{t("Zajedno")} <em>Normal.</em></span></h2>
      <div className="team-grid">
        <div>
          <ul className="players" onPointerLeave={() => setThrown(null)} onBlur={() => setThrown(null)}>
            {players.map((player, i) => (
              <li key={player.slug}>
                <a
                  href={"https://hps-dart.hr/" + player.slug}
                  target="_blank"
                  rel="noreferrer"
                  onPointerEnter={(event) => { if (event.pointerType === "mouse") setThrown(i); }}
                  onFocus={() => setThrown(i)}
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
        <NineDarts thrown={thrown} />
      </div>
    </section>
  );
}
