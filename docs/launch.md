# Stranica na pravoj domeni

Stranica je od 31. 12. 2026. na <https://pikadonormal.com/>. Drži je Cloudflare Pages, a gradi iz ovog repozitorija: svaki
push na `main` je nova objava.

## 1. Objava

- [ ] `pnpm install --frozen-lockfile && pnpm test`
- [ ] Pregledati `pnpm preview` na mobitelu i računalu.
- [ ] Nakon pusha pogledati `/`, `/sponzori/`, `/privatnost/`, `/#karta`, `/#brojac`, nepostojeću adresu (404) i kako
      izgleda link poslan u WhatsApp.

Push se objavi sam samo ako Cloudflareova aplikacija na GitHubu ima pristup ovom repozitoriju. Ako se u **Deployments** ne
pojavi ništa novo, pogledati na GitHubu **Settings → Applications → Cloudflare Workers and Pages → Configure → Repository
access**.

Ako objava nešto pokvari, u Cloudflareu pod **Workers & Pages → pk-normal → Deployments** kod zadnje dobre odabrati
**Rollback to this deployment**. To vrijedi do sljedećeg pusha.

## 2. Domena i postavke

Domena i stranica su na istom Cloudflare računu kao i server za ponude. Ove postavke ne stoje u repozitoriju:

| Gdje u Cloudflareu | Što |
| --- | --- |
| Workers & Pages → `pk-normal` | ovaj repozitorij, samo grana `main`; naredba `pnpm build`, mapa `dist` |
| isto, varijable | `SITE_URL=https://pikadonormal.com/`, `NODE_VERSION=24` |
| isto, Custom domains | `pikadonormal.com` |
| domena, DNS | `CNAME` na `pk-normal.pages.dev`; `www` ima `AAAA` `100::`, jer samo preusmjerava |
| domena, Rules | `www` vodi na `pikadonormal.com`; iz odgovora se miču zaglavlja `NEL` i `Report-To`, koja dodaje Pages |
| domena, uključeno | Always Use HTTPS |
| domena, isključeno | Email Address Obfuscation, Network Error Logging |
| Web Analytics → `pikadonormal.com` → Manage site | Disable |
| domena, Browser Cache TTL | Respect Existing Headers, jer o spremanju odlučuje `public/_headers` |

Isključeno mora takvo i ostati: te bi usluge u stranicu ubacile tuđu skriptu ili slale podatke o posjetima, a na
`/privatnost/` piše da praćenja nema. Web Analytics je na novoj domeni bio uključen od početka. Vidi se samo u pravom
pregledniku: u izvornom kodu stranice ne smije pisati `cloudflareinsights`.

Stara adresa `tingrgic.github.io/pk-normal` vodi na novu. Tamo je samo putokaz, koji objavljuje
`.github/workflows/old-address.yml`.

Ako se domena opet promijeni: `SITE_URL` i Custom domains u Cloudflareu, putokaz `.github/old-address.html` i „Nova adresa
stranice” u [`sponsors.md`](sponsors.md).

## 3. Tjedno osvježavanje

Svakog utorka ujutro `.github/workflows/weekly.yml` sa službenih stranica saveza (hps-dart.hr, a ako ne odgovara,
psgz.hr) uzme rezultate, pomaknute termine i legove igrača i spremi ih u `main`, a Cloudflare onda sam objavi stranicu.
Ručno, npr. dan nakon utakmice: **Actions → Weekly results and players → Run workflow**.

E-mail „run failed” znači jedno od ovoga; crveni red u tom pokretanju kaže što:

- Tablica se nije mogla pročitati. Ne treba ništa, sljedeći pokušaj je za tjedan dana.
- Utakmica je nova (npr. sljedeće kolo kupa), nestala je ili su se promijenile ekipe. To treba upisati ručno
  (`docs/atlas.md`); ostale utakmice su svejedno osvježene.
- Počela je nova sezona.

**Jednom godišnje, od 1. rujna**, posao namjerno javlja grešku dok se ne upiše nova sezona. Na
<https://psgz.hr/competitions> otvoriti novu ligu i kup; brojevi su na kraju adresa, npr. `ranking-table/831`. U
`scripts/federation.mjs` u redak `const SEASON = 26, LEAGUE = 831, CUP = 859;` ide zadnje dvije znamenke prve godine
sezone i ta dva broja. Novi raspored s dvoranama treba složiti ručno, najbolje uz pomoć onoga tko održava stranicu.
Igrači koji još nemaju nijedan meč dolaze na kraj.

## 4. Merchshop i dvoboji

Isključeni su: njihov kod, tekst i slike ne ulaze u build, a `scripts/check-budgets.mjs` ruši
build ako nešto procuri. Žive u `src/hidden/` i `hidden-assets/`. Uključuju se varijablama:

```sh
SHOW_SHOP=1 pnpm build
SHOW_DUELS=1 pnpm build
```

Za javnu stranicu varijable treba dodati projektu `pk-normal` u Cloudflareu i ponoviti objavu.
Prije toga ih treba dizajnom uskladiti s novom stranicom (zadržale su stari izgled) i učitavati preko `usePart`, kao brojač i kartu.

Konfigurator za sponzore je uključen; gasi ga `SHOW_SPONSORS=0`. Ima i svoj server, pa i svoje upute:
[`sponsors.md`](sponsors.md).

## 5. Povratak na staru verziju

Stara stranica je commit `5e49e9c`; ostaje u povijesti grane `main` i nakon objave nove. Povratak bez brisanja povijesti:

```sh
git switch main && git pull
git restore --source=5e49e9c --staged --worktree .
git rm -f .github/workflows/pages.yml   # inače bi prepisao putokaz na staroj adresi
git commit -m "Vrati verziju prije objave" && git push
```
