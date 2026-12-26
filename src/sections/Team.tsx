import Arrow from "../components/Arrow";
import { club, players } from "../data/club";
import { useLanguage } from "../i18n/Language";

export default function Team() {
  const { t } = useLanguage();
  return (
    <section className="section team" id="ekipa" aria-labelledby="team-title">
      <header className="section-head">
        <h2 id="team-title">{t("Ekipa")}</h2>
        <p>{t("Ime vodi na profil igrača u Hrvatskom pikado savezu.")}</p>
      </header>
      <ul className="players">
        {players.map((player) => (
          <li key={player.slug}>
            <a href={"https://hps-dart.hr/" + player.slug} target="_blank" rel="noreferrer">
              <span>{player.first} {player.last}</span><Arrow />
            </a>
            {player.role !== "Igrač" && <small>{t(player.role)}</small>}
          </li>
        ))}
      </ul>
      <p className="team-source"><a href={club.sources.team} target="_blank" rel="noreferrer">{t("Profil ekipe u HPS-u")}<Arrow /></a></p>
    </section>
  );
}
