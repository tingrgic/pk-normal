# Objava na pravoj domeni

Sve je pripremljeno za GitHub Pages: push na `main` gradi i objavljuje stranicu.

## 1. Prije objave

- [ ] `pnpm install --frozen-lockfile && pnpm test`
- [ ] Pregledati `pnpm preview` na mobitelu i računalu.

## 2. Domena

1. U repozitoriju: **Settings → Pages → Custom domain**, upisati domenu, npr. `www.primjer.hr`, i spremiti.
2. Kod registrara domene dodati DNS zapise prema GitHubovim uputama
   (<https://docs.github.com/pages/configuring-a-custom-domain-for-your-github-pages-site>):
   `CNAME` za `www` na `tingrgic.github.io`, a za domenu bez `www` `A` zapise navedene na toj stranici.
3. Kad GitHub potvrdi DNS, uključiti **Enforce HTTPS**.
4. **Odmah nakon promjene domene** pokrenuti **Actions → Deploy PK Normal to GitHub Pages → Run workflow**. Stara
   objava traži datoteke u mapi `/pk-normal/`, pa na novoj domeni ne radi dok se ne objavi ponovno.
   Tada stranica dobiva i kanonsku adresu, `sitemap.xml` i sliku za dijeljenje s novom domenom; adresu workflow uzima sam.
5. Slanje ponuda sponzora prima samo staru adresu dok se ne promijeni: „Nova adresa” u [`sponsors.md`](sponsors.md).
6. Provjeriti `/`, `/sponzori/`, `/#karta`, `/#brojac`, nepostojeću adresu (404) i kako izgleda link poslan u WhatsApp.

Stara adresa `tingrgic.github.io/pk-normal` nakon toga preusmjerava na domenu.

### Ako stranica ide na Cloudflare

Cloudflare za nove stranice prvo nudi Workers. Za ovu je jednostavniji Pages: ne traži nikakvu datoteku s postavkama.

1. **Workers & Pages → Create application**, pa na dnu link za **Pages** (ne Worker) → **Import an existing Git
   repository**. Odabrati ovaj repozitorij i granu `main`.
2. Build command `pnpm build`, output directory `dist`, varijable `SITE_URL=https://domena/` i `NODE_VERSION=24`.
3. Dodati domenu pod **Custom domains** i provjeriti stranicu.
4. Ugasiti staru: na GitHubu **Settings → Pages → Unpublish site** i obrisati `.github/workflows/pages.yml`.
5. Nakon prvog tjednog osvježavanja (ispod) vidjeti je li Cloudflare sam napravio novi build.

## 3. Tjedno osvježavanje

Svakog utorka ujutro `.github/workflows/weekly.yml` sa službenih stranica saveza (hps-dart.hr, a ako ne odgovara,
psgz.hr) uzme rezultate, pomaknute termine i legove igrača, spremi ih i pokrene objavu. Ručno, npr. dan nakon
utakmice: **Actions → Weekly results and players → Run workflow**.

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

Za javnu stranicu varijable treba dodati u korak `pnpm build` u `.github/workflows/pages.yml`.
Prije toga ih treba dizajnom uskladiti s novom stranicom (zadržale su stari izgled) i učitavati preko `usePart`, kao brojač i kartu.

Konfigurator za sponzore je uključen; gasi ga `SHOW_SPONSORS=0`. Ima i svoj server, pa i svoje upute:
[`sponsors.md`](sponsors.md).

## 5. Povratak na staru verziju

Stara stranica je commit `5e49e9c`; ostaje u povijesti grane `main` i nakon objave nove. Povratak bez brisanja povijesti:

```sh
git switch main && git pull
git restore --source=5e49e9c --staged --worktree .
git commit -m "Vrati verziju prije objave" && git push
```
