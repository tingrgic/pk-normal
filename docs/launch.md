# Objava na pravoj domeni

Sve je pripremljeno za GitHub Pages: push na `main` gradi i objavljuje stranicu.

## 1. Prije objave

- [ ] Osvježiti raspored i rezultate: `node scripts/update-fixtures.mjs`, pa pregledati razlike (`docs/atlas.md`).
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
5. Provjeriti `/`, `/#karta`, `/#brojac`, nepostojeću adresu (404) i kako izgleda link poslan u WhatsApp.

Stara adresa `tingrgic.github.io/pk-normal` nakon toga preusmjerava na domenu.

### Ako stranica ide na Cloudflare

1. **Workers & Pages → Create → Pages → Connect to Git**, odabrati ovaj repozitorij i granu `main`.
2. Build command `pnpm build`, output directory `dist`, varijable `SITE_URL=https://domena/` i `NODE_VERSION=24`.
3. Dodati domenu pod **Custom domains**, pa iz repozitorija obrisati `.github/workflows/pages.yml`.

Cloudflare gradi stranicu nakon svake promjene na `main`, pa i nakon tjednog osvježavanja ispod.

## 3. Tjedni redoslijed igrača

Svakog utorka ujutro `.github/workflows/weekly.yml` pročita dobivene i izgubljene legove iz tablice lige na
psgz.hr, spremi ih u `src/data/legs.json` i pokrene objavu. Ručno: **Actions → Weekly order of the players →
Run workflow**. Ako tablica nije dostupna ili u njoj nema nekog našeg igrača, ništa se ne mijenja, a GitHub šalje e-mail.

Jednom godišnje, kad počne nova sezona, u `scripts/update-order.mjs` treba upisati novu sezonu i broj lige.

## 4. Merchshop i dvoboji

Isključeni su: njihov kod, tekst i slike ne ulaze u build, a `scripts/check-budgets.mjs` ruši
build ako nešto procuri. Žive u `src/hidden/` i `hidden-assets/`. Uključuju se varijablama:

```sh
SHOW_SHOP=1 pnpm build
SHOW_DUELS=1 pnpm build
```

Za javnu stranicu varijable treba dodati u korak `pnpm build` u `.github/workflows/pages.yml`.
Prije toga ih treba dizajnom uskladiti s novom stranicom; zadržale su stari izgled.

## 5. Povratak na staru verziju

Stara stranica je commit `5e49e9c`; ostaje u povijesti grane `main` i nakon objave nove. Povratak bez brisanja povijesti:

```sh
git switch main && git pull
git restore --source=5e49e9c --staged --worktree .
git commit -m "Vrati verziju prije objave" && git push
```
