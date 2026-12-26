import { lazy, Suspense, useState } from "react";
import { downloadCalendar } from "../atlas/calendar";
import Arrow from "../components/Arrow";
import { useHashPanel } from "../components/useHashPanel";
import { useNow } from "../components/useNow";
import { atlasMeta, directions, fixtures, ground, isAhead, localTime, nextFixture, opponent, outcome, shortDate, venueFor, venues, type Fixture } from "../data/atlas";
import { useLanguage } from "../i18n/Language";

const VenueMap = lazy(() => import("../atlas/VenueMap"));
const sides = { home: "doma", away: "u gostima", neutral: "kup, neutralni teren" };

function Row({ match }: { match: Fixture }) {
  const { t, locale } = useLanguage();
  const venue = venueFor(match);
  const score = outcome(match);
  const ahead = isAhead(match, useNow());
  return (
    <li className="match">
      <time dateTime={match.startsAt}>{shortDate(match, locale)}<span>{localTime(match, locale)}</span></time>
      <p className="match-opponent"><strong>{opponent(match)}</strong><span>{t(sides[ground(match)])}</span></p>
      {ahead ? (
        <p className="match-end">
          {venue
            ? <a href={directions(venue.address)} target="_blank" rel="noreferrer">{t(venue.name)}<Arrow /></a>
            : t("Lokacija čeka potvrdu")}
        </p>
      ) : (
        <p className="match-end">
          <a href={match.source} target="_blank" rel="noreferrer">
            {score ? <>{t(score.verdict)} <b>{score.ours}:{score.theirs}</b></> : t("Rezultat na PSGZ-u")}<Arrow />
          </a>
        </p>
      )}
    </li>
  );
}

// Shared projection with public/maps/zagreb-context.svg; see docs/atlas.md.
const project = ([lng, lat]: [number, number]) => [(lng - 15.875) * 2000, (45.852 - lat) * 2870];
function MapPreview() {
  return (
    <svg className="map-preview" viewBox="0 0 560 320" aria-hidden="true">
      <image href={import.meta.env.BASE_URL + "maps/zagreb-context.svg"} width="560" height="320" />
      {[...venues].reverse().map((venue) => {
        const [x, y] = project(venue.coordinates);
        const home = venue.id === "quattro";
        return <circle key={venue.id} cx={x} cy={y} r={home ? 8 : 5} className={home ? "is-home" : undefined} />;
      })}
    </svg>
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
        <h2 id="matches-title">{t("Utakmice")}</h2>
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
            <ul>{(all ? past : past.slice(0, 8)).map((match) => <Row key={match.id} match={match} />)}</ul>
            {past.length > 8 && (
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
      <section className="venues" id="karta" ref={map.panel} tabIndex={-1} aria-labelledby="venues-title">
        {map.open ? (
          <Suspense fallback={<p className="loading" role="status">{t("Učitavanje…")}</p>}>
            <VenueMap initial={nextFixture(now)?.venueId || "quattro"} onClose={map.close} />
          </Suspense>
        ) : (
          <>
            <MapPreview />
            <div className="venues-copy">
              <h3 id="venues-title">{t("Igrališta na karti")}</h3>
              <p>{t("Sva igrališta na kojima igramo ove sezone, s adresama i uputama za dolazak.")}</p>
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
