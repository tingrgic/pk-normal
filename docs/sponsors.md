# Sponzori

Sponzor odabere gdje bi na dresu, stranici i Instagramu kluba bio njegov logo i to pošalje kao ponudu.

- Javno: <https://pikadonormal.com/sponzori/>, s početne iz dijela Kontakt.
- Popis ponuda za klub: <https://pk-normal-test.tingrgicshop.workers.dev/ponude/>

Stranica je samo skup datoteka. Zato ponude prima i čuva zaseban server, na istom Cloudflare računu. Zove se
`pk-normal-test` jer je počeo kao proba; ime se ne vidi nigdje osim u adresi popisa.

## Gradnja

`pnpm build` gradi javnu stranicu i `/sponzori/`; `SHOW_SPONSORS=0` ih izostavi, a početnoj ostane samo mail.
`pnpm build:server` gradi popis u `dist-server/` i server u `dist-worker/index.js`. Popis nikad ne ulazi u javnu
stranicu, a `scripts/check-budgets.mjs` to provjerava. Lokalno, s praznom bazom:

```sh
pnpm build:server
ADMIN_PASSWORD='neka duga probna rečenica' node worker/local.mjs dist-server 4175
```

`/sponzori/`, `/privatnost/` i `/ponude/` gradi zaseban Vite (`src/sponsors/vite.config.ts`), pa se paketi početne ne mijenjaju.
Testovi šalju ponude lokalnom serveru, nikad pravom.

## Gdje se što mijenja

| Što | Gdje |
| --- | --- |
| Mjesta na dresu, webu i Instagramu | `src/data/sponsor-places.ts` |
| Engleski i njemački | `src/sponsors/catalog.json` |
| Objave za Instagram | `src/sponsors/social.ts`; utakmica dolazi iz `src/data/fixtures-2026.json` |
| Slike naše stranice za ponudu i PDF | `node scripts/sponsor-shots.mjs`, nakon većih promjena stranice |
| PDF | `src/sponsors/pdf.ts` |
| Adresa stranice, servera i javni ključ za Turnstile | `src/data/sponsor-server.ts` |
| Server, provjere i ograničenja | `worker/` |

U pregledu weba je prava stranica u okviru. Okvir se zove `pk-normal-okvir`; po tom imenu `src/boot.ts` ne pokreće
uvodno bacanje.

## Dres

Model je naš, složen prema fotografijama vlasnika (fotografije nisu u repozitoriju). Tri koraka u `scripts/jersey/`:

1. `garment.py` je kroj: dijelovi, šavovi, ovratnik, kopčanje.
2. `shirt.py` taj kroj spoji i pusti da padne na tijelo koje se ne vidi. Simulacija tkanine je vlastita (numpy i numba).
3. `bake.py` u Blenderu (`bpy`, Python 3.13) ispeče sjene i izveze model, vez i plohe za sponzore. `gltfpack` ga
   zatim stisne. Slike za preglednike bez WebGL-a radi `node scripts/jersey/views.mjs`.

Python okruženje drži izvan repozitorija. Svako mjesto za sponzora je komad same tkanine s vlastitim UV-om. Na leđima je
otisak malo ispravljen (`FLATTER`), da krug na naborima ostane krug. Mjere u centimetrima su okvirne.

## Server

Jedan Cloudflare Worker drži popis i `/api/`, a podaci su u D1 bazi istog imena (EU). Shema je u `worker/migrations/`.
Sve što preglednik provjeri, server provjeri ponovno.

**Slanje**

- Prima se samo s adrese javne stranice, nove ili stare, uz **Turnstile** (Cloudflareovu provjeru protiv botova) koji
  server potvrdi sa `siteverify`. Svaka potvrda vrijedi jednom i samo za adresu na kojoj je dobivena. Bez nje se ništa ne
  sprema.
- Turnstile se učita tek na „Pošalji klubu”. Ako ga preglednik blokira, ostaju PDF i mail.
- Najviše 5 ponuda na sat iz iste mreže i 60 dnevno ukupno; najviše 15 pokušaja na sat.
- Slike su PNG ili JPEG, prepoznate po sadržaju: najviše 1,45 MB, 16 komada i 8 MB po ponudi, 300 MB ukupno. SVG se
  nikad ne šalje.
- Klub ne dobiva obavijest. Sponzor mu se javi mailom, gumbom nakon slanja.

**Popis**

- Zaključan je dok lozinka nije postavljena ili ako je očita (kraća od 12 znakova ili složena od riječi poput imena kluba).
- Najviše 5 pogrešnih lozinki u 15 minuta iz iste mreže i 60 na sat ukupno. Uređaj s kojeg se klub već prijavio broji se
  zasebno, pa ga tuđe pogađanje ne može zaključati.
- Prijava traje 12 sati. Kolačić ne može pročitati nijedna skripta, a u bazi je samo njegov otisak. Odjava ga poništi
  i na serveru; nova lozinka odjavljuje sve.
- Samo preko https-a, ne može se prikazati u tuđem okviru, pokreće samo vlastiti kod i ne nalazi se u tražilicama.

### Lozinka za popis

U Cloudflareu: **Workers & Pages → pk-normal-test → Settings → Variables and Secrets**, vrsta **Secret**, ime
`ADMIN_PASSWORD`, pa **Deploy**. Neka bude duga, slučajna i samo za ovo. Ne ide u repozitorij ni u razgovor.

Tko uđe u Cloudflare račun, može i do ponuda. Zato na računu treba biti uključena prijava u dva koraka: **My Profile →
Authentication**.

### Podaci

Sprema se ono što sponzor upiše, njegov logo i slike odabira. IP adresa se ne sprema, nego njezin otisak za
ograničenja, koji se briše sa sljedećim upisom nakon 24 sata. Turnstile pri slanju vidi IP adresu i podatke o
pregledniku. Ponuda ostaje dok je klub ne obriše na popisu; brisanje odmah miče i slike. Tko traži brisanje, javi se na
mail kluba.

To posjetitelju piše na `/privatnost/` (`src/sponsors/site/privatnost/`), s linkom u podnožju početne i na dnu obrasca.
Kad se promijeni što se sprema ili tko to vidi, mijenja se i taj tekst. Izvori za tuđe servise su u
[`sources.md`](sources.md).

## Objava servera

Javnu stranicu objavljuje push na `main`. Server se objavljuje ručno, na zahtjev vlasnika, i samo kad se promijeni
`worker/`, `src/sponsors/List.tsx`, `src/sponsors/pdf.ts` ili `src/data/sponsor-*.ts`. Objava ima dva dijela, datoteke iz
`dist-server/` i `dist-worker/index.js`, a Worker mora zadržati:

- veze `ASSETS`, `DB` i `RATE` (`ratelimit`, 20 u 60 sekundi) i tajne `ADMIN_PASSWORD` i `TURNSTILE_SECRET`;
- `run_worker_first: true`, da i stranice idu kroz server; uz to `auto-trailing-slash` i `404-page`;
- uključene zapise, ali bez zapisa o pozivima (`invocation_logs: false`) i bez praćenja, jer bi oni čuvali IP adrese.

Svaka nova datoteka u `worker/migrations/` primjenjuje se na bazu prije objave.

### Nova adresa stranice

1. U `src/data/sponsor-server.ts` promijeniti `siteAddress`, a dosadašnju upisati u `formerAddress`: s nje se ponude
   primaju dok tamo još stoji stara stranica.
2. U Cloudflareu, **Turnstile → PK Normal, ponuda sponzora**, dodati novu domenu.
3. Objaviti server, pa stranicu.
4. Kad stara adresa samo vodi na novu, maknuti `formerAddress` i staru domenu iz Turnstilea i opet objaviti server.
