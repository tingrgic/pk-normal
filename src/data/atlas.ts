import addresses from './club-addresses.json' with { type: 'json' };
import data from './fixtures-2026.json' with { type: 'json' };
export type Fixture = { id: string; startsAt: string; home: string; away: string; kind: 'league' | 'cup'; round: number; venueId: string | null; source: string; result: number[] | null; checked: string };
export type Venue = { id: string; number: string; name: string; address: string; area: string; coordinates: [number, number]; source: string; coordinateSource: string; precision: 'address' | 'venue'; checked?: string };
/** `checked` is the day by which every match had been compared with the federation. */
export const atlasMeta = { year: 2026, season: '2026/27', checked: data.map(f => f.checked).sort()[0], league: '4. liga · skupina B', source: 'https://psgz.hr/ranking-table/831', cupSource: 'https://psgz.hr/ranking-table/859', venueNote: 'Igrališta lige prema registru HPS-a. Moguće promjene provjeri na službenoj stranici utakmice.' };
export const fixtures = data as Fixture[];
export const venues: Venue[] = ([
 { id: 'quattro', number: '01', name: 'CB Quattro', address: 'Zagrebačka 26, Sesvete', area: 'Sesvete', coordinates: [16.1024289,45.8285209], source:'https://hps-dart.hr/normal', coordinateSource:'https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?SingleLine=Zagrebacka%20cesta%2026%2C%20Sesvete%2C%20Croatia&f=json', precision:'address' },
 { id: 'bbf', number: '02', name: 'BBF', address: 'Savska cesta 150, Zagreb', area: 'Knežija', coordinates: [15.9555944,45.7910847], source:'https://hps-dart.hr/bbf-bully-boys', coordinateSource:'https://www.openstreetmap.org/node/919803676', precision:'venue' },
 { id: 'pivana', number: '03', name: 'Pivana', address: 'Ilica 222, Zagreb', area: 'Črnomerec', coordinates: [15.9473690,45.8126659], source:'https://psgz.hr/masters-serija-elektronskog-i-klasicnog-pikada-ekipni-kup', coordinateSource:'https://www.openstreetmap.org/node/2286844151', precision:'venue' },
 { id: 'degusto', number: '04', name: 'CB DeGusto', address: 'Ilica 506, Vrapče, Zagreb', area: 'Vrapče', coordinates: [15.9027403,45.8130519], source:'https://hps-dart.hr/kocka-felga-cvrcak', coordinateSource:'https://www.openstreetmap.org/way/137405864', precision:'address' },
 { id: 'exterium', number: '05', name: 'CB Exterium', address: 'Poljačka 52, Zagreb', area: 'Donja Kustošija', coordinates: [15.9174465,45.8102634], source:'https://hps-dart.hr/exterium-ii', coordinateSource:'https://www.openstreetmap.org/node/1473213336', precision:'venue' },
 { id: 'zapad', number: '06', name: 'Igralište PKZ Voltage', address: 'Ulica Dragutina Golika 44, Zagreb', area: 'Ljubljanica', coordinates: [15.9296678,45.7990662], source:'https://hps-dart.hr/pkz-voltage', coordinateSource:'https://www.openstreetmap.org/way/181445818', precision:'address' },
 { id: 'x', number: '07', name: 'CB X', address: 'Lermanova 49, Zagreb', area: 'Donja Kustošija', coordinates: [15.9201477,45.8076789], source:'https://hps-dart.hr/zagreb', coordinateSource:'https://www.openstreetmap.org/way/398164148', precision:'address' },
 { id: 'hollywood', number: '11', name: 'PK Hollywood', address: 'Ljudevita Posavskog 25D, Zagreb', area: 'Zagreb', coordinates: [16.102027770179,45.811737890268], source:'https://hps-dart.hr/hps-clubs', coordinateSource:'https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?SingleLine=Ljudevita+Posavskog+25D%2C+Zagreb%2C+Croatia&f=json&outFields=Addr_type%2CMatch_addr', precision:'address', checked:'2026-10-16' },
 { id: 'mozart', number: '12', name: 'Svetice 25', address: 'Svetice 25, Zagreb', area: 'Maksimir', coordinates: [16.013444129384,45.814246845345], source:'https://hps-dart.hr/hps-crews', coordinateSource:'https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?SingleLine=Svetice+25%2C+Zagreb%2C+Croatia&f=json&outFields=Addr_type%2CMatch_addr', precision:'address', checked:'2026-10-16' },
{"id": "vrapce", "number": "08", "name": "CB 9", "address": "Ulica Majke Terezije 6, Zagreb", "area": "Vrapče", "coordinates": [15.898612391156, 45.813674654725], "source": "https://hps-dart.hr/vrapce-2", "coordinateSource": "https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?SingleLine=Ulica+Majke+Terezije+6%2C+Zagreb%2C+Croatia&f=json&outFields=Addr_type%2CMatch_addr", "precision": "address", "checked": "2026-10-07"},
{"id": "black-m", "number": "09", "name": "CB Black M", "address": "Zagrebačka cesta 76, Sesvete", "area": "Sesvete", "coordinates": [16.093632120683, 45.827057285154], "source": "https://hps-dart.hr/black-m", "coordinateSource": "https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?SingleLine=Zagreba%C4%8Dka+cesta+76%2C+Sesvete%2C+Croatia&f=json&outFields=Addr_type%2CMatch_addr", "precision": "address", "checked": "2026-10-07"},
{"id": "bulldog", "number": "10", "name": "CB Marko", "address": "Sesvetska cesta 61, Sesvete", "area": "Sesvete", "coordinates": [16.132408924143, 45.823792471019], "source": "https://hps-dart.hr/bulldog-giants", "coordinateSource": "https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?SingleLine=Sesvetska+cesta+61%2C+Zagreb%2C+Croatia&f=json&outFields=Addr_type%2CMatch_addr", "precision": "address", "checked": "2026-10-07"},
] satisfies Venue[]).map(venue => ({ ...venue, coordinates: venue.coordinates as [number, number], checked: addresses.find(address => address.source === venue.source)?.checked || venue.checked || '2026-09-18' }));
export const venueFor = (fixture: Fixture) => venues.find(v => v.id === fixture.venueId);
export const opponent = (f: Fixture) => f.home === 'NORMAL' ? f.away : f.home;
export const ground = (f: Fixture) => f.kind === 'cup' ? 'neutral' : f.home === 'NORMAL' ? 'home' : 'away';
const zagreb = { timeZone: 'Europe/Zagreb' } as const;
export const localDate = (f: Fixture, locale = 'hr-HR') => new Intl.DateTimeFormat(locale, { ...zagreb, weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(f.startsAt));
export const shortDate = (f: Fixture, locale = 'hr-HR') => new Intl.DateTimeFormat(locale, { ...zagreb, weekday: 'short', day: 'numeric', month: 'numeric' }).format(new Date(f.startsAt));
export const localTime = (f: Fixture, locale = 'hr-HR') => new Intl.DateTimeFormat(locale, { ...zagreb, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(f.startsAt));
/** A match night runs for hours, so a fixture stays "next" until this long after its start. */
const MATCH_NIGHT = 5 * 60 * 60 * 1000;
export const isAhead = (f: Fixture, now: number) => !f.result && Date.parse(f.startsAt) + MATCH_NIGHT > now;
/** Undefined once the published season is over: never present an old match as the next one. */
export const nextFixture = (now = Date.now()) => fixtures.filter(f => isAhead(f, now)).sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))[0];
/** Federation scores are home:away. Returned from Normal's side. */
export const outcome = (f: Fixture) => {
  if (!f.result) return null;
  const [ours, theirs] = f.home === 'NORMAL' ? f.result : [f.result[1], f.result[0]];
  return { ours, theirs, verdict: ours > theirs ? 'Pobjeda' : ours < theirs ? 'Poraz' : 'Neriješeno' } as const;
};
export const directions = (place: string) => 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(place);
