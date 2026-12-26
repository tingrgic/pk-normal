import { useState } from "react";
import Arrow from "../components/Arrow";
import { directions, fixtures, localTime, opponent, shortDate, venues } from "../data/atlas";
import { useLanguage } from "../i18n/Language";
import CityMap from "./CityMap";
import "./atlas.css";

/** Every ground of the season. The list and directions work without the map provider. */
export default function VenueMap({ initial, onClose }: { initial: string; onClose: () => void }) {
  const { t, locale } = useLanguage();
  const [selected, setSelected] = useState(initial);
  const venue = venues.find((item) => item.id === selected)!;
  const matches = fixtures.filter((match) => match.venueId === selected);
  return (
    <div className="venue-map">
      <div className="venue-bar">
        <h3 id="venues-title">{t("Igrališta na karti")}</h3>
        <button className="button-line" data-feel="press" onClick={onClose}>{t("Zatvori kartu")}</button>
      </div>
      <CityMap selected={selected} onSelect={setSelected} />
      <div className="venue-panel">
        <label>
          <span>{t("Igralište")}</span>
          <select value={selected} onChange={(event) => setSelected(event.target.value)}>
            {venues.map((item) => <option key={item.id} value={item.id}>{t(item.name)}</option>)}
          </select>
        </label>
        <div aria-live="polite">
          <p className="venue-address">{venue.address}</p>
          <a className="button" data-feel="press" href={directions(venue.address)} target="_blank" rel="noreferrer">{t("Upute za dolazak")}<Arrow /></a>
          <h4>{t("Naše utakmice ovdje")}</h4>
          <ul>
            {matches.map((match) => (
              <li key={match.id}><time dateTime={match.startsAt}>{shortDate(match, locale)}, {localTime(match, locale)}</time><b>{opponent(match)}</b></li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
