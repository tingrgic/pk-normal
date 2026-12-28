import { lazy, Suspense, useState } from "react";
import { downloadCalendar } from "../atlas/calendar";
import Arrow from "../components/Arrow";
import { useHashPanel } from "../components/useHashPanel";
import { useNow } from "../components/useNow";
import { atlasMeta, directions, fixtures, ground, isAhead, localTime, nextFixture, opponent, outcome, shortDate, venueFor, venues, type Fixture } from "../data/atlas";
import { useLanguage } from "../i18n/Language";

const VenueMap = lazy(() => import("../atlas/VenueMap"));
/** Played matches shown before "show all". */
const SHOWN = 5;
const sides = { home: "doma", away: "u gostima", neutral: "kup" };

function Row({ match }: { match: Fixture }) {
  const { t, locale } = useLanguage();
  const venue = venueFor(match);
  const score = outcome(match);
  const ahead = isAhead(match, useNow());
  return (
    <li className="match">
      <time dateTime={match.startsAt}>{shortDate(match, locale)}{ahead && <span>{localTime(match, locale)}</span>}</time>
      <p className="match-opponent">{ahead ? opponent(match) : <a href={match.source} target="_blank" rel="noreferrer">{opponent(match)}</a>}</p>
      <p className="match-side">{t(sides[ground(match)])}</p>
      {ahead ? (
        <p className="match-end">
          {venue
            ? <a href={directions(venue.address)} target="_blank" rel="noreferrer">{t(venue.name)}<Arrow /></a>
            : t("Lokacija čeka potvrdu")}
        </p>
      ) : score && <p className="match-end">{t(score.verdict)} <b>{score.ours}:{score.theirs}</b></p>}
    </li>
  );
}

// Shared projection with public/maps/zagreb-context.svg; see docs/atlas.md.
const project = ([lng, lat]: [number, number]) => [(lng - 15.875) * 2000, (45.852 - lat) * 2870];
function MapPreview() {
  const { t } = useLanguage();
  return (
    <div className="map-preview" aria-hidden="true">
      <img src={import.meta.env.BASE_URL + "maps/zagreb-context.svg"} width="560" height="320" alt="" loading="lazy" />
      <svg viewBox="0 0 560 320">
      {[...venues].reverse().map((venue) => {
        const [x, y] = project(venue.coordinates);
        const home = venue.id === "quattro";
        return <image key={venue.id} className={home ? "is-home" : undefined} href={import.meta.env.BASE_URL + "dart-marker.svg"} x={x - (home ? 20 : 12)} y={y - (home ? 47.5 : 28.5)} width={home ? 40 : 24} height={home ? 50 : 30} />;
      })}
      <text x="204" y="140" textAnchor="middle" className="is-place">Zagreb</text>
      <text x="214" y="226" textAnchor="middle" className="is-place">Sava</text>
      <text x="430" y="32" textAnchor="end">CB Quattro, {t("doma")}</text>
      </svg>
    </div>
  );
}

export default function Matches() {
  const { t, language, locale } = useLanguage();
  const now = useNow();
  const map = useHashPanel("karta");
  const [all, setAll] = useState(false);
  const ahead = fixtures.filter((match) => isAhead(match, now));
  const past = fixtures.filter((match) => !isAhead(match, now)).reverse();
  const checked = new Intl.DateTimeFormat(locale, { timeZone: "Europe/Zagreb", day: "numeric", month: "long", year: "numeric" }).format(new Date(atlasMeta.checked + "T12:00:00Z"));
  return (
    <section className="section matches" id="utakmice" aria-labelledby="matches-title">
      <header className="section-head">
        <h2 className="shout" id="matches-title">{t("Utakmice")}</h2>
        <p>{t("{league}, sezona {season}.", { league: t(atlasMeta.league), season: atlasMeta.season })}</p>
      </header>
      <div className="matches-lists">
        {ahead.length > 0 && (
          <div>
            <h3>{t("Slijedi")}</h3>
            <ul>{ahead.map((match) => <Row key={match.id} match={match} />)}</ul>
            <button className="button-line" data-feel="press" onClick={() => downloadCalendar(ahead, language)}>{t("Preuzmi sve u kalendar")}</button>
          </div>
        )}
        {past.length > 0 && (
          <div className="matches-past">
            <h3>{t("Odigrano")}</h3>
            {past.some((match) => !match.result) && (
              <p className="matches-results"><a href={atlasMeta.source} target="_blank" rel="noreferrer">{t("Svi rezultati na PSGZ-u")}<Arrow /></a></p>
            )}
            <ul>{(all ? past : past.slice(0, SHOWN)).map((match) => <Row key={match.id} match={match} />)}</ul>
            {past.length > SHOWN && (
              <button className="button-line" data-feel="press" aria-expanded={all} onClick={() => setAll(!all)}>
                {all ? t("Prikaži manje") : t("Prikaži svih {count}", { count: past.length })}
              </button>
            )}
          </div>
        )}
      </div>
      <p className="matches-source">
        {t("Podaci su s PSGZ-a, provjereni {date} Termini se mogu promijeniti.", { date: checked + (checked.endsWith(".") ? "" : ".") })}{" "}
        <a href={atlasMeta.source} target="_blank" rel="noreferrer">{t("Službeni raspored i tablica")}<Arrow /></a>
      </p>
      <section className={map.open ? "venues is-open" : "venues"} id="karta" ref={map.panel} tabIndex={-1} aria-labelledby="venues-title">
        {map.open ? (
          <Suspense fallback={<p className="loading" role="status">{t("Učitavanje…")}</p>}>
            <VenueMap initial={nextFixture(now)?.venueId || "quattro"} onClose={map.close} />
          </Suspense>
        ) : (
          <>
            <MapPreview />
            <div className="venues-copy">
              <div>
                <h3 className="shout" id="venues-title">{t("Grad je teren.")}</h3>
                <p>{t("Sva igrališta na kojima igramo ove sezone, s adresama i uputama za dolazak.")}</p>
              </div>
              <a className="button-line" data-feel="press" href="#karta">{t("Otvori kartu")}</a>
              <noscript><p>{t("Za kartu uključi JavaScript. Adrese vode na Google karte i bez njega.")}</p></noscript>
            </div>
            <a className="map-credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a>
          </>
        )}
      </section>
    </section>
  );
}
